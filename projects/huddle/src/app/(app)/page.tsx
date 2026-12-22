import Link from "next/link";
import { CheckinCard } from "@/components/checkin-card";
import { MyCheckin } from "@/components/composer";
import { SunBand } from "@/components/sun-band";
import { Avatar } from "@/components/ui";
import { today } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { firstName } from "@/lib/text";
import { clock, clockIn, dayLong, dayWeekday, duration, isWeekend, localNow } from "@/lib/time";

export default async function TodayPage() {
  const { d, v } = await pageContext();
  const now = new Date();
  const t = await today(d, v, now);
  const names = t.members.map((m) => m.name);
  const hour = Math.floor(localNow(now, v.tz).minute / 60);
  const hello = hour < 5 ? "Up early" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const team = t.members.length - 1;
  const posted = new Map<number, string>([...t.round.map((c) => [c.member_id, c.posted_at] as [number, string]), ...(t.mine ? [[v.id, t.mine.posted_at] as [number, string]] : [])]);

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">{dayLong(t.myDay)}</p>
          <h1 className="mt-1 text-[clamp(1.9rem,4vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.03em]">
            {hello}, {firstName(v.name)}.{" "}
            <span className="text-muted">
              {t.round.length} of {team} checked in
              {t.openBlockers > 0 ? (
                <>
                  , <Link href="/blockers" className="text-accent-ink underline decoration-accent/30 underline-offset-4 hover:decoration-accent">{t.openBlockers} {t.openBlockers === 1 ? "blocker" : "blockers"}</Link> open.
                </>
              ) : (
                ", nothing blocked."
              )}
            </span>
          </h1>
        </div>
      </header>

      <section aria-labelledby="sun" className="card p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="sun" className="text-[15px] font-semibold">Where everyone&apos;s day is</h2>
          <p className="text-[13px] text-muted">12 hours either side of now. Mornings arrive from the right.</p>
        </div>
        <SunBand members={t.members} posted={posted} viewerId={v.id} viewerTz={v.tz} now={now} />
      </section>

      <div className="mt-8 grid items-start gap-8 xl:grid-cols-[400px_minmax(0,1fr)]">
        <div className="space-y-8 xl:sticky xl:top-20">
          <section aria-label="Your check-in">
            <MyCheckin mine={t.mine} viewerId={v.id} viewerTz={v.tz} names={names} now={now.toISOString()} />
          </section>

          {t.notYet.length > 0 && (
            <section aria-labelledby="notyet">
              <h2 id="notyet" className="mb-2 text-sm font-semibold">Not checked in yet</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {t.notYet.map((m) => {
                  const local = localNow(now, m.tz);
                  const off = isWeekend(local.day);
                  const until = m.usual_min !== null && local.minute < m.usual_min ? (m.usual_min - local.minute) * 60_000 : null;
                  return (
                    <li key={m.id}>
                      <Link href={`/people/${m.id}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-sunken">
                        <Avatar name={m.name} color={m.color} size={30} />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block text-sm font-medium">{firstName(m.name)}</span>
                          <span className="block text-xs text-muted">
                            {clockIn(m.tz, now)} there
                          </span>
                        </span>
                        <span className="text-right text-xs text-muted">
                          {off ? `${dayWeekday(local.day)} off` : until !== null ? <>usually in <span className="font-medium text-ink">{duration(until)}</span></> : m.usual_min !== null ? `usually ${clock(m.usual_min)}` : ""}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <section aria-labelledby="round">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="round" className="text-sm font-semibold">Today&apos;s round</h2>
            <p className="text-xs text-muted">Newest first, each in their own time</p>
          </div>
          {t.round.length === 0 ? (
            <p className="card px-5 py-10 text-center text-[15px] text-muted">Nobody has checked in in the last 20 hours. It&apos;s quiet out there.</p>
          ) : (
            <div className="space-y-3">
              {t.round.map((c) => (
                <CheckinCard key={c.id} card={c} viewerId={v.id} viewerTz={v.tz} names={names} now={now.toISOString()} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
