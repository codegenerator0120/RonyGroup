"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { helpAction, reactAction, replyAction, solveAction, type ActionResult } from "@/app/actions";
import type { BlockerState, Card } from "@/lib/data";
import { EMOJI, firstName } from "@/lib/text";
import { ago, cityOf, clock, duration, localNow } from "@/lib/time";
import { Avatar, Rich, SectionIcon } from "./ui";

type Props = { card: Card; viewerId: number; viewerTz: string; names: string[]; now: string; onEdit?: () => void };

function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error);
      else after?.();
      router.refresh();
    });
  return { pending, error, run };
}

export function CheckinCard({ card, viewerId, viewerTz, names, now, onEdit }: Props) {
  const nowD = new Date(now);
  const posted = new Date(card.posted_at);
  const mine = card.member_id === viewerId;
  const theirTime = clock(localNow(posted, card.tz).minute);
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [draft, setDraft] = useState("");
  const act = useAct();

  return (
    <article className="card animate-in p-4 sm:p-5" aria-labelledby={`c${card.id}`}>
      <header className="flex items-start gap-3">
        <Link href={`/people/${card.member_id}`} className="shrink-0" tabIndex={-1}>
          <Avatar name={card.name} color={card.color} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <h3 id={`c${card.id}`} className="text-[15px] font-semibold leading-tight">
            <Link href={`/people/${card.member_id}`} className="hover:underline">{mine ? "You" : card.name}</Link>
          </h3>
          <p className="mt-0.5 truncate text-[13px] text-muted">
            {card.role && `${card.role} · `}
            {cityOf(card.tz)}
          </p>
        </div>
        <p className="shrink-0 text-right text-[13px] leading-tight text-muted">
          <time dateTime={card.posted_at}>{ago(posted, nowD)}</time>
          {card.tz !== viewerTz && <span className="block text-xs text-faint">{theirTime} their time</span>}
          {card.edited_at && <span className="block text-xs text-faint">edited</span>}
        </p>
      </header>

      <div className="mt-4 space-y-3.5 pl-0 sm:pl-[52px]">
        <Section kind="done" label="Done" items={card.done} names={names} />
        <Section kind="doing" label="Today" items={card.doing} names={names} />
        {card.blocked.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-accent-ink">
              <SectionIcon kind="blocked" /> Blocked
            </p>
            <ul className="space-y-2">
              {card.blocked.map((text, i) => (
                <li key={i} className="pl-7 text-[15px] leading-snug">
                  <Rich text={text} names={names} />
                  <BlockerLine b={card.blockers.find((b) => b.text === text)} viewerId={viewerId} now={nowD} act={act} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <footer className="mt-4 flex flex-wrap items-center gap-1.5 sm:pl-[52px]">
        {card.reactions.map((r) => (
          <button
            key={r.emoji}
            type="button"
            onClick={() => act.run(() => reactAction(card.id, r.emoji))}
            aria-pressed={r.mine}
            title={r.names.join(", ")}
            aria-label={`${r.emoji} ${r.count}: ${r.names.join(", ")}`}
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-sm tabular-nums transition-colors ${r.mine ? "border-ink bg-sunken" : "border-line hover:border-line-strong"}`}
          >
            <span aria-hidden>{r.emoji}</span> {r.count}
          </button>
        ))}
        <div className="relative">
          <button
            type="button"
            onClick={() => setPicker((p) => !p)}
            aria-expanded={picker}
            aria-label="Add a reaction"
            className="grid h-8 w-9 place-items-center rounded-full border border-line text-muted hover:border-line-strong hover:text-ink"
          >
            <svg aria-hidden viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="10" cy="10" r="7" /><path d="M7.3 11.8c1.5 1.6 3.9 1.6 5.4 0M7.6 8h.01M12.4 8h.01" /></svg>
          </button>
          {picker && (
            <div role="menu" className="absolute bottom-10 left-0 z-10 flex gap-1 rounded-full border border-line bg-surface p-1 shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
              {EMOJI.map((e) => (
                <button
                  key={e}
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setPicker(false);
                    act.run(() => reactAction(card.id, e));
                  }}
                  className="grid size-9 place-items-center rounded-full text-lg hover:bg-sunken"
                  aria-label={`React ${e}`}
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm text-muted hover:bg-sunken hover:text-ink"
        >
          <svg aria-hidden viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M4 4.5h12v8.5H9l-3.5 3v-3H4z" /></svg>
          {card.replies.length ? `${card.replies.length} ${card.replies.length === 1 ? "reply" : "replies"}` : "Reply"}
        </button>
        {mine && onEdit && (
          <button type="button" onClick={onEdit} className="ml-auto inline-flex h-8 items-center rounded-full px-3 text-sm font-medium text-muted hover:bg-sunken hover:text-ink">
            Edit
          </button>
        )}
      </footer>

      {open && (
        <div className="mt-3 border-t border-line pt-3 sm:ml-[52px]">
          {card.replies.length > 0 && (
            <ul className="mb-3 space-y-3">
              {card.replies.map((r) => (
                <li key={r.id} className="flex gap-2.5">
                  <Avatar name={r.name} color={r.color} size={28} />
                  <div className="min-w-0 text-[14px] leading-snug">
                    <p>
                      <span className="font-semibold">{r.member_id === viewerId ? "You" : firstName(r.name)}</span>{" "}
                      <span className="text-xs text-faint">{ago(new Date(r.created_at), nowD)}</span>
                    </p>
                    <p className="mt-0.5 break-words"><Rich text={r.body} names={names} /></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              act.run(() => replyAction(card.id, draft), () => setDraft(""));
            }}
          >
            <label htmlFor={`reply-${card.id}`} className="sr-only">Reply to {card.name}</label>
            <input
              id={`reply-${card.id}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
              placeholder={mine ? "Add a note…" : `Reply to ${firstName(card.name)}…`}
              className="field rounded-full py-2 text-sm"
            />
            <button type="submit" disabled={act.pending || !draft.trim()} className="btn-primary shrink-0">Send</button>
          </form>
        </div>
      )}
      {act.error && <p role="alert" className="mt-3 text-sm font-medium text-accent-ink sm:pl-[52px]">{act.error}</p>}
    </article>
  );
}

function Section({ kind, label, items, names }: { kind: "done" | "doing"; label: string; items: string[]; names: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className={`mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] ${kind === "done" ? "text-done" : "text-muted"}`}>
        <SectionIcon kind={kind} /> {label}
      </p>
      <ul className="space-y-1">
        {items.map((t, i) => (
          <li key={i} className="pl-7 text-[15px] leading-snug"><Rich text={t} names={names} /></li>
        ))}
      </ul>
    </div>
  );
}

function BlockerLine({ b, viewerId, now, act }: { b?: BlockerState; viewerId: number; now: Date; act: ReturnType<typeof useAct> }) {
  if (!b) return null;
  if (b.solved_at)
    return (
      <span className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-done">
        <svg aria-hidden viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 10.5l3.5 3.5L15.5 6.5" /></svg>
        Solved in {duration(Date.parse(b.solved_at) - Date.parse(b.created_at))}
      </span>
    );
  const canSolve = b.member_id === viewerId || b.helper_id === viewerId;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
      {b.helper_id ? (
        <span className="text-muted">
          <span className="font-medium text-ink">{b.helper_id === viewerId ? "You're" : `${firstName(b.helper_name!)} is`}</span> on it
        </span>
      ) : (
        <span className="text-muted">Open for {duration(now.getTime() - Date.parse(b.created_at))}</span>
      )}
      {!b.helper_id && b.member_id !== viewerId && (
        <button type="button" disabled={act.pending} onClick={() => act.run(() => helpAction(b.id))} className="rounded-full border border-accent px-2.5 py-0.5 font-medium text-accent-ink hover:bg-accent-soft">
          I can help
        </button>
      )}
      {canSolve && (
        <button type="button" disabled={act.pending} onClick={() => act.run(() => solveAction(b.id))} className="rounded-full border border-line-strong px-2.5 py-0.5 font-medium hover:bg-sunken">
          Mark solved
        </button>
      )}
    </span>
  );
}
