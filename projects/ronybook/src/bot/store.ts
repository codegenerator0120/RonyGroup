/** RonyBot's own tables: settings, chats + transcript, Confirm proposals, and the staff inbox. Server-only. */
import { randomBytes } from "node:crypto";
import { db } from "../lib/db";
import { BUSINESS } from "../lib/business";

/* ---------- settings ---------- */

export type BotSettings = { enabled: boolean; greeting: string; faq: string };

export const DEFAULT_GREETING = `Hi! I'm Lumen's assistant. I can find you a time, book it, move it or cancel it, and answer questions about the studio.`;
export const DEFAULT_FAQ = [
  "Parking: free street parking on Market Street after 6 pm, and a paid garage on 3rd Avenue, two minutes' walk.",
  "Running late: we hold your slot for 10 minutes. After that we may need to shorten or move the appointment.",
  "Products: we use and sell Davines and Oribe. Ask your stylist for samples.",
  "Kids: haircuts for children under 12 are $35. Book a regular haircut and add a note.",
  "Accessibility: step-free entrance and an accessible restroom.",
  "Payment: card, Apple Pay or cash at the studio. Deposits are paid online when you book.",
].join("\n");

export async function getSettings(): Promise<BotSettings> {
  const { query } = await db();
  const rows = await query<{ key: string; value: string }>("select key, value from settings where key like 'bot.%'");
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    enabled: (m.get("bot.enabled") ?? "1") === "1",
    greeting: m.get("bot.greeting") ?? DEFAULT_GREETING,
    faq: m.get("bot.faq") ?? DEFAULT_FAQ,
  };
}

export async function saveSettings(s: BotSettings) {
  const { tx } = await db();
  await tx(async (q) => {
    for (const [key, value] of [["bot.enabled", s.enabled ? "1" : "0"], ["bot.greeting", s.greeting], ["bot.faq", s.faq]])
      await q("insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value", [key, value]);
  });
}

/* ---------- chats ---------- */

export type Outcome = "question" | "booked" | "cancelled" | "rescheduled" | "handoff";
export type Chat = {
  id: string; started_at: string; last_at: string; outcome: Outcome; booking_code: string | null;
  cost_micros: number; user_turns: number; pending_event: string | null; preview: string;
};
export type StoredMessage = { id: number; role: "user" | "assistant" | "system"; content: unknown; created_at: string };

/** Chat ids are long random tokens: knowing one is what lets a browser continue that chat. */
export async function createChat(ipHash: string): Promise<string> {
  const { query } = await db();
  const id = randomBytes(16).toString("hex");
  await query("insert into bot_chats (id, ip_hash) values ($1, $2)", [id, ipHash]);
  return id;
}

export async function getChat(id: string): Promise<Chat | null> {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const { query } = await db();
  const [row] = await query<Chat>(
    `select c.id, c.started_at::text, c.last_at::text, c.outcome, c.booking_code, c.cost_micros, c.user_turns, c.pending_event, '' as preview
     from bot_chats c where c.id = $1`,
    [id],
  );
  return row ?? null;
}

export async function chatsStartedSince(ipHash: string, minutes: number): Promise<number> {
  const { query } = await db();
  const [{ n }] = await query<{ n: number }>(
    "select count(*)::int as n from bot_chats where ip_hash = $1 and started_at > now() - make_interval(mins => $2)",
    [ipHash, minutes],
  );
  return n;
}

export async function loadMessages(chatId: string): Promise<StoredMessage[]> {
  const { query } = await db();
  return query<StoredMessage>(
    "select id, role, content, to_char(created_at at time zone $2, 'HH24:MI') as created_at from bot_messages where chat_id = $1 order by id",
    [chatId, BUSINESS.timeZone],
  );
}

export async function appendMessage(chatId: string, role: StoredMessage["role"], content: unknown) {
  const { query } = await db();
  await query("insert into bot_messages (chat_id, role, content) values ($1, $2, $3::jsonb)", [chatId, role, JSON.stringify(content)]);
  await query("update bot_chats set last_at = now() where id = $1", [chatId]);
}

export async function countTurn(chatId: string) {
  const { query } = await db();
  await query("update bot_chats set user_turns = user_turns + 1 where id = $1", [chatId]);
}

export async function addCost(chatId: string, micros: number) {
  const { query } = await db();
  await query("update bot_chats set cost_micros = cost_micros + $2 where id = $1", [chatId, Math.round(micros)]);
}

const RANK: Record<Outcome, number> = { question: 0, handoff: 1, booked: 2, rescheduled: 2, cancelled: 2 };

/** Record what a chat achieved. A booking/cancel/move outranks a handoff, which outranks a plain question. */
export async function setOutcome(chatId: string, outcome: Outcome, bookingCode?: string) {
  const { query } = await db();
  const [c] = await query<{ outcome: Outcome }>("select outcome from bot_chats where id = $1", [chatId]);
  if (!c) return;
  if (RANK[outcome] >= RANK[c.outcome])
    await query("update bot_chats set outcome = $2, booking_code = coalesce($3, booking_code) where id = $1", [chatId, outcome, bookingCode ?? null]);
}

