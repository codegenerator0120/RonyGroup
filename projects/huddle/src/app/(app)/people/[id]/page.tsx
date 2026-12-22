import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CheckinCard } from "@/components/checkin-card";
import { Avatar } from "@/components/ui";
import { person, visibleMembers } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { cityOf, clock, clockIn, dayShort } from "@/lib/time";

export const metadata: Metadata = { title: "Teammate" };

export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const { d, v } = await pageContext();
  const id = Number((await params).id);
  if (id === v.id) redirect("/me");
  const now = new Date();
  const p = Number.isInteger(id) && id > 0 ? await person(d, v, id, now) : null;
  if (!p) notFound();
  const names = (await visibleMembers(d, v)).map((m) => m.name);
  const facts = [
    { k: "Their time", v: clockIn(p.member.tz, now), sub: cityOf(p.member.tz) },
    { k: "Usually checks in", v: p.usualMin === null ? "—" : clock(p.usualMin), sub: "their time" },
    { k: "Streak", v: `${p.streak}`, sub: p.streak === 1 ? "working day" : "working days" },
  ];
  return (
    <div className="mx-auto max-w-[760px]">
      <header className="mb-6 flex items-center gap-4">
        <Avatar name={p.member.name} color={p.member.color} size={64} />
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{p.member.name}</h1>
          <p className="text-[15px] text-muted">{p.member.role}</p>
        </div>
      </header>
      <dl className="mb-8 grid grid-cols-3 gap-3">
        {facts.map((f) => (
          <div key={f.k} className="card p-4">
            <dt className="text-[13px] text-muted">{f.k}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-[-0.01em]">{f.v}</dd>
            <dd className="text-xs text-faint">{f.sub}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-3 text-sm font-semibold text-muted">Recent check-ins</h2>
      {p.posts.length === 0 ? (
        <p className="card px-5 py-8 text-center text-sm text-muted">No check-ins yet.</p>
      ) : (
        <div className="space-y-6">
          {p.posts.map((c) => (
            <div key={c.id}>
              <p className="mb-2 text-xs font-medium text-faint">{dayShort(c.day)}</p>
              <CheckinCard card={c} viewerId={v.id} viewerTz={v.tz} names={names} now={now.toISOString()} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
