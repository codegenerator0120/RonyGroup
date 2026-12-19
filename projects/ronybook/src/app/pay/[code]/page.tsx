import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cancelAction, demoPayAction } from "@/app/actions";
import { BUSINESS, money } from "@/lib/business";
import { getBooking } from "@/lib/data";
import { dayLong } from "@/lib/format";
import { paymentMode } from "@/lib/payments";
import { fmtTime12 } from "@/lib/slots";

export const metadata: Metadata = { title: "Pay deposit", robots: { index: false } };

/** Stand-in for Stripe Checkout while no Stripe key is configured. No card data is collected. */
export default async function DemoCheckout({ params }: PageProps<"/pay/[code]">) {
  const { code } = await params;
  if (paymentMode() !== "demo") redirect(`/b/${code}`);
  const b = /^[A-Z0-9]{4,20}$/i.test(code) ? await getBooking(code) : null;
  if (!b) notFound();
  if (b.status !== "pending_payment" || b.hold_expired) redirect(`/b/${b.code}`);

  return (
    <div className="grid min-h-svh place-items-center bg-[#eef0f5] px-5 py-10">
      <div className="w-full max-w-md">
        <p className="mb-4 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-center text-xs text-warn">
          <strong>Demo checkout.</strong> No real payment is taken and no card details are collected. Add a Stripe key to use real Stripe Checkout.
        </p>
        <div className="panel overflow-hidden shadow-xl shadow-black/5">
          <div className="border-b border-line p-6">
            <h1 className="text-sm text-muted">Pay your deposit to {BUSINESS.name}</h1>
            <p className="mt-1 font-display text-4xl">{money(b.deposit_cents)}</p>
            <p className="mt-2 text-sm">Deposit for <strong className="font-medium">{b.service_name}</strong></p>
            <p className="text-sm text-muted">{dayLong(b.day)} at {fmtTime12(b.start_min)} with {b.staff_name}</p>
            <p className="mt-3 text-xs text-muted">{money(b.price_cents - b.deposit_cents)} more is due at the studio. Fully refundable if you cancel 2+ hours before.</p>
          </div>
          <form action={demoPayAction} className="space-y-3 p-6">
            <input type="hidden" name="code" value={b.code} />
            <div>
              <p className="label">Email</p>
              <p className="field bg-paper text-muted">{b.customer_email}</p>
            </div>
            <div>
              <p className="label">Card</p>
              <p className="field flex justify-between bg-paper font-mono text-muted">
                <span>4242 4242 4242 4242</span>
                <span>12/34 · 123</span>
              </p>
            </div>
            <button type="submit" className="btn w-full bg-brand py-3 hover:bg-brand-ink">
              Pay {money(b.deposit_cents)}
            </button>
          </form>
          <form action={cancelAction} className="border-t border-line p-4 text-center">
            <input type="hidden" name="code" value={b.code} />
            <button type="submit" className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
              Cancel and release this time
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
