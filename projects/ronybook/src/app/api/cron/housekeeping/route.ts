import { timingSafeEqual } from "node:crypto";
import { housekeeping } from "@/lib/lifecycle";

/**
 * Scheduled chores for serverless hosting (e.g. a Vercel Cron every 15 minutes):
 * sends reminders for the next 24 hours and releases unpaid holds.
 * Requires `Authorization: Bearer <CRON_SECRET>`. Self-hosted servers run this on a timer instead.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok = !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new Response("Unauthorized", { status: 401 });
  return Response.json(await housekeeping());
}
