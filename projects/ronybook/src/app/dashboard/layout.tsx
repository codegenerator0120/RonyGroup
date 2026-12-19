import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { DashNav } from "@/components/dash-nav";
import { RonyBookMark } from "@/components/brand";
import { BUSINESS } from "@/lib/business";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  await requireStaff();
  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 sm:px-8">
          <Link href="/dashboard" className="flex items-center gap-2 font-medium">
            <RonyBookMark /> RonyBook
            <span className="hidden text-sm font-normal text-muted sm:inline">· {BUSINESS.name}</span>
          </Link>
          <DashNav />
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" target="_blank" className="btn-ghost py-1.5 text-xs">
              Booking page ↗
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="btn-ghost py-1.5 text-xs">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
