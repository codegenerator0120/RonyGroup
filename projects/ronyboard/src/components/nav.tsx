"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview", icon: "M4 13h4v7H4zM10 8h4v12h-4zM16 4h4v16h-4z" },
  { href: "/sales", label: "Sales", icon: "M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8.5h6M9 12h6" },
  { href: "/products", label: "Products", icon: "M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8M12 12v8" },
  { href: "/register", label: "Register", icon: "M4 6.5h16v11H4zM4 10h16M7.5 14h3" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="grid grid-cols-4 gap-1 lg:flex lg:flex-col">
      {LINKS.map((l) => {
        const on = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`flex items-center justify-center gap-2.5 rounded-lg px-1 py-2 text-[13px] font-medium sm:text-sm lg:justify-start lg:px-3 transition-colors ${on ? "bg-accent-soft text-accent-ink" : "text-muted hover:bg-sunken hover:text-ink"}`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="hidden size-[18px] sm:block" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d={l.icon} />
            </svg>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
