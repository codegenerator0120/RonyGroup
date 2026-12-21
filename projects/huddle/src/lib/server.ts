import { redirect } from "next/navigation";
import { connection } from "next/server";
import { memberIdFromCookie } from "./auth";
import { memberById, type Viewer } from "./data";
import { liveDb } from "./db";

/** The signed-in member, or null. Marks them as seen (at most every 10 minutes). */
export async function currentViewer(): Promise<Viewer | null> {
  const id = await memberIdFromCookie();
  if (!id) return null;
  const d = await liveDb();
  const m = await memberById(d, id);
  if (!m || m.kind === "team") return null;
  await d.query(`update members set last_seen = now() where id = $1 and last_seen < now() - interval '10 minutes'`, [id]);
  return m as Viewer;
}

/** For pages: per request, signed in, demo team caught up. */
export async function pageContext() {
  await connection();
  const v = await currentViewer();
  if (!v) redirect("/join");
  return { d: await liveDb(), v };
}
