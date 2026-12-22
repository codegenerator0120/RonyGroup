import { initials, mentions } from "@/lib/text";

export function Avatar({ name, color, size = 36, ring }: { name: string; color: string; size?: number; ring?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ${ring ? "ring-2 ring-surface" : ""}`}
      style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.38) }}
    >
      {initials(name)}
    </span>
  );
}

/** Huddle's mark: the sun coming up over the horizon, on night navy. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 64 64">
      <rect width="64" height="64" rx="15" fill="#1a2138" />
      <path d="M17 41a15 15 0 0 1 30 0Z" fill="#f2a516" />
      <path d="M12 41h40" stroke="#f4f5f7" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M22 48h20" stroke="#f4f5f7" strokeOpacity="0.45" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Text with @mentions of teammates highlighted. */
export function Rich({ text, names }: { text: string; names: string[] }) {
  return (
    <>
      {mentions(text, names).map((s, i) =>
        s.mention ? (
          <span key={i} className="font-medium text-accent-ink">{s.text}</span>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

export const ICON = {
  done: "M4.5 10.5l3.5 3.5L15.5 6.5",
  doing: "M4 10h11m-4-4 4 4-4 4",
  blocked: "M10 5.5v5.5M10 14.3v.2",
};

export function SectionIcon({ kind }: { kind: keyof typeof ICON }) {
  const bg = kind === "done" ? "bg-done-soft text-done" : kind === "blocked" ? "bg-accent-soft text-accent-ink" : "bg-sunken text-ink";
  return (
    <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full ${bg}`}>
      <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICON[kind]} />
      </svg>
    </span>
  );
}

export function PageTitle({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-muted">{sub}</p>}
      </div>
      {children}
    </header>
  );
}
