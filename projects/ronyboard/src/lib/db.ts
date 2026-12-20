/**
 * One small database interface over two drivers:
 *  - DATABASE_URL set → a real Postgres server (postgres.js), e.g. Neon/Supabase in production
 *  - otherwise        → PGlite, an embedded Postgres in ./.data (zero setup for local/demo)
 * Both speak the same SQL, so the rest of the app doesn't care which one runs.
 */
import path from "node:path";
import { MENU, STORY } from "./demo";
import { addDays, daysBetween, localNow, zonedToUtc, type LocalTime } from "./metrics";
import { simulate, type SimMove, type SimOrder, type SimProduct } from "./sim";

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
create table if not exists products (
  id serial primary key,
  sku text unique,
  name text not null,
  category text not null check (category in ('coffee', 'tea', 'food', 'retail')),
  price_cents int not null check (price_cents >= 0),
  cost_cents int not null check (cost_cents >= 0),
  track_stock boolean not null default false,
  stock int not null default 0 check (stock >= 0),
  reorder_at int not null default 0 check (reorder_at >= 0),
  active boolean not null default true,
  sort int not null default 0
);
create table if not exists orders (
  id serial primary key,
  placed_at timestamptz not null,
  day date not null,
  minute int not null check (minute between 0 and 1439),
  payment text not null check (payment in ('card', 'cash')),
  total_cents int not null check (total_cents >= 0),
  cost_cents int not null check (cost_cents >= 0),
  items int not null check (items > 0),
  source text not null default 'demo' check (source in ('demo', 'register'))
);
create index if not exists orders_day_minute on orders (day, minute);
create table if not exists order_items (
  order_id int not null references orders(id) on delete cascade,
  product_id int not null references products(id),
  qty int not null check (qty > 0),
  price_cents int not null,
  cost_cents int not null,
  primary key (order_id, product_id)
);
create index if not exists order_items_product on order_items (product_id);
create table if not exists stock_moves (
  id serial primary key,
  product_id int not null references products(id) on delete cascade,
  day date not null,
  minute int not null,
  kind text not null check (kind in ('opening', 'sale', 'delivery', 'adjust')),
  qty int not null check (qty <> 0),
  order_id int references orders(id) on delete cascade,
  note text not null default ''
);
create index if not exists stock_moves_product on stock_moves (product_id, id);
create table if not exists meta (key text primary key, value text not null);
`;

/* ---------- array literals: one round trip per table, on either driver ---------- */

export const intArr = (xs: (number | null)[]) => `{${xs.map((x) => (x === null ? "NULL" : String(x))).join(",")}}`;
export const textArr = (xs: string[]) => `{${xs.map((x) => `"${x.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")}}`;

const CHUNK = 4000;

async function reserveIds(q: Query, seq: string, n: number): Promise<number[]> {
  if (!n) return [];
  const rows = await q<{ id: number }>(`select nextval('${seq}')::int as id from generate_series(1, $1)`, [n]);
  return rows.map((r) => r.id);
}

/** Writes simulated orders, their items and stock moves, and applies the stock changes. */
export async function writeSim(q: Query, sim: { orders: SimOrder[]; moves: SimMove[] }) {
  const ids = await reserveIds(q, "orders_id_seq", sim.orders.length);
  for (let i = 0; i < sim.orders.length; i += CHUNK) {
    const part = sim.orders.slice(i, i + CHUNK);
    const pid = ids.slice(i, i + CHUNK);
    await q(
      `insert into orders (id, placed_at, day, minute, payment, total_cents, cost_cents, items, source)
       select * , 'demo' from unnest($1::text::int[], $2::text::timestamptz[], $3::text::date[], $4::text::int[], $5::text::text[], $6::text::int[], $7::text::int[], $8::text::int[])`,
      [
        intArr(pid),
        textArr(part.map((o) => zonedToUtc(o.day, o.minute).toISOString())),
        textArr(part.map((o) => o.day)),
        intArr(part.map((o) => o.minute)),
        textArr(part.map((o) => o.payment)),
        intArr(part.map((o) => o.total)),
        intArr(part.map((o) => o.cost)),
        intArr(part.map((o) => o.items)),
      ],
    );
  }
  const items = sim.orders.flatMap((o, i) => o.lines.map((l) => ({ ...l, order: ids[i] })));
  for (let i = 0; i < items.length; i += CHUNK) {
    const part = items.slice(i, i + CHUNK);
    await q(
      `insert into order_items (order_id, product_id, qty, price_cents, cost_cents)
       select * from unnest($1::text::int[], $2::text::int[], $3::text::int[], $4::text::int[], $5::text::int[])`,
      [intArr(part.map((l) => l.order)), intArr(part.map((l) => l.productId)), intArr(part.map((l) => l.qty)), intArr(part.map((l) => l.price)), intArr(part.map((l) => l.cost))],
    );
  }
  for (let i = 0; i < sim.moves.length; i += CHUNK) {
    const part = sim.moves.slice(i, i + CHUNK);
    await q(
      `insert into stock_moves (product_id, day, minute, kind, qty, order_id, note)
       select * from unnest($1::text::int[], $2::text::date[], $3::text::int[], $4::text::text[], $5::text::int[], $6::text::int[], $7::text::text[])`,
      [
        intArr(part.map((m) => m.productId)),
        textArr(part.map((m) => m.day)),
        intArr(part.map((m) => m.minute)),
        textArr(part.map((m) => m.kind)),
        intArr(part.map((m) => m.qty)),
        intArr(part.map((m) => (m.order === undefined ? null : ids[m.order]))),
        textArr(part.map((m) => m.note)),
      ],
    );
  }
  // Stock always equals the sum of its moves.
  await q(`update products p set stock = coalesce((select sum(qty) from stock_moves m where m.product_id = p.id), 0) where p.track_stock`);
}

export const SEED_WEEKS = 26;

async function simProducts(q: Query): Promise<SimProduct[]> {
  const rows = await q<{ id: number; sku: string | null; category: SimProduct["category"]; price_cents: number; cost_cents: number; track_stock: boolean; active: boolean }>(
    `select id, sku, category, price_cents, cost_cents, track_stock, active from products`,
  );
  return rows
    .filter((r) => r.sku && r.active)
    .map((r) => ({
      id: r.id,
      sku: r.sku!,
      category: r.category,
      price: r.price_cents,
      cost: r.cost_cents,
      track: r.track_stock,
      par: MENU.find((m) => m.sku === r.sku)?.track?.par ?? 0,
    }));
}

/** Fills an empty database with 26 weeks of Little Harbor Coffee, up to `now`. */
export async function seed(q: Query, now: LocalTime) {
  for (const [i, m] of MENU.entries()) {
    await q(
      `insert into products (sku, name, category, price_cents, cost_cents, track_stock, reorder_at, sort) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [m.sku, m.name, m.category, m.price, m.cost, !!m.track, m.track?.reorderAt ?? 0, i],
    );
  }
  const products = await simProducts(q);
  const startDay = addDays(now.day, -(SEED_WEEKS * 7 - 1));
  const span = daysBetween(startDay, now.day);
  const stock = new Map<number, number>();
  const opening: SimMove[] = products.filter((p) => p.track).map((p) => ({ productId: p.id, day: startDay, minute: 0, kind: "opening", qty: p.par, note: "Opening stock" }));
  for (const p of products) if (p.track) stock.set(p.id, p.par);
  const sim = simulate({
    from: null,
    to: now,
    startDay,
    products,
    stock,
    growth: (d) => daysBetween(startDay, d) / span,
    storyDay: addDays(now.day, -STORY.stockCountDaysAgo),
  });
  await writeSim(q, { orders: sim.orders, moves: [...opening, ...sim.moves] });
  await setGenerated(q, now);
}

async function setGenerated(q: Query, t: LocalTime) {
  await q(`insert into meta (key, value) values ('generated_until', $1) on conflict (key) do update set value = excluded.value`, [`${t.day} ${t.minute}`]);
}

/**
 * The demo shop keeps trading while nobody watches: orders from the last visit up to now
 * are filled in, so "Today" is always today. Real (register) sales are untouched.
 */
export async function catchUp(d: Db, now: LocalTime = localNow()) {
  await d.tx(async (q) => {
    const [row] = await q<{ value: string }>(`select value from meta where key = 'generated_until' for update`);
    if (!row) return;
    const [day, min] = row.value.split(" ");
    const from = { day, minute: Number(min) };
    if (from.day > now.day || (from.day === now.day && from.minute >= now.minute)) return;
    // Long gaps (the demo left off for weeks) only replay the last 14 days.
    const floor = addDays(now.day, -14);
    const start = from.day < floor ? { day: addDays(floor, -1), minute: 1439 } : from;
    const products = await simProducts(q);
    const stock = new Map((await q<{ id: number; stock: number }>(`select id, stock from products where track_stock for update`)).map((r) => [r.id, r.stock]));
    const sim = simulate({ from: start, to: now, startDay: addDays(start.day, 0), products, stock, growth: () => 1 });
    if (sim.orders.length || sim.moves.length) await writeSim(q, sim);
    await setGenerated(q, now);
  });
}

const g = globalThis as unknown as { __rbDb?: Promise<Db>; __rbCatch?: Promise<void> | null };

export function db(): Promise<Db> {
  return (g.__rbDb ??= (async () => {
    const d = await connect();
    for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await d.query(stmt);
    const [{ n }] = await d.query<{ n: number }>(`select count(*)::int as n from products`);
    if (n === 0) await d.tx((q) => seed(q, localNow()));
    return d;
  })().catch((e) => {
    g.__rbDb = undefined;
    throw e;
  }));
}

/** The database, with the demo shop caught up to the current minute. */
export async function liveDb(): Promise<Db> {
  const d = await db();
  if (process.env.RONYBOARD_DEMO_TRADING !== "off") {
    g.__rbCatch ??= catchUp(d).finally(() => (g.__rbCatch = null));
    await g.__rbCatch;
  }
  return d;
}

/** Wipes everything and seeds a fresh demo. */
export async function resetDemo() {
  const d = await db();
  await d.tx(async (q) => {
    await q(`truncate stock_moves, order_items, orders, products, meta restart identity cascade`);
    await seed(q, localNow());
  });
}
