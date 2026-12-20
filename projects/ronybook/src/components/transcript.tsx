import type { StoredMessage } from "@/bot/store";
import { TOOL_STATUS } from "@/bot/tools";

type Block = { type: string; text?: string; name?: string; is_error?: boolean; content?: unknown };

/** A stored RonyBot conversation, as the owner reads it: customer, bot, and the tools it used in between. */
export function Transcript({ messages, pendingEvent }: { messages: StoredMessage[]; pendingEvent?: string | null }) {
  const items: React.ReactNode[] = [];
  // a Confirm click reaches the model with the next message; until then it's held on the chat
  const all = pendingEvent ? [...messages, { id: -1, role: "system" as const, content: pendingEvent, created_at: "" }] : messages;
  for (const m of all) {
    if (m.role === "system") {
      const text = String(m.content);
      const event = text.split("\n").find((l) => l.includes("tapped Confirm"));
      if (event)
        items.push(
          <p key={`e${m.id}`} className="mx-auto w-fit rounded-full border border-ok/30 bg-ok/10 px-3 py-1 text-xs text-ok">
            {/failed:/.test(event) ? "!" : "✓"}{" "}
            {event
              .replace(/^The customer tapped Confirm on the (\w+) card\. Result: /, (_, k) => `Customer confirmed the ${k}: `)
              .replace(/^The customer tapped Confirm on the (\w+) card, but it failed: /, (_, k) => `Confirm on the ${k} failed: `)}
          </p>,
        );
      continue;
    }
    const blocks: Block[] = Array.isArray(m.content) ? (m.content as Block[]) : [{ type: "text", text: String(m.content) }];
    for (const [i, b] of blocks.entries()) {
      const key = `${m.id}-${i}`;
      if (b.type === "text" && b.text?.trim())
        items.push(
          m.role === "user" ? (
            <div key={key} className="flex justify-end">
              <p className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand/15 px-3.5 py-2 text-sm text-ink">{b.text}</p>
            </div>
          ) : (
            <div key={key} className="flex">
              <p className="max-w-[80%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-line bg-surface-2 px-3.5 py-2 text-sm text-ink">{b.text}</p>
            </div>
          ),
        );
      if (b.type === "tool_use")
        items.push(
          <p key={key} className="flex items-center gap-2 pl-1 text-xs text-faint">
            <span aria-hidden className="text-brand-ink">⚙</span> {TOOL_STATUS[b.name ?? ""] ?? b.name} <code className="text-[11px] text-faint">{b.name}</code>
          </p>,
        );
      if (b.type === "tool_result" && b.is_error)
        items.push(
          <p key={key} className="pl-6 text-xs text-warn">
            ↳ {String(b.content).slice(0, 160)}
          </p>,
        );
    }
  }
  return <div className="space-y-3">{items}</div>;
}
