"use client";

/**
 * Charts, drawn by hand in SVG/HTML so every detail follows our data-viz rules:
 * thin marks with a small rounded data end on a square base, a hairline grid, recessive axes,
 * values on hover AND keyboard focus, and a Table view on every section so nothing is hover-only.
 * Text always wears text colours; the coloured mark beside it carries identity.
 * Orange is reserved for one meaning: "now / today".
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Category } from "@/lib/demo";
import { categoryLabel } from "@/lib/demo";
import { clock, dayShort, hourLabel, money, moneyCompact, moneyWhole, niceTicks } from "@/lib/metrics";
import type { HeatCell, Pace, Point, ProductRow } from "@/lib/data";
import { CAT_COLOR, SectionHead } from "./ui";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const WD_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD_LONG = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

/* ---------- a ledger section with a Chart / Table switch ---------- */

export function ChartSection({ title, sub, table, children, className = "", aside }: { title: string; sub?: ReactNode; table: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const id = useId();
  return (
    <section aria-labelledby={id} className={`min-w-0 ${className}`}>
      <SectionHead id={id} title={title} sub={sub}>
        {aside}
        <span role="group" aria-label={`${title}: view as`} className="inline-flex items-center gap-2 text-[12.5px]">
          {(["chart", "table"] as const).map((v, i) => (
            <span key={v} className="inline-flex items-center gap-2">
              {i > 0 && <span aria-hidden className="text-line-strong">/</span>}
              <button
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`capitalize transition-colors duration-150 ${view === v ? "font-medium text-ink underline decoration-ink/40 underline-offset-4" : "text-muted hover:text-ink"}`}
              >
                {v}
              </button>
            </span>
          ))}
        </span>
      </SectionHead>
      <div className="mt-5 min-w-0">{view === "chart" ? children : <div className="max-h-[320px] overflow-auto">{table}</div>}</div>
    </section>
  );
}

