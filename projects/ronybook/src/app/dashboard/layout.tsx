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
      {/* no sidebar: one bar with the product, the studio and the pages */}
      <header className="sticky top-0 z-30 border-b border-line bg-paper/92 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 sm:px-8">
          <Link href="/dashboard" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <RonyBookMark size={22} /> RonyBook
          </Link>
          <span aria-hidden className="hidden h-5 w-px bg-line sm:block" />
          <span className="hidden items-center gap-2 text-sm sm:flex">
            <LumenMark size={22} />
            <span className="font-medium">{BUSINESS.name}</span>
          </span>
          <div className="order-last w-full sm:order-none sm:ml-4 sm:w-auto">
            <DashNav unread={unread} bot={botConfigured()} />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Link href="/" className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink">
              Booking site ↗
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto min-w-0 max-w-[1500px] px-5 py-8 sm:px-8">{children}</main>
      <p className="mx-auto max-w-[1500px] px-5 pb-8 text-[11px] text-faint sm:px-8">RonyBook · a Rony Studio product</p>
    </div>
  );
}
