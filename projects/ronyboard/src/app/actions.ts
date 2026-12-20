"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPasscode, endSession, isDemo, requireOwner, startSession } from "@/lib/auth";
import { liveDb, resetDemo } from "@/lib/db";
import { countStock, createProduct, InputError, receiveStock, recordSale, SaleError, updateProduct, type ProductInput, type SaleLine } from "@/lib/data";
import { parseMoney } from "@/lib/metrics";
import type { Category } from "@/lib/demo";

export type FormState = { error?: string; ok?: string } | null;

/* ---------- access ---------- */

const attempts = new Map<string, number[]>();

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  // A light brake on guessing: 8 tries a minute per server.
  const now = Date.now();
  const recent = (attempts.get("all") ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 8) return { error: "Too many tries. Wait a minute and try again." };
  attempts.set("all", [...recent, now]);
  if (!checkPasscode(String(form.get("passcode") ?? ""))) return { error: "That passcode isn't right." };
  await startSession();
  redirect("/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function resetDemoAction() {
  await requireOwner();
  if (!isDemo()) return;
  await resetDemo();
  revalidatePath("/", "layout");
  redirect("/");
}

/* ---------- register ---------- */

export type ChargeResult = { ok: true; id: number; total: number; items: number } | { ok: false; error: string };

export async function chargeAction(lines: SaleLine[], payment: "card" | "cash"): Promise<ChargeResult> {
  await requireOwner();
  try {
    const sale = await recordSale(await liveDb(), Array.isArray(lines) ? lines.slice(0, 60) : [], payment);
    revalidatePath("/", "layout");
    return { ok: true, ...sale };
  } catch (e) {
    if (e instanceof SaleError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "The sale didn't go through. Nothing was charged; try again." };
  }
}

/* ---------- stock & products ---------- */

const int = (v: FormDataEntryValue | null) => (v === null || String(v).trim() === "" ? NaN : Number(String(v).trim()));

async function run(fn: () => Promise<string>): Promise<FormState> {
  await requireOwner();
  try {
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof InputError) return { error: e.message };
    console.error(e);
    return { error: "Couldn't save that. Try again." };
  }
}

export async function receiveAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    const qty = int(form.get("qty"));
    const stock = await receiveStock(await liveDb(), Number(form.get("id")), qty, String(form.get("note") ?? ""));
    return `Received ${qty}. ${stock} on the shelf now.`;
  });
}

export async function countAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    const stock = await countStock(await liveDb(), Number(form.get("id")), int(form.get("count")), String(form.get("reason") ?? ""));
    return `Stock set to ${stock}.`;
  });
}

function readProduct(form: FormData): ProductInput {
  const price = parseMoney(String(form.get("price") ?? ""));
  const cost = parseMoney(String(form.get("cost") ?? ""));
  if (price === null) throw new InputError("Enter the price like 4.50.");
  if (cost === null) throw new InputError("Enter the cost like 1.20.");
  const track = form.get("track_stock") === "on";
  return {
    name: String(form.get("name") ?? ""),
    category: String(form.get("category") ?? "") as Category,
    price_cents: price,
    cost_cents: cost,
    track_stock: track,
    reorder_at: track ? int(form.get("reorder_at") || "0") : 0,
    active: form.get("active") !== null ? form.get("active") === "on" : true,
  };
}

export async function saveProductAction(_: FormState, form: FormData): Promise<FormState> {
  return run(async () => {
    await updateProduct(await liveDb(), Number(form.get("id")), { ...readProduct(form), active: form.get("active") === "on" });
    return "Saved.";
  });
}

export async function createProductAction(_: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  let id: number;
  try {
    const p = readProduct(form);
    id = await createProduct(await liveDb(), { ...p, stock: p.track_stock ? int(form.get("stock") || "0") : 0 });
  } catch (e) {
    if (e instanceof InputError) return { error: e.message };
    console.error(e);
    return { error: "Couldn't add the product. Try again." };
  }
  revalidatePath("/", "layout");
  redirect(`/products/${id}`);
}
