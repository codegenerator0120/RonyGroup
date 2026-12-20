"use client";

import { useActionState } from "react";
import { saveBotSettingsAction, type BotFormState } from "@/app/dashboard/bot/actions";
import type { BotSettings } from "@/bot/store";

export function BotSettingsForm({ settings }: { settings: BotSettings }) {
  const [state, action, pending] = useActionState<BotFormState, FormData>(saveBotSettingsAction, undefined);
  return (
    <form action={action} className="panel space-y-6 p-6">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="enabled" defaultChecked={settings.enabled} className="peer sr-only" />
        <span aria-hidden className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-surface-2 ring-1 ring-line transition-colors peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-ink after:transition-transform peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
        <span>
          <span className="block text-sm font-medium">RonyBot is on</span>
          <span className="block text-xs text-muted">When off, the booking page shows a plain “Book online” button instead of the chat.</span>
        </span>
      </label>
      <div>
        <label htmlFor="greeting" className="label">Greeting</label>
        <textarea id="greeting" name="greeting" rows={2} defaultValue={settings.greeting} className="field resize-y" />
        <p className="mt-1.5 text-xs text-faint">The first message customers see when they open the chat.</p>
      </div>
      <div>
        <label htmlFor="faq" className="label">FAQ notes</label>
        <textarea id="faq" name="faq" rows={9} defaultValue={settings.faq} className="field resize-y font-mono text-[13px] leading-relaxed" />
        <p className="mt-1.5 text-xs text-faint">
          Anything RonyBot may tell customers: parking, lateness, products, kids, accessibility. One topic per line works well.
          It never makes up answers that aren&apos;t here or in your services, hours and team.
        </p>
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="btn-brand">{pending ? "Saving…" : "Save settings"}</button>
        {state?.ok && <p role="status" className="text-sm text-ok">{state.ok}</p>}
        {state?.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      </div>
    </form>
  );
}
