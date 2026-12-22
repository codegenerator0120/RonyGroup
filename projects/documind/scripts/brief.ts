// Prints the brief for each sample with keyword vectors: `node --experimental-strip-types scripts/brief.ts [id]`
import { parseText } from "../src/lib/doc.ts";
import { brief, keywordVectors, makeSearch } from "../src/lib/analyze.ts";
import { SAMPLES } from "../src/samples/index.ts";

for (const s of SAMPLES.filter((x) => !process.argv[2] || x.id === process.argv[2])) {
  const doc = parseText(s.text);
  const { vecs, query } = keywordVectors(doc);
  const b = brief(doc, vecs);
  const t = (i: number) => doc.sents[i].text;
  console.log(`\n=== ${doc.title} (${doc.sents.length} sentences, ${doc.pages} pages, transcript ${doc.transcript})`);
  console.log("SUMMARY"); b.summary.forEach((i) => console.log("  -", t(i)));
  console.log("TOPICS"); b.topics.forEach((x) => console.log(`  - [${x.label}] ${t(x.sent)} (${x.members.length})`));
  console.log("ACTIONS"); b.actions.forEach((a) => console.log(`  - ${a.who || "?"} | ${a.due ?? "-"} | ${t(a.sent)} (${a.score})`));
  console.log("FACTS"); console.log("  " + b.facts.map((f) => `${f.kind}:${f.value}`).join("  "));
  const search = makeSearch(doc, vecs, "keywords");
  for (const q of s.questions) { const a = search(q, query(q)); console.log(`Q ${q} [${a.strength}] → ${t(a.hits[0].sent)}`); }
}
