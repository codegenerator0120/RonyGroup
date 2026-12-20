/**
 * Little Harbor Coffee: the demo shop's menu and a deterministic order generator.
 * The same day always produces the same orders (seeded by the date), so the demo is stable
 * and tests are repeatable, while the numbers still look like a real café:
 * a morning rush, a lunch bump, busier weekends, slow growth.
 */
import { weekday } from "./metrics";

export type Category = "coffee" | "tea" | "food" | "retail";
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "coffee", label: "Coffee" },
  { id: "tea", label: "Tea & more" },
  { id: "food", label: "Bakery & food" },
  { id: "retail", label: "Beans & gear" },
];
export const categoryLabel = (c: string) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

export type DemoProduct = {
  sku: string;
  name: string;
  category: Category;
  price: number; // cents
  cost: number; // cents
  track?: { par: number; reorderAt: number };
};

export const SHOP = {
  name: "Little Harbor Coffee",
  tagline: "Café & roastery · Pier 7",
};

export const MENU: DemoProduct[] = [
  { sku: "espresso", name: "Espresso", category: "coffee", price: 300, cost: 45 },
  { sku: "americano", name: "Americano", category: "coffee", price: 375, cost: 55 },
  { sku: "drip", name: "Drip coffee", category: "coffee", price: 325, cost: 40 },
  { sku: "flat-white", name: "Flat white", category: "coffee", price: 475, cost: 80 },
  { sku: "cappuccino", name: "Cappuccino", category: "coffee", price: 475, cost: 80 },
  { sku: "latte", name: "Latte", category: "coffee", price: 500, cost: 90 },
  { sku: "mocha", name: "Mocha", category: "coffee", price: 550, cost: 110 },
  { sku: "cold-brew", name: "Cold brew", category: "coffee", price: 500, cost: 70 },
  { sku: "chai", name: "Chai latte", category: "tea", price: 525, cost: 95 },
  { sku: "matcha", name: "Matcha latte", category: "tea", price: 575, cost: 130 },
  { sku: "hot-choc", name: "Hot chocolate", category: "tea", price: 450, cost: 85 },
  { sku: "oj", name: "Fresh orange juice", category: "tea", price: 550, cost: 180 },
  { sku: "croissant", name: "Butter croissant", category: "food", price: 375, cost: 110 },
  { sku: "almond", name: "Almond croissant", category: "food", price: 450, cost: 150 },
  { sku: "bun", name: "Cardamom bun", category: "food", price: 425, cost: 120 },
  { sku: "banana", name: "Banana bread", category: "food", price: 400, cost: 95 },
  { sku: "muffin", name: "Blueberry muffin", category: "food", price: 375, cost: 90 },
  { sku: "toastie", name: "Ham & cheese toastie", category: "food", price: 850, cost: 310 },
  { sku: "avo", name: "Avocado toast", category: "food", price: 1050, cost: 380 },
  { sku: "house-beans", name: "House blend beans 340g", category: "retail", price: 1600, cost: 720, track: { par: 40, reorderAt: 12 } },
  { sku: "guji-beans", name: "Ethiopia Guji beans 250g", category: "retail", price: 1900, cost: 900, track: { par: 24, reorderAt: 8 } },
  { sku: "decaf-beans", name: "Decaf beans 340g", category: "retail", price: 1700, cost: 760, track: { par: 18, reorderAt: 6 } },
  { sku: "mug", name: "Harbor ceramic mug", category: "retail", price: 1800, cost: 650, track: { par: 16, reorderAt: 4 } },
  { sku: "keepcup", name: "Reusable cup 12oz", category: "retail", price: 2400, cost: 1100, track: { par: 14, reorderAt: 4 } },
  { sku: "dripper", name: "Pour-over dripper", category: "retail", price: 2800, cost: 1250, track: { par: 10, reorderAt: 3 } },
  { sku: "filters", name: "Paper filters ×100", category: "retail", price: 800, cost: 280, track: { par: 30, reorderAt: 10 } },
];

