/** Every read and write the pages use. Server only. */
import { CATEGORIES, HOURS, type Category } from "./demo";
import { intArr, type Db } from "./db";
import {
  addDays,
  daysBetween,
  daysOf,
  daysOfCover,
  localNow,
  stockStatus,
  suggestedOrder,
  weekday,
  windows,
  zonedToUtc,
  type LocalTime,
  type RangeId,
  type StockStatus,
  type Window,
} from "./metrics";

/** SQL for "order o falls inside window starting at parameter $i". */
const inWindow = (i: number) => `(o.day between $${i}::date and $${i + 1}::date and not (o.day = $${i + 1}::date and o.minute > $${i + 2}))`;
const wp = (w: Window) => [w.start, w.end, w.endMin];

export type Totals = { revenue: number; orders: number; cost: number };

async function totals(d: Db, w: Window): Promise<Totals> {
  const [r] = await d.query<Totals>(
    `select coalesce(sum(total_cents), 0)::float8 as revenue, count(*)::int as orders, coalesce(sum(cost_cents), 0)::float8 as cost
     from orders o where ${inWindow(1)}`,
    wp(w),
  );
  return r;
}

export type Point = { key: string; label: string; revenue: number; orders: number };
export type ProductRow = { id: number; name: string; category: Category; units: number; revenue: number };
export type HeatCell = { weekday: number; hour: number; avg: number };

const STOCK_LOOKBACK = 28;

export async function overview(d: Db, range: RangeId, now: LocalTime = localNow()) {
  const { current, previous, compareLabel } = windows(range, now);
  const [cur, prev] = await Promise.all([totals(d, current), totals(d, previous)]);

  let series: Point[];
  if (range === "today") {
    const rows = await d.query<{ h: number; revenue: number; orders: number }>(
      `select (minute / 60)::int as h, sum(total_cents)::float8 as revenue, count(*)::int as orders from orders o where ${inWindow(1)} group by 1`,
      wp(current),
    );
    const open = weekday(now.day) % 6 === 0 ? 8 : 7;
    series = Array.from({ length: 17 - open }, (_, i) => {
      const h = open + i;
      const r = rows.find((x) => x.h === h);
      return { key: String(h), label: String(h), revenue: r?.revenue ?? 0, orders: r?.orders ?? 0 };
    });
  } else {
    series = await daily(d, current);
  }
  // The daily strip always shows at least four weeks, so "today" still has a backdrop.
  const days = range === "today" ? await daily(d, { start: addDays(now.day, -27), end: now.day, endMin: now.minute }) : series;

  const top = await d.query<ProductRow>(
    `select p.id, p.name, p.category, sum(i.qty)::int as units, sum(i.qty * i.price_cents)::float8 as revenue
     from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id
     where ${inWindow(1)} group by p.id order by revenue desc, p.name limit 8`,
    wp(current),
  );

  const catRows = await d.query<{ category: Category; revenue: number; units: number }>(
    `select p.category, sum(i.qty * i.price_cents)::float8 as revenue, sum(i.qty)::int as units
     from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id
     where ${inWindow(1)} group by 1`,
    wp(current),
  );
  const categories = CATEGORIES.map((c) => ({ ...c, revenue: catRows.find((r) => r.category === c.id)?.revenue ?? 0, units: catRows.find((r) => r.category === c.id)?.units ?? 0 }));

  // Busiest hours use full days only (a half-finished today would drag its weekday down), at least a week.
  const heatDays = Math.max(7, daysBetween(current.start, current.end) + 1);
  const heatWindow: Window = { start: addDays(now.day, -heatDays), end: addDays(now.day, -1), endMin: 1439 };
  const heatRows = await d.query<{ day: string; h: number; n: number }>(
    `select o.day::text as day, (minute / 60)::int as h, count(*)::int as n from orders o where ${inWindow(1)} group by 1, 2`,
    wp(heatWindow),
  );
  const dayCount = Array(7).fill(0);
  for (const day of daysOf(heatWindow)) dayCount[weekday(day)]++;
  const sums = new Map<string, number>();
  for (const r of heatRows) sums.set(`${weekday(r.day)}:${r.h}`, (sums.get(`${weekday(r.day)}:${r.h}`) ?? 0) + r.n);
  const heat: HeatCell[] = [];
  for (let wd = 0; wd < 7; wd++) for (let h = 7; h < 17; h++) heat.push({ weekday: wd, hour: h, avg: dayCount[wd] ? (sums.get(`${wd}:${h}`) ?? 0) / dayCount[wd] : 0 });

  const reorder = (await productTable(d, now)).filter((p) => p.status === "low" || p.status === "out").sort((a, b) => (a.cover ?? 1e9) - (b.cover ?? 1e9));

  return {
    current,
    previous,
    compareLabel,
    cur,
    prev,
    series,
    days,
    top,
    categories,
    heat,
    heatDays: daysBetween(heatWindow.start, heatWindow.end) + 1,
    reorder,
  };
}

