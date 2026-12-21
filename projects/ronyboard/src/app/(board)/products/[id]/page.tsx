import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CountForm, ProductForm, ReceiveForm } from "@/components/forms";
import { Back, CategoryTag, StatusBadge, StatusIcon } from "@/components/ui";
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
          { k: "On the shelf", v: String(p.stock) },
          { k: "Days of cover", v: p.cover === null ? "—" : p.cover === 0 ? "0" : p.cover < 10 ? p.cover.toFixed(1) : String(Math.round(p.cover)) },
        ]
      : [{ k: "Revenue, 28 days", v: money(p.revenue28) }]),
  ];

  return (
    <>
      <Back href="/products">Products</Back>
      <header className="mb-6">
        <h1 className="font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em]">{p.name}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <CategoryTag category={p.category} />
          <StatusBadge status={p.status} />
          {!p.active && <span className="text-muted">Not on sale</span>}
        </p>
      </header>

      <dl className="mb-8 grid grid-cols-2 border-y border-line sm:grid-cols-3 lg:grid-cols-5">
        {facts.map((f, i) => (
          <div key={f.k} className={`py-4 ${i > 0 ? "lg:border-l lg:border-line lg:pl-5" : ""}`}>
            <dt className="text-[13px] text-muted">{f.k}</dt>
            <dd className="num mt-1 font-display text-[26px] font-semibold leading-none tracking-[-0.02em]">{f.v}</dd>
          </div>
        ))}
      </dl>

      {p.track_stock && (p.status === "low" || p.status === "out") && (
        <p className="mb-8 flex items-start gap-3 border-l-[3px] border-now bg-now-soft/60 px-4 py-3 text-sm">
          <StatusIcon status={p.status} className="mt-0.5 size-4" />
          <span>
            <span className="font-medium">{p.status === "out" ? "Out of stock." : "Running low."}</span> At the recent rate, order about <span className="num font-semibold">{p.suggest}</span> to cover two weeks.
          </span>
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10 lg:grid-cols-2">
        <div className="min-w-0 space-y-10">
          {p.track_stock && <ReceiveForm id={p.id} suggest={p.suggest} />}
          {p.track_stock && <CountForm id={p.id} stock={p.stock} />}
          <ProductForm
            initial={{ id: p.id, name: p.name, category: p.category, price: dollars(p.price_cents), cost: dollars(p.cost_cents), track_stock: p.track_stock, reorder_at: p.reorder_at, active: p.active }}
          />
        </div>
        {p.track_stock && (
          <section aria-labelledby="history" className="h-fit min-w-0 lg:border-l lg:border-line lg:pl-12">
            <h2 id="history" className="h-section">Stock history</h2>
            <p className="mt-0.5 text-[13px] text-muted">Every sale, delivery and count, newest first</p>
            {moves.length === 0 ? (
              <p className="mt-6 text-sm text-muted">No stock moves yet.</p>
            ) : (
              <div className="mt-4 max-h-[860px] overflow-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-page">
                    <tr className="border-b border-ink/70">
                      <th scope="col" className="th pt-2">When</th>
                      <th scope="col" className="th w-full pt-2">What</th>
                      <th scope="col" className="th pt-2 text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody className="num">
                    {moves.map((m) => (
                      <tr key={m.id} className="border-b border-line">
                        <td className="td font-mono text-[12px] text-muted">{dayRelative(m.day, today)}, {clock(m.minute)}</td>
                        <td className="td">
                          {m.order_id ? <Link href={`/sales/${m.order_id}`} className="link font-normal">Sale <span className="font-mono text-[12.5px]">#{m.order_id}</span></Link> : <span className="font-medium">{KIND[m.kind]}</span>}
                          {m.note && m.kind !== "sale" && m.note !== KIND[m.kind] && <span className="text-muted"> · {m.note}</span>}
                        </td>
                        <td className={`td text-right font-mono text-[13px] font-medium ${m.qty > 0 ? "text-good-ink" : ""}`}>{m.qty > 0 ? `+${m.qty}` : `−${-m.qty}`}</td>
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
