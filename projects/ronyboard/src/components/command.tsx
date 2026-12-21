"use client";

/**
 * ⌘K: jump anywhere by typing. Pages, date ranges, actions and every product.
 * Opens with ⌘K / Ctrl+K or "/", closes with Escape. Arrow keys move, Enter goes.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

type Cmd = { id: string; label: string; hint: string; group: string; href: string; download?: boolean };

const BASE: Cmd[] = [
  { id: "p-o", group: "Go to", label: "Overview", hint: "Today at a glance", href: "/" },
  { id: "p-s", group: "Go to", label: "Sales", hint: "Every order", href: "/sales" },
  { id: "p-p", group: "Go to", label: "Products", hint: "Prices, stock, margins", href: "/products" },
  { id: "p-r", group: "Go to", label: "Register", hint: "Ring up a sale", href: "/register" },
  { id: "a-n", group: "Do", label: "New sale", hint: "Open the register", href: "/register" },
  { id: "a-p", group: "Do", label: "Add a product", hint: "Name, price, stock", href: "/products/new" },
  { id: "a-l", group: "Do", label: "See what needs reordering", hint: "Low and out of stock", href: "/products?show=attention" },
  { id: "a-c", group: "Do", label: "Export today's sales (CSV)", hint: "One line per item", href: "/sales/export?range=today", download: true },
  { id: "r-t", group: "Overview for", label: "Today", hint: "Pace against a usual day", href: "/?range=today" },
  { id: "r-7", group: "Overview for", label: "Last 7 days", hint: "", href: "/?range=7d" },
  { id: "r-30", group: "Overview for", label: "Last 30 days", hint: "", href: "/?range=30d" },
  { id: "r-90", group: "Overview for", label: "Last 90 days", hint: "", href: "/?range=90d" },
];

export function CommandMenu({ products }: { products: { id: number; name: string; active: boolean }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [mac, setMac] = useState(true);

  const all = useMemo<Cmd[]>(
    () => [...BASE, ...products.map((p) => ({ id: `x-${p.id}`, group: "Products", label: p.name, hint: p.active ? "" : "Not on sale", href: `/products/${p.id}` }))],
    [products],
  );
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return all.filter((c) => c.group !== "Products");
    const words = t.split(/\s+/);
    return all.filter((c) => words.every((w) => `${c.label} ${c.hint} ${c.group}`.toLowerCase().includes(w))).slice(0, 12);
  }, [q, all]);

  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !open)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      setQ("");
      setSel(0);
      requestAnimationFrame(() => input.current?.focus());
    } else if (!open && d.open) d.close();
  }, [open]);

  const go = (c: Cmd | undefined) => {
    if (!c) return;
    setOpen(false);
    if (c.download) window.location.href = c.href;
    else router.push(c.href);
  };

  let lastGroup = "";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 items-center gap-2.5 rounded-[3px] border border-line-strong bg-surface/70 pl-3 pr-1.5 text-[13px] text-muted transition-colors duration-150 hover:border-ink-2 hover:text-ink sm:inline-flex"
        aria-keyshortcuts="Meta+K Control+K"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
        Jump to…
        <span className="inline-flex gap-0.5">
          <kbd className="grid h-5 min-w-5 place-items-center rounded-[2px] border border-line bg-page px-1 font-mono text-[11px]">{mac ? "⌘" : "Ctrl"}</kbd>
          <kbd className="grid h-5 min-w-5 place-items-center rounded-[2px] border border-line bg-page px-1 font-mono text-[11px]">K</kbd>
        </span>
      </button>
      <button type="button" onClick={() => setOpen(true)} aria-label="Jump to" className="grid size-9 place-items-center rounded-[3px] border border-line-strong text-muted sm:hidden">
        <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
      </button>

      <dialog
        ref={dialog}
        aria-label="Jump to"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="m-0 mx-auto mt-[12vh] w-[min(600px,calc(100vw-24px))] max-w-none overflow-hidden rounded-[4px] bg-surface p-0 text-ink shadow-[0_0_0_1px_var(--color-line-strong),0_30px_80px_-20px_rgba(29,26,22,0.45)] backdrop:bg-ink/25 backdrop:backdrop-blur-[2px] open:animate-fade"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg aria-hidden viewBox="0 0 16 16" className="size-4 text-muted" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(shown.length - 1, s + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(shown[sel]);
              }
            }}
            placeholder="Search pages, actions and products"
            aria-label="Search pages, actions and products"
            aria-controls="cmd-list"
            aria-activedescendant={shown[sel] ? `cmd-${shown[sel].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            className="h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint focus-visible:outline-none"
          />
          <kbd className="grid h-5 place-items-center rounded-[2px] border border-line bg-page px-1.5 font-mono text-[11px] text-muted">esc</kbd>
        </div>
        <ul id="cmd-list" role="listbox" className="max-h-[min(420px,60vh)] overflow-y-auto py-2">
          {shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">Nothing matches “{q}”.</li>}
          {shown.map((c, i) => {
            const head = c.group !== lastGroup;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {head && <p className="px-4 pb-1 pt-3 text-xs text-faint first:pt-1">{c.group}</p>}
                <button
                  id={`cmd-${c.id}`}
                  role="option"
                  aria-selected={i === sel}
                  type="button"
                  tabIndex={-1}
                  onMouseMove={() => setSel(i)}
                  onClick={() => go(c)}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm ${i === sel ? "bg-accent text-surface" : ""}`}
                >
                  <span className="flex-1 truncate font-medium">{c.label}</span>
                  {c.hint && <span className={`truncate text-xs ${i === sel ? "text-surface/70" : "text-muted"}`}>{c.hint}</span>}
                  {i === sel && <span aria-hidden className="font-mono text-[11px] text-surface/70">↵</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
