// The brief (summary, key points, actions, facts) and question search, from sentence vectors.
// Vectors come from the in-browser model, or from TF-IDF when the model isn't available.
import { contextText, type Doc } from "./doc.ts";
import { actions, facts, type Action, type Fact } from "./extract.ts";
import { bm25, distinctive, dot, normalize, tfidf, tokens, type Vec } from "./text.ts";

export type Topic = { label: string; sent: number; members: number[] };
export type Brief = { summary: number[]; topics: Topic[]; actions: Action[]; facts: Fact[] };
export type Mode = "model" | "keywords";

/** Sentences worth considering: real prose of a reasonable length. */
function candidates(doc: Doc): number[] {
  return doc.sents
    .filter((s) => {
      const k = doc.blocks[s.block].kind;
      return (k === "p" || k === "li") && s.text.length >= 40 && s.text.length <= 360 && !s.text.endsWith("?");
    })
    .map((s) => s.id);
}

function mean(vs: Vec[]): Vec {
  const out = new Float32Array(vs[0].length);
  for (const v of vs) for (let i = 0; i < v.length; i++) out[i] += v[i];
  return normalize(out);
}

/** Picks k items by score while keeping them different from each other (maximal marginal relevance). */
function mmr(ids: number[], score: (i: number) => number, vecs: Vec[], k: number, lambda = 0.7): number[] {
  const picked: number[] = [];
  const left = new Set(ids);
  while (picked.length < k && left.size) {
    let best = -1;
    let bestScore = -Infinity;
    for (const i of left) {
      const sim = picked.length ? Math.max(...picked.map((j) => dot(vecs[i], vecs[j]))) : 0;
      const s = lambda * score(i) - (1 - lambda) * sim;
      if (s > bestScore) {
        bestScore = s;
        best = i;
      }
    }
    picked.push(best);
    left.delete(best);
  }
  return picked;
}

/** Seeded k-means on unit vectors (cosine), k-means++ start. */
function kmeans(ids: number[], vecs: Vec[], k: number, seed = 7): number[][] {
  let a = seed;
  const rand = () => ((a = (a * 1103515245 + 12345) >>> 0) / 4294967296);
  const centres: Vec[] = [vecs[ids[Math.floor(rand() * ids.length)]]];
  while (centres.length < k) {
    const d = ids.map((i) => 1 - Math.max(...centres.map((c) => dot(c, vecs[i]))));
    const total = d.reduce((s, x) => s + x * x, 0);
    let r = rand() * total;
    let pick = ids[ids.length - 1];
    for (let n = 0; n < ids.length; n++) {
      r -= d[n] * d[n];
      if (r <= 0) {
        pick = ids[n];
        break;
      }
    }
    centres.push(vecs[pick]);
  }
  let groups: number[][] = [];
  for (let iter = 0; iter < 25; iter++) {
    groups = centres.map(() => []);
    for (const i of ids) {
      let best = 0;
      let bs = -Infinity;
      centres.forEach((c, ci) => {
        const s = dot(c, vecs[i]);
        if (s > bs) {
          bs = s;
          best = ci;
        }
      });
      groups[best].push(i);
    }
    groups.forEach((g, gi) => {
      if (g.length) centres[gi] = mean(g.map((i) => vecs[i]));
    });
  }
  return groups.filter((g) => g.length);
}

