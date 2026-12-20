"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { chargeAction } from "@/app/actions";
import { CATEGORIES, type Category } from "@/lib/demo";
import { money } from "@/lib/metrics";
import { CAT_COLOR } from "./ui";

export type RegisterItem = { id: number; name: string; category: Category; price: number; track: boolean; stock: number };

export function Register({ items }: { items: RegisterItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Category | "all">("all");
  const [cart, setCart] = useState<Map<number, number>>(new Map());
  const [payment, setPayment] = useState<"card" | "cash">("card");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: number; total: number; payment: string } | null>(null);
  const [pending, start] = useTransition();

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const lines = [...cart].map(([id, qty]) => ({ item: byId.get(id)!, qty })).filter((l) => l.item);
  const total = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const shown = tab === "all" ? items : items.filter((i) => i.category === tab);
  const left = (i: RegisterItem) => (i.track ? i.stock - (cart.get(i.id) ?? 0) : Infinity);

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
      const res = await chargeAction(lines.map((l) => ({ productId: l.item.id, qty: l.qty })), payment);
      if (res.ok) {
        setDone({ id: res.id, total: res.total, payment });
        setCart(new Map());
      } else setError(res.error);
      router.refresh();
    });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-label="Products" className="min-w-0">
        <div role="tablist" aria-label="Category" className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {[{ id: "all" as const, label: "All" }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              role="tab"
              type="button"
              aria-selected={tab === c.id}
              onClick={() => setTab(c.id)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${tab === c.id ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-muted hover:text-ink"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {shown.map((i) => {
            const n = left(i);
            const out = n <= 0;
            const inCart = cart.get(i.id) ?? 0;
            return (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => add(i)}
                  disabled={out}
                  aria-label={`Add ${i.name}, ${money(i.price)}${i.track ? `, ${Math.max(0, n)} left` : ""}`}
                  className={`relative flex h-full min-h-[92px] w-full flex-col justify-between rounded-xl border bg-surface p-3 text-left transition-colors ${inCart ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong"} disabled:cursor-not-allowed disabled:bg-sunken`}
                >
                  <span className="flex items-start gap-2">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: CAT_COLOR[i.category] }} />
                    <span className={`text-sm font-medium leading-snug ${out ? "text-muted" : ""}`}>{i.name}</span>
                  </span>
                  <span className="mt-2 flex items-end justify-between gap-2 pl-4">
                    <span className="text-sm tabular-nums">{money(i.price)}</span>
                    {i.track && <span className={`text-xs ${out ? "font-medium text-bad-ink" : n <= 3 ? "text-warn-ink" : "text-muted"}`}>{out ? (i.stock <= 0 ? "Sold out" : "All in cart") : `${n} left`}</span>}
                  </span>
                  {inCart > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-white tabular-nums" aria-hidden>{inCart}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <aside aria-label="Current sale" className="lg:sticky lg:top-6 lg:h-fit">
        <div className="card flex flex-col">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-[15px] font-semibold">Current sale</h2>
            {lines.length > 0 && (
              <button type="button" onClick={() => setCart(new Map())} className="text-[13px] text-muted hover:text-ink">Clear</button>
            )}
          </div>

          {done && lines.length === 0 ? (
            <div role="status" className="px-4 py-8 text-center">
              <span className="mx-auto grid size-10 place-items-center rounded-full bg-good text-white" aria-hidden>
                <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 10.5l3.2 3.2L15 7" /></svg>
              </span>
              <p className="mt-3 font-semibold">Sale #{done.id} done</p>
              <p className="text-sm text-muted">{money(done.total)}, paid by {done.payment}</p>
              <p className="mt-4 flex justify-center gap-3 text-[13px] font-medium">
                <Link href="/?range=today" className="text-accent hover:underline">See it on Overview</Link>
                <Link href={`/sales/${done.id}`} className="text-accent hover:underline">View order</Link>
              </p>
            </div>
          ) : lines.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">Tap products to add them.</p>
          ) : (
            <ul className="max-h-[42svh] divide-y divide-line overflow-y-auto">
              {lines.map(({ item, qty }) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.name}</span>
                    <span className="block text-xs text-muted tabular-nums">{money(item.price)} each</span>
                  </span>
                  <span className="flex items-center rounded-lg border border-line-strong">
                    <button type="button" onClick={() => setQty(item.id, qty - 1)} aria-label={`One less ${item.name}`} className="grid size-7 place-items-center text-muted hover:text-ink">−</button>
                    <span className="w-6 text-center text-sm tabular-nums" aria-label={`${qty} in sale`}>{qty}</span>
                    <button type="button" onClick={() => add(item)} disabled={left(item) <= 0} aria-label={`One more ${item.name}`} className="grid size-7 place-items-center text-muted hover:text-ink disabled:opacity-30">+</button>
                  </span>
                  <span className="w-16 text-right text-sm font-medium tabular-nums">{money(item.price * qty)}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-line px-4 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">{count} {count === 1 ? "item" : "items"}</span>
              <span className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">{money(total)}</span>
            </div>
            <div role="radiogroup" aria-label="Payment" className="mt-3 grid grid-cols-2 gap-1 rounded-lg border border-line-strong bg-page p-1">
              {(["card", "cash"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={payment === p}
                  onClick={() => setPayment(p)}
                  className={`rounded-md py-1.5 text-sm font-medium capitalize transition-colors ${payment === p ? "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line-strong)]" : "text-muted hover:text-ink"}`}
                >
                  {p}
                </button>
              ))}
            </div>
            {error && <p role="alert" className="mt-3 text-[13px] font-medium text-bad-ink">{error}</p>}
            <button type="button" onClick={charge} disabled={!lines.length || pending} className="btn-primary mt-3 w-full py-3 text-[15px]">
              {pending ? "Charging…" : lines.length ? `Charge ${money(total)}` : "Charge"}
            </button>
            <p className="mt-2 text-center text-xs text-faint">Demo register: no real payment is taken.</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
