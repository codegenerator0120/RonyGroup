/**
 * RonyBot's tools. The model never touches the database: it can only call these, and every input is
 * validated again here. Writes never happen in a tool. propose_* tools create a proposal that the
 * customer must Confirm with a click (see confirm.ts), so a prompt-injected "cancel everything" can't do anything.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { BUSINESS, money, WEEKDAYS } from "../lib/business";
import { availability, canCustomerCancel, getBooking, listServices, listStaff, nextOpening, staffFreeAt, type Booking } from "../lib/data";
import { dayLong, dayShort, duration } from "../lib/format";
import { appUrl } from "../lib/payments";
import { addDays, fmtTime, fmtTime12, isDay, nowIn, parseTime } from "../lib/slots";
import { addInbox, createProposal, getSettings, PROPOSAL_MINUTES, setOutcome } from "./store";

/* ---------- what the widget shows ---------- */

export type Card =
  | { kind: "book"; id: string; service: string; staff: string; date: string; time: string; duration: string; price: string; deposit: string | null }
  | { kind: "cancel"; id: string; code: string; service: string; staff: string; date: string; time: string; refund: string | null }
  | { kind: "reschedule"; id: string; code: string; service: string; staff: string; from: string; to: string };
export type Chip = { label: string; message: string };
export type ToolOutcome = { content: string; isError?: boolean; card?: Card; chips?: Chip[] };
export type ToolContext = { chatId: string };

/* ---------- definitions (sent to the model; identical every request, so they cache) ---------- */

const DAY = { type: "string", format: "date", description: "A date, YYYY-MM-DD, in the studio's time zone" } as const;
const TIME = { type: "string", description: "Start time, 24-hour HH:MM, e.g. 14:30" } as const;
const CODE = { type: "string", description: "The booking code from the customer's confirmation email, e.g. 7F3A9C21B0" } as const;
const EMAIL = { type: "string", description: "The email address the booking was made with" } as const;
const STAFF = { type: "string", description: 'A team member id from list_team (as a string, e.g. "2"), or "any" for whoever is free' } as const;

const schema = (properties: Record<string, object>, required: string[]) =>
  ({ type: "object", properties, required, additionalProperties: false }) as const;

export const TOOLS: Anthropic.Beta.Messages.BetaTool[] = [
  {
    name: "get_studio_info",
    description: "The studio's address, phone, opening hours, booking and cancellation policies, and the owner's FAQ notes (parking, lateness, products and so on). Use for any question about the studio itself.",
    input_schema: schema({}, []),
  },
  {
    name: "list_services",
    description: "All bookable services with id, description, duration, price and any online deposit.",
    input_schema: schema({}, []),
  },
  {
    name: "list_team",
    description: "Team members with id, role, the services they do and their working days. Pass service_id to get only the people who do that service.",
    input_schema: schema({ service_id: { type: "integer", description: "Optional: only people who do this service" } }, []),
  },
  {
    name: "find_open_times",
    description: "Real open appointment times from the studio's calendar, at most 12, spread over the range. The customer sees them as tappable buttons, so mention a few highlights rather than reading them all out. Ranges are at most 14 days, within the booking window.",
    input_schema: schema(
      {
        service_id: { type: "integer" },
        staff_id: STAFF,
        from_day: DAY,
        to_day: DAY,
        part_of_day: { type: "string", enum: ["any", "morning", "afternoon", "evening"], description: "morning is before 12:00, afternoon 12:00-17:00, evening from 17:00" },
      },
      ["service_id", "staff_id", "from_day", "to_day", "part_of_day"],
    ),
  },
  {
    name: "propose_booking",
    description: "Shows the customer a booking card with a Confirm button. Nothing is booked until they tap Confirm. Needs the customer's name and email first. Re-checks that the time is still free.",
    input_schema: schema(
      {
        service_id: { type: "integer" },
        staff_id: STAFF,
        day: DAY,
        start: TIME,
        name: { type: "string", description: "The customer's full name" },
        email: { type: "string", description: "The customer's email, for the confirmation" },
        phone: { type: "string", description: "Optional phone number" },
        note: { type: "string", description: "Optional note for the stylist" },
      },
      ["service_id", "staff_id", "day", "start", "name", "email"],
    ),
  },
  {
    name: "lookup_booking",
    description: "Details of one existing booking. Requires both the booking code and the email it was made with; there is no other way to find a booking.",
    input_schema: schema({ code: CODE, email: EMAIL }, ["code", "email"]),
  },
  {
    name: "propose_cancel",
    description: "Shows the customer a cancel card with a Confirm button, including any deposit refund. Only works when online cancellation is still allowed.",
    input_schema: schema({ code: CODE, email: EMAIL }, ["code", "email"]),
  },
  {
    name: "propose_reschedule",
    description: "Shows the customer a card to move their booking to a new time with the same team member. Find a free time first with find_open_times using the booking's staff id.",
    input_schema: schema({ code: CODE, email: EMAIL, day: DAY, start: TIME }, ["code", "email", "day", "start"]),
  },
  {
    name: "handoff_to_staff",
    description: "Passes a message to the studio team's inbox when you can't help, the customer asks for a person, or something needs a human decision. Collect their name and an email or phone first.",
    input_schema: schema(
      {
        name: { type: "string" },
        contact: { type: "string", description: "Email or phone number to reply to" },
        message: { type: "string", description: "What the customer needs, in a sentence or two" },
      },
      ["name", "contact", "message"],
    ),
  },
].map((t) => ({ ...t, strict: true }));

