/**
 * One tiny database interface over two drivers:
 *  - DATABASE_URL set  → a real Postgres server (postgres.js), e.g. Neon/Supabase in production
 *  - otherwise         → PGlite, an embedded Postgres stored in ./.data (zero setup for local/demo)
 * Both speak the same SQL, so the rest of the app doesn't care which one is running.
 */
import path from "node:path";
import { addDays, nowIn, parseTime, weekday } from "./slots";
import { BUSINESS } from "./business";
import { seedBot } from "../bot/seed";
import { STAFF_COLORS } from "./look";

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
  // PGLITE_DIR lets tests use a throwaway database ("memory://")
  const pg = await PGlite.create(process.env.PGLITE_DIR || path.join(process.cwd(), ".data"));
  const run = (s: { query: typeof pg.query }): Query =>
    async <T,>(text: string, params: unknown[] = []) => (await s.query<T>(text, params)).rows;
  return { query: run(pg), tx: (fn) => pg.transaction((t) => fn(run(t))) };
}

const SCHEMA = /* sql */ `
create table if not exists services (
  id serial primary key,
  name text not null,
  description text not null default '',
  duration_min int not null check (duration_min between 5 and 480),
  price_cents int not null check (price_cents >= 0),
  active boolean not null default true,
  sort int not null default 0
);
create table if not exists staff (
  id serial primary key,
  name text not null,
  role text not null default '',
  color text not null default '#4F7CFF',
  active boolean not null default true,
  sort int not null default 0
);
create table if not exists staff_services (
  staff_id int not null references staff(id) on delete cascade,
  service_id int not null references services(id) on delete cascade,
  primary key (staff_id, service_id)
);
create table if not exists staff_hours (
  staff_id int not null references staff(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  start_min int not null,
  end_min int not null check (start_min < end_min),
  primary key (staff_id, weekday)
);
create table if not exists bookings (
  id serial primary key,
  code text not null unique,
  service_id int not null references services(id),
  staff_id int not null references staff(id),
  day date not null,
  start_min int not null,
  end_min int not null check (start_min < end_min),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null default '',
  note text not null default '',
  price_cents int not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled', 'no_show')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_staff_day on bookings (staff_id, day);

-- v1.1: deposits, payment holds, reminders, email outbox (safe to re-run)
alter table services add column if not exists deposit_cents int not null default 0;
alter table bookings add column if not exists deposit_cents int not null default 0;
alter table bookings add column if not exists paid_cents int not null default 0;
alter table bookings add column if not exists refunded_cents int not null default 0;
alter table bookings add column if not exists payment_ref text;
alter table bookings add column if not exists hold_expires_at timestamptz;
alter table bookings add column if not exists reminded_at timestamptz;
alter table bookings drop constraint if exists bookings_status_check;
alter table bookings add constraint bookings_status_check check (status in ('pending_payment', 'confirmed', 'completed', 'cancelled', 'no_show'));
create table if not exists outbox (
  id serial primary key,
  booking_id int references bookings(id) on delete set null,
  kind text not null,
  to_email text not null,
  subject text not null,
  html text not null,
  text_body text not null,
  status text not null check (status in ('sent', 'logged', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create unique index if not exists outbox_once on outbox (booking_id, kind) where kind in ('confirmation', 'reminder', 'cancellation') and status <> 'failed';

-- RonyBot: the AI receptionist (src/bot)
create table if not exists settings (
  key text primary key,
  value text not null
);
create table if not exists bot_chats (
  id text primary key,
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  ip_hash text not null default '',
  outcome text not null default 'question' check (outcome in ('question', 'booked', 'cancelled', 'rescheduled', 'handoff')),
  booking_code text,
  cost_micros int not null default 0,
  user_turns int not null default 0,
  pending_event text
);
create table if not exists bot_messages (
  id serial primary key,
  chat_id text not null references bot_chats(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists bot_messages_chat on bot_messages (chat_id, id);
create table if not exists bot_proposals (
  id text primary key,
  chat_id text not null references bot_chats(id) on delete cascade,
  kind text not null check (kind in ('book', 'cancel', 'reschedule')),
  payload jsonb not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  result text
);
create table if not exists inbox (
  id serial primary key,
  chat_id text references bot_chats(id) on delete set null,
  name text not null,
  contact text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
`;

