import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  clock,
  daysOf,
  daysOfCover,
  delta,
  deltaPoints,
  localNow,
  money,
  moneyCompact,
  moneyWhole,
  niceTicks,
  parseMoney,
  parseRange,
  stockStatus,
  suggestedOrder,
  windows,
  zonedToUtc,
} from "./metrics";
import { ordersForDay } from "./demo";
import { simulate } from "./sim";

test("days add across months and years", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("ranges parse with a safe fallback", () => {
  assert.equal(parseRange("30d"), "30d");
  assert.equal(parseRange("nope"), "7d");
  assert.equal(parseRange(undefined, "today"), "today");
});

test("N-day windows compare with the N days before, cut at the same time", () => {
  const w = windows("7d", { day: "2026-12-20", minute: 600 });
  assert.deepEqual(w.current, { start: "2026-12-14", end: "2026-12-20", endMin: 600 });
  assert.deepEqual(w.previous, { start: "2026-12-07", end: "2026-12-13", endMin: 600 });
  assert.equal(daysOf(w.current).length, 7);
  assert.equal(w.compareLabel, "previous 7 days");
});

test("Today compares with the same weekday last week, same time", () => {
  const w = windows("today", { day: "2026-12-19", minute: 615 }); // a Saturday
  assert.deepEqual(w.previous, { start: "2026-12-12", end: "2026-12-12", endMin: 615 });
  assert.equal(w.compareLabel, "last Sat, same time");
});

test("deltas say the change in words", () => {
  assert.deepEqual(delta(120, 100), { dir: "up", pct: 20, words: "up 20%" });
  assert.equal(delta(95, 100).words, "down 5%");
  assert.equal(delta(100.2, 100).words, "no change");
  assert.equal(delta(5, 0).words, "new");
  assert.equal(delta(0, 0).dir, "flat");
  assert.equal(deltaPoints(71.4, 70.6).words, "up 0.8 pts");
});

test("days of cover", () => {
  assert.equal(daysOfCover(14, 28, 28), 14); // 1 a day
  assert.equal(daysOfCover(0, 10, 28), 0);
  assert.equal(daysOfCover(5, 0, 28), null); // nothing sold: lasts indefinitely
});

test("stock status rules", () => {
  assert.equal(stockStatus({ track_stock: false, stock: 0, reorder_at: 5 }), "untracked");
  assert.equal(stockStatus({ track_stock: true, stock: 0, reorder_at: 5 }), "out");
  assert.equal(stockStatus({ track_stock: true, stock: 5, reorder_at: 5 }), "low");
  assert.equal(stockStatus({ track_stock: true, stock: 6, reorder_at: 5 }), "ok");
  assert.equal(suggestedOrder(2, 6, 1), 12); // two weeks at 1/day = 14, minus the 2 on the shelf
  assert.equal(suggestedOrder(0, 6, 0), 12); // nothing selling: back to twice the reorder point
});

test("money formats", () => {
  assert.equal(money(123456), "$1,234.56");
  assert.equal(moneyWhole(123456), "$1,235");
  assert.equal(moneyCompact(80000), "$800");
  assert.equal(moneyCompact(125000), "$1.3k");
  assert.equal(moneyCompact(1500000), "$15k");
  assert.equal(parseMoney("$4.50"), 450);
  assert.equal(parseMoney("1,200"), 120000);
  assert.equal(parseMoney("4.555"), null);
  assert.equal(parseMoney("abc"), null);
});

test("nice ticks cover the max", () => {
  assert.deepEqual(niceTicks(180000), [0, 50000, 100000, 150000, 200000]);
  assert.deepEqual(niceTicks(9), [0, 2.5, 5, 7.5, 10]);
});

test("time zone conversions round-trip, both sides of DST", () => {
  for (const day of ["2026-07-01", "2026-12-20"]) {
    const t = zonedToUtc(day, 8 * 60 + 15);
    assert.deepEqual(localNow(t), { day, minute: 495 });
  }
  assert.equal(clock(495), "8:15 AM");
  assert.equal(clock(780), "1:00 PM");
});

test("the demo generator is deterministic and café-shaped", () => {
  const a = ordersForDay("2026-12-19", 1);
  assert.deepEqual(a, ordersForDay("2026-12-19", 1));
  const sat = a.length;
  const tue = ordersForDay("2026-12-15", 1).length;
  assert.ok(sat > tue, `Saturday (${sat}) should be busier than Tuesday (${tue})`);
  assert.ok(a.every((o, i) => i === 0 || a[i - 1].minute <= o.minute));
  assert.ok(a.every((o) => o.minute >= 480 && o.minute < 1020), "weekend hours 8–5");
});

test("simulation never sells stock that isn't there", () => {
  const products = [
    { id: 1, sku: "latte", category: "coffee" as const, price: 500, cost: 90, track: false, par: 0 },
    { id: 2, sku: "house-beans", category: "retail" as const, price: 1600, cost: 720, track: true, par: 2 },
  ];
  const stock = new Map([[2, 2]]);
  const sim = simulate({ from: null, to: { day: "2026-12-14", minute: 1439 }, startDay: "2026-12-01", products, stock, growth: () => 1 });
  const sold = -sim.moves.filter((m) => m.kind === "sale").reduce((s, m) => s + m.qty, 0);
  const delivered = sim.moves.filter((m) => m.kind === "delivery").reduce((s, m) => s + m.qty, 0);
  assert.equal(stock.get(2), 2 + delivered - sold);
  assert.ok(stock.get(2)! >= 0);
});
