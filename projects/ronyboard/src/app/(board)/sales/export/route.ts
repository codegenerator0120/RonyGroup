import { isOwner } from "@/lib/auth";
import { exportRows } from "@/lib/data";
import { liveDb } from "@/lib/db";
import { categoryLabel } from "@/lib/demo";
import { clock, localNow, parseRange, windows } from "@/lib/metrics";

/** CSV of every item sold in the range: one row per item, ready for a spreadsheet. */
export async function GET(req: Request) {
  if (!(await isOwner())) return new Response("Not signed in", { status: 401 });
  const range = parseRange(new URL(req.url).searchParams.get("range"), "today");
  const now = localNow();
  const w = windows(range, now).current;
  const rows = await exportRows(await liveDb(), w);
  // Quote every field; neutralise leading = + - @ so a spreadsheet never runs it as a formula.
  const cell = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [
    ["Order", "Date", "Time", "Payment", "Product", "Category", "Qty", "Unit price", "Line total", "Line cost"].map(cell).join(","),
    ...rows.map((r) =>
      [r.id, r.day, clock(r.minute), r.payment, r.product, categoryLabel(r.category), r.qty, (r.price_cents / 100).toFixed(2), ((r.qty * r.price_cents) / 100).toFixed(2), ((r.qty * r.cost_cents) / 100).toFixed(2)]
        .map(cell)
        .join(","),
    ),
  ];
  return new Response(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="little-harbor-sales-${w.start}_to_${w.end}.csv"`,
      "cache-control": "no-store",
    },
  });
}
