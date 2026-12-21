"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { helpAction, solveAction, type ActionResult } from "@/app/actions";
import type { BoardBlocker } from "@/lib/data";
import { firstName } from "@/lib/text";
import { duration } from "@/lib/time";
import { Avatar, Rich } from "./ui";

export function BlockerRow({ b, viewerId, names, now }: { b: BoardBlocker; viewerId: number; names: string[]; now: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error);
      router.refresh();
    });
  const open = Date.parse(now) - Date.parse(b.created_at);
  const mine = b.member_id === viewerId;
  const helping = b.helper_id === viewerId;
  const age = open > 24 * 3_600_000 ? "text-accent-ink font-medium" : "text-muted";

  return (
    <li className="card flex gap-3 p-4 sm:p-5">
      <Link href={`/people/${b.member_id}`} tabIndex={-1} className="shrink-0">
        <Avatar name={b.name} color={b.color} size={36} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-muted">
          <Link href={`/people/${b.member_id}`} className="font-semibold text-ink hover:underline">{mine ? "You" : b.name}</Link> · <span className={age}>open {duration(open)}</span>
        </p>
        <p className="mt-1 text-[15px] leading-snug"><Rich text={b.text} names={names} /></p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {b.helper_id ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 text-[13px]">
              <span aria-hidden className="size-1.5 rounded-full bg-done" />
              <span className="font-medium">{helping ? "You're" : `${firstName(b.helper_name!)} is`}</span> on it
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[13px] font-medium text-accent-ink">
              <span aria-hidden className="size-1.5 rounded-full bg-accent" /> Needs a hand
            </span>
          )}
          {!b.helper_id && !mine && (
            <button type="button" disabled={pending} onClick={() => run(() => helpAction(b.id))} className="btn-accent py-1.5">I can help</button>
          )}
          {(mine || helping) && (
            <button type="button" disabled={pending} onClick={() => run(() => solveAction(b.id))} className="btn py-1.5">Mark solved</button>
          )}
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-accent-ink">{error}</p>}
      </div>
    </li>
  );
}
