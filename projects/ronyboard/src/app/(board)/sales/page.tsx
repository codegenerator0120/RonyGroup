import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, RangeTabs } from "@/components/ui";
import { ordersPage } from "@/lib/data";
import { clock, dayRelative, localNow, money, parseRange, windows } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  const d = await pageDb();
  const sp = await searchParams;
  const range = parseRange(sp.range, "today");
  const payment = sp.payment === "card" || sp.payment === "cash" ? sp.payment : undefined;
  const page = Math.max(1, Math.floor(Number(sp.page) || 1));
  const now = localNow();
  const w = windows(range, now).current;
  const list = await ordersPage(d, w, { payment, page });
  const qs = (o: Record<string, string | number | undefined>) =>
    `/sales?${new URLSearchParams(Object.entries({ range, payment, ...o }).filter(([, v]) => v !== undefined && v !== "") as [string, string][])}`;

  return (
    <>
      <PageHeader
        title="Sales"
        sub={
          <>
            {list.total.toLocaleString("en-US")} {list.total === 1 ? "order" : "orders"} · {money(list.revenue)}
          </>
        }
      >
        <RangeTabs active={range} base="/sales" extra={{ payment }} />
        <a href={`/sales/export?range=${range}`} className="btn" download>
          <svg aria-hidden viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14.5V16h12v-1.5" /></svg>
          Export CSV
        </a>
      </PageHeader>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <span className="text-[13px] text-muted">Payment</span>
          {[undefined, "card", "cash"].map((p) => (
            <Link
              key={p ?? "all"}
              href={qs({ payment: p, page: undefined })}
              aria-current={payment === p ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${payment === p ? "border-ink bg-ink text-white" : "border-line-strong text-muted hover:text-ink"}`}
            >
              {p ? p[0].toUpperCase() + p.slice(1) : "All"}
            </Link>
          ))}
        </div>
        {list.rows.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-muted">No orders in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-line bg-page">
                  <th scope="col" className="th">Time</th>
                  <th scope="col" className="th">Order</th>
                  <th scope="col" className="th w-full">Items</th>
                  <th scope="col" className="th">Payment</th>
                  <th scope="col" className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {list.rows.map((o) => (
                  <tr key={o.id} className="group relative border-b border-line last:border-0 hover:bg-page">
                    <td className="td text-muted">
                      {dayRelative(o.day, now.day)}, {clock(o.minute)}
                    </td>
                    <td className="td">
                      <Link href={`/sales/${o.id}`} className="font-medium text-accent after:absolute after:inset-0 hover:underline">#{o.id}</Link>
                      {o.source === "register" && <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent-ink">Register</span>}
                    </td>
                    <td className="td max-w-0 truncate text-ink">{o.summary}</td>
                    <td className="td capitalize text-muted">{o.payment}</td>
                    <td className="td text-right font-medium">{money(o.total_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <span className="text-muted">Page {page} of {list.pages}</span>
            <span className="flex gap-2">
              {page > 1 ? <Link href={qs({ page: page - 1 })} className="btn py-1.5">Newer</Link> : <span className="btn pointer-events-none py-1.5 opacity-40" aria-hidden>Newer</span>}
              {page < list.pages ? <Link href={qs({ page: page + 1 })} className="btn py-1.5">Older</Link> : <span className="btn pointer-events-none py-1.5 opacity-40" aria-hidden>Older</span>}
            </span>
          </nav>
        )}
      </div>
    </>
  );
}
