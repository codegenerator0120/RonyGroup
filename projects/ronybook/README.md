# RonyBook

**Appointment booking for salons & clinics.** A Rony Studio project.

Customers book in under a minute; staff see their day at a glance. RonyBook ships with a demo business,
*Lumen Studio*, so it looks and works like a real salon from the first run.

**Two faces, one product**
- **The salon's booking site** (`/`): chalk, ink and one chair-green, with signage type (Archivo at its
  condensed width). A live board of next openings, the services as a printed price list, then **the book**:
  a day strip and one column of open times per stylist, so a single tap picks the person and the time. An
  appointment card fills in as you go; the confirmation page shows it filled in. Sticky booking bar on phones.
- **The owner's dashboard** (`/dashboard`): a front desk, not an admin template. The week is the date picker,
  the day is one sentence (with change vs the same day last week), a **Front desk** list (In the chair, Up
  next, Later today, Done) and the day's appointment book, ruled every 15 minutes and coloured by service.
  Plus services, team and emails. Design notes: [docs/10-ronybook-redesign.md](../../docs/10-ronybook-redesign.md).
- **RonyBot, the AI receptionist** (Rony AI Labs): a chat bubble on the booking site. Customers ask in their
  own words ("haircut with Ava Saturday morning?"), get real open times as tappable chips, and book, move or
  cancel through **Confirm cards**. The owner gets Conversations, an Inbox for handoffs, and Bot settings.
  See [RonyBot](#ronybot-ai-receptionist) below.
- **Demo mode:** while no `DASHBOARD_PASSCODE` is set, a slim bar explains the demo and offers
  **Explore as the owner** (`/demo`), which opens the dashboard with a short guided welcome. No passcode needed.

## Features (v1.1)

**For customers** (`/`)
- Pick a service → a person (or "anyone available") → a day and time → name and email. Done.
- Only truly open times are offered: working hours, existing bookings, and minimum notice are all respected.
- A booking page (`/b/<code>`) with an **Add to calendar** (.ics) button and online cancellation (up to 2 hours before).
- **Deposits:** services can require a deposit paid online (Stripe Checkout). The time is held for 30 minutes
  while the customer pays; unpaid holds are released automatically. Cancelling in time refunds the deposit.
- **Emails:** a confirmation on booking, a reminder the day before, and a notice if an appointment is cancelled.

**For staff** (`/dashboard`, passcode protected)
- **Calendar:** a day view with one column per person, off-hours shading, a live "now" line, daily stats,
  and appointment details with one-click *completed / no-show / cancelled / restore*.
- **Services:** names, descriptions, durations, prices, and whether each can be booked online.
- **Team:** each person's color, role, services, and weekly working hours.
- **Emails:** every email sent, with a preview, and a button to send due reminders now.

**Built to be trusted**
- No double bookings: a booking re-checks the slot inside a transaction while holding a lock on the staff
  member, so two customers can never get the same person at the same time (tested with a real race).
- "Anyone available" spreads work to the least busy person.
- Payments are confirmed by Stripe's signed webhook (and re-checked when the customer returns), never by the
  browser. If a hold expired and someone else took the time before the payment landed, the deposit is
  refunded automatically and the customer is told.
- Each booking gets each kind of email at most once, even if the reminder job runs twice.
- Every staff page and staff action checks the session itself (signed, httpOnly cookie).

## RonyBot (AI receptionist)

RonyBot runs on Claude (`claude-opus-5-5`) through the Messages API with our own agent loop
(`src/bot/agent.ts`). Conversations are stored in RonyBook's own Postgres.

**How it stays safe and honest**
- **The model never touches the database.** It can only call nine tools (`src/bot/tools.ts`): studio info,
  services, team, open times, look up a booking, and *propose* a booking, cancellation, move or handoff.
  Every input is validated again on the server, and the tools use the same availability engine and
  lifecycle as the booking page. That keeps one set of rules for double bookings, notice, the 2-hour
  cutoff, deposits and refunds.
- **Nothing changes without a click.** `propose_*` tools only create a card. The customer's **Confirm** goes
  straight to `/api/bot/confirm`, not through the model. A card works once, expires after 10 minutes, and
  only works in the chat that made it. Prompt injection ("cancel everyone's bookings") has nothing to act with.
- **Privacy:** a booking can only be looked up with its code *and* email, with the same answer for "wrong
  code" and "wrong email". Visitor IPs are stored only as a salted hash. Transcripts are deleted after 30 days.
- **Costs and abuse:** 1,000 characters per message, 20 messages per chat, 5 new chats per hour per visitor,
  and a $0.50 spend cap per chat. Each chat's cost is shown on the dashboard.
- **Model settings:** effort `low` (it's chat). Prompt caching covers the fixed instructions and tool
  definitions and the conversation so far. Live data comes from tools, so an owner's edit never breaks the
  cache. **Server-side fallbacks** are on, so if Claude declines a reply on safety grounds, the API retries
  it on a fallback model in the same call.
- **Off switch:** with no `ANTHROPIC_API_KEY`, or with the bot turned off in Bot settings, the bubble
  becomes a plain "Book online" button.

**Turn it on:** set `ANTHROPIC_API_KEY` on the server and restart. A typical booking chat costs roughly
$0.10–0.15 on Opus 5.5. Set `RONYBOT_MODEL` to try another model.

**Test it without an API key:** `scripts/fake-claude.mjs` is a scripted stand-in for the Claude API (not an
AI). It speaks the real streaming protocol, so the SDK, agent loop, tools, cards and widget all run for real:

```bash
node scripts/fake-claude.mjs &     # http://127.0.0.1:4010
ANTHROPIC_BASE_URL=http://127.0.0.1:4010 ANTHROPIC_API_KEY=test npm start
# then ask the bubble: "Is there parking?" or "I'd like to book a haircut."
```

## Run it

```bash
cd projects/ronybook
npm install
npm run dev        # http://localhost:3100
```

- Booking page: http://localhost:3100
- Staff dashboard: http://localhost:3100/login (demo passcode: `ronybook`)

No database setup needed: without `DATABASE_URL`, RonyBook uses **PGlite**, a real Postgres that runs
inside Node and stores its data in `./.data`. Delete that folder to reset the demo.

## Configuration

Copy `.env.example` to `.env.local`:

| Variable | What it does |
|---|---|
| `DATABASE_URL` | A Postgres connection string (e.g. Neon, Supabase). Required for serverless hosting such as Vercel. |
| `DASHBOARD_PASSCODE` | Staff passcode. Setting it also hides the demo hint on the login page. |
| `SESSION_SECRET` | Long random string that signs staff sessions. |
| `BUSINESS_TZ` | The business's time zone, e.g. `America/New_York`. |
| `STRIPE_SECRET_KEY` | Turns on real Stripe Checkout for deposits. Without it, a clearly labelled demo checkout is used (no card data). |
| `STRIPE_WEBHOOK_SECRET` | Verifies Stripe's calls to `/api/stripe/webhook`. Locally: `stripe listen --forward-to localhost:3100/api/stripe/webhook`. |
| `APP_URL` | Public base URL for Stripe return links and links in emails. |
| `RESEND_API_KEY` / `EMAIL_FROM` | Delivers email through Resend. Without a key, emails are only logged on the dashboard's Emails page. |
| `ANTHROPIC_API_KEY` | Turns on RonyBot. Without it, the chat bubble is a "Book online" button. |
| `RONYBOT_MODEL` | Optional model override (default `claude-opus-5-5`). |
| `CRON_SECRET` | Protects `GET /api/cron/housekeeping` (send reminders, release holds) for serverless hosts. `vercel.json` schedules it daily; on a normal server a built-in timer runs it every minute. |

The business name, address, slot size, booking window, and notice rules live in `src/lib/business.ts`.

## Tests

```bash
npm test           # availability engine + RonyBot's tools against an in-memory Postgres:
                   # validation, Confirm once/expiry/other chat, races, lookup privacy, cancel/move cutoffs, retention
npm run typecheck
```

## Tech

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL (postgres.js / PGlite) · Claude API (`@anthropic-ai/sdk`)

## Roadmap

- [x] **Payments:** Stripe Checkout deposits for selected services, with automatic refunds
- [x] **Reminders:** email the day before (SMS next)
- [x] **RonyBot:** an AI receptionist that answers questions and books, moves and cancels through RonyBook
- [ ] RonyBot evals: about 40 scripted conversations graded on tool calls + tone (needs an API key)
- [ ] Time off and breaks per staff member
- [ ] Multiple locations
