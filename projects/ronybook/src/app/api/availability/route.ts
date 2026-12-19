import { availability } from "@/lib/data";

/** GET /api/availability?service=1&staff=2|any → open slots per day for the booking window. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const service = Number(url.searchParams.get("service"));
  const staffRaw = url.searchParams.get("staff") ?? "any";
  const staff = staffRaw === "any" ? null : Number(staffRaw);
  if (!Number.isInteger(service) || (staff !== null && !Number.isInteger(staff)))
    return Response.json({ error: "Bad request" }, { status: 400 });
  const days = await availability(service, staff);
  return Response.json(days, { headers: { "Cache-Control": "no-store" } });
}
