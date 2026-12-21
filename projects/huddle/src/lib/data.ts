/**
 * Every read and write. Two rules hold everywhere:
 *  1. Time: only things that happened at or before `at` exist.
 *  2. Privacy: a guest sees the team and themselves, never another guest.
 */
import type { Db, Query } from "./db";
import { EMOJI, joinItems, median, parseItems, splitItems, streak } from "./text";
import { addDays, isValidTz, localNow, mondayOf } from "./time";

export type Viewer = { id: number; name: string; tz: string; kind: "team" | "guest" | "member"; role: string; color: string };

/** SQL: member alias `m` is visible to viewer $1. */
const visible = (alias: string) => `(${alias}.kind <> 'guest' or ${alias}.id = $1)`;

export class InputError extends Error {}

export type Member = { id: number; name: string; role: string; tz: string; color: string; kind: string; usual_min: number | null; created_at: string };

export async function memberById(d: Db, id: number): Promise<Member | null> {
  const [m] = await d.query<Member>(`select id, name, role, tz, color, kind, usual_min, created_at::text as created_at from members where id = $1`, [id]);
  return m ?? null;
}

export async function visibleMembers(d: Db, v: Viewer): Promise<Member[]> {
  return d.query<Member>(`select id, name, role, tz, color, kind, usual_min, created_at::text as created_at from members m where ${visible("m")} order by (m.id = $1) desc, m.kind = 'guest', m.id`, [v.id]);
}

/* ---------- cards: a check-in with its replies, reactions and blockers ---------- */

export type Reply = { id: number; member_id: number; name: string; color: string; body: string; created_at: string };
export type BlockerState = {
  id: number;
  checkin_id: number;
  member_id: number;
  text: string;
  created_at: string;
  helper_id: number | null;
  helper_name: string | null;
  helped_at: string | null;
  solved_at: string | null;
  solved_by: number | null;
};
export type Card = {
  id: number;
  member_id: number;
  name: string;
  role: string;
  tz: string;
  color: string;
  kind: string;
  day: string;
  posted_at: string;
  edited_at: string | null;
  done: string[];
  doing: string[];
  blocked: string[];
  replies: Reply[];
  reactions: { emoji: string; count: number; mine: boolean; names: string[] }[];
  blockers: BlockerState[];
};

const BLOCKER_SELECT = /* sql */ `
  select b.id, b.checkin_id, b.member_id, b.text, b.created_at::text as created_at,
         h.member_id as helper_id, h.name as helper_name, h.at::text as helped_at,
         s.at::text as solved_at, s.member_id as solved_by
  from blockers b
  join members bm on bm.id = b.member_id
  left join lateral (
    select a.member_id, am.name, a.at from blocker_actions a join members am on am.id = a.member_id
    where a.blocker_id = b.id and a.kind = 'help' and a.at <= $2 and (am.kind <> 'guest' or am.id = $1)
    order by a.at desc limit 1
  ) h on true
  left join lateral (
    select a.member_id, a.at from blocker_actions a join members am on am.id = a.member_id
    where a.blocker_id = b.id and a.kind = 'solve' and a.at <= $2 and (am.kind <> 'guest' or am.id = $1)
    order by a.at desc limit 1
  ) s on true
  where b.created_at <= $2 and (bm.kind <> 'guest' or bm.id = $1)`;

async function cards(d: Db, v: Viewer, at: Date, where: string, params: unknown[], limit = 60): Promise<Card[]> {
  const rows = await d.query<Omit<Card, "done" | "doing" | "blocked" | "replies" | "reactions" | "blockers"> & { done: string; doing: string; blocked: string }>(
    `select c.id, c.member_id, m.name, m.role, m.tz, m.color, m.kind, c.day::text as day, c.posted_at::text as posted_at, c.edited_at::text as edited_at,
            c.done, c.doing, c.blocked
     from checkins c join members m on m.id = c.member_id
     where c.posted_at <= $2 and ${visible("m")} and (${where})
     order by c.posted_at desc limit ${limit}`,
    [v.id, at.toISOString(), ...params],
  );
  if (!rows.length) return [];
  const ids = `{${rows.map((r) => r.id).join(",")}}`;
  const [replies, reactions, blockers] = await Promise.all([
    d.query<Reply & { checkin_id: number }>(
      `select r.id, r.checkin_id, r.member_id, m.name, m.color, r.body, r.created_at::text as created_at
       from replies r join members m on m.id = r.member_id
       where r.checkin_id = any($3::text::int[]) and r.created_at <= $2 and ${visible("m")} order by r.created_at`,
      [v.id, at.toISOString(), ids],
    ),
    d.query<{ checkin_id: number; emoji: string; member_id: number; name: string }>(
      `select x.checkin_id, x.emoji, x.member_id, m.name from reactions x join members m on m.id = x.member_id
       where x.checkin_id = any($3::text::int[]) and x.created_at <= $2 and ${visible("m")} order by x.created_at`,
      [v.id, at.toISOString(), ids],
    ),
    d.query<BlockerState>(`${BLOCKER_SELECT} and b.checkin_id = any($3::text::int[]) order by b.id`, [v.id, at.toISOString(), ids]),
  ]);
  return rows.map((r) => ({
    ...r,
    done: splitItems(r.done),
    doing: splitItems(r.doing),
    blocked: splitItems(r.blocked),
    replies: replies.filter((x) => x.checkin_id === r.id),
    reactions: EMOJI.map((emoji) => {
      const xs = reactions.filter((x) => x.checkin_id === r.id && x.emoji === emoji);
      return { emoji, count: xs.length, mine: xs.some((x) => x.member_id === v.id), names: xs.map((x) => x.name) };
    }).filter((x) => x.count > 0),
    blockers: blockers.filter((b) => b.checkin_id === r.id),
  }));
}

