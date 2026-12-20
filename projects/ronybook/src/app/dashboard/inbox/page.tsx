import Link from "next/link";
import { inboxReadAction } from "@/app/dashboard/bot/actions";
import { listInbox } from "@/bot/store";
import { requireStaff } from "@/lib/auth";
import { BUSINESS } from "@/lib/business";

export default async function Inbox() {
  await requireStaff();
  const items = await listInbox();
  const unread = items.filter((i) => !i.read).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">RonyBot · AI receptionist</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl">Inbox</h1>
        <p className="mt-1 max-w-xl text-sm text-muted">
          Messages RonyBot passed to the team because a person needed to answer.{" "}
          {unread ? `${unread} waiting for a reply.` : "All caught up."}
        </p>
      </div>
      {items.length === 0 ? (
        <p className="panel p-10 text-center text-muted">Nothing here yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((i) => {
            const isEmail = i.contact.includes("@");
            const reply = isEmail
              ? `mailto:${encodeURIComponent(i.contact)}?subject=${encodeURIComponent(`Your message to ${BUSINESS.name}`)}&body=${encodeURIComponent(`Hi ${i.name.split(" ")[0]},\n\n`)}`
              : `tel:${i.contact.replace(/[^\d+]/g, "")}`;
            return (
              <li key={i.id} className={`panel flex flex-col gap-4 p-5 sm:flex-row sm:items-start ${i.read ? "opacity-70" : "border-brand/30"}`}>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    {!i.read && <span className="size-2 rounded-full bg-brand" aria-label="Unread" />}
                    <span className="font-medium">{i.name}</span>
                    <span className="text-muted">{i.contact}</span>
                    <span className="ml-auto text-xs tabular-nums text-faint">{i.created_at}</span>
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{i.message}</p>
                  {i.chat_id && (
                    <Link href={`/dashboard/bot?chat=${i.chat_id}`} className="mt-2 inline-block text-xs text-brand-ink hover:underline">
                      Read the conversation →
                    </Link>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <a href={reply} className="btn-brand px-4 py-2 text-xs">{isEmail ? "Reply by email" : "Call back"}</a>
                  <form action={inboxReadAction}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="read" value={i.read ? "0" : "1"} />
                    <button type="submit" className="btn-ghost px-3 py-2 text-xs">{i.read ? "Mark unread" : "Mark done"}</button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
