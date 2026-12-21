"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkTeamCode, clearMember, isDemo, setMember } from "@/lib/auth";
import { addReply, InputError, join, offerHelp, postCheckin, solveBlocker, toggleReaction, updateMe } from "@/lib/data";
import { liveDb } from "@/lib/db";
import { currentViewer } from "@/lib/server";

export type FormState = { error?: string; ok?: string } | null;
export type ActionResult = { ok: true } | { ok: false; error: string };

async function me() {
  const v = await currentViewer();
  if (!v) redirect("/join");
  return v;
}

function fail(e: unknown): { ok: false; error: string } {
  if (e instanceof InputError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong. Try again." };
}

/* ---------- joining ---------- */

const joins = new Map<string, number[]>();

export async function joinAction(_: FormState, form: FormData): Promise<FormState> {
  // A light brake on bots: 30 joins a minute per server.
  const now = Date.now();
  const recent = (joins.get("all") ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 30) return { error: "Lots of people are joining right now. Try again in a minute." };
  joins.set("all", [...recent, now]);
  if (!isDemo() && !checkTeamCode(String(form.get("code") ?? ""))) return { error: "That team code isn't right." };
  let id: number;
  try {
    id = await join(await liveDb(), String(form.get("name") ?? ""), String(form.get("tz") ?? "UTC"), isDemo() ? "guest" : "member", String(form.get("role") ?? ""));
  } catch (e) {
    return { error: fail(e).error };
  }
  await setMember(id);
  redirect("/");
}

export async function leaveAction() {
  const v = await currentViewer();
  if (v?.kind === "guest") await (await liveDb()).query(`delete from members where id = $1 and kind = 'guest'`, [v.id]);
  await clearMember();
  redirect("/join");
}

export async function updateMeAction(_: FormState, form: FormData): Promise<FormState> {
  const v = await me();
  try {
    await updateMe(await liveDb(), v, String(form.get("name") ?? ""), String(form.get("tz") ?? ""), String(form.get("role") ?? ""));
  } catch (e) {
    return { error: fail(e).error };
  }
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

/* ---------- check-ins ---------- */

export async function postCheckinAction(_: FormState, form: FormData): Promise<FormState> {
  const v = await me();
  try {
    const r = await postCheckin(await liveDb(), v, { done: String(form.get("done") ?? ""), doing: String(form.get("doing") ?? ""), blocked: String(form.get("blocked") ?? "") });
    revalidatePath("/", "layout");
    return { ok: r.edited ? "Updated." : "Posted. Your team will see it in their morning." };
  } catch (e) {
    return { error: fail(e).error };
  }
}

export async function reactAction(checkinId: number, emoji: string): Promise<ActionResult> {
  const v = await me();
  try {
    await toggleReaction(await liveDb(), v, Number(checkinId), String(emoji));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function replyAction(checkinId: number, body: string): Promise<ActionResult> {
  const v = await me();
  try {
    await addReply(await liveDb(), v, Number(checkinId), String(body));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- blockers ---------- */

export async function helpAction(blockerId: number): Promise<ActionResult> {
  const v = await me();
  try {
    await offerHelp(await liveDb(), v, Number(blockerId));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function solveAction(blockerId: number): Promise<ActionResult> {
  const v = await me();
  try {
    await solveBlocker(await liveDb(), v, Number(blockerId));
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
