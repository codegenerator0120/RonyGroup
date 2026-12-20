/** Everything the app reads and writes. Server-only. Business rules that span payments/emails live in lifecycle.ts. */
import { randomBytes } from "node:crypto";
import { db, type Query } from "./db";
import { BUSINESS } from "./business";
import { addDays, freeStarts, minutesUntil, nowIn, teamSlots, weekday, type Interval } from "./slots";

export type Service = {
  id: number; name: string; description: string; duration_min: number; price_cents: number; deposit_cents: number; active: boolean;
};
export type Staff = {
  id: number; name: string; role: string; color: string; active: boolean;
  service_ids: number[]; hours: { weekday: number; start_min: number; end_min: number }[];
};
export type BookingStatus = "pending_payment" | "confirmed" | "completed" | "cancelled" | "no_show";
export type Booking = {
  id: number; code: string; day: string; start_min: number; end_min: number; status: BookingStatus;
  customer_name: string; customer_email: string; customer_phone: string; note: string;
  price_cents: number; deposit_cents: number; paid_cents: number; refunded_cents: number;
  payment_ref: string | null; hold_expired: boolean; reminded: boolean;
  service_id: number; service_name: string; staff_id: number; staff_name: string; staff_color: string;
};

/** Bookings that occupy their time: everything except cancellations and payment holds that ran out. */
const OCCUPIES = "(status <> 'cancelled' and not (status = 'pending_payment' and hold_expires_at < now()))";
/** How long a slot is held while the customer pays (Stripe Checkout's minimum is 30 minutes). */
export const HOLD_MINUTES = 30;

export async function listServices(opts: { activeOnly?: boolean } = {}): Promise<Service[]> {
  const { query } = await db();
  return query<Service>(
    `select id, name, description, duration_min, price_cents, deposit_cents, active from services ${opts.activeOnly ? "where active" : ""} order by sort, id`,
  );
}

export async function listStaff(opts: { activeOnly?: boolean } = {}): Promise<Staff[]> {
  const { query } = await db();
  const staff = await query<Omit<Staff, "service_ids" | "hours">>(
    `select id, name, role, color, active from staff ${opts.activeOnly ? "where active" : ""} order by sort, id`,
  );
  const links = await query<{ staff_id: number; service_id: number }>("select staff_id, service_id from staff_services");
  const hours = await query<{ staff_id: number; weekday: number; start_min: number; end_min: number }>(
    "select staff_id, weekday, start_min, end_min from staff_hours order by weekday",
  );
  return staff.map((s) => ({
    ...s,
    service_ids: links.filter((l) => l.staff_id === s.id).map((l) => l.service_id),
    hours: hours.filter((h) => h.staff_id === s.id).map(({ weekday, start_min, end_min }) => ({ weekday, start_min, end_min })),
  }));
}

/** Working hours and busy time of one staff member on one day (optionally ignoring one booking). */
async function staffDay(q: Query, staffId: number, day: string, ignoreId = 0): Promise<{ hours: Interval[]; busy: Interval[] }> {
  const hours = await q<{ start_min: number; end_min: number }>(
    "select start_min, end_min from staff_hours where staff_id = $1 and weekday = $2",
    [staffId, weekday(day)],
  );
  const busy = await q<{ start_min: number; end_min: number }>(
    `select start_min, end_min from bookings where staff_id = $1 and day = $2 and id <> $3 and ${OCCUPIES}`,
    [staffId, day, ignoreId],
  );
  return {
    hours: hours.map((h) => ({ start: h.start_min, end: h.end_min })),
    busy: busy.map((b) => ({ start: b.start_min, end: b.end_min })),
  };
}

/** The earliest minute bookable on `day` (minimum notice applies today only). */
function notBeforeFor(day: string): number | undefined {
  const now = nowIn(BUSINESS.timeZone);
  if (day < now.day) return Infinity;
  return day === now.day ? now.minute + BUSINESS.noticeMin : undefined;
}

/** Staff who are active and offer the service (optionally narrowed to one person). */
async function eligibleStaff(q: Query, serviceId: number, staffId: number | null): Promise<number[]> {
  const rows = await q<{ id: number }>(
    `select s.id from staff s join staff_services x on x.staff_id = s.id
     where s.active and x.service_id = $1 ${staffId ? "and s.id = $2" : ""} order by s.sort, s.id`,
    staffId ? [serviceId, staffId] : [serviceId],
  );
  return rows.map((r) => r.id);
}

