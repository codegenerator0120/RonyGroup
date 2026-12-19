/** Staff dashboard access: one shared passcode, a signed httpOnly session cookie. */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "rb_session";
const MAX_AGE = 60 * 60 * 12; // 12 hours

// Without SESSION_SECRET, a per-process secret: sessions simply end when the server restarts.
const g = globalThis as unknown as { __rbSecret?: string };
const secret = () => process.env.SESSION_SECRET || (g.__rbSecret ??= randomBytes(32).toString("hex"));

export const passcode = () => process.env.DASHBOARD_PASSCODE || "ronybook";

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPasscode(input: string) {
  return safeEqual(sign(input), sign(passcode()));
}

export async function startSession() {
  const expires = Date.now() + MAX_AGE * 1000;
  const value = `staff.${expires}`;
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

export async function isStaff(): Promise<boolean> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const i = raw.lastIndexOf(".");
  const value = raw.slice(0, i);
  const sig = raw.slice(i + 1);
  const expires = Number(value.split(".")[1]);
  return safeEqual(sig, sign(value)) && expires > Date.now();
}

/** Use at the top of every staff page and staff action. */
export async function requireStaff() {
  if (!(await isStaff())) redirect("/login");
}
