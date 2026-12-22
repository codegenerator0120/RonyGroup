import Image from "next/image";
import Link from "next/link";
import { initials } from "@/lib/format";

/**
 * Team portrait: a photo, or until there is one, a block in the person's colour with their
 * initials set in signage type. `round` for small avatars in lists.
 */
export function Portrait({ name, color, image, size = 56, round = true }: { name: string; color: string; image?: string | null; size?: number; round?: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative grid shrink-0 place-items-center overflow-hidden ${round ? "rounded-full" : "rounded-md"}`}
      style={{ width: size, height: size, background: color }}
    >
      {image ? (
        <Image src={image} alt="" fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <span className="sign text-white/95" style={{ fontSize: size * 0.42, lineHeight: 1 }}>
          {initials(name)}
        </span>
      )}
    </span>
  );
}

/** Lumen Studio's mark: an L cut out of a chair-green square. */
export function LumenMark({ size = 32, inverse = false }: { size?: number; inverse?: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-[22%] ${inverse ? "bg-on-brand text-brand" : "bg-brand text-on-brand"}`}
      style={{ width: size, height: size }}
    >
      <span className="sign" style={{ fontSize: size * 0.72, lineHeight: 1, transform: "translateY(4%)" }}>L</span>
    </span>
  );
}

/** Thin bar telling portfolio visitors what they're looking at, with a one-click owner view. */
export function DemoBar({ where }: { where: "site" | "dashboard" }) {
  if (process.env.DASHBOARD_PASSCODE) return null; // a real business: no demo bar
  return (
    <div className="relative z-30 bg-ink text-xs text-on-ink">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2 text-center">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="size-1.5 animate-pulse-soft rounded-full bg-[#7fd1a1]" /> Live demo
        </span>
        <span className="hidden text-on-ink/65 sm:inline">
          {where === "site" ? (
            <>
              <span className="text-on-ink">Lumen Studio</span> is a sample salon running on <span className="text-on-ink">RonyBook</span> by Rony Studio. Book as a guest, or
            </>
          ) : (
            <>You&apos;re the owner of a sample salon. Everything works for real, with sample data.</>
          )}
        </span>
        {where === "site" ? (
          // a plain link on purpose: prefetching /demo would sign the visitor in without a click
          <a href="/demo" className="font-semibold text-[#9fd9b4] underline-offset-4 hover:underline">
            <span className="sm:hidden">Explore as the owner →</span>
            <span className="hidden sm:inline">explore as the owner →</span>
          </a>
        ) : (
          <Link href="/" className="font-semibold text-[#9fd9b4] underline-offset-4 hover:underline">
            ← back to the booking site
          </Link>
        )}
      </div>
    </div>
  );
}
