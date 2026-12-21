import Link from "next/link";
import { CategorySplit, ChartSection, DailyColumns, DataTable, Heatmap, PaceChart, TopProducts } from "@/components/charts";
import { CategoryTag, Change, Figure, RangeTabs, SectionHead, StatusIcon } from "@/components/ui";
import { overview, pace as paceOf } from "@/lib/data";
import { categoryLabel } from "@/lib/demo";
import { clock, dayShort, delta, deltaPoints, hourLabel, localNow, money, moneyWhole, parseRange, pct1, RANGES, weekday } from "@/lib/metrics";
import { pageDb } from "@/lib/server";

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const cover = (c: number | null) => (c === null ? "no recent sales" : c < 1 ? "under a day left" : `${c < 10 ? c.toFixed(1) : Math.round(c)} days left`);

export default async function OverviewPage({ searchParams }: PageProps<"/">) {
  const d = await pageDb();
  const range = parseRange((await searchParams).range, "today");
  const now = localNow();
  const [o, pace] = await Promise.all([overview(d, range, now), range === "today" ? paceOf(d, now) : null]);
  const rangeLabel = RANGES.find((r) => r.id === range)!.label;
  const wd = WEEKDAY[weekday(now.day)];

  const avg = (t: { revenue: number; orders: number }) => (t.orders ? t.revenue / t.orders : 0);
  const margin = (t: { revenue: number; cost: number }) => (t.revenue ? ((t.revenue - t.cost) / t.revenue) * 100 : 0);
  const orders = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "order" : "orders"}`;

  // The headline: one sentence that answers "how are we doing?"
  const lead = range === "today" ? `${wd} so far` : `Last ${rangeLabel.toLowerCase()}`;
  let verdict: React.ReactNode;
  if (pace) {
    const ch = delta(pace.today.revenue, pace.usualNow.revenue);
    verdict =
      pace.now < pace.open ? (
        <>Opens at {clock(pace.open)}. A usual {wd} brings in <span className="num text-ink">{moneyWhole(pace.usualDay)}</span>.</>
      ) : (
        <>
          <Change delta={{ ...ch, words: ch.dir === "flat" ? "Level with" : ch.pct === null ? "Ahead of" : `${ch.words.replace(/^(up|down) /, "")} ${ch.dir === "up" ? "ahead of" : "behind"}` }} /> a usual {wd} by {clock(Math.min(pace.now, pace.close))}
          <span className="text-faint"> · usual by now {moneyWhole(pace.usualNow.revenue)}</span>
        </>
      );
  } else {
    const ch = delta(o.cur.revenue, o.prev.revenue);
    verdict = (
      <>
        <Change delta={ch} /> on the {o.compareLabel}
        <span className="text-faint"> · then {moneyWhole(o.prev.revenue)}</span>
      </>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <p className="num pt-1 text-[13px] text-muted">
          {dayShort(now.day)} · {clock(now.minute)}
        </p>
        <RangeTabs active={range} base="/" />
      </header>

      <section aria-labelledby="headline" className="mt-5">
        <h1 id="headline" className="max-w-[30ch] text-balance font-display text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] text-ink-2 [font-stretch:92%] sm:text-[50px] lg:text-[58px]">
          {lead}: <span className="num text-ink">{moneyWhole(o.cur.revenue)}</span> from <span className="num text-ink">{orders(o.cur.orders)}</span>.
        </h1>
        <p className="mt-4 text-[16px] text-ink-2 sm:text-[18px]">{verdict}</p>
      </section>

      <dl className="mt-8 grid grid-cols-2 border-y border-line lg:grid-cols-4 [&>div]:border-line [&>div:nth-child(2n)]:border-l [&>div:nth-child(2n)]:pl-5 lg:[&>div:not(:first-child)]:border-l lg:[&>div:not(:first-child)]:pl-6">
        <div><Figure label="Revenue" value={moneyWhole(o.cur.revenue)} delta={delta(o.cur.revenue, o.prev.revenue)} was={moneyWhole(o.prev.revenue)} /></div>
        <div><Figure label="Orders" value={o.cur.orders.toLocaleString("en-US")} delta={delta(o.cur.orders, o.prev.orders)} was={o.prev.orders.toLocaleString("en-US")} /></div>
        <div className="max-lg:border-t"><Figure label="Average order" value={money(avg(o.cur))} delta={delta(avg(o.cur), avg(o.prev))} was={money(avg(o.prev))} /></div>
        <div className="max-lg:border-t"><Figure label="Gross margin" value={pct1(margin(o.cur))} delta={deltaPoints(margin(o.cur), margin(o.prev))} was={pct1(margin(o.prev))} /></div>
      </dl>
      <p className="mt-2 text-xs text-faint">Figures compare with the {o.compareLabel}.</p>

      <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-12">
        {pace ? (
          <ChartSection
            className="lg:col-span-8"
            title="Pace"
            sub={`Money taken so far today, against a usual ${wd}`}
            table={
              <DataTable
                head={["By", "Today", `Usual ${wd}`]}
                align={["l", "r", "r"]}
                rows={pace.points.filter((p) => p.minute % 60 === 0 || p.minute === pace.now).map((p) => [clock(p.minute), p.today === null ? "—" : money(p.today), money(p.usual)])}
              />
            }
          >
            <PaceChart pace={pace} weekdayName={wd} />
          </ChartSection>
        ) : (
          <ChartSection
            className="lg:col-span-8"
            title="Revenue per day"
            sub={`Last ${rangeLabel.toLowerCase()}, today hatched while it fills`}
            table={
              <DataTable head={["Day", "Orders", "Revenue"]} align={["l", "r", "r"]} rows={[...o.series].reverse().map((p) => [dayShort(p.key), p.orders, money(p.revenue)])} />
            }
          >
            <DailyColumns points={o.series} label={`Revenue per day, last ${rangeLabel.toLowerCase()}`} />
          </ChartSection>
        )}

        <section aria-labelledby="needs" className="min-w-0 lg:col-span-4 lg:border-l lg:border-line lg:pl-10">
          <SectionHead id="needs" title="Needs you" sub={o.reorder.length ? `${o.reorder.length} ${o.reorder.length === 1 ? "item is" : "items are"} at the reorder point` : "Stock is fine"}>
            <Link href="/products?show=attention" className="link">All stock</Link>
          </SectionHead>
          {o.reorder.length === 0 ? (
            <p className="mt-6 border-t border-line pt-6 text-sm text-muted">Nothing to reorder. Every tracked item is above its reorder point.</p>
          ) : (
            <ul className="mt-4 border-t border-line">
              {o.reorder.slice(0, 6).map((p) => (
                <li key={p.id} className="border-b border-line">
                  <Link href={`/products/${p.id}#receive`} className="group grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-x-2.5 py-3">
                    <StatusIcon status={p.status} className="mt-[3px] size-3.5" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium group-hover:underline group-hover:decoration-ink/30 group-hover:underline-offset-2">{p.name}</span>
                      <span className="num block text-xs text-muted">
                        <span className={p.status === "out" ? "font-medium text-bad-ink" : "text-warn-ink"}>{p.status === "out" ? "Out of stock" : `${p.stock} on the shelf`}</span>
                        {p.status !== "out" && <> · {cover(p.cover)}</>}
                      </span>
                    </span>
                    <span className="num text-right text-xs text-muted">
                      Order
                      <span className="block font-display text-[17px] font-semibold leading-tight text-ink">{p.suggest}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {o.reorder.length > 6 && <p className="mt-3 text-[13px] text-muted">and {o.reorder.length - 6} more.</p>}
          <p className="mt-4 text-xs leading-relaxed text-faint">Days left at the last 28 days' selling rate. The order amount covers about two weeks.</p>
        </section>
      </div>

      {range === "today" && (
        <ChartSection
          className="mt-14 border-t border-line pt-10"
          title="Last four weeks"
          sub="Revenue per day. Today is hatched while it fills."
          table={<DataTable head={["Day", "Orders", "Revenue"]} align={["l", "r", "r"]} rows={[...o.days].reverse().map((p) => [dayShort(p.key), p.orders, money(p.revenue)])} />}
        >
          <DailyColumns points={o.days} label="Revenue per day over the last four weeks" />
        </ChartSection>
      )}

      <div className="mt-14 grid gap-x-12 gap-y-12 border-t border-line pt-10 lg:grid-cols-12">
        <ChartSection
          className="lg:col-span-7"
          title="What's selling"
          sub={`Top products by revenue, ${range === "today" ? "today" : `last ${rangeLabel.toLowerCase()}`}`}
          table={
            <DataTable
              head={["Product", "Category", "Sold", "Revenue"]}
              align={["l", "l", "r", "r"]}
              rows={o.top.map((p) => [p.name, categoryLabel(p.category), p.units.toLocaleString("en-US"), money(p.revenue)])}
            />
          }
        >
          <TopProducts rows={o.top} />
        </ChartSection>
        <ChartSection
          className="lg:col-span-5"
          title="Category share"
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
        </ChartSection>
      </div>

      <ChartSection
        className="mt-14 border-t border-line pt-10"
        title="Busiest hours"
        sub={`Average orders per hour over the last ${o.heatDays} full days${range === "today" ? " (a single day is too short to show a pattern)" : ""}`}
        table={
          <DataTable
            head={["Weekday", ...[...new Set(o.heat.map((c) => c.hour))].map(hourLabel)]}
            align={["l", ...Array(10).fill("r")]}
            rows={[1, 2, 3, 4, 5, 6, 0].map((w) => [
              ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][w],
              ...o.heat.filter((c) => c.weekday === w).map((c) => (w % 6 === 0 && c.hour < 8 ? "closed" : c.avg.toFixed(1))),
            ])}
          />
        }
      >
        <Heatmap cells={o.heat} />
      </ChartSection>
    </>
  );
}