/** Demo data so a fresh install looks like a real, busy salon. */
async function seed(db: Db) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from services");
  if (n > 0) return;
  await db.tx(async (q) => {
    // name, description, minutes, price, deposit (paid online when booking)
    const services: [string, string, number, number, number][] = [
      ["Haircut & style", "Wash, precision cut, and blow-dry finish.", 45, 5500, 0],
      ["Color & gloss", "Single-process color with a shine-boosting gloss.", 90, 12000, 3000],
      ["Beard trim", "Shape, line-up, and hot towel.", 20, 2500, 0],
      ["Signature facial", "Deep cleanse, exfoliation, and hydrating mask.", 60, 8500, 2000],
      ["Free consultation", "15 minutes to plan your look. No charge.", 15, 0, 0],
    ];
    for (const [i, s] of services.entries())
      await q("insert into services (name, description, duration_min, price_cents, deposit_cents, sort) values ($1, $2, $3, $4, $5, $6)", [...s, i]);

    const staff: [string, string, string, number[], [number, string, string][]][] = [
      // name, role, color, service sort indexes, [weekday, from, to]
      ["Ava Chen", "Senior stylist", "#b4532a", [0, 1, 4], [[2, "09:00", "17:00"], [3, "09:00", "17:00"], [4, "11:00", "19:00"], [5, "09:00", "17:00"], [6, "09:00", "15:00"]]],
      ["Noah Park", "Stylist & barber", "#33507e", [0, 2, 4], [[1, "10:00", "18:00"], [2, "10:00", "18:00"], [4, "10:00", "18:00"], [5, "10:00", "19:00"], [6, "09:00", "16:00"]]],
      ["Mia Torres", "Esthetician", "#7d6a2a", [3, 4], [[1, "09:00", "16:00"], [3, "09:00", "16:00"], [4, "12:00", "20:00"], [6, "10:00", "16:00"]]],
    ];
    for (const [i, [name, role, color, svc, hours]] of staff.entries()) {
      const [{ id }] = await q<{ id: number }>("insert into staff (name, role, color, sort) values ($1, $2, $3, $4) returning id", [name, role, color, i]);
      for (const s of svc) await q("insert into staff_services (staff_id, service_id) select $1, id from services where sort = $2", [id, s]);
      for (const [wd, from, to] of hours)
        await q("insert into staff_hours (staff_id, weekday, start_min, end_min) values ($1, $2, $3, $4)", [id, wd, parseTime(from), parseTime(to)]);
    }

    // two weeks of history and ten days ahead, so the calendar, stats and week chart look like a real salon
    const today = nowIn(BUSINESS.timeZone).day;
    const people = [
      "Emma Wilson", "Liam Brooks", "Olivia Reed", "James Carter", "Sofia Lopez", "Lucas Hayes", "Chloe Bennett", "Ethan Price",
      "Grace Kim", "Daniel Ortiz", "Hannah Moore", "Noel Grant", "Ruby Shah", "Owen Clarke", "Isla Novak", "Marco Rossi",
    ];
    const patterns = [[60, 210, 330], [0, 120, 270], [30, 180, 300, 420]];
    let k = 0;
    for (let d = -14; d < 10; d++) {
      const day = addDays(today, d);
      const shifts = await q<{ staff_id: number; start_min: number; end_min: number }>(
        "select staff_id, start_min, end_min from staff_hours where weekday = $1 order by staff_id",
        [weekday(day)],
      );
      for (const sh of shifts) {
        const svc = await q<{ id: number; duration_min: number; price_cents: number }>(
          "select s.id, s.duration_min, s.price_cents from services s join staff_services x on x.service_id = s.id where x.staff_id = $1 and s.price_cents > 0 order by s.sort",
          [sh.staff_id],
        );
        const slots = patterns[(d + 14 + sh.staff_id) % patterns.length];
        // busier in the past (it's history), lighter ahead so customers still find open times
        const count = d < 0 ? slots.length : 2 + ((d + sh.staff_id) % 2);
        for (const offset of slots.slice(0, count)) {
          const s = svc[(k + offset) % svc.length];
          const start = sh.start_min + offset;
          if (start + s.duration_min > sh.end_min) continue;
          const who = people[k++ % people.length];
          const status = d < 0 ? (k % 13 === 0 ? "no_show" : k % 9 === 0 ? "cancelled" : "completed") : d > 0 && k % 11 === 0 ? "cancelled" : "confirmed";
          await q(
            `insert into bookings (code, service_id, staff_id, day, start_min, end_min, customer_name, customer_email, price_cents, status, deposit_cents, paid_cents, refunded_cents, reminded_at)
             select $1::text, $2::int, $3::int, $4::date, $5::int, $6::int, $7::text, $8::text, $9::int, $10::text, deposit_cents, deposit_cents,
                    case when $10::text = 'cancelled' then deposit_cents else 0 end, now()
             from services where id = $2`,
            [`DEMO${String(k).padStart(4, "0")}`, s.id, sh.staff_id, day, start, start + s.duration_min, who, `${who.split(" ")[0].toLowerCase()}@example.com`, s.price_cents, status],
          );
        }
      }
    }
  });
}

const g = globalThis as unknown as { __ronybookDb?: Promise<Db> };

/** The shared, migrated, seeded database. */
export function db(): Promise<Db> {
  g.__ronybookDb ??= (async () => {
    const d = await connect();
    for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await d.query(stmt);
    await seed(d);
    await seedBot(d);
    // the demo team's old seed colours → the current ones (only if nobody changed them since)
    for (const [name, old, now] of STAFF_COLORS) await d.query("update staff set color = $3 where name = $1 and upper(color) = upper($2)", [name, old, now]);
    return d;
  })().catch((err) => {
    g.__ronybookDb = undefined; // retry on the next request instead of caching the failure
    throw err;
  });
  return g.__ronybookDb;
}
