/**
 * Customer emails. With RESEND_API_KEY they're really sent (Resend's HTTP API, no SDK);
 * without it they're only recorded in the outbox, which the dashboard shows.
 * Every email is recorded either way, and each kind goes out at most once per booking.
 */
import { BUSINESS, money } from "./business";
import { alreadyEmailed, recordEmail, type Booking } from "./data";
import { dayLong } from "./format";
import { appUrl } from "./payments";
import { fmtTime12 } from "./slots";

/** "rescheduled" can go out more than once (a booking can be moved again); the others once per booking. */
export type EmailKind = "confirmation" | "reminder" | "cancellation" | "rescheduled";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function render(kind: EmailKind, b: Booking, extra: { refunded?: number; reason?: string }) {
  const first = b.customer_name.split(" ")[0];
  const when = `${dayLong(b.day)} at ${fmtTime12(b.start_min)}`;
  const link = `${appUrl()}/b/${b.code}`;
  const dueAtStudio = b.price_cents - b.paid_cents;

  const copy = {
    confirmation: {
      subject: `You're booked: ${b.service_name}, ${when}`,
      lead: `Hi ${first}, you're all set. We can't wait to see you.`,
      cta: "View or cancel your booking",
    },
    reminder: {
      subject: `Reminder: ${b.service_name} ${when}`,
      lead: `Hi ${first}, just a friendly reminder about your appointment.`,
      cta: "View your booking",
    },
    rescheduled: {
      subject: `New time: ${b.service_name}, ${when}`,
      lead: `Hi ${first}, your appointment has been moved. Here are the new details.`,
      cta: "View or cancel your booking",
    },
    cancellation: {
      subject: `Cancelled: ${b.service_name}, ${when}`,
      lead: extra.reason ?? `Hi ${first}, your booking has been cancelled.`,
      cta: "Book another time",
    },
  }[kind];

  const rows: [string, string][] = [
    ["Service", b.service_name],
    ["With", b.staff_name],
    ["When", when],
    ["Where", BUSINESS.address],
  ];
  if (kind !== "cancellation") {
    if (b.paid_cents > 0) rows.push(["Deposit paid", money(b.paid_cents)]);
    rows.push(["Due at the studio", money(dueAtStudio)]);
  }
  if (extra.refunded) rows.push(["Refunded", `${money(extra.refunded)} to your card`]);
  rows.push(["Booking code", b.code]);

  const href = kind === "cancellation" ? `${appUrl()}/` : link;
  const html = `<!doctype html><html><body style="margin:0;background:#f3f2ee;font-family:Archivo,Helvetica Neue,Segoe UI,Arial,sans-serif;color:#151514">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #dcdad3;border-radius:8px;overflow:hidden">
<tr><td style="padding:14px 28px;background:#1d4a37;color:#f3f2ee"><p style="margin:0;font-weight:800;font-size:15px;letter-spacing:.08em;text-transform:uppercase">${esc(BUSINESS.name)}</p></td></tr>
<tr><td style="padding:24px 28px 4px"><h1 style="margin:0;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-.01em">${esc(copy.subject.split(":")[0])}</h1>
<p style="margin:10px 0 0;color:#5f5e58;font-size:15px;line-height:1.5">${esc(copy.lead)}</p></td></tr>
<tr><td style="padding:18px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">
${rows.map(([k, v]) => `<tr><td style="padding:6px 0;color:#5f5e58">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:500">${esc(v)}</td></tr>`).join("")}
</table></td></tr>
<tr><td style="padding:4px 28px 28px"><a href="${esc(href)}" style="display:inline-block;background:#1d4a37;color:#f3f2ee;text-decoration:none;padding:12px 22px;border-radius:6px;font-size:14px;font-weight:600">${esc(copy.cta)}</a></td></tr>
</table>
<p style="color:#96948b;font-size:12px;margin:16px 0 0">${esc(BUSINESS.address)} · ${esc(BUSINESS.phone)} · Sent by RonyBook</p>
</td></tr></table></body></html>`;

  const text = [copy.lead, "", ...rows.map(([k, v]) => `${k}: ${v}`), "", `${copy.cta}: ${href}`, "", `${BUSINESS.name} · ${BUSINESS.address} · ${BUSINESS.phone}`].join("\n");
  return { subject: copy.subject, html, text };
}

/** Send (or log) one email for a booking. Safe to call repeatedly: each kind goes out once. */
export async function sendBookingEmail(kind: EmailKind, b: Booking, extra: { refunded?: number; reason?: string } = {}) {
  if (kind !== "rescheduled" && (await alreadyEmailed(b.id, kind))) return;
  const { subject, html, text } = render(kind, b, extra);
  const key = process.env.RESEND_API_KEY;
  let status: "sent" | "logged" | "failed" = "logged";
  let error: string | null = null;

  if (key) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || `${BUSINESS.name} <onboarding@resend.dev>`,
          to: [b.customer_email],
          subject,
          html,
          text,
        }),
      });
      if (res.ok) status = "sent";
      else {
        status = "failed";
        error = `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`;
      }
    } catch (err) {
      status = "failed";
      error = String(err).slice(0, 300);
    }
  }
  await recordEmail({ booking_id: b.id, kind, to_email: b.customer_email, subject, html, text_body: text, status, error });
  if (status === "failed") console.error(`[email] ${kind} for ${b.code} failed: ${error}`);
}
