/**
 * Time-zone helpers. A check-in belongs to its author's own local day; everyone else
 * sees it in their own time. Days are "YYYY-MM-DD"; minutes count from local midnight.
 */

export type LocalTime = { day: string; minute: number };

export function localNow(at: Date = new Date(), tz: string): LocalTime {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** The UTC instant of a wall-clock day + minute in a time zone. */
export function zonedToUtc(day: string, minute: number, tz: string): Date {
  const guess = Date.parse(`${day}T00:00:00Z`) + minute * 60_000;
  const offset = (t: number) => {
    const l = localNow(new Date(t), tz);
    return Date.parse(`${l.day}T00:00:00Z`) + l.minute * 60_000 - Math.floor(t / 60_000) * 60_000;
  };
  let t = guess - offset(guess);
  t = guess - offset(t);
  return new Date(t);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
export const isWeekend = (day: string) => weekday(day) % 6 === 0;

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Monday of the week containing `day`. */
export const mondayOf = (day: string) => addDays(day, -((weekday(day) + 6) % 7));

export function clock(minute: number) {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "6:12 AM" right now for someone in `tz`. */
export const clockIn = (tz: string, at: Date = new Date()) => clock(localNow(at, tz).minute);

const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${day}T00:00:00Z`));
export const dayLong = (day: string) => fmt(day, { weekday: "long", month: "long", day: "numeric" });
export const dayShort = (day: string) => fmt(day, { weekday: "short", month: "short", day: "numeric" });
export const dayWeekday = (day: string) => fmt(day, { weekday: "long" });
export const dayMD = (day: string) => fmt(day, { month: "short", day: "numeric" });

/** "just now", "12 min ago", "3 h ago", "yesterday", "Mon, Dec 14". */
export function ago(then: Date, now: Date = new Date()) {
  const s = Math.max(0, (now.getTime() - then.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 2 * 86400) return "yesterday";
  return `${Math.floor(s / 86400)} days ago`;
}

/** Short human duration: "45 min", "3 h", "1 d 4 h". */
export function duration(ms: number) {
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}

/** Friendly zone label: "Lisbon", "Tokyo". */
export const cityOf = (tz: string) => tz.split("/").pop()!.replace(/_/g, " ");

export function isValidTz(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return /^[A-Za-z_]+(\/[A-Za-z_\-+0-9]+)*$/.test(tz);
  } catch {
    return false;
  }
}
