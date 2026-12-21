/**
 * Tidepool, the demo team: six people, six time zones, shipping "Harbor 2.0".
 * Every check-in is generated from the date (same day → same post), and the work has a story:
 * yesterday's "Today" becomes today's "Done", blockers name a teammate who helps, and get solved.
 */
import { daysBetween, isWeekend } from "./time";

export const TEAM_NAME = "Tidepool";
export const PROJECT = "Harbor 2.0";

export type TeamMember = { key: string; name: string; role: string; tz: string; color: string; usualMin: number };

export const TEAM: TeamMember[] = [
  { key: "maya", name: "Maya Chen", role: "Product lead", tz: "America/Los_Angeles", color: "#b4553a", usualMin: 8 * 60 + 40 },
  { key: "leo", name: "Leo Martin", role: "QA engineer", tz: "America/Toronto", color: "#5a6f3c", usualMin: 8 * 60 + 30 },
  { key: "tomas", name: "Tomás Silva", role: "Backend engineer", tz: "Europe/Lisbon", color: "#3d6a8a", usualMin: 9 * 60 + 15 },
  { key: "aisha", name: "Aisha Bello", role: "Product designer", tz: "Africa/Lagos", color: "#8a4f7d", usualMin: 9 * 60 },
  { key: "priya", name: "Priya Nair", role: "Frontend engineer", tz: "Asia/Kolkata", color: "#a07a2c", usualMin: 10 * 60 },
  { key: "kenji", name: "Kenji Watanabe", role: "iOS engineer", tz: "Asia/Tokyo", color: "#4a5a8f", usualMin: 9 * 60 + 30 },
];

type Plan = { work: [doing: string, done: string][]; extras: string[]; blockers: [text: string, helper: string][] };