/** Something that happened outside the model (a Confirm click). The next turn tells the model about it. */
export async function setPendingEvent(chatId: string, text: string | null) {
  const { query } = await db();
  await query("update bot_chats set pending_event = $2 where id = $1", [chatId, text]);
}

/** Dashboard list, newest first, with the customer's first message as a preview. */
export async function listChats(limit = 60): Promise<Chat[]> {
  const { query } = await db();
  return query<Chat>(
    `select c.id, to_char(c.started_at at time zone $2, 'YYYY-MM-DD HH24:MI') as started_at, c.last_at::text, c.outcome, c.booking_code,
            c.cost_micros, c.user_turns, c.pending_event,
            coalesce((select m.content->0->>'text' from bot_messages m where m.chat_id = c.id and m.role = 'user'
                      and jsonb_typeof(m.content) = 'array' and m.content->0->>'type' = 'text' order by m.id limit 1), '') as preview
     from bot_chats c where c.user_turns > 0 order by c.started_at desc limit $1`,
    [limit, BUSINESS.timeZone],
  );
}

export async function botStats(days = 7) {
  const { query } = await db();
  const [r] = await query<{ chats: number; booked: number; handoffs: number; cost: number }>(
    `select count(*)::int as chats,
            count(*) filter (where outcome in ('booked', 'rescheduled'))::int as booked,
            count(*) filter (where outcome = 'handoff')::int as handoffs,
            coalesce(sum(cost_micros), 0)::int as cost
     from bot_chats where user_turns > 0 and started_at > now() - make_interval(days => $1)`,
    [days],
  );
  return r;
}

/* ---------- proposals (the Confirm step) ---------- */

export type ProposalKind = "book" | "cancel" | "reschedule";
export const PROPOSAL_MINUTES = 10;

export async function createProposal(chatId: string, kind: ProposalKind, payload: unknown): Promise<string> {
  const { query } = await db();
  const id = randomBytes(9).toString("base64url");
  await query(
    "insert into bot_proposals (id, chat_id, kind, payload, expires_at) values ($1, $2, $3, $4::jsonb, now() + make_interval(mins => $5))",
    [id, chatId, kind, JSON.stringify(payload), PROPOSAL_MINUTES],
  );
  return id;
}

/**
 * Claim a proposal for execution. Atomic, so a double click (or a replayed request) can run it only once.
 * Returns why not, if it can't be used.
 */
export async function claimProposal(
  chatId: string,
  id: string,
): Promise<{ ok: true; kind: ProposalKind; payload: Record<string, unknown> } | { ok: false; reason: "missing" | "used" | "expired" }> {
  const { query } = await db();
  const [row] = await query<{ kind: ProposalKind; payload: Record<string, unknown> }>(
    "update bot_proposals set used_at = now() where id = $1 and chat_id = $2 and used_at is null and expires_at > now() returning kind, payload",
    [id, chatId],
  );
  if (row) return { ok: true, ...row };
  const [why] = await query<{ used: boolean }>("select used_at is not null as used from bot_proposals where id = $1 and chat_id = $2", [id, chatId]);
  return { ok: false, reason: !why ? "missing" : why.used ? "used" : "expired" };
}

export async function finishProposal(id: string, result: string) {
  const { query } = await db();
  await query("update bot_proposals set result = $2 where id = $1", [id, result.slice(0, 300)]);
}

/* ---------- inbox (handoffs to a human) ---------- */

export type InboxItem = { id: number; chat_id: string | null; name: string; contact: string; message: string; read: boolean; created_at: string };

export async function addInbox(chatId: string | null, name: string, contact: string, message: string): Promise<number> {
  const { query } = await db();
  const [{ id }] = await query<{ id: number }>(
    "insert into inbox (chat_id, name, contact, message) values ($1, $2, $3, $4) returning id",
    [chatId, name, contact, message],
  );
  return id;
}

export async function listInbox(): Promise<InboxItem[]> {
  const { query } = await db();
  return query<InboxItem>(
    `select id, chat_id, name, contact, message, read_at is not null as read,
            to_char(created_at at time zone $1, 'YYYY-MM-DD HH24:MI') as created_at
     from inbox order by (read_at is null) desc, id desc limit 100`,
    [BUSINESS.timeZone],
  );
}

export async function unreadInbox(): Promise<number> {
  const { query } = await db();
  const [{ n }] = await query<{ n: number }>("select count(*)::int as n from inbox where read_at is null");
  return n;
}

export async function setInboxRead(id: number, read: boolean) {
  const { query } = await db();
  await query(`update inbox set read_at = ${read ? "now()" : "null"} where id = $1`, [id]);
}

/* ---------- retention ---------- */

/** Transcripts are kept 30 days; unused proposals a day. Returns the number of chats deleted. */
export async function pruneBot(days = 30): Promise<number> {
  const { query } = await db();
  await query("delete from bot_proposals where expires_at < now() - interval '1 day'");
  const rows = await query("delete from bot_chats where last_at < now() - make_interval(days => $1) returning id", [days]);
  return rows.length;
}
