# RonyBoard: build plan

**Division:** Rony Studio · **Status:** v1 built (2026-12-20) · **Folder:** `projects/ronyboard` (port 3200)

## What it is

RonyBoard is a sales and stock dashboard for small shops. An owner should be able to read it in five
seconds: how much the shop sold, what sold best, when it's busy, and what to reorder before it runs out.

The demo shop is **Little Harbor Coffee**, a café that also sells coffee beans and gear. Cafés have clear
daily rhythms (a morning rush, busier weekends), a product mix (drinks, bakery, retail), and retail stock
that runs out. That gives the charts a real story to tell.

**Why this project next:** it needs no paid services, and it shows a skill the portfolio doesn't have yet:
data, charts and business numbers, done properly.

## Pages

| Page | What the owner sees and does |
|---|---|
| **Overview** | One date-range control at the top (Today, 7, 30, 90 days) scopes everything. Four stat tiles (revenue, orders, average order, gross margin) each show the change vs the previous period, with an arrow and words, never colour alone. Below them: revenue per day (per hour for Today), top products, sales by category, a "busiest hours" heatmap, and a reorder list. |
| **Sales** | Every order, newest first, with time, items, payment and total. Click one for the details. Export to CSV. |
| **Products** | Price, cost, margin, stock, **days of cover** (how many days the stock lasts at the recent selling rate), and a status (OK / Low / Out, shown with an icon and a word). Receive a delivery, adjust stock, edit prices, add products. |
| **Register** | A simple point-of-sale screen. Tap products, choose card or cash, charge. The sale lowers stock and shows on the Overview at once. It's the hands-on part of the demo: visitors ring up a sale and watch the numbers move. |

## Design

- **Light, calm product UI**, unlike RonyBook's dark dashboard. White cards on a soft grey page, hairline
  borders, one blue accent, no gradients, no glow, no decorative fonts. Inter for everything; table
  numbers line up (tabular figures).
- **Charts follow our data-viz rules:** thin columns (max 24px) with a 4px rounded top, a square base and
  a hairline baseline; one colour per series; recessive axes; values on hover and keyboard focus; and a
  **Table** toggle on every chart so no number is hover-only. The palette is checked with the colour-blind
  validator.
- Works on phones: the sidebar becomes a top bar, tables scroll sideways inside their card, and the
  register becomes a single column with a sticky cart.

## Data

- Postgres (PGlite locally, like RonyBook; any Postgres in production).
- Tables: `products`, `orders`, `order_items`, `stock_moves` (every sale, delivery and adjustment).
  Stock is never edited without a matching move, so it can always be explained.
- Demo data: 26 weeks of realistic orders from a fixed random seed. It has weekday/weekend rhythm, morning
  peaks, slow growth and weekly deliveries. A couple of retail items are low and one is sold out, so the
  reorder list has something to say. Generated relative to today, so "Today" is always current.
- A sale runs in one transaction: it locks the products, refuses to sell stock that isn't there, and
  writes the order, items and stock moves together.

## Access

- Demo mode (no `DASHBOARD_PASSCODE`): open to visitors, with a slim bar saying it's sample data.
- With a passcode set: a login page and a signed session cookie (same approach as RonyBook).

## Tests

- **Unit:** date ranges and "same time last period" comparisons, deltas, days of cover, the stock status
  rules, and money formatting.
- **Database:** a sale lowers stock and writes moves; overselling is refused; two registers selling the
  last item at once can't both succeed; the totals on the Overview equal the sum of the orders.
- **End to end (browser):** ring up a sale and see it on Overview and Sales; receive stock and see the
  status change; check the date ranges, the table toggles, keyboard focus on chart marks, and phone layout
  (no sideways overflow).

## Not in v1

Multiple shops, staff accounts, supplier purchase orders, card terminals or online-store sync.

## Build notes (v1)

- Built as planned. 18 unit/database tests and a 29-step browser test pass (sale → Overview/Sales/CSV,
  receive stock, bad input, ranges, table views, keyboard read-outs, phone layout, demo reset).
- The demo shop keeps trading: each visit fills in orders since the last one (deterministic per day),
  so "Today" is always live. `RONYBOARD_DEMO_TRADING=off` stops it.
- Busiest hours always use full days (at least 7), so a half-finished today doesn't drag its weekday down.
- Seeding 26 weeks (~23k orders) takes about 10 s on the first start.
