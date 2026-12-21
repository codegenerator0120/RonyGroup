import Link from "next/link";
import { logoutAction, resetDemoAction } from "@/app/actions";
import { CommandMenu } from "@/components/command";
import { Nav } from "@/components/nav";
import { Mark } from "@/components/ui";
import { isDemo } from "@/lib/auth";
import { SHOP } from "@/lib/demo";
import { pageDb } from "@/lib/server";

export default async function BoardLayout({ children }: LayoutProps<"/">) {
  const d = await pageDb();
  const demo = isDemo();
  const products = await d.query<{ id: number; name: string; active: boolean }>(`select id, name, active from products order by sort, id`);
  return (
    <div className="flex min-h-svh flex-col">
      {demo && (
        <div className="bg-accent-ink text-[12.5px] text-surface/80">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2 sm:px-8">
            <p>
              <span className="font-medium text-surface">Sample shop.</span> {SHOP.name} keeps trading in real time.{" "}
              <Link href="/register" className="font-medium text-surface underline decoration-surface/40 underline-offset-2 hover:decoration-surface">Ring up a sale</Link> and watch the numbers move.
            </p>
            <form action={resetDemoAction}>
              <button type="submit" className="text-surface/70 underline decoration-surface/30 underline-offset-2 hover:text-surface">Reset demo data</button>
            </form>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-[1240px] items-center gap-4 px-5 sm:gap-7 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="RonyBoard, Overview">
            <Mark size={26} />
            <span className="font-display text-[19px] font-semibold tracking-[-0.025em]">RonyBoard</span>
          </Link>
          <span aria-hidden className="hidden h-6 w-px bg-line-strong md:block" />
          <div className="hidden min-w-0 md:block">
            <p className="truncate text-[13px] font-medium leading-tight">{SHOP.name}</p>
            <p className="truncate text-xs leading-tight text-muted">{SHOP.tagline}</p>
          </div>
          <div className="hidden lg:ml-4 lg:block">
            <Nav />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <CommandMenu products={products.map((p) => ({ id: p.id, name: p.name, active: p.active }))} />
            <Link href="/register" className="btn-primary h-9 px-3 sm:px-4">
              <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
              New sale
            </Link>
          </div>
        </div>
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:hidden">
          <Nav />
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-[1240px] flex-1 px-5 pb-20 pt-8 sm:px-8 sm:pt-10">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-muted sm:px-8">
          <p>
            <span className="font-medium text-ink-2">RonyBoard</span> · a Rony Studio product · {SHOP.name}
          </p>
          {!demo && (
            <form action={logoutAction}>
              <button type="submit" className="hover:text-ink">Log out</button>
            </form>
          )}
        </div>
      </footer>
    </div>
  );
}
