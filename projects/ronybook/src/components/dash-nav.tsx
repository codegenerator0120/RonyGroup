"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Book" },
  { href: "/dashboard/services", label: "Services" },
  { href: "/dashboard/team", label: "Team" },
  { href: "/dashboard/emails", label: "Emails" },
  { href: "/dashboard/bot", label: "Conversations", ai: true },
  { href: "/dashboard/inbox", label: "Inbox", ai: true },
  { href: "/dashboard/bot/settings", label: "Bot settings", ai: true },
] as const;

export function DashNav({ unread = 0, bot = false }: { unread?: number; bot?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="scroll-thin -mx-1 flex gap-0.5 overflow-x-auto px-1">
      {LINKS.filter((l) => bot || !("ai" in l)).map((l) => {
        const on = path === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`relative flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${on ? "bg-ink font-semibold text-on-ink" : "text-muted hover:bg-surface-2 hover:text-ink"}`}
          >
            {l.label}
            {l.href === "/dashboard/inbox" && unread > 0 && (
              <span className="rounded-full bg-bad px-1.5 py-px text-[10px] font-semibold tabular-nums text-white" aria-label={`${unread} unread`}>{unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
