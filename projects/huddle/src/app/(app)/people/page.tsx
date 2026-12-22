import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, PageTitle } from "@/components/ui";
import { today } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { PROJECT, TEAM_NAME } from "@/lib/team";
import { cityOf, clockIn, isWeekend, localNow } from "@/lib/time";

export const metadata: Metadata = { title: "Team" };

export default async function PeoplePage() {
  const { d, v } = await pageContext();
  const now = new Date();
  const t = await today(d, v, now);
  const posted = new Set([...t.round.map((c) => c.member_id), ...(t.mine ? [v.id] : [])]);
  return (
    <div className="mx-auto max-w-[760px]">
      <PageTitle title={TEAM_NAME} sub={`${t.members.length} people shipping ${PROJECT}`} />
      <ul className="card divide-y divide-line">
        {t.members.map((m) => {
          const off = isWeekend(localNow(now, m.tz).day);
          return (
            <li key={m.id}>
              <Link href={m.id === v.id ? "/me" : `/people/${m.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-paper">
                <Avatar name={m.name} color={m.color} size={40} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block font-medium">{m.id === v.id ? `${m.name} (you)` : m.name}</span>
                  <span className="block truncate text-[13px] text-muted">{m.role || "Teammate"} · {cityOf(m.tz)}</span>
                </span>
                <span className="text-right text-[13px] leading-tight">
                  <span className="block font-medium tabular-nums">{clockIn(m.tz, now)}</span>
                  <span className={`block text-xs ${posted.has(m.id) ? "text-done" : "text-faint"}`}>{posted.has(m.id) ? "Checked in" : off ? "Weekend" : "Not yet"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
