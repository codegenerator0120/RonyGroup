import Link from "next/link";
import { LiveRefresh, SideNav, TabBar } from "@/components/nav";
import { Avatar, Mark } from "@/components/ui";
import { isDemo } from "@/lib/auth";
import { today } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { PROJECT, TEAM_NAME } from "@/lib/team";
import { cityOf, clockIn, isWeekend, localNow } from "@/lib/time";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { d, v } = await pageContext();
  const now = new Date();
  const t = await today(d, v, now);
  const posted = new Set([...t.round.map((c) => c.member_id), ...(t.mine ? [v.id] : [])]);
  const demo = isDemo();

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-line px-4 py-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2 text-[19px] font-semibold tracking-[-0.02em]">
          <Mark size={28} /> Huddle
        </Link>
        <div className="mt-5 rounded-xl px-3 py-1">
          <p className="text-[15px] font-semibold">{TEAM_NAME}</p>
          <p className="text-[13px] text-muted">Shipping {PROJECT}</p>
        </div>
        <div className="mt-4">
          <SideNav blockers={t.openBlockers} />
        </div>
        <div className="mt-7 px-3">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-faint">Team clock</p>
          <ul className="mt-3 space-y-3">
            {t.members.map((m) => {
              const off = isWeekend(localNow(now, m.tz).day);
              const done = posted.has(m.id);
              return (
                <li key={m.id}>
                  <Link href={m.id === v.id ? "/me" : `/people/${m.id}`} className="group flex items-center gap-2.5">
                    <span className="relative">
                      <Avatar name={m.name} color={m.color} size={30} />
                      <span
                        aria-hidden
                        className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-paper ${done ? "bg-done" : off ? "bg-line-strong" : "bg-surface shadow-[inset_0_0_0_1.5px_var(--color-faint)]"}`}
                      />
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-medium group-hover:underline">{m.id === v.id ? `${m.name} (you)` : m.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {clockIn(m.tz, now)} · {cityOf(m.tz)}
                      </span>
                    </span>
                    <span className="sr-only">{done ? "checked in" : off ? "weekend" : "not checked in yet"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-faint">
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-done" /> checked in</span>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-faint)]" /> not yet</span>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-line-strong" /> weekend</span>
          </p>
        </div>
        <div className="mt-auto px-3 pt-6">
          <Link href="/me" className="text-sm text-muted hover:text-ink">Your profile</Link>
          <p className="mt-2 text-[11px] text-faint">Huddle · a Rony Originals product</p>
        </div>
      </aside>

      <div className="min-w-0">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em]">
            <Mark size={24} /> Huddle
          </Link>
          <Link href="/me" aria-label="Your profile">
            <Avatar name={v.name} color={v.color} size={30} />
          </Link>
        </div>
        {demo && (
          <p className="border-b border-line bg-surface px-4 py-2 text-center text-[13px] text-muted sm:px-8">
            <span className="font-medium text-ink">Demo team.</span> {TEAM_NAME} posts on its own through the day. Your posts are private to this browser.
          </p>
        )}
        <main className="mx-auto max-w-[720px] px-4 pb-28 pt-6 sm:px-6 lg:pb-14 lg:pt-10">{children}</main>
      </div>
      <TabBar blockers={t.openBlockers} />
      <LiveRefresh />
    </div>
  );
}
