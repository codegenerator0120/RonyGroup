import Image from "next/image";
import Link from "next/link";
import type { Palette } from "@/lib/look";
import { initials } from "@/lib/format";

/** Deterministic 0..1 values from a string, so each artwork is unique but stable. */
function rand(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 1000) / 1000;
}

/**
 * A generated artwork: pools of light in the item's palette, fine "lumen" rings, film grain.
 * With `image` it shows the photo instead, toned to match.
 */
export function Art({ seed, palette, image, className = "", alt = "" }: { seed: string; palette: Palette; image?: string | null; className?: string; alt?: string }) {
  const r = rand(seed);
  const [a, b, c] = palette;
  const x1 = 15 + r() * 40, y1 = 10 + r() * 40, x2 = 55 + r() * 35, y2 = 45 + r() * 45;
  const cx = 30 + r() * 50, cy = 30 + r() * 50;
  return (
    <div className={`grain relative overflow-hidden ${className}`} aria-hidden={!image || !alt}>
      {image ? (
        <>
          <Image src={image} alt={alt} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
          <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 40%, ${c}cc)` }} />
        </>
      ) : (
        <>
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(60% 70% at ${x1}% ${y1}%, ${a} 0%, transparent 60%),
                radial-gradient(70% 80% at ${x2}% ${y2}%, ${b} 0%, transparent 65%),
                linear-gradient(140deg, ${c}, ${b} 140%)`,
            }}
          />
          <svg className="absolute inset-0 size-full opacity-40 mix-blend-soft-light" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
            {[18, 30, 44, 60].map((rad, i) => (
              <circle key={rad} cx={cx} cy={cy} r={rad} fill="none" stroke="white" strokeWidth={i === 1 ? 0.5 : 0.25} />
            ))}
          </svg>
        </>
      )}
    </div>
  );
}

/** Team portrait: a photo, or a lit monogram ringed in the person's calendar color. */
export function Portrait({ name, color, image, size = 56 }: { name: string; color: string; image?: string | null; size?: number }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full p-[2px]"
      style={{ width: size, height: size, background: `conic-gradient(from 200deg, ${color}, #f2d6a8, ${color})` }}
      aria-hidden
    >
      <span className="relative grid size-full place-items-center overflow-hidden rounded-full bg-surface-2">
        {image ? (
          <Image src={image} alt="" fill sizes={`${size}px`} className="object-cover" />
        ) : (
          <>
            <span className="absolute inset-0" style={{ background: `radial-gradient(80% 80% at 30% 20%, ${color}55, transparent 70%)` }} />
            <span className="relative font-display font-semibold text-ink" style={{ fontSize: size * 0.36 }}>
              {initials(name)}
            </span>
          </>
        )}
      </span>
    </span>
  );
}

/** Lumen Studio's mark: a ring of light around an L. */
export function LumenMark({ size = 36 }: { size?: number }) {
  return (
    <span aria-hidden className="relative grid place-items-center" style={{ width: size, height: size }}>
      <span className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 120deg, #e8c48c, #f4ede4, #9a6b3f, #e8c48c)" }} />
      <span className="absolute inset-[1.5px] rounded-full bg-paper" />
      <span className="relative font-display text-base font-bold text-brand">L</span>
    </span>
  );
}

/** Thin bar telling portfolio visitors what they're looking at, with a one-click owner view. */
export function DemoBar({ where }: { where: "site" | "dashboard" }) {
  if (process.env.DASHBOARD_PASSCODE) return null; // a real business: no demo bar
  return (
    <div className="relative z-30 border-b border-line bg-surface-2/80 text-xs backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2 text-center">
        <span className="inline-flex items-center gap-1.5 font-medium text-ink">
          <span className="size-1.5 animate-pulse-soft rounded-full bg-ok" /> Live demo
        </span>
        <span className="hidden text-muted sm:inline">
          {where === "site" ? (
            <>
              <span className="text-ink">Lumen Studio</span> is a sample salon running on <span className="text-ink">RonyBook</span> by Rony Studio. Book as a guest, or
            </>
          ) : (
            <>You&apos;re the owner of a sample salon. Everything works for real, with sample data.</>
          )}
        </span>
        {where === "site" ? (
          // a plain link on purpose: prefetching /demo would sign the visitor in without a click
          <a href="/demo" className="font-semibold text-brand underline-offset-4 hover:underline">
            <span className="sm:hidden">Explore as the owner →</span>
            <span className="hidden sm:inline">explore as the owner →</span>
          </a>
        ) : (
          <Link href="/" className="font-semibold text-brand underline-offset-4 hover:underline">
            ← back to the booking site
          </Link>
        )}
      </div>
    </div>
  );
}
