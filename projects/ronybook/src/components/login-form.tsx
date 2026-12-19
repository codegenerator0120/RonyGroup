"use client";

import { useActionState } from "react";
import { loginAction, type FormState } from "@/app/actions";

export function LoginForm() {
  const [state, submit, pending] = useActionState<FormState, FormData>(loginAction, undefined);
  return (
    <form action={submit} className="mt-6 space-y-3">
      <label htmlFor="passcode" className="label">Passcode</label>
      <input id="passcode" name="passcode" type="password" required autoFocus autoComplete="current-password" className="field" />
      {state?.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn w-full py-3">
        {pending ? "Checking…" : "Open dashboard"}
      </button>
    </form>
  );
}
