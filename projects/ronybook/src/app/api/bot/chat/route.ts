import { botConfigured, runTurn, type BotEvent } from "@/bot/agent";
import { LIMITS, ipHash, lockChat } from "@/bot/limits";
import { chatsStartedSince, createChat, getChat, getSettings } from "@/bot/store";

export const dynamic = "force-dynamic";

const fail = (status: number, message: string) => Response.json({ error: message }, { status });

/**
 * One customer message in, a stream of events out (Server-Sent Events):
 * chat id, text deltas, tool status lines, Confirm cards, time chips, done.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { chatId?: unknown; message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) return fail(400, "Please type a message.");
  if (message.length > LIMITS.messageChars) return fail(400, `Please keep messages under ${LIMITS.messageChars} characters.`);
  if (!(await getSettings()).enabled || !botConfigured()) return fail(503, "The assistant is offline right now. You can book online below.");

  const ip = ipHash(req);
  let chat = typeof body?.chatId === "string" ? await getChat(body.chatId) : null;
  if (!chat) {
    if ((await chatsStartedSince(ip, 60)) >= LIMITS.chatsPerHour) return fail(429, "You've started a lot of chats. Please try again later, or book online below.");
    chat = (await getChat(await createChat(ip)))!;
  }
  if (chat.user_turns >= LIMITS.turnsPerChat || chat.cost_micros >= LIMITS.costPerChat)
    return fail(429, "This chat has reached its length limit. Please start a new one, or book online below.");
  const unlock = lockChat(chat.id);
  if (!unlock) return fail(409, "I'm still answering your last message.");

  const id = chat.id;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: BotEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch {
          /* the visitor went away; the turn still finishes and is saved */
        }
      };
      try {
        send({ type: "chat", id });
        await runTurn(id, message, send);
      } finally {
        unlock();
        try {
          controller.close();
        } catch {}
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}
