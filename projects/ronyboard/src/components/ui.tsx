import Link from "next/link";
import type { Category } from "@/lib/demo";
import { categoryLabel } from "@/lib/demo";
import { RANGES, type Delta, type RangeId, type StockStatus } from "@/lib/metrics";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="var(--color-accent)" />
      <rect x="8" y="17" width="4" height="7" rx="1.5" fill="#fff" />
      <rect x="14" y="12" width="4" height="12" rx="1.5" fill="#fff" />
      <rect x="20" y="8" width="4" height="16" rx="1.5" fill="#fff" />
    </svg>
  );
}

export const CAT_COLOR: Record<Category, string> = {
  coffee: "var(--color-cat-coffee)",
  tea: "var(--color-cat-tea)",
  food: "var(--color-cat-food)",
  retail: "var(--color-cat-retail)",
};

export function CategoryTag({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted">
      <span aria-hidden className="size-2 rounded-full" style={{ background: CAT_COLOR[category] }} />
      {categoryLabel(category)}
    </span>
  );
}

/* ---------- status: always an icon and a word, never colour alone ---------- */

const STATUS = {
  ok: { label: "OK", icon: "M5 10.5l3.2 3.2L15 7", tone: "text-good", ink: "text-good-ink" },
  low: { label: "Low", icon: "M10 6v5M10 14.2v.1", tone: "text-warn", ink: "text-warn-ink" },
  out: { label: "Out", icon: "M7 7l6 6M13 7l-6 6", tone: "text-bad", ink: "text-bad-ink" },
  untracked: { label: "Made to order", icon: "M6 10h8", tone: "text-faint", ink: "text-muted" },
} as const;

export function StatusBadge({ status, compact }: { status: StockStatus; compact?: boolean }) {
  const s = STATUS[status];
  if (status === "untracked") return <span className="text-xs text-faint">{compact ? "—" : "Made to order"}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${s.ink}`}>
      <svg aria-hidden viewBox="0 0 20 20" className={`size-4 shrink-0 ${s.tone}`}>
        {status === "low" ? (
          <path d="M10 2.5 18 17H2Z" fill="currentColor" />
        ) : (
          <circle cx="10" cy="10" r="8" fill="currentColor" />
        )}
        <path d={s.icon} fill="none" stroke={status === "low" ? "#3d2a00" : "#fff"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform={status === "low" ? "translate(0 1)" : undefined} />
      </svg>
      {s.label}
    </span>
  );
}

/* ---------- stat tile ---------- */

export function StatTile({ label, value, delta, compare, hint }: { label: string; value: string; delta: Delta; compare: string; hint?: string }) {
  const tone = delta.dir === "up" ? "text-good-ink" : delta.dir === "down" ? "text-bad-ink" : "text-muted";
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-2 text-[22px] font-semibold leading-none tracking-[-0.02em] sm:text-[28px]">{value}</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[13px]">
        <span className={`inline-flex items-center gap-1 font-medium ${tone}`}>
          {delta.dir !== "flat" && (
            <svg aria-hidden viewBox="0 0 12 12" className="size-3">
              <path d={delta.dir === "up" ? "M6 2.5 10 8H2Z" : "M6 9.5 2 4h8Z"} fill="currentColor" />
            </svg>
          )}
          {delta.words}
        </span>
        <span className="text-muted">vs {compare}</span>
      </p>
      {hint && <p className="mt-1 text-xs text-faint">{hint}</p>}
    </div>
  );
}

/* ---------- range tabs: one control scopes the page ---------- */

export function RangeTabs({ active, base, extra = {} }: { active: RangeId; base: string; extra?: Record<string, string | undefined> }) {
  return (
    <nav aria-label="Date range" className="inline-flex rounded-lg border border-line-strong bg-surface p-0.5">
      {RANGES.map((r) => {
        const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v)), range: r.id } as Record<string, string>);
        const on = r.id === active;
        return (
          <Link
            key={r.id}
            href={`${base}?${qs}`}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${on ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
          >
            {r.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Back({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
      <span aria-hidden>←</span> {children}
    </Link>
  );
}
