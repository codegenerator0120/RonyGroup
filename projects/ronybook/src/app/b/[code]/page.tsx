import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelAction, resumePaymentAction } from "@/app/actions";
import { PoweredBy } from "@/components/brand";
import { LumenMark, Portrait } from "@/components/look";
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

  const lines: [string, React.ReactNode][] = [
    ["For", b.service_name],
    ["With", b.staff_name],
    ["Date", dayLong(b.day)],
    ["Time", `${fmtTime12(b.start_min)} – ${fmtTime12(b.end_min)}`],
  ];

  return (
    <div className="theme-salon min-h-svh">
      <div className="bg-brand text-on-brand">
        <div className="mx-auto max-w-3xl px-5 pb-14 pt-6">
          <Link href="/" className="inline-flex items-center gap-3">
            <LumenMark inverse />
            <span className="text-sm font-semibold">{BUSINESS.name}</span>
          </Link>
          {justBooked ? (
            <>
              <h1 className="sign mt-12 animate-rise text-[clamp(3.5rem,13vw,7rem)]">You&apos;re booked</h1>
              <p className="mt-5 max-w-md animate-rise text-lg opacity-85 [animation-delay:120ms]">
                See you soon, {first}. A confirmation is on its way to <span className="font-semibold">{b.customer_email}</span>.
              </p>
            </>
          ) : (
            <>
              <p className="mt-12"><span className={`inline-block rounded-sm bg-on-brand px-2 py-1 text-xs font-semibold uppercase tracking-wider ${status.tone.split(" ").find((c) => c.startsWith("text-")) ?? "text-ink"}`}>{status.label}</span></p>
              <h1 className="sign mt-4 text-[clamp(3.5rem,13vw,7rem)]">Your booking</h1>
              {waiting && (
                <p className="mt-5 max-w-md text-lg opacity-85">
                  {sp.payment === "cancelled" ? "Payment wasn't completed. " : ""}
                  We&apos;re holding this time for 30 minutes. Pay the {money(b.deposit_cents)} deposit to confirm it.
                </p>
              )}
              {b.hold_expired && <p className="mt-5 max-w-md text-lg opacity-85">The 30-minute hold ended before the deposit was paid, so this time was released.</p>}
            </>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-5 pb-16">
        {/* the appointment card, filled in */}
        <article className={`-mt-6 animate-rise overflow-hidden rounded-lg border border-ink/15 bg-surface shadow-[0_24px_60px_-30px_rgb(0_0_0/0.35)] [animation-delay:200ms] ${b.status === "cancelled" ? "opacity-70" : ""}`}>
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            <span className="flex items-center gap-3">
              <Portrait name={b.staff_name} color={b.staff_color} image={TEAM_LOOK[b.staff_name]?.image} size={36} />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Appointment card</span>
            </span>
            <span aria-hidden className="size-3 rounded-full" style={{ background: look.swatch }} />
          </div>
          <dl className="space-y-4 px-6 py-6">
            {lines.map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-4">
                <dt className="w-14 shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{k}</dt>
                <dd className={`flex-1 border-b border-ink/25 pb-1 font-semibold ${b.status === "cancelled" ? "line-through decoration-1" : ""} ${k === "Date" || k === "Time" ? "text-xl tabular-nums sm:text-2xl" : "text-lg"}`}>{v}</dd>
              </div>
            ))}
          </dl>

          <dl className="space-y-2.5 border-t-2 border-dashed border-line px-6 py-5 text-sm">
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
          <ul className="mt-8 grid gap-6 border-t-2 border-ink pt-6 text-sm sm:grid-cols-3">
            {[
              ["Find us", `${BUSINESS.address}. Two minutes from the station.`],
              ["Arrive early", "Come 5 minutes before so we can start on time."],
              ["Plans changed?", `Cancel here up to 2 hours before${b.paid_cents ? " for a full refund" : ""}.`],
            ].map(([t, d]) => (
              <li key={t}>
                <p className="font-semibold">{t}</p>
                <p className="mt-1 leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-10 text-center text-xs text-muted">
          Save this page. Your link is your booking: <span className="font-medium text-ink">/b/{b.code}</span>
        </p>
        <div className="mt-5 flex justify-center">
          <PoweredBy />
        </div>
      </div>
    </div>
  );
}
