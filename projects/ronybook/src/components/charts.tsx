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
