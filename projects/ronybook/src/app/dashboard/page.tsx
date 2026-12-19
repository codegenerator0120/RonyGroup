import Link from "next/link";
import { setStatusAction } from "@/app/actions";
import { requireStaff } from "@/lib/auth";
import { BUSINESS, money } from "@/lib/business";
import { bookingsOn, dayStats, listStaff, type Booking } from "@/lib/data";
import { dayLong, duration, initials } from "@/lib/format";
import { addDays, fmtTime, fmtTime12, isDay, nowIn, weekday } from "@/lib/slots";

const ROW = 64; // px per hour

const STATUS_STYLE: Record<Booking["status"], string> = {
  pending_payment: "border-dashed opacity-80",
  confirmed: "",
  completed: "opacity-60",
  cancelled: "opacity-40 line-through",
  no_show: "opacity-50 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,rgb(0_0_0/0.06)_6px_12px)]",
};
const STATUS_LABEL: Record<Booking["status"], string> = { pending_payment: "Awaiting deposit", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled", no_show: "No-show" };

export default async function Calendar({ searchParams }: PageProps<"/dashboard">) {
  await requireStaff(); // layouts don't guard pages on their own, so every page checks
  const sp = await searchParams;
  const now = nowIn(BUSINESS.timeZone);
  const day = isDay(sp.day) ? sp.day : now.day;
  const selectedId = Number(sp.b) || null;

  const [allStaff, allBookings, stats] = await Promise.all([listStaff(), bookingsOn(day), dayStats(day)]);
  // expired holds are just noise on the calendar
  const bookings = allBookings.filter((b) => !b.hold_expired);
  const wd = weekday(day);
  // columns: active staff working today, plus anyone who has bookings that day
  const staff = allStaff.filter((s) => (s.active && s.hours.some((h) => h.weekday === wd)) || bookings.some((b) => b.staff_id === s.id));

  // visible hours: span all shifts and bookings, at least 9–5
  const mins = [9 * 60, 17 * 60, ...staff.flatMap((s) => s.hours.filter((h) => h.weekday === wd).flatMap((h) => [h.start_min, h.end_min])), ...bookings.flatMap((b) => [b.start_min, b.end_min])];
  const from = Math.floor(Math.min(...mins) / 60) * 60;
  const to = Math.ceil(Math.max(...mins) / 60) * 60;
  const y = (min: number) => ((min - from) / 60) * ROW;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const selected = bookings.find((b) => b.id === selectedId) ?? null;
  const link = (d: string, b?: number) => `/dashboard?day=${d}${b ? `&b=${b}` : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{day === now.day ? "Today" : day < now.day ? "Past day" : "Upcoming"}</p>
          <h1 className="font-display text-3xl sm:text-4xl">{dayLong(day)}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href={link(addDays(day, -1))} className="btn-ghost px-3" aria-label="Previous day">←</Link>
          <Link href={link(now.day)} className="btn-ghost">Today</Link>
          <Link href={link(addDays(day, 1))} className="btn-ghost px-3" aria-label="Next day">→</Link>
          <form action="/dashboard" className="flex">
            <label htmlFor="jump" className="sr-only">Jump to date</label>
            <input id="jump" type="date" name="day" defaultValue={day} className="field py-2" />
            <button type="submit" className="sr-only">Go</button>
          </form>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:max-w-3xl sm:grid-cols-4">
        {[
          ["Appointments", String(stats.total)],
          ["Expected revenue", money(stats.revenue)],
          ["Deposits held", money(stats.deposits)],
          ["Cancelled", String(stats.cancelled)],
        ].map(([label, value]) => (
          <div key={label} className="panel px-4 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-0.5 font-display text-2xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <div className="panel overflow-x-auto">
          {staff.length === 0 ? (
            <p className="p-10 text-center text-muted">The studio is closed on {dayLong(day).split(",")[0]}s.</p>
          ) : (
            <div className="grid min-w-fit" style={{ gridTemplateColumns: `56px repeat(${staff.length}, minmax(170px, 1fr))` }}>
              {/* header row */}
              <div className="sticky left-0 z-10 border-b border-line bg-surface" />
              {staff.map((s) => (
                <div key={s.id} className="flex items-center gap-2 border-b border-l border-line px-3 py-3">
                  <span aria-hidden className="grid size-7 place-items-center rounded-full text-[10px] font-semibold text-white" style={{ background: s.color }}>
                    {initials(s.name)}
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-sm font-medium">{s.name}</span>
                    <span className="block truncate text-xs text-muted">{s.role}</span>
                  </span>
                </div>
              ))}

              {/* time ruler */}
              <div className="sticky left-0 z-10 bg-surface" style={{ height: y(to) }}>
                {hours.map((h) => (
                  <span key={h} className={`absolute right-2 text-[11px] tabular-nums text-faint ${h === from ? "translate-y-1" : "-translate-y-1/2"}`} style={{ top: y(h) }}>
                    {h < to ? fmtTime12(h).replace(":00", "") : ""}
                  </span>
                ))}
              </div>

              {/* one column per person */}
              {staff.map((s) => {
                const shift = s.hours.find((h) => h.weekday === wd);
                return (
                  <div key={s.id} className="relative border-l border-line" style={{ height: y(to) }}>
                    {/* off-hours shading */}
                    <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_8px,rgb(0_0_0/0.025)_8px_16px)]" />
                    {shift && <div aria-hidden className="absolute inset-x-0 bg-surface" style={{ top: y(shift.start_min), height: y(shift.end_min) - y(shift.start_min) }} />}
                    {hours.slice(1, -1).map((h) => (
                      <div key={h} aria-hidden className="absolute inset-x-0 border-t border-line/70" style={{ top: y(h) }} />
                    ))}
                    {bookings
                      .filter((b) => b.staff_id === s.id)
                      .map((b) => (
                        <Link
                          key={b.id}
                          href={link(day, b.id)}
                          scroll={false}
                          aria-label={`${fmtTime12(b.start_min)} ${b.service_name} with ${b.customer_name}, ${STATUS_LABEL[b.status]}`}
                          className={`absolute inset-x-1.5 overflow-hidden rounded-lg border-l-[3px] px-2.5 py-1.5 text-left text-xs transition-shadow hover:shadow-md ${STATUS_STYLE[b.status]} ${selectedId === b.id ? "ring-2 ring-ink" : ""}`}
                          style={{
                            top: y(b.start_min) + 1,
                            height: Math.max(y(b.end_min) - y(b.start_min) - 2, 22),
                            borderColor: b.staff_color,
                            background: `color-mix(in oklab, ${b.staff_color} 12%, white)`,
                          }}
                        >
                          <span className="block truncate font-medium text-ink">
                            {b.status === "pending_payment" && <span className="text-muted">Hold · </span>}
                            {b.customer_name}
                          </span>
                          <span className="block truncate text-muted">
                            {fmtTime(b.start_min)} · {b.service_name}
                          </span>
                        </Link>
                      ))}
                    {day === now.day && now.minute >= from && now.minute <= to && (
                      <div aria-hidden className="absolute inset-x-0 z-10 border-t-2 border-bad" style={{ top: y(now.minute) }}>
                        <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-bad" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside aria-label="Appointment details" className="panel p-5 xl:sticky xl:top-24">
          {!selected ? (
            <div className="text-sm text-muted">
              <p className="font-medium text-ink">Appointment details</p>
              <p className="mt-1">Select an appointment in the calendar to see the customer and update its status.</p>
            </div>
          ) : (
            <div>
              <p className="text-xs text-muted">{STATUS_LABEL[selected.status]} · {selected.code}</p>
              {sp.err === "taken" && (
                <p role="alert" className="mt-2 rounded-lg bg-bad/8 px-3 py-2 text-xs text-bad">
                  Can&apos;t restore: that time is now taken by another appointment.
                </p>
              )}
              <h2 className="mt-1 font-display text-2xl">{selected.customer_name}</h2>
              <dl className="mt-4 space-y-2 text-sm">
                {[
                  ["Service", selected.service_name],
                  ["With", selected.staff_name],
                  ["Time", `${fmtTime12(selected.start_min)} – ${fmtTime12(selected.end_min)} (${duration(selected.end_min - selected.start_min)})`],
                  ["Price", money(selected.price_cents)],
                  ...(selected.deposit_cents > 0
                    ? [["Deposit", selected.paid_cents > 0 ? `${money(selected.paid_cents)} paid${selected.refunded_cents > 0 ? `, ${money(selected.refunded_cents)} refunded` : ""}` : `${money(selected.deposit_cents)} not paid yet`]]
                    : []),
                  ["Reminder", selected.reminded ? "Sent" : "Not yet"],
                  ["Email", selected.customer_email],
                  ["Phone", selected.customer_phone || "—"],
                  ["Note", selected.note || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-muted">{k}</dt>
                    <dd className="break-all text-right">{k === "Email" ? <a className="underline-offset-2 hover:underline" href={`mailto:${v}`}>{v}</a> : v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 grid grid-cols-2 gap-2">
                {(selected.status === "pending_payment" ? (["confirmed", "cancelled"] as const) : (["completed", "no_show", "cancelled", "confirmed"] as const))
                  .filter((st) => st !== selected.status)
                  .map((st) => (
                    <form key={st} action={setStatusAction}>
                      <input type="hidden" name="id" value={selected.id} />
                      <input type="hidden" name="status" value={st} />
                      <input type="hidden" name="day" value={day} />
                      <button type="submit" className={`btn-ghost w-full text-xs ${st === "cancelled" ? "text-bad" : ""}`}>
                        {st === "confirmed"
                          ? selected.status === "pending_payment" ? "Confirm without deposit" : "Restore"
                          : st === "cancelled" && selected.paid_cents > selected.refunded_cents
                            ? "Cancel & refund"
                            : `Mark ${STATUS_LABEL[st].toLowerCase()}`}
                      </button>
                    </form>
                  ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
