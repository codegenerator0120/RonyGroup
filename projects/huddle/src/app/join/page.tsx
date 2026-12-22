import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { JoinForm } from "@/components/forms";
import { SunBand } from "@/components/sun-band";
import { Avatar, Mark, Rich } from "@/components/ui";
import { isDemo } from "@/lib/auth";
import { today, type Viewer } from "@/lib/data";
import { liveDb } from "@/lib/db";
import { currentViewer } from "@/lib/server";
import { firstName } from "@/lib/text";
import { PROJECT, TEAM, TEAM_NAME } from "@/lib/team";
import { ago, cityOf } from "@/lib/time";

export const metadata: Metadata = { title: "Join" };

// someone who isn't signed in: sees the demo team only, never other guests
const OUTSIDER: Viewer = { id: 0, name: "", tz: "UTC", kind: "guest", role: "", color: "#888" };

export default async function JoinPage() {
  await connection();
  if (await currentViewer()) redirect("/");
  const demo = isDemo();
  const now = new Date();
  // the live preview only exists for the demo team: a real team's posts stay behind the door
  const t = demo ? await today(await liveDb(now), OUTSIDER, now) : null;
  const posted = new Map((t?.round ?? []).map((c) => [c.member_id, c.posted_at] as [number, string]));
  const zones = new Set(TEAM.map((m) => m.tz)).size;
  const names = t?.members.map((m) => m.name) ?? [];

  return (
    <main className="min-h-svh bg-night text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-8 sm:px-6 lg:min-h-svh lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-center lg:gap-14 lg:py-12">
        <div>
          <div className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.02em]">
            <Mark size={30} /> Huddle
          </div>
          <h1 className="mt-10 text-[clamp(2.4rem,5vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
            Stand-up, without the meeting.
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-white/70">
            Post what you did, what you&apos;re doing and what&apos;s in your way. Your team reads it in their own morning, wherever that is.
          </p>
          <div className="mt-8 rounded-xl bg-white p-5 text-ink sm:p-6">
            <JoinForm needsCode={!demo} />
            {demo && <p className="mt-4 text-xs leading-relaxed text-faint">This is a demo team. What you post is private to this browser and deleted after a week away.</p>}
          </div>
          <p className="mt-5 text-xs text-white/45">Huddle · a Rony Originals product</p>
        </div>

        {t ? (
          <section aria-labelledby="live" className="min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="live" className="text-[15px] font-semibold">
                {TEAM_NAME}, right now
              </h2>
              <p className="text-[13px] text-white/60">
                Shipping {PROJECT} from {zones} time zones · {t.round.length} checked in
              </p>
            </div>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <SunBand members={t.members} posted={posted} viewerTz="UTC" now={now} axisLabel="UTC" linkPeople={false} dark />
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {t.round.slice(0, 2).map((c) => (
                <li key={c.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="flex items-center gap-2.5">
                    <Avatar name={c.name} color={c.color} size={28} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block text-sm font-semibold">{firstName(c.name)}</span>
                      <span className="block text-xs text-white/55">{cityOf(c.tz)} · {ago(new Date(c.posted_at), now)}</span>
                    </span>
                  </p>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8fd6ac]">Done</p>
                  <p className="mt-1 line-clamp-2 text-sm text-white/85"><Rich text={c.done[0] ?? ""} names={names} /></p>
                  {c.doing[0] && (
                    <>
                      <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-sun">Today</p>
                      <p className="mt-1 line-clamp-2 text-sm text-white/85"><Rich text={c.doing[0]} names={names} /></p>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <div aria-hidden className="hidden lg:block" />
        )}
      </div>
    </main>
  );
}
