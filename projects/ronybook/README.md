# RonyBook

**Appointment booking for salons & clinics.** A Rony Studio project.

Customers book in under a minute; staff see their day at a glance. RonyBook ships with a demo business,
*Lumen Studio*, so it looks and works like a real salon from the first run.

**Two faces, one product**
- **The salon's booking site** (`/`): a warm, editorial design with a live "next openings" panel straight
  from the availability engine, artwork for every service (photo slots ready: `src/lib/look.ts`), a
  four-step booking flow with a live "ticket" summary, team and visit sections. Mobile-first, with a
  sticky booking bar on phones.
- **The owner's dashboard** (`/dashboard`): a dark product UI with KPI tiles (change vs the same day last
  week), a week chart, the day calendar, services, team and emails.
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
| `CRON_SECRET` | Protects `GET /api/cron/housekeeping` (send reminders, release holds) for serverless hosts. `vercel.json` schedules it daily; on a normal server a built-in timer runs it every minute. |

The business name, address, slot size, booking window, and notice rules live in `src/lib/business.ts`.

## Tests

```bash
npm test           # availability engine: slots, overlaps, notice, team merging, time zones
npm run typecheck
```

## Tech

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL (postgres.js / PGlite)

## Roadmap

- [x] **Payments:** Stripe Checkout deposits for selected services, with automatic refunds
- [x] **Reminders:** email the day before (SMS next)
- [ ] **RonyBot:** an AI receptionist that answers questions and books through RonyBook
- [ ] Time off and breaks per staff member
- [ ] Multiple locations
