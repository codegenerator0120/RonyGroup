import Link from "next/link";
import { setStatusAction } from "@/app/actions";
import { requireStaff } from "@/lib/auth";
import { BUSINESS, money } from "@/lib/business";
import { bookingsOn, dailyCounts, dayStats, listServices, listStaff, type Booking } from "@/lib/data";
import { dayLong, dayNum, dayShort, dayWeekday, duration, initials } from "@/lib/format";
import { serviceLook } from "@/lib/look";
import { addDays, fmtTime12, isDay, nowIn, weekday } from "@/lib/slots";

const ROW = 72; // px per hour

const STATUS_LABEL: Record<Booking["status"], string> = { pending_payment: "Awaiting deposit", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled", no_show: "No-show" };
// status changes the block's texture, never its colour: colour belongs to the service
const STATUS_STYLE: Record<Booking["status"], string> = {
  pending_payment: "border border-dashed border-ink/40",
  confirmed: "",
  completed: "opacity-55",
  cancelled: "opacity-40 line-through",
  no_show: "opacity-60 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,rgb(0_0_0/0.07)_6px_12px)]",
};

const tint = (hex: string, pct: number) => `color-mix(in oklab, ${hex} ${pct}%, white)`;
const short = (m: number) => fmtTime12(m).replace(":00", "").replace(" ", " ");
const dollars = (cents: number) => (cents ? money(cents) : "$0");

/** "↑ $85 more than last Tue" in words, with an arrow, so the direction never rests on colour alone. */
function Change({ d, vs, fmt = String, upIsGood = true }: { d: number; vs: string; fmt?: (n: number) => string; upIsGood?: boolean }) {
  if (d === 0) return <span className="text-muted">same as {vs}</span>;
  const good = d > 0 === upIsGood;
  return (
    <span className={good ? "text-ok" : "text-bad"}>
      <span aria-hidden>{d > 0 ? "↑" : "↓"}</span> {fmt(Math.abs(d))} {d > 0 ? "more" : "less"} than {vs}
    </span>
  );
}

export default async function Calendar({ searchParams }: PageProps<"/dashboard">) {
  await requireStaff(); // layouts don't guard pages on their own, so every page checks
  const sp = await searchParams;
  const now = nowIn(BUSINESS.timeZone);
  const day = isDay(sp.day) ? sp.day : now.day;
  const selectedId = Number(sp.b) || null;

  const lastWeek = addDays(day, -7);
  const monday = addDays(day, -((weekday(day) + 6) % 7));
  const [allStaff, allBookings, stats, before, week, services] = await Promise.all([
    listStaff(),
    bookingsOn(day),
    dayStats(day),
    dayStats(lastWeek),
    dailyCounts(monday, 7),
    listServices(),
  ]);
  const vs = `last ${dayWeekday(day)}`;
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
  const quarters = Array.from({ length: (to - from) / 15 }, (_, i) => from + i * 15).filter((m) => m % 60);
  const selected = bookings.find((b) => b.id === selectedId) ?? null;
  const link = (d: string, b?: number) => `/dashboard?day=${d}${b ? `&b=${b}` : ""}${sp.tour === "1" ? "&tour=1" : ""}`;
  const isToday = day === now.day;
  const showNow = isToday && now.minute >= from && now.minute <= to;
  const swatch = (b: Booking) => serviceLook(b.service_name, b.service_id).swatch;
  const usedServices = services.filter((s) => bookings.some((b) => b.service_id === s.id));

  // ---------- the front desk: where everyone is in their day ----------
  const live = bookings.filter((b) => b.status !== "cancelled");
  const waiting = (b: Booking) => b.status === "confirmed" || b.status === "pending_payment";
  type Group = { key: string; title: string; items: Booking[] };
  const groups: Group[] = isToday
    ? [
        { key: "chair", title: "In the chair", items: live.filter((b) => b.status === "confirmed" && b.start_min <= now.minute && b.end_min > now.minute) },
        { key: "next", title: "Up next", items: live.filter((b) => waiting(b) && b.start_min > now.minute && b.start_min <= now.minute + 90) },
        { key: "later", title: "Later today", items: live.filter((b) => waiting(b) && b.start_min > now.minute + 90) },
        { key: "done", title: "Done", items: live.filter((b) => !waiting(b) || (b.status === "confirmed" ? b.end_min <= now.minute : b.start_min <= now.minute)) },
      ]
    : day < now.day
      ? [{ key: "done", title: "The day", items: live }]
      : [{ key: "later", title: "Booked", items: live }];
  groups.push({ key: "cancelled", title: "Cancelled", items: bookings.filter((b) => b.status === "cancelled") });
  const maxWeek = Math.max(1, ...week.map((w) => w.total));

  return (
    <div className="space-y-7">
      {sp.tour === "1" && (
        <section aria-label="Welcome" className="rounded-lg bg-ink p-6 text-on-ink sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9fd9b4]">Owner view</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">This is {BUSINESS.name}&apos;s front desk</h2>
              <p className="mt-1 max-w-xl text-sm opacity-70">Everything is live: book something on the booking site and it lands in the book below.</p>
            </div>
            <Link href={`/dashboard?day=${day}`} className="rounded-md border border-on-ink/25 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-on-ink/10">Got it</Link>
          </div>
          <ol className="mt-6 grid gap-px overflow-hidden rounded-md bg-on-ink/15 text-sm sm:grid-cols-3">
            {[
              ["Click an appointment", "See the customer, deposit and reminder, and mark it completed or a no-show."],
              ["Open the Emails tab", "Every confirmation, reminder and cancellation, exactly as it was sent."],
              ["Change a price", "Edit services or working hours. The booking site updates on the next visit."],
            ].map(([t, d], i) => (
              <li key={t} className="bg-ink p-4">
                <span className="text-xs font-semibold tabular-nums text-[#9fd9b4]">0{i + 1}</span>
                <p className="mt-1 font-semibold">{t}</p>
                <p className="mt-1 text-xs leading-relaxed opacity-65">{d}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* ---------- the day, and the week as the date picker ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">{isToday ? "Today" : day < now.day ? "Past day" : "Upcoming"}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{dayLong(day)}</h1>
        </div>
        <div className="flex items-center gap-1.5">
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

      <nav aria-label="This week" className="grid grid-cols-7 overflow-hidden rounded-lg border border-line bg-surface">
        {week.map((w, i) => {
          const on = w.day === day;
          return (
            <Link
              key={w.day}
              href={link(w.day)}
              aria-current={on ? "date" : undefined}
              aria-label={`${dayShort(w.day)}: ${w.total} appointment${w.total === 1 ? "" : "s"}`}
              className={`group relative flex flex-col px-2 pb-3 pt-2.5 transition-colors sm:px-4 ${i ? "border-l border-line" : ""} ${on ? "bg-ink text-on-ink" : "hover:bg-surface-2"}`}
            >
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider">
                <span className={on ? "opacity-70" : "text-muted"}>{dayWeekday(w.day)}</span>
                {w.day === now.day && <span aria-hidden className={`size-1.5 rounded-full ${on ? "bg-[#7fd1a1]" : "bg-brand"}`} />}
              </span>
              <span className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="text-xl font-semibold tabular-nums sm:text-2xl">{dayNum(w.day)}</span>
                <span className={`text-xs tabular-nums ${on ? "opacity-80" : "text-muted"}`}>
                  {w.total}
                  <span className="hidden sm:inline"> booked</span>
                </span>
              </span>
              <span aria-hidden className={`mt-2 block h-1 rounded-full ${on ? "bg-on-ink/20" : "bg-surface-2"}`}>
                <span className={`block h-full rounded-full ${on ? "bg-[#7fd1a1]" : "bg-ink/70"}`} style={{ width: `${(w.total / maxWeek) * 100}%` }} />
              </span>
            </Link>
          );
        })}
      </nav>

      {/* ---------- the day in one sentence ---------- */}
      <p className="text-[15px] leading-relaxed">
        <strong className="font-semibold tabular-nums">
          {stats.total} appointment{stats.total === 1 ? "" : "s"}
        </strong>{" "}
        <span className="text-sm">
          (<Change d={stats.total - before.total} vs={vs} />)
        </span>
        <span className="mx-2 text-faint">·</span>
        <strong className="font-semibold tabular-nums">{dollars(stats.revenue)}</strong> expected{" "}
        <span className="text-sm">
          (<Change d={stats.revenue - before.revenue} vs={vs} fmt={(n) => money(n)} />)
        </span>
        <span className="mx-2 text-faint">·</span>
        <strong className="font-semibold tabular-nums">{dollars(stats.deposits)}</strong> held in deposits
        <span className="mx-2 text-faint">·</span>
        <strong className="font-semibold tabular-nums">{stats.cancelled ? `${stats.cancelled} cancelled` : "none cancelled"}</strong>
      </p>

      <div className="grid items-start gap-6 xl:grid-cols-[272px_minmax(0,1fr)_320px]">
        {/* ---------- front desk ---------- */}
        <section aria-label="Front desk" className="order-2 xl:sticky xl:top-24 xl:order-none">
          <h2 className="eyebrow mb-3">Front desk</h2>
          {bookings.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line p-5 text-sm text-muted">Nothing booked on this day yet.</p>
          ) : (
            <div className="space-y-5">
              {groups
                .filter((g) => g.items.length)
                .map((g) => (
                  <div key={g.key}>
                    <p className="mb-1.5 flex items-center justify-between text-sm font-semibold">
                      <span className="flex items-center gap-2">
                        {g.key === "chair" && <span aria-hidden className="size-2 animate-pulse-soft rounded-full bg-ok" />}
                        {g.title}
                      </span>
                      <span className="text-xs font-normal tabular-nums text-muted">{g.items.length}</span>
                    </p>
                    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                      {g.items.map((b) => {
                        const progress = g.key === "chair" ? (now.minute - b.start_min) / (b.end_min - b.start_min) : null;
                        const inMin = g.key === "next" ? b.start_min - now.minute : null;
                        const flag = b.status === "pending_payment" ? "Deposit due" : b.status === "no_show" ? "No-show" : inMin !== null ? `in ${inMin < 60 ? `${inMin} min` : duration(inMin)}` : null;
                        return (
                          <li key={b.id}>
                            <Link
                              href={link(day, b.id)}
                              scroll={false}
                              aria-current={selectedId === b.id ? "true" : undefined}
                              className={`relative flex items-center gap-3 px-3 py-2.5 transition-colors ${selectedId === b.id ? "bg-mint" : "hover:bg-surface-2"}`}
                            >
                              <span className="w-11 shrink-0 text-xs font-semibold tabular-nums">{short(b.start_min)}</span>
                              <span className="min-w-0 flex-1 leading-tight">
                                <span className="flex items-baseline justify-between gap-2">
                                  <span className={`truncate text-sm font-medium ${b.status === "cancelled" ? "text-muted line-through" : ""}`}>{b.customer_name}</span>
                                  {flag && <span className={`shrink-0 text-[10px] font-semibold ${b.status === "pending_payment" ? "text-warn" : b.status === "no_show" ? "text-bad" : "text-muted"}`}>{flag}</span>}
                                </span>
                                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                                  <span aria-hidden className="size-2 shrink-0 rounded-sm" style={{ background: swatch(b) }} />
                                  <span className="truncate">
                                    {b.service_name} · {b.staff_name.split(" ")[0]}
                                  </span>
                                </span>
                              </span>
                              {progress !== null && (
                                <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-surface-2">
                                  <span className="block h-full bg-ok" style={{ width: `${Math.round(progress * 100)}%` }} />
                                </span>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
            </div>
          )}
        </section>

        {/* ---------- the book ---------- */}
        <section aria-label="Appointment book" className="order-1 min-w-0 xl:order-none">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="eyebrow">The book</h2>
            {usedServices.length > 0 && (
              <ul aria-label="Service colours" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {usedServices.map((s) => (
                  <li key={s.id} className="flex items-center gap-1.5">
                    <span aria-hidden className="size-2.5 rounded-sm" style={{ background: serviceLook(s.name, s.id).swatch }} />
                    {s.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            {staff.length === 0 ? (
              <p className="p-10 text-center text-muted">The studio is closed on {dayLong(day).split(",")[0]}s.</p>
            ) : (
              <div className="grid min-w-fit" style={{ gridTemplateColumns: `60px repeat(${staff.length}, minmax(180px, 1fr))` }}>
                {/* header row */}
                <div className="sticky left-0 z-10 border-b-2 border-ink bg-surface" />
                {staff.map((s) => {
                  const shift = s.hours.find((h) => h.weekday === wd);
                  const n = bookings.filter((b) => b.staff_id === s.id && b.status !== "cancelled").length;
                  return (
                    <div key={s.id} className="flex items-center gap-2.5 border-b-2 border-l border-b-ink border-l-line px-3 py-3">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ background: s.color }}>
                        {initials(s.name)}
                      </span>
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm font-semibold">{s.name}</span>
                        <span className="block truncate text-xs text-muted">
                          {shift ? `${short(shift.start_min)}–${short(shift.end_min)}` : "Off"} · {n} booked
                        </span>
                      </span>
                    </div>
                  );
                })}

                {/* time ruler */}
                <div className="sticky left-0 z-10 border-r border-line bg-surface" style={{ height: y(to) }}>
                  {hours.slice(0, -1).map((h) => (
                    <span key={h} className={`absolute right-2.5 text-[11px] font-medium tabular-nums text-muted ${h === from ? "translate-y-1.5" : "-translate-y-1/2"}`} style={{ top: y(h) }}>
                      {short(h)}
                    </span>
                  ))}
                  {showNow && (
                    <span className="absolute right-1 z-10 -translate-y-1/2 rounded-sm bg-bad px-1 py-px text-[10px] font-semibold tabular-nums text-white" style={{ top: y(now.minute) }}>
                      {fmtTime12(now.minute).replace(" ", " ")}
                    </span>
                  )}
                </div>

                {/* one ruled column per person */}
                {staff.map((s) => {
                  const shift = s.hours.find((h) => h.weekday === wd);
                  return (
                    <div key={s.id} className="relative border-l border-line" style={{ height: y(to) }}>
                      {/* off-hours: hatched */}
                      <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_7px,rgb(0_0_0/0.05)_7px_8px)]" />
                      {shift && <div aria-hidden className="absolute inset-x-0 bg-surface" style={{ top: y(shift.start_min), height: y(shift.end_min) - y(shift.start_min) }} />}
                      {quarters.map((m) => (
                        <div key={m} aria-hidden className={`absolute inset-x-0 border-t ${m % 30 ? "border-dotted border-line/70" : "border-line"}`} style={{ top: y(m) }} />
                      ))}
                      {hours.slice(1, -1).map((h) => (
                        <div key={h} aria-hidden className="absolute inset-x-0 border-t border-ink/15" style={{ top: y(h) }} />
                      ))}
                      {bookings
                        .filter((b) => b.staff_id === s.id)
                        .map((b) => {
                          const c = swatch(b);
                          const h = Math.max(y(b.end_min) - y(b.start_min) - 3, 24);
                          return (
                            <Link
                              key={b.id}
                              href={link(day, b.id)}
                              scroll={false}
                              aria-label={`${fmtTime12(b.start_min)} ${b.service_name} with ${b.customer_name}, ${STATUS_LABEL[b.status]}`}
                              className={`absolute inset-x-1.5 overflow-hidden rounded-md py-1.5 pl-3 pr-2 text-left text-xs transition-shadow hover:shadow-md ${STATUS_STYLE[b.status]} ${selectedId === b.id ? "z-10 shadow-md ring-2 ring-ink" : ""}`}
                              style={{ top: y(b.start_min) + 1.5, height: h, background: tint(c, 18) }}
                            >
                              <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: c }} />
                              <span className="block truncate font-semibold text-ink">
                                {b.status === "pending_payment" && <span className="font-medium text-warn">Hold · </span>}
                                {b.customer_name}
                              </span>
                              {h > 34 && (
                                <span className="block truncate text-ink/70">
                                  {short(b.start_min)}–{short(b.end_min)} · {b.service_name}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      {showNow && (
                        <div aria-hidden className="absolute inset-x-0 z-20 border-t-2 border-bad" style={{ top: y(now.minute) }}>
                          <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-bad" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ---------- details ---------- */}
        <aside aria-label="Appointment details" className="order-3 xl:sticky xl:top-24 xl:order-none">
          <h2 className="eyebrow mb-3">Details</h2>
          {!selected ? (
            <div className="rounded-lg border border-dashed border-line p-5 text-sm text-muted">
              <p className="font-medium text-ink">Nothing selected</p>
              <p className="mt-1">Pick an appointment in the book or at the front desk to see the customer and update it.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="h-1.5" style={{ background: swatch(selected) }} />
              <div className="p-5">
                <p className="text-xs text-muted">
                  {STATUS_LABEL[selected.status]} · <span className="tabular-nums tracking-wider">{selected.code}</span>
                </p>
                {sp.err === "taken" && (
                  <p role="alert" className="mt-2 rounded-md bg-bad/10 px-3 py-2 text-xs text-bad">
                    Can&apos;t restore: that time is now taken by another appointment.
                  </p>
                )}
                <h3 className="mt-1 text-2xl font-semibold tracking-tight">{selected.customer_name}</h3>
                <p className="mt-0.5 text-sm text-muted">
                  {selected.service_name} with {selected.staff_name}
                </p>
                <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
                  {[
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
                        <button type="submit" className={`w-full text-xs ${st === "completed" ? "btn py-2" : `btn-ghost ${st === "cancelled" ? "text-bad" : ""}`}`}>
                          {st === "confirmed"
                            ? selected.status === "pending_payment"
                              ? "Confirm without deposit"
                              : "Restore"
                            : st === "cancelled" && selected.paid_cents > selected.refunded_cents
                              ? "Cancel & refund"
                              : `Mark ${STATUS_LABEL[st].toLowerCase()}`}
                        </button>
                      </form>
                    ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
