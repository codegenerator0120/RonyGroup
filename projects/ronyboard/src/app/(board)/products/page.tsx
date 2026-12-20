import type { Metadata } from "next";
import Link from "next/link";
import { CategoryTag, PageHeader, StatusBadge } from "@/components/ui";
import { productTable } from "@/lib/data";
import { CATEGORIES } from "@/lib/demo";
import { money, pct1 } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Products" };

const FILTERS = [{ id: "all", label: "All" }, { id: "attention", label: "Needs attention" }, ...CATEGORIES.map((c) => ({ id: c.id, label: c.label }))];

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
          <span aria-hidden className="text-base leading-none">+</span> Add product
        </Link>
      </PageHeader>

      <div className="card overflow-hidden">
        <nav aria-label="Filter products" className="flex gap-2 overflow-x-auto border-b border-line px-4 py-3">
          {FILTERS.map((f) => (
            <Link
              key={f.id}
              href={f.id === "all" ? "/products" : `/products?show=${f.id}`}
              aria-current={show === f.id ? "true" : undefined}
              className={`shrink-0 rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${show === f.id ? "border-ink bg-ink text-white" : "border-line-strong text-muted hover:text-ink"}`}
            >
              {f.label}
              {f.id === "attention" && attention.length > 0 && <span className="ml-1.5 tabular-nums">{attention.length}</span>}
            </Link>
          ))}
        </nav>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-line bg-page">
                <th scope="col" className="th w-full">Product</th>
                <th scope="col" className="th text-right">Price</th>
                <th scope="col" className="th text-right">Cost</th>
                <th scope="col" className="th text-right">Margin</th>
                <th scope="col" className="th text-right">Sold</th>
                <th scope="col" className="th text-right">Stock</th>
                <th scope="col" className="th text-right">Days of cover</th>
                <th scope="col" className="th">Status</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((p) => (
                <tr key={p.id} className={`relative border-b border-line last:border-0 hover:bg-page ${p.active ? "" : "text-muted"}`}>
                  <td className="td">
                    <Link href={`/products/${p.id}`} className="font-medium text-ink after:absolute after:inset-0 hover:underline">{p.name}</Link>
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
                  <td className="td text-right">
                    {!p.track_stock ? <span className="text-faint" aria-label="not tracked">—</span> : p.cover === null ? <span className="text-muted">No recent sales</span> : p.cover === 0 ? "0" : p.cover < 10 ? p.cover.toFixed(1) : Math.round(p.cover)}
                  </td>
                  <td className="td"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="px-4 py-14 text-center text-sm text-muted">Nothing here. Everything is stocked.</p>}
      </div>
      <p className="mt-3 text-xs text-muted">Days of cover: how long the stock lasts at the last 28 days' selling rate. Low means at or below the reorder point.</p>
    </>
  );
}
