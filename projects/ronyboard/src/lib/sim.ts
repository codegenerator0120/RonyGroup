/**
 * Plays the demo café forward in time: orders from the generator, weekly deliveries,
 * and stock that really runs out (a customer can't buy the last bag twice).
 * Pure: takes the current stock, returns rows to insert. db.ts writes them.
 */
import { STORY, ordersForDay, type Category } from "./demo";
import { addDays, weekday, type LocalTime } from "./metrics";

export type SimProduct = { id: number; sku: string; category: Category; price: number; cost: number; track: boolean; par: number };
export type SimLine = { productId: number; qty: number; price: number; cost: number };
export type SimOrder = { day: string; minute: number; payment: "card" | "cash"; total: number; cost: number; items: number; lines: SimLine[] };
export type SimMove = { productId: number; day: string; minute: number; kind: "opening" | "sale" | "delivery" | "adjust"; qty: number; note: string; order?: number };

const after = (a: LocalTime, b: LocalTime) => a.day > b.day || (a.day === b.day && a.minute > b.minute);

export const DELIVERY_MINUTE = 6 * 60; // Tuesdays, 6:00, before opening

export function simulate(opts: {
  from: LocalTime | null; // exclusive; null = start of `startDay`
  to: LocalTime; // inclusive
  startDay: string;
  products: SimProduct[];
  stock: Map<number, number>; // mutated
  growth: (day: string) => number;
  storyDay?: string; // seed only: the day of the stock count that sets up low / sold-out items
}): { orders: SimOrder[]; moves: SimMove[] } {
  const { to, products, stock } = opts;
  const from = opts.from ?? { day: addDays(opts.startDay, -1), minute: 1439 };
  const bySku = new Map(products.map((p) => [p.sku, p]));
  const storyIds = new Set(Object.keys(STORY.counts).map((s) => bySku.get(s)?.id));
  const orders: SimOrder[] = [];
  const moves: SimMove[] = [];
  const inRange = (t: LocalTime) => after(t, from) && !after(t, to);

  for (let day = from.day < opts.startDay ? opts.startDay : from.day; day <= to.day; day = addDays(day, 1)) {
    // Weekly delivery tops everything up to par. Story items (after the stock count) wait for the owner.
    if (weekday(day) === 2 && inRange({ day, minute: DELIVERY_MINUTE })) {
      for (const p of products) {
        const waiting = storyIds.has(p.id) && (!opts.storyDay || day > opts.storyDay);
        if (!p.track || waiting) continue;
        const qty = p.par - (stock.get(p.id) ?? 0);
        if (qty > 0) {
          moves.push({ productId: p.id, day, minute: DELIVERY_MINUTE, kind: "delivery", qty, note: "Weekly delivery" });
          stock.set(p.id, p.par);
        }
      }
    }

    for (const o of ordersForDay(day, opts.growth(day))) {
      if (!inRange({ day, minute: o.minute })) continue;
      const lines: SimLine[] = [];
      for (const l of o.lines) {
        const p = bySku.get(l.sku);
        if (!p) continue;
        if (p.track && (stock.get(p.id) ?? 0) < l.qty) continue; // sold out: the customer skips it
        lines.push({ productId: p.id, qty: l.qty, price: p.price, cost: p.cost });
      }
      if (!lines.length) continue;
      const idx = orders.length;
      orders.push({
        day,
        minute: o.minute,
        payment: o.payment,
        total: lines.reduce((s, l) => s + l.qty * l.price, 0),
        cost: lines.reduce((s, l) => s + l.qty * l.cost, 0),
        items: lines.reduce((s, l) => s + l.qty, 0),
        lines,
      });
      for (const l of lines) {
        const p = products.find((x) => x.id === l.productId)!;
        if (!p.track) continue;
        stock.set(p.id, (stock.get(p.id) ?? 0) - l.qty);
        moves.push({ productId: p.id, day, minute: o.minute, kind: "sale", qty: -l.qty, note: "", order: idx });
      }
    }

    if (opts.storyDay === day && inRange({ day, minute: 17 * 60 + 30 })) {
      for (const [sku, target] of Object.entries(STORY.counts)) {
        const p = bySku.get(sku);
        if (!p) continue;
        const diff = target - (stock.get(p.id) ?? 0);
        if (diff !== 0) moves.push({ productId: p.id, day, minute: 17 * 60 + 30, kind: "adjust", qty: diff, note: "Stock count" });
        stock.set(p.id, target);
      }
    }
  }
  return { orders, moves };
}
