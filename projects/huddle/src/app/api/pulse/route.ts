import { pulse } from "@/lib/data";
import { liveDb } from "@/lib/db";
import { currentViewer } from "@/lib/server";

export async function GET() {
  const v = await currentViewer();
  if (!v) return Response.json({ s: "" }, { status: 401 });
  return Response.json({ s: await pulse(await liveDb(), v) }, { headers: { "cache-control": "no-store" } });
}
