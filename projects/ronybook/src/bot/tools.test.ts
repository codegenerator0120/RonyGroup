/**
 * RonyBot's tool layer against a real (in-memory) Postgres, seeded like the demo.
 * No model involved: these call the tools exactly as the agent loop does.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.PGLITE_DIR = "memory://";
const { runTool } = await import("./tools.ts");
const { confirmProposal } = await import("./confirm.ts");
const store = await import("./store.ts");
const data = await import("../lib/data.ts");
const { db } = await import("../lib/db.ts");
const { nowIn, addDays, parseTime } = await import("../lib/slots.ts");
const { BUSINESS } = await import("../lib/business.ts");

const today = nowIn(BUSINESS.timeZone).day;
const newChat = () => store.createChat("test-ip");
const parse = (s: string) => JSON.parse(s);

type Slot = { day: string; start: string; free: string[] };
/** Open times for a service, a few days out so notice periods never matter. */
async function openSlots(chatId: string, serviceId: number, staffId = "any"): Promise<Slot[]> {
  const r = await runTool(
    "find_open_times",
    { service_id: serviceId, staff_id: staffId, from_day: addDays(today, 2), to_day: addDays(today, 8), part_of_day: "any" },
    { chatId },
  );
  assert.equal(r.isError, undefined, r.content);
  return parse(r.content).slots;
}

test("list_services and list_team read the live catalogue", async () => {
  const chatId = await newChat();
  const services = parse((await runTool("list_services", {}, { chatId })).content);
  assert.equal(services.length, 5);
  assert.ok(services.find((s: { name: string; deposit_online: string | null }) => s.name === "Color & gloss" && s.deposit_online === "$30"));
  const facialists = parse((await runTool("list_team", { service_id: 4 }, { chatId })).content);
  assert.deepEqual(facialists.map((s: { name: string }) => s.name), ["Mia Torres"]);
  const info = parse((await runTool("get_studio_info", {}, { chatId })).content);
  assert.match(info.faq_notes, /Parking/);
  assert.equal(info.opening_hours.length, 7);
});

