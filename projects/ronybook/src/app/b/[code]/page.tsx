import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelAction } from "@/app/actions";
import { LumenMark, PoweredBy } from "@/components/brand";
import { BUSINESS, money } from "@/lib/business";
import { canCustomerCancel, getBooking } from "@/lib/data";
import { dayLong, duration } from "@/lib/format";
import { fmtTime12 } from "@/lib/slots";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

const STATUS: Record<string, { label: string; tone: string }> = {
  confirmed: { label: "Confirmed", tone: "bg-ok/10 text-ok" },
  completed: { label: "Completed", tone: "bg-ink/5 text-ink" },
  cancelled: { label: "Cancelled", tone: "bg-bad/10 text-bad" },
  no_show: { label: "Missed", tone: "bg-warn/10 text-warn" },
};

export default async function BookingPage({ params, searchParams }: PageProps<"/b/[code]">) {
  const { code } = await params;
  const { new: fresh } = await searchParams;
  if (!/^[A-Z0-9]{4,20}$/i.test(code)) notFound();
  const b = await getBooking(code);
  if (!b) notFound();
  const status = STATUS[b.status];
  const justBooked = fresh === "1" && b.status === "confirmed";

  return (
    <div className="mx-auto max-w-lg px-5 py-10">
      <Link href="/" className="flex items-center gap-3">
        <LumenMark />
        <span className="font-display text-xl">{BUSINESS.name}</span>
      </Link>

      <div className="panel mt-8 overflow-hidden">
        <div className="border-b border-line p-6">
          {justBooked ? (
            <>
              <p aria-hidden className="grid size-11 place-items-center rounded-full bg-ok/10 text-xl text-ok">✓</p>
              <h1 className="mt-4 font-display text-3xl">You&apos;re booked!</h1>
              <p className="mt-1 text-sm text-muted">We&apos;re looking forward to seeing you, {b.customer_name.split(" ")[0]}.</p>
            </>
          ) : (
            <>
              <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${status.tone}`}>{status.label}</span>
              <h1 className="mt-3 font-display text-3xl">Your booking</h1>
            </>
          )}
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 p-6 text-sm">
          <dt className="text-muted">Service</dt>
          <dd className="text-right font-medium">{b.service_name}</dd>
          <dt className="text-muted">With</dt>
          <dd className="text-right font-medium">{b.staff_name}</dd>
          <dt className="text-muted">Date</dt>
          <dd className="text-right font-medium">{dayLong(b.day)}</dd>
          <dt className="text-muted">Time</dt>
          <dd className="text-right font-medium tabular-nums">
            {fmtTime12(b.start_min)} – {fmtTime12(b.end_min)} <span className="text-muted">({duration(b.end_min - b.start_min)})</span>
          </dd>
          <dt className="text-muted">Price</dt>
          <dd className="text-right font-medium">{money(b.price_cents)} <span className="text-muted">at the studio</span></dd>
          <dt className="text-muted">Booking code</dt>
          <dd className="text-right font-mono font-medium tracking-wider">{b.code}</dd>
        </dl>

        {b.status === "confirmed" && (
          <div className="flex flex-wrap items-center gap-3 border-t border-line bg-paper/60 p-6">
            <a href={`/b/${b.code}/calendar.ics`} className="btn">
              Add to calendar
            </a>
            {canCustomerCancel(b) ? (
              <form action={cancelAction}>
                <input type="hidden" name="code" value={b.code} />
                <button type="submit" className="btn-ghost text-bad hover:border-bad/40">
                  Cancel booking
                </button>
              </form>
            ) : (
              <p className="text-xs text-muted">To change this booking, call us at {BUSINESS.phone}.</p>
            )}
          </div>
        )}
      </div>

      <p className="mt-6 text-center text-xs text-muted">
        Save this page. Your link is your booking: <span className="text-ink">/b/{b.code}</span>
      </p>
      <div className="mt-8 flex justify-center">
        <PoweredBy />
      </div>
    </div>
  );
}
