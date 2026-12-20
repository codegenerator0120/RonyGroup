import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { DashNav } from "@/components/dash-nav";
import { RonyBookMark } from "@/components/brand";
import { DemoBar, LumenMark } from "@/components/look";
import { BUSINESS } from "@/lib/business";
import { requireStaff } from "@/lib/auth";
import { unreadInbox } from "@/bot/store";
import { botConfigured } from "@/bot/agent";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  await requireStaff();
  const unread = await unreadInbox();
  return (
    <div className="theme-app min-h-svh">
      <DemoBar where="dashboard" />
      <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="sticky top-0 z-20 flex flex-col gap-4 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:h-svh lg:border-b-0 lg:border-r lg:bg-surface/40 lg:px-4 lg:py-6">
          <div className="flex items-center justify-between gap-3 lg:block">
            <Link href="/dashboard" className="flex items-center gap-2.5 px-2 font-display text-lg font-semibold tracking-tight">
              <RonyBookMark size={24} /> RonyBook
            </Link>
            <div className="flex items-center gap-2 lg:hidden">
              <Link href="/" className="btn-ghost py-1.5 text-xs">Booking site ↗</Link>
            </div>
            <div className="mt-6 hidden items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-3 lg:flex">
              <span className="theme-salon grid place-items-center rounded-full bg-transparent">
                <LumenMark size={34} />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-medium">{BUSINESS.name}</span>
                <span className="block truncate text-xs text-muted">{BUSINESS.tagline}</span>
              </span>
            </div>
          </div>
          <DashNav unread={unread} bot={botConfigured()} />
          <div className="mt-auto hidden space-y-1 lg:block">
            <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:bg-white/[0.04] hover:text-ink">
              <span aria-hidden className="w-[18px] text-center">↗</span> Booking site
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-white/[0.04] hover:text-ink">
                <span aria-hidden className="w-[18px] text-center">⎋</span> Log out
              </button>
            </form>
            <p className="px-3 pt-3 text-[11px] text-faint">RonyBook · a Rony Studio product</p>
          </div>
        </aside>
        <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
