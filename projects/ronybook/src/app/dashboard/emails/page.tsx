import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { listOutbox } from "@/lib/data";
import { RunRemindersButton } from "@/components/run-reminders";

const KIND_LABEL: Record<string, string> = { confirmation: "Confirmation", reminder: "Reminder", cancellation: "Cancellation", rescheduled: "New time" };
const STATUS_STYLE: Record<string, string> = {
  sent: "bg-ok/10 text-ok",
  logged: "bg-ink/5 text-muted",
  failed: "bg-bad/10 text-bad",
};

export default async function Emails({ searchParams }: PageProps<"/dashboard/emails">) {
  await requireStaff();
  const sp = await searchParams;
  const rows = await listOutbox(100);
  const selected = rows.find((r) => r.id === Number(sp.id)) ?? rows[0] ?? null;
  const live = !!process.env.RESEND_API_KEY;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">Emails</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Every confirmation, reminder and cancellation the studio sends.{" "}
            {live
              ? "Emails are delivered through Resend."
              : "No RESEND_API_KEY is set, so emails are logged here instead of being delivered."}
          </p>
        </div>
        <RunRemindersButton />
      </div>

      {rows.length === 0 ? (
        <p className="panel p-10 text-center text-muted">No emails yet. They appear here as customers book.</p>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ul className="panel divide-y divide-line overflow-hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/dashboard/emails?id=${r.id}`}
                  scroll={false}
                  aria-current={selected?.id === r.id ? "true" : undefined}
                  className={`block px-4 py-3 transition-colors hover:bg-ink/[0.03] ${selected?.id === r.id ? "bg-brand/[0.05]" : ""}`}
                >
                  <span className="flex items-center gap-2 text-xs text-muted">
                    <span className="font-medium text-ink">{KIND_LABEL[r.kind] ?? r.kind}</span>
                    <span className={`rounded-full px-2 py-0.5 ${STATUS_STYLE[r.status]}`}>{r.status}</span>
                    <span className="ml-auto tabular-nums">{r.created_at}</span>
                  </span>
                  <span className="mt-1 block truncate text-sm">{r.subject}</span>
                  <span className="block truncate text-xs text-muted">to {r.to_email}</span>
                  {r.error && <span className="mt-1 block truncate text-xs text-bad">{r.error}</span>}
                </Link>
              </li>
            ))}
          </ul>

          {selected && (
            <section aria-label="Email preview" className="panel overflow-hidden xl:sticky xl:top-24">
              <div className="border-b border-line px-4 py-3 text-sm">
                <p className="truncate font-medium">{selected.subject}</p>
                <p className="truncate text-xs text-muted">to {selected.to_email}</p>
              </div>
              {/* sandboxed: no scripts, no same-origin access */}
              <iframe title="Email preview" sandbox="" srcDoc={selected.html} className="h-[560px] w-full bg-white" />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
