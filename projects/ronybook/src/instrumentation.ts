/**
 * On a long-running server (local dev, `next start`, a VPS), run the booking chores every minute:
 * release unpaid holds and send reminders. Serverless hosts use /api/cron/housekeeping instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL || process.env.DISABLE_HOUSEKEEPING) return;
  const { housekeeping } = await import("./lib/lifecycle");
  const run = () =>
    housekeeping()
      .then((r) => (r.reminders || r.released) && console.log(`[housekeeping] ${r.reminders} reminders, ${r.released} holds released`))
      .catch((err) => console.error("[housekeeping]", err));
  setTimeout(run, 5_000);
  setInterval(run, 60_000).unref();
}
