import { connection } from "next/server";
import { liveDb } from "./db";
import { requireOwner } from "./auth";

/** For pages: always rendered per request, owner only, with the demo shop caught up to now. */
export async function pageDb() {
  await connection();
  await requireOwner();
  return liveDb();
}
