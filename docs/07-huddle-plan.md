# Huddle: build plan

**Division:** Rony Originals · **Status:** v1 built (2026-12-21) · **Folder:** `projects/huddle` (port 3300)

## What it is

Huddle replaces the daily stand-up meeting for remote teams. Each person posts a 30-second check-in
whenever their morning starts: **what I did, what I'm doing, what's blocking me**. Teammates read it in
their own time zone, react, reply, and offer help with blockers. No meeting, no "can everyone hear me?".

**Why this project next:** it runs entirely free (no paid services), and it shows something the portfolio
doesn't have yet: a people product with time zones, conversations and a clear habit loop.

**Web, not native.** The portfolio card said React Native. We build it as an installable web app (PWA)
instead: visitors can try it from the portfolio in one click, on phone or desktop, with nothing to
download. Same product, wider reach.

## The demo team

**Tidepool**, a six-person product studio spread over five time zones, shipping "Harbor 2.0". The team
keeps posting on its own: each person checks in around their own morning, so the feed changes through the
day, and their work has a storyline (tasks move from Doing to Done, blockers get raised and solved).

A visitor joins as a new teammate. Their posts, replies and reactions are **private to their browser**:
other visitors never see them, so the public demo stays clean.

## Pages

| Page | What you see and do |
|---|---|
| **Today** | Your check-in composer (three short lists; Enter adds a line). Then the team's round: each person's card with their local time, reactions and replies, and a "Not yet" strip showing who hasn't posted and what time it is for them. |
| **Blockers** | Every open blocker, its age and owner. "I can help" puts you on it; owner or helper marks it solved. Time to unblock is tracked. |
| **Week** | A digest you could paste into chat: who checked in which day, everything shipped, blockers opened and solved, median time to unblock. "Copy as text". |
| **Person** | One teammate's recent check-ins, their time zone, usual check-in time and streak. |

## Design

Warm and human, but not "AI-made": off-white paper, near-black ink, one accent (tomato red) used sparingly,
initials avatars in muted colours, Inter only, no gradients or glow. Mobile-first: bottom tab bar on
phones, top bar on desktop (was a sidebar before the redesign, see 11-huddle-redesign.md). Installable (web manifest + icon).

## Data

Postgres (PGlite locally). Tables: `members`, `checkins` (one per person per local day), `blockers` (one row
per blocked line, with helper and solved time), `replies`, `reactions`, `meta`. The demo generator is
seeded by date, so every day's posts are stable. Guests older than 7 days are cleaned up.

## Access

- Demo mode (no `HUDDLE_TEAM_CODE`): anyone joins as a guest teammate; guests only see the demo team and
  themselves.
- Team mode (`HUDDLE_TEAM_CODE` set): people join with the team code and a name, and everyone sees
  everyone. Signed session cookie.

## Tests

- **Unit:** time-zone helpers ("it's 6:12 AM for Kenji"), list parsing, @mentions, streaks, digest maths,
  generator determinism.
- **Database:** one check-in per person per day (editing replaces it), blocked lines become blockers, help →
  solve flow and timing, guest privacy (a guest never sees another guest's posts), rate limits.
- **Browser:** join, post, see it in the round, react and reply, help with a blocker and solve it, week digest
  copy, phone layout.

## Not in v1

Email/Slack reminders, integrations, multiple teams, file attachments.

## Build notes (v1)

- Built as planned. 13 unit/database tests and a 30-step two-browser test pass (join, post, edit, react,
  reply, solve own blocker, help and solve a team blocker, week digest, guest privacy, phone layout, leave).
- About a third of the team's blockers get no helper, so a visitor usually finds one that "needs a hand".
- Tech changed from React Native to an installable web app (decision above).
