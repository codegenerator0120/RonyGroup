import { BUSINESS } from "@/lib/business";
import { getBooking } from "@/lib/data";

/** A one-event iCalendar file so customers can add the appointment to any calendar app. */
export async function GET(_: Request, ctx: RouteContext<"/b/[code]/calendar.ics">) {
  const { code } = await ctx.params;
  const b = /^[A-Z0-9]{4,20}$/i.test(code) ? await getBooking(code) : null;
  if (!b || b.status !== "confirmed") return new Response("Not found", { status: 404 });

  const stamp = (min: number) => `${b.day.replaceAll("-", "")}T${String(Math.floor(min / 60)).padStart(2, "0")}${String(min % 60).padStart(2, "0")}00`;
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rony Group//RonyBook//EN",
    "BEGIN:VEVENT",
    `UID:${b.code}@ronybook`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=${BUSINESS.timeZone}:${stamp(b.start_min)}`,
    `DTEND;TZID=${BUSINESS.timeZone}:${stamp(b.end_min)}`,
    `SUMMARY:${esc(`${b.service_name} at ${BUSINESS.name}`)}`,
    `LOCATION:${esc(BUSINESS.address)}`,
    `DESCRIPTION:${esc(`With ${b.staff_name}. Booking code ${b.code}.`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${b.code}.ics"`,
    },
  });
}
