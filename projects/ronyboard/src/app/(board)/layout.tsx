import Link from "next/link";
import { connection } from "next/server";
import { logoutAction, resetDemoAction } from "@/app/actions";
import { Nav } from "@/components/nav";
import { Mark } from "@/components/ui";
import { isDemo, requireOwner } from "@/lib/auth";
import { SHOP } from "@/lib/demo";

export default async function BoardLayout({ children }: LayoutProps<"/">) {
  await connection();
  await requireOwner();
  const demo = isDemo();
  return (
    <div className="min-h-svh">
      {demo && (
        <div className="border-b border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2 text-[13px] sm:px-8">
            <p className="text-muted">
              <span className="font-medium text-ink">Sample data.</span> {SHOP.name} is a demo shop that keeps trading in real time. Ring up a sale on the{" "}
              <Link href="/register" className="font-medium text-accent underline-offset-2 hover:underline">Register</Link> and watch the numbers move.
            </p>
            <form action={resetDemoAction}>
              <button type="submit" className="text-[13px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline">Reset demo data</button>
            </form>
          </div>
        </div>
      )}
      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="sticky top-0 z-20 flex flex-col gap-3 border-b border-line bg-page/95 px-4 py-3 backdrop-blur lg:h-[calc(100svh-0px)] lg:border-b-0 lg:border-r lg:bg-surface lg:px-3 lg:py-5">
          <div className="flex items-center justify-between gap-3 lg:block">
            <Link href="/" className="flex items-center gap-2.5 px-2 text-[17px] font-semibold tracking-[-0.01em]">
              <Mark size={26} /> RonyBoard
            </Link>
            <div className="mt-5 hidden rounded-lg border border-line bg-page px-3 py-2.5 lg:block">
              <p className="truncate text-sm font-medium">{SHOP.name}</p>
              <p className="truncate text-xs text-muted">{SHOP.tagline}</p>
            </div>
          </div>
          <div className="lg:mt-2">
            <Nav />
          </div>
          <div className="mt-auto hidden px-3 lg:block">
            {!demo && (
              <form action={logoutAction}>
                <button type="submit" className="mb-3 text-sm text-muted hover:text-ink">Log out</button>
              </form>
            )}
            <p className="text-[11px] text-faint">RonyBoard · a Rony Studio product</p>
          </div>
        </aside>
        <main className="min-w-0 px-5 py-7 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1180px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
