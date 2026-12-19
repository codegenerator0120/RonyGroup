"use client";

import { useActionState } from "react";
import { runHousekeepingAction, type FormState } from "@/app/actions";

export function RunRemindersButton() {
  const [state, run, pending] = useActionState<FormState, FormData>(runHousekeepingAction, undefined);
  return (
    <form action={run} className="flex flex-wrap items-center gap-3">
      {state && (
        <p role="status" className={`text-sm ${state.error ? "text-bad" : "text-ok"}`}>
          {state.error ?? state.ok}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn py-2">
        {pending ? "Running…" : "Send due reminders now"}
      </button>
    </form>
  );
}
