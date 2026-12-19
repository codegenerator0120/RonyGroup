# RonyBook

**Appointment booking for salons & clinics.** A Rony Studio project.

Customers book in under a minute; staff see their day at a glance. RonyBook ships with a demo business,
*Lumen Studio*, so it looks and works like a real salon from the first run.

## Features (v1)

**For customers** (`/`)
- Pick a service → a person (or "anyone available") → a day and time → name and email. Done.
- Only truly open times are offered: working hours, existing bookings, and minimum notice are all respected.
- A booking page (`/b/<code>`) with an **Add to calendar** (.ics) button and online cancellation (up to 2 hours before).

**For staff** (`/dashboard`, passcode protected)
- **Calendar:** a day view with one column per person, off-hours shading, a live "now" line, daily stats,
  and appointment details with one-click *completed / no-show / cancelled / restore*.
- **Services:** names, descriptions, durations, prices, and whether each can be booked online.
- **Team:** each person's color, role, services, and weekly working hours.

**Built to be trusted**
- No double bookings: a booking re-checks the slot inside a transaction while holding a lock on the staff
  member, so two customers can never get the same person at the same time (tested with a real race).
- "Anyone available" spreads work to the least busy person.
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

The business name, address, slot size, booking window, and notice rules live in `src/lib/business.ts`.

## Tests

```bash
npm test           # availability engine: slots, overlaps, notice, team merging, time zones
npm run typecheck
```

## Tech

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL (postgres.js / PGlite)

## Roadmap

- [ ] **Payments:** Stripe Checkout deposits for selected services
- [ ] **Reminders:** email/SMS the day before
- [ ] Time off and breaks per staff member
- [ ] Multiple locations