/** Short status lines the widget shows while a tool runs. */
export const TOOL_STATUS: Record<string, string> = {
  get_studio_info: "Checking the studio details",
  list_services: "Looking at services",
  list_team: "Looking at the team",
  find_open_times: "Checking the calendar",
  propose_booking: "Preparing your booking",
  lookup_booking: "Looking up your booking",
  propose_cancel: "Preparing the cancellation",
  propose_reschedule: "Checking the new time",
  handoff_to_staff: "Passing your message to the team",
};

/* ---------- input validation ---------- */

class InputError extends Error {}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function fields(input: unknown, allowed: string[]): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new InputError("Input must be an object.");
  const extra = Object.keys(input).filter((k) => !allowed.includes(k));
  if (extra.length) throw new InputError(`Unknown field(s): ${extra.join(", ")}.`);
  return input as Record<string, unknown>;
}
function int(v: unknown, name: string): number {
  const n = typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n <= 0) throw new InputError(`${name} must be a positive whole number.`);
  return n;
}
function text(v: unknown, name: string, min: number, max: number, optional = false): string {
  if (optional && (v === undefined || v === null)) return "";
  if (typeof v !== "string") throw new InputError(`${name} must be text.`);
  const s = v.trim();
  if (s.length < min) throw new InputError(`${name} is missing or too short.`);
  if (s.length > max) throw new InputError(`${name} is too long (max ${max} characters).`);
  return s;
}
function day(v: unknown, name: string): string {
  if (!isDay(v)) throw new InputError(`${name} must be a date like 2026-05-14.`);
  return v;
}
function time(v: unknown, name: string): number {
  if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new InputError(`${name} must be a 24-hour time like 14:30.`);
  return parseTime(v);
}
function email(v: unknown): string {
  const s = text(v, "email", 1, 120).toLowerCase();
  if (!EMAIL_RE.test(s)) throw new InputError("That doesn't look like a valid email address. Ask the customer to check it.");
  return s;
}
function staffChoice(v: unknown): number | null {
  if (v === "any") return null;
  return int(v, "staff_id");
}

/* ---------- helpers ---------- */

const json = (x: unknown) => JSON.stringify(x);
const bookingWindow = () => {
  const today = nowIn(BUSINESS.timeZone).day;
  return { today, last: addDays(today, BUSINESS.windowDays - 1) };
};
const PARTS = { any: [0, 1440], morning: [0, 720], afternoon: [720, 1020], evening: [1020, 1440] } as const;

/** The same answer for "no such code" and "wrong email", so codes can't be probed. */
const NOT_FOUND = "No booking matches that code and email. Ask the customer to check both (the code is in their confirmation email).";

async function matchBooking(input: Record<string, unknown>): Promise<Booking | null> {
  const code = text(input.code, "code", 4, 20).toUpperCase();
  const mail = email(input.email);
  if (!/^[A-Z0-9]+$/.test(code)) return null;
  const b = await getBooking(code);
  return b && b.customer_email.toLowerCase() === mail ? b : null;
}

function statusText(b: Booking): string {
  if (b.status === "pending_payment") return b.hold_expired ? "released (the deposit wasn't paid in time)" : "waiting for the online deposit";
  return { confirmed: "confirmed", completed: "completed", cancelled: "cancelled", no_show: "missed" }[b.status];
}

/* ---------- handlers ---------- */

