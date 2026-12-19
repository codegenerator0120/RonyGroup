/**
 * Deposits. Two providers behind one interface:
 *  - "stripe": STRIPE_SECRET_KEY set → Stripe Checkout (hosted, PCI-compliant), webhook confirms
 *  - "demo":   no key → an in-app demo checkout so the full flow can be shown without a Stripe account
 */
import Stripe from "stripe";
import { BUSINESS } from "./business";
import { HOLD_MINUTES, setPaymentRef, type Booking } from "./data";
import { dayShort } from "./format";
import { fmtTime12 } from "./slots";

export type PaymentMode = "stripe" | "demo";
export const paymentMode = (): PaymentMode => (process.env.STRIPE_SECRET_KEY ? "stripe" : "demo");

const g = globalThis as unknown as { __rbStripe?: Stripe };
function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return (g.__rbStripe ??= new Stripe(key));
}

/** Public URL of this app, for links in emails and Stripe redirects. */
export const appUrl = () => (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");

/** Where to send the customer to pay a booking's deposit. */
export async function checkoutUrl(b: Booking): Promise<string> {
  if (paymentMode() === "demo") return `/pay/${b.code}`;

  // reuse an open session (e.g. the customer came back to finish paying)
  if (b.payment_ref?.startsWith("cs_")) {
    const existing = await stripe().checkout.sessions.retrieve(b.payment_ref);
    if (existing.status === "open" && existing.url) return existing.url;
  }
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: b.customer_email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: BUSINESS.currency.toLowerCase(),
          unit_amount: b.deposit_cents,
          product_data: {
            name: `Deposit: ${b.service_name}`,
            description: `${dayShort(b.day)} at ${fmtTime12(b.start_min)} with ${b.staff_name}, ${BUSINESS.name}`,
          },
        },
      },
    ],
    metadata: { code: b.code },
    payment_intent_data: { metadata: { code: b.code } },
    success_url: `${appUrl()}/b/${b.code}?paid=1`,
    cancel_url: `${appUrl()}/b/${b.code}?payment=cancelled`,
    expires_at: Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60,
  });
  await setPaymentRef(b.id, session.id);
  if (!session.url) throw new Error("Stripe returned no checkout URL");
  return session.url;
}

/** For a returning customer: ask Stripe directly whether the session was paid (no need to wait for the webhook). */
export async function stripeSessionPaid(ref: string | null): Promise<{ paid: boolean; amount: number }> {
  if (paymentMode() !== "stripe" || !ref?.startsWith("cs_")) return { paid: false, amount: 0 };
  const s = await stripe().checkout.sessions.retrieve(ref);
  return { paid: s.payment_status === "paid", amount: s.amount_total ?? 0 };
}

/** Give a deposit back. Demo payments need nothing; Stripe ones are refunded on the original payment. */
export async function refundDeposit(b: Booking): Promise<number> {
  const amount = b.paid_cents - b.refunded_cents;
  if (amount <= 0) return 0;
  if (b.payment_ref?.startsWith("cs_")) {
    const s = await stripe().checkout.sessions.retrieve(b.payment_ref);
    const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
    if (!pi) throw new Error(`No payment to refund for ${b.code}`);
    await stripe().refunds.create({ payment_intent: pi, amount }, { idempotencyKey: `refund-${b.code}` });
  }
  return amount;
}

/** Verify a Stripe webhook's signature and parse it. Throws when it isn't genuine. */
export function verifyWebhook(body: string, signature: string | null): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) throw new Error("Webhook not configured or unsigned");
  return Stripe.webhooks.constructEvent(body, signature, secret);
}
