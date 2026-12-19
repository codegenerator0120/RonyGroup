/**
 * Availability engine. Pure functions, no I/O, so they're easy to test.
 * Times are minutes since midnight in the business's local time; days are "YYYY-MM-DD".
 */

export type Interval = { start: number; end: number };

/** True when [a.start, a.end) and [b.start, b.end) share at least one minute. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Start times (every `step` minutes, aligned to the step) where a `duration`-long
 * appointment fits inside working hours without touching any busy interval.
 */
export function freeStarts(opts: {
  hours: Interval[];
  busy: Interval[];
  duration: number;
  step: number;
  notBefore?: number;
}): number[] {
  const { hours, busy, duration, step } = opts;
  if (duration <= 0 || step <= 0) return [];
  const out: number[] = [];
  for (const h of hours) {
    const from = Math.max(h.start, opts.notBefore ?? -Infinity);
    let t = Math.ceil(from / step) * step;
    for (; t + duration <= h.end; t += step) {
      const slot = { start: t, end: t + duration };
      if (!busy.some((b) => overlaps(slot, b))) out.push(t);
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

export type StaffDay = { staffId: number; hours: Interval[]; busy: Interval[] };

/**
 * Merge several staff members' availability into one list of slots.
 * Each slot keeps the staff who could take it, least-busy first, so "anyone"
 * bookings spread work across the team.
 */
export function teamSlots(staff: StaffDay[], duration: number, step: number, notBefore?: number) {
  const bySlot = new Map<number, { staffId: number; load: number }[]>();
  for (const s of staff) {
    const load = s.busy.reduce((sum, b) => sum + (b.end - b.start), 0);
    for (const t of freeStarts({ hours: s.hours, busy: s.busy, duration, step, notBefore })) {
      const list = bySlot.get(t) ?? [];
      list.push({ staffId: s.staffId, load });
      bySlot.set(t, list);
    }
  }
  return [...bySlot.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, list]) => ({
      start,
      staffIds: list.sort((a, b) => a.load - b.load || a.staffId - b.staffId).map((x) => x.staffId),
    }));
}

/** "09:30" for 570. */
export function fmtTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** 570 for "09:30"; NaN when malformed. */
export function parseTime(s: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 24 || mm > 59 || (h === 24 && mm > 0)) return NaN;
  return h * 60 + mm;
}

/** "9:30 AM" for 570 (customer-facing). */
export function fmtTime12(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h >= 12 && h < 24 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Add days to a "YYYY-MM-DD" string (calendar math in UTC, so no DST surprises). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

export function isDay(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

/** Today's date and the current minute in a time zone. */
export function nowIn(timeZone: string, at: Date = new Date()): { day: string; minute: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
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

/** Minutes from `now` until `day` at `startMin` (negative when it's in the past). */
export function minutesUntil(day: string, startMin: number, now: { day: string; minute: number }): number {
  const days = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${now.day}T00:00:00Z`)) / 86_400_000);
  return days * 1440 + startMin - now.minute;
}
