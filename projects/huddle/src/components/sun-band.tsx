import Link from "next/link";
import { firstName } from "@/lib/text";
import { cityOf, clock, isWeekend, localNow } from "@/lib/time";
import { Avatar } from "./ui";

/**
 * The sun band: 24 hours centred on now, one row per teammate. Each row shows that person's own day
 * in this window: night (navy), daylight (white) and their usual working hours (amber), plus a marker
 * where they checked in. Time zones turn the rows into a staircase, which is the point: you can see
 * whose morning is coming and whose day is over.
 */

export type BandMember = { id: number; name: string; tz: string; color: string; usual_min: number | null };

const HALF = 12 * 60; // minutes either side of now
const STEP = 15;
const DAY_FROM = 7 * 60;
const DAY_TO = 20 * 60;
const WORK_LEN = 8 * 60;

type Kind = "night" | "day" | "work";

function kindAt(localMin: number, usual: number): Kind {
  const m = ((localMin % 1440) + 1440) % 1440;
  const w = (m - usual + 1440) % 1440;
  if (w < WORK_LEN) return "work";
  return m >= DAY_FROM && m < DAY_TO ? "day" : "night";
}

/** Runs of the same kind across the window, as [from%, to%, kind]. */
function segments(nowLocal: number, usual: number): [number, number, Kind][] {
  const out: [number, number, Kind][] = [];
  for (let d = -HALF; d < HALF; d += STEP) {
    const k = kindAt(nowLocal + d, usual);
    const x = ((d + HALF) / (2 * HALF)) * 100;
    const last = out.at(-1);
    if (last && last[2] === k) last[1] = x + (STEP / (2 * HALF)) * 100;
    else out.push([x, x + (STEP / (2 * HALF)) * 100, k]);
  }
  return out;
}

const pct = (deltaMin: number) => ((deltaMin + HALF) / (2 * HALF)) * 100;

export function SunBand({
  members,
  posted,
  viewerId,
  viewerTz,
  now,
  axisLabel = "your time",
  linkPeople = true,
  dark = false,
}: {
  members: BandMember[];
  /** member id → when they checked in (ISO), for the latest check-in in the window */
  posted: Map<number, string>;
  viewerId?: number;
  viewerTz: string;
  now: Date;
  axisLabel?: string;
  linkPeople?: boolean;
  dark?: boolean;
}) {
  const viewerNow = localNow(now, viewerTz).minute;
  // hour ticks every 3 hours of the viewer's clock
  const ticks: { x: number; label: string; minor: boolean }[] = [];
  // first whole 3-hour mark after the window starts, then every 3 hours
  for (let d = -HALF + ((180 - ((viewerNow - HALF) % 180) + 180) % 180); d <= HALF; d += 180) {
    const m = (((viewerNow + d) % 1440) + 1440) % 1440;
    if (d > -HALF + 20 && d < HALF - 20) ticks.push({ x: pct(d), label: clock(m).replace(":00", ""), minor: m % 360 !== 0 });
  }
  const tone = dark ? "text-white/60" : "text-muted";

  return (
    <figure aria-label="Team day, 12 hours either side of now" className="relative">
      {/* axis */}
      <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem]">
        <span className={`self-end pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${tone}`}>{axisLabel}</span>
        <div className="relative h-6">
          {ticks.map((t) => (
            <span key={t.x} className={`absolute bottom-1 -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums ${tone} ${t.minor ? "hidden sm:block" : ""}`} style={{ left: `${t.x}%` }}>
              {t.label}
            </span>
          ))}
        </div>
        <span className="hidden sm:block" />
      </div>

      <ul className="relative space-y-1.5">
        {members.map((m) => {
          const local = localNow(now, m.tz);
          const usual = m.usual_min ?? 9 * 60;
          const off = isWeekend(local.day);
          const at = posted.get(m.id);
          const delta = at ? (Date.parse(at) - now.getTime()) / 60_000 : null;
          const inWindow = delta !== null && delta >= -HALF && delta <= 0;
          const me = m.id === viewerId;
          const label = (
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={m.name} color={m.color} size={26} />
              <span className="min-w-0 leading-tight">
                <span className={`block truncate text-[13px] font-semibold ${dark ? "text-white" : ""}`}>{me ? "You" : firstName(m.name)}</span>
                <span className={`block truncate text-[11px] ${tone}`}>{cityOf(m.tz)}</span>
              </span>
            </span>
          );
          return (
            <li key={m.id} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem]">
              {linkPeople ? (
                <Link href={me ? "/me" : `/people/${m.id}`} className="min-w-0 hover:underline">
                  {label}
                </Link>
              ) : (
                label
              )}
              <div className={`relative h-7 overflow-hidden rounded-md ${off ? "opacity-45" : ""}`}>
                {segments(local.minute, usual).map(([a, b, k]) => (
                  <span
                    key={a}
                    aria-hidden
                    className={`absolute inset-y-0 ${k === "night" ? (dark ? "bg-night-2" : "bg-night") : k === "work" ? "bg-sun" : dark ? "bg-white/85" : "bg-[#dfe6f1]"}`}
                    style={{ left: `${a}%`, width: `${b - a}%` }}
                  />
                ))}
                {inWindow && (
                  <span
                    className="absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-done text-white ring-2 ring-white"
                    style={{ left: `${pct(delta!)}%` }}
                    title={`Checked in at ${clock(localNow(new Date(at!), m.tz).minute)} their time`}
                  >
                    <svg aria-hidden viewBox="0 0 20 20" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4.5 10.5l3.5 3.5L15.5 6.5" />
                    </svg>
                  </span>
                )}
                <span className="sr-only">
                  {me ? "You" : m.name}: {clock(local.minute)} in {cityOf(m.tz)}, {off ? "weekend" : at ? "checked in" : "not checked in yet"}
                </span>
              </div>
              <span className={`hidden text-right text-[12px] font-medium tabular-nums sm:block ${dark ? "text-white/80" : ""}`}>
                {clock(local.minute)}
                <span className={`block text-[10px] font-normal ${tone}`}>{off ? "weekend" : at ? "checked in" : "not yet"}</span>
              </span>
            </li>
          );
        })}

        {/* now */}
        <li aria-hidden className="pointer-events-none absolute inset-y-0 left-0 right-0 grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem]">
          <span />
          <span className="relative">
            <span className={`absolute -inset-y-2 left-1/2 w-0.5 -translate-x-1/2 ${dark ? "bg-white" : "bg-ink"}`} />
          </span>
        </li>
      </ul>

      <figcaption className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] ${tone}`}>
        <span className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-4 rounded-sm ${dark ? "bg-night-2 ring-1 ring-white/20" : "bg-night"}`} /> night</span>
        <span className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-4 rounded-sm ring-1 ${dark ? "bg-white/85 ring-white/20" : "bg-[#dfe6f1] ring-transparent"}`} /> daylight</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-sun" /> working hours</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-done" /> checked in</span>
        <span className="inline-flex items-center gap-1.5"><span className={`h-3 w-0.5 ${dark ? "bg-white" : "bg-ink"}`} /> now</span>
      </figcaption>
    </figure>
  );
}
