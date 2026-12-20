import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Back, CategoryTag } from "@/components/ui";
import { orderById } from "@/lib/data";
import { clock, dayRelative, localNow, money, pct1 } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

export async function generateMetadata({ params }: PageProps<"/sales/[id]">): Promise<Metadata> {
  return { title: `Order #${(await params).id}` };
}

export default async function OrderPage({ params }: PageProps<"/sales/[id]">) {
  const d = await pageDb();
  const id = Number((await params).id);
  const found = Number.isInteger(id) && id > 0 ? await orderById(d, id) : null;
  if (!found) notFound();
  const { order: o, lines } = found;
  const profit = o.total_cents - o.cost_cents;

  return (
    <>
      <Back href="/sales">Sales</Back>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h1 className="text-xl font-semibold tracking-[-0.01em]">Order #{o.id}</h1>
            <p className="mt-0.5 text-sm text-muted">
              {dayRelative(o.day, localNow().day)}, {clock(o.minute)} · Paid by {o.payment} · {o.source === "register" ? "Rung up on the Register" : "Counter sale"}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-line bg-page">
                  <th scope="col" className="th">Item</th>
                  <th scope="col" className="th">Category</th>
                  <th scope="col" className="th text-right">Qty</th>
                  <th scope="col" className="th text-right">Price</th>
                  <th scope="col" className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {lines.map((l) => (
                  <tr key={l.product_id} className="border-b border-line last:border-0">
                    <td className="td font-medium">{l.name}</td>
                    <td className="td text-[13px]"><CategoryTag category={l.category} /></td>
                    <td className="td text-right">{l.qty}</td>
                    <td className="td text-right text-muted">{money(l.price_cents)}</td>
                    <td className="td text-right font-medium">{money(l.qty * l.price_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="card h-fit p-5">
          <h2 className="text-[15px] font-semibold">Summary</h2>
          <dl className="mt-3 space-y-2.5 text-sm tabular-nums">
            <div className="flex justify-between"><dt className="text-muted">Items</dt><dd>{o.items}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Total paid</dt><dd className="font-semibold">{money(o.total_cents)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Cost of goods</dt><dd>{money(o.cost_cents)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2.5"><dt className="text-muted">Gross profit</dt><dd className="font-medium">{money(profit)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Margin</dt><dd>{pct1(o.total_cents ? (profit / o.total_cents) * 100 : 0)}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-faint">Prices include tax.</p>
        </aside>
      </div>
    </>
  );
}
