"use client";

/**
 * Charts, drawn by hand in SVG/HTML so every detail follows our data-viz rules:
 * thin columns (≤24px) with a 4px rounded top and square base, hairline grid, recessive axes,
 * values on hover AND keyboard focus, and a Table view on every card so nothing is hover-only.
 * Text always wears text colours; the coloured mark beside it carries identity.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Category } from "@/lib/demo";
import { clock, dayShort, hourLabel, money, moneyCompact, moneyWhole, niceTicks } from "@/lib/metrics";
import type { HeatCell, Point, ProductRow } from "@/lib/data";
import { CAT_COLOR } from "./ui";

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

/* ---------- card with Chart / Table toggle ---------- */

export function ChartCard({ title, sub, table, children, className = "" }: { title: string; sub?: ReactNode; table: ReactNode; children: ReactNode; className?: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const id = useId();
  return (
    <section aria-labelledby={id} className={`card flex min-w-0 flex-col p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] font-semibold">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
        </div>
        <div role="group" aria-label={`${title}: view as`} className="inline-flex shrink-0 rounded-md border border-line bg-page p-0.5">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`rounded px-2 py-0.5 text-xs font-medium capitalize transition-colors ${view === v ? "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line)]" : "text-muted hover:text-ink"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 min-w-0 flex-1">{view === "chart" ? children : <div className="max-h-[300px] overflow-auto">{table}</div>}</div>
    </section>
  );
}

/** A simple data table for the Table view. */
export function DataTable({ head, rows, align }: { head: string[]; rows: ReactNode[][]; align?: ("l" | "r")[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-surface">
        <tr className="border-b border-line">
          {head.map((h, i) => (
            <th key={h} scope="col" className={`py-2 pr-3 text-xs font-medium text-muted ${align?.[i] === "r" ? "text-right" : "text-left"}`}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line last:border-0">
            {r.map((c, j) => (
              <td key={j} className={`py-2 pr-3 ${align?.[j] === "r" ? "text-right" : ""}`}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- revenue columns ---------- */

/** A column with a 4px rounded top and a square base on the baseline. */
function columnPath(x: number, w: number, yTop: number, yBase: number) {
  const h = yBase - yTop;
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x},${yBase}V${yTop + r}A${r},${r} 0 0 1 ${x + r},${yTop}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${yTop + r}V${yBase}Z`;
}

export function RevenueColumns({ points, mode, nowHour, label }: { points: Point[]; mode: "hour" | "day"; nowHour?: number; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const H = 240;
  const pad = { top: 12, right: 4, bottom: 26, left: 46 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = H - pad.top - pad.bottom;
  const ticks = niceTicks(Math.max(...points.map((p) => p.revenue), 100), 4);
  const yMax = ticks[ticks.length - 1];
  const n = points.length;
  const step = n ? plotW / n : 0;
  const bw = Math.max(1, Math.min(24, step * 0.66, step - 2));
  const y = (v: number) => pad.top + plotH - (v / yMax) * plotH;
  const base = y(0);
  const stride = Math.max(1, Math.ceil((mode === "hour" ? 30 : n <= 7 ? 50 : 58) / Math.max(step, 1)));
  const future = (p: Point) => mode === "hour" && nowHour !== undefined && Number(p.key) > nowHour;

  const xLabel = (p: Point) => {
    if (mode === "hour") return hourLabel(Number(p.key));
    if (p === points[n - 1]) return "Today";
    const d = new Date(`${p.key}T00:00:00Z`);
    return n <= 7 ? `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()]} ${d.getUTCDate()}` : `${d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })} ${d.getUTCDate()}`;
  };
  const title = (p: Point) => (mode === "hour" ? `${clock(Number(p.key) * 60)}–${clock((Number(p.key) + 1) * 60)}` : `${dayShort(p.key)}${p === points[n - 1] ? " (so far)" : ""}`);
  const describe = (p: Point) => (future(p) ? `${title(p)}: later today` : `${title(p)}: ${money(p.revenue)} from ${p.orders} orders`);

  const pick = (clientX: number, el: Element) => {
    const x = clientX - el.getBoundingClientRect().left - pad.left;
    const i = Math.floor(x / step);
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
          aria-label={`${label}. Use the left and right arrow keys to read each ${mode === "hour" ? "hour" : "day"}.`}
          tabIndex={0}
          className="rounded-md outline-offset-4"
          onKeyDown={(e) => {
            const map: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
            if (e.key in map) {
              e.preventDefault();
              setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n) + map[e.key])));
            } else if (e.key === "Home") setActive(0);
            else if (e.key === "End") setActive(n - 1);
            else if (e.key === "Escape") setActive(null);
          }}
          onFocus={() => setActive((i) => i ?? (mode === "hour" && nowHour !== undefined ? Math.max(0, points.findIndex((p) => Number(p.key) === nowHour)) : n - 1))}
          onBlur={() => setActive(null)}
          onMouseMove={(e) => pick(e.clientX, e.currentTarget)}
          onMouseLeave={() => setActive(null)}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        >
          <svg width={width} height={H} aria-hidden className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                {t > 0 && <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" strokeWidth="1" shapeRendering="crispEdges" />}
                <text x={pad.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">{moneyCompact(t)}</text>
              </g>
            ))}
            {a && <rect x={ax - step / 2} y={pad.top} width={step} height={plotH} fill="var(--color-sunken)" />}
            {points.map((p, i) => {
              const x = pad.left + i * step + (step - bw) / 2;
              return future(p) ? (
                <line key={p.key} x1={x} x2={x + bw} y1={base - 1} y2={base - 1} stroke="var(--color-axis)" strokeDasharray="2 2" />
              ) : (
                <path key={p.key} d={columnPath(x, bw, y(p.revenue), base)} fill={i === active ? "var(--color-series-active)" : "var(--color-series)"} />
              );
            })}
            <line x1={pad.left} x2={width - pad.right} y1={base} y2={base} stroke="var(--color-axis)" strokeWidth="1" shapeRendering="crispEdges" />
            {points.map((p, i) =>
              (n - 1 - i) % stride === 0 ? (
                <text key={p.key} x={pad.left + i * step + step / 2} y={H - 8} textAnchor="middle" className="fill-muted text-[11px]">{xLabel(p)}</text>
              ) : null,
            )}
          </svg>
        </div>
      )}
      {a && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-10 min-w-[132px] -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
          style={{ left: Math.min(Math.max(ax, 72), width - 72), top: Math.max(0, Math.min(y(a.revenue), base) - 10) }}
        >
          <p className="text-xs text-muted">{title(a)}</p>
          {future(a) ? (
            <p className="mt-0.5 font-medium">Later today</p>
          ) : (
            <>
              <p className="mt-0.5 font-semibold">{money(a.revenue)}</p>
              <p className="text-xs text-muted">{a.orders} {a.orders === 1 ? "order" : "orders"}</p>
            </>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{a ? describe(a) : ""}</p>
    </div>
  );
}

/* ---------- sales by category: one part-to-whole bar + labelled legend ---------- */

export function CategorySplit({ data }: { data: { id: Category; label: string; revenue: number; units: number }[] }) {
  const [active, setActive] = useState<Category | null>(null);
  const total = data.reduce((s, c) => s + c.revenue, 0);
  const share = (v: number) => (total ? (v / total) * 100 : 0);
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-[4px]" aria-hidden>
        {total === 0 ? (
          <div className="h-full w-full bg-sunken" />
        ) : (
          data
            .filter((c) => c.revenue > 0)
            .map((c) => (
              <div
                key={c.id}
                className="h-full transition-opacity"
                style={{ width: `${share(c.revenue)}%`, minWidth: 2, background: CAT_COLOR[c.id], opacity: active && active !== c.id ? 0.35 : 1 }}
                onMouseEnter={() => setActive(c.id)}
                onMouseLeave={() => setActive(null)}
              />
            ))
        )}
      </div>
      <ul className="mt-4 divide-y divide-line">
        {data.map((c) => (
          <li
            key={c.id}
            tabIndex={0}
            onMouseEnter={() => setActive(c.id)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(c.id)}
            onBlur={() => setActive(null)}
            className={`flex items-center gap-3 rounded-md px-1 py-2.5 text-sm outline-offset-0 ${active === c.id ? "bg-page" : ""}`}
          >
            <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: CAT_COLOR[c.id] }} />
            <span className="min-w-0 flex-1 truncate">{c.label}</span>
            <span className="w-20 text-right font-medium tabular-nums">{moneyWhole(c.revenue)}</span>
            <span className="w-12 text-right text-muted tabular-nums">{share(c.revenue).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- top products: horizontal bars, coloured by category ---------- */

export function TopProducts({ rows }: { rows: ProductRow[] }) {
  const max = Math.max(...rows.map((r) => r.revenue), 1);
  const cats = [...new Set(rows.map((r) => r.category))];
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted">No sales in this period yet.</p>;
  return (
    <div>
      <ol className="space-y-3">
        {rows.map((r, i) => (
          <li key={r.id} className="text-sm">
            <div className="flex items-baseline gap-3">
              <span className="w-4 shrink-0 text-xs text-faint tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{r.units.toLocaleString("en-US")} sold</span>
              <span className="w-20 shrink-0 text-right font-medium tabular-nums">{moneyWhole(r.revenue)}</span>
            </div>
            <div className="ml-7 mt-1.5 h-2">
              <div className="h-full rounded-r-[4px]" style={{ width: `${(r.revenue / max) * 100}%`, background: CAT_COLOR[r.category] }} />
            </div>
          </li>
        ))}
      </ol>
      {cats.length > 1 && (
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {cats.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-[2px]" style={{ background: CAT_COLOR[c] }} />
              {({ coffee: "Coffee", tea: "Tea & more", food: "Bakery & food", retail: "Beans & gear" } as const)[c]}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/* ---------- busiest hours: weekday × hour heatmap, one-hue sequential ramp ---------- */

const RAMP = ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"];
const ROWS = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const WD_LONG = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const WD_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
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
        className="rounded-md outline-offset-4"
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
              return (
                <div
                  key={`${wd}-${h}`}
                  onMouseEnter={() => setActive({ r, c })}
                  className={`flex h-8 items-center justify-center rounded-[4px] text-[11px] font-medium tabular-nums ${on ? "ring-2 ring-ink ring-offset-1" : ""}`}
                  style={
                    closed
                      ? { background: "repeating-linear-gradient(135deg, var(--color-sunken) 0 4px, #fff 4px 7px)" }
                      : { background: b < 0 ? "var(--color-sunken)" : RAMP[b], color: b >= 3 ? "#fff" : "var(--color-ink)" }
                  }
                >
                  {showNums && !closed && v.avg >= 0.5 ? fmtAvg(v.avg) : ""}
                </div>
              );
            }),
          ])}
          <div />
          {hours.map((h) => (
            <div key={`h${h}`} className="pt-1 text-center text-[11px] text-muted">{hourLabel(h)}</div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <p className="min-h-5 text-ink" aria-live="polite">
          {a ? say(a) : busiest.avg > 0 ? <>Busiest: <span className="font-medium">{say(busiest)}</span></> : "No orders yet."}
        </p>
        <div className="flex items-center gap-1.5 text-xs text-muted" aria-hidden>
          Fewer
          {RAMP.map((c) => (
            <span key={c} className="h-2.5 w-4 rounded-[2px]" style={{ background: c }} />
          ))}
          More
          <span className="ml-3 h-2.5 w-4 rounded-[2px]" style={{ background: "repeating-linear-gradient(135deg, var(--color-sunken) 0 3px, #fff 3px 5px)", boxShadow: "inset 0 0 0 1px var(--color-line)" }} />
          Closed
        </div>
      </div>
    </div>
  );
}

