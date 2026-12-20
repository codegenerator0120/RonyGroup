/**
 * The Confirm button. The customer's click comes straight here, never through the model:
 * a proposal runs once, within 10 minutes, and only for the chat that created it.
 * The same lifecycle functions as the booking page do the work, so every booking rule still applies.
 */
import { money } from "../lib/business";
import { BookingError, canCustomerCancel, getBooking } from "../lib/data";
import { dayShort } from "../lib/format";
import { bookWithCode, cancelBooking, reschedule } from "../lib/lifecycle";
import { fmtTime12 } from "../lib/slots";
import { claimProposal, finishProposal, setOutcome, setPendingEvent } from "./store";

export type ConfirmResult = { ok: boolean; message: string; href?: string };

const WHY = {
  missing: "That card isn't valid any more. Ask me again and I'll make a new one.",
  used: "That card was already used.",
  expired: "That card expired (they last 10 minutes). Ask me again and I'll make a fresh one.",
};

export async function confirmProposal(chatId: string, proposalId: string): Promise<ConfirmResult> {
  const claim = await claimProposal(chatId, proposalId);
  if (!claim.ok) return { ok: false, message: WHY[claim.reason] };
  const p = claim.payload;
  let result: ConfirmResult;
  try {
    result = await run(chatId, claim.kind, p);
  } catch (err) {
    if (!(err instanceof BookingError)) console.error("[bot] confirm failed", err);
    result = { ok: false, message: err instanceof BookingError ? err.message : "Something went wrong. Please try again, or use the booking page." };
  }
  await finishProposal(proposalId, `${result.ok ? "ok" : "failed"}: ${result.message}`);
  await setPendingEvent(
    chatId,
    result.ok
      ? `The customer tapped Confirm on the ${claim.kind} card. Result: ${result.message}`
      : `The customer tapped Confirm on the ${claim.kind} card, but it failed: ${result.message}`,
  );
  return result;
}

async function run(chatId: string, kind: string, p: Record<string, unknown>): Promise<ConfirmResult> {
  if (kind === "book") {
    const { code, next, needsPayment } = await bookWithCode({
      serviceId: Number(p.serviceId),
      staffId: p.staffId === null ? null : Number(p.staffId),
      day: String(p.day),
      start: Number(p.start),
      name: String(p.name),
      email: String(p.email),
      phone: String(p.phone ?? ""),
      note: String(p.note ?? ""),
    });
    const b = (await getBooking(code))!;
    await setOutcome(chatId, "booked", code); // with a deposit, the payment page finishes it
    return {
      ok: true,
      href: next,
      message: needsPayment
        ? `Held ${b.service_name} with ${b.staff_name}, ${dayShort(b.day)} at ${fmtTime12(b.start_min)} (code ${code}). The ${money(b.deposit_cents)} deposit is paid on the next page; the hold lasts 30 minutes.`
        : `Booked ${b.service_name} with ${b.staff_name}, ${dayShort(b.day)} at ${fmtTime12(b.start_min)}. Code ${code}; a confirmation email is on its way.`,
    };
  }

  const b = await getBooking(String(p.code));
  if (!b) return { ok: false, message: "That booking no longer exists." };

  if (kind === "cancel") {
    if (b.status === "cancelled") return { ok: true, message: "That booking was already cancelled." };
    if (!canCustomerCancel(b)) return { ok: false, message: "It's too close to the appointment to cancel online now. Please call the studio." };
    const refund = b.paid_cents - b.refunded_cents;
    await cancelBooking(b, "customer");
    await setOutcome(chatId, "cancelled", b.code);
    return {
      ok: true,
      href: `/b/${b.code}`,
      message: `Cancelled ${b.service_name} on ${dayShort(b.day)} at ${fmtTime12(b.start_min)}.${refund > 0 ? ` ${money(refund)} is on its way back to the card.` : ""}`,
    };
  }

  if (kind === "reschedule") {
    if (b.status !== "confirmed" || !canCustomerCancel(b)) return { ok: false, message: "This booking can't be moved online any more. Please call the studio." };
    await reschedule(b, String(p.day), Number(p.start));
    const moved = (await getBooking(b.code))!;
    await setOutcome(chatId, "rescheduled", b.code);
    return {
      ok: true,
      href: `/b/${b.code}`,
      message: `Moved to ${dayShort(moved.day)} at ${fmtTime12(moved.start_min)} with ${moved.staff_name}. A confirmation email with the new time is on its way.`,
    };
  }
  return { ok: false, message: "Unknown card." };
}
