import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, fmtTime, fmtTime12, freeStarts, isDay, minutesUntil, nowIn, overlaps, parseTime, teamSlots, weekday } from "./slots.ts";

const H = (s: string, e: string) => ({ start: parseTime(s), end: parseTime(e) });

test("overlaps treats touching intervals as free", () => {
  assert.equal(overlaps({ start: 0, end: 30 }, { start: 30, end: 60 }), false);
  assert.equal(overlaps({ start: 0, end: 31 }, { start: 30, end: 60 }), true);
});

test("freeStarts fits the whole appointment inside working hours", () => {
  const starts = freeStarts({ hours: [H("09:00", "10:00")], busy: [], duration: 45, step: 15 });
  assert.deepEqual(starts.map(fmtTime), ["09:00", "09:15"]);
});

test("freeStarts skips anything that touches a booking", () => {
  const starts = freeStarts({ hours: [H("09:00", "11:00")], busy: [H("09:30", "10:00")], duration: 30, step: 30 });
  assert.deepEqual(starts.map(fmtTime), ["09:00", "10:00", "10:30"]);
});

test("freeStarts respects minimum notice and aligns to the step", () => {
  const starts = freeStarts({ hours: [H("09:00", "11:00")], busy: [], duration: 30, step: 15, notBefore: parseTime("09:07") });
  assert.equal(fmtTime(starts[0]), "09:15");
});

test("freeStarts handles split shifts and returns sorted unique starts", () => {
  const starts = freeStarts({ hours: [H("13:00", "14:00"), H("09:00", "10:00")], busy: [], duration: 60, step: 60 });
  assert.deepEqual(starts.map(fmtTime), ["09:00", "13:00"]);
});

test("freeStarts rejects nonsense input", () => {
  assert.deepEqual(freeStarts({ hours: [H("09:00", "10:00")], busy: [], duration: 0, step: 15 }), []);
  assert.deepEqual(freeStarts({ hours: [H("09:00", "10:00")], busy: [], duration: 90, step: 15 }), []);
});

test("teamSlots merges staff and prefers the least busy person", () => {
  const slots = teamSlots(
    [
      { staffId: 1, hours: [H("09:00", "10:00")], busy: [H("09:00", "09:30")] },
      { staffId: 2, hours: [H("09:00", "10:00")], busy: [] },
    ],
    30,
    30,
  );
  assert.deepEqual(slots, [
    { start: parseTime("09:00"), staffIds: [2] },
    { start: parseTime("09:30"), staffIds: [2, 1] },
  ]);
});

test("time formatting and parsing", () => {
  assert.equal(fmtTime12(0), "12:00 AM");
  assert.equal(fmtTime12(parseTime("12:15")), "12:15 PM");
  assert.equal(fmtTime12(parseTime("17:30")), "5:30 PM");
  assert.ok(Number.isNaN(parseTime("25:00")));
  assert.ok(Number.isNaN(parseTime("9am")));
  assert.equal(parseTime("24:00"), 1440);
});

test("day helpers", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
  assert.equal(weekday("2026-12-19"), 6);
  assert.ok(isDay("2026-12-19"));
  assert.ok(!isDay("2026-13-40"));
  assert.ok(!isDay("tomorrow"));
});

test("nowIn reads the clock in the business time zone", () => {
  const at = new Date("2026-12-19T03:30:00Z");
  assert.deepEqual(nowIn("UTC", at), { day: "2026-12-19", minute: 210 });
  assert.deepEqual(nowIn("America/New_York", at), { day: "2026-12-18", minute: 22 * 60 + 30 });
});

test("minutesUntil counts across days and months", () => {
  const now = { day: "2026-12-31", minute: 22 * 60 };
  assert.equal(minutesUntil("2026-12-31", 23 * 60, now), 60);
  assert.equal(minutesUntil("2027-01-01", 9 * 60, now), 11 * 60);
  assert.equal(minutesUntil("2026-12-30", 22 * 60, now), -1440);
});