/* ---------- today ---------- */

const ROUND_HOURS = 20;

export async function today(d: Db, v: Viewer, at: Date = new Date()) {
  const myDay = localNow(at, v.tz).day;
  const since = new Date(at.getTime() - ROUND_HOURS * 3_600_000).toISOString();
  const recent = await cards(d, v, at, `c.posted_at > $3 or (c.member_id = $1 and c.day = $4::date)`, [since, myDay]);
  const latest = new Map<number, Card>();
  for (const c of recent) if (!latest.has(c.member_id)) latest.set(c.member_id, c);
  const mine = recent.find((c) => c.member_id === v.id && c.day === myDay) ?? null;
  const round = [...latest.values()].filter((c) => c.member_id !== v.id);
  const members = await visibleMembers(d, v);
  const notYet = members.filter((m) => m.id !== v.id && !latest.has(m.id));
  const [{ n: openBlockers }] = await d.query<{ n: number }>(`select count(*)::int as n from (${BLOCKER_SELECT}) x where x.solved_at is null and x.created_at::timestamptz > $3`, [
    v.id,
    at.toISOString(),
    new Date(at.getTime() - 14 * 86_400_000).toISOString(),
  ]);
  return { myDay, mine, round, notYet, members, openBlockers };
}

/* ---------- writing a check-in ---------- */

export type CheckinInput = { done: string; doing: string; blocked: string };

/** One check-in per person per local day: posting again edits it. Blocked lines become blockers. */
export async function postCheckin(d: Db, v: Viewer, input: CheckinInput, at: Date = new Date()) {
  const done = parseItems(input.done);
  const doing = parseItems(input.doing);
  const blocked = parseItems(input.blocked);
  if (!done.length && !doing.length) throw new InputError("Add at least one thing you did or are doing.");
  const day = localNow(at, v.tz).day;
  const now = at.toISOString();
  return d.tx(async (q) => {
    const [existing] = await q<{ id: number }>(`select id from checkins where member_id = $1 and day = $2 for update`, [v.id, day]);
    let id: number;
    if (existing) {
      id = existing.id;
      await q(`update checkins set done = $2, doing = $3, blocked = $4, edited_at = $5 where id = $1`, [id, joinItems(done), joinItems(doing), joinItems(blocked), now]);
    } else {
      [{ id }] = await q<{ id: number }>(`insert into checkins (member_id, day, posted_at, done, doing, blocked) values ($1, $2, $3, $4, $5, $6) returning id`, [
        v.id,
        day,
        now,
        joinItems(done),
        joinItems(doing),
        joinItems(blocked),
      ]);
    }
    await syncBlockers(q, id, v.id, blocked, now);
    return { id, edited: !!existing };
  });
}

/** Keeps blockers whose text didn't change (and their help), drops removed ones, adds new ones. */
async function syncBlockers(q: Query, checkinId: number, memberId: number, lines: string[], now: string) {
  const current = await q<{ id: number; text: string }>(`select id, text from blockers where checkin_id = $1`, [checkinId]);
  for (const b of current) if (!lines.includes(b.text)) await q(`delete from blockers where id = $1`, [b.id]);
  for (const text of lines) {
    if (current.some((b) => b.text === text)) continue;
    await q(`insert into blockers (checkin_id, member_id, text, created_at) values ($1, $2, $3, $4)`, [checkinId, memberId, text, now]);
  }
}

/* ---------- reactions & replies ---------- */

async function visibleCheckin(d: Db, v: Viewer, id: number, at: Date) {
  const [c] = await d.query<{ id: number; member_id: number }>(
    `select c.id, c.member_id from checkins c join members m on m.id = c.member_id where c.id = $3 and c.posted_at <= $2 and ${visible("m")}`,
    [v.id, at.toISOString(), id],
  );
  if (!c) throw new InputError("That check-in isn't here any more.");
  return c;
}

