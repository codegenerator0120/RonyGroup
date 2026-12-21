"use client";

/**
 * The register. Built for a busy counter: big targets, type-to-find (Enter adds the first match),
 * a paper ticket with one big Charge button, and a printed receipt when it's done.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { chargeAction } from "@/app/actions";
import { CATEGORIES, SHOP, type Category } from "@/lib/demo";
import { clock, dayShort, localNow, money } from "@/lib/metrics";
import { CAT_COLOR } from "./ui";

export type RegisterItem = { id: number; name: string; category: Category; price: number; track: boolean; stock: number };
type Receipt = { id: number; total: number; payment: "card" | "cash"; when: string; lines: { name: string; qty: number; price: number }[] };

export function Register({ items }: { items: RegisterItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Category | "all">("all");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Map<number, number>>(new Map());
  const [payment, setPayment] = useState<"card" | "cash">("card");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Receipt | null>(null);
  const [pending, start] = useTransition();
  const search = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const lines = [...cart].map(([id, qty]) => ({ item: byId.get(id)!, qty })).filter((l) => l.item);
  const total = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => (tab === "all" || i.category === tab) && words.every((w) => i.name.toLowerCase().includes(w)));
  const left = (i: RegisterItem) => (i.track ? i.stock - (cart.get(i.id) ?? 0) : Infinity);
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, items.filter((i) => i.category === c.id).length])), [items]);

  // Start typing anywhere on the page to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || !/\S/.test(e.key)) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, dialog, [contenteditable]")) return;
      search.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const setQty = (id: number, qty: number) => {
    setError(null);
    setDone(null);
    setCart((c) => {
      const next = new Map(c);
      if (qty <= 0) next.delete(id);
      else next.set(id, qty);
      return next;
    });
  };
  const add = (i: RegisterItem) => {
    if (left(i) <= 0) return;
    setQty(i.id, (cart.get(i.id) ?? 0) + 1);
  };

  const charge = () =>
    start(async () => {
      setError(null);
      const snapshot = lines.map((l) => ({ name: l.item.name, qty: l.qty, price: l.item.price }));
      const res = await chargeAction(lines.map((l) => ({ productId: l.item.id, qty: l.qty })), payment);
      if (res.ok) {
        const now = localNow();
        setDone({ id: res.id, total: res.total, payment, when: `${dayShort(now.day)} · ${clock(now.minute)}`, lines: snapshot });
        setCart(new Map());
      } else setError(res.error);
      router.refresh();
    });

  const fresh = () => {
    setDone(null);
    search.current?.focus();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_368px] xl:grid-cols-[168px_minmax(0,1fr)_380px]">
      {/* category rail (xl) / tabs (smaller) */}
      <nav aria-label="Category" className="min-w-0 xl:sticky xl:top-[92px] xl:h-fit">
        <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 xl:mx-0 xl:flex-col xl:gap-0 xl:overflow-visible xl:border-t xl:border-line xl:px-0">
          {[{ id: "all" as const, label: "Everything" }, ...CATEGORIES].map((c) => {
            const on = tab === c.id;
            return (
              <li key={c.id} className="shrink-0 xl:border-b xl:border-line">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTab(c.id)}
                  className={`flex w-full items-center gap-2.5 rounded-[3px] px-3 py-2 text-left text-sm transition-colors duration-150 xl:rounded-none xl:px-0 xl:py-3 ${on ? "bg-ink font-medium text-surface xl:bg-transparent xl:text-ink" : "text-muted hover:text-ink"}`}
                >
                  <span aria-hidden className="hidden h-3.5 w-[3px] rounded-[1px] xl:block" style={{ background: c.id === "all" ? "var(--color-ink)" : CAT_COLOR[c.id], opacity: on ? 1 : 0.55 }} />
                  <span className="flex-1">{c.label}</span>
                  <span className={`num text-xs ${on ? "text-surface/70 xl:text-muted" : "text-faint"}`}>{c.id === "all" ? items.length : counts[c.id]}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 hidden text-xs leading-relaxed text-faint xl:block">Type anywhere to find an item. Enter adds it.</p>
      </nav>

      {/* items */}
      <section aria-label="Items" className="min-w-0">
        <div className="relative mb-4">
          <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
          <input
            ref={search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && shown[0]) {
                e.preventDefault();
                add(shown.find((i) => left(i) > 0) ?? shown[0]);
                setQ("");
              } else if (e.key === "Escape") setQ("");
            }}
            placeholder="Find an item…"
            aria-label="Find an item. Enter adds the first match."
            className="field h-12 pl-10 text-[15px]"
          />
          {q && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-muted">
              {shown.length ? <>↵ adds {shown.find((i) => left(i) > 0)?.name ?? shown[0].name}</> : "no match"}
            </span>
          )}
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-4">
          {shown.map((i, idx) => {
            const n = left(i);
            const out = n <= 0;
            const inCart = cart.get(i.id) ?? 0;
            const first = q && idx === 0;
            return (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => add(i)}
                  disabled={out}
                  aria-label={`Add ${i.name}, ${money(i.price)}${i.track ? `, ${Math.max(0, n)} left` : ""}${inCart ? `, ${inCart} in sale` : ""}`}
                  className={`group relative flex h-[96px] w-full flex-col sm:h-[108px] justify-between overflow-hidden rounded-[3px] bg-surface py-3 pl-4 pr-3 text-left transition-[box-shadow,transform] duration-150 active:translate-y-px ${
                    inCart ? "shadow-[0_0_0_2px_var(--color-accent)]" : first ? "shadow-[0_0_0_1.5px_var(--color-ink-2)]" : "shadow-[0_0_0_1px_var(--color-line)] hover:shadow-[0_0_0_1px_var(--color-ink-2)]"
                  } disabled:cursor-not-allowed disabled:bg-sunken/60 disabled:shadow-[0_0_0_1px_var(--color-line)]`}
                >
                  <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: CAT_COLOR[i.category], opacity: out ? 0.35 : 1 }} />
                  <span className={`pr-6 text-[14px] font-medium leading-snug ${out ? "text-muted" : ""}`}>{i.name}</span>
                  <span className="flex items-end justify-between gap-2">
                    <span className={`num font-display text-[19px] font-semibold leading-none tracking-[-0.02em] ${out ? "text-muted" : ""}`}>{money(i.price)}</span>
                    {i.track && (
                      <span className={`num text-xs ${out ? "font-medium text-bad-ink" : n <= 3 ? "font-medium text-warn-ink" : "text-faint"}`}>
                        {out ? (i.stock <= 0 ? "Sold out" : "All in sale") : `${n} left`}
                      </span>
                    )}
                  </span>
                  {inCart > 0 && (
                    <span aria-hidden className="num absolute right-2 top-2 grid h-6 min-w-6 place-items-center rounded-[2px] bg-accent px-1 font-mono text-[12px] font-semibold text-surface">{inCart}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {shown.length === 0 && <p className="py-16 text-center text-sm text-muted">Nothing called “{q}”. Try another word.</p>}
      </section>

      {/* the ticket */}
      <aside id="ticket" aria-label="Current sale" className="lg:sticky lg:top-[92px] lg:h-fit">
        {done && lines.length === 0 ? (
          <ReceiptTape r={done} onNew={fresh} />
        ) : (
          <div className="sheet flex flex-col">
            <div className="flex items-baseline justify-between px-5 pb-3 pt-4">
              <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em]">Ticket</h2>
              {lines.length > 0 ? (
                <button type="button" onClick={() => setCart(new Map())} className="text-[13px] text-muted underline decoration-line-strong underline-offset-2 hover:text-ink">
                  Clear
                </button>
              ) : (
                <span className="font-mono text-[11px] text-faint">empty</span>
              )}
            </div>

            {lines.length === 0 ? (
              <div className="mx-5 border-y border-dashed border-line-strong py-10 text-center">
                <p className="text-sm text-muted">Tap items, or type to find one.</p>
              </div>
            ) : (
              <ul className="mx-5 max-h-[40svh] overflow-y-auto border-y border-dashed border-line-strong">
                {lines.map(({ item, qty }) => (
                  <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-3 border-b border-line py-2.5 last:border-0">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{item.name}</span>
                      <span className="num block font-mono text-[11px] text-muted">{money(item.price)} each</span>
                    </span>
                    <span className="flex items-center rounded-[3px] shadow-[0_0_0_1px_var(--color-line-strong)]">
                      <button type="button" onClick={() => setQty(item.id, qty - 1)} aria-label={`One less ${item.name}`} className="grid size-8 place-items-center text-muted hover:text-ink">
                        <svg aria-hidden viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2.5 6h7" /></svg>
                      </button>
                      <span className="num w-6 text-center font-mono text-[13px] font-medium" aria-label={`${qty} in sale`}>{qty}</span>
                      <button type="button" onClick={() => add(item)} disabled={left(item) <= 0} aria-label={`One more ${item.name}`} className="grid size-8 place-items-center text-muted hover:text-ink disabled:opacity-30">
                        <svg aria-hidden viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2.5 6h7M6 2.5v7" /></svg>
                      </button>
                    </span>
                    <span className="num text-right text-sm font-medium">{money(item.price * qty)}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="px-5 pb-5 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="num text-[13px] text-muted">{count} {count === 1 ? "item" : "items"} · tax included</span>
                <span className="num font-display text-[34px] font-semibold leading-none tracking-[-0.03em]">{money(total)}</span>
              </div>
              <div role="radiogroup" aria-label="Payment" className="mt-4 grid grid-cols-2 gap-1 rounded-[3px] bg-sunken/80 p-1">
                {(["card", "cash"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={payment === p}
                    onClick={() => setPayment(p)}
                    className={`flex items-center justify-center gap-2 rounded-[2px] py-2 text-sm font-medium capitalize transition-colors duration-150 ${payment === p ? "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line-strong)]" : "text-muted hover:text-ink"}`}
                  >
                    <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                      {p === "card" ? <><rect x="1.75" y="3.5" width="12.5" height="9" rx="1.5" /><path d="M1.75 6.5h12.5" /></> : <><rect x="1.75" y="4" width="12.5" height="8" rx="1" /><circle cx="8" cy="8" r="1.8" /></>}
                    </svg>
                    {p}
                  </button>
                ))}
              </div>
              {error && <p role="alert" className="mt-3 text-[13px] font-medium text-bad-ink">{error}</p>}
              <button
                type="button"
                onClick={charge}
                disabled={!lines.length || pending}
                className="mt-3 flex h-16 w-full items-center justify-between rounded-[3px] bg-accent px-5 text-surface transition-colors duration-150 hover:bg-accent-ink disabled:cursor-not-allowed disabled:bg-sunken disabled:text-faint"
              >
                <span className="text-[15px] font-medium">{pending ? "Charging…" : `Charge ${payment}`}</span>
                <span className="num font-display text-[22px] font-semibold tracking-[-0.02em]">{money(total)}</span>
              </button>
              <p className="mt-2.5 text-center text-xs text-faint">Demo register: no real payment is taken.</p>
            </div>
          </div>
        )}
      </aside>

      {/* phone: the total follows you down the list */}
      {lines.length > 0 && (
        <a href="#ticket" className="fixed inset-x-3 bottom-3 z-20 flex h-14 items-center justify-between rounded-[3px] bg-ink px-5 text-surface shadow-[0_12px_30px_-10px_rgba(29,26,22,0.6)] lg:hidden">
          <span className="num text-sm">{count} {count === 1 ? "item" : "items"} · review</span>
          <span className="num font-display text-[20px] font-semibold">{money(total)}</span>
        </a>
      )}
    </div>
  );
}

function ReceiptTape({ r, onNew }: { r: Receipt; onNew: () => void }) {
  const newBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => newBtn.current?.focus(), []);
  return (
    <div role="status" aria-label={`Sale ${r.id} done, ${money(r.total)} paid by ${r.payment}`}>
      <div
        className="animate-print bg-surface px-6 pb-9 pt-6 font-mono text-[12.5px] text-ink-2 shadow-[0_0_0_1px_var(--color-line),0_18px_40px_-22px_rgba(29,26,22,0.35)]"
        style={{
          WebkitMaskImage: "linear-gradient(#000, #000), conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0)",
          WebkitMaskSize: "100% calc(100% - 7px), 14px 7px",
          WebkitMaskPosition: "top, bottom",
          WebkitMaskRepeat: "no-repeat, repeat-x",
          maskImage: "linear-gradient(#000, #000), conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0)",
          maskSize: "100% calc(100% - 7px), 14px 7px",
          maskPosition: "top, bottom",
          maskRepeat: "no-repeat, repeat-x",
        }}
      >
        <p className="text-center font-sans text-[13px] font-semibold text-ink">{SHOP.name}</p>
        <p className="text-center text-[11px] text-muted">{SHOP.tagline}</p>
        <p className="mt-1 text-center text-[11px] text-muted">{r.when}</p>
        <p className="mt-5 text-center text-[11px] uppercase tracking-[0.2em] text-muted">Order</p>
        <p className="num text-center text-[40px] font-semibold leading-none tracking-[-0.04em] text-ink">#{r.id}</p>
        <div className="my-5 border-t border-dashed border-line-strong" />
        <ul className="space-y-1.5">
          {r.lines.map((l) => (
            <li key={l.name} className="flex gap-2">
              <span className="w-6 shrink-0 text-muted">{l.qty}×</span>
              <span className="min-w-0 flex-1 truncate">{l.name}</span>
              <span className="num">{money(l.qty * l.price)}</span>
            </li>
          ))}
        </ul>
        <div className="my-4 border-t border-dashed border-line-strong" />
        <p className="flex justify-between text-[15px] font-semibold text-ink">
          <span>Total</span>
          <span className="num">{money(r.total)}</span>
        </p>
        <p className="mt-1 flex justify-between text-muted">
          <span>Paid by {r.payment}</span>
          <span className="inline-flex items-center gap-1 text-good-ink">
            <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg>
            approved
          </span>
        </p>
        <p className="mt-6 text-center text-[11px] text-muted">Thank you. See you tomorrow.</p>
      </div>
      <button ref={newBtn} type="button" onClick={onNew} className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-[3px] bg-accent text-[15px] font-medium text-surface transition-colors duration-150 hover:bg-accent-ink">
        <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
        New sale
      </button>
      <p className="mt-3 flex justify-center gap-5 text-[13px]">
        <Link href={`/sales/${r.id}`} className="link">View order</Link>
        <Link href="/?range=today" className="link">See it on Overview</Link>
      </p>
    </div>
  );
}
