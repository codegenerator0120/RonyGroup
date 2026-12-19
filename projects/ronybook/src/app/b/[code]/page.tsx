import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelAction, resumePaymentAction } from "@/app/actions";
import { LumenMark, PoweredBy } from "@/components/brand";
import { BUSINESS, money } from "@/lib/business";
import { canCustomerCancel, getBooking } from "@/lib/data";
import { dayLong, duration } from "@/lib/format";
import { completePayment } from "@/lib/lifecycle";
import { stripeSessionPaid } from "@/lib/payments";
import { fmtTime12 } from "@/lib/slots";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

const STATUS: Record<string, { label: string; tone: string }> = {
  pending_payment: { label: "Awaiting deposit", tone: "bg-warn/10 text-warn" },
  confirmed: { label: "Confirmed", tone: "bg-ok/10 text-ok" },
  completed: { label: "Completed", tone: "bg-ink/5 text-ink" },
  cancelled: { label: "Cancelled", tone: "bg-bad/10 text-bad" },
  no_show: { label: "Missed", tone: "bg-warn/10 text-warn" },
};

export default async function BookingPage({ params, searchParams }: PageProps<"/b/[code]">) {
  const { code } = await params;
  const sp = await searchParams;
  if (!/^[A-Z0-9]{4,20}$/i.test(code)) notFound();
  let b = await getBooking(code);
  if (!b) notFound();

  // back from Stripe before its webhook arrived: ask Stripe directly
  if (b.status === "pending_payment" && b.payment_ref) {
    try {
      const s = await stripeSessionPaid(b.payment_ref);
      if (s.paid) {
        await completePayment(b.code, b.payment_ref, s.amount);
        b = (await getBooking(code))!;
      }
    } catch (err) {
      console.error("[stripe] session check failed", err);
    }
  }

  const status = b.hold_expired ? { label: "Hold expired", tone: "bg-bad/10 text-bad" } : STATUS[b.status];
  const justBooked = (sp.new === "1" || sp.paid === "1") && b.status === "confirmed";
  const waiting = b.status === "pending_payment" && !b.hold_expired;
  const refunded = b.refunded_cents;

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
              <p className="mt-1 text-sm text-muted">
                We&apos;re looking forward to seeing you, {b.customer_name.split(" ")[0]}. A confirmation is on its way to {b.customer_email}.
              </p>
            </>
          ) : (
            <>
              <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${status.tone}`}>{status.label}</span>
              <h1 className="mt-3 font-display text-3xl">Your booking</h1>
              {waiting && (
                <p className="mt-1 text-sm text-muted">
                  {sp.payment === "cancelled" ? "Payment wasn't completed. " : ""}
                  We&apos;re holding this time for you for 30 minutes. Pay the {money(b.deposit_cents)} deposit to confirm it.
                </p>
              )}
              {b.hold_expired && <p className="mt-1 text-sm text-muted">The 30-minute hold ended before the deposit was paid, so this time was released.</p>}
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
          <dd className="text-right font-medium">{money(b.price_cents)}</dd>
          {b.paid_cents > 0 && (
            <>
              <dt className="text-muted">Deposit paid</dt>
              <dd className="text-right font-medium text-ok">{money(b.paid_cents)}</dd>
            </>
          )}
          {refunded > 0 && (
            <>
              <dt className="text-muted">Refunded</dt>
              <dd className="text-right font-medium">{money(refunded)}</dd>
            </>
          )}
          {b.status === "cancelled" && b.paid_cents > b.refunded_cents && (
            <>
              <dt className="text-muted">Refund</dt>
              <dd className="text-right font-medium">{money(b.paid_cents - b.refunded_cents)} on its way</dd>
            </>
          )}
          {b.status === "confirmed" && (
            <>
              <dt className="text-muted">Due at the studio</dt>
              <dd className="text-right font-medium">{money(b.price_cents - b.paid_cents)}</dd>
            </>
          )}
          <dt className="text-muted">Booking code</dt>
          <dd className="text-right font-mono font-medium tracking-wider">{b.code}</dd>
        </dl>

        {waiting && (
          <div className="flex flex-wrap items-center gap-3 border-t border-line bg-paper/60 p-6">
            <form action={resumePaymentAction}>
              <input type="hidden" name="code" value={b.code} />
              <button type="submit" className="btn">Pay {money(b.deposit_cents)} deposit</button>
            </form>
            <form action={cancelAction}>
              <input type="hidden" name="code" value={b.code} />
              <button type="submit" className="btn-ghost">Release this time</button>
            </form>
          </div>
        )}

        {b.status === "confirmed" && (
          <div className="flex flex-wrap items-center gap-3 border-t border-line bg-paper/60 p-6">
            <a href={`/b/${b.code}/calendar.ics`} className="btn">
              Add to calendar
            </a>
            {canCustomerCancel(b) ? (
              <form action={cancelAction}>
                <input type="hidden" name="code" value={b.code} />
                <button type="submit" className="btn-ghost text-bad hover:border-bad/40">
                  Cancel booking{b.paid_cents > b.refunded_cents ? " & refund deposit" : ""}
                </button>
              </form>
            ) : (
              <p className="text-xs text-muted">To change this booking, call us at {BUSINESS.phone}.</p>
            )}
          </div>
        )}

        {(b.status === "cancelled" || b.hold_expired) && (
          <div className="border-t border-line bg-paper/60 p-6">
            <Link href="/" className="btn">Book another time</Link>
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