const PLANS: Record<string, Plan> = {
  maya: {
    work: [
      ["Write the launch checklist for Harbor 2.0", "Wrote the launch checklist and shared it in #launch"],
      ["Run two user interviews on the new checkout", "Ran two checkout interviews: people want Apple Pay first"],
      ["Sort the beta feedback board into must / nice / later", "Sorted 41 beta notes, 9 are must-fix"],
      ["Plan next sprint with @Tomás and @Priya", "Sprint planned: 18 points, offline mode moved to next sprint"],
      ["Draft the pricing page copy", "Drafted the pricing page, ready for @Aisha's layout"],
      ["Check the onboarding funnel numbers", "Onboarding funnel: step 3 loses 22%, ticket opened"],
      ["Prepare Friday's demo for the client", "Demo deck ready, 12 slides, rehearsed once"],
      ["Go through known issues with support", "Support sync done, 3 issues added to the board"],
    ],
    extras: ["Answered the client's questions about dates", "1:1s with Leo and Kenji", "Reviewed the release notes"],
    blockers: [
      ["Need the final price points from finance before the pricing page can go out", "maya"],
      ["Waiting on @Tomás for order volume numbers for the client report", "tomas"],
    ],
  },
  leo: {
    work: [
      ["Regression pass on checkout (iOS + web)", "Checkout regression done: 2 bugs filed, both minor"],
      ["Write test cases for the loyalty card", "Wrote 24 test cases for the loyalty card"],
      ["Automate the login flow tests", "Login tests automated, they run in 3 min on CI"],
      ["Test offline ordering on a slow network", "Offline ordering survives a 3G cut, one retry bug filed"],
      ["Verify last sprint's bug fixes", "Verified 11 fixes, reopened 1"],
      ["Accessibility check on the new menu screens", "Menu screens pass VoiceOver, contrast fix sent to @Aisha"],
      ["Smoke test the release candidate", "RC smoke test green on 6 devices"],
    ],
    extras: ["Cleaned up the flaky test list", "Paired with Kenji on a crash repro", "Updated the device matrix"],
    blockers: [
      ["The staging build crashes on launch, need a fresh build from @Kenji", "kenji"],
      ["Staging database is empty, can't test order history. @Tomás can you reseed it?", "tomas"],
    ],
  },
  tomas: {
    work: [
      ["Build the /orders endpoint with pagination", "Shipped /orders with cursor pagination"],
      ["Add idempotency keys to payments", "Payments now take idempotency keys, double charges impossible"],
      ["Move order emails to the queue", "Order emails go through the queue now, p95 down to 180 ms"],
      ["Write the loyalty points ledger", "Loyalty ledger merged, every point has a history row"],
      ["Speed up the menu query", "Menu query from 420 ms to 35 ms with one index"],
      ["Set up staging alerts", "Staging alerts live: errors, queue depth, slow queries"],
      ["Review @Priya's API client changes", "Reviewed and merged Priya's API client"],
      ["Database backup restore drill", "Backup restore drill done in 14 min, notes in the wiki"],
    ],
    extras: ["Reviewed 3 PRs", "Fixed a timezone bug in receipts", "Upgraded Postgres on staging"],
    blockers: [
      ["Need the payment provider sandbox keys, @Maya can you request them?", "maya"],
      ["Can't merge until CI is green, the iOS job is failing. @Kenji?", "kenji"],
    ],
  },
  aisha: {
    work: [
      ["Design the empty states for order history", "Empty states for order history done, 3 variants"],
      ["Layout for the pricing page", "Pricing page layout in Figma, ready for review"],
      ["Icon set for the loyalty card", "Loyalty icons finished, exported as SVG"],
      ["Usability test the new menu with 5 people", "Menu test: 5 people, 4 found the search on their own"],
      ["Fix contrast issues @Leo found", "Fixed the contrast issues Leo found, all AA now"],
      ["Design the order-ready notification", "Order-ready notification designed for iOS and web"],
      ["Clean up the design system colours", "Design system colours down from 41 to 18"],
    ],
    extras: ["Design review with Maya", "Answered @Priya's spacing questions", "Updated the component docs"],
    blockers: [
      ["Need the real menu photos from the client, @Maya can you chase them?", "maya"],
      ["Don't know the max length of product names, @Tomás what does the API allow?", "tomas"],
    ],
  },
  priya: {
    work: [
      ["Build the order history page", "Order history page done, with infinite scroll"],
      ["Hook the pricing page up to the CMS", "Pricing page reads from the CMS now"],
      ["Typed API client for the new endpoints", "Typed API client merged, no more any in orders"],
      ["Make checkout work with keyboard only", "Checkout works with keyboard only, focus order fixed"],
      ["Cut the bundle size of the menu page", "Menu page bundle from 410 KB to 260 KB"],
      ["Loyalty card UI on web", "Loyalty card UI on web done, matches Aisha's design"],
      ["Error states for failed payments", "Failed payment states done, each with a clear next step"],
    ],
    extras: ["Reviewed Tomás's PR", "Fixed a layout bug on small phones", "Wrote tests for the cart"],
    blockers: [
      ["Waiting on @Tomás for the /orders endpoint to land on staging", "tomas"],
      ["Need final designs for the loyalty states from @Aisha", "aisha"],
    ],
  },
  kenji: {
    work: [
      ["Apple Pay in the iOS checkout", "Apple Pay works end to end in TestFlight"],
      ["Order-ready push notifications", "Push notifications for ready orders shipped to beta"],
      ["Fix the launch crash on iOS 17", "Launch crash fixed, a race in the config loader"],
      ["Offline cart on iOS", "Offline cart saves and syncs when back online"],
      ["Widgets for the next pickup", "Pickup widget done, small and medium sizes"],
      ["App Store screenshots with @Aisha", "App Store screenshots done for 3 sizes"],
      ["Speed up cold start", "Cold start from 1.9 s to 1.1 s"],
    ],
    extras: ["Updated the iOS dependencies", "Helped Leo repro a crash", "Wrote release notes for TestFlight"],
    blockers: [
      ["Push certificates expired, need @Maya to renew the Apple account", "maya"],
      ["Waiting for @Aisha's notification icon in 3 sizes", "aisha"],
    ],
  },
};

const REPLIES = [
  "Nice work 🙌",
  "Great progress",
  "I can pair on that after lunch",
  "Looks great on my phone",
  "Shout if you need a review",
  "This is going to make the demo so much better",
  "Thanks for the update!",
  "Ooh, can't wait to try it",
  "Happy to help test this",
  "Good catch",
];
const HELP_REPLIES = ["On it, give me an hour", "I'll sort this today", "Looking now", "Done, check again?"];

/* ---------- seeded randomness ---------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const rngFor = (...parts: string[]) => mulberry32(hash(parts.join(":")));

/* ---------- the generator ---------- */

