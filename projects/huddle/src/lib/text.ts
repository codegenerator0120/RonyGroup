/** Check-in text: lists, @mentions, streaks and small stats. Pure and tested. */
import { addDays, isWeekend } from "./time";

export const MAX_ITEMS = 8;
export const MAX_ITEM = 200;

/** "One thing per line" → clean items. Bullets and blank lines are dropped. */
export function parseItems(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((l) => (l.length > MAX_ITEM ? `${l.slice(0, MAX_ITEM - 1)}…` : l))
    .slice(0, MAX_ITEMS);
}

export const joinItems = (items: string[]) => items.join("\n");
export const splitItems = (stored: string) => (stored ? stored.split("\n") : []);

export type Segment = { text: string; mention?: string };

/** Splits text into plain parts and @mentions of known first names (case-insensitive). */
export function mentions(text: string, names: string[]): Segment[] {
  const first = [...new Set(names.map((n) => n.split(/\s+/)[0]).filter(Boolean))];
  if (!first.length) return [{ text }];
  const esc = first.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  const re = new RegExp(`@(${esc.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    const name = first.find((n) => n.toLowerCase() === m[1].toLowerCase())!;
    out.push({ text: `@${name}`, mention: name });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Consecutive working days checked in, counting back from today (today may still be pending). */
export function streak(days: Set<string>, today: string): number {
  let n = 0;
  let d = today;
  if (!days.has(d)) d = addDays(d, -1); // today not posted yet doesn't break the streak
  for (let guard = 0; guard < 400; guard++, d = addDays(d, -1)) {
    if (isWeekend(d)) continue;
    if (!days.has(d)) break;
    n++;
  }
  return n;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const firstName = (name: string) => name.split(/\s+/)[0];

export const EMOJI = ["👍", "🎉", "👀", "🙌"] as const;
export type Emoji = (typeof EMOJI)[number];
