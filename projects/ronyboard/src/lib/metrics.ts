/**
 * Pure business maths: no database, no React. Everything here is unit-tested.
 * Days are "YYYY-MM-DD" strings in the shop's own time zone; minutes count from local midnight.
 */

export const SHOP_TZ = "America/Los_Angeles";

export type RangeId = "today" | "7d" | "30d" | "90d";
export const RANGES: { id: RangeId; label: string; days: number }[] = [
  { id: "today", label: "Today", days: 1 },
  { id: "7d", label: "7 days", days: 7 },
  { id: "30d", label: "30 days", days: 30 },
  { id: "90d", label: "90 days", days: 90 },
];

export function parseRange(v: unknown, fallback: RangeId = "7d"): RangeId {
  return RANGES.some((r) => r.id === v) ? (v as RangeId) : fallback;
}

export const rangeDays = (id: RangeId) => RANGES.find((r) => r.id === id)!.days;

/* ---------- days ---------- */

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export type LocalTime = { day: string; minute: number };

/** The wall-clock day and minute in a time zone. */
export function localNow(at: Date = new Date(), tz: string = SHOP_TZ): LocalTime {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** The UTC instant of a wall-clock day + minute in a time zone (DST-safe for shop hours). */
export function zonedToUtc(day: string, minute: number, tz: string = SHOP_TZ): Date {
  const guess = Date.parse(`${day}T00:00:00Z`) + minute * 60_000;
  const offset = (t: number) => {
    const l = localNow(new Date(t), tz);
    return Date.parse(`${l.day}T00:00:00Z`) + l.minute * 60_000 - Math.floor(t / 60_000) * 60_000;
  };
  let t = guess - offset(guess);
  t = guess - offset(t);
  return new Date(t);
}

/* ---------- comparison windows ---------- */

/** Days start..end inclusive, but the last day only up to endMin (so a half-finished day compares fairly). */
export type Window = { start: string; end: string; endMin: number };

const SHORT_WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * The selected period and the one we compare it with.
 * Today compares with the same weekday last week up to the same time (a café's Saturday is not its Friday).
 * N days compares with the N days before, cut at the same time of day.
 */
export function windows(range: RangeId, now: LocalTime) {
  const n = rangeDays(range);
  const current: Window = { start: addDays(now.day, -(n - 1)), end: now.day, endMin: now.minute };
  if (range === "today") {
    const d = addDays(now.day, -7);
    return { current, previous: { start: d, end: d, endMin: now.minute }, compareLabel: `last ${SHORT_WD[weekday(d)]}, same time` };
  }
  const previous: Window = { start: addDays(now.day, -(2 * n - 1)), end: addDays(now.day, -n), endMin: now.minute };
  return { current, previous, compareLabel: `previous ${n} days` };
}

/** Every day in a window, oldest first. */
export function daysOf(w: Window): string[] {
  const out: string[] = [];
  for (let d = w.start; d <= w.end; d = addDays(d, 1)) out.push(d);
  return out;
}

/* ---------- deltas ---------- */

export type Delta = { dir: "up" | "down" | "flat"; pct: number | null; words: string };

/** Percent change, with the words to say it. Null pct means there was nothing to compare with. */
export function delta(cur: number, prev: number): Delta {
  if (prev === 0) return cur === 0 ? { dir: "flat", pct: 0, words: "no change" } : { dir: "up", pct: null, words: "new" };
  const pct = ((cur - prev) / prev) * 100;
  if (Math.abs(pct) < 0.5) return { dir: "flat", pct: 0, words: "no change" };
  const r = Math.abs(pct) >= 10 ? Math.round(Math.abs(pct)) : Math.round(Math.abs(pct) * 10) / 10;
  return { dir: pct > 0 ? "up" : "down", pct, words: `${pct > 0 ? "up" : "down"} ${r}%` };
}

/** Change between two percentages, in percentage points. */
export function deltaPoints(cur: number, prev: number): Delta {
  const d = cur - prev;
  if (Math.abs(d) < 0.05) return { dir: "flat", pct: 0, words: "no change" };
  return { dir: d > 0 ? "up" : "down", pct: d, words: `${d > 0 ? "up" : "down"} ${Math.abs(d).toFixed(1)} pts` };
}

/* ---------- stock ---------- */

/** How many days the stock lasts at the recent selling rate. Null when nothing sold (it lasts "indefinitely"). */
export function daysOfCover(stock: number, unitsSold: number, overDays: number): number | null {
  if (stock <= 0) return 0;
  if (unitsSold <= 0 || overDays <= 0) return null;
  return stock / (unitsSold / overDays);
}

export type StockStatus = "ok" | "low" | "out" | "untracked";

export function stockStatus(p: { track_stock: boolean; stock: number; reorder_at: number }): StockStatus {
  if (!p.track_stock) return "untracked";
  if (p.stock <= 0) return "out";
  if (p.stock <= p.reorder_at) return "low";
  return "ok";
}

/** Suggested order: enough for two weeks at the recent rate, at least back above the reorder point. */
export function suggestedOrder(stock: number, reorderAt: number, unitsPerDay: number) {
  const target = Math.max(Math.ceil(unitsPerDay * 14), reorderAt * 2);
  return Math.max(0, target - Math.max(0, stock));
}

/* ---------- money ---------- */

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const money = (cents: number) => usd.format(cents / 100);
/** Whole dollars, for big totals. */
export const moneyWhole = (cents: number) => usd0.format(Math.round(cents / 100));
/** Axis labels: $0, $800, $1.2k, $15k. */
export function moneyCompact(cents: number) {
  const d = cents / 100;
  if (Math.abs(d) >= 1000) {
    const k = d / 1000;
    return `$${Number.isInteger(k) || k >= 10 ? Math.round(k) : k.toFixed(1)}k`;
  }
  return `$${Math.round(d)}`;
}

export const pct1 = (x: number) => `${x.toFixed(1)}%`;

/** Parse "4.50" / "$4.50" / "4" into cents; null when it isn't a price. */
export function parseMoney(input: string): number | null {
  const s = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/* ---------- axes ---------- */

/** Round tick values from 0 to at least max: 0, 250, 500, 750… */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

/* ---------- labels ---------- */

export function clock(minute: number) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "a" : "p"}`;

const fmt = (day: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${day}T00:00:00Z`));
export const dayShort = (day: string) => fmt(day, { weekday: "short", month: "short", day: "numeric" });
export const dayMD = (day: string) => fmt(day, { month: "short", day: "numeric" });

export function dayRelative(day: string, today: string) {
  const d = daysBetween(day, today);
  if (d === 0) return "Today";
  if (d === 1) return "Yesterday";
  return dayShort(day);
}
