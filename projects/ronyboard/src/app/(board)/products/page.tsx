import type { Metadata } from "next";
import Link from "next/link";
import { CategoryTag, PageHeader, StatusBadge } from "@/components/ui";
import { productTable, type ProductStats } from "@/lib/data";
import { CATEGORIES } from "@/lib/demo";
import { money, pct1 } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Products" };

const FILTERS = [{ id: "all", label: "All" }, { id: "attention", label: "Needs attention" }, ...CATEGORIES.map((c) => ({ id: c.id, label: c.label }))];

/** Days of cover as a number and a small gauge (full = four weeks). */
function Cover({ p }: { p: ProductStats }) {
  if (!p.track_stock) return <span className="text-faint" aria-label="not tracked">—</span>;
  if (p.cover === null) return <span className="text-[13px] text-muted">No recent sales</span>;
  const tone = p.status === "out" ? "var(--color-bad)" : p.status === "low" ? "var(--color-warn)" : "var(--color-series)";
  return (
    <span className="inline-flex items-center justify-end gap-2.5">
      <span className="num">{p.cover === 0 ? "0" : p.cover < 10 ? p.cover.toFixed(1) : Math.round(p.cover)}</span>
      <span aria-hidden className="relative h-[5px] w-14 rounded-[1px] bg-sunken">
        <span className="absolute inset-y-0 left-0 rounded-[1px]" style={{ width: `${Math.min(100, (p.cover / 28) * 100)}%`, background: tone }} />
      </span>
    </span>
  );
}

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const d = await pageDb();
  const show = String((await searchParams).show ?? "all");
  const all = await productTable(d);
  const attention = all.filter((p) => p.status === "low" || p.status === "out");
  const rows = show === "attention" ? attention : CATEGORIES.some((c) => c.id === show) ? all.filter((p) => p.category === show) : all;

  return (
    <>
      <PageHeader title="Products" sub={<>{all.filter((p) => p.active).length} on sale · {attention.length} need attention · sales over the last 28 days</>}>
        <Link href="/products/new" className="btn-primary">
          <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
          Add product
        </Link>
      </PageHeader>

      <nav aria-label="Filter products" className="mb-3 flex gap-5 overflow-x-auto text-[13px]">
        {FILTERS.map((f) => (
          <Link
            key={f.id}
            href={f.id === "all" ? "/products" : `/products?show=${f.id}`}
            aria-current={show === f.id ? "true" : undefined}
            className={`relative shrink-0 py-1.5 font-medium transition-colors duration-150 ${show === f.id ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {f.label}
            {f.id === "attention" && attention.length > 0 && <span className="num ml-1.5 rounded-[2px] bg-now-soft px-1 text-[11px] text-now-ink">{attention.length}</span>}
            {show === f.id && <span aria-hidden className="absolute inset-x-0 -bottom-px h-[2px] bg-ink" />}
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-ink/70">
              <th scope="col" className="th w-full pt-2">Product</th>
              <th scope="col" className="th pt-2 text-right">Price</th>
              <th scope="col" className="th pt-2 text-right">Cost</th>
              <th scope="col" className="th pt-2 text-right">Margin</th>
              <th scope="col" className="th pt-2 text-right">Sold</th>
              <th scope="col" className="th pt-2 text-right">Stock</th>
              <th scope="col" className="th pt-2 text-right">Days of cover</th>
              <th scope="col" className="th pt-2">Status</th>
            </tr>
          </thead>
          <tbody className="num">
            {rows.map((p) => (
              <tr key={p.id} className={`relative border-b border-line transition-colors duration-150 hover:bg-ink/[0.03] ${p.active ? "" : "text-muted"}`}>
                <td className="td">
                  <Link href={`/products/${p.id}`} className="font-medium after:absolute after:inset-0 hover:underline hover:decoration-ink/30 hover:underline-offset-2">{p.name}</Link>
                  <span className="mt-0.5 block text-xs">
                    <CategoryTag category={p.category} />
                    {!p.active && <span className="ml-2 text-faint">· Not on sale</span>}
                  </span>
                </td>
                <td className="td text-right">{money(p.price_cents)}</td>
                <td className="td text-right text-muted">{money(p.cost_cents)}</td>
                <td className="td text-right">{pct1(p.margin)}</td>
                <td className="td text-right">{p.units28.toLocaleString("en-US")}</td>
                <td className="td text-right font-medium">{p.track_stock ? p.stock : <span className="text-faint" aria-label="not tracked">—</span>}</td>
                <td className="td text-right"><Cover p={p} /></td>
                <td className="td"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="py-16 text-center text-sm text-muted">Nothing here. Everything is stocked.</p>}
      <p className="mt-4 text-xs text-muted">Days of cover: how long the stock lasts at the last 28 days' selling rate (the gauge fills at four weeks). Low means at or below the reorder point.</p>
    </>
  );
}
