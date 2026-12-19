import { getBooking, markCancelled } from "@/lib/data";
import { completePayment } from "@/lib/lifecycle";
import { verifyWebhook } from "@/lib/payments";

/**
 * Stripe → RonyBook. Point a Stripe webhook at /api/stripe/webhook with these events:
 * checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired
 */
export async function POST(req: Request) {
  const body = await req.text(); // the raw body: signatures are computed over the exact bytes
  let event;
  try {
    event = verifyWebhook(body, req.headers.get("stripe-signature"));
  } catch (err) {
    console.warn("[stripe] rejected webhook:", (err as Error).message);
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object;
    const code = s.metadata?.code;
    if (code && s.payment_status === "paid") await completePayment(code, s.id, s.amount_total ?? 0);
  }

  if (event.type === "checkout.session.expired") {
    const code = event.data.object.metadata?.code;
    const b = code ? await getBooking(code) : null;
    if (b?.status === "pending_payment" && b.paid_cents === 0) await markCancelled(b.id);
  }

  return Response.json({ received: true });
}
