import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CountForm, ProductForm, ReceiveForm } from "@/components/forms";
import { Back, CategoryTag, StatusBadge } from "@/components/ui";
import { productById } from "@/lib/data";
import { clock, dayRelative, localNow, money, pct1 } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Product" };

const KIND = { opening: "Opening stock", sale: "Sale", delivery: "Delivery", adjust: "Stock count" } as Record<string, string>;

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const d = await pageDb();
  const id = Number((await params).id);
  const found = Number.isInteger(id) && id > 0 ? await productById(d, id) : null;
  if (!found) notFound();
  const { product: p, moves } = found;
  const today = localNow().day;
  const dollars = (c: number) => (c / 100).toFixed(2);

  const facts = [
    { k: "Price", v: money(p.price_cents) },
    { k: "Margin", v: pct1(p.margin) },
    { k: "Sold, 28 days", v: p.units28.toLocaleString("en-US") },
    ...(p.track_stock
      ? [
          { k: "In stock", v: String(p.stock) },
          { k: "Days of cover", v: p.cover === null ? "—" : p.cover === 0 ? "0" : p.cover < 10 ? p.cover.toFixed(1) : String(Math.round(p.cover)) },
        ]
      : [{ k: "Revenue, 28 days", v: money(p.revenue28) }]),
  ];

  return (
    <>
      <Back href="/products">Products</Back>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{p.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <CategoryTag category={p.category} />
            <StatusBadge status={p.status} />
            {!p.active && <span className="text-muted">Not on sale</span>}
          </p>
        </div>
      </header>

      <dl className="card mb-4 grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
        {facts.map((f) => (
          <div key={f.k} className="px-5 py-4">
            <dt className="text-[13px] text-muted">{f.k}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-[-0.01em]">{f.v}</dd>
          </div>
        ))}
      </dl>

      {p.track_stock && (p.status === "low" || p.status === "out") && (
        <p className="mb-4 rounded-lg border border-line bg-surface px-4 py-3 text-sm">
          <StatusBadge status={p.status} /> <span className="ml-1">At the recent rate, order about <span className="font-semibold tabular-nums">{p.suggest}</span> to cover two weeks.</span>
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {p.track_stock && <ReceiveForm id={p.id} suggest={p.suggest} />}
          {p.track_stock && <CountForm id={p.id} stock={p.stock} />}
          <ProductForm
            initial={{ id: p.id, name: p.name, category: p.category, price: dollars(p.price_cents), cost: dollars(p.cost_cents), track_stock: p.track_stock, reorder_at: p.reorder_at, active: p.active }}
          />
        </div>
        {p.track_stock && (
          <section className="card flex h-fit max-h-[860px] flex-col overflow-hidden">
            <h2 className="border-b border-line px-5 py-4 text-[15px] font-semibold">Stock history</h2>
            {moves.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No stock moves yet.</p>
            ) : (
              <div className="overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0">
                  <tr className="border-b border-line bg-page">
                    <th scope="col" className="th">When</th>
                    <th scope="col" className="th w-full">What</th>
                    <th scope="col" className="th text-right">Change</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {moves.map((m) => (
                    <tr key={m.id} className="border-b border-line last:border-0">
                      <td className="td text-muted">{dayRelative(m.day, today)}, {clock(m.minute)}</td>
                      <td className="td">
                        {m.order_id ? <Link href={`/sales/${m.order_id}`} className="text-accent hover:underline">Sale #{m.order_id}</Link> : KIND[m.kind]}
                        {m.note && m.kind !== "sale" && m.note !== KIND[m.kind] && <span className="text-muted"> · {m.note}</span>}
                      </td>
                      <td className={`td text-right font-medium ${m.qty > 0 ? "text-good-ink" : ""}`}>{m.qty > 0 ? `+${m.qty}` : `−${-m.qty}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
