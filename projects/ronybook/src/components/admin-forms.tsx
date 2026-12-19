"use client";

import { useActionState, useState } from "react";
import { saveServiceAction, saveStaffAction, type FormState } from "@/app/actions";
import type { Service, Staff } from "@/lib/data";
import { WEEKDAYS } from "@/lib/business";
import { fmtTime } from "@/lib/slots";
import { initials } from "@/lib/format";

function Feedback({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={`text-sm ${state.error ? "text-bad" : "text-ok"}`}>
      {state.error ?? state.ok}
    </p>
  );
}

function Toggle({ name, defaultChecked, label }: { name: string; defaultChecked: boolean; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span aria-hidden className="relative h-5 w-9 rounded-full bg-line transition-colors peer-checked:bg-ok peer-focus-visible:outline-2 peer-focus-visible:outline-brand after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4" />
      {label}
    </label>
  );
}

export function ServiceForm({ service }: { service?: Service }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(saveServiceAction, undefined);
  const key = service?.id ?? "new";
  return (
    <form action={submit} className="panel grid gap-4 p-5 sm:grid-cols-[2fr_1fr_1fr_1fr]">
      {service && <input type="hidden" name="id" value={service.id} />}
      <div>
        <label htmlFor={`name-${key}`} className="label">Name</label>
        <input id={`name-${key}`} name="name" required minLength={2} maxLength={80} defaultValue={service?.name} className="field" />
      </div>
      <div>
        <label htmlFor={`dur-${key}`} className="label">Duration (min)</label>
        <input id={`dur-${key}`} name="duration" type="number" required min={5} max={480} step={5} defaultValue={service?.duration_min ?? 30} className="field" />
      </div>
      <div>
        <label htmlFor={`price-${key}`} className="label">Price ($)</label>
        <input id={`price-${key}`} name="price" type="number" required min={0} step="0.01" defaultValue={service ? service.price_cents / 100 : ""} className="field" />
      </div>
      <div>
        <label htmlFor={`dep-${key}`} className="label">Deposit online ($)</label>
        <input id={`dep-${key}`} name="deposit" type="number" min={0} step="0.01" defaultValue={service ? service.deposit_cents / 100 : 0} className="field" />
      </div>
      <div className="sm:col-span-4">
        <label htmlFor={`desc-${key}`} className="label">Description</label>
        <input id={`desc-${key}`} name="description" maxLength={300} defaultValue={service?.description} className="field" />
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-4">
        <Toggle name="active" defaultChecked={service?.active ?? true} label="Bookable online" />
        <div className="ml-auto flex items-center gap-3">
          <Feedback state={state} />
          <button type="submit" disabled={pending} className="btn py-2">
            {pending ? "Saving…" : service ? "Save" : "Add service"}
          </button>
        </div>
      </div>
    </form>
  );
}

const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function StaffForm({ person, services }: { person?: Staff; services: Service[] }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(saveStaffAction, undefined);
  const key = person?.id ?? "new";
  const [color, setColor] = useState(person?.color ?? "#4F7CFF");
  const [name, setName] = useState(person?.name ?? "");
  return (
    <form action={submit} className="panel p-5">
      {person && <input type="hidden" name="id" value={person.id} />}
      <div className="flex flex-wrap items-end gap-4">
        <span aria-hidden className="grid size-11 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: color }}>
          {initials(name || "?")}
        </span>
        <div className="min-w-48 flex-1">
          <label htmlFor={`sn-${key}`} className="label">Name</label>
          <input id={`sn-${key}`} name="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="field" />
        </div>
        <div className="min-w-40 flex-1">
          <label htmlFor={`sr-${key}`} className="label">Role</label>
          <input id={`sr-${key}`} name="role" maxLength={80} defaultValue={person?.role} placeholder="e.g. Stylist" className="field" />
        </div>
        <div>
          <label htmlFor={`sc-${key}`} className="label">Color</label>
          <input id={`sc-${key}`} name="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-[42px] w-14 cursor-pointer rounded-xl border border-line bg-surface p-1" />
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <fieldset>
          <legend className="label">Services</legend>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <label key={s.id} className="cursor-pointer">
                <input type="checkbox" name="services" value={s.id} defaultChecked={person?.service_ids.includes(s.id)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-line px-3 py-1.5 text-sm text-muted transition-colors peer-checked:border-brand peer-checked:bg-brand/[0.06] peer-checked:text-brand-ink peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                  {s.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">Working hours</legend>
          <div className="space-y-1.5">
            {ORDER.map((wd) => {
              const h = person?.hours.find((x) => x.weekday === wd);
              return (
                <div key={wd} className="grid grid-cols-[110px_1fr_auto_1fr] items-center gap-2 text-sm">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input type="checkbox" name={`on-${wd}`} defaultChecked={!!h} className="size-4 accent-[#4f7cff]" />
                    {WEEKDAYS[wd].slice(0, 3)}
                  </label>
                  <input aria-label={`${WEEKDAYS[wd]} start`} type="time" name={`from-${wd}`} step={900} defaultValue={fmtTime(h?.start_min ?? 540)} className="field py-1.5" />
                  <span className="text-faint">–</span>
                  <input aria-label={`${WEEKDAYS[wd]} end`} type="time" name={`to-${wd}`} step={900} defaultValue={fmtTime(h?.end_min ?? 1020)} className="field py-1.5" />
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4">
        <Toggle name="active" defaultChecked={person?.active ?? true} label="Takes bookings" />
        <div className="ml-auto flex items-center gap-3">
          <Feedback state={state} />
          <button type="submit" disabled={pending} className="btn py-2">
            {pending ? "Saving…" : person ? "Save" : "Add team member"}
          </button>
        </div>
      </div>
    </form>
  );
}