type Handler = (input: unknown, ctx: ToolContext) => Promise<ToolOutcome>;

const handlers: Record<string, Handler> = {
  async get_studio_info(input) {
    fields(input, []);
    const [staff, settings] = await Promise.all([listStaff({ activeOnly: true }), getSettings()]);
    const hours = WEEKDAYS.map((name, wd) => {
      const h = staff.flatMap((s) => s.hours.filter((x) => x.weekday === wd));
      if (!h.length) return `${name}: closed`;
      return `${name}: ${fmtTime12(Math.min(...h.map((x) => x.start_min)))} - ${fmtTime12(Math.max(...h.map((x) => x.end_min)))}`;
    });
    return {
      content: json({
        name: BUSINESS.name,
        about: BUSINESS.tagline,
        address: BUSINESS.address,
        phone: BUSINESS.phone,
        time_zone: BUSINESS.timeZone,
        opening_hours: hours,
        policies: [
          `Bookings open up to ${BUSINESS.windowDays} days ahead, with at least ${BUSINESS.noticeMin} minutes' notice.`,
          "Some services take a deposit, paid online when booking. The rest is paid at the studio.",
          `Customers can cancel or move a booking online until ${BUSINESS.cancelCutoffMin / 60} hours before it starts; deposits are refunded in full. Later than that, they should call the studio.`,
          "Unpaid deposit holds are released after 30 minutes.",
        ],
        faq_notes: settings.faq || "(none)",
        booking_page: `${appUrl()}/#book`,
      }),
    };
  },

  async list_services(input) {
    fields(input, []);
    const services = await listServices({ activeOnly: true });
    return {
      content: json(
        services.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          duration: duration(s.duration_min),
          price: money(s.price_cents),
          deposit_online: s.deposit_cents ? money(s.deposit_cents) : null,
        })),
      ),
    };
  },

  async list_team(input) {
    const f = fields(input, ["service_id"]);
    const serviceId = f.service_id === undefined || f.service_id === null ? null : int(f.service_id, "service_id");
    const [staff, services] = await Promise.all([listStaff({ activeOnly: true }), listServices({ activeOnly: true })]);
    const names = new Map(services.map((s) => [s.id, s.name]));
    return {
      content: json(
        staff
          .filter((s) => !serviceId || s.service_ids.includes(serviceId))
          .map((s) => ({
            id: String(s.id),
            name: s.name,
            role: s.role,
            services: s.service_ids.map((id) => names.get(id)).filter(Boolean),
            works: s.hours.map((h) => `${WEEKDAYS[h.weekday]} ${fmtTime12(h.start_min)}-${fmtTime12(h.end_min)}`),
          })),
      ),
    };
  },

  async find_open_times(input) {
    const f = fields(input, ["service_id", "staff_id", "from_day", "to_day", "part_of_day"]);
    const serviceId = int(f.service_id, "service_id");
    const staffId = staffChoice(f.staff_id);
    let from = day(f.from_day, "from_day");
    let to = day(f.to_day, "to_day");
    const part = typeof f.part_of_day === "string" && f.part_of_day in PARTS ? (f.part_of_day as keyof typeof PARTS) : "any";
    const { today, last } = bookingWindow();
    if (to < from) [from, to] = [to, from];
    if (to < today) throw new InputError(`Those dates are in the past. Today is ${today}.`);
    if (from > last) throw new InputError(`Bookings open only ${BUSINESS.windowDays} days ahead, until ${last}.`);
    if (from < today) from = today;
    if (to > last) to = last;
    if (to > addDays(from, 13)) to = addDays(from, 13);

    const [services, staff] = await Promise.all([listServices({ activeOnly: true }), listStaff({ activeOnly: true })]);
    const service = services.find((s) => s.id === serviceId);
    if (!service) throw new InputError("No such service. Use an id from list_services.");
    if (staffId && !staff.some((s) => s.id === staffId && s.service_ids.includes(serviceId)))
      throw new InputError("That team member doesn't do this service. Use list_team with this service_id.");
    const name = new Map(staff.map((s) => [s.id, s.name]));
    const [lo, hi] = PARTS[part];

    const days = (await availability(serviceId, staffId))
      .filter((d) => d.day >= from && d.day <= to)
      .map((d) => ({ day: d.day, slots: d.slots.filter((s) => s.start >= lo && s.start < hi) }))
      .filter((d) => d.slots.length);

    // spread the picks: a few per day, evenly spaced through each day, at most 12 in all
    const perDay = Math.max(2, Math.ceil(12 / Math.max(days.length, 1)));
    const picked = days
      .flatMap((d) => {
        const n = Math.min(perDay, d.slots.length);
        const idx = [...new Set(Array.from({ length: n }, (_, i) => Math.round((i * (d.slots.length - 1)) / Math.max(n - 1, 1))))];
        return idx.map((i) => ({ day: d.day, ...d.slots[i] }));
      })
      .slice(0, 12);

    const who = staffId ? name.get(staffId)! : null;
    if (!picked.length) {
      const next = staffId ? null : await nextOpening(serviceId);
      return {
        content: json({
          service: service.name,
          with: who ?? "anyone",
          range: `${from} to ${to}`,
          part_of_day: part,
          slots: [],
          nearest_opening_any_staff: next ? { day: next.day, label: dayShort(next.day), time: fmtTime12(next.start), start: fmtTime(next.start) } : null,
        }),
      };
    }
    const slots = picked.map((s) => ({
      day: s.day,
      label: dayShort(s.day),
      time: fmtTime12(s.start),
      start: fmtTime(s.start),
      free: s.staffIds.map((id) => name.get(id)),
    }));
    return {
      content: json({ service: service.name, with: who ?? "anyone", range: `${from} to ${to}`, part_of_day: part, slots, shown_to_customer_as_buttons: true }),
      chips: slots.slice(0, 8).map((s) => ({
        label: `${s.label} · ${s.time}`,
        message: `I'd like ${s.label} at ${s.time}${who ? ` with ${who}` : ""}, please.`,
      })),
    };
  },

  async propose_booking(input, ctx) {
    const f = fields(input, ["service_id", "staff_id", "day", "start", "name", "email", "phone", "note"]);
    const serviceId = int(f.service_id, "service_id");
    const staffId = staffChoice(f.staff_id);
    const d = day(f.day, "day");
    const start = time(f.start, "start");
    const name = text(f.name, "name", 2, 80);
    const mail = email(f.email);
    const phone = text(f.phone, "phone", 0, 30, true);
    const note = text(f.note, "note", 0, 500, true);

    const [services, staff] = await Promise.all([listServices({ activeOnly: true }), listStaff({ activeOnly: true })]);
    const service = services.find((s) => s.id === serviceId);
    if (!service) throw new InputError("No such service. Use an id from list_services.");
    let free: boolean;
    if (staffId) {
      if (!staff.some((s) => s.id === staffId && s.service_ids.includes(serviceId)))
        throw new InputError("That team member doesn't do this service.");
      free = await staffFreeAt(staffId, d, start, service.duration_min);
    } else {
      free = (await availability(serviceId, null)).some((x) => x.day === d && x.slots.some((s) => s.start === start));
    }
    if (!free)
      return { isError: true, content: "That time isn't free (it may have just been taken). Use find_open_times to offer the nearest alternatives." };

    const id = await createProposal(ctx.chatId, "book", { serviceId, staffId, day: d, start, name, email: mail, phone, note });
    const card: Card = {
      kind: "book",
      id,
      service: service.name,
      staff: staffId ? staff.find((s) => s.id === staffId)!.name : "First available",
      date: dayLong(d),
      time: fmtTime12(start),
      duration: duration(service.duration_min),
      price: money(service.price_cents),
      deposit: service.deposit_cents ? money(service.deposit_cents) : null,
    };
    return {
      card,
      content: json({
        shown_to_customer: "a booking card with a Confirm button",
        booked: false,
        next_step: service.deposit_cents
          ? `Nothing is booked yet. Tapping Confirm takes them to pay the ${money(service.deposit_cents)} deposit online, which secures the booking.`
          : "Nothing is booked yet. Ask them to check the card and tap Confirm.",
        expires_in_minutes: PROPOSAL_MINUTES,
      }),
    };
  },

  async lookup_booking(input) {
    const f = fields(input, ["code", "email"]);
    const b = await matchBooking(f);
    if (!b) return { isError: true, content: NOT_FOUND };
    return {
      content: json({
        code: b.code,
        service: b.service_name,
        staff_id: String(b.staff_id),
        with: b.staff_name,
        date: dayLong(b.day),
        day: b.day,
        time: fmtTime12(b.start_min),
        status: statusText(b),
        deposit_paid: b.paid_cents ? money(b.paid_cents) : null,
        refunded: b.refunded_cents ? money(b.refunded_cents) : null,
        due_at_studio: b.status === "confirmed" ? money(b.price_cents - b.paid_cents) : null,
        can_cancel_or_move_online: canCustomerCancel(b) && b.status === "confirmed",
        manage_link: `${appUrl()}/b/${b.code}`,
      }),
    };
  },

  async propose_cancel(input, ctx) {
    const f = fields(input, ["code", "email"]);
    const b = await matchBooking(f);
    if (!b) return { isError: true, content: NOT_FOUND };
    if (b.status === "cancelled" || b.hold_expired) return { isError: true, content: "That booking is already cancelled." };
    if (!canCustomerCancel(b))
      return {
        isError: true,
        content: b.status === "confirmed"
          ? `It's less than ${BUSINESS.cancelCutoffMin / 60} hours before the appointment, so it can't be cancelled online. They can call the studio on ${BUSINESS.phone}.`
          : `That booking is ${statusText(b)}, so there's nothing to cancel.`,
      };
    const refund = b.paid_cents - b.refunded_cents;
    const id = await createProposal(ctx.chatId, "cancel", { code: b.code });
    return {
      card: { kind: "cancel", id, code: b.code, service: b.service_name, staff: b.staff_name, date: dayLong(b.day), time: fmtTime12(b.start_min), refund: refund > 0 ? money(refund) : null },
      content: json({
        shown_to_customer: "a cancel card with a Confirm button",
        cancelled: false,
        refund_on_confirm: refund > 0 ? `${money(refund)} back to their card` : null,
        expires_in_minutes: PROPOSAL_MINUTES,
      }),
    };
  },

  async propose_reschedule(input, ctx) {
    const f = fields(input, ["code", "email", "day", "start"]);
    const d = day(f.day, "day");
    const start = time(f.start, "start");
    const b = await matchBooking(f);
    if (!b) return { isError: true, content: NOT_FOUND };
    if (b.status !== "confirmed")
      return {
        isError: true,
        content: b.status === "pending_payment" && !b.hold_expired
          ? "That booking is still waiting for its deposit. They can finish paying from the booking page, or cancel and book a new time."
          : `That booking is ${statusText(b)}, so it can't be moved.`,
      };
    if (!canCustomerCancel(b))
      return { isError: true, content: `It's less than ${BUSINESS.cancelCutoffMin / 60} hours before the appointment, so it can't be moved online. They can call ${BUSINESS.phone}.` };
    if (d === b.day && start === b.start_min) return { isError: true, content: "That's the time the booking already has." };
    if (!(await staffFreeAt(b.staff_id, d, start, b.end_min - b.start_min, b.id)))
      return {
        isError: true,
        content: `${b.staff_name} isn't free then. Use find_open_times with staff_id "${b.staff_id}" and service_id ${b.service_id} to find times.`,
      };
    const id = await createProposal(ctx.chatId, "reschedule", { code: b.code, day: d, start });
    return {
      card: {
        kind: "reschedule", id, code: b.code, service: b.service_name, staff: b.staff_name,
        from: `${dayShort(b.day)}, ${fmtTime12(b.start_min)}`,
        to: `${dayShort(d)}, ${fmtTime12(start)}`,
      },
      content: json({ shown_to_customer: "a move card with a Confirm button", moved: false, expires_in_minutes: PROPOSAL_MINUTES }),
    };
  },

  async handoff_to_staff(input, ctx) {
    const f = fields(input, ["name", "contact", "message"]);
    const name = text(f.name, "name", 2, 80);
    const contact = text(f.contact, "contact", 1, 120);
    if (!EMAIL_RE.test(contact) && contact.replace(/\D/g, "").length < 6)
      throw new InputError("contact must be an email address or a phone number.");
    const message = text(f.message, "message", 5, 1000);
    await addInbox(ctx.chatId, name, contact, message);
    await setOutcome(ctx.chatId, "handoff");
    return { content: json({ passed_to_team: true, reply_expected: "within one business day", phone_if_urgent: BUSINESS.phone }) };
  },
};

/** Run one tool call. Never throws: problems come back as an error result the model can relay or fix. */
export async function runTool(name: string, input: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const handler = handlers[name];
  if (!handler) return { isError: true, content: `Unknown tool ${name}.` };
  try {
    return await handler(input, ctx);
  } catch (err) {
    if (err instanceof InputError) return { isError: true, content: err.message };
    console.error(`[bot] tool ${name} failed`, err);
    return { isError: true, content: "Something went wrong on our side. Apologise and offer the booking page or a handoff to the team." };
  }
}
