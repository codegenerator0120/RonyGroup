import type { Metadata } from "next";
import { leaveAction } from "@/app/actions";
import { CheckinCard } from "@/components/checkin-card";
import { MeForm } from "@/components/forms";
import { Avatar } from "@/components/ui";
import { isDemo } from "@/lib/auth";
import { person, visibleMembers } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { dayShort } from "@/lib/time";

export const metadata: Metadata = { title: "You" };

export default async function MePage() {
  const { d, v } = await pageContext();
  const now = new Date();
  const p = await person(d, v, v.id, now);
  const names = (await visibleMembers(d, v)).map((m) => m.name);
  return (
    <div className="mx-auto max-w-[760px]">
      <header className="mb-6 flex items-center gap-4">
        <Avatar name={v.name} color={v.color} size={64} />
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{v.name}</h1>
          <p className="text-[15px] text-muted">
            {p?.streak ? `${p.streak}-day streak` : "No streak yet"} · {p?.total ?? 0} check-ins
          </p>
        </div>
      </header>
      <MeForm name={v.name} role={v.role} tz={v.tz} />
      {p && p.posts.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-muted">Your check-ins</h2>
          <div className="space-y-6">
            {p.posts.map((c) => (
              <div key={c.id}>
                <p className="mb-2 text-xs font-medium text-faint">{dayShort(c.day)}</p>
                <CheckinCard card={c} viewerId={v.id} viewerTz={v.tz} names={names} now={now.toISOString()} />
              </div>
            ))}
          </div>
        </section>
      )}
      <form action={leaveAction} className="mt-10 border-t border-line pt-6">
        <button type="submit" className="text-sm font-medium text-accent-ink hover:underline">{isDemo() ? "Leave the demo and delete my posts" : "Sign out"}</button>
      </form>
    </div>
  );
}
