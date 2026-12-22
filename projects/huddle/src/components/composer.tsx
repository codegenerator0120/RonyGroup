"use client";

import { useActionState, useEffect, useState } from "react";
import { postCheckinAction } from "@/app/actions";
import type { Card } from "@/lib/data";
import { CheckinCard } from "./checkin-card";
import { SectionIcon } from "./ui";

const FIELDS = [
  { name: "done", kind: "done", label: "Done since last time", placeholder: "Shipped the order history page\nReviewed Tomás's PR" },
  { name: "doing", kind: "doing", label: "Doing today", placeholder: "Loyalty card on web" },
  { name: "blocked", kind: "blocked", label: "Blocked by", placeholder: "Nothing? Leave it empty. Or: waiting on @Tomás for the API" },
] as const;

function Composer({ initial, onDone }: { initial?: Card | null; onDone?: () => void }) {
  const [state, action, pending] = useActionState(postCheckinAction, null);
  useEffect(() => {
    if (state?.ok) onDone?.();
  }, [state, onDone]);
  return (
    <form action={action} className="card overflow-hidden border-t-4 border-t-sun p-4 sm:p-5" aria-labelledby="composer-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="composer-title" className="text-[17px] font-semibold tracking-[-0.01em]">{initial ? "Edit your check-in" : "Your turn"}</h2>
        <p className="text-xs text-faint">One per line · @mention</p>
      </div>
      <div className="mt-4 space-y-4">
        {FIELDS.map((f) => (
          <div key={f.name}>
            <label htmlFor={f.name} className="mb-1.5 flex items-center gap-2 text-sm font-medium">
              <SectionIcon kind={f.kind} /> {f.label}
              {f.name === "blocked" && <span className="font-normal text-faint">(optional)</span>}
            </label>
            <textarea
              id={f.name}
              name={f.name}
              rows={f.name === "done" ? 3 : 2}
              maxLength={1800}
              defaultValue={initial ? initial[f.name].join("\n") : ""}
              placeholder={f.placeholder}
              className="field resize-y leading-snug"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary px-5">{pending ? "Posting…" : initial ? "Save changes" : "Post check-in"}</button>
        {initial && onDone && (
          <button type="button" onClick={onDone} className="btn">Cancel</button>
        )}
        <span className="hidden text-xs text-faint sm:inline">Ctrl + Enter to post</span>
        {state?.error && <p role="alert" className="w-full text-sm font-medium text-accent-ink">{state.error}</p>}
      </div>
    </form>
  );
}

/** Your check-in for today: the composer until you post, then your card (with Edit). */
export function MyCheckin({ mine, viewerId, viewerTz, names, now }: { mine: Card | null; viewerId: number; viewerTz: string; names: string[]; now: string }) {
  const [editing, setEditing] = useState(false);
  if (!mine) return <Composer />;
  if (editing) return <Composer initial={mine} onDone={() => setEditing(false)} />;
  return <CheckinCard card={mine} viewerId={viewerId} viewerTz={viewerTz} names={names} now={now} onEdit={() => setEditing(true)} />;
}
