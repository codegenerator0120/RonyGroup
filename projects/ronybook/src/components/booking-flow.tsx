"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { bookAction, type FormState } from "@/app/actions";
import type { DayAvailability, Service, Staff } from "@/lib/data";
import { money } from "@/lib/business";
import { fmtTime12 } from "@/lib/slots";
import { dayLong, dayMonth, dayNum, dayWeekday, duration } from "@/lib/format";
import { TEAM_LOOK, serviceLook } from "@/lib/look";
import { Art, Portrait } from "@/components/look";

type Who = number | "any";

const STEPS = ["Service", "Specialist", "Time", "Details"] as const;

function Step({ n, title, hint, done, active, children, id }: { n: number; title: string; hint?: string; done?: boolean; active?: boolean; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} aria-labelledby={`step-${n}`} className={`scroll-mt-6 rounded-3xl border p-5 transition-colors duration-500 sm:p-7 ${active ? "border-brand/25 bg-surface" : "border-line bg-surface/60"}`}>
      <div className="mb-6 flex items-baseline gap-4">
        <span className={`font-display text-sm tabular-nums transition-colors ${done ? "text-brand" : "text-faint"}`}>{done ? "✓" : `0${n}`}</span>
        <div>
          <h3 id={`step-${n}`} className="font-display text-2xl tracking-tight">{title}</h3>
          {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

const PARTS: [string, (m: number) => boolean][] = [
  ["Morning", (m) => m < 12 * 60],
  ["Afternoon", (m) => m >= 12 * 60 && m < 17 * 60],
  ["Evening", (m) => m >= 17 * 60],
];

function CheckBadge() {
  return (
    <span aria-hidden className="grid size-6 animate-pop place-items-center rounded-full bg-brand text-on-brand shadow-lg">
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3.5 8.5 3 3 6-7" />
      </svg>
    </span>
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
  const [who, setWho] = useState<Who>(initialStaff ?? "any");
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [state, submit, submitting] = useActionState<FormState, FormData>(bookAction, undefined);
  const timeRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const whoRef = useRef<HTMLDivElement>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const team = useMemo(() => staff.filter((s) => serviceId !== null && s.service_ids.includes(serviceId)), [staff, serviceId]);
  const person = typeof who === "number" ? staff.find((s) => s.id === who) : undefined;
  const slots = days?.find((d) => d.day === day)?.slots ?? [];
  const maxSlots = Math.max(1, ...(days ?? []).map((d) => d.slots.length));
  const stepNow: number = !service ? 0 : start === null ? 2 : 3; // "anyone" is a fine default, so a chosen service moves straight on to time
  const look = service ? serviceLook(service.name, service.id) : null;

  // load availability whenever the service or person changes
  useEffect(() => {
    if (serviceId === null) return;
    const ctrl = new AbortController();
    setLoading(true);
    setLoadError(false);
    setStart(null);
    fetch(`/api/availability?service=${serviceId}&staff=${who}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<DayAvailability[]>) : Promise.reject(new Error(String(r.status)))))
      .then((res) => {
        setDays(res);
        // keep the chosen day if it still has room, otherwise jump to the first open one
        setDay((current) => (current && res.some((d) => d.day === current && d.slots.length) ? current : (res.find((d) => d.slots.length)?.day ?? null)));
        setLoading(false);
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return; // a newer request replaced this one
        console.error("[availability]", err);
        setLoadError(true);
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [serviceId, who]);

  const scrollTo = (el: HTMLElement | null) => requestAnimationFrame(() => el?.scrollIntoView({ behavior: "smooth", block: "start" }));

  const pickService = (id: number) => {
    const first = serviceId === null;
    setServiceId(id);
    // keep the chosen person only if they offer the new service
    if (typeof who === "number" && !staff.find((s) => s.id === who)?.service_ids.includes(id)) setWho("any");
    if (first) scrollTo(whoRef.current);
  };

  const pickTime = (t: number) => {
    setStart(t);
    scrollTo(detailsRef.current);
  };

  const nextStep = () => scrollTo([null, whoRef.current, timeRef.current, detailsRef.current][Math.max(1, stepNow)] ?? null);

  return (
    <div className="grid items-start gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_360px] lg:pb-0">
      {/* min-w-0: the wide date strip must scroll inside its card, not stretch the page */}
      <div className="min-w-0 space-y-4">
        {/* progress rail */}
        <ol aria-label="Booking progress" className="grid grid-cols-4 gap-2">
          {STEPS.map((label, i) => (
            <li key={label} className="min-w-0">
              <span className="block h-1 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-brand transition-[width] duration-700 ease-[var(--ease-out-soft)]" style={{ width: i < stepNow ? "100%" : i === stepNow ? "35%" : "0%" }} />
              </span>
              <span className={`mt-2 block truncate text-xs ${i <= stepNow ? "text-ink" : "text-faint"}`} aria-current={i === stepNow ? "step" : undefined}>
                {label}
              </span>
            </li>
          ))}
        </ol>

        <Step n={1} title="Choose a service" hint="Prices include everything. No surprises at the desk." done={!!service} active={stepNow === 0}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.map((s) => {
              const on = s.id === serviceId;
              const l = serviceLook(s.name, s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickService(s.id)}
                  className={`group relative overflow-hidden rounded-2xl border text-left transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 ${on ? "border-brand shadow-[0_0_0_1px_var(--color-brand),0_20px_50px_-20px_var(--color-brand)]" : "border-line hover:border-ink/20"}`}
                >
                  <Art seed={s.name} palette={l.palette} image={l.image} className="h-28 transition-transform duration-700 group-hover:scale-[1.04]" />
                  <span className="absolute left-3 top-3 flex gap-1.5">
                    {l.tag && <span className="rounded-full bg-paper/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink backdrop-blur">{l.tag}</span>}
                  </span>
                  <span className="absolute right-3 top-3">{on && <CheckBadge />}</span>
                  <span className="block p-4">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-display text-lg leading-tight">{s.name}</span>
                      <span className="font-medium tabular-nums">{money(s.price_cents)}</span>
                    </span>
                    <span className="mt-1.5 block text-sm leading-snug text-muted">{s.description}</span>
                    <span className="mt-3 flex flex-wrap items-center gap-2 text-xs text-faint">
                      <span>{duration(s.duration_min)}</span>
                      {s.deposit_cents > 0 && <span className="rounded-full border border-brand/30 px-2 py-0.5 text-brand">{money(s.deposit_cents)} deposit online</span>}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Step>

        <div ref={whoRef} className="scroll-mt-6">
          <Step n={2} title="With whom?" hint={service ? "Choose a favourite, or let us find the first free hands." : undefined} done={!!service} active={stepNow === 1}>
            {!service ? (
              <p className="text-sm text-muted">Pick a service first.</p>
            ) : (
              <div className="grid animate-rise grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
                {[{ id: "any" as const, name: "Anyone available", role: "Fastest to book", color: "#e8c48c" }, ...team].map((p) => {
                  const on = who === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setWho(p.id)}
                      className={`relative flex items-center gap-3 rounded-2xl border p-3 text-left transition-[border-color,background-color] duration-300 ${on ? "border-brand bg-brand/[0.07]" : "border-line hover:border-ink/20"}`}
                    >
                      {p.id === "any" ? (
                        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full border border-brand/40 bg-brand/10 text-lg text-brand">✦</span>
                      ) : (
                        <Portrait name={p.name} color={p.color} image={TEAM_LOOK[p.name]?.image} size={48} />
                      )}
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block truncate text-xs text-muted">{p.role}</span>
                      </span>
                      {on && <span className="ml-auto"><CheckBadge /></span>}
                    </button>
                  );
                })}
              </div>
            )}
          </Step>
        </div>

        <div ref={timeRef} className="scroll-mt-6">
          <Step n={3} title="Pick a time" hint={service ? "Bars show how open each day is." : undefined} done={start !== null} active={stepNow === 2}>
            {!service ? (
              <p className="text-sm text-muted">Pick a service first.</p>
            ) : loadError ? (
              <p role="alert" className="text-sm text-bad">Couldn&apos;t load open times. Check your connection and try again.</p>
            ) : !days ? (
              <div aria-live="polite" className="flex gap-2">
                <span className="sr-only">Finding open times…</span>
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i} className="h-[84px] w-[4.5rem] shrink-0 animate-pulse rounded-2xl bg-surface-2" />
                ))}
              </div>
            ) : (
              <div aria-busy={loading} className={`transition-opacity duration-300 ${loading ? "opacity-40" : ""}`}>
                <div role="group" aria-label="Date" className="scroll-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-3">
                  {days.map((d) => {
                    const on = d.day === day;
                    const n = d.slots.length;
                    const fill = n / maxSlots;
                    return (
                      <button
                        key={d.day}
                        type="button"
                        disabled={!n}
                        aria-pressed={on}
                        aria-label={`${dayLong(d.day)}, ${n ? `${n} open times` : "fully booked or closed"}`}
                        onClick={() => {
                          setDay(d.day);
                          setStart(null);
                        }}
                        className={`flex w-[4.5rem] shrink-0 flex-col items-center rounded-2xl border pb-2.5 pt-3 transition-[background-color,border-color,color] duration-300 disabled:opacity-30 ${on ? "border-brand bg-brand text-on-brand" : "border-line hover:border-ink/25"}`}
                      >
                        <span className={`text-[11px] uppercase tracking-wider ${on ? "opacity-70" : "text-muted"}`}>{dayWeekday(d.day)}</span>
                        <span className="font-display text-2xl leading-tight">{dayNum(d.day)}</span>
                        <span className={`text-[10px] ${on ? "opacity-70" : "text-faint"}`}>{dayMonth(d.day)}</span>
                        <span aria-hidden className="mt-2 flex h-1 w-8 gap-0.5">
                          {[0.05, 0.4, 0.75].map((t) => (
                            <span key={t} className={`flex-1 rounded-full ${fill > t ? (on ? "bg-on-brand/70" : "bg-brand") : on ? "bg-on-brand/20" : "bg-line"}`} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {day ? (
                  <div key={day} className="mt-5 animate-fade space-y-5">
                    <p className="text-sm text-muted">
                      <span className="font-medium text-ink">{dayLong(day)}</span> · {slots.length} open time{slots.length === 1 ? "" : "s"}
                      {person ? ` with ${person.name.split(" ")[0]}` : ""}
                    </p>
                    {PARTS.map(([label, test]) => {
                      const list = slots.filter((s) => test(s.start));
                      if (!list.length) return null;
                      return (
                        <div key={label}>
                          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">{label}</p>
                          <div role="group" aria-label={`${label} times`} className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
                            {list.map((s) => (
                              <button
                                key={s.start}
                                type="button"
                                aria-pressed={start === s.start}
                                onClick={() => pickTime(s.start)}
                                className={`rounded-xl border py-2.5 text-sm tabular-nums transition-[background-color,border-color,color,transform] duration-200 active:scale-95 ${start === s.start ? "border-brand bg-brand font-semibold text-on-brand" : "border-line hover:border-brand hover:text-brand"}`}
                              >
                                {fmtTime12(s.start)}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-muted">No open times in the next few weeks. Try someone else.</p>
                )}
              </div>
            )}
          </Step>
        </div>

        <div ref={detailsRef} className="scroll-mt-6">
          <Step n={4} title="Your details" hint={start !== null ? "We only use these for your booking." : undefined} active={stepNow === 3}>
            {start === null || !service || !day ? (
              <p className="text-sm text-muted">Pick a time first.</p>
            ) : (
              <form action={submit} className="grid animate-rise gap-4 sm:grid-cols-2">
                <input type="hidden" name="serviceId" value={service.id} />
                <input type="hidden" name="staffId" value={who} />
                <input type="hidden" name="day" value={day} />
                <input type="hidden" name="start" value={start} />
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
                  <p role="alert" className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad sm:col-span-2">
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
          </Step>
        </div>
      </div>

      {/* the ticket: your booking taking shape */}
      <aside aria-label="Your booking" className="hidden overflow-hidden rounded-3xl border border-line bg-surface lg:sticky lg:top-6 lg:block">
        <div className="relative">
          {look ? (
            <Art key={service!.id} seed={service!.name} palette={look.palette} image={look.image} className="h-36 animate-fade" />
          ) : (
            <div className="grain relative h-36 bg-[radial-gradient(80%_100%_at_30%_0%,color-mix(in_oklab,var(--color-brand)_30%,transparent),transparent)]" />
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-surface via-surface/60 to-transparent px-6 pb-4 pt-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">Your booking</p>
            <p className="mt-1 font-display text-2xl leading-tight">{service?.name ?? "Choose a service"}</p>
          </div>
        </div>
        <dl className="space-y-3.5 px-6 pb-6 pt-3 text-sm">
          {[
            ["With", service ? (person?.name ?? "Anyone available") : "—"],
            ["Date", day && start !== null ? dayLong(day) : "—"],
            ["Time", start !== null ? fmtTime12(start) : "—"],
            ["Duration", service ? duration(service.duration_min) : "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="ticket-notch border-t border-dashed border-line" />
        <div className="px-6 pb-6 pt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">Total</span>
            <span className="font-display text-3xl tabular-nums">{service ? money(service.price_cents) : "—"}</span>
          </div>
          {service && service.deposit_cents > 0 && (
            <p className="mt-2 flex justify-between text-sm">
              <span className="text-muted">Due now (deposit)</span>
              <span className="font-medium text-brand">{money(service.deposit_cents)}</span>
            </p>
          )}
          <ul className="mt-5 space-y-2 text-xs text-muted">
            <li className="flex gap-2"><span className="text-brand">✦</span> Instant confirmation by email</li>
            <li className="flex gap-2"><span className="text-brand">✦</span> Reminder the day before</li>
            <li className="flex gap-2"><span className="text-brand">✦</span> Free cancellation up to 2 hours before</li>
          </ul>
        </div>
      </aside>

      {/* mobile: the booking so far, always one tap from the next step */}
      {service && (
        <div data-bookbar className="fixed inset-x-3 bottom-3 z-40 flex animate-rise items-center gap-3 rounded-2xl border border-line bg-surface/90 p-2.5 pl-3 shadow-2xl backdrop-blur-lg lg:hidden">
          {look && <Art seed={service.name} palette={look.palette} image={look.image} className="size-11 shrink-0 rounded-xl" />}
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-medium">{service.name}</span>
            <span className="block truncate text-xs text-muted">
              {day && start !== null ? `${dayWeekday(day)} ${dayNum(day)} · ${fmtTime12(start)}` : (person?.name ?? "Anyone available")} · {money(service.price_cents)}
            </span>
          </span>
          {stepNow < 3 && (
            <button type="button" onClick={nextStep} className="btn-brand px-4 py-2.5">
              {stepNow === 2 && start === null ? "Pick time" : "Next"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
