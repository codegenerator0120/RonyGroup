/**
 * Owner access. No DASHBOARD_PASSCODE → demo mode: open to visitors, with a sample-data bar.
 * With a passcode: a login page and a signed, httpOnly session cookie.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "rboard_session";
const MAX_AGE = 60 * 60 * 12;

const g = globalThis as unknown as { __rbSecret?: string };
const secret = () => process.env.SESSION_SECRET || (g.__rbSecret ??= randomBytes(32).toString("hex"));

export const isDemo = () => !process.env.DASHBOARD_PASSCODE;

const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const checkPasscode = (input: string) => !isDemo() && safeEqual(sign(input), sign(process.env.DASHBOARD_PASSCODE!));

export async function startSession() {
  const value = `owner.${Date.now() + MAX_AGE * 1000}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isOwner(): Promise<boolean> {
  if (isDemo()) return true;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const i = raw.lastIndexOf(".");
  const value = raw.slice(0, i);
  return safeEqual(raw.slice(i + 1), sign(value)) && Number(value.split(".")[1]) > Date.now();
}

/** Top of every page and every action. */
export async function requireOwner() {
  if (!(await isOwner())) redirect("/login");
}
