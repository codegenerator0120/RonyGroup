# Huddle

**Skip the stand-up meeting.** A Rony Originals project.

Each person posts a 30-second check-in when their morning starts: **done, doing, blocked**. Teammates
read it in their own time zone, react, reply, and offer help with blockers.

The demo team is **Tidepool**, six people in six time zones shipping "Harbor 2.0". They keep posting on
their own: each check-in appears at that person's real local morning, and their work has a story
(yesterday's "Today" becomes today's "Done", blockers get picked up and solved). A visitor joins as a new
teammate; what they post is **private to their browser**, so the public demo stays clean.

| Page | What it does |
|---|---|
| **Today** | One sentence with where the team stands, a sun band showing night, daylight, working hours and check-ins for everyone across 24 hours, your check-in (one thing per line, @mention teammates), who hasn't checked in yet and what time it is for them, and the team's round with reactions and replies. |
| **Blockers** | Open blockers with their age. "I can help" puts you on it; the owner or helper marks it solved. Time to unblock is tracked. |
| **Week** | Who checked in each day, everything done, blockers raised and solved, median time to unblock. Copy as text for chat. |
| **Team / Person** | Everyone's local time and status; a person's usual check-in time, streak and recent posts. |

Installable as an app (web manifest), with a bottom tab bar on phones.

**Look: "Follow the sun".** Light paper background, a navy night colour and an amber sun colour taken from the
sun band itself. Red is used only for blockers. Navigation is a top bar, not a sidebar. See
[docs/11-huddle-redesign.md](../../docs/11-huddle-redesign.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:3300
npm test           # unit + database tests (in-memory Postgres)
npm run build && npm start
```

Settings live in `.env.local` (see `.env.example`).

## How it works

- **Next.js 16 + React 19**, server components and server actions, Tailwind 4, Instrument Sans only.
- **Postgres**: PGlite (embedded) locally, any Postgres in production via `DATABASE_URL`.
- **Time is a parameter.** The demo team's posts, replies, reactions and blocker help are written ahead
  with their real timestamps; every read only shows what has happened by "now". No background jobs, and
  tests can move through time.
- **One check-in per person per local day.** Posting again edits it; blocked lines become blockers, and
  unchanged blockers keep their help history.
- **Privacy by query.** Every read filters people the same way: a guest sees the team and themselves,
  never another guest (tested in the database and in a two-browser test).
- **Live without websockets.** The page polls a tiny "has anything changed" stamp every 15 seconds and
  refreshes only when it changes.

## Not in v1

Email or Slack reminders, integrations, multiple teams, attachments.
