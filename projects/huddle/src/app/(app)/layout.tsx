import Link from "next/link";
import { LiveRefresh, TabBar, TopNav } from "@/components/nav";
import { Avatar, Mark } from "@/components/ui";
import { isDemo } from "@/lib/auth";
import { today } from "@/lib/data";
import { pageContext } from "@/lib/server";
import { PROJECT, TEAM_NAME } from "@/lib/team";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { d, v } = await pageContext();
  const t = await today(d, v, new Date());
  const demo = isDemo();

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/92 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center gap-5 px-4 py-2.5 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2 text-[17px] font-semibold tracking-[-0.02em]">
            <Mark size={26} /> Huddle
          </Link>
          <span className="hidden min-w-0 truncate text-sm text-muted md:block">
            <span className="font-medium text-ink">{TEAM_NAME}</span> · shipping {PROJECT}
          </span>
          <div className="ml-auto hidden lg:block">
            <TopNav blockers={t.openBlockers} />
          </div>
          <Link href="/me" aria-label="Your profile" className="ml-auto shrink-0 lg:ml-0">
            <Avatar name={v.name} color={v.color} size={30} />
          </Link>
        </div>
      </header>
      {demo && (
        <p className="bg-night px-4 py-2 text-center text-[13px] text-white/75 sm:px-8">
          <span className="font-semibold text-white">Demo team.</span> {TEAM_NAME} posts on its own through the day, in six time zones. Your posts are private to this browser.
        </p>
      )}
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-6 sm:px-6 lg:pb-14 lg:pt-9">{children}</main>
      <p className="mx-auto hidden max-w-[1200px] px-6 pb-8 text-[11px] text-faint lg:block">Huddle · a Rony Originals product</p>
      <TabBar blockers={t.openBlockers} />
      <LiveRefresh />
    </div>
  );
}