export type DayAvailability = { day: string; slots: { start: number; staffIds: number[] }[] };

/** Bookable slots for a service over the booking window. */
export async function availability(serviceId: number, staffId: number | null): Promise<DayAvailability[]> {
  const { query } = await db();
  const [service] = await query<{ duration_min: number }>("select duration_min from services where id = $1 and active", [serviceId]);
  if (!service) return [];
  const ids = await eligibleStaff(query, serviceId, staffId);
  const today = nowIn(BUSINESS.timeZone).day;
  const out: DayAvailability[] = [];
  for (let i = 0; i < BUSINESS.windowDays; i++) {
    const day = addDays(today, i);
    const staff = await Promise.all(ids.map(async (id) => ({ staffId: id, ...(await staffDay(query, id, day)) })));
    out.push({ day, slots: teamSlots(staff, service.duration_min, BUSINESS.step, notBeforeFor(day)) });
  }
  return out;
}

/** The earliest bookable time for a service (anyone), scanning forward and stopping at the first open day. */
export async function nextOpening(serviceId: number): Promise<{ day: string; start: number; staffId: number } | null> {
  const { query } = await db();
  const [service] = await query<{ duration_min: number }>("select duration_min from services where id = $1 and active", [serviceId]);
  if (!service) return null;
  const ids = await eligibleStaff(query, serviceId, null);
  const today = nowIn(BUSINESS.timeZone).day;
  for (let i = 0; i < BUSINESS.windowDays; i++) {
    const day = addDays(today, i);
    const staff = await Promise.all(ids.map(async (id) => ({ staffId: id, ...(await staffDay(query, id, day)) })));
    const [first] = teamSlots(staff, service.duration_min, BUSINESS.step, notBeforeFor(day));
    if (first) return { day, start: first.start, staffId: first.staffIds[0] };
  }
  return null;
}

export type NewBooking = {
  serviceId: number; staffId: number | null; day: string; start: number;
  name: string; email: string; phone: string; note: string;
};

export class BookingError extends Error {}

/**
 * Book a slot. Runs in a transaction and locks each candidate staff row, then
 * re-checks the slot, so two customers can never get the same person at the same time.
 * Services with a deposit start as a 30-minute payment hold.
 */
