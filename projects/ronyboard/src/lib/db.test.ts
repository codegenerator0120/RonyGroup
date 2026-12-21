/** Database behaviour against a throwaway in-memory Postgres with the full demo seed. */
process.env.PGLITE_DIR = "memory://";

import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "./db";
import { countStock, orderById, ordersPage, overview, pace, productTable, receiveStock, recordSale, SaleError } from "./data";
import { localNow, windows } from "./metrics";

const product = async (sku: string) => (await productTable(await db())).find((p) => p.sku === sku)!;
const moveSum = async (id: number) => {
  const [r] = await (await db()).query<{ s: number }>(`select coalesce(sum(qty), 0)::int as s from stock_moves where product_id = $1`, [id]);
  return r.s;
};

test("seed: stock equals the sum of its moves, and the story is set up", async () => {
  const d = await db();
  for (const p of (await productTable(d)).filter((x) => x.track_stock)) assert.equal(p.stock, await moveSum(p.id), p.name);
  assert.equal((await product("guji-beans")).status, "out");
  assert.equal((await product("decaf-beans")).status, "low");
});

test("a sale lowers stock and writes the order, items and moves together", async () => {
  const d = await db();
  const mug = await product("mug");
  const latte = await product("latte");
  const sale = await recordSale(d, [{ productId: mug.id, qty: 2 }, { productId: latte.id, qty: 1 }, { productId: mug.id, qty: 1 }], "cash");
  assert.equal(sale.total, mug.price_cents * 3 + latte.price_cents);
  assert.equal((await product("mug")).stock, mug.stock - 3);
  assert.equal((await product("mug")).stock, await moveSum(mug.id));
  const o = await orderById(d, sale.id);
  assert.equal(o?.order.source, "register");
  assert.equal(o?.lines.length, 2);
});

test("overselling is refused and changes nothing", async () => {
  const d = await db();
  const guji = await product("guji-beans");
  const before = await d.query<{ n: number }>(`select count(*)::int as n from orders`);
  await assert.rejects(recordSale(d, [{ productId: guji.id, qty: 1 }], "card"), (e: Error) => e instanceof SaleError && /sold out/.test(e.message));
  const decaf = await product("decaf-beans");
  await assert.rejects(recordSale(d, [{ productId: decaf.id, qty: decaf.stock + 1 }], "card"), /Only \d+ ×/);
  const after = await d.query<{ n: number }>(`select count(*)::int as n from orders`);
  assert.equal(after[0].n, before[0].n);
  assert.equal((await product("decaf-beans")).stock, decaf.stock);
});

test("two registers selling the last item at once: exactly one succeeds", async () => {
  const d = await db();
  const dripper = await product("dripper");
  await countStock(d, dripper.id, 1, "test");
  const results = await Promise.allSettled([
    recordSale(d, [{ productId: dripper.id, qty: 1 }], "card"),
    recordSale(d, [{ productId: dripper.id, qty: 1 }], "card"),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await product("dripper")).stock, 0);
  assert.equal((await product("dripper")).stock, await moveSum(dripper.id));
});

test("receiving stock brings an item back from sold out", async () => {
  const d = await db();
  const guji = await product("guji-beans");
  await receiveStock(d, guji.id, 24, "Roaster delivery");
  const after = await product("guji-beans");
  assert.equal(after.stock, 24);
  assert.equal(after.status, "ok");
  await assert.rejects(receiveStock(d, guji.id, 0), /how many/);
});

test("overview totals equal the sum of the orders", async () => {
  const d = await db();
  const now = localNow();
  for (const range of ["today", "7d", "30d", "90d"] as const) {
    const o = await overview(d, range, now);
    const list = await ordersPage(d, windows(range, now).current, { page: 1 });
    assert.equal(o.cur.revenue, list.revenue, range);
    assert.equal(o.cur.orders, list.total, range);
    assert.equal(o.series.reduce((s, p) => s + p.revenue, 0), o.cur.revenue, `${range} series`);
    assert.equal(o.categories.reduce((s, c) => s + c.revenue, 0), o.cur.revenue, `${range} categories`);
  }
});

test("pace: today's line ends at today's takings, and the usual day is the average of four", async () => {
  const d = await db();
  const now = { day: localNow().day, minute: 14 * 60 + 7 }; // mid-afternoon, off the 15-minute grid
  const p = await pace(d, now);
  const [t] = await d.query<{ r: number; n: number }>(`select coalesce(sum(total_cents), 0)::float8 as r, count(*)::int as n from orders where day = $1::date and minute <= $2`, [now.day, now.minute]);
  assert.equal(p.today.revenue, t.r);
  assert.equal(p.today.orders, t.n);
  const shown = p.points.filter((x) => x.today !== null);
  assert.equal(shown.at(-1)!.minute, now.minute, "today's line ends exactly at now");
  assert.equal(shown.at(-1)!.today, t.r);
  assert.ok(p.points.every((x, i) => i === 0 || (x.usual >= p.points[i - 1].usual && x.minute > p.points[i - 1].minute)), "cumulative and in order");
  assert.ok(Math.abs(p.points.at(-1)!.usual - p.usualDay) < 1e-6, "usual line ends at the usual day's total");
  assert.ok(p.usualNow.revenue > 0 && p.usualNow.revenue < p.usualDay);
});
