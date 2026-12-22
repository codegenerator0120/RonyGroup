import type { Metadata } from "next";
import { BlockerRow } from "@/components/blocker-row";
import { Avatar, PageTitle, Rich } from "@/components/ui";
import { blockerBoard, visibleMembers } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { firstName } from "@/lib/text";
import { ago, duration } from "@/lib/time";

export const metadata: Metadata = { title: "Blockers" };

export default async function BlockersPage() {
  const { d, v } = await pageContext();
  const now = new Date();
  const [board, members] = await Promise.all([blockerBoard(d, v, now), visibleMembers(d, v)]);
  const names = members.map((m) => m.name);
  const waiting = board.open.filter((b) => !b.helper_id).length;

  return (
    <div className="mx-auto max-w-[760px]">
      <PageTitle
        title="Blockers"
        sub={
          board.open.length === 0
            ? "Nobody is blocked. Lovely."
            : `${board.open.length} open · ${waiting} still ${waiting === 1 ? "needs" : "need"} a hand${board.medianMs ? ` · usually solved in ${duration(board.medianMs)}` : ""}`
        }
      />
      {board.open.length > 0 && (
        <ul className="space-y-3" aria-label="Open blockers">
          {board.open.map((b) => (
            <BlockerRow key={b.id} b={b} viewerId={v.id} names={names} now={now.toISOString()} />
          ))}
        </ul>
      )}
      <section aria-labelledby="solved" className="mt-10">
        <h2 id="solved" className="mb-3 text-sm font-semibold text-muted">Solved this week</h2>
        {board.solved.length === 0 ? (
          <p className="text-sm text-muted">Nothing solved in the last 7 days.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {board.solved.map((b) => (
              <li key={b.id} className="flex items-start gap-3 px-4 py-3">
                <Avatar name={b.name} color={b.color} size={28} />
                <div className="min-w-0 flex-1 text-sm leading-snug">
                  <p className="text-muted"><Rich text={b.text} names={names} /></p>
                  <p className="mt-1 text-[13px]">
                    <span className="font-medium text-done">Solved in {duration(Date.parse(b.solved_at!) - Date.parse(b.created_at))}</span>
                    <span className="text-faint">
                      {" · "}
                      {b.member_id === v.id ? "you" : firstName(b.name)}
                      {b.helper_name && b.helper_id !== b.member_id ? `, helped by ${b.helper_id === v.id ? "you" : firstName(b.helper_name)}` : ""} · {ago(new Date(b.solved_at!), now)}
                    </span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
