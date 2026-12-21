"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  { href: "/", label: "Today", icon: "M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" },
  { href: "/blockers", label: "Blockers", icon: "M12 4 20.5 19h-17zM12 10v4M12 16.6v.1" },
  { href: "/week", label: "Week", icon: "M5 6h14v13H5zM5 10h14M9 4v4M15 4v4" },
  { href: "/people", label: "Team", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.5 19c.5-3 2.7-5 5.5-5s5 2 5.5 5M16 5.5a3 3 0 0 1 0 5.5M17.5 14.2c1.5.6 2.6 2.2 3 4.8" },
] as const;

const isOn = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function SideNav({ blockers }: { blockers: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {LINKS.filter((l) => l.href !== "/people").map((l) => {
        const on = isOn(path, l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-medium transition-colors ${on ? "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line)]" : "text-muted hover:bg-sunken hover:text-ink"}`}
          >
            <Icon d={l.icon} />
            {l.label}
            {l.href === "/blockers" && blockers > 0 && <span className="ml-auto rounded-full bg-accent px-1.5 py-px text-[11px] font-semibold tabular-nums text-white">{blockers}<span className="sr-only"> open</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabBar({ blockers }: { blockers: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {LINKS.map((l) => {
          const on = isOn(path, l.href);
          return (
            <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${on ? "text-ink" : "text-faint"}`}>
              <Icon d={l.icon} />
              {l.label}
              {l.href === "/blockers" && blockers > 0 && (
                <span className="absolute right-[calc(50%-20px)] top-1 rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-white tabular-nums">{blockers}</span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Keeps the page fresh: polls a tiny "has anything changed" stamp and refreshes when it does. */
export function LiveRefresh({ every = 15000 }: { every?: number }) {
  const router = useRouter();
  const last = useRef<string | null>(null);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/pulse", { cache: "no-store" });
        if (!r.ok) return;
        const { s } = (await r.json()) as { s: string };
        if (last.current !== null && s !== last.current && !stop) router.refresh();
        last.current = s;
      } catch {}
    };
    tick();
    const id = setInterval(tick, every);
    const vis = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", vis);
    return () => {
      stop = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [router, every]);
  return null;
}
