import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { RonyBookMark } from "@/components/brand";
import { isStaff, passcode } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff login", robots: { index: false } };

export default async function Login() {
  if (await isStaff()) redirect("/dashboard");
  const demo = !process.env.DASHBOARD_PASSCODE; // only reveal the passcode while it's still the demo default
  return (
    <div className="theme-app relative grid min-h-svh place-items-center overflow-hidden px-5">
      <div aria-hidden className="absolute left-1/2 top-1/3 size-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/15 blur-[140px]" />
      <div className="relative w-full max-w-sm">
        <Link href="/" className="inline-flex items-center gap-2 font-display text-lg font-semibold">
          <RonyBookMark size={26} /> RonyBook
        </Link>
        <div className="panel mt-8 p-7 shadow-2xl shadow-black/40">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Staff dashboard</h1>
          <p className="mt-1 text-sm text-muted">Enter the studio passcode to see today&apos;s calendar.</p>
          <LoginForm />
          {demo && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-faint">
                <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
              </div>
              <a href="/demo" className="btn-ghost w-full py-2.5">Explore the demo as the owner →</a>
              <p className="mt-3 text-center text-xs text-faint">
                Demo passcode: <span className="font-mono text-muted">{passcode()}</span>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