test("inputs are validated on the server, whatever the schema promised", async () => {
  const chatId = await newChat();
  const ctx = { chatId };
  const base = { service_id: 1, staff_id: "any", from_day: addDays(today, 1), to_day: addDays(today, 3), part_of_day: "any" };
  assert.match((await runTool("find_open_times", { ...base, extra: 1 }, ctx)).content, /Unknown field/);
  assert.match((await runTool("find_open_times", { ...base, from_day: "next friday" }, ctx)).content, /must be a date/);
  assert.match((await runTool("find_open_times", { ...base, service_id: 999 }, ctx)).content, /No such service/);
  assert.match((await runTool("find_open_times", { ...base, service_id: 4, staff_id: "1" }, ctx)).content, /doesn't do this service/);
  assert.match((await runTool("find_open_times", { ...base, from_day: addDays(today, 60), to_day: addDays(today, 61) }, ctx)).content, /days ahead/);
  assert.match((await runTool("propose_booking", { service_id: 1, staff_id: "any", day: addDays(today, 2), start: "25:00", name: "Al", email: "a@b.co" }, ctx)).content, /24-hour/);
  assert.match((await runTool("propose_booking", { service_id: 1, staff_id: "any", day: addDays(today, 2), start: "10:00", name: "Al", email: "nope" }, ctx)).content, /valid email/);
  assert.match((await runTool("no_such_tool", {}, ctx)).content, /Unknown tool/);
});

test("find_open_times returns at most 12 real slots in range, with chips", async () => {
  const chatId = await newChat();
  const r = await runTool(
    "find_open_times",
    { service_id: 1, staff_id: "any", from_day: addDays(today, 1), to_day: addDays(today, 7), part_of_day: "morning" },
    { chatId },
  );
  const { slots } = parse(r.content);
  assert.ok(slots.length > 0 && slots.length <= 12);
  for (const s of slots) {
    assert.ok(s.day >= addDays(today, 1) && s.day <= addDays(today, 7));
    assert.ok(parseTime(s.start) < 12 * 60, `${s.start} is not morning`);
  }
  assert.ok(r.chips && r.chips.length <= 8 && r.chips.length > 0);
});

test("propose_booking books nothing until Confirm, and Confirm works exactly once", async () => {
  const chatId = await newChat();
  const [slot] = await openSlots(chatId, 1);
  const before = (await data.bookingsOn(slot.day)).length;
  const r = await runTool(
    "propose_booking",
    { service_id: 1, staff_id: "any", day: slot.day, start: slot.start, name: "Test Person", email: "Test@Example.com" },
    { chatId },
  );
  assert.equal(r.card?.kind, "book");
  assert.equal((await data.bookingsOn(slot.day)).length, before, "nothing booked yet");

  const other = await newChat();
  assert.equal((await confirmProposal(other, r.card!.id)).ok, false, "another chat can't use this card");

  const ok = await confirmProposal(chatId, r.card!.id);
  assert.equal(ok.ok, true, ok.message);
  assert.match(ok.href!, /^\/b\/[A-F0-9]{10}\?new=1$/);
  assert.equal((await data.bookingsOn(slot.day)).length, before + 1);
  const again = await confirmProposal(chatId, r.card!.id);
  assert.deepEqual([again.ok, again.message], [false, "That card was already used."]);

  const chat = (await store.getChat(chatId))!;
  assert.equal(chat.outcome, "booked");
  assert.match(chat.pending_event!, /tapped Confirm on the book card/);
});

test("a taken time is refused at proposal and again at Confirm", async () => {
  const chatId = await newChat();
  const [slot] = await openSlots(chatId, 3, "2"); // beard trim with Noah
  const input = { service_id: 3, staff_id: "2", day: slot.day, start: slot.start, name: "First Person", email: "first@example.com" };
  const a = await runTool("propose_booking", input, { chatId });
  const b = await runTool("propose_booking", { ...input, name: "Second Person", email: "second@example.com" }, { chatId });
  assert.ok(a.card && b.card, "both proposals made while the time was free");
  assert.equal((await confirmProposal(chatId, a.card.id)).ok, true);
  const lost = await confirmProposal(chatId, b.card.id);
  assert.equal(lost.ok, false);
  assert.match(lost.message, /just taken/);
  const c = await runTool("propose_booking", input, { chatId });
  assert.equal(c.isError, true);
  assert.match(c.content, /isn't free/);
});

test("proposals expire after 10 minutes", async () => {
  const chatId = await newChat();
  const [slot] = await openSlots(chatId, 5);
  const r = await runTool("propose_booking", { service_id: 5, staff_id: "any", day: slot.day, start: slot.start, name: "Late Person", email: "late@example.com" }, { chatId });
  const { query } = await db();
  await query("update bot_proposals set expires_at = now() - interval '1 second' where id = $1", [r.card!.id]);
  const res = await confirmProposal(chatId, r.card!.id);
  assert.equal(res.ok, false);
  assert.match(res.message, /expired/);
});

test("deposit services go to payment after Confirm", async () => {
  const chatId = await newChat();
  const [slot] = await openSlots(chatId, 2);
  const r = await runTool("propose_booking", { service_id: 2, staff_id: "any", day: slot.day, start: slot.start, name: "Color Person", email: "color@example.com" }, { chatId });
  assert.equal(r.card?.kind === "book" && r.card.deposit, "$30");
  const res = await confirmProposal(chatId, r.card!.id);
  assert.equal(res.ok, true, res.message);
  assert.match(res.href!, /^\/pay\/[A-F0-9]{10}$/);
  const b = await data.getBooking(res.href!.split("/").pop()!);
  assert.equal(b?.status, "pending_payment");
});

/** A fresh booking made through the tools, returned with its code. */
async function bookViaBot(email: string, serviceId = 1) {
  const chatId = await newChat();
  const [slot] = await openSlots(chatId, serviceId);
  const r = await runTool("propose_booking", { service_id: serviceId, staff_id: "any", day: slot.day, start: slot.start, name: "Lookup Person", email }, { chatId });
  const res = await confirmProposal(chatId, r.card!.id);
  return { chatId, code: res.href!.split("/")[2].split("?")[0] };
}

test("lookup needs both code and email, and gives nothing away otherwise", async () => {
  const { chatId, code } = await bookViaBot("owner@example.com");
  const wrong = await runTool("lookup_booking", { code, email: "someone@else.com" }, { chatId });
  const missing = await runTool("lookup_booking", { code: "FFFFFFFFFF", email: "owner@example.com" }, { chatId });
  assert.equal(wrong.isError, true);
  assert.equal(wrong.content, missing.content, "same answer for a wrong email and a wrong code");
  assert.doesNotMatch(wrong.content, /Lookup Person/);
  const right = parse((await runTool("lookup_booking", { code: code.toLowerCase(), email: "OWNER@example.com" }, { chatId })).content);
  assert.equal(right.code, code);
  assert.equal(right.status, "confirmed");
  assert.equal(right.can_cancel_or_move_online, true);
});

test("reschedule moves the booking in one step and frees the old time", async () => {
  const { chatId, code } = await bookViaBot("mover@example.com", 3);
  const b = (await data.getBooking(code))!;
  const slots = await openSlots(chatId, 3, String(b.staff_id));
  const target = slots.find((s) => s.day !== b.day)!;
  const r = await runTool("propose_reschedule", { code, email: "mover@example.com", day: target.day, start: target.start }, { chatId });
  assert.equal(r.card?.kind, "reschedule", r.content);
  assert.equal((await data.getBooking(code))!.day, b.day, "not moved before Confirm");
  const res = await confirmProposal(chatId, r.card!.id);
  assert.equal(res.ok, true, res.message);
  const moved = (await data.getBooking(code))!;
  assert.deepEqual([moved.day, moved.start_min], [target.day, parseTime(target.start)]);
  assert.equal(await data.staffFreeAt(b.staff_id, b.day, b.start_min, b.end_min - b.start_min), true, "old time is free again");
  const { query } = await db();
  const [mail] = await query<{ n: number }>("select count(*)::int as n from outbox where booking_id = $1 and kind = 'rescheduled'", [b.id]);
  assert.equal(mail.n, 1);
});

test("cancel via the bot refunds through the normal lifecycle", async () => {
  const { chatId, code } = await bookViaBot("leaver@example.com");
  const r = await runTool("propose_cancel", { code, email: "leaver@example.com" }, { chatId });
  assert.equal(r.card?.kind, "cancel");
  const res = await confirmProposal(chatId, r.card!.id);
  assert.equal(res.ok, true, res.message);
  assert.equal((await data.getBooking(code))!.status, "cancelled");
  assert.equal((await store.getChat(chatId))!.outcome, "cancelled");
  const again = await runTool("propose_cancel", { code, email: "leaver@example.com" }, { chatId });
  assert.match(again.content, /already cancelled/);
});

test("online cancel and move are refused inside the 2-hour cutoff", async () => {
  const chatId = await newChat();
  const now = nowIn(BUSINESS.timeZone);
  const start = now.minute + 30;
  if (start + 30 >= 24 * 60) return; // too late in the day to build this case
  const { query } = await db();
  await query(
    `insert into bookings (code, service_id, staff_id, day, start_min, end_min, customer_name, customer_email, price_cents)
     values ('SOONSOON01', 1, 1, $1, $2, $3, 'Soon Person', 'soon@example.com', 5500)`,
    [now.day, start, start + 30],
  );
  const c = await runTool("propose_cancel", { code: "SOONSOON01", email: "soon@example.com" }, { chatId });
  assert.match(c.content, /can't be cancelled online/);
  const m = await runTool("propose_reschedule", { code: "SOONSOON01", email: "soon@example.com", day: addDays(today, 3), start: "10:00" }, { chatId });
  assert.match(m.content, /can't be moved online/);
});

test("handoff puts a message in the staff inbox", async () => {
  const chatId = await newChat();
  const before = await store.unreadInbox();
  assert.match((await runTool("handoff_to_staff", { name: "Pat", contact: "nope", message: "Call me please" }, { chatId })).content, /email address or a phone/);
  const r = await runTool("handoff_to_staff", { name: "Pat Lee", contact: "+1 555 010 2000", message: "Do you do hair for weddings?" }, { chatId });
  assert.equal(r.isError, undefined);
  assert.equal(await store.unreadInbox(), before + 1);
  assert.equal((await store.getChat(chatId))!.outcome, "handoff");
});

test("demo data and retention", async () => {
  const chats = await store.listChats();
  assert.ok(chats.length >= 4, "seeded demo conversations are listed");
  const { query } = await db();
  await query("update bot_chats set last_at = now() - interval '31 days' where id = $1", [chats[0].id]);
  assert.equal(await store.pruneBot(), 1);
});
