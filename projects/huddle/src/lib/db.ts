/**
 * One small database interface over two drivers:
 *  - DATABASE_URL set → a real Postgres server (postgres.js)
 *  - otherwise        → PGlite, an embedded Postgres in ./.data (zero setup)
 *
 * The demo team's posts are written ahead of time with their real timestamps; every read only
 * shows what has happened by "now". So Kenji's check-in appears at 9:30 in Tokyo without any
 * background job, and tests can travel in time by passing a different `at`.
 */
import path from "node:path";
import { checkinFor, TEAM } from "./team";
import { addDays, zonedToUtc } from "./time";
import { joinItems } from "./text";

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
export type Db = { query: Query; tx: <R>(fn: (q: Query) => Promise<R>) => Promise<R> };

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(url, { max: 5 });
    const run = (s: { unsafe: typeof sql.unsafe }): Query =>
      async <T,>(text: string, params: unknown[] = []) => (await s.unsafe(text, params as never[])) as unknown as T[];
    return { query: run(sql), tx: (fn) => sql.begin((t) => fn(run(t))) as never };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = await PGlite.create(process.env.PGLITE_DIR || path.join(process.cwd(), ".data"));
  const run = (s: { query: typeof pg.query }): Query =>
    async <T,>(text: string, params: unknown[] = []) => (await s.query<T>(text, params)).rows;
  return { query: run(pg), tx: (fn) => pg.transaction((t) => fn(run(t))) };
}

const SCHEMA = /* sql */ `
create table if not exists members (
  id serial primary key,
  key text unique,
  name text not null,
  role text not null default '',
  tz text not null,
  color text not null,
  kind text not null check (kind in ('team', 'guest', 'member')),
  usual_min int,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create table if not exists checkins (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  day date not null,
  posted_at timestamptz not null,
  done text not null default '',
  doing text not null default '',
  blocked text not null default '',
  edited_at timestamptz,
  unique (member_id, day)
);
create index if not exists checkins_posted on checkins (posted_at);
create table if not exists blockers (
  id serial primary key,
  checkin_id int not null references checkins(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  text text not null,
  created_at timestamptz not null
);
create index if not exists blockers_created on blockers (created_at);
create table if not exists blocker_actions (
  id serial primary key,
  blocker_id int not null references blockers(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  kind text not null check (kind in ('help', 'solve')),
  at timestamptz not null
);
create index if not exists blocker_actions_blocker on blocker_actions (blocker_id, kind, at);
create table if not exists replies (
  id serial primary key,
  checkin_id int not null references checkins(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  body text not null,
  created_at timestamptz not null
);
create index if not exists replies_checkin on replies (checkin_id, created_at);
create table if not exists reactions (
  checkin_id int not null references checkins(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null,
  primary key (checkin_id, member_id, emoji)
);
create table if not exists meta (key text primary key, value text not null);
`;

export const SEED_DAYS = 28;
export const AHEAD_DAYS = 2;

const plus = (d: Date, min: number) => new Date(d.getTime() + min * 60_000).toISOString();

/** Writes the demo team's check-ins (with replies, reactions, blockers) for local days from..to. */
export async function generate(q: Query, from: string, to: string) {
  const ids = new Map((await q<{ id: number; key: string }>(`select id, key from members where kind = 'team'`)).map((r) => [r.key, r.id]));
  for (const m of TEAM) {
    const me = ids.get(m.key);
    if (!me) continue;
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const c = checkinFor(m.key, day);
      if (!c) continue;
      const posted = zonedToUtc(day, c.minute, m.tz);
      const rows = await q<{ id: number }>(
        `insert into checkins (member_id, day, posted_at, done, doing, blocked) values ($1, $2, $3, $4, $5, $6)
         on conflict (member_id, day) do nothing returning id`,
        [me, day, posted.toISOString(), joinItems(c.done), joinItems(c.doing), joinItems(c.blocked.map((b) => b.text))],
      );
      if (!rows.length) continue;
      const cid = rows[0].id;
      for (const b of c.blocked) {
        const [{ id: bid }] = await q<{ id: number }>(`insert into blockers (checkin_id, member_id, text, created_at) values ($1, $2, $3, $4) returning id`, [cid, me, b.text, posted.toISOString()]);
        if (b.helper) await q(`insert into blocker_actions (blocker_id, member_id, kind, at) values ($1, $2, 'help', $3)`, [bid, ids.get(b.helper), plus(posted, b.helpAfterMin)]);
        await q(`insert into blocker_actions (blocker_id, member_id, kind, at) values ($1, $2, 'solve', $3)`, [bid, me, plus(posted, b.solveAfterMin)]);
      }
      for (const r of c.replies) {
        await q(`insert into replies (checkin_id, member_id, body, created_at) values ($1, $2, $3, $4)`, [cid, ids.get(r.from), r.body, plus(posted, r.afterMin)]);
      }
      for (const r of c.reactions) {
        await q(`insert into reactions (checkin_id, member_id, emoji, created_at) values ($1, $2, $3, $4) on conflict do nothing`, [cid, ids.get(r.from), r.emoji, plus(posted, r.afterMin)]);
      }
    }
  }
  await q(`insert into meta (key, value) values ('generated_through', $1) on conflict (key) do update set value = excluded.value`, [to]);
}

export async function seed(q: Query, today: string) {
  for (const m of TEAM) {
    await q(`insert into members (key, name, role, tz, color, kind, usual_min) values ($1, $2, $3, $4, $5, 'team', $6) on conflict (key) do nothing`, [
      m.key,
      m.name,
      m.role,
      m.tz,
      m.color,
      m.usualMin,
    ]);
  }
  await generate(q, addDays(today, -SEED_DAYS), addDays(today, AHEAD_DAYS));
}

const utcToday = (at: Date) => at.toISOString().slice(0, 10);

const g = globalThis as unknown as { __hdDb?: Promise<Db>; __hdGen?: Promise<void> | null };

export function db(): Promise<Db> {
  return (g.__hdDb ??= (async () => {
    const d = await connect();
    for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await d.query(stmt);
    const [{ n }] = await d.query<{ n: number }>(`select count(*)::int as n from members where kind = 'team'`);
    if (n === 0 && process.env.HUDDLE_DEMO !== "off") await d.tx((q) => seed(q, utcToday(new Date())));
    return d;
  })().catch((e) => {
    g.__hdDb = undefined;
    throw e;
  }));
}

/** The database with the demo team's posts written at least two days ahead. */
export async function liveDb(at: Date = new Date()): Promise<Db> {
  const d = await db();
  if (process.env.HUDDLE_DEMO === "off") return d;
  g.__hdGen ??= (async () => {
    const [row] = await d.query<{ value: string }>(`select value from meta where key = 'generated_through'`);
    if (!row) return;
    const want = addDays(utcToday(at), AHEAD_DAYS);
    if (row.value >= want) return;
    // Long gaps only replay the last SEED_DAYS days.
    const from = [addDays(row.value, 1), addDays(utcToday(at), -SEED_DAYS)].sort().at(-1)!;
    await d.tx((q) => generate(q, from, want));
  })().finally(() => (g.__hdGen = null));
  await g.__hdGen;
  return d;
}
