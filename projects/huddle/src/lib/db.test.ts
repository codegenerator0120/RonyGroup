/** Database behaviour on a throwaway in-memory Postgres with the demo team seeded. */
process.env.PGLITE_DIR = "memory://";

import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "./db";
import { addReply, blockerBoard, blockerState, join, memberById, offerHelp, person, postCheckin, pulse, REPLY_LIMIT, solveBlocker, toggleReaction, today, week, thisMonday, type Viewer } from "./data";

const viewer = async (id: number): Promise<Viewer> => (await memberById(await db(), id)) as Viewer;
const NOW = new Date();

test("the demo team has posted, and nothing from the future shows", async () => {
  const d = await db();
  const v = await viewer(await join(d, "Sam Guest", "Europe/London", "guest"));
  const t = await today(d, v, NOW);
  assert.equal(t.members.length, 7);
  assert.ok(t.round.length + t.notYet.length === 6);
  for (const c of t.round) assert.ok(Date.parse(c.posted_at) <= NOW.getTime());
  const [{ n }] = await d.query<{ n: number }>(`select count(*)::int as n from checkins where posted_at > $1`, [NOW.toISOString()]);
  assert.ok(n > 0, "tomorrow's posts are already written ahead");
});

test("one check-in per day: posting again edits it, blocked lines become blockers", async () => {
  const d = await db();
  const v = await viewer(await join(d, "Ana Writer", "America/Toronto", "guest"));
  await assert.rejects(postCheckin(d, v, { done: "", doing: " ", blocked: "x" }, NOW), /at least one/);
  const a = await postCheckin(d, v, { done: "Shipped login", doing: "Tests", blocked: "Need keys from @Maya\nCI is red" }, NOW);
  const b = await postCheckin(d, v, { done: "Shipped login\nFixed a bug", doing: "Tests", blocked: "Need keys from @Maya" }, NOW);
  assert.equal(a.id, b.id);
  assert.equal(b.edited, true);
  const t = await today(d, v, NOW);
  assert.deepEqual(t.mine?.done, ["Shipped login", "Fixed a bug"]);
  assert.deepEqual(t.mine?.blockers.map((x) => x.text), ["Need keys from @Maya"]);
});

test("guests never see each other", async () => {
  const d = await db();
  const g1 = await viewer(await join(d, "Guest One", "UTC", "guest"));
  const g2 = await viewer(await join(d, "Guest Two", "UTC", "guest"));
  await postCheckin(d, g1, { done: "Secret stuff", doing: "More", blocked: "" }, NOW);
  const t2 = await today(d, g2, NOW);
  assert.ok(!t2.members.some((m) => m.id === g1.id));
  assert.ok(!t2.round.some((c) => c.member_id === g1.id));
  // g1 reacts and replies on a team post; g2 doesn't see it
  const teamCard = (await today(d, g1, NOW)).round[0];
  await toggleReaction(d, g1, teamCard.id, "🎉", NOW);
  await addReply(d, g1, teamCard.id, "hello from g1", NOW);
  const seen = (await today(d, g2, NOW)).round.find((c) => c.id === teamCard.id)!;
  assert.ok(!seen.replies.some((r) => r.body === "hello from g1"));
  assert.ok(!seen.reactions.some((r) => r.names.includes("Guest One")));
  // and g2 can't react to g1's post
  const g1post = (await today(d, g1, NOW)).mine!;
  await assert.rejects(toggleReaction(d, g2, g1post.id, "👍", NOW), /isn't here/);
  assert.notEqual(await pulse(d, g1, NOW), await pulse(d, g2, NOW));
});

test("reactions toggle, replies are limited", async () => {
  const d = await db();
  const v = await viewer(await join(d, "Rae Reactor", "UTC", "guest"));
  const card = (await today(d, v, NOW)).round[0];
  assert.equal(await toggleReaction(d, v, card.id, "👍", NOW), true);
  assert.equal(await toggleReaction(d, v, card.id, "👍", NOW), false);
  await assert.rejects(toggleReaction(d, v, card.id, "💩", NOW), /Unknown/);
  await assert.rejects(addReply(d, v, card.id, "   ", NOW), /Write a reply/);
  for (let i = 0; i < REPLY_LIMIT; i++) await addReply(d, v, card.id, `r${i}`, NOW);
  await assert.rejects(addReply(d, v, card.id, "one more", NOW), /a lot of replies/);
});

test("help → solve, with rules, and the board times it", async () => {
  const d = await db();
  const owner = await viewer(await join(d, "Olly Owner", "UTC", "guest"));
  const helper = await viewer(await join(d, "Hana Helper", "UTC", "member")); // team-mode member: sees guests? no — sees only non-guests
  await postCheckin(d, owner, { done: "x", doing: "y", blocked: "Need a review" }, NOW);
  const bid = (await today(d, owner, NOW)).mine!.blockers[0].id;
  await assert.rejects(offerHelp(d, owner, bid, NOW), /own blocker/);
  // a guest's blocker is invisible to everyone else
  await assert.rejects(offerHelp(d, helper, bid, NOW), /isn't here/);
  const later = new Date(NOW.getTime() + 90 * 60_000);
  await solveBlocker(d, owner, bid, later);
  assert.ok((await blockerState(d, owner, bid, later))?.solved_at);

  // team blocker: a guest offers help, then solves it, privately
  const board = await blockerBoard(d, owner, NOW);
  const teamOpen = board.open.find((b) => b.member_id !== owner.id && b.helper_id !== owner.id);
  if (teamOpen) {
    await offerHelp(d, owner, teamOpen.id, NOW);
    assert.equal((await blockerState(d, owner, teamOpen.id, NOW))?.helper_id, owner.id);
    assert.notEqual((await blockerState(d, helper, teamOpen.id, NOW))?.helper_id, owner.id, "other people don't see a guest's help");
    await solveBlocker(d, owner, teamOpen.id, later);
    assert.ok((await blockerState(d, owner, teamOpen.id, later))?.solved_at);
  }
  assert.ok(board.solved.length > 0 && board.medianMs! > 0);
});

test("week digest and person pages", async () => {
  const d = await db();
  const v = await viewer(await join(d, "Wes Weekly", "America/Los_Angeles", "guest"));
  const w = await week(d, v, thisMonday(v, NOW), NOW);
  assert.equal(w.days.length, 5);
  assert.equal(w.grid.length, (await today(d, v, NOW)).members.length);
  const lastWeek = await week(d, v, new Date(Date.parse(`${thisMonday(v, NOW)}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10), NOW);
  assert.ok(lastWeek.checkins >= 20, `last week had ${lastWeek.checkins} check-ins`);
  assert.ok(lastWeek.shipped.length >= 5);
  const maya = (await today(d, v, NOW)).members.find((m) => m.name === "Maya Chen")!;
  const p = await person(d, v, maya.id, NOW);
  assert.ok(p && p.posts.length > 5 && p.usualMin !== null);
  const other = await viewer(await join(d, "Other Guest", "UTC", "guest"));
  assert.equal(await person(d, other, v.id, NOW), null, "a guest's page is private");
});