export function brief(doc: Doc, vecs: Vec[]): Brief {
  const ids = candidates(doc);
  if (!ids.length) return { summary: [], topics: [], actions: actions(doc), facts: facts(doc) };
  const centre = mean(ids.map((i) => vecs[i]));
  const N = doc.sents.length;
  const firstInBlock = (i: number) => doc.blocks[doc.sents[i].block].sents[0] === i;
  // informative sentences carry numbers, dates and names; decisions matter most in meetings
  const info = (i: number) => {
    const t = doc.sents[i].text;
    const nums = Math.min(3, (t.match(/[$€£]?\d[\d,.]*%?/g) ?? []).length);
    const len = t.length;
    const decided = /\b(decided|agreed|that's decided|the plan is|we will|conclusion|in short|overall)\b/i.test(t) ? 0.08 : 0;
    const chatty = /^(yes|no|ok|okay|good|great|thanks|agreed|will do|morning)\b/i.test(t) || (doc.transcript && /\b(please|can you)\b/i.test(t)) ? 0.08 : 0;
    return 0.025 * nums + (len >= 70 && len <= 260 ? 0.03 : 0) + decided - chatty;
  };
  const central = (i: number) => dot(vecs[i], centre) + (firstInBlock(i) ? 0.05 : 0) + (i < N * 0.15 ? 0.04 : 0) + info(i);

  const n = Math.max(3, Math.min(6, Math.round(Math.sqrt(ids.length) / 1.6)));
  const summary = mmr(ids, central, vecs, n).sort((a, b) => a - b);

  // key points: group sentences by meaning, take each group's most typical sentence
  const k = Math.max(4, Math.min(6, Math.round(ids.length / 9)));
  const groups = kmeans(ids, vecs, Math.min(k, ids.length)).filter((g) => g.length >= 2);
  const all = tfidf(doc.sents.map((s) => s.text));
  const inSummary = new Set(summary);
  const topics: Topic[] = groups
    .map((g) => {
      const c = mean(g.map((i) => vecs[i]));
      const { label, heading } = topicLabel(doc, g, all);
      const ranked = g.filter((i) => !heading || doc.sents[i].heading === heading).sort((a, b) => dot(vecs[b], c) - dot(vecs[a], c));
      const sent = ranked.find((i) => !inSummary.has(i)) ?? ranked[0];
      return { label, sent, members: g.slice().sort((a, b) => a - b) };
    })
    .sort((a, b) => a.members[0] - b.members[0]);

  return { summary, topics, actions: actions(doc), facts: facts(doc) };
}

/**
 * A topic's label: the section heading most of its sentences sit under (when the document has real
 * sections), otherwise the two words that set the group apart.
 */
function topicLabel(doc: Doc, g: number[], all: { df: Map<string, number>; N: number }): { label: string; heading?: string } {
  const sections = new Set(doc.sents.map((s) => s.heading).filter(Boolean));
  const count = new Map<string, number>();
  for (const i of g) {
    const h = doc.sents[i].heading;
    if (h) count.set(h, (count.get(h) ?? 0) + 1);
  }
  const [top, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (sections.size >= 4 && n / g.length >= 0.5) return { label: top.replace(/^\d+[.)]\s*/, ""), heading: top };
  const words = distinctive(g.map((i) => doc.sents[i].text), all, 2);
  return { label: words.join(" · ") || top };
}

export type Hit = { sent: number; score: number; passage: number[] };
export type Answer = { hits: Hit[]; strength: "strong" | "partial" | "weak"; confidence: number };

/**
 * Ranks sentences for a question: meaning (vectors) plus a share of keyword overlap (BM25), and a little
 * credit from the sentences around each one. Neighbouring hits are merged into one passage.
 */
// calibrated on the samples: real answers score 0.41-0.74, unrelated questions 0.08-0.25
const STRONG = 0.45;
const PARTIAL = 0.3;

export function makeSearch(doc: Doc, vecs: Vec[], mode: Mode) {
  const texts = doc.sents.map((s) => contextText(doc, s));
  const kw = bm25(texts);
  // people: speakers and action owners. A question that names one favours what they said or were given.
  const acts = actions(doc, 50);
  const people = new Map<string, Set<number>>();
  const addP = (name: string, i: number) => {
    const k = name.toLowerCase();
    if (!people.has(k)) people.set(k, new Set());
    people.get(k)!.add(i);
  };
  for (const s of doc.sents) if (s.speaker) addP(s.speaker, s.id);
  for (const a of acts) if (a.who && a.who !== "Everyone") addP(a.who, a.sent);
  const actionSet = new Set(acts.map((a) => a.sent));
  const searchable = doc.sents.map((s) => doc.blocks[s.block].kind !== "title" && doc.blocks[s.block].kind !== "h" && tokens(s.text).length >= 3);
  return (question: string, qv: Vec, max = 4): Answer => {
    const k = kw(question);
    const kmax = Math.max(1e-6, ...k);
    const sem = vecs.map((v) => dot(v, qv));
    const named = [...people.keys()].filter((p) => new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(question));
    const about = (i: number) => {
      if (!named.length) return 0;
      let b = 0;
      for (const p of named) if (people.get(p)!.has(i)) b += actionSet.has(i) ? 0.22 : 0.08;
      return b;
    };
    const scored = doc.sents
      .filter((s) => searchable[s.id])
      .map((s) => {
        const sameBlock = (j: number) => j >= 0 && j < doc.sents.length && doc.sents[j].block === s.block;
        const ctx = Math.max(sameBlock(s.id - 1) ? sem[s.id - 1] : 0, sameBlock(s.id + 1) ? sem[s.id + 1] : 0);
        const score = (mode === "model" ? 0.8 * sem[s.id] + 0.1 * ctx + 0.2 * (k[s.id] / kmax) : 0.45 * sem[s.id] + 0.55 * (k[s.id] / kmax)) + about(s.id);
        return { sent: s.id, score };
      })
      .sort((a, b) => b.score - a.score);
    const hits: Hit[] = [];
    for (const c of scored) {
      if (hits.length >= max) break;
      if (hits.some((h) => Math.abs(h.sent - c.sent) <= 1 && doc.sents[h.sent].block === doc.sents[c.sent].block)) continue;
      const b = doc.blocks[doc.sents[c.sent].block];
      const at = b.sents.indexOf(c.sent);
      hits.push({ ...c, passage: b.sents.slice(Math.max(0, at - 1), at + 2) });
    }
    const top = hits[0] ? sem[hits[0].sent] + about(hits[0].sent) : 0;
    const kwTop = hits[0] ? k[hits[0].sent] : 0;
    const strength: Answer["strength"] =
      mode === "model" ? (top >= STRONG ? "strong" : top >= PARTIAL ? "partial" : "weak") : kwTop >= 2.5 ? "strong" : kwTop > 0 ? "partial" : "weak";
    return { hits, strength, confidence: mode === "model" ? top : kwTop };
  };
}

/** Keyword vectors for a document (the fallback when the model can't load). */
export function keywordVectors(doc: Doc) {
  const t = tfidf(doc.sents.map((s) => contextText(doc, s)));
  return { vecs: t.vecs, query: t.query };
}

/** The brief as Markdown, for copying. */
export function toMarkdown(doc: Doc, b: Brief): string {
  const ref = (i: number) => ` (p. ${doc.sents[i].page})`;
  const lines = [`# ${doc.title}`, "", "## Summary", ...b.summary.map((i) => `- ${doc.sents[i].text}${ref(i)}`), ""];
  if (b.topics.length) lines.push("## Key points", ...b.topics.map((t) => `- **${t.label}**: ${doc.sents[t.sent].text}${ref(t.sent)}`), "");
  if (b.actions.length)
    lines.push("## Action items", ...b.actions.map((a) => `- [ ] ${a.who ? `**${a.who}**: ` : ""}${doc.sents[a.sent].text}${a.due ? ` _(${a.due})_` : ""}${ref(a.sent)}`), "");
  if (b.facts.length) lines.push("## Dates & amounts", ...b.facts.map((f) => `- ${f.value}${ref(f.sent)}`), "");
  lines.push("_Made by DocuMind. Every line is quoted from the document._");
  return lines.join("\n");
}
