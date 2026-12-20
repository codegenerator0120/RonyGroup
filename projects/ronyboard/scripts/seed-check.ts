// Dev helper: seed an in-memory demo and print what it looks like.
import { db } from "../src/lib/db";
const t = Date.now();
const d = await db();
console.log("seeded in", Date.now() - t, "ms");
console.log(await d.query(`select count(*)::int orders, sum(total_cents)::float8/100 revenue, min(day)::text first, max(day)::text last from orders`));
console.log(await d.query(`select day::text, count(*)::int n, sum(total_cents)::int/100 rev from orders group by day order by day desc limit 9`));
console.log(await d.query(`select name, stock, reorder_at from products where track_stock order by sort`));
console.log(await d.query(`select p.name, p.stock, (select coalesce(sum(qty),0)::int from stock_moves m where m.product_id=p.id) moves from products p where track_stock`));
