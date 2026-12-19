/** Everything the app reads and writes. Server-only. */
import { randomBytes } from "node:crypto";
import { db, type Query } from "./db";
import { BUSINESS } from "./business";
import { addDays, freeStarts, nowIn, teamSlots, weekday, type Interval } from "./slots";

export type Service = { id: number; name: string; description: string; duration_min: number; price_cents: number; active: boolean };
export type Staff = { id: number; name: string; role: string; color: string; active: boolean; service_ids: number[]; hours: { weekday: number; start_min: number; end_min: number }[] };
export type Booking = {
  id: number; code: string; day: string; start_min: number; end_min: number; status: "confirmed" | "completed" | "cancelled" | "no_show";
  customer_name: string; customer_email: string; customer_phone: string; note: string; price_cents: number;
  service_id: number; service_name: string; staff_id: number; staff_name: string; staff_color: string;
};

export async function listServices(opts: { activeOnly?: boolean } = {}): Promise<Service[]> {
  const { query } = await db();
  return query<Service>(`select id, name, description, duration_min, price_cents, active from services ${opts.activeOnly ? "where active" : ""} order by sort, id`);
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

/** Working hours and busy time of one staff member on one day. */
async function staffDay(q: Query, staffId: number, day: string): Promise<{ hours: Interval[]; busy: Interval[] }> {
  const hours = await q<{ start_min: number; end_min: number }>(
    "select start_min, end_min from staff_hours where staff_id = $1 and weekday = $2",
    [staffId, weekday(day)],
  );
  const busy = await q<{ start_min: number; end_min: number }>(
    "select start_min, end_min from bookings where staff_id = $1 and day = $2 and status <> 'cancelled'",
    [staffId, day],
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

export type NewBooking = {
  serviceId: number; staffId: number | null; day: string; start: number;
  name: string; email: string; phone: string; note: string;
};

export class BookingError extends Error {}

/**
 * Book a slot. Runs in a transaction and locks each candidate staff row, then
 * re-checks the slot, so two customers can never get the same person at the same time.
 */
export async function createBooking(b: NewBooking): Promise<string> {
  const { tx } = await db();
  return tx(async (q) => {
    const [service] = await q<{ duration_min: number; price_cents: number }>(
      "select duration_min, price_cents from services where id = $1 and active",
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

    const code = randomBytes(5).toString("hex").toUpperCase();
    await q(
      `insert into bookings (code, service_id, staff_id, day, start_min, end_min, customer_name, customer_email, customer_phone, note, price_cents)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [code, b.serviceId, chosen.id, b.day, b.start, b.start + service.duration_min, b.name, b.email, b.phone, b.note, service.price_cents],
    );
    return code;
  });
}

const BOOKING_SELECT = `
  select b.id, b.code, b.day::text as day, b.start_min, b.end_min, b.status, b.customer_name, b.customer_email,
         b.customer_phone, b.note, b.price_cents, b.service_id, s.name as service_name,
         b.staff_id, st.name as staff_name, st.color as staff_color
  from bookings b join services s on s.id = b.service_id join staff st on st.id = b.staff_id`;

export async function getBooking(code: string): Promise<Booking | null> {
  const { query } = await db();
  const [row] = await query<Booking>(`${BOOKING_SELECT} where b.code = $1`, [code.toUpperCase()]);
  return row ?? null;
}

/** Whether the customer may still cancel online. */
export function canCustomerCancel(b: Booking): boolean {
  if (b.status !== "confirmed") return false;
  const now = nowIn(BUSINESS.timeZone);
  if (b.day !== now.day) return b.day > now.day;
  return b.start_min - now.minute >= BUSINESS.cancelCutoffMin;
}

export async function cancelByCustomer(code: string): Promise<boolean> {
  const booking = await getBooking(code);
  if (!booking || !canCustomerCancel(booking)) return false;
  const { query } = await db();
  await query("update bookings set status = 'cancelled' where id = $1 and status = 'confirmed'", [booking.id]);
  return true;
}

export async function bookingsOn(day: string): Promise<Booking[]> {
  const { query } = await db();
  return query<Booking>(`${BOOKING_SELECT} where b.day = $1 order by b.start_min, b.staff_id`, [day]);
}

/** Booking counts and revenue for a stats row. */
export async function dayStats(day: string) {
  const { query } = await db();
  const [r] = await query<{ total: number; cancelled: number; revenue: number }>(
    `select count(*) filter (where status <> 'cancelled')::int as total,
            count(*) filter (where status = 'cancelled')::int as cancelled,
            coalesce(sum(price_cents) filter (where status in ('confirmed', 'completed')), 0)::int as revenue
     from bookings where day = $1`,
    [day],
  );
  return r;
}

/** Change a booking's status. Restoring a cancelled booking fails (false) if its time was taken meanwhile. */
export async function setBookingStatus(id: number, status: Booking["status"]): Promise<boolean> {
  const { tx } = await db();
  return tx(async (q) => {
    const [b] = await q<{ staff_id: number; day: string; start_min: number; end_min: number; status: string }>(
      "select staff_id, day::text as day, start_min, end_min, status from bookings where id = $1",
      [id],
    );
    if (!b) return false;
    if (status !== "cancelled" && b.status === "cancelled") {
      await q("select id from staff where id = $1 for update", [b.staff_id]);
      const [clash] = await q(
        "select 1 from bookings where staff_id = $1 and day = $2 and id <> $3 and status <> 'cancelled' and start_min < $5 and end_min > $4",
        [b.staff_id, b.day, id, b.start_min, b.end_min],
      );
      if (clash) return false;
    }
    await q("update bookings set status = $2 where id = $1", [id, status]);
    return true;
  });
}

/* ---------- owner: services ---------- */

export async function saveService(s: { id?: number; name: string; description: string; duration_min: number; price_cents: number; active: boolean }) {
  const { query } = await db();
  if (s.id)
    await query("update services set name = $2, description = $3, duration_min = $4, price_cents = $5, active = $6 where id = $1", [
      s.id, s.name, s.description, s.duration_min, s.price_cents, s.active,
    ]);
  else
    await query(
      "insert into services (name, description, duration_min, price_cents, active, sort) values ($1, $2, $3, $4, $5, (select coalesce(max(sort), 0) + 1 from services))",
      [s.name, s.description, s.duration_min, s.price_cents, s.active],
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
