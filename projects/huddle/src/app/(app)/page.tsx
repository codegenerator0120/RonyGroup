import Link from "next/link";
import { CheckinCard } from "@/components/checkin-card";
import { MyCheckin } from "@/components/composer";
import { Avatar, PageTitle } from "@/components/ui";
import { today } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { firstName } from "@/lib/text";
import { clock, clockIn, dayLong, dayWeekday, isWeekend, localNow } from "@/lib/time";

export default async function TodayPage() {
  const { d, v } = await pageContext();
  const now = new Date();
  const t = await today(d, v, now);
  const names = t.members.map((m) => m.name);
  const hour = Math.floor(localNow(now, v.tz).minute / 60);
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const team = t.members.length - 1;

  return (
    <>
      <PageTitle
        title={`${hello}, ${firstName(v.name)}`}
        sub={
          <>
            {dayLong(t.myDay)} · {t.round.length} of {team} teammates checked in
            {t.openBlockers > 0 && (
              <>
                {" · "}
                <Link href="/blockers" className="font-medium text-accent-ink hover:underline">{t.openBlockers} open {t.openBlockers === 1 ? "blocker" : "blockers"}</Link>
              </>
            )}
          </>
        }
      />

      <section aria-label="Your check-in">
        <MyCheckin mine={t.mine} viewerId={v.id} viewerTz={v.tz} names={names} now={now.toISOString()} />
      </section>

      {t.notYet.length > 0 && (
        <section aria-labelledby="notyet" className="mt-8">
          <h2 id="notyet" className="mb-3 text-sm font-semibold text-muted">Not checked in yet</h2>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {t.notYet.map((m) => {
              const local = localNow(now, m.tz);
              const off = isWeekend(local.day);
              const before = m.usual_min !== null && local.minute < m.usual_min;
              return (
                <li key={m.id} className="shrink-0">
                  <Link href={`/people/${m.id}`} className="flex items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-4 hover:border-line-strong">
                    <Avatar name={m.name} color={m.color} size={30} />
                    <span className="leading-tight">
                      <span className="block text-sm font-medium">{firstName(m.name)}</span>
                      <span className="block text-xs text-muted">
                        {off ? `${dayWeekday(local.day)} off` : `${clockIn(m.tz, now)} there${before && m.usual_min !== null ? ` · usually ${clock(m.usual_min)}` : ""}`}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="round" className="mt-8">
        <h2 id="round" className="mb-3 text-sm font-semibold text-muted">Today's round</h2>
        {t.round.length === 0 ? (
          <p className="card px-5 py-10 text-center text-[15px] text-muted">Nobody has checked in in the last 20 hours. It's quiet out there.</p>
        ) : (
          <div className="space-y-3">
            {t.round.map((c) => (
              <CheckinCard key={c.id} card={c} viewerId={v.id} viewerTz={v.tz} names={names} now={now.toISOString()} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
