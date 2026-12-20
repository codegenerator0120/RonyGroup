/** Abuse and cost guards for the public chat endpoint. */
import { createHash, randomBytes } from "node:crypto";

export const LIMITS = {
  messageChars: 1000,
  turnsPerChat: 20,
  chatsPerHour: 5,
  /** Spend cap per chat, in micro-dollars ($0.50). */
  costPerChat: 500_000,
};

const g = globalThis as unknown as { __rbBotSalt?: string; __rbBotBusy?: Set<string> };
const salt = () => process.env.SESSION_SECRET || (g.__rbBotSalt ??= randomBytes(16).toString("hex"));

/** Visitor IPs are only ever stored as a salted hash. */
export function ipHash(req: Request): string {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  return createHash("sha256").update(`${salt()}:${ip}`).digest("hex").slice(0, 24);
}

/** One turn at a time per chat (a second tab or a double send would otherwise interleave the history). */
export function lockChat(id: string): (() => void) | null {
  const busy = (g.__rbBotBusy ??= new Set());
  if (busy.has(id)) return null;
  busy.add(id);
  return () => busy.delete(id);
}
