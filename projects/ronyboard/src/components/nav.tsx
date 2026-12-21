"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/sales", label: "Sales" },
  { href: "/products", label: "Products" },
  { href: "/register", label: "Register" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="-mb-px flex gap-5 overflow-x-auto lg:mb-0 lg:gap-6">
      {LINKS.map((l) => {
        const on = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={`relative shrink-0 py-3 text-sm font-medium transition-colors duration-150 lg:py-[19px] ${on ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {l.label}
            {on && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink" />}
          </Link>
        );
      })}
    </nav>
  );
}