export async function toggleReaction(d: Db, v: Viewer, checkinId: number, emoji: string, at: Date = new Date()) {
  if (!(EMOJI as readonly string[]).includes(emoji)) throw new InputError("Unknown reaction.");
  await visibleCheckin(d, v, checkinId, at);
  const del = await d.query(`delete from reactions where checkin_id = $1 and member_id = $2 and emoji = $3 returning emoji`, [checkinId, v.id, emoji]);
  if (!del.length) await d.query(`insert into reactions (checkin_id, member_id, emoji, created_at) values ($1, $2, $3, $4)`, [checkinId, v.id, emoji, at.toISOString()]);
  return !del.length;
}

export const REPLY_LIMIT = 40;

export async function addReply(d: Db, v: Viewer, checkinId: number, body: string, at: Date = new Date()) {
  const text = body.replace(/\s+/g, " ").trim();
  if (!text) throw new InputError("Write a reply first.");
  if (text.length > 500) throw new InputError("Keep replies under 500 characters.");
  await visibleCheckin(d, v, checkinId, at);
  const [{ n }] = await d.query<{ n: number }>(`select count(*)::int as n from replies where member_id = $1 and created_at > $2`, [v.id, new Date(at.getTime() - 86_400_000).toISOString()]);
  if (n >= REPLY_LIMIT) throw new InputError("That's a lot of replies today. Take a break and try tomorrow.");
  const [{ id }] = await d.query<{ id: number }>(`insert into replies (checkin_id, member_id, body, created_at) values ($1, $2, $3, $4) returning id`, [checkinId, v.id, text, at.toISOString()]);
  return id;
}

/* ---------- blockers ---------- */

export async function blockerState(d: Db, v: Viewer, id: number, at: Date = new Date()) {
  const [b] = await d.query<BlockerState>(`${BLOCKER_SELECT} and b.id = $3`, [v.id, at.toISOString(), id]);
  return b ?? null;
}

export async function offerHelp(d: Db, v: Viewer, id: number, at: Date = new Date()) {
  const b = await blockerState(d, v, id, at);
  if (!b) throw new InputError("That blocker isn't here any more.");
  if (b.solved_at) throw new InputError("Already solved.");
  if (b.member_id === v.id) throw new InputError("You can't help with your own blocker. Mark it solved when it's done.");
  if (b.helper_id === v.id) return;
  await d.query(`insert into blocker_actions (blocker_id, member_id, kind, at) values ($1, $2, 'help', $3)`, [id, v.id, at.toISOString()]);
}

export async function solveBlocker(d: Db, v: Viewer, id: number, at: Date = new Date()) {
  const b = await blockerState(d, v, id, at);
  if (!b) throw new InputError("That blocker isn't here any more.");
  if (b.solved_at) return;
  if (b.member_id !== v.id && b.helper_id !== v.id) throw new InputError("Only the person blocked or their helper can mark it solved.");
  await d.query(`insert into blocker_actions (blocker_id, member_id, kind, at) values ($1, $2, 'solve', $3)`, [id, v.id, at.toISOString()]);
}

export type BoardBlocker = BlockerState & { name: string; color: string; tz: string };

