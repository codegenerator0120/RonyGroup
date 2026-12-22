"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { bookAction, type FormState } from "@/app/actions";
import type { DayAvailability, Service, Staff } from "@/lib/data";
import { money } from "@/lib/business";
import { fmtTime12 } from "@/lib/slots";
import { dayLong, dayMonth, dayNum, dayWeekday, duration } from "@/lib/format";
import { TEAM_LOOK, serviceLook } from "@/lib/look";
import { Portrait } from "@/components/look";

const PARTS: [string, (m: number) => boolean][] = [
  ["Morning", (m) => m < 12 * 60],
  ["Afternoon", (m) => m >= 12 * 60 && m < 17 * 60],
  ["Evening", (m) => m >= 17 * 60],
];

function Section({ n, title, hint, children, id, dim }: { n: number; title: string; hint?: string; children: React.ReactNode; id?: string; dim?: boolean }) {
  return (
    <section id={id} aria-labelledby={`step-${n}`} className="scroll-mt-6 border-t-2 border-ink pt-5">
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className={`text-sm font-semibold tabular-nums ${dim ? "text-faint" : "text-brand"}`}>0{n}</span>
        <h3 id={`step-${n}`} className={`text-2xl font-semibold tracking-tight ${dim ? "text-faint" : ""}`}>{title}</h3>
        {hint && <p className="text-sm text-muted sm:ml-auto">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** One line of the appointment card: a printed label and a value written on the rule. */
function CardLine({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="w-16 shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className="min-h-8 flex-1 border-b border-ink/25 pb-1 pt-2 text-right font-semibold">
        {value ? <span key={value} className="inline-block animate-ink">{value}</span> : <span className="sr-only">not chosen yet</span>}
      </dd>
    </div>
  );
}

export function BookingFlow({
  services,
  staff,
  initialService = null,
  initialStaff = null,
}: {
  services: Service[];
  staff: Staff[];
  initialService?: number | null;
  initialStaff?: number | null;
}) {
  const [serviceId, setServiceId] = useState<number | null>(initialService);
  const [focus, setFocus] = useState<number | null>(initialStaff); // show only this person's column
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [pick, setPick] = useState<{ start: number; staffId: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [state, submit, submitting] = useActionState<FormState, FormData>(bookAction, undefined);
  const timeRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const team = useMemo(() => staff.filter((s) => serviceId !== null && s.service_ids.includes(serviceId)), [staff, serviceId]);
  const columns = focus !== null && team.some((p) => p.id === focus) ? team.filter((p) => p.id === focus) : team;
  const visible = new Set(columns.map((p) => p.id));
  // a slot counts when at least one of the people on show is free then
  const open = (d: DayAvailability) => d.slots.filter((s) => s.staffIds.some((id) => visible.has(id)));
  const today = days?.find((d) => d.day === day);
  const slots = today ? open(today) : [];
  const maxSlots = Math.max(1, ...(days ?? []).map((d) => open(d).length));
  const person = pick ? staff.find((p) => p.id === pick.staffId) : undefined;
  const first = slots[0] ? { start: slots[0].start, staffId: slots[0].staffIds.find((id) => visible.has(id))! } : null;
  const stepNow = !service ? 0 : pick === null ? 1 : 2;

  // load availability whenever the service changes: one request says who is free at every time
  useEffect(() => {
    if (serviceId === null) return;
    const ctrl = new AbortController();
    setLoading(true);
    setLoadError(false);
    setPick(null);
    fetch(`/api/availability?service=${serviceId}&staff=any`, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<DayAvailability[]>) : Promise.reject(new Error(String(r.status)))))
      .then((res) => {
        setDays(res);
        setLoading(false);
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return; // a newer request replaced this one
        console.error("[availability]", err);
        setLoadError(true);
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [serviceId]);

  // keep the chosen day if it still has room for the people on show, otherwise jump to the first open one
  const firstOpenDay = days?.find((d) => open(d).length)?.day ?? null;
  const dayOk = !!days && !!day && slots.length > 0;
  useEffect(() => {
    if (days && !dayOk) setDay(firstOpenDay);
  }, [days, dayOk, firstOpenDay]);

  const scrollTo = (el: HTMLElement | null) => requestAnimationFrame(() => el?.scrollIntoView({ behavior: "smooth", block: "start" }));

  const pickService = (id: number) => {
    const firstTime = serviceId === null;
    setServiceId(id);
    if (focus !== null && !staff.find((s) => s.id === focus)?.service_ids.includes(id)) setFocus(null);
    if (firstTime) scrollTo(timeRef.current);
  };

  const pickTime = (start: number, staffId: number) => {
    setPick({ start, staffId });
    scrollTo(detailsRef.current);
  };

  const nextStep = () => scrollTo(stepNow <= 1 ? timeRef.current : detailsRef.current);

  return (
    <div className="grid items-start gap-10 pb-24 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0">
      <div className="min-w-0 space-y-14">
        {/* ---------- 1. the menu ---------- */}
        <Section n={1} title="Choose from the menu" hint="Prices include everything.">
          <ul className="divide-y divide-line border-b border-line">
            {services.map((s, i) => {
              const on = s.id === serviceId;
              const l = serviceLook(s.name, s.id);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickService(s.id)}
                    className={`group relative grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-3 px-2 py-5 text-left transition-colors sm:px-4 ${on ? "bg-mint" : "hover:bg-surface"}`}
                  >
                    <span aria-hidden className={`absolute inset-y-0 left-0 w-1 transition-colors ${on ? "bg-brand" : "bg-transparent"}`} />
                    <span className="text-sm tabular-nums text-faint">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0">
                      <span className="flex items-baseline">
                        <span className="text-lg font-semibold leading-tight sm:text-xl">{s.name}</span>
                        <span aria-hidden className="leader hidden sm:block" />
                      </span>
                      <span className="mt-1 block text-sm leading-snug text-muted">{s.description}</span>
                      <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span className="tabular-nums">{duration(s.duration_min)}</span>
                        {s.deposit_cents > 0 && <span>· {money(s.deposit_cents)} deposit online</span>}
                        {l.tag && <span className="rounded-sm border border-ink/20 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wider text-ink">{l.tag}</span>}
                      </span>
                    </span>
                    <span className="flex items-baseline gap-3">
                      <span className="text-lg font-semibold tabular-nums sm:text-xl">{money(s.price_cents)}</span>
                      <span aria-hidden className={`grid size-6 place-items-center self-center rounded-full border text-xs transition-colors ${on ? "border-brand bg-brand text-on-brand" : "border-line text-transparent group-hover:border-ink/40"}`}>
                        ✓
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>

        {/* ---------- 2. day + the book ---------- */}
        <div ref={timeRef} className="scroll-mt-6">
          <Section n={2} title="Pick a day and a chair" hint={service ? "Every open time, by who it's with." : undefined} dim={!service}>
            {!service ? (
              <p className="text-sm text-muted">Choose something from the menu first.</p>
            ) : loadError ? (
              <p role="alert" className="text-sm text-bad">Couldn&apos;t load open times. Check your connection and try again.</p>
            ) : !days ? (
              <div aria-live="polite" className="flex gap-1.5">
                <span className="sr-only">Finding open times…</span>
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className="h-[76px] w-16 shrink-0 animate-pulse rounded-md bg-surface-2" />
                ))}
              </div>
            ) : (
              <div aria-busy={loading} className={`transition-opacity duration-300 ${loading ? "opacity-40" : ""}`}>
                <div role="group" aria-label="Date" className="scroll-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-3">
                  {days.map((d) => {
                    const on = d.day === day;
                    const n = open(d).length;
                    return (
                      <button
                        key={d.day}
                        type="button"
                        disabled={!n}
                        aria-pressed={on}
                        aria-label={`${dayLong(d.day)}, ${n ? `${n} open times` : "fully booked or closed"}`}
                        onClick={() => {
                          setDay(d.day);
                          setPick(null);
                        }}
                        className={`relative flex w-16 shrink-0 flex-col items-center overflow-hidden rounded-md border pb-3 pt-2 transition-colors disabled:opacity-35 ${on ? "border-ink bg-ink text-on-ink" : "border-line bg-surface hover:border-ink/40"}`}
                      >
                        <span className={`text-[10px] font-semibold uppercase tracking-wider ${on ? "opacity-70" : "text-muted"}`}>{dayWeekday(d.day)}</span>
                        <span className="text-2xl font-semibold leading-tight tabular-nums">{dayNum(d.day)}</span>
                        <span className={`text-[10px] ${on ? "opacity-70" : "text-faint"}`}>{dayMonth(d.day)}</span>
                        {/* how open the day is */}
                        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-line/60">
                          <span className={`block h-full ${on ? "bg-[#7fd1a1]" : "bg-brand"}`} style={{ width: `${(n / maxSlots) * 100}%` }} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {day && slots.length ? (
                  <div key={`${day}-${columns.length}`} className="mt-5 animate-fade">
                    {/* the fastest route: first free time of the day */}
                    {first && (
                      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md bg-brand px-4 py-3 text-on-brand">
                        <p className="text-sm">
                          <span className="font-semibold">First free on {dayLong(day).split(",")[0]}:</span> {fmtTime12(first.start)} with {staff.find((p) => p.id === first.staffId)?.name.split(" ")[0]}
                        </p>
                        <button type="button" onClick={() => pickTime(first.start, first.staffId)} className="rounded-md bg-on-brand px-3 py-1.5 text-sm font-semibold text-brand transition-transform active:scale-95">
                          Take it
                        </button>
                      </div>
                    )}

                    <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${columns.length > 2 ? 200 : 240}px, 1fr))` }}>
                      {columns.map((p) => {
                        const mine = slots.filter((s) => s.staffIds.includes(p.id));
                        return (
                          <div key={p.id} className="bg-surface p-4">
                            <div className="mb-4 flex items-center gap-3 border-b border-line pb-4">
                              <Portrait name={p.name} color={p.color} image={TEAM_LOOK[p.name]?.image} size={40} />
                              <span className="min-w-0 leading-tight">
                                <span className="block truncate font-semibold">{p.name}</span>
                                <span className="block truncate text-xs text-muted">{p.role} · {mine.length} open</span>
                              </span>
                            </div>
                            {mine.length === 0 ? (
                              <p className="text-sm text-muted">Fully booked this day.</p>
                            ) : (
                              <div role="group" aria-label={`${p.name} times`} className="space-y-4">
                                {PARTS.map(([label, test]) => {
                                  const list = mine.filter((s) => test(s.start));
                                  if (!list.length) return null;
                                  return (
                                    <div key={label}>
                                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">{label}</p>
                                      <div className="grid grid-cols-3 gap-1.5">
                                        {list.map((s) => {
                                          const on = pick?.start === s.start && pick.staffId === p.id;
                                          return (
                                            <button
                                              key={s.start}
                                              type="button"
                                              aria-pressed={on}
                                              aria-label={`${fmtTime12(s.start)} with ${p.name}`}
                                              onClick={() => pickTime(s.start, p.id)}
                                              className={`rounded-md border py-2 text-[13px] tabular-nums transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${on ? "border-brand bg-brand font-semibold text-on-brand" : "border-line hover:border-brand hover:bg-mint"}`}
                                            >
                                              {fmtTime12(s.start).replace(/ (AM|PM)$/, "")}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {columns.length < team.length && (
                      <button type="button" onClick={() => setFocus(null)} className="mt-3 text-sm font-medium text-brand underline-offset-4 hover:underline">
                        Showing {columns[0]?.name.split(" ")[0]} only. Show everyone →
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-muted">No open times in the next few weeks. Try another service.</p>
                )}
              </div>
            )}
          </Section>
        </div>

        {/* ---------- 3. details ---------- */}
        <div ref={detailsRef} className="scroll-mt-6">
          <Section n={3} title="Your details" hint={pick ? "We only use these for your booking." : undefined} dim={!pick}>
            {!pick || !service || !day ? (
              <p className="text-sm text-muted">Pick a time first.</p>
            ) : (
              <form action={submit} className="grid animate-rise gap-4 sm:grid-cols-2">
                <input type="hidden" name="serviceId" value={service.id} />
                <input type="hidden" name="staffId" value={pick.staffId} />
                <input type="hidden" name="day" value={day} />
                <input type="hidden" name="start" value={pick.start} />
                <div>
                  <label htmlFor="name" className="label">Full name</label>
                  <input id="name" name="name" required minLength={2} maxLength={80} autoComplete="name" className="field" />
                </div>
                <div>
                  <label htmlFor="email" className="label">Email</label>
                  <input id="email" name="email" type="email" required maxLength={120} autoComplete="email" className="field" />
                </div>
                <div>
                  <label htmlFor="phone" className="label">Phone <span className="text-faint">(optional)</span></label>
                  <input id="phone" name="phone" type="tel" maxLength={30} autoComplete="tel" className="field" />
                </div>
                <div>
                  <label htmlFor="note" className="label">Note for us <span className="text-faint">(optional)</span></label>
                  <input id="note" name="note" maxLength={500} placeholder="e.g. first visit" className="field" />
                </div>
                {state?.error && (
                  <p role="alert" className="rounded-md border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad sm:col-span-2">
                    {state.error}
                  </p>
                )}
                <div className="flex flex-col gap-3 pt-2 sm:col-span-2 sm:flex-row sm:items-center sm:gap-5">
                  <button type="submit" disabled={submitting} className="btn-brand py-3.5 sm:px-8">
                    {submitting
                      ? "Booking…"
                      : service.deposit_cents > 0
                        ? `Continue to payment · ${money(service.deposit_cents)} deposit`
                        : `Confirm booking · ${money(service.price_cents)}`}
                  </button>
                  <p className="text-xs leading-relaxed text-muted">
                    {service.deposit_cents > 0
                      ? `We hold your time for 30 minutes while you pay. The rest (${money(service.price_cents - service.deposit_cents)}) is due at the studio. Cancel up to 2 hours before for a full refund.`
                      : "Pay at the studio. Free cancellation up to 2 hours before."}
                  </p>
                </div>
              </form>
            )}
          </Section>
        </div>
      </div>

      {/* ---------- the appointment card, filling in as you go ---------- */}
      <aside aria-label="Your booking" className="hidden lg:sticky lg:top-6 lg:block">
        <div className="overflow-hidden rounded-lg border border-ink/15 bg-surface shadow-[0_1px_0_rgb(0_0_0/0.04),0_24px_48px_-28px_rgb(0_0_0/0.35)]">
          <div className="flex items-center justify-between bg-brand px-5 py-3 text-on-brand">
            <span className="sign text-2xl">Lumen Studio</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-80">Appointment card</span>
          </div>
          <dl className="space-y-3 px-5 pb-5 pt-5 text-sm">
            <CardLine label="For" value={service?.name ?? null} />
            <CardLine label="With" value={service ? (person?.name ?? "First free chair") : null} />
            <CardLine label="Date" value={day && pick ? dayLong(day) : null} />
            <CardLine label="Time" value={pick && service ? `${fmtTime12(pick.start)} · ${duration(service.duration_min)}` : null} />
          </dl>
          <div className="border-t-2 border-dashed border-line px-5 pb-5 pt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">Total</span>
              <span className="text-3xl font-semibold tabular-nums">{service ? money(service.price_cents) : "—"}</span>
            </div>
            {service && service.deposit_cents > 0 && (
              <p className="mt-1 flex justify-between text-sm">
                <span className="text-muted">Due now (deposit)</span>
                <span className="font-semibold text-brand">{money(service.deposit_cents)}</span>
              </p>
            )}
          </div>
        </div>
        <ul className="mt-4 space-y-1.5 px-1 text-xs text-muted">
          <li>Confirmed by email the moment you book.</li>
          <li>A reminder the day before.</li>
          <li>Free cancellation up to 2 hours before.</li>
        </ul>
      </aside>

      {/* mobile: the booking so far, always one tap from the next step */}
      {service && (
        <div data-bookbar className="fixed inset-x-3 bottom-3 z-40 flex animate-rise items-center gap-3 rounded-lg bg-ink p-2.5 pl-4 text-on-ink shadow-2xl lg:hidden">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: serviceLook(service.name, service.id).swatch }} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold">{service.name}</span>
            <span className="block truncate text-xs opacity-70">
              {day && pick ? `${dayWeekday(day)} ${dayNum(day)} · ${fmtTime12(pick.start)} · ${person?.name.split(" ")[0]}` : "Pick a time"} · {money(service.price_cents)}
            </span>
          </span>
          <button type="button" onClick={nextStep} className="rounded-md bg-on-ink px-4 py-2.5 text-sm font-semibold text-ink">
            {stepNow < 2 ? "Pick time" : "Details"}
          </button>
        </div>
      )}
    </div>
  );
}
