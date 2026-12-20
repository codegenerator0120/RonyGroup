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
      <div className="card w-full max-w-sm p-7">
        <Mark size={32} />
        <h1 className="mt-5 text-xl font-semibold tracking-[-0.01em]">Sign in to RonyBoard</h1>
        <p className="mt-1 text-sm text-muted">{SHOP.name}</p>
        <LoginForm />
      </div>
    </main>
  );
}
