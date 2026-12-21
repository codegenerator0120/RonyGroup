/**
 * Who is this? A signed, httpOnly cookie holding a member id.
 * Demo mode (no HUDDLE_TEAM_CODE): anyone can join as a private guest.
 * Team mode: joining needs the team code.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "huddle_me";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 days

const g = globalThis as unknown as { __hdSecret?: string };
const secret = () => process.env.SESSION_SECRET || (g.__hdSecret ??= randomBytes(32).toString("hex"));
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export const isDemo = () => !process.env.HUDDLE_TEAM_CODE;

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const checkTeamCode = (code: string) => !isDemo() && safeEqual(sign(code.trim()), sign(process.env.HUDDLE_TEAM_CODE!));

export async function setMember(id: number) {
  (await cookies()).set(COOKIE, `${id}.${sign(String(id))}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearMember() {
  (await cookies()).delete(COOKIE);
}

export async function memberIdFromCookie(): Promise<number | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  return sig && safeEqual(sig, sign(id)) && /^\d+$/.test(id) ? Number(id) : null;
}
