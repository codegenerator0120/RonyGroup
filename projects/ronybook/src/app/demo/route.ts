import { redirect } from "next/navigation";
import { startSession } from "@/lib/auth";

/**
 * "Explore as the owner": portfolio visitors get straight into the dashboard of the sample salon.
 * Only while the studio still runs the demo (no DASHBOARD_PASSCODE set); a real business gets the login page.
 */
export async function GET(req: Request) {
  if (process.env.DASHBOARD_PASSCODE) redirect("/login");
  // never sign anyone in from a prefetch or a link preview: only a real visit counts
  const h = req.headers;
  if (h.get("next-router-prefetch") || h.get("purpose") === "prefetch" || h.get("sec-purpose")?.includes("prefetch")) {
    return new Response(null, { status: 204 });
  }
  await startSession();
  redirect("/dashboard?tour=1");
}
