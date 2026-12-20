/**
 * The booking lifecycle: the business rules that span the database, payments, and emails.
 *
 *   book ──(no deposit)──────────────────────────────► confirmed ──► completed / no-show
 *     └──(deposit)──► pending_payment ──(paid)──────► confirmed
 *                          └──(30 min, unpaid)──► cancelled (slot released)
 *   any cancellation of a paid booking refunds the deposit and emails the customer.
 */
import { BUSINESS, money } from "./business";
import {
  BookingError, canCustomerCancel, createBooking, dueReminders, expireHolds, getBooking, getBookingById,
  markCancelled, markPaid, markRefunded, markReminded, moveBooking, owedRefunds, setBookingStatus, type Booking, type NewBooking,
} from "./data";
import { sendBookingEmail } from "./email";
import { checkoutUrl, refundDeposit } from "./payments";
import { minutesUntil, nowIn } from "./slots";
import { pruneBot } from "../bot/store";

const REMINDER_WINDOW = 24 * 60;

/**
 * Refund whatever is still owed on a booking. Never throws: if Stripe is unreachable the refund is
 * retried by housekeeping (the idempotency key stops it being paid out twice). Returns the amount owed.
 */
async function settleRefund(b: Booking): Promise<number> {
  const owed = b.paid_cents - b.refunded_cents;
  if (owed <= 0) return 0;
  try {
    await markRefunded(b.id, await refundDeposit(b));
  } catch (err) {
    console.error(`[payments] refund for ${b.code} failed, will retry`, err);
  }
  return owed;
}

/** Send the confirmation. If the visit is already within the reminder window, it doubles as the reminder. */
async function confirm(b: Booking) {
  await sendBookingEmail("confirmation", b);
  if (minutesUntil(b.day, b.start_min, nowIn(BUSINESS.timeZone)) <= REMINDER_WINDOW) await markReminded(b.id);
}

/** Create a booking and say where the customer goes next (payment or confirmation). */
export async function book(input: NewBooking): Promise<string> {
  return (await bookWithCode(input)).next;
}

/** Same as book(), also returning the booking code (RonyBot needs it). */
export async function bookWithCode(input: NewBooking): Promise<{ code: string; next: string; needsPayment: boolean }> {
  const { code, needsPayment } = await createBooking(input);
  const b = (await getBooking(code))!;
  if (!needsPayment) {
    await confirm(b);
    return { code, next: `/b/${code}?new=1`, needsPayment };
  }
  try {
    return { code, next: await checkoutUrl(b), needsPayment };
  } catch (err) {
    console.error("[payments] checkout failed", err);
    await markCancelled(b.id); // don't hold a slot nobody can pay for
    throw new BookingError("Online payment is unavailable right now. Please try again in a moment.");
  }
}

/** A deposit was paid (Stripe webhook, return from Stripe, or the demo checkout). Idempotent. */
export async function completePayment(code: string, ref: string, amountCents: number) {
  const result = await markPaid(code, ref, amountCents);
  const b = await getBooking(code);
  if (!b) return result;
  if (result === "ok") await confirm(b);
  // paid after the hold ran out and someone else took the time: refund and apologise.
  // ("already" + cancelled + money owed is Stripe retrying after an earlier attempt failed midway.)
  if (result === "clash" || (result === "already" && b.status === "cancelled" && b.paid_cents > b.refunded_cents)) {
    if (b.status !== "cancelled") await markCancelled(b.id); // first, so the hold never blocks the slot again
    const refunded = await settleRefund(b);
    await sendBookingEmail("cancellation", b, {
      refunded,
      reason: `Hi ${b.customer_name.split(" ")[0]}, your payment arrived after the 30-minute hold ended and the time was booked by someone else. We've refunded your deposit in full. Sorry about that!`,
    });
  }
  return result;
}

/** Cancel a booking: release the slot, refund any deposit, tell the customer. */
export async function cancelBooking(b: Booking, by: "customer" | "studio") {
  const wasConfirmed = b.status !== "pending_payment";
  await markCancelled(b.id);
  const refunded = await settleRefund(b);
  if (wasConfirmed) {
    const fresh = (await getBookingById(b.id))!;
    await sendBookingEmail("cancellation", fresh, {
      refunded,
      reason:
        by === "studio"
          ? `Hi ${b.customer_name.split(" ")[0]}, unfortunately we had to cancel your appointment.${refunded ? ` Your ${money(refunded)} deposit has been refunded.` : ""} Please book another time, or call us and we'll find one together.`
          : undefined,
    });
  }
}

export async function customerCancel(code: string): Promise<boolean> {
  const b = await getBooking(code);
  if (!b || !canCustomerCancel(b)) return false;
  await cancelBooking(b, "customer");
  return true;
}

/** Move a confirmed booking to another time with the same person, and email the new time. */
export async function reschedule(b: Booking, day: string, start: number) {
  await moveBooking(b.id, day, start);
  const fresh = (await getBookingById(b.id))!;
  await sendBookingEmail("rescheduled", fresh);
  if (minutesUntil(fresh.day, fresh.start_min, nowIn(BUSINESS.timeZone)) <= REMINDER_WINDOW) await markReminded(fresh.id);
}

/** Staff status changes; cancellations go through cancelBooking. */
export async function staffSetStatus(id: number, status: Booking["status"]): Promise<boolean> {
  const b = await getBookingById(id);
  if (!b) return false;
  if (status === "cancelled") {
    if (b.status === "cancelled") return true;
    await cancelBooking(b, "studio");
    return true;
  }
  if (status === "pending_payment") return false;
  return setBookingStatus(id, status);
}

/** Periodic chores: release unpaid holds, retry failed refunds, send reminders, drop RonyBot chats older than 30 days. */
export async function housekeeping(): Promise<{ released: number; reminders: number; chatsDeleted: number }> {
  const released = await expireHolds();
  const chatsDeleted = await pruneBot(30);
  for (const b of await owedRefunds()) await settleRefund(b);
  let reminders = 0;
  for (const b of await dueReminders(REMINDER_WINDOW)) {
    await sendBookingEmail("reminder", b);
    await markReminded(b.id);
    reminders++;
  }
  return { released: released.length, reminders, chatsDeleted };
}