async function daily(d: Db, w: Window): Promise<Point[]> {
  const rows = await d.query<{ day: string; revenue: number; orders: number }>(
    `select o.day::text as day, sum(total_cents)::float8 as revenue, count(*)::int as orders from orders o where ${inWindow(1)} group by 1`,
    wp(w),
  );
  const by = new Map(rows.map((r) => [r.day, r]));
  return daysOf(w).map((day) => ({ key: day, label: day, revenue: by.get(day)?.revenue ?? 0, orders: by.get(day)?.orders ?? 0 }));
}

/* ---------- pace: today's running total against a usual day like it ---------- */

export type PacePoint = { minute: number; today: number | null; usual: number };
export type Pace = {
  open: number;
  close: number;
  now: number;
  points: PacePoint[];
  today: { revenue: number; orders: number };
  usualNow: { revenue: number; orders: number };
  usualDay: number;
  weeks: number;
};

/**
 * Cumulative revenue through the day in 15-minute steps, for today and for the average of
 * the same weekday over the last four weeks ("a usual Tuesday"). A café's Saturday is not its Monday,
 * so pace against the same weekday is the honest comparison.
 */
export async function pace(d: Db, now: LocalTime = localNow(), weeks = 4): Promise<Pace> {
  const { open, close } = HOURS(now.day);
  const past = Array.from({ length: weeks }, (_, k) => addDays(now.day, -7 * (k + 1)));
  const rows = await d.query<{ day: string; b: number; revenue: number; orders: number }>(
    `select o.day::text as day, (o.minute / 15)::int as b, sum(total_cents)::float8 as revenue, count(*)::int as orders
     from orders o
     where (o.day = any($1::date[])) or (o.day = $2::date and o.minute <= $3)
     group by 1, 2`,
    [`{${past.join(",")}}`, now.day, now.minute],
  );
  const usualBins = new Map<number, number>();
  const todayBins = new Map<number, number>();
  let usualNowRev = 0;
  let usualNowOrders = 0;
  let usualDay = 0;
  const today = { revenue: 0, orders: 0 };
  for (const r of rows) {
    if (r.day === now.day) {
      todayBins.set(r.b, (todayBins.get(r.b) ?? 0) + r.revenue);
      today.revenue += r.revenue;
      today.orders += r.orders;
    } else {
      usualBins.set(r.b, (usualBins.get(r.b) ?? 0) + r.revenue / weeks);
      usualDay += r.revenue / weeks;
    }
  }
  // "Usual by now" needs minute precision, not 15-minute bins.
  const [u] = await d.query<{ revenue: number; orders: number }>(
    `select coalesce(sum(total_cents), 0)::float8 as revenue, count(*)::int as orders from orders o where o.day = any($1::date[]) and o.minute <= $2`,
    [`{${past.join(",")}}`, now.minute],
  );
  usualNowRev = u.revenue / weeks;
  usualNowOrders = u.orders / weeks;

  const points: PacePoint[] = [];
  let tu = 0;
  let tt = 0;
  for (let m = open; m <= close; m += 15) {
    points.push({ minute: m, today: m <= now.minute ? tt : null, usual: tu });
    tu += usualBins.get(m / 15) ?? 0;
    tt += todayBins.get(m / 15) ?? 0;
  }
  // The live end of today's line sits exactly at "now".
  if (now.minute > open && now.minute < close && now.minute % 15 !== 0) {
    const i = points.findIndex((p) => p.minute > now.minute);
    points.splice(i, 0, { minute: now.minute, today: today.revenue, usual: points[i - 1].usual + (usualBins.get(Math.floor(now.minute / 15)) ?? 0) * ((now.minute % 15) / 15) });
  }
  return { open, close, now: now.minute, points, today, usualNow: { revenue: usualNowRev, orders: usualNowOrders }, usualDay, weeks };
}

