"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { bookAction, type FormState } from "@/app/actions";
import type { DayAvailability, Service, Staff } from "@/lib/data";
import { money } from "@/lib/business";
import { fmtTime12 } from "@/lib/slots";
import { dayLong, dayMonth, dayNum, dayWeekday, duration, initials } from "@/lib/format";

type Who = number | "any";

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="panel p-5 sm:p-6">
      <h2 id={`step-${n}`} className="mb-4 flex items-center gap-3 font-medium">
        <span
          className={`grid size-7 place-items-center rounded-full text-xs font-semibold transition-colors ${done ? "bg-brand text-white" : "bg-paper text-muted"}`}
        >
          {done ? "✓" : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white"
      style={{ width: size, height: size, background: color }}
    >
      {initials(name)}
    </span>
  );
}

const PARTS: [string, (m: number) => boolean][] = [
  ["Morning", (m) => m < 12 * 60],
  ["Afternoon", (m) => m >= 12 * 60 && m < 17 * 60],
  ["Evening", (m) => m >= 17 * 60],
];

export function BookingFlow({ services, staff }: { services: Service[]; staff: Staff[] }) {
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [who, setWho] = useState<Who>("any");
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [state, submit, submitting] = useActionState<FormState, FormData>(bookAction, undefined);
  const detailsRef = useRef<HTMLDivElement>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const team = useMemo(() => staff.filter((s) => serviceId !== null && s.service_ids.includes(serviceId)), [staff, serviceId]);
  const person = typeof who === "number" ? staff.find((s) => s.id === who) : undefined;
  const slots = days?.find((d) => d.day === day)?.slots ?? [];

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

  const pickService = (id: number) => {
    setServiceId(id);
    // keep the chosen person only if they offer the new service
    if (typeof who === "number" && !staff.find((s) => s.id === who)?.service_ids.includes(id)) setWho("any");
  };

  const pickTime = (t: number) => {
    setStart(t);
    requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* min-w-0: the wide date strip must scroll inside its card, not stretch the page */}
      <div className="min-w-0 space-y-4">
        <Step n={1} title="Choose a service" done={!!service}>
          <div className="grid gap-2 sm:grid-cols-2">
            {services.map((s) => {
              const on = s.id === serviceId;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickService(s.id)}
                  className={`rounded-xl border p-4 text-left transition-[border-color,box-shadow,background-color] duration-200 ${on ? "border-brand bg-brand/[0.04] shadow-[0_0_0_3px] shadow-brand/15" : "border-line hover:border-ink/25"}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-sm font-medium tabular-nums">{money(s.price_cents)}</span>
                  </span>
                  <span className="mt-1 block text-sm leading-snug text-muted">{s.description}</span>
                  <span className="mt-2 block text-xs text-faint">
                    {duration(s.duration_min)}
                    {s.deposit_cents > 0 && <span className="text-brand-ink"> · {money(s.deposit_cents)} deposit online</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </Step>

        <Step n={2} title="With whom?" done={!!service}>
          {!service ? (
            <p className="text-sm text-muted">Pick a service first.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {[{ id: "any" as const, name: "Anyone available", role: "Fastest to book", color: "#16171c" }, ...team].map((p) => {
                const on = who === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setWho(p.id)}
                    className={`flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-left transition-colors duration-200 ${on ? "border-brand bg-brand/[0.05]" : "border-line hover:border-ink/25"}`}
                  >
                    {p.id === "any" ? (
                      <span aria-hidden className="grid size-8 place-items-center rounded-full bg-paper text-sm">✦</span>
                    ) : (
                      <Avatar name={p.name} color={p.color} />
                    )}
                    <span className="leading-tight">
                      <span className="block text-sm font-medium">{p.name}</span>
                      <span className="block text-xs text-muted">{p.role}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Step>

        <Step n={3} title="Pick a time" done={start !== null}>
          {!service ? (
            <p className="text-sm text-muted">Pick a service first.</p>
          ) : loadError ? (
            <p role="alert" className="text-sm text-bad">Couldn&apos;t load open times. Check your connection and try again.</p>
          ) : !days ? (
            <p className="text-sm text-muted" aria-live="polite">Finding open times…</p>
          ) : (
            <div aria-busy={loading} className={`transition-opacity duration-200 ${loading ? "opacity-50" : ""}`}>
              <div role="group" aria-label="Date" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
                {days.map((d) => {
                  const on = d.day === day;
                  const n = d.slots.length;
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
                      className={`flex w-16 shrink-0 flex-col items-center rounded-xl border py-2.5 transition-colors duration-200 disabled:opacity-35 ${on ? "border-ink bg-ink text-white" : "border-line hover:border-ink/25"}`}
                    >
                      <span className={`text-[11px] ${on ? "text-white/70" : "text-muted"}`}>{dayWeekday(d.day)}</span>
                      <span className="font-display text-xl leading-tight">{dayNum(d.day)}</span>
                      <span className={`text-[10px] ${on ? "text-white/70" : "text-faint"}`}>{n ? dayMonth(d.day) : "—"}</span>
                    </button>
                  );
                })}
              </div>

              {day ? (
                <div className="mt-4 space-y-4">
                  <p className="text-sm font-medium">{dayLong(day)}</p>
                  {PARTS.map(([label, test]) => {
                    const list = slots.filter((s) => test(s.start));
                    if (!list.length) return null;
                    return (
                      <div key={label}>
                        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">{label}</p>
                        <div role="group" aria-label={`${label} times`} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                          {list.map((s) => (
                            <button
                              key={s.start}
                              type="button"
                              aria-pressed={start === s.start}
                              onClick={() => pickTime(s.start)}
                              className={`rounded-lg border py-2 text-sm tabular-nums transition-colors duration-150 ${start === s.start ? "border-brand bg-brand text-white" : "border-line hover:border-brand hover:text-brand-ink"}`}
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

        <div ref={detailsRef} className="scroll-mt-6">
          <Step n={4} title="Your details">
            {start === null || !service || !day ? (
              <p className="text-sm text-muted">Pick a time first.</p>
            ) : (
              <form action={submit} className="grid gap-4 sm:grid-cols-2">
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
                  <p role="alert" className="rounded-xl bg-bad/8 px-4 py-3 text-sm text-bad sm:col-span-2">
                    {state.error}
                  </p>
                )}
                <div className="sm:col-span-2">
                  <button type="submit" disabled={submitting} className="btn w-full py-3 sm:w-auto sm:px-8">
                    {submitting
                      ? "Booking…"
                      : service.deposit_cents > 0
                        ? `Continue to payment · ${money(service.deposit_cents)} deposit`
                        : `Confirm booking · ${money(service.price_cents)}`}
                  </button>
                  <p className="mt-2 text-xs text-muted">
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

      <aside aria-label="Your booking" className="panel p-5 lg:sticky lg:top-6">
        <p className="text-xs font-medium uppercase tracking-wider text-faint">Your booking</p>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Service</dt>
            <dd className="text-right font-medium">{service?.name ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">With</dt>
            <dd className="text-right font-medium">{service ? (person?.name ?? "Anyone available") : "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">When</dt>
            <dd className="text-right font-medium">{day && start !== null ? `${dayLong(day)}, ${fmtTime12(start)}` : "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Duration</dt>
            <dd className="text-right font-medium">{service ? duration(service.duration_min) : "—"}</dd>
          </div>
        </dl>
        <div className="mt-5 flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-sm text-muted">Total</span>
          <span className="font-display text-2xl">{service ? money(service.price_cents) : "—"}</span>
        </div>
        {service && service.deposit_cents > 0 && (
          <p className="mt-2 flex justify-between text-sm">
            <span className="text-muted">Due now (deposit)</span>
            <span className="font-medium text-brand-ink">{money(service.deposit_cents)}</span>
          </p>
        )}
      </aside>
    </div>
  );
}