/** Demo story: these run low / out in the final week so the reorder list has something to say. */
export const STORY = { stockCountDaysAgo: 6, counts: { "guji-beans": 4, "decaf-beans": 9, filters: 12 } as Record<string, number> };

/* ---------- seeded randomness ---------- */

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

type Rng = () => number;
const normal = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

function pick(r: Rng, weights: [string, number][]) {
  const total = weights.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [k, w] of weights) if ((x -= w) < 0) return k;
  return weights[weights.length - 1][0];
}

/* ---------- the generator ---------- */

export const HOURS = (day: string) => (weekday(day) % 6 === 0 ? { open: 8 * 60, close: 17 * 60 } : { open: 7 * 60, close: 17 * 60 });

const WEEKDAY_MULT = [1.2, 0.88, 0.9, 0.95, 1.0, 1.1, 1.35]; // Sun..Sat

export type DemoLine = { sku: string; qty: number };
export type DemoOrder = { minute: number; payment: "card" | "cash"; lines: DemoLine[] };

/**
 * One day's orders, sorted by time. `growth` (0..1) is how far along the shop's growth curve the day is.
 * Retail lines are a wish list: the caller drops them when that item is out of stock.
 */
export function ordersForDay(day: string, growth: number): DemoOrder[] {
  const r = mulberry32(hashString(`little-harbor:${day}`));
  const wd = weekday(day);
  const weekend = wd % 6 === 0;
  const { open, close } = HOURS(day);
  const count = Math.round(132 * WEEKDAY_MULT[wd] * (0.84 + 0.18 * growth) * (0.92 + 0.16 * r()));

  const orders: DemoOrder[] = [];
  for (let i = 0; i < count; i++) {
    const u = r();
    let m: number;
    if (weekend) m = u < 0.32 ? 585 + normal(r) * 70 : u < 0.62 ? 765 + normal(r) * 60 : open + r() * (close - open);
    else m = u < 0.46 ? 495 + normal(r) * 48 : u < 0.71 ? 750 + normal(r) * 42 : open + r() * (close - open);
    const minute = Math.min(close - 1, Math.max(open, Math.round(m)));
    const lunch = minute >= 690 && minute < 840;
    const afternoon = minute >= 840;

    const lines = new Map<string, number>();
    const add = (sku: string) => lines.set(sku, (lines.get(sku) ?? 0) + 1);

    const drinks = r() < 0.7 ? 1 : r() < 0.73 ? 2 : 3;
    for (let d = 0; d < drinks; d++) {
      add(
        pick(r, [
          ["latte", 18], ["flat-white", 12], ["cappuccino", 12], ["americano", 10], ["drip", 9], ["espresso", 5],
          ["cold-brew", afternoon ? 12 : 6], ["mocha", 5], ["chai", 6], ["matcha", 5], ["hot-choc", weekend ? 7 : 3], ["oj", weekend ? 5 : 2],
        ]),
      );
    }
    const foodChance = minute < 660 ? 0.46 : lunch ? 0.58 : 0.3;
    if (r() < foodChance) {
      add(
        pick(r, [
          ["croissant", 14], ["almond", 8], ["bun", 9], ["banana", 7], ["muffin", 7],
          ["toastie", lunch ? 15 : 3], ["avo", lunch ? 10 : weekend ? 8 : 4],
        ]),
      );
    }
    if (r() < (weekend ? 0.06 : 0.042)) {
      add(pick(r, [["house-beans", 30], ["guji-beans", 16], ["decaf-beans", 10], ["mug", 7], ["keepcup", 6], ["dripper", 4], ["filters", 14]]));
    }
    orders.push({ minute, payment: r() < 0.86 ? "card" : "cash", lines: [...lines].map(([sku, qty]) => ({ sku, qty })) });
  }
  return orders.sort((a, b) => a.minute - b.minute);
}
