"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  calendar: "M7 3v3M17 3v3M4 9h16M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z",
  services: "M5 7h14M5 12h14M5 17h9",
  team: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c1.6.7 2.7 2.4 3 5.2",
  emails: "M4 6.5h16v11H4zM4.5 7l7.5 6 7.5-6",
} as const;

const LINKS = [
  { href: "/dashboard", label: "Calendar", icon: "calendar" },
  { href: "/dashboard/services", label: "Services", icon: "services" },
  { href: "/dashboard/team", label: "Team", icon: "team" },
  { href: "/dashboard/emails", label: "Emails", icon: "emails" },
] as const;

export function DashNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="scroll-thin -mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
      {LINKS.map((l) => {
        const on = path === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${on ? "bg-brand/12 text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink"}`}
          >
            {on && <span aria-hidden className="absolute inset-y-2 left-0 hidden w-0.5 rounded-full bg-brand lg:block" />}
            <svg aria-hidden viewBox="0 0 24 24" className={`size-[18px] ${on ? "text-brand-ink" : "text-faint group-hover:text-muted"}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONS[l.icon]} />
            </svg>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
