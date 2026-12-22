import { test } from "node:test";
import assert from "node:assert/strict";
import { parseText, sentences } from "./doc.ts";
import { brief, keywordVectors, makeSearch, toMarkdown } from "./analyze.ts";
import { actions, dueIn, facts } from "./extract.ts";
import { SAMPLES } from "../samples/index.ts";

const sample = (id: string) => parseText(SAMPLES.find((s) => s.id === id)!.text);

test("text is split into title, headings, paragraphs, list items and pages", () => {
  const doc = parseText("# My doc\n\n## Part one\n\nFirst para. Second sentence here.\n\n- an item\n- another item\n\n===\n\n## Part two\n\nOn page two.");
  assert.equal(doc.title, "My doc");
  assert.equal(doc.pages, 2);
  assert.deepEqual(doc.blocks.map((b) => b.kind), ["title", "h", "p", "li", "li", "h", "p"]);
  assert.equal(doc.blocks[2].sents.length, 2);
  assert.equal(doc.sents.at(-1)!.page, 2);
  assert.equal(doc.sents.at(-1)!.heading, "Part two");
});

test("unmarked text: short lines before paragraphs become headings; the first is the title", () => {
  const doc = parseText("Quarterly notes\n\nWe did well this quarter. Sales rose.\n\nRisks ahead\n\nCosts may rise next year.");
  assert.equal(doc.title, "Quarterly notes");
  assert.equal(doc.blocks[2].kind, "h");
});

test("sentences keep abbreviations together", () => {
  assert.deepEqual(sentences("Call Dr. Lee today. Then send it, e.g. by email. Done!"), ["Call Dr. Lee today.", "Then send it, e.g. by email.", "Done!"]);
});

test("transcripts: speakers are found and kept apart from the text", () => {
  const doc = sample("meeting");
  assert.equal(doc.transcript, true);
  const s = doc.sents.find((x) => x.text.startsWith("I'll write the email"))!;
  assert.equal(s.speaker, "Marco");
});

test("due dates are found", () => {
  assert.equal(dueIn("Send it by Friday please."), "by Friday");
  assert.equal(dueIn("Pay the deposit by 15 January 2027."), "by 15 January 2027");
  assert.equal(dueIn("Start repairs within 5 working days."), "within 5 working days");
  assert.equal(dueIn("We like coffee."), null);
});

test("meeting: every promised job is an action with its owner and deadline", () => {
  const doc = sample("meeting");
  const got = actions(doc).map((a) => ({ who: a.who, due: a.due, text: doc.sents[a.sent].text }));
  const find = (start: string) => got.find((a) => a.text.startsWith(start));
  assert.deepEqual([find("I'll switch on deposits")?.who, find("I'll switch on deposits")?.due], ["Jonas", "by Thursday"]);
  assert.deepEqual([find("I'll write the email")?.who, find("I'll write the email")?.due], ["Marco", "by Friday"]);
  assert.equal(find("Ellie, can you show")?.who, "Ellie");
  assert.equal(find("Jonas, you can pull")?.due, "on 1 February");
  // talk about the past is not a job
  assert.ok(!got.some((a) => a.text.startsWith("Last winter")));
});

test("report: the Q4 plan's owners are found", () => {
  const doc = sample("report");
  const who = actions(doc).map((a) => a.who);
  for (const name of ["Daniel", "Sara", "Ines", "Leo", "Board"]) assert.ok(who.includes(name), name);
});

test("lease: dates and amounts are found once each, cleanly", () => {
  const f = facts(sample("lease"), 40).map((x) => x.value);
  for (const v of ["$4,200 per month", "$12,600", "$2,000,000", "4%", "6%", "15 January 2027", "30 days"]) assert.ok(f.includes(v), v);
  assert.equal(new Set(f).size, f.length);
  assert.ok(!f.some((v) => v.endsWith(",")));
});

for (const s of SAMPLES) {
  test(`${s.id}: the brief quotes the document and every suggested question finds a passage`, () => {
    const doc = parseText(s.text);
    const { vecs, query } = keywordVectors(doc);
    const b = brief(doc, vecs);
    assert.ok(b.summary.length >= 3 && b.summary.length <= 6, `summary ${b.summary.length}`);
    assert.deepEqual(b.summary, b.summary.slice().sort((x, y) => x - y), "summary in document order");
    assert.ok(b.topics.length >= 2, "topics");
    for (const t of b.topics) assert.ok(t.label.length > 0 && t.members.includes(t.sent));
    assert.ok(b.actions.length >= 4, "actions");
    const search = makeSearch(doc, vecs, "keywords");
    for (const q of s.questions) {
      const a = search(q, query(q));
      assert.ok(a.hits.length > 0, q);
      assert.ok(a.hits[0].passage.includes(a.hits[0].sent));
    }
    const md = toMarkdown(doc, b);
    assert.match(md, /^# /);
    for (const i of b.summary) assert.ok(md.includes(doc.sents[i].text));
  });
}

test("keyword search finds the obvious answers", () => {
  const doc = sample("lease");
  const { vecs, query } = keywordVectors(doc);
  const search = makeSearch(doc, vecs, "keywords");
  const top = (q: string) => doc.sents[search(q, query(q)).hits[0].sent].text;
  assert.match(top("How much is the deposit?"), /\$12,600/);
  assert.match(top("Can I sublet?"), /sublet/);
  assert.equal(search("zebra giraffe", query("zebra giraffe")).strength, "weak");
});
