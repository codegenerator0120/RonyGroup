import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelAction, resumePaymentAction } from "@/app/actions";
import { PoweredBy } from "@/components/brand";
import { LightField } from "@/components/light-field";
import { Art, LumenMark, Portrait } from "@/components/look";
import { TEAM_LOOK, serviceLook } from "@/lib/look";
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
  completed: { label: "Completed", tone: "bg-ink/10 text-ink" },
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

  const look = serviceLook(b.service_name, b.service_id);
  const first = b.customer_name.split(" ")[0];
  const rows: [string, React.ReactNode][] = [
    ["Duration", duration(b.end_min - b.start_min)],
    ["Price", money(b.price_cents)],
  ];
  if (b.paid_cents > 0) rows.push(["Deposit paid", <span key="p" className="text-ok">{money(b.paid_cents)}</span>]);
  if (refunded > 0) rows.push(["Refunded", money(refunded)]);
  if (b.status === "cancelled" && b.paid_cents > b.refunded_cents) rows.push(["Refund", `${money(b.paid_cents - b.refunded_cents)} on its way`]);
  if (b.status === "confirmed") rows.push(["Due at the studio", money(b.price_cents - b.paid_cents)]);
  rows.push(["Booking code", <span key="c" className="font-mono tracking-[0.15em]">{b.code}</span>]);

  return (
    <div className="theme-salon grain relative isolate min-h-svh overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[520px]">
        <LightField className="absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-paper" />
      </div>

      <div className="mx-auto max-w-2xl px-5 pb-16 pt-8">
        <Link href="/" className="inline-flex items-center gap-3">
          <LumenMark />
          <span className="font-display text-xl">{BUSINESS.name}</span>
        </Link>

        <div className="mt-14 text-center">
          {justBooked ? (
            <>
              <span aria-hidden className="relative mx-auto grid size-20 animate-pop place-items-center">
                <span className="absolute inset-0 rounded-full bg-brand/30 blur-xl" />
                <span className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 90deg, #e8c48c, #f4ede4, #9a6b3f, #e8c48c)" }} />
                <span className="absolute inset-[3px] rounded-full bg-paper" />
                <svg viewBox="0 0 24 24" className="relative size-9 text-brand" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
              <h1 className="mt-8 animate-rise font-display text-5xl font-light tracking-tight sm:text-6xl [animation-delay:120ms]">
                You&apos;re booked<span className="text-brand">,</span> <em className="text-brand">{first}.</em>
              </h1>
              <p className="mx-auto mt-4 max-w-md animate-rise text-muted [animation-delay:200ms]">
                We&apos;re looking forward to seeing you. A confirmation is on its way to <span className="text-ink">{b.customer_email}</span>.
              </p>
            </>
          ) : (
            <>
              <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${status.tone}`}>{status.label}</span>
              <h1 className="mt-5 font-display text-5xl font-light tracking-tight">Your booking</h1>
              {waiting && (
                <p className="mx-auto mt-4 max-w-md text-muted">
                  {sp.payment === "cancelled" ? "Payment wasn't completed. " : ""}
                  We&apos;re holding this time for you for 30 minutes. Pay the {money(b.deposit_cents)} deposit to confirm it.
                </p>
              )}
              {b.hold_expired && <p className="mx-auto mt-4 max-w-md text-muted">The 30-minute hold ended before the deposit was paid, so this time was released.</p>}
            </>
          )}
        </div>

        {/* the ticket */}
        <article className={`mt-12 animate-rise overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_40px_100px_-40px_rgb(0_0_0/0.8)] [animation-delay:280ms] ${b.status === "cancelled" ? "opacity-70" : ""}`}>
          <div className="relative">
            <Art seed={b.service_name} palette={look.palette} image={look.image} className="h-40" />
            <div className="absolute inset-0 flex items-end justify-between gap-4 bg-gradient-to-t from-surface via-surface/50 to-transparent p-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">{BUSINESS.name}</p>
                <p className="mt-1 font-display text-3xl leading-tight">{b.service_name}</p>
              </div>
              <span className="flex items-center gap-2.5 rounded-full bg-paper/70 py-1 pl-1 pr-3.5 text-sm backdrop-blur">
                <Portrait name={b.staff_name} color={b.staff_color} image={TEAM_LOOK[b.staff_name]?.image} size={30} />
                {b.staff_name}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px bg-line">
            <div className="bg-surface px-6 py-5">
              <p className="text-xs uppercase tracking-wider text-faint">Date</p>
              <p className="mt-1 font-display text-2xl">{dayLong(b.day)}</p>
            </div>
            <div className="bg-surface px-6 py-5">
              <p className="text-xs uppercase tracking-wider text-faint">Time</p>
              <p className="mt-1 font-display text-2xl tabular-nums">
                {fmtTime12(b.start_min)} <span className="text-muted">– {fmtTime12(b.end_min)}</span>
              </p>
            </div>
          </div>

          <div className="ticket-notch border-t border-dashed border-line" />

          <dl className="grid gap-x-8 gap-y-3 px-6 py-6 text-sm sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          {waiting && (
            <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface-2/60 p-6">
              <form action={resumePaymentAction}>
                <input type="hidden" name="code" value={b.code} />
                <button type="submit" className="btn-brand">Pay {money(b.deposit_cents)} deposit</button>
              </form>
              <form action={cancelAction}>
                <input type="hidden" name="code" value={b.code} />
                <button type="submit" className="btn-ghost">Release this time</button>
              </form>
            </div>
          )}

          {b.status === "confirmed" && (
            <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface-2/60 p-6">
              <a href={`/b/${b.code}/calendar.ics`} className="btn-brand">
                Add to calendar
              </a>
              {canCustomerCancel(b) ? (
                <form action={cancelAction}>
                  <input type="hidden" name="code" value={b.code} />
                  <button type="submit" className="btn-ghost text-muted hover:border-bad/40 hover:text-bad">
                    Cancel booking{b.paid_cents > b.refunded_cents ? " & refund deposit" : ""}
                  </button>
                </form>
              ) : (
                <p className="text-xs text-muted">To change this booking, call us at {BUSINESS.phone}.</p>
              )}
            </div>
          )}

          {(b.status === "cancelled" || b.hold_expired) && (
            <div className="border-t border-line bg-surface-2/60 p-6">
              <Link href="/#book" className="btn-brand">Book another time</Link>
            </div>
          )}
        </article>

        {b.status === "confirmed" && (
          <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
            {[
              ["Find us", `${BUSINESS.address}. Two minutes from the station.`],
              ["Arrive early", "Come 5 minutes before so we can start on time."],
              ["Plans changed?", `Cancel here up to 2 hours before${b.paid_cents ? " for a full refund" : ""}.`],
            ].map(([t, d]) => (
              <li key={t} className="rounded-2xl border border-line bg-surface/60 p-4">
                <p className="font-medium">{t}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-8 text-center text-xs text-muted">
          Save this page. Your link is your booking: <span className="text-ink">/b/{b.code}</span>
        </p>
        <div className="mt-6 flex justify-center">
          <PoweredBy />
        </div>
      </div>
    </div>
  );
}