/** A simple data table for the Table view. */
export function DataTable({ head, rows, align }: { head: string[]; rows: ReactNode[][]; align?: ("l" | "r")[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-page">
        <tr className="border-b border-ink/70">
          {head.map((h, i) => (
            <th key={h} scope="col" className={`py-2 pr-3 text-xs font-medium text-muted last:pr-0 ${align?.[i] === "r" ? "text-right" : "text-left"}`}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="num">
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line last:border-0">
            {r.map((c, j) => (
              <td key={j} className={`py-2 pr-3 last:pr-0 ${align?.[j] === "r" ? "text-right" : ""}`}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 min-w-[150px] -translate-x-1/2 -translate-y-full rounded-[3px] bg-ink px-3 py-2 text-[12.5px] text-surface shadow-[0_8px_24px_-8px_rgba(29,26,22,0.45)]"
      style={{ left: Math.min(Math.max(x, 84), width - 84), top: Math.max(0, y - 12) }}
    >
      {children}
    </div>
  );
}

/* ---------- pace: today's running total against a usual same weekday ---------- */

export function PaceChart({ pace, weekdayName }: { pace: Pace; weekdayName: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const H = 280;
  const pad = { top: 34, right: 18, bottom: 28, left: 50 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = H - pad.top - pad.bottom;
  const pts = pace.points;
  const top = Math.max(pace.usualDay, ...pts.map((p) => p.today ?? 0), 100);
  const ticks = niceTicks(top, 4);
  const yMax = ticks[ticks.length - 1];
  const span = pace.close - pace.open;
  const x = (m: number) => pad.left + ((m - pace.open) / span) * plotW;
  const y = (v: number) => pad.top + plotH - (v / yMax) * plotH;
  const base = y(0);
  const line = (vals: { m: number; v: number }[]) => vals.map((p, i) => `${i ? "L" : "M"}${x(p.m).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const usual = line(pts.map((p) => ({ m: p.minute, v: p.usual })));
  const todayPts = pts.filter((p) => p.today !== null).map((p) => ({ m: p.minute, v: p.today! }));
  const today = line(todayPts);
  const area = todayPts.length > 1 ? `${today}L${x(todayPts[todayPts.length - 1].m).toFixed(1)},${base}L${x(todayPts[0].m).toFixed(1)},${base}Z` : "";
  const end = todayPts[todayPts.length - 1];
  const open = pace.now >= pace.open;
  const hours = Array.from({ length: Math.floor(span / 60) + 1 }, (_, i) => pace.open + i * 60).filter((m) => (m / 60) % 2 === (pace.open / 60) % 2);

  const pick = (clientX: number, el: Element) => {
    const mx = ((clientX - el.getBoundingClientRect().left - pad.left) / plotW) * span + pace.open;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].minute - mx) < Math.abs(pts[best].minute - mx)) best = i;
    setActive(best);
  };
  const a = active !== null ? pts[active] : null;
  const describe = (p: typeof a) => (p ? `${clock(p.minute)}: ${p.today !== null ? `today ${money(p.today)}, ` : ""}usual ${weekdayName} ${money(p.usual)}` : "");

  return (
    <div ref={ref} className="relative select-none">
      {width > 0 && (
        <div
          role="group"
          aria-roledescription="chart"
          aria-label={`Revenue through the day, today against a usual ${weekdayName}. Use the left and right arrow keys to read each quarter hour.`}
          tabIndex={0}
          className="rounded-[3px] outline-offset-4"
          onKeyDown={(e) => {
            const map: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
            if (e.key in map) {
              e.preventDefault();
              setActive((i) => Math.min(pts.length - 1, Math.max(0, (i ?? pts.length - 1) + map[e.key])));
            } else if (e.key === "Escape") setActive(null);
          }}
          onFocus={() => setActive((i) => i ?? Math.max(0, pts.findIndex((p) => p.minute >= pace.now)))}
          onBlur={() => setActive(null)}
          onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
          onMouseLeave={() => setActive(null)}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        >
          <svg width={width} height={H} aria-hidden className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                {t > 0 && <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" shapeRendering="crispEdges" />}
                <text x={pad.left - 12} y={y(t)} dy="0.32em" textAnchor="end" className="num fill-muted text-[11px]">{moneyCompact(t)}</text>
              </g>
            ))}
            {hours.map((m) => (
              <text key={m} x={x(m)} y={H - 8} textAnchor="middle" className="fill-muted text-[11px]">{hourLabel(m / 60)}</text>
            ))}
            <line x1={pad.left} x2={width - pad.right} y1={base} y2={base} stroke="var(--color-axis)" shapeRendering="crispEdges" />

            <path d={usual} fill="none" stroke="var(--color-usual)" strokeWidth="1.75" strokeDasharray="1 4.5" strokeLinecap="round" />
            <text x={width - pad.right} y={y(pace.usualDay) + (end && open && x(end.m) > width - pad.right - 240 ? 18 : -10)} textAnchor="end" className="num fill-muted text-[11.5px]">
              Usual {weekdayName} · {moneyWhole(pace.usualDay)}
            </text>

            {area && <path d={area} fill="var(--color-accent)" opacity="0.07" />}
            {today && <path d={today} fill="none" stroke="var(--color-accent)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />}

            {a && (
              <g>
                <line x1={x(a.minute)} x2={x(a.minute)} y1={pad.top - 6} y2={base} stroke="var(--color-ink)" strokeOpacity="0.35" shapeRendering="crispEdges" />
                <circle cx={x(a.minute)} cy={y(a.usual)} r="3.5" fill="var(--color-surface)" stroke="var(--color-usual)" strokeWidth="1.5" />
                {a.today !== null && <circle cx={x(a.minute)} cy={y(a.today)} r="4" fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth="2" />}
              </g>
            )}

            {end && open && (
              <g>
                <line x1={x(end.m)} x2={x(end.m)} y1={y(end.v)} y2={base} stroke="var(--color-now)" strokeDasharray="2 3" />
                <circle cx={x(end.m)} cy={y(end.v)} r="9" fill="var(--color-now)" opacity="0.16" />
                <circle cx={x(end.m)} cy={y(end.v)} r="5" fill="var(--color-now)" stroke="var(--color-surface)" strokeWidth="2" />
              </g>
            )}
          </svg>
          {end && open && !a && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-now px-1.5 py-0.5 font-mono text-[11px] font-medium text-white"
              style={{ left: Math.min(Math.max(x(end.m), 60), width - 60), top: Math.max(0, y(end.v) - 34) }}
            >
              {pace.now >= pace.close ? "Closed" : `Now ${clock(pace.now)}`}
            </div>
          )}
          {!open && <p className="absolute inset-x-0 top-1/3 text-center text-sm text-muted">Opens at {clock(pace.open)}. The line starts with the first sale.</p>}
        </div>
      )}
      {a && (
        <Tip x={x(a.minute)} y={Math.min(y(a.usual), a.today !== null ? y(a.today) : Infinity)} width={width}>
          <p className="font-mono text-[11px] text-surface/60">By {clock(a.minute)}</p>
          {a.today !== null && (
            <p className="num mt-1 flex justify-between gap-4"><span>Today</span><span className="font-semibold">{money(a.today)}</span></p>
          )}
          <p className="num flex justify-between gap-4 text-surface/75"><span>Usual {weekdayName}</span><span>{money(a.usual)}</span></p>
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">{describe(a)}</p>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted" aria-hidden>
        <li className="inline-flex items-center gap-2"><span className="h-[2.5px] w-5 rounded bg-accent" />Today</li>
        <li className="inline-flex items-center gap-2">
          <svg width="20" height="4"><path d="M1 2H19" stroke="var(--color-usual)" strokeWidth="1.75" strokeDasharray="1 4.5" strokeLinecap="round" /></svg>
          Usual {weekdayName} (average of the last {pace.weeks})
        </li>
      </ul>
    </div>
  );
}

/* ---------- revenue per day: neutral columns, today hatched in orange ---------- */

function columnPath(x: number, w: number, yTop: number, yBase: number) {
  const h = yBase - yTop;
  if (h <= 0) return "";
  const r = Math.min(3, w / 2, h);
  return `M${x},${yBase}V${yTop + r}A${r},${r} 0 0 1 ${x + r},${yTop}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${yTop + r}V${yBase}Z`;
}

export function DailyColumns({ points, label }: { points: Point[]; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const pid = useId().replace(/:/g, "");
  const H = 210;
  const pad = { top: 24, right: 4, bottom: 26, left: 50 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = H - pad.top - pad.bottom;
  const n = points.length;
  const maxV = Math.max(...points.map((p) => p.revenue), 100);
  const ticks = niceTicks(maxV, 3);
  const yMax = ticks[ticks.length - 1];
  const step = n ? plotW / n : 0;
  const bw = Math.max(1.5, Math.min(18, step * 0.62, step - 1.5));
  const y = (v: number) => pad.top + plotH - (v / yMax) * plotH;
  const base = y(0);
  const last = n - 1;
  const peak = points.reduce((b, p, i) => (p.revenue > points[b].revenue ? i : b), 0);
  const every = n <= 7 ? 1 : n <= 31 ? 7 : 14;
  const xLabel = (p: Point, i: number) => {
    if (i === last) return "Today";
    const d = new Date(`${p.key}T00:00:00Z`);
    return n <= 7 ? `${WD_SHORT[d.getUTCDay()]} ${d.getUTCDate()}` : `${d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })} ${d.getUTCDate()}`;
  };
  const title = (p: Point, i: number) => `${dayShort(p.key)}${i === last ? " (so far)" : ""}`;
  const pick = (clientX: number, el: Element) => {
    const i = Math.floor((clientX - el.getBoundingClientRect().left - pad.left) / step);
    setActive(i >= 0 && i < n ? i : null);
  };
  const a = active !== null ? points[active] : null;
  const ax = active !== null ? pad.left + active * step + step / 2 : 0;

  return (
    <div ref={ref} className="relative select-none">
      {width > 0 && (
        <div
          role="group"
          aria-roledescription="chart"
          aria-label={`${label}. Use the left and right arrow keys to read each day.`}
          tabIndex={0}
          className="rounded-[3px] outline-offset-4"
          onKeyDown={(e) => {
            const map: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
            if (e.key in map) {
              e.preventDefault();
              setActive((i) => Math.min(last, Math.max(0, (i ?? n) + map[e.key])));
            } else if (e.key === "Home") setActive(0);
            else if (e.key === "End") setActive(last);
            else if (e.key === "Escape") setActive(null);
          }}
          onFocus={() => setActive((i) => i ?? last)}
          onBlur={() => setActive(null)}
          onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
          onMouseLeave={() => setActive(null)}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        >
          <svg width={width} height={H} aria-hidden className="block overflow-visible">
            <defs>
              <pattern id={pid} patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
                <rect width="5" height="5" fill="var(--color-now-soft)" />
                <rect width="2.2" height="5" fill="var(--color-now)" />
              </pattern>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                {t > 0 && <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" shapeRendering="crispEdges" />}
                <text x={pad.left - 12} y={y(t)} dy="0.32em" textAnchor="end" className="num fill-muted text-[11px]">{moneyCompact(t)}</text>
              </g>
            ))}
            {a && <rect x={ax - step / 2} y={pad.top - 8} width={step} height={plotH + 8} fill="var(--color-ink)" opacity="0.045" />}
            {points.map((p, i) => {
              const x0 = pad.left + i * step + (step - bw) / 2;
              const d = columnPath(x0, bw, y(p.revenue), base);
              if (i === last) return <path key={p.key} d={d} fill={`url(#${pid})`} stroke="var(--color-now)" strokeWidth="1.25" />;
              return <path key={p.key} d={d} fill={i === active ? "var(--color-series-active)" : "var(--color-series)"} />;
            })}
            <line x1={pad.left} x2={width - pad.right} y1={base} y2={base} stroke="var(--color-axis)" shapeRendering="crispEdges" />
            {[peak, last].filter((v, i, s) => s.indexOf(v) === i).map((i) => (
              <text key={i} x={pad.left + i * step + step / 2} y={(i === last && last > 0 ? Math.min(y(points[i].revenue), y(points[i - 1].revenue)) : y(points[i].revenue)) - 7} textAnchor={i === last ? "end" : "middle"} dx={i === last ? step / 2 : 0} className={`num text-[11px] font-medium ${i === last ? "fill-now-ink" : "fill-ink-2"}`}>
                {i === last ? `${moneyCompact(points[i].revenue)} so far` : `${moneyCompact(points[i].revenue)} best`}
              </text>
            ))}
            {points.map((p, i) =>
              (last - i) % every === 0 ? (
                <text key={p.key} x={pad.left + i * step + step / 2} y={H - 8} textAnchor={i === last ? "end" : "middle"} dx={i === last ? step / 2 : 0} className={`text-[11px] ${i === last ? "fill-now-ink font-medium" : "fill-muted"}`}>{xLabel(p, i)}</text>
              ) : null,
            )}
          </svg>
        </div>
      )}
      {a && (
        <Tip x={ax} y={Math.min(y(a.revenue), base)} width={width}>
          <p className="font-mono text-[11px] text-surface/60">{title(a, active!)}</p>
          <p className="num mt-0.5 text-[14px] font-semibold">{money(a.revenue)}</p>
          <p className="num text-surface/75">{a.orders.toLocaleString("en-US")} {a.orders === 1 ? "order" : "orders"}</p>
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">{a ? `${title(a, active!)}: ${money(a.revenue)} from ${a.orders} orders` : ""}</p>
    </div>
  );
}

/* ---------- what's selling: a ranked list with inline bars ---------- */

export function TopProducts({ rows }: { rows: ProductRow[] }) {
  const max = Math.max(...rows.map((r) => r.revenue), 1);
  const cats = [...new Set(rows.map((r) => r.category))];
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted">No sales in this period yet.</p>;
  return (
    <div>
      <ol>
        {rows.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-baseline gap-x-3 border-b border-line py-2.5 text-sm last:border-0">
            <span className="font-mono text-[11.5px] text-faint">{String(i + 1).padStart(2, "0")}</span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{r.name}</span>
              <span className="mt-1.5 block h-[5px] rounded-r-[2px]" style={{ width: `${Math.max(1.5, (r.revenue / max) * 100)}%`, background: CAT_COLOR[r.category] }} aria-hidden />
            </span>
            <span className="num text-right">
              <span className="block font-medium">{moneyWhole(r.revenue)}</span>
              <span className="block text-xs text-muted">{r.units.toLocaleString("en-US")} sold</span>
            </span>
          </li>
        ))}
      </ol>
      {cats.length > 1 && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {cats.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-[5px] w-3 rounded-[1px]" style={{ background: CAT_COLOR[c] }} />
              {categoryLabel(c)}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/* ---------- category share: one part-to-whole bar + labelled rows ---------- */

export function CategorySplit({ data }: { data: { id: Category; label: string; revenue: number; units: number }[] }) {
  const [active, setActive] = useState<Category | null>(null);
  const total = data.reduce((s, c) => s + c.revenue, 0);
  const share = (v: number) => (total ? (v / total) * 100 : 0);
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px]" aria-hidden>
        {total === 0 ? (
          <div className="h-full w-full rounded-[2px] bg-sunken" />
        ) : (
          data
            .filter((c) => c.revenue > 0)
            .map((c) => (
              <div
                key={c.id}
                className="h-full transition-opacity duration-150 first:rounded-l-[2px] last:rounded-r-[2px]"
                style={{ width: `${share(c.revenue)}%`, minWidth: 2, background: CAT_COLOR[c.id], opacity: active && active !== c.id ? 0.3 : 1 }}
                onMouseEnter={() => setActive(c.id)}
                onMouseLeave={() => setActive(null)}
              />
            ))
        )}
      </div>
      <ul className="mt-4">
        {data.map((c) => (
          <li
            key={c.id}
            tabIndex={0}
            onMouseEnter={() => setActive(c.id)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(c.id)}
            onBlur={() => setActive(null)}
            className={`grid grid-cols-[12px_minmax(0,1fr)_auto_44px] items-center gap-3 border-b border-line py-2.5 text-sm transition-colors duration-150 last:border-0 ${active === c.id ? "bg-ink/[0.03]" : ""}`}
          >
            <span aria-hidden className="h-3 w-[4px] rounded-[1px]" style={{ background: CAT_COLOR[c.id] }} />
            <span className="min-w-0 truncate">{c.label}</span>
            <span className="num text-right font-medium">{moneyWhole(c.revenue)}</span>
            <span className="num text-right text-muted">{share(c.revenue).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- busiest hours: weekday × hour heatmap, one-hue teal ramp ---------- */

const RAMP = ["#e2ebe6", "#c3d8d1", "#9fc1b9", "#76a6a0", "#4d8a87", "#2a6e6f", "#0e4f55"];
const ROWS = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const isClosed = (wd: number, h: number) => wd % 6 === 0 && h < 8;

export function Heatmap({ cells }: { cells: HeatCell[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const hours = [...new Set(cells.map((c) => c.hour))].sort((a, b) => a - b);
  const [active, setActive] = useState<{ r: number; c: number } | null>(null);
  const max = Math.max(...cells.map((c) => c.avg), 0.0001);
  const cell = (wd: number, h: number) => cells.find((x) => x.weekday === wd && x.hour === h)!;
  const bucket = (v: number) => (v <= 0 ? -1 : Math.min(RAMP.length - 1, Math.floor((v / max) * RAMP.length)));
  const showNums = (width - 44) / hours.length >= 34;
  const busiest = cells.reduce((b, c) => (c.avg > b.avg ? c : b), cells[0]);
  const fmtAvg = (v: number) => (v >= 10 || Number.isInteger(v) ? Math.round(v).toString() : v.toFixed(1));
  const say = (c: HeatCell) =>
    isClosed(c.weekday, c.hour)
      ? `${WD_LONG[c.weekday]}, ${clock(c.hour * 60)}: closed`
      : `${WD_LONG[c.weekday]}, ${clock(c.hour * 60)}–${clock((c.hour + 1) * 60)}: ${fmtAvg(c.avg)} orders on average`;
  const a = active ? cell(ROWS[active.r], hours[active.c]) : null;

  return (
    <div ref={ref}>
      <div
        role="group"
        aria-roledescription="heatmap"
        aria-label="Average orders per hour by weekday. Use the arrow keys to read each hour."
        tabIndex={0}
        className="rounded-[3px] outline-offset-4"
        onFocus={() => setActive((x) => x ?? { r: ROWS.indexOf(busiest.weekday), c: hours.indexOf(busiest.hour) })}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
        onKeyDown={(e) => {
          const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
          if (!(e.key in d)) return;
          e.preventDefault();
          setActive((x) => {
            const cur = x ?? { r: 0, c: 0 };
            return { r: Math.min(6, Math.max(0, cur.r + d[e.key][0])), c: Math.min(hours.length - 1, Math.max(0, cur.c + d[e.key][1])) };
          });
        }}
      >
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: `40px repeat(${hours.length}, minmax(0, 1fr))` }} aria-hidden>
          {ROWS.map((wd, r) => [
            <div key={`l${wd}`} className="flex items-center text-xs text-muted">{WD_SHORT[wd]}</div>,
            ...hours.map((h, c) => {
              const v = cell(wd, h);
              const closed = isClosed(wd, h);
              const b = bucket(v.avg);
              const on = active?.r === r && active?.c === c;
              const peak = v === busiest;
              return (
                <div
                  key={`${wd}-${h}`}
                  onMouseEnter={() => setActive({ r, c })}
                  className={`num flex h-8 items-center justify-center rounded-[2px] text-[11px] font-medium ${on ? "ring-2 ring-ink ring-offset-1 ring-offset-page" : peak ? "ring-2 ring-now ring-offset-1 ring-offset-page" : ""}`}
                  style={
                    closed
                      ? { background: "repeating-linear-gradient(135deg, var(--color-line) 0 1.5px, transparent 1.5px 5px)" }
                      : { background: b < 0 ? "var(--color-sunken)" : RAMP[b], color: b >= 4 ? "var(--color-surface)" : "var(--color-ink)" }
                  }
                >
                  {showNums && !closed && v.avg >= 0.5 ? fmtAvg(v.avg) : ""}
                </div>
              );
            }),
          ])}
          <div />
          {hours.map((h) => (
            <div key={`h${h}`} className="pt-1.5 text-center text-[11px] text-muted">{hourLabel(h)}</div>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <p className="min-h-5 text-ink-2" aria-live="polite">
          {a ? (
            say(a)
          ) : busiest.avg > 0 ? (
            <>
              <span className="mr-1.5 inline-block size-2.5 rounded-[2px] align-[-1px] ring-2 ring-now ring-offset-1 ring-offset-page" aria-hidden />
              Peak: <span className="font-medium">{say(busiest)}</span>
            </>
          ) : (
            "No orders yet."
          )}
        </p>
        <div className="flex items-center gap-1 text-xs text-muted" aria-hidden>
          Fewer
          {RAMP.map((c) => (
            <span key={c} className="h-2.5 w-4 rounded-[1px]" style={{ background: c }} />
          ))}
          More
          <span className="ml-3 h-2.5 w-4 rounded-[1px]" style={{ background: "repeating-linear-gradient(135deg, var(--color-line-strong) 0 1.5px, transparent 1.5px 4px)", boxShadow: "inset 0 0 0 1px var(--color-line)" }} />
          Closed
        </div>
      </div>
    </div>
  );
}
