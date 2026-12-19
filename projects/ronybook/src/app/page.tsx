import Link from "next/link";
import { connection } from "next/server";
import { BookingFlow } from "@/components/booking-flow";
import { LumenMark, PoweredBy } from "@/components/brand";
import { BUSINESS, WEEKDAYS } from "@/lib/business";
import { listServices, listStaff } from "@/lib/data";
import { fmtTime12 } from "@/lib/slots";

export default async function Home({ searchParams }: PageProps<"/">) {
  await connection(); // live data on every request
  const { released } = await searchParams;
  const [services, staff] = await Promise.all([listServices({ activeOnly: true }), listStaff({ activeOnly: true })]);

  // opening hours = the union of everyone's shifts, per weekday
  const open = WEEKDAYS.map((name, wd) => {
    const shifts = staff.flatMap((s) => s.hours.filter((h) => h.weekday === wd));
    return shifts.length
      ? { name, from: Math.min(...shifts.map((h) => h.start_min)), to: Math.max(...shifts.map((h) => h.end_min)) }
      : { name, from: null, to: null };
  });
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <div className="flex items-center gap-3">
          <LumenMark />
          <div className="leading-tight">
            <p className="font-display text-xl">{BUSINESS.name}</p>
            <p className="text-xs text-muted">{BUSINESS.tagline}</p>
          </div>
        </div>
        <Link href="/login" className="text-sm text-muted transition-colors hover:text-ink">
          Staff login
        </Link>
      </header>

      <section className="grid gap-8 pb-10 pt-6 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end">
        <div>
          <p className="text-sm font-medium text-brand-ink">Online booking</p>
          <h1 className="mt-3 max-w-xl font-display text-4xl leading-[1.05] tracking-tight sm:text-6xl">
            Your chair is <em className="text-brand">ready</em> when you are.
          </h1>
          <p className="mt-4 max-w-lg text-muted">
            Pick a service, choose who you&apos;d like, and grab a time that works. You&apos;ll get a confirmation instantly.
          </p>
        </div>
        <dl className="panel grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 p-5 text-sm">
          <dt className="col-span-2 mb-1 text-xs font-medium uppercase tracking-wider text-faint">Opening hours</dt>
          {order.map((wd) => {
            const d = open[wd];
            return (
              <div key={d.name} className="contents">
                <dt className="text-muted">{d.name}</dt>
                <dd className="text-right tabular-nums">{d.from === null ? "Closed" : `${fmtTime12(d.from)} – ${fmtTime12(d.to!)}`}</dd>
              </div>
            );
          })}
          <dd className="col-span-2 mt-3 border-t border-line pt-3 text-xs text-muted">
            {BUSINESS.address} · {BUSINESS.phone}
          </dd>
        </dl>
      </section>

      {released === "1" && (
        <p role="status" className="mb-4 rounded-xl bg-brand/[0.06] px-4 py-3 text-sm text-brand-ink">
          No problem. That time has been released. Pick another one whenever you&apos;re ready.
        </p>
      )}
      <BookingFlow services={services} staff={staff} />

      <footer className="mt-16 flex flex-col items-center justify-between gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row">
        <span>
          © {BUSINESS.name}. A demo business for <span className="text-ink">RonyBook</span>.
        </span>
        <PoweredBy />
      </footer>
    </div>
  );
}