/* ---------- products ---------- */

export type Product = {
  id: number;
  sku: string | null;
  name: string;
  category: Category;
  price_cents: number;
  cost_cents: number;
  track_stock: boolean;
  stock: number;
  reorder_at: number;
  active: boolean;
};

export type ProductStats = Product & {
  units28: number;
  revenue28: number;
  perDay: number;
  cover: number | null;
  status: StockStatus;
  margin: number; // percent
  suggest: number;
};

export async function productTable(d: Db, now: LocalTime = localNow()): Promise<ProductStats[]> {
  const from = addDays(now.day, -(STOCK_LOOKBACK - 1));
  const rows = await d.query<Product & { units28: number; revenue28: number }>(
    `select p.id, p.sku, p.name, p.category, p.price_cents, p.cost_cents, p.track_stock, p.stock, p.reorder_at, p.active,
            coalesce(s.units, 0)::int as units28, coalesce(s.revenue, 0)::float8 as revenue28
     from products p
     left join (
       select i.product_id, sum(i.qty) as units, sum(i.qty * i.price_cents) as revenue
       from order_items i join orders o on o.id = i.order_id
       where o.day >= $1::date group by 1
     ) s on s.product_id = p.id
     order by p.sort, p.id`,
    [from],
  );
  return rows.map((p) => {
    const perDay = p.units28 / STOCK_LOOKBACK;
    return {
      ...p,
      perDay,
      cover: p.track_stock ? daysOfCover(p.stock, p.units28, STOCK_LOOKBACK) : null,
      status: stockStatus(p),
      margin: p.price_cents ? ((p.price_cents - p.cost_cents) / p.price_cents) * 100 : 0,
      suggest: p.track_stock ? suggestedOrder(p.stock, p.reorder_at, perDay) : 0,
    };
  });
}

export async function productById(d: Db, id: number) {
  const all = await productTable(d);
  const p = all.find((x) => x.id === id);
  if (!p) return null;
  const moves = await d.query<{ id: number; day: string; minute: number; kind: string; qty: number; order_id: number | null; note: string }>(
    `select id, day::text as day, minute, kind, qty, order_id, note from stock_moves where product_id = $1 order by day desc, minute desc, id desc limit 40`,
    [id],
  );
  return { product: p, moves };
}

export class InputError extends Error {}

export type ProductInput = { name: string; category: Category; price_cents: number; cost_cents: number; track_stock: boolean; reorder_at: number; active: boolean };

export function checkProduct(p: ProductInput) {
  if (!p.name.trim() || p.name.length > 60) throw new InputError("Give the product a name (up to 60 characters).");
  if (!CATEGORIES.some((c) => c.id === p.category)) throw new InputError("Choose a category.");
  if (p.price_cents <= 0) throw new InputError("Price must be more than $0.");
  if (p.cost_cents < 0) throw new InputError("Cost can't be negative.");
  if (!Number.isInteger(p.reorder_at) || p.reorder_at < 0 || p.reorder_at > 9999) throw new InputError("Reorder point must be a whole number.");
}

export async function updateProduct(d: Db, id: number, p: ProductInput) {
  checkProduct(p);
  const rows = await d.query(
    `update products set name = $2, category = $3, price_cents = $4, cost_cents = $5, track_stock = $6, reorder_at = $7, active = $8 where id = $1 returning id`,
    [id, p.name.trim(), p.category, p.price_cents, p.cost_cents, p.track_stock, p.reorder_at, p.active],
  );
  if (!rows.length) throw new InputError("That product no longer exists.");
}

