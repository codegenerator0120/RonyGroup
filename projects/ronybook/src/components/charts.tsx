import Link from "next/link";

/**
 * Stat tile: label · value · optional change vs a named period. The change carries an arrow and
 * words, never color alone; color = direction × whether up is good.
 */
export function StatTile({ label, value, delta, upIsGood = true, note }: { label: string; value: string; delta?: { value: number; vs: string; fmt?: (n: number) => string }; upIsGood?: boolean; note?: string }) {
  let change: React.ReactNode = null;
  if (delta) {
    const d = delta.value;
    const good = d === 0 ? null : (d > 0) === upIsGood;
    const tone = good === null ? "text-muted" : good ? "text-ok" : "text-bad";
    const shown = (delta.fmt ?? ((n: number) => String(Math.abs(n))))(Math.abs(d));
    change = (
      <span className={`inline-flex items-center gap-1 text-xs ${tone}`}>
        <span aria-hidden>{d > 0 ? "↑" : d < 0 ? "↓" : "→"}</span>
        {d === 0 ? "Same" : `${d > 0 ? "+" : "−"}${shown}`}
        <span className="text-faint">vs {delta.vs}</span>
      </span>
    );
  }
  return (
    <div className="panel px-5 py-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1.5 font-display text-[28px] font-semibold leading-none tracking-tight tabular-nums">{value}</dd>
      <dd className="mt-2.5 min-h-4 leading-snug">{change ?? (note ? <span className="text-xs text-faint">{note}</span> : null)}</dd>
    </div>
  );
}

/**
 * Appointments per day for one week: one series, so no legend. Bars ≤ 24px with a 4px rounded
 * data-end and a square base on a hairline baseline. The selected day is in the accent, the rest
 * recede. Each bar is a link to that day with its own hover/focus readout; the values are also in
 * an sr-only table.
 */
export function WeekChart({ data, selected, href, label }: { data: { day: string; total: number; short: string; long: string }[]; selected: string; href: (day: string) => string; label: string }) {
  const max = Math.max(4, ...data.map((d) => d.total));
  const H = 88;
  return (
    <figure className="panel px-5 pb-3 pt-4">
      <figcaption className="flex items-baseline justify-between text-xs text-muted">
        <span>{label}</span>
        <span className="tabular-nums">{data.reduce((n, d) => n + d.total, 0)} total</span>
      </figcaption>
      <div className="mt-3 grid grid-cols-7 items-end gap-1" style={{ height: H }}>
        {data.map((d) => {
          const on = d.day === selected;
          const h = d.total ? Math.max(4, (d.total / max) * (H - 18)) : 0;
          return (
            <Link
              key={d.day}
              href={href(d.day)}
              aria-label={`${d.long}: ${d.total} appointment${d.total === 1 ? "" : "s"}`}
              className="group relative flex h-full flex-col items-center justify-end rounded-md outline-offset-2"
            >
              {/* readout */}
              <span className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-xs opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <span className="font-semibold text-ink tabular-nums">{d.total}</span> <span className="text-muted">· {d.long}</span>
              </span>
              {on && <span className="mb-1 text-[11px] font-semibold tabular-nums text-ink">{d.total}</span>}
              <span
                className={`w-full max-w-6 rounded-t-[4px] transition-[filter] group-hover:brightness-125 ${on ? "bg-brand" : "bg-[#2a3a6b]"}`}
                style={{ height: h }}
              />
            </Link>
          );
        })}
      </div>
      <div aria-hidden className="h-px bg-line" />
      <div aria-hidden className="mt-1.5 grid grid-cols-7 gap-1 text-center text-[11px]">
        {data.map((d) => (
          <span key={d.day} className={d.day === selected ? "font-semibold text-ink" : "text-faint"}>{d.short}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}><th scope="row">{d.long}</th><td>{d.total}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
