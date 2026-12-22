"use client";

import { useActionState, useEffect, useState } from "react";
import { joinAction, updateMeAction } from "@/app/actions";

const ZONES = [
  "America/Los_Angeles", "America/Denver", "America/Chicago", "America/Toronto", "America/New_York", "America/Sao_Paulo",
  "Europe/London", "Europe/Lisbon", "Europe/Paris", "Europe/Berlin", "Europe/Kyiv", "Europe/Istanbul",
  "Africa/Lagos", "Africa/Nairobi", "Asia/Dubai", "Asia/Kolkata", "Asia/Bangkok", "Asia/Singapore",
  "Asia/Shanghai", "Asia/Seoul", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland", "UTC",
];

function ZoneSelect({ value }: { value?: string }) {
  const [tz, setTz] = useState(value ?? "UTC");
  useEffect(() => {
    if (!value) setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, [value]);
  const zones = ZONES.includes(tz) ? ZONES : [tz, ...ZONES];
  return (
    <select id="tz" name="tz" value={tz} onChange={(e) => setTz(e.target.value)} className="field">
      {zones.map((z) => (
        <option key={z} value={z}>{z.replace(/_/g, " ").replace("/", " / ")}</option>
      ))}
    </select>
  );
}

export function JoinForm({ needsCode }: { needsCode: boolean }) {
  const [state, action, pending] = useActionState(joinAction, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="name" className="label">What should the team call you?</label>
        <input id="name" name="name" required minLength={2} maxLength={40} autoComplete="name" autoFocus placeholder="Sam Rivera" className="field" />
      </div>
      <div>
        <label htmlFor="role" className="label">Your role <span className="font-normal text-faint">(optional)</span></label>
        <input id="role" name="role" maxLength={40} placeholder="Frontend engineer" className="field" />
      </div>
      <div>
        <label htmlFor="tz" className="label">Your time zone</label>
        <ZoneSelect />
      </div>
      {needsCode && (
        <div>
          <label htmlFor="code" className="label">Team code</label>
          <input id="code" name="code" required autoComplete="off" className="field" />
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full py-3 text-[15px]">{pending ? "Joining…" : "Join the team"}</button>
      {state?.error && <p role="alert" className="text-sm font-medium text-accent-ink">{state.error}</p>}
    </form>
  );
}

export function MeForm({ name, role, tz }: { name: string; role: string; tz: string }) {
  const [state, action, pending] = useActionState(updateMeAction, null);
  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" required minLength={2} maxLength={40} defaultValue={name} className="field" />
      </div>
      <div>
        <label htmlFor="role" className="label">Role</label>
        <input id="role" name="role" maxLength={40} defaultValue={role} className="field" />
      </div>
      <div>
        <label htmlFor="tz" className="label">Time zone</label>
        <ZoneSelect value={tz} />
        <p className="mt-1 text-xs text-muted">Your check-in belongs to your own local day.</p>
      </div>
      <button type="submit" disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save"}</button>
      {state?.error && <p role="alert" className="text-sm font-medium text-accent-ink">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm font-medium text-done">{state.ok}</p>}
    </form>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? "Copied" : "Copy as text"}
    </button>
  );
}