export async function createProduct(d: Db, p: ProductInput & { stock: number }, at: Date = new Date()) {
  checkProduct(p);
  if (!Number.isInteger(p.stock) || p.stock < 0 || p.stock > 99999) throw new InputError("Opening stock must be a whole number.");
  const now = localNow(at);
  return d.tx(async (q) => {
    const [{ id }] = await q<{ id: number }>(
      `insert into products (name, category, price_cents, cost_cents, track_stock, reorder_at, active, sort, stock)
       values ($1, $2, $3, $4, $5, $6, true, (select coalesce(max(sort), 0) + 1 from products), $7) returning id`,
      [p.name.trim(), p.category, p.price_cents, p.cost_cents, p.track_stock, p.reorder_at, p.track_stock ? p.stock : 0],
    );
    if (p.track_stock && p.stock > 0) {
      await q(`insert into stock_moves (product_id, day, minute, kind, qty, note) values ($1, $2, $3, 'opening', $4, 'Opening stock')`, [id, now.day, now.minute, p.stock]);
    }
    return id;
  });
}

/** A delivery arrives: stock goes up by qty. */
export async function receiveStock(d: Db, id: number, qty: number, note = "", at: Date = new Date()) {
  if (!Number.isInteger(qty) || qty < 1 || qty > 9999) throw new InputError("Enter how many arrived (1 to 9999).");
  const now = localNow(at);
  return d.tx(async (q) => {
    const rows = await q<{ stock: number }>(`update products set stock = stock + $2 where id = $1 and track_stock returning stock`, [id, qty]);
    if (!rows.length) throw new InputError("This product doesn't track stock.");
    await q(`insert into stock_moves (product_id, day, minute, kind, qty, note) values ($1, $2, $3, 'delivery', $4, $5)`, [id, now.day, now.minute, qty, note.trim().slice(0, 120) || "Delivery"]);
    return rows[0].stock;
  });
}

/** A stock count: set what's really on the shelf, and record the difference. */
export async function countStock(d: Db, id: number, count: number, reason = "", at: Date = new Date()) {
  if (!Number.isInteger(count) || count < 0 || count > 99999) throw new InputError("Enter the number on the shelf (0 or more).");
  const now = localNow(at);
  return d.tx(async (q) => {
    const [p] = await q<{ stock: number; track_stock: boolean }>(`select stock, track_stock from products where id = $1 for update`, [id]);
    if (!p || !p.track_stock) throw new InputError("This product doesn't track stock.");
    const diff = count - p.stock;
    if (diff === 0) return count;
    await q(`update products set stock = $2 where id = $1`, [id, count]);
    await q(`insert into stock_moves (product_id, day, minute, kind, qty, note) values ($1, $2, $3, 'adjust', $4, $5)`, [id, now.day, now.minute, diff, reason.trim().slice(0, 120) || "Stock count"]);
    return count;
  });
}

/* ---------- sales ---------- */

export class SaleError extends Error {}

export type SaleLine = { productId: number; qty: number };

/**
 * One sale, all or nothing: locks the products, refuses stock that isn't there,
 * writes the order, its items and the stock moves together.
 */
export async function recordSale(d: Db, input: SaleLine[], payment: "card" | "cash", at: Date = new Date()) {
  if (payment !== "card" && payment !== "cash") throw new SaleError("Choose card or cash.");
  const merged = new Map<number, number>();
  for (const l of input) {
    if (!Number.isInteger(l.productId) || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > 99) throw new SaleError("Each line needs a quantity from 1 to 99.");
    merged.set(l.productId, (merged.get(l.productId) ?? 0) + l.qty);
  }
  if (!merged.size) throw new SaleError("The cart is empty.");
  if (merged.size > 40) throw new SaleError("That's too many different items for one sale.");
  const now = localNow(at);
  const ids = [...merged.keys()].sort((a, b) => a - b);

  return d.tx(async (q) => {
    const prods = await q<{ id: number; name: string; price_cents: number; cost_cents: number; track_stock: boolean; stock: number; active: boolean }>(
      `select id, name, price_cents, cost_cents, track_stock, stock, active from products where id = any($1::text::int[]) order by id for update`,
      [intArr(ids)],
    );
    if (prods.length !== ids.length || prods.some((p) => !p.active)) throw new SaleError("Something in the cart isn't on sale any more. Refresh and try again.");
    for (const p of prods) {
      const qty = merged.get(p.id)!;
      if (p.track_stock && p.stock < qty) throw new SaleError(p.stock === 0 ? `${p.name} is sold out.` : `Only ${p.stock} × ${p.name} left.`);
    }
    const total = prods.reduce((s, p) => s + p.price_cents * merged.get(p.id)!, 0);
    const cost = prods.reduce((s, p) => s + p.cost_cents * merged.get(p.id)!, 0);
    const items = [...merged.values()].reduce((s, n) => s + n, 0);
    const [{ id }] = await q<{ id: number }>(
      `insert into orders (placed_at, day, minute, payment, total_cents, cost_cents, items, source) values ($1, $2, $3, $4, $5, $6, $7, 'register') returning id`,
      [zonedToUtc(now.day, now.minute).toISOString(), now.day, now.minute, payment, total, cost, items],
    );
    for (const p of prods) {
      const qty = merged.get(p.id)!;
      await q(`insert into order_items (order_id, product_id, qty, price_cents, cost_cents) values ($1, $2, $3, $4, $5)`, [id, p.id, qty, p.price_cents, p.cost_cents]);
      if (!p.track_stock) continue;
      // Guarded decrement: even without the row lock, stock can never go below zero.
      const ok = await q(`update products set stock = stock - $2 where id = $1 and stock >= $2 returning stock`, [p.id, qty]);
      if (!ok.length) throw new SaleError(`${p.name} just sold out.`);
      await q(`insert into stock_moves (product_id, day, minute, kind, qty, order_id) values ($1, $2, $3, 'sale', $4, $5)`, [p.id, now.day, now.minute, -qty, id]);
    }
    return { id, total, items };
  });
}