export async function blockerBoard(d: Db, v: Viewer, at: Date = new Date()) {
  const rows = await d.query<BoardBlocker>(
    `select x.*, m.name, m.color, m.tz from (${BLOCKER_SELECT}) x join members m on m.id = x.member_id
     where x.created_at::timestamptz > $3 order by x.created_at desc`,
    [v.id, at.toISOString(), new Date(at.getTime() - 14 * 86_400_000).toISOString()],
  );
  const open = rows.filter((b) => !b.solved_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const solved = rows.filter((b) => b.solved_at && Date.parse(b.solved_at) > at.getTime() - 7 * 86_400_000).sort((a, b) => b.solved_at!.localeCompare(a.solved_at!));
  const times = solved.map((b) => Date.parse(b.solved_at!) - Date.parse(b.created_at));
  return { open, solved, medianMs: median(times) };
}

/* ---------- week digest ---------- */

export async function week(d: Db, v: Viewer, monday: string, at: Date = new Date()) {
  const friday = addDays(monday, 4);
  // People who joined after this week don't belong in its grid.
  const members = (await visibleMembers(d, v)).filter((m) => m.kind === "team" || m.created_at.slice(0, 10) <= addDays(friday, 1));
  const posts = await cards(d, v, at, `c.day between $3::date and $4::date`, [monday, friday], 400);
  const days = [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
  const grid = members.map((m) => ({ member: m, days: days.map((day) => posts.some((p) => p.member_id === m.id && p.day === day)) }));
  const shipped = members
    .map((m) => ({
      member: m,
      items: posts
        .filter((p) => p.member_id === m.id)
        .sort((a, b) => a.day.localeCompare(b.day))
        .flatMap((p) => p.done.filter((x) => !/^Unblocked, /.test(x)))
        .filter((x, i, all) => all.indexOf(x) === i),
    }))
    .filter((x) => x.items.length);
  const blockers = posts.flatMap((p) => p.blockers);
  const solvedIn = blockers.filter((b) => b.solved_at);
  return {
    monday,
    friday,
    days,
    grid,
    shipped,
    checkins: posts.length,
    possible: grid.length * days.filter((d) => d <= localNow(at, v.tz).day).length,
    blockersOpened: blockers.length,
    blockersSolved: solvedIn.length,
    medianMs: median(solvedIn.map((b) => Date.parse(b.solved_at!) - Date.parse(b.created_at))),
  };
}

export const thisMonday = (v: Viewer, at: Date = new Date()) => mondayOf(localNow(at, v.tz).day);

/* ---------- person ---------- */

export async function person(d: Db, v: Viewer, id: number, at: Date = new Date()) {
  const [m] = await d.query<Member>(`select id, name, role, tz, color, kind, usual_min, created_at::text as created_at from members m where m.id = $3 and ${visible("m")} and $2::text is not null`, [v.id, at.toISOString(), id]);
  if (!m) return null;
  const posts = await cards(d, v, at, `c.member_id = $3`, [id], 14);
  const all = await d.query<{ day: string; minute: number }>(
    `select day::text as day, extract(hour from posted_at at time zone $3)::int * 60 + extract(minute from posted_at at time zone $3)::int as minute
     from checkins where member_id = $1 and posted_at <= $2 order by day desc limit 60`,
    [id, at.toISOString(), m.tz],
  );
  const usual = m.usual_min ?? median(all.slice(0, 10).map((x) => x.minute));
  return { member: m, posts, streak: streak(new Set(all.map((x) => x.day)), localNow(at, m.tz).day), usualMin: usual === null ? null : Math.round(usual), total: all.length };
}

/* ---------- people ---------- */

const COLORS = ["#2f6f62", "#7a4b2a", "#5b4a8a", "#2f5d8a", "#8a3b4f", "#4f6b2f", "#6b5a2f"];

export function checkName(name: string) {
  const n = name.replace(/\s+/g, " ").trim();
  if (n.length < 2 || n.length > 40) throw new InputError("Use a name between 2 and 40 characters.");
  if (/[<>{}]/.test(n)) throw new InputError("Use letters for your name.");
  return n;
}

export async function join(d: Db, name: string, tz: string, kind: "guest" | "member", role = "") {
  const n = checkName(name);
  const zone = isValidTz(tz) ? tz : "UTC";
  const [{ c }] = await d.query<{ c: number }>(`select count(*)::int as c from members`);
  const [{ id }] = await d.query<{ id: number }>(`insert into members (name, role, tz, color, kind) values ($1, $2, $3, $4, $5) returning id`, [
    n,
    role.trim().slice(0, 40) || (kind === "guest" ? "New teammate" : ""),
    zone,
    COLORS[c % COLORS.length],
    kind,
  ]);
  // Housekeeping: demo guests leave no trace after a week away.
  await d.query(`delete from members where kind = 'guest' and last_seen < now() - interval '7 days'`);
  return id;
}

export async function updateMe(d: Db, v: Viewer, name: string, tz: string, role: string) {
  const n = checkName(name);
  if (!isValidTz(tz)) throw new InputError("Pick a time zone from the list.");
  await d.query(`update members set name = $2, tz = $3, role = $4 where id = $1`, [v.id, n, tz, role.replace(/\s+/g, " ").trim().slice(0, 40)]);
}

/** Changes when anything visible to the viewer changes: the client polls it to refresh. */
export async function pulse(d: Db, v: Viewer, at: Date = new Date()) {
  const [r] = await d.query<{ s: string }>(
    `select concat_ws('|',
       (select max(c.posted_at)::text || count(*) || max(coalesce(c.edited_at, c.posted_at))::text from checkins c join members m on m.id = c.member_id where c.posted_at <= $2 and ${visible("m")}),
       (select count(*)::text from replies r join members m on m.id = r.member_id where r.created_at <= $2 and ${visible("m")}),
       (select count(*)::text from reactions x join members m on m.id = x.member_id where x.created_at <= $2 and ${visible("m")}),
       (select count(*)::text from blocker_actions a join members m on m.id = a.member_id where a.at <= $2 and ${visible("m")})
     ) as s`,
    [v.id, at.toISOString()],
  );
  return r.s;
}
