"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPasscode, endSession, requireStaff, startSession } from "@/lib/auth";
import { BookingError, getBooking, saveService, saveStaff, type Booking } from "@/lib/data";
import { book, completePayment, customerCancel, housekeeping, staffSetStatus } from "@/lib/lifecycle";
import { checkoutUrl, paymentMode } from "@/lib/payments";
import { isDay, parseTime } from "@/lib/slots";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (v: unknown) => (/^\d+$/.test(String(v ?? "")) ? Number(v) : NaN);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------------- customers ---------------- */

export async function bookAction(_: FormState, f: FormData): Promise<FormState> {
  const serviceId = int(f.get("serviceId"));
  const staffRaw = str(f, "staffId");
  const staffId = staffRaw === "any" ? null : int(staffRaw);
  const day = str(f, "day");
  const start = int(f.get("start"));
  const name = str(f, "name", 80);
  const email = str(f, "email", 120).toLowerCase();
  const phone = str(f, "phone", 30);
  const note = str(f, "note", 500);

  if (Number.isNaN(serviceId) || Number.isNaN(staffId) || !isDay(day) || Number.isNaN(start)) return { error: "Please choose a service and a time." };
  if (name.length < 2) return { error: "Please enter your name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email address." };

  let next: string;
  try {
    next = await book({ serviceId, staffId, day, start, name, email, phone, note });
  } catch (err) {
    if (err instanceof BookingError) return { error: err.message };
    console.error("[book]", err);
    return { error: "Something went wrong. Please try again." };
  }
  revalidatePath("/dashboard");
  redirect(next); // the booking page, our demo checkout, or Stripe Checkout
}

export async function cancelAction(f: FormData) {
  const code = str(f, "code", 20);
  const b = await getBooking(code);
  await customerCancel(code);
  revalidatePath("/dashboard");
  // releasing an unpaid hold sends the customer back to pick another time
  redirect(b?.status === "pending_payment" ? "/?released=1" : `/b/${code}`);
}

/** "Complete payment" on a booking that's still waiting for its deposit. */
export async function resumePaymentAction(f: FormData) {
  const b = await getBooking(str(f, "code", 20));
  if (!b || b.status !== "pending_payment" || b.hold_expired) redirect(b ? `/b/${b.code}` : "/");
  redirect(await checkoutUrl(b));
}

/** The demo checkout's "Pay" button. Only exists while Stripe isn't configured. */
export async function demoPayAction(f: FormData) {
  if (paymentMode() !== "demo") throw new Error("Demo payments are disabled when Stripe is configured.");
  const b = await getBooking(str(f, "code", 20));
  if (!b) redirect("/");
  if (b.status === "pending_payment" && !b.hold_expired) {
    await completePayment(b.code, `demo_${Date.now().toString(36)}`, b.deposit_cents);
    revalidatePath("/dashboard");
  }
  redirect(`/b/${b.code}?new=1`);
}

/* ---------------- staff ---------------- */

export async function loginAction(_: FormState, f: FormData): Promise<FormState> {
  if (!checkPasscode(str(f, "passcode", 100))) return { error: "Wrong passcode." };
  await startSession();
  redirect("/dashboard");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

const STATUSES: Booking["status"][] = ["confirmed", "completed", "cancelled", "no_show"];

export async function setStatusAction(f: FormData) {
  await requireStaff();
  const id = int(f.get("id"));
  const status = str(f, "status") as Booking["status"];
  if (Number.isNaN(id) || !STATUSES.includes(status)) return;
  const ok = await staffSetStatus(id, status);
  revalidatePath("/dashboard");
  const day = str(f, "day", 10);
  if (!ok && isDay(day)) redirect(`/dashboard?day=${day}&b=${id}&err=taken`);
}

export async function saveServiceAction(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const idRaw = str(f, "id");
  const id = idRaw ? int(idRaw) : undefined;
  const name = str(f, "name", 80);
  const description = str(f, "description", 300);
  const duration = int(f.get("duration"));
  const price = Number(str(f, "price", 12) || "0");
  const deposit = Number(str(f, "deposit", 12) || "0");
  if (id !== undefined && Number.isNaN(id)) return { error: "Unknown service." };
  if (name.length < 2) return { error: "Give the service a name." };
  if (Number.isNaN(duration) || duration < 5 || duration > 480 || duration % 5) return { error: "Duration must be 5–480 minutes, in steps of 5." };
  if (!Number.isFinite(price) || price < 0 || price > 100000) return { error: "Enter a valid price." };
  if (!Number.isFinite(deposit) || deposit < 0 || deposit > price) return { error: "The deposit must be between $0 and the price." };
  if (deposit > 0 && deposit < 0.5) return { error: "Online deposits must be at least $0.50 (or $0 for none)." };
  await saveService({
    id, name, description, duration_min: duration,
    price_cents: Math.round(price * 100), deposit_cents: Math.round(deposit * 100), active: f.get("active") === "on",
  });
  revalidatePath("/", "layout");
  return { ok: id ? "Saved." : "Service added." };
}

export async function saveStaffAction(_: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const idRaw = str(f, "id");
  const id = idRaw ? int(idRaw) : undefined;
  const name = str(f, "name", 80);
  const role = str(f, "role", 80);
  const color = str(f, "color", 7);
  if (id !== undefined && Number.isNaN(id)) return { error: "Unknown team member." };
  if (name.length < 2) return { error: "Enter a name." };
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Pick a color." };
  const serviceIds = f.getAll("services").map(int).filter((n) => !Number.isNaN(n));

  const hours: { weekday: number; start_min: number; end_min: number }[] = [];
  for (let wd = 0; wd < 7; wd++) {
    if (f.get(`on-${wd}`) !== "on") continue;
    const start = parseTime(str(f, `from-${wd}`, 5));
    const end = parseTime(str(f, `to-${wd}`, 5));
    if (Number.isNaN(start) || Number.isNaN(end) || start >= end) return { error: "Each working day needs a start time before its end time." };
    hours.push({ weekday: wd, start_min: start, end_min: end });
  }
  await saveStaff({ id, name, role, color, active: f.get("active") === "on", serviceIds, hours });
  revalidatePath("/", "layout");
  return { ok: id ? "Saved." : "Team member added." };
}

/** Dashboard button: run the reminder/hold chores now instead of waiting for the timer. */
export async function runHousekeepingAction(_: FormState, _f: FormData): Promise<FormState> {
  await requireStaff();
  const r = await housekeeping();
  revalidatePath("/dashboard", "layout");
  return { ok: `${r.reminders} reminder${r.reminders === 1 ? "" : "s"} sent, ${r.released} expired hold${r.released === 1 ? "" : "s"} released.` };
}
