import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { PageHeader, RangeTabs } from "@/components/ui";
import { ordersPage } from "@/lib/data";
import { clock, dayRelative, localNow, money, moneyWhole, parseRange, windows } from "@/lib/metrics";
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
            {list.total.toLocaleString("en-US")} {list.total === 1 ? "order" : "orders"} · {moneyWhole(list.revenue)} · average {money(list.total ? list.revenue / list.total : 0)}
          </>
        }
      >
        <RangeTabs active={range} base="/sales" extra={{ payment }} />
        <a href={`/sales/export?range=${range}`} className="btn" download>
          <svg aria-hidden viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14.5V16h12v-1.5" /></svg>
          Export CSV
        </a>
      </PageHeader>

      <nav aria-label="Payment" className="mb-3 flex items-center gap-5 text-[13px]">
        {[undefined, "card", "cash"].map((p) => (
          <Link
            key={p ?? "all"}
            href={qs({ payment: p, page: undefined })}
            aria-current={payment === p ? "true" : undefined}
            className={`relative py-1.5 font-medium transition-colors duration-150 ${payment === p ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {p ? `Paid by ${p}` : "All payments"}
            {payment === p && <span aria-hidden className="absolute inset-x-0 -bottom-px h-[2px] bg-ink" />}
          </Link>
        ))}
      </nav>

      {list.rows.length === 0 ? (
        <p className="border-t border-ink/70 py-20 text-center text-sm text-muted">No orders in this period.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-ink/70">
                <th scope="col" className="th pt-2">Time</th>
                <th scope="col" className="th pt-2">Order</th>
                <th scope="col" className="th w-full pt-2">Items</th>
                <th scope="col" className="th pt-2">Paid by</th>
                <th scope="col" className="th pt-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((o, i) => (
                <Fragment key={o.id}>
                  {range !== "today" && (i === 0 || list.rows[i - 1].day !== o.day) && (
                    <tr>
                      <th scope="rowgroup" colSpan={5} className="border-b border-line pb-2 pt-6 text-left font-display text-[15px] font-semibold tracking-[-0.01em]">
                        {dayRelative(o.day, now.day)}
                      </th>
                    </tr>
                  )}
                  <tr className="group relative border-b border-line transition-colors duration-150 hover:bg-ink/[0.03]">
                    <td className="td num font-mono text-[12.5px] text-muted">{clock(o.minute)}</td>
                    <td className="td">
                      <Link href={`/sales/${o.id}`} className="num font-mono text-[13px] font-medium text-accent after:absolute after:inset-0 group-hover:underline">#{o.id}</Link>
                      {o.source === "register" && <span className="ml-2 rounded-[2px] bg-now-soft px-1.5 py-0.5 text-[11px] font-medium text-now-ink">Rung up here</span>}
                    </td>
                    <td className="td max-w-0 truncate text-ink-2">{o.summary}</td>
                    <td className="td text-[13px] capitalize text-muted">{o.payment}</td>
                    <td className="td num text-right font-medium">{money(o.total_cents)}</td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
          <span className="num text-muted">Page {page} of {list.pages}</span>
          <span className="flex gap-2">
            {page > 1 ? <Link href={qs({ page: page - 1 })} className="btn">Newer</Link> : <span className="btn pointer-events-none opacity-40" aria-hidden>Newer</span>}
            {page < list.pages ? <Link href={qs({ page: page + 1 })} className="btn">Older</Link> : <span className="btn pointer-events-none opacity-40" aria-hidden>Older</span>}
          </span>
        </nav>
      )}
    </>
  );
}
