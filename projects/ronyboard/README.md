# RonyBoard

**Sales and stock for small shops, readable in five seconds.** A Rony Studio project.

The demo shop is **Little Harbor Coffee**, a café that also sells beans and gear. It has 26 weeks of
history and keeps trading in real time, so "Today" is always today. Ring up a sale on the Register and
watch the Overview move.

| Page | What it does |
|---|---|
| **Overview** | One range control (Today, 7, 30, 90 days). Revenue, orders, average order and gross margin, each compared with the previous period in words and an arrow. Revenue per day (per hour for Today), top products, sales by category, busiest hours, and what to reorder. |
| **Sales** | Every order, newest first, filter by payment, open one for its lines and margin, export to CSV. |
| **Products** | Price, cost, margin, units sold, stock, **days of cover**, and status (OK / Low / Out, always an icon and a word). Receive deliveries, record stock counts, edit or add products. |
| **Register** | A small point of sale. Tap products, card or cash, charge. |

## Run it

```bash
npm install
npm run dev        # http://localhost:3200
```

The first start builds the demo database in `./.data` (about 10 seconds). Delete that folder, or press
**Reset demo data**, to start fresh.

```bash
npm test           # unit + database tests (in-memory Postgres)
npm run build && npm start
```

Settings live in `.env.local` (see `.env.example`). Without `DASHBOARD_PASSCODE` the app runs in demo mode.

## How it works

- **Next.js 16 + React 19**, server components and server actions. Tailwind 4. Bricolage Grotesque (display), Geist (UI), Geist Mono (times, order numbers, receipts).
- **Postgres**: PGlite (embedded) locally, any Postgres in production via `DATABASE_URL`.
- Tables: `products`, `orders`, `order_items`, `stock_moves`. Stock is never edited without a matching
  move, so the number on the shelf can always be explained. `stock >= 0` is a database rule.
- **A sale is one transaction.** It locks the products, refuses stock that isn't there, and writes the
  order, its items and the stock moves together. Two registers selling the last item can't both succeed
  (tested).
- **Comparisons are fair.** 7 days at 9:40 AM compares with the 7 days before, also cut at 9:40 AM. Today
  compares with the same weekday last week, same time.
- **The demo generator** is seeded by date, so the same day always has the same orders: a morning rush, a
  lunch bump, busier weekends, slow growth, weekly deliveries. A stock count six days ago sets up one
  sold-out and two low items.
- **Charts** are hand-drawn SVG/HTML following our data-viz rules: thin columns with a rounded top and a
  square base, hairline grid, one colour per series, a colour-blind-checked category palette, values on
  hover *and* keyboard focus (arrow keys), and a Table view on every chart.

## Not in v1

Multiple shops, staff accounts, supplier purchase orders, card terminals, online-store sync.