const EPOCH = "2026-01-05"; // a Monday

/** How many working days since the epoch: drives where each person is in their storyline. */
export function workIndex(day: string) {
  const days = daysBetween(EPOCH, day);
  const weeks = Math.floor(days / 7);
  return weeks * 5 + Math.min(5, ((days % 7) + 7) % 7);
}

function prevWorkday(day: string) {
  let d = day;
  do d = new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  while (isWeekend(d));
  return d;
}

export type DemoBlocker = { text: string; helper: string | null; helpAfterMin: number; solveAfterMin: number; helpReply: string };
export type DemoCheckin = {
  minute: number;
  done: string[];
  doing: string[];
  blocked: DemoBlocker[];
  replies: { from: string; afterMin: number; body: string }[];
  reactions: { from: string; emoji: string; afterMin: number }[];
};

function blockerFor(key: string, day: string): DemoBlocker | null {
  const r = rngFor("blocker", key, day);
  if (r() > 0.22) return null;
  const plan = PLANS[key];
  const [text, helper] = plan.blockers[Math.floor(r() * plan.blockers.length)];
  const helperKey = helper === key ? TEAM.find((m) => m.key !== key)!.key : helper;
  const helpAfterMin = 60 + Math.floor(r() * 540); // someone picks it up within 1–10 hours
  const alone = r() < 0.35; // nobody picks it up: it waits for a hand until its owner solves it
  return {
    text,
    helper: alone ? null : helperKey,
    helpAfterMin,
    solveAfterMin: helpAfterMin + (r() < 0.2 ? 24 * 60 + Math.floor(r() * 20 * 60) : 2 * 60 + Math.floor(r() * 10 * 60)),
    helpReply: HELP_REPLIES[Math.floor(r() * HELP_REPLIES.length)],
  };
}

/** One person's check-in for one of their local days, or null (weekend / day off). */
export function checkinFor(key: string, day: string): DemoCheckin | null {
  if (isWeekend(day)) return null;
  const m = TEAM.find((t) => t.key === key)!;
  const plan = PLANS[key];
  const r = rngFor("checkin", key, day);
  if (r() < 0.06) return null; // a day off now and then

  const i = workIndex(day) + TEAM.indexOf(m) * 3;
  const [doing] = plan.work[i % plan.work.length];
  const [, doneMain] = plan.work[(i - 1 + plan.work.length * 100) % plan.work.length];
  const done = [doneMain];
  if (r() < 0.55) done.push(plan.extras[Math.floor(r() * plan.extras.length)]);
  const prev = blockerFor(key, prevWorkday(day));
  if (prev) {
    const helper = TEAM.find((t) => t.key === prev.helper);
    done.push(helper ? `Unblocked, thanks @${helper.name.split(" ")[0]}` : "Unblocked, sorted it out myself");
  }
  const doingList = [doing];
  if (r() < 0.35) doingList.push(["Reviews after lunch", "Catch up on comments", "Tidy up my notes for the demo"][Math.floor(r() * 3)]);

  const blocker = blockerFor(key, day);
  const others = TEAM.filter((t) => t.key !== key);
  const replies: DemoCheckin["replies"] = [];
  if (blocker?.helper) replies.push({ from: blocker.helper, afterMin: blocker.helpAfterMin, body: blocker.helpReply });
  const nReplies = r() < 0.45 ? (r() < 0.3 ? 2 : 1) : 0;
  for (let k = 0; k < nReplies; k++) {
    const from = others[Math.floor(r() * others.length)].key;
    if (replies.some((x) => x.from === from)) continue;
    replies.push({ from, afterMin: 20 + Math.floor(r() * 300), body: REPLIES[Math.floor(r() * REPLIES.length)] });
  }
  const reactions: DemoCheckin["reactions"] = [];
  for (const o of others) {
    if (r() < 0.38) reactions.push({ from: o.key, emoji: ["👍", "🎉", "👀", "🙌"][Math.floor(r() * 4)], afterMin: 10 + Math.floor(r() * 400) });
  }
  return {
    minute: Math.max(6 * 60, Math.min(12 * 60, m.usualMin + Math.round((r() - 0.5) * 50))),
    done,
    doing: doingList,
    blocked: blocker ? [blocker] : [],
    replies,
    reactions,
  };
}

