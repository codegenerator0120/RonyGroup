import Link from "next/link";
import { ChartCard, CategorySplit, DataTable, Heatmap, RevenueColumns, TopProducts } from "@/components/charts";
import { CategoryTag, PageHeader, RangeTabs, StatTile, StatusBadge } from "@/components/ui";
import { overview } from "@/lib/data";
import { categoryLabel, SHOP } from "@/lib/demo";
import { clock, dayShort, delta, deltaPoints, hourLabel, localNow, money, moneyWhole, parseRange, pct1, RANGES } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

export default async function OverviewPage({ searchParams }: PageProps<"/">) {
  const d = await pageDb();
  const range = parseRange((await searchParams).range);
  const now = localNow();
  const o = await overview(d, range, now);
  const rangeLabel = RANGES.find((r) => r.id === range)!.label;

  const avg = (t: { revenue: number; orders: number }) => (t.orders ? t.revenue / t.orders : 0);
  const margin = (t: { revenue: number; cost: number }) => (t.revenue ? ((t.revenue - t.cost) / t.revenue) * 100 : 0);
  const hourly = range === "today";
  const nowHour = Math.floor(now.minute / 60);

  return (
    <>
      <PageHeader title="Overview" sub={<>{SHOP.name} · {dayShort(now.day)}, {clock(now.minute)}</>}>
        <RangeTabs active={range} base="/" />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Revenue" value={moneyWhole(o.cur.revenue)} delta={delta(o.cur.revenue, o.prev.revenue)} compare={o.compareLabel} />
        <StatTile label="Orders" value={o.cur.orders.toLocaleString("en-US")} delta={delta(o.cur.orders, o.prev.orders)} compare={o.compareLabel} />
        <StatTile label="Average order" value={money(avg(o.cur))} delta={delta(avg(o.cur), avg(o.prev))} compare={o.compareLabel} />
        <StatTile label="Gross margin" value={pct1(margin(o.cur))} delta={deltaPoints(margin(o.cur), margin(o.prev))} compare={o.compareLabel} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title={hourly ? "Revenue per hour" : "Revenue per day"}
          sub={hourly ? "Today so far" : `Last ${rangeLabel.toLowerCase()}`}
          table={
            <DataTable
              head={[hourly ? "Hour" : "Day", "Orders", "Revenue"]}
              align={["l", "r", "r"]}
              rows={[...o.series].reverse().map((p) => [hourly ? `${clock(Number(p.key) * 60)}–${clock((Number(p.key) + 1) * 60)}` : dayShort(p.key), p.orders, money(p.revenue)])}
            />
          }
        >
          <RevenueColumns points={o.series} mode={hourly ? "hour" : "day"} nowHour={hourly ? nowHour : undefined} label={`Revenue per ${hourly ? "hour today" : "day"}`} />
        </ChartCard>

        <section aria-labelledby="reorder" className="card flex flex-col p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="reorder" className="text-[15px] font-semibold">Reorder soon</h2>
            <Link href="/products?show=attention" className="text-[13px] font-medium text-accent hover:underline">All stock</Link>
          </div>
          <p className="mt-0.5 text-[13px] text-muted">Items at or below their reorder point</p>
          {o.reorder.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-10 text-sm text-muted">Everything is stocked.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {o.reorder.map((p) => (
                <li key={p.id}>
                  <Link href={`/products/${p.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 hover:bg-page">
                    <span className="w-16 shrink-0"><StatusBadge status={p.status} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="block text-xs text-muted">
                        {p.stock} left · sells {p.perDay < 1 ? p.perDay.toFixed(1) : Math.round(p.perDay)} a day
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-xs text-muted">
                      Order <span className="block text-sm font-semibold text-ink tabular-nums">{p.suggest}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Top products"
          sub="By revenue"
          table={
            <DataTable
              head={["Product", "Category", "Sold", "Revenue"]}
              align={["l", "l", "r", "r"]}
              rows={o.top.map((p) => [p.name, categoryLabel(p.category), p.units.toLocaleString("en-US"), money(p.revenue)])}
            />
          }
        >
          <TopProducts rows={o.top} />
        </ChartCard>
        <ChartCard
          title="Sales by category"
          sub="Share of revenue"
          table={
            <DataTable
              head={["Category", "Items sold", "Revenue", "Share"]}
              align={["l", "r", "r", "r"]}
              rows={o.categories.map((c) => [<CategoryTag key={c.id} category={c.id} />, c.units.toLocaleString("en-US"), money(c.revenue), `${o.cur.revenue ? ((c.revenue / o.cur.revenue) * 100).toFixed(1) : "0.0"}%`])}
            />
          }
        >
          <CategorySplit data={o.categories} />
        </ChartCard>
      </div>

      <ChartCard
        className="mt-4"
        title="Busiest hours"
        sub={`Average orders per hour over the last ${o.heatDays} full days${range === "today" ? " (one day is too short to show a pattern)" : ""}`}
        table={
          <DataTable
            head={["Weekday", ...[...new Set(o.heat.map((c) => c.hour))].map(hourLabel)]}
            align={["l", ...Array(10).fill("r")]}
            rows={[1, 2, 3, 4, 5, 6, 0].map((wd) => [
              ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][wd],
              ...o.heat.filter((c) => c.weekday === wd).map((c) => (wd % 6 === 0 && c.hour < 8 ? "closed" : c.avg.toFixed(1))),
            ])}
          />
        }
      >
        <Heatmap cells={o.heat} />
      </ChartCard>
    </>
  );
}