export async function createBooking(b: NewBooking): Promise<{ code: string; needsPayment: boolean }> {
  const { tx } = await db();
  return tx(async (q) => {
    const [service] = await q<{ duration_min: number; price_cents: number; deposit_cents: number }>(
      "select duration_min, price_cents, deposit_cents from services where id = $1 and active",
      [b.serviceId],
    );
    if (!service) throw new BookingError("That service is no longer available.");
    const today = nowIn(BUSINESS.timeZone).day;
    if (b.day < today || b.day > addDays(today, BUSINESS.windowDays - 1)) throw new BookingError("Please pick a date within the booking window.");

    const candidates = await eligibleStaff(q, b.serviceId, b.staffId);
    // "anyone": try the least busy person first
    const ranked: { id: number; load: number }[] = [];
    for (const id of candidates) {
      await q("select id from staff where id = $1 for update", [id]);
      const day = await staffDay(q, id, b.day);
      const free = freeStarts({ ...day, duration: service.duration_min, step: BUSINESS.step, notBefore: notBeforeFor(b.day) });
      if (free.includes(b.start)) ranked.push({ id, load: day.busy.reduce((s, x) => s + x.end - x.start, 0) });
    }
    ranked.sort((a, z) => a.load - z.load || a.id - z.id);
    const chosen = ranked[0];
    if (!chosen) throw new BookingError("Sorry, that time was just taken. Please choose another slot.");

    const needsPayment = service.deposit_cents > 0;
    const code = randomBytes(5).toString("hex").toUpperCase();
    await q(
      `insert into bookings (code, service_id, staff_id, day, start_min, end_min, customer_name, customer_email, customer_phone, note,
                             price_cents, deposit_cents, status, hold_expires_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        code, b.serviceId, chosen.id, b.day, b.start, b.start + service.duration_min, b.name, b.email, b.phone, b.note,
        service.price_cents, service.deposit_cents,
        needsPayment ? "pending_payment" : "confirmed",
        needsPayment ? new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString() : null,
      ],
    );
    return { code, needsPayment };
  });
}

/** Whether one staff member could take an appointment of `duration` at day/start (optionally ignoring one booking). */
export async function staffFreeAt(staffId: number, day: string, start: number, duration: number, ignoreId = 0): Promise<boolean> {
  const { query } = await db();
  const today = nowIn(BUSINESS.timeZone).day;
  if (day < today || day > addDays(today, BUSINESS.windowDays - 1)) return false;
  const d = await staffDay(query, staffId, day, ignoreId);
  return freeStarts({ ...d, duration, step: BUSINESS.step, notBefore: notBeforeFor(day) }).includes(start);
}

/**
 * Move a confirmed booking to a new time with the same person, in one transaction:
 * the old time is only released once the new one is safely taken.
 */
export async function moveBooking(id: number, day: string, start: number): Promise<void> {
  const { tx } = await db();
  await tx(async (q) => {
    const [b] = await q<{ staff_id: number; start_min: number; end_min: number; status: BookingStatus }>(
      "select staff_id, start_min, end_min, status from bookings where id = $1 for update",
      [id],
    );
    if (!b || b.status !== "confirmed") throw new BookingError("Only confirmed bookings can be moved.");
    const today = nowIn(BUSINESS.timeZone).day;
    if (day < today || day > addDays(today, BUSINESS.windowDays - 1)) throw new BookingError("Please pick a date within the booking window.");
    await q("select id from staff where id = $1 for update", [b.staff_id]);
    const duration = b.end_min - b.start_min;
    const d = await staffDay(q, b.staff_id, day, id);
    if (!freeStarts({ ...d, duration, step: BUSINESS.step, notBefore: notBeforeFor(day) }).includes(start))
      throw new BookingError("Sorry, that time was just taken. Please choose another slot.");
    await q("update bookings set day = $2, start_min = $3, end_min = $4, reminded_at = null where id = $1", [id, day, start, start + duration]);
  });
}

const BOOKING_SELECT = `
  select b.id, b.code, b.day::text as day, b.start_min, b.end_min, b.status, b.customer_name, b.customer_email,
         b.customer_phone, b.note, b.price_cents, b.deposit_cents, b.paid_cents, b.refunded_cents, b.payment_ref,
         (b.status = 'pending_payment' and b.hold_expires_at < now()) as hold_expired,
         (b.reminded_at is not null) as reminded,
         b.service_id, s.name as service_name, b.staff_id, st.name as staff_name, st.color as staff_color
  from bookings b join services s on s.id = b.service_id join staff st on st.id = b.staff_id`;

export async function getBooking(code: string): Promise<Booking | null> {
  const { query } = await db();
  const [row] = await query<Booking>(`${BOOKING_SELECT} where b.code = $1`, [code.toUpperCase()]);
  return row ?? null;
}

export async function getBookingById(id: number): Promise<Booking | null> {
  const { query } = await db();
  const [row] = await query<Booking>(`${BOOKING_SELECT} where b.id = $1`, [id]);
  return row ?? null;
}

/** Whether the customer may still cancel online. */
export function canCustomerCancel(b: Booking): boolean {
  if (b.status === "pending_payment") return true; // releasing an unpaid hold is always fine
  if (b.status !== "confirmed") return false;
  return minutesUntil(b.day, b.start_min, nowIn(BUSINESS.timeZone)) >= BUSINESS.cancelCutoffMin;
}

export async function setPaymentRef(id: number, ref: string) {
  const { query } = await db();
  await query("update bookings set payment_ref = $2 where id = $1", [id, ref]);
}

/**
 * Turn a payment hold into a confirmed booking. If the hold ran out and someone else took the
 * time meanwhile, returns "clash" so the caller can refund.
 */
export async function markPaid(code: string, ref: string, amountCents: number): Promise<"ok" | "already" | "clash" | "missing"> {
  const { tx } = await db();
  return tx(async (q) => {
    const [b] = await q<{ id: number; staff_id: number; day: string; start_min: number; end_min: number; status: BookingStatus; paid_cents: number }>(
      "select id, staff_id, day::text as day, start_min, end_min, status, paid_cents from bookings where code = $1 for update",
      [code.toUpperCase()],
    );
    if (!b) return "missing";
    if (b.paid_cents > 0) return "already";
    await q("select id from staff where id = $1 for update", [b.staff_id]);
    const { busy } = await staffDay(q, b.staff_id, b.day, b.id);
    const clash = busy.some((x) => x.start < b.end_min && b.start_min < x.end);
    // a paid booking that was cancelled (hold expired) can come back if its time is still free
    if (clash || !["pending_payment", "cancelled"].includes(b.status)) {
      await q("update bookings set paid_cents = $2, payment_ref = $3 where id = $1", [b.id, amountCents, ref]);
      return clash ? "clash" : "already";
    }
    await q(
      "update bookings set status = 'confirmed', paid_cents = $2, payment_ref = $3, hold_expires_at = null where id = $1",
      [b.id, amountCents, ref],
    );
    return "ok";
  });
}

export async function markCancelled(id: number) {
  const { query } = await db();
  await query("update bookings set status = 'cancelled', hold_expires_at = null where id = $1", [id]);
}

export async function markRefunded(id: number, cents: number) {
  const { query } = await db();
  await query("update bookings set refunded_cents = refunded_cents + $2 where id = $1", [id, cents]);
}

/** Cancel payment holds that ran out. Returns the bookings released. */
export async function expireHolds(): Promise<number[]> {
  const { query } = await db();
  const rows = await query<{ id: number }>(
    "update bookings set status = 'cancelled' where status = 'pending_payment' and hold_expires_at < now() returning id",
  );
  return rows.map((r) => r.id);
}

/** Confirmed bookings starting within the next `windowMin` minutes that haven't had a reminder. */
export async function dueReminders(windowMin = 24 * 60): Promise<Booking[]> {
  const { query } = await db();
  const now = nowIn(BUSINESS.timeZone);
  const rows = await query<Booking>(
    `${BOOKING_SELECT} where b.status = 'confirmed' and b.reminded_at is null and b.day between $1 and $2`,
    [now.day, addDays(now.day, Math.ceil(windowMin / 1440) + 1)],
  );
  return rows.filter((b) => {
    const m = minutesUntil(b.day, b.start_min, now);
    return m > 0 && m <= windowMin;
  });
}

/** Cancelled bookings whose deposit hasn't been fully refunded yet (a refund call failed). */
export async function owedRefunds(): Promise<Booking[]> {
  const { query } = await db();
  return query<Booking>(`${BOOKING_SELECT} where b.status = 'cancelled' and b.paid_cents > b.refunded_cents order by b.id limit 20`);
}

export async function markReminded(id: number) {
  const { query } = await db();
  await query("update bookings set reminded_at = now() where id = $1", [id]);
}

export async function bookingsOn(day: string): Promise<Booking[]> {
  const { query } = await db();
  return query<Booking>(`${BOOKING_SELECT} where b.day = $1 order by b.start_min, b.staff_id`, [day]);
}

/** Appointments (not cancelled) per day for a run of days, zero-filled. */
export async function dailyCounts(from: string, days: number): Promise<{ day: string; total: number }[]> {
  const { query } = await db();
  const to = addDays(from, days - 1);
  const rows = await query<{ day: string; total: number }>(
    `select day::text as day, count(*)::int as total from bookings
     where day between $1 and $2 and status in ('confirmed', 'completed', 'no_show') group by day`,
    [from, to],
  );
  const by = new Map(rows.map((r) => [r.day, r.total]));
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(from, i);
    return { day, total: by.get(day) ?? 0 };
  });
}

/** Booking counts and revenue for a stats row. */
export async function dayStats(day: string) {
  const { query } = await db();
  const [r] = await query<{ total: number; cancelled: number; revenue: number; deposits: number }>(
    `select count(*) filter (where status in ('confirmed', 'completed', 'no_show'))::int as total,
            count(*) filter (where status = 'cancelled')::int as cancelled,
            coalesce(sum(price_cents) filter (where status in ('confirmed', 'completed')), 0)::int as revenue,
            coalesce(sum(paid_cents - refunded_cents), 0)::int as deposits
     from bookings where day = $1`,
    [day],
  );
  return r;
}

/**
 * Change a booking's status (staff). Restoring a cancelled booking fails (false) if its time was taken.
 * Cancellations go through lifecycle.cancelBooking so deposits are refunded and the customer is told.
 */
export async function setBookingStatus(id: number, status: Exclude<BookingStatus, "cancelled" | "pending_payment">): Promise<boolean> {
  const { tx } = await db();
  return tx(async (q) => {
    const [b] = await q<{ staff_id: number; day: string; start_min: number; end_min: number; status: string }>(
      "select staff_id, day::text as day, start_min, end_min, status from bookings where id = $1",
      [id],
    );
    if (!b || b.status === "pending_payment") return false;
    if (b.status === "cancelled") {
      await q("select id from staff where id = $1 for update", [b.staff_id]);
      const { busy } = await staffDay(q, b.staff_id, b.day, id);
      if (busy.some((x) => x.start < b.end_min && b.start_min < x.end)) return false;
    }
    await q("update bookings set status = $2 where id = $1", [id, status]);
    return true;
  });
}

/* ---------- email outbox ---------- */

export type OutboxRow = {
  id: number; booking_id: number | null; kind: string; to_email: string; subject: string; html: string;
  status: "sent" | "logged" | "failed"; error: string | null; created_at: string;
};

/** Record an email. Returns false if this booking already got this kind of email (never send twice). */
export async function recordEmail(e: Omit<OutboxRow, "id" | "created_at"> & { text_body: string }): Promise<boolean> {
  const { query } = await db();
  const rows = await query(
    `insert into outbox (booking_id, kind, to_email, subject, html, text_body, status, error)
     values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict do nothing returning id`,
    [e.booking_id, e.kind, e.to_email, e.subject, e.html, e.text_body, e.status, e.error],
  );
  return rows.length > 0;
}

export async function alreadyEmailed(bookingId: number, kind: string): Promise<boolean> {
  const { query } = await db();
  const rows = await query("select 1 from outbox where booking_id = $1 and kind = $2 and status <> 'failed'", [bookingId, kind]);
  return rows.length > 0;
}

export async function listOutbox(limit = 50): Promise<OutboxRow[]> {
  const { query } = await db();
  return query<OutboxRow>(
    "select id, booking_id, kind, to_email, subject, html, status, error, to_char(created_at at time zone $2, 'YYYY-MM-DD HH24:MI') as created_at from outbox order by id desc limit $1",
    [limit, BUSINESS.timeZone],
  );
}

/* ---------- owner: services ---------- */

export async function saveService(s: {
  id?: number; name: string; description: string; duration_min: number; price_cents: number; deposit_cents: number; active: boolean;
}) {
  const { query } = await db();
  if (s.id)
    await query(
      "update services set name = $2, description = $3, duration_min = $4, price_cents = $5, deposit_cents = $6, active = $7 where id = $1",
      [s.id, s.name, s.description, s.duration_min, s.price_cents, s.deposit_cents, s.active],
    );
  else
    await query(
      `insert into services (name, description, duration_min, price_cents, deposit_cents, active, sort)
       values ($1, $2, $3, $4, $5, $6, (select coalesce(max(sort), 0) + 1 from services))`,
      [s.name, s.description, s.duration_min, s.price_cents, s.deposit_cents, s.active],
    );
}

/* ---------- owner: staff ---------- */

export async function saveStaff(s: {
  id?: number; name: string; role: string; color: string; active: boolean;
  serviceIds: number[]; hours: { weekday: number; start_min: number; end_min: number }[];
}) {
  const { tx } = await db();
  await tx(async (q) => {
    let id = s.id;
    if (id) await q("update staff set name = $2, role = $3, color = $4, active = $5 where id = $1", [id, s.name, s.role, s.color, s.active]);
    else
      [{ id }] = await q<{ id: number }>(
        "insert into staff (name, role, color, active, sort) values ($1, $2, $3, $4, (select coalesce(max(sort), 0) + 1 from staff)) returning id",
        [s.name, s.role, s.color, s.active],
      );
    await q("delete from staff_services where staff_id = $1", [id]);
    for (const sid of s.serviceIds) await q("insert into staff_services (staff_id, service_id) values ($1, $2) on conflict do nothing", [id, sid]);
    await q("delete from staff_hours where staff_id = $1", [id]);
    for (const h of s.hours)
      await q("insert into staff_hours (staff_id, weekday, start_min, end_min) values ($1, $2, $3, $4)", [id, h.weekday, h.start_min, h.end_min]);
  });
}
