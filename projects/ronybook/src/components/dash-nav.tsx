"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Calendar" },
  { href: "/dashboard/services", label: "Services" },
  { href: "/dashboard/team", label: "Team" },
  { href: "/dashboard/emails", label: "Emails" },
] as const;

export function DashNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
      {LINKS.map((l) => {
        const on = path === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${on ? "bg-ink text-white" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
