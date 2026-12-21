import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Back, CategoryTag } from "@/components/ui";
import { orderById } from "@/lib/data";
import { SHOP } from "@/lib/demo";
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
      <header className="mb-8">
        <h1 className="num font-display text-[40px] font-semibold leading-none tracking-[-0.03em]">
          Order <span className="font-mono text-[36px] tracking-[-0.05em]">#{o.id}</span>
        </h1>
        <p className="mt-3 text-[15px] text-muted">
          {dayRelative(o.day, localNow().day)}, {clock(o.minute)} · paid by {o.payment} · {o.source === "register" ? "rung up on the Register" : "counter sale"}
        </p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Items" className="min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-ink/70">
                  <th scope="col" className="th">Item</th>
                  <th scope="col" className="th">Category</th>
                  <th scope="col" className="th text-right">Qty</th>
                  <th scope="col" className="th text-right">Price</th>
                  <th scope="col" className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody className="num">
                {lines.map((l) => (
                  <tr key={l.product_id} className="border-b border-line">
                    <td className="td font-medium">{l.name}</td>
                    <td className="td text-[13px]"><CategoryTag category={l.category} /></td>
                    <td className="td text-right font-mono text-[13px]">{l.qty}</td>
                    <td className="td text-right text-muted">{money(l.price_cents)}</td>
                    <td className="td text-right font-medium">{money(l.qty * l.price_cents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="td pt-4 text-right text-sm text-muted">Total paid</td>
                  <td className="td num pt-4 text-right font-display text-[22px] font-semibold tracking-[-0.02em]">{money(o.total_cents)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <aside className="sheet h-fit p-6 font-mono text-[12.5px]">
          <p className="font-sans text-[13px] font-semibold">{SHOP.name}</p>
          <p className="text-[11px] text-muted">What this order made</p>
          <dl className="num mt-4 space-y-2">
            <div className="flex justify-between"><dt className="text-muted">Items</dt><dd>{o.items}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Paid</dt><dd>{money(o.total_cents)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Cost of goods</dt><dd>−{money(o.cost_cents)}</dd></div>
            <div className="flex justify-between border-t border-dashed border-line-strong pt-2 text-[14px] font-semibold"><dt>Gross profit</dt><dd>{money(profit)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Margin</dt><dd>{pct1(o.total_cents ? (profit / o.total_cents) * 100 : 0)}</dd></div>
          </dl>
          <p className="mt-5 font-sans text-xs text-faint">Prices include tax.</p>
        </aside>
      </div>
    </>
  );
}
