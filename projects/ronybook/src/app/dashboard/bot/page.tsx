import Link from "next/link";
import { botConfigured, MODEL } from "@/bot/agent";
import { botStats, listChats, loadMessages, type Outcome } from "@/bot/store";
import { StatTile } from "@/components/charts";
import { Transcript } from "@/components/transcript";
import { requireStaff } from "@/lib/auth";

const OUTCOME: Record<Outcome, { label: string; tone: string }> = {
  booked: { label: "Booked", tone: "bg-ok/12 text-ok" },
  rescheduled: { label: "Moved", tone: "bg-ok/12 text-ok" },
  cancelled: { label: "Cancelled", tone: "bg-warn/12 text-warn" },
  handoff: { label: "Handed off", tone: "bg-brand/15 text-brand-ink" },
  question: { label: "Question", tone: "bg-white/[0.06] text-muted" },
};
const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(micros < 100_000 ? 3 : 2)}`;

export default async function Conversations({ searchParams }: PageProps<"/dashboard/bot">) {
  await requireStaff();
  const sp = await searchParams;
  const [chats, stats] = await Promise.all([listChats(), botStats(7)]);
  const selected = chats.find((c) => c.id === sp.chat) ?? chats[0] ?? null;
  const messages = selected ? await loadMessages(selected.id) : [];
  const live = botConfigured();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">RonyBot · AI receptionist</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl">Conversations</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Every chat from the booking page, what it led to, and what it cost. Transcripts are deleted after 30 days.
          </p>
        </div>
        <p className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${live ? "border-ok/30 text-ok" : "border-warn/30 text-warn"}`}>
          <span className={`size-1.5 rounded-full ${live ? "bg-ok" : "bg-warn"}`} />
          {live ? `Live · ${MODEL}` : "Offline: no ANTHROPIC_API_KEY set"}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Chats, last 7 days" value={String(stats.chats)} />
        <StatTile label="Led to a booking" value={String(stats.booked)} note={stats.chats ? `${Math.round((stats.booked / stats.chats) * 100)}% of chats` : undefined} />
        <StatTile label="Handed to the team" value={String(stats.handoffs)} note="See Inbox" />
        <StatTile label="AI cost, last 7 days" value={usd(stats.cost)} note={stats.chats ? `${usd(stats.cost / stats.chats)} per chat` : undefined} />
      </dl>

      {chats.length === 0 ? (
        <p className="panel p-10 text-center text-muted">No conversations yet. They appear here as customers chat on the booking page.</p>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <ul className="panel divide-y divide-line overflow-hidden">
            {chats.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/dashboard/bot?chat=${c.id}`}
                  scroll={false}
                  aria-current={selected?.id === c.id ? "true" : undefined}
                  className={`block px-4 py-3 transition-colors hover:bg-white/[0.03] ${selected?.id === c.id ? "bg-brand/[0.07]" : ""}`}
                >
                  <span className="flex items-center gap-2 text-xs text-muted">
                    <span className={`rounded-full px-2 py-0.5 font-medium ${OUTCOME[c.outcome].tone}`}>{OUTCOME[c.outcome].label}</span>
                    {c.booking_code && <span className="font-mono text-[11px] text-faint">{c.booking_code}</span>}
                    <span className="ml-auto tabular-nums">{c.started_at}</span>
                  </span>
                  <span className="mt-1.5 block truncate text-sm">{c.preview || "(no text)"}</span>
                  <span className="block text-xs text-faint">
                    {c.user_turns} message{c.user_turns === 1 ? "" : "s"} · {usd(c.cost_micros)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {selected && (
            <article className="panel overflow-hidden xl:sticky xl:top-6">
              <header className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3.5 text-xs text-muted">
                <span className={`rounded-full px-2 py-0.5 font-medium ${OUTCOME[selected.outcome].tone}`}>{OUTCOME[selected.outcome].label}</span>
                <span>Started {selected.started_at}</span>
                <span className="ml-auto">Cost {usd(selected.cost_micros)}</span>
                {selected.booking_code && (
                  <Link href={`/b/${selected.booking_code}`} className="text-brand-ink hover:underline">Booking {selected.booking_code} ↗</Link>
                )}
              </header>
              <div className="scroll-thin max-h-[640px] overflow-y-auto p-5">
                <Transcript messages={messages} pendingEvent={selected.pending_event} />
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}
