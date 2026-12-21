import Link from "next/link";
import type { ReactNode } from "react";
import type { Category } from "@/lib/demo";
import { categoryLabel } from "@/lib/demo";
import { RANGES, type Delta, type RangeId, type StockStatus } from "@/lib/metrics";

/** The mark: a pace line climbing to an orange "now" dot. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
      <rect width="32" height="32" rx="7" fill="var(--color-accent)" />
      <path d="M6.5 22.5 12 18l4.5 2.5 8-9" fill="none" stroke="var(--color-surface)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24.5" cy="11.5" r="3.4" fill="var(--color-now)" stroke="var(--color-accent)" strokeWidth="1.4" />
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
      <span aria-hidden className="h-2.5 w-[3px] rounded-[1px]" style={{ background: CAT_COLOR[category] }} />
      {categoryLabel(category)}
    </span>
  );
}

/* ---------- status: always an icon and a word, never colour alone ---------- */

const STATUS = {
  ok: { label: "OK", tone: "text-good", ink: "text-good-ink" },
  low: { label: "Low", tone: "text-warn", ink: "text-warn-ink" },
  out: { label: "Out", tone: "text-bad", ink: "text-bad-ink" },
  untracked: { label: "Made to order", tone: "text-faint", ink: "text-muted" },
} as const;

export function StatusIcon({ status, className = "size-3.5" }: { status: StockStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={`shrink-0 ${s.tone} ${className}`}>
      {status === "ok" && <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      {status === "low" && (
        <>
          <path d="M8 1.8 15 14H1Z" fill="currentColor" />
          <path d="M8 6.2v3.6M8 11.8v.1" stroke="var(--color-surface)" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
      {status === "out" && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="var(--color-surface)" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function StatusBadge({ status, compact }: { status: StockStatus; compact?: boolean }) {
  const s = STATUS[status];
  if (status === "untracked") return <span className="text-xs text-faint">{compact ? "—" : "Made to order"}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${s.ink}`}>
      <StatusIcon status={status} />
      {s.label}
    </span>
  );
}

/* ---------- change: arrow + words, coloured only as a second cue ---------- */

export function Change({ delta, className = "" }: { delta: Delta; className?: string }) {
  const tone = delta.dir === "up" ? "text-good-ink" : delta.dir === "down" ? "text-bad-ink" : "text-muted";
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${tone} ${className}`}>
      {delta.dir !== "flat" && (
        <svg aria-hidden viewBox="0 0 12 12" className="size-2.5">
          <path d={delta.dir === "up" ? "M6 1.5 10.5 8.5H1.5Z" : "M6 10.5 1.5 3.5h9Z"} fill="currentColor" />
        </svg>
      )}
      {delta.words}
    </span>
  );
}

/* ---------- a supporting figure: number, change, and what it was ---------- */

export function Figure({ label, value, delta, was }: { label: string; value: string; delta: Delta; was: string }) {
  return (
    <div className="min-w-0 py-4 sm:py-5">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="num mt-1.5 font-display text-[26px] font-semibold leading-none tracking-[-0.02em] sm:text-[30px]">{value}</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
        <Change delta={delta} />
        <span className="num text-faint">was {was}</span>
      </p>
    </div>
  );
}

/* ---------- range tabs: one control scopes the page ---------- */

export function RangeTabs({ active, base, extra = {} }: { active: RangeId; base: string; extra?: Record<string, string | undefined> }) {
  return (
    <nav aria-label="Date range" className="flex items-center gap-0.5 rounded-[3px] bg-sunken/70 p-0.5">
      {RANGES.map((r) => {
        const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v)), range: r.id } as Record<string, string>);
        const on = r.id === active;
        return (
          <Link
            key={r.id}
            href={`${base}?${qs}`}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={`rounded-[2px] px-2.5 py-1 text-[13px] font-medium transition-colors duration-150 ${on ? "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line-strong)]" : "text-muted hover:text-ink"}`}
          >
            {r.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="font-display text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[40px]">{title}</h1>
        {sub && <p className="num mt-2 text-[15px] text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** A section heading on the ledger: title, a quiet line under it, optional actions on the right. */
export function SectionHead({ id, title, sub, children }: { id?: string; title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <div className="min-w-0">
        <h2 id={id} className="h-section">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-3 text-[13px]">{children}</div>}
    </div>
  );
}

export function Back({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink">
      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
      {children}
    </Link>
  );
}

/** Small mono key cap, for keyboard hints. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-[3px] border border-line-strong bg-surface px-1 font-mono text-[11px] font-medium text-muted shadow-[0_1px_0_var(--color-line-strong)]">{children}</kbd>;
}
