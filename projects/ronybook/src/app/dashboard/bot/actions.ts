"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { saveSettings, setInboxRead } from "@/bot/store";

export type BotFormState = { error?: string; ok?: string } | undefined;

export async function saveBotSettingsAction(_: BotFormState, f: FormData): Promise<BotFormState> {
  await requireStaff();
  const greeting = String(f.get("greeting") ?? "").trim();
  const faq = String(f.get("faq") ?? "").trim();
  if (greeting.length < 10 || greeting.length > 300) return { error: "The greeting should be 10 to 300 characters." };
  if (faq.length > 4000) return { error: "FAQ notes are limited to 4,000 characters." };
  await saveSettings({ enabled: f.get("enabled") === "on", greeting, faq });
  revalidatePath("/", "layout");
  return { ok: "Saved. RonyBot uses the new notes from the next message." };
}

export async function inboxReadAction(f: FormData) {
  await requireStaff();
  await setInboxRead(Number(f.get("id")), f.get("read") === "1");
  revalidatePath("/dashboard", "layout");
}
