"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useState } from "react";
import { nav } from "@/data/site";
import { DUR, EASE } from "@/lib/motion";
import { ArrowIcon, Logo } from "@/components/ui";

export function Header() {
  const { scrollY } = useScroll();
  const [scrolledByEvent, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 24));
  // After a reload mid-page no scroll event may fire, so also read the current value.
  const scrolled = scrolledByEvent || scrollY.get() > 24;

  // Close the mobile menu with Escape, and when the layout switches to desktop.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const mq = window.matchMedia("(min-width: 768px)");
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: DUR.slow, ease: EASE, delay: 1.2 }}
      className="fixed inset-x-0 top-0 z-50 px-4 pt-3"
    >
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-4 transition-all duration-500 ease-converge ${
          scrolled ? "h-14 border border-line bg-bg/70 backdrop-blur-xl" : "h-16 border border-transparent"
        }`}
      >
        <a href="#top" aria-label="Rony Group home">
          <Logo />
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-sm text-muted transition-colors duration-200 hover:bg-white/5 hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <a
          href="#contact"
          className="group hidden items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-bg transition-transform duration-200 hover:-translate-y-0.5 md:inline-flex"
        >
          Work with us
          <ArrowIcon className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </a>

        <button
          type="button"
          className="flex size-10 items-center justify-center rounded-full border border-line md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="relative block h-3 w-4">
            <span className={`absolute left-0 h-px w-4 bg-ink transition-all duration-300 ${open ? "top-1.5 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 h-px w-4 bg-ink transition-all duration-300 ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
          </span>
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: DUR.fast, ease: EASE }}
            className="mx-auto mt-2 flex max-w-6xl flex-col rounded-2xl border border-line bg-bg/95 p-2 backdrop-blur-xl md:hidden"
            aria-label="Mobile"
          >
            {[...nav, { label: "Work with us", href: "#contact" }].map((item) => (
              <a key={item.label} href={item.href} onClick={() => setOpen(false)} className="rounded-xl px-4 py-3 text-ink hover:bg-white/5">
                {item.label}
              </a>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
