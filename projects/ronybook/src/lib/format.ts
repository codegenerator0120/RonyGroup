/** Date labels for "YYYY-MM-DD" strings. Formatted in UTC so the calendar day never shifts. */
const fmt = (day: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${day}T00:00:00Z`));

export const dayLong = (day: string) => fmt(day, { weekday: "long", month: "long", day: "numeric" });
export const dayShort = (day: string) => fmt(day, { weekday: "short", month: "short", day: "numeric" });
export const dayWeekday = (day: string) => fmt(day, { weekday: "short" });
export const dayNum = (day: string) => fmt(day, { day: "numeric" });
export const dayMonth = (day: string) => fmt(day, { month: "short" });

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function duration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}
