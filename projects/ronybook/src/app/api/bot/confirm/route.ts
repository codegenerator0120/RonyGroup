import { revalidatePath } from "next/cache";
import { confirmProposal } from "@/bot/confirm";
import { getChat } from "@/bot/store";

export const dynamic = "force-dynamic";

/** The customer tapped Confirm on a card. Runs the proposal directly; the model is not involved. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { chatId?: unknown; proposalId?: unknown } | null;
  const chatId = typeof body?.chatId === "string" ? body.chatId : "";
  const proposalId = typeof body?.proposalId === "string" ? body.proposalId : "";
  if (!(await getChat(chatId)) || !/^[\w-]{6,30}$/.test(proposalId)) return Response.json({ ok: false, message: "That card isn't valid." }, { status: 400 });
  const result = await confirmProposal(chatId, proposalId);
  if (result.ok) revalidatePath("/dashboard");
  return Response.json(result);
}
