import { test } from "node:test";
import assert from "node:assert/strict";
import { median, mentions, parseItems, streak } from "./text";
import { ago, clockIn, duration, localNow, mondayOf, zonedToUtc } from "./time";
import { checkinFor, TEAM, workIndex } from "./team";

test("lists: one thing per line, bullets and blanks dropped, capped", () => {
  assert.deepEqual(parseItems("- Shipped the API\n\n  • Fixed   a bug  \n3. Wrote docs"), ["Shipped the API", "Fixed a bug", "Wrote docs"]);
  assert.equal(parseItems(Array(20).fill("x").join("\n")).length, 8);
  assert.equal(parseItems("a".repeat(300))[0].length, 200);
  assert.deepEqual(parseItems("   \n  "), []);
});

test("@mentions match known first names only, case-insensitive", () => {
  const s = mentions("Waiting on @tomás and @Nobody, thanks @Maya!", ["Maya Chen", "Tomás Silva"]);
  assert.deepEqual(
    s.filter((x) => x.mention).map((x) => x.mention),
    ["Tomás", "Maya"],
  );
  assert.equal(s.map((x) => x.text).join(""), "Waiting on @Tomás and @Nobody, thanks @Maya!");
  assert.equal(mentions("@Mayan", ["Maya Chen"]).some((x) => x.mention), false);
});

test("streaks skip weekends and don't break before today's post", () => {
  // Mon 14 .. Fri 18 Dec 2026, today is Mon 21 and not posted yet
  const days = new Set(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
  assert.equal(streak(days, "2026-12-21"), 5);
  days.add("2026-12-21");
  assert.equal(streak(days, "2026-12-21"), 6);
  days.delete("2026-12-16");
  assert.equal(streak(days, "2026-12-21"), 3);
});

test("median", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([]), null);
});

test("time zones: the same instant is a different local day and time", () => {
  const at = new Date("2026-12-21T17:00:00Z");
  assert.deepEqual(localNow(at, "America/Los_Angeles"), { day: "2026-12-21", minute: 9 * 60 });
  assert.deepEqual(localNow(at, "Asia/Tokyo"), { day: "2026-12-22", minute: 2 * 60 });
  assert.equal(clockIn("Asia/Kolkata", at), "10:30 PM");
  assert.equal(zonedToUtc("2026-12-22", 9 * 60 + 30, "Asia/Tokyo").toISOString(), "2026-12-22T00:30:00.000Z");
  assert.equal(mondayOf("2026-12-27"), "2026-12-21");
});

test("human durations", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  assert.equal(ago(new Date("2026-12-21T11:59:30Z"), now), "just now");
  assert.equal(ago(new Date("2026-12-21T09:00:00Z"), now), "3 h ago");
  assert.equal(duration(45 * 60_000), "45 min");
  assert.equal(duration(28 * 3_600_000), "1 d 4 h");
});

test("demo team: deterministic, weekdays only, a story that moves forward", () => {
  assert.equal(TEAM.length, 6);
  assert.deepEqual(checkinFor("tomas", "2026-12-15"), checkinFor("tomas", "2026-12-15"));
  assert.equal(checkinFor("maya", "2026-12-19"), null); // Saturday
  assert.equal(workIndex("2026-12-16") - workIndex("2026-12-15"), 1);
  assert.equal(workIndex("2026-12-21") - workIndex("2026-12-18"), 1); // Fri → Mon is one working day
  // yesterday's "doing" is today's "done" storyline: over a month everyone has both lists
  let blockers = 0;
  for (const m of TEAM) {
    for (let i = 1; i <= 28; i++) {
      const day = new Date(Date.UTC(2026, 10, i)).toISOString().slice(0, 10);
      const c = checkinFor(m.key, day);
      if (!c) continue;
      assert.ok(c.done.length >= 1 && c.doing.length >= 1);
      assert.ok(c.minute >= 360 && c.minute <= 720);
      blockers += c.blocked.length;
      for (const b of c.blocked) assert.notEqual(b.helper, m.key);
      for (const b of c.blocked) assert.ok(b.solveAfterMin > b.helpAfterMin, "solved after help");
    }
  }
  assert.ok(blockers >= 8 && blockers <= 40, `blockers over a month: ${blockers}`);
});
