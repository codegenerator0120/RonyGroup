import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { RonyBookMark } from "@/components/brand";
import { isStaff, passcode } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff login", robots: { index: false } };

export default async function Login() {
  if (await isStaff()) redirect("/dashboard");
  const demo = !process.env.DASHBOARD_PASSCODE; // only reveal the passcode while it's still the demo default
  return (
    <div className="grid min-h-svh place-items-center px-5">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 font-medium">
          <RonyBookMark /> RonyBook
        </div>
        <h1 className="mt-6 font-display text-3xl">Staff dashboard</h1>
        <p className="mt-1 text-sm text-muted">Enter the studio passcode to see today&apos;s calendar.</p>
        <LoginForm />
        {demo && (
          <p className="mt-4 rounded-xl bg-brand/[0.06] px-4 py-3 text-xs text-brand-ink">
            Demo passcode: <span className="font-mono font-semibold">{passcode()}</span>
          </p>
        )}
      </div>
    </div>
  );
}