export type OrderRow = { id: number; day: string; minute: number; payment: "card" | "cash"; total_cents: number; items: number; source: string; summary: string };

export async function ordersPage(d: Db, w: Window, opts: { payment?: "card" | "cash"; page: number; per?: number }) {
  const per = opts.per ?? 50;
  const params: unknown[] = wp(w);
  let filter = "";
  if (opts.payment) {
    params.push(opts.payment);
    filter = ` and o.payment = $${params.length}`;
  }
  const [{ n, revenue }] = await d.query<{ n: number; revenue: number }>(
    `select count(*)::int as n, coalesce(sum(total_cents), 0)::float8 as revenue from orders o where ${inWindow(1)}${filter}`,
    params,
  );
  const rows = await d.query<OrderRow>(
    `select o.id, o.day::text as day, o.minute, o.payment, o.total_cents, o.items, o.source,
            (select string_agg(case when i.qty > 1 then i.qty || ' × ' || p.name else p.name end, ', ' order by p.sort)
             from order_items i join products p on p.id = i.product_id where i.order_id = o.id) as summary
     from orders o where ${inWindow(1)}${filter}
     order by o.day desc, o.minute desc, o.id desc
     limit ${per} offset ${Math.max(0, opts.page - 1) * per}`,
    params,
  );
  return { rows, total: n, revenue, pages: Math.max(1, Math.ceil(n / per)) };
}

export async function orderById(d: Db, id: number) {
  const [o] = await d.query<OrderRow & { cost_cents: number; placed_at: string }>(
    `select id, day::text as day, minute, payment, total_cents, cost_cents, items, source, placed_at::text as placed_at from orders where id = $1`,
    [id],
  );
  if (!o) return null;
  const lines = await d.query<{ product_id: number; name: string; category: Category; qty: number; price_cents: number; cost_cents: number }>(
    `select i.product_id, p.name, p.category, i.qty, i.price_cents, i.cost_cents from order_items i join products p on p.id = i.product_id where i.order_id = $1 order by p.sort`,
    [id],
  );
  return { order: o, lines };
}

/** Rows for the CSV export: one line per item, so it opens cleanly in a spreadsheet. */
export async function exportRows(d: Db, w: Window) {
  return d.query<{ id: number; day: string; minute: number; payment: string; product: string; category: string; qty: number; price_cents: number; cost_cents: number }>(
    `select o.id, o.day::text as day, o.minute, o.payment, p.name as product, p.category, i.qty, i.price_cents, i.cost_cents
     from orders o join order_items i on i.order_id = o.id join products p on p.id = i.product_id
     where ${inWindow(1)} order by o.day, o.minute, o.id, p.sort`,
    wp(w),
  );
}

export async function lastOrderId(d: Db) {
  const [r] = await d.query<{ id: number | null }>(`select max(id)::int as id from orders`);
  return r.id ?? 0;
}
