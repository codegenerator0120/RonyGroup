import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/forms";
import { Mark } from "@/components/ui";
import { isDemo, isOwner } from "@/lib/auth";
import { SHOP } from "@/lib/demo";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  await connection();
  if (isDemo() || (await isOwner())) redirect("/");
  return (
    <main className="grid min-h-svh place-items-center px-5">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2.5">
          <Mark size={28} />
          <span className="font-display text-[20px] font-semibold tracking-[-0.025em]">RonyBoard</span>
        </div>
        <div className="sheet mt-6 p-7">
          <h1 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.025em]">Good to see you.</h1>
          <p className="mt-1 text-sm text-muted">Sign in to {SHOP.name}.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
