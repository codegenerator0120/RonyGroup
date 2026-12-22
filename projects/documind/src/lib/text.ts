// Keyword statistics: tokens, TF-IDF vectors (the fallback when the model can't load) and BM25 search.

const STOP = new Set(
  "feel need needs say says said got get going goes come came first second third last next together still mostly most much many rose fell made make like want think know thing things really well able a an and are as at be been but by can could did do does for from had has have he her his i if in into is it its me my no not of on or our she so than that the their them then there these they this to too us was we were what when where which who why will with would you your about after all also any each just more most only other over same some such up very".split(" "),
);

export function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ied")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function tokens(text: string): string[] {
  return (text.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9$%]+/g) ?? []).filter((w) => !STOP.has(w) && w.length > 1).map(stem);
}

export type Vec = Float32Array;

export function normalize(v: Vec): Vec {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

export function dot(a: Vec, b: Vec): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

const DIM = 2048;
function hash(w: string) {
  let h = 2166136261;
  for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w.charCodeAt(i), 16777619);
  return (h >>> 0) % DIM;
}

/** TF-IDF vectors (hashed to a fixed size), one per text, normalised. Also returns a function for queries. */
export function tfidf(texts: string[]) {
  const toks = texts.map(tokens);
  const df = new Map<string, number>();
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const N = texts.length;
  const idf = (w: string) => Math.log(1 + N / (1 + (df.get(w) ?? 0)));
  const embed = (t: string[]) => {
    const v = new Float32Array(DIM);
    for (const w of t) v[hash(w)] += idf(w);
    return normalize(v);
  };
  return { vecs: toks.map(embed), query: (q: string) => embed(tokens(q)), df, N };
}

/** BM25 keyword scores for every text. */
export function bm25(texts: string[]) {
  const toks = texts.map(tokens);
  const N = toks.length;
  const avg = toks.reduce((s, t) => s + t.length, 0) / Math.max(1, N);
  const df = new Map<string, number>();
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const tf = toks.map((t) => {
    const m = new Map<string, number>();
    for (const w of t) m.set(w, (m.get(w) ?? 0) + 1);
    return m;
  });
  return (query: string): Float32Array => {
    const q = [...new Set(tokens(query))];
    const out = new Float32Array(N);
    const k1 = 1.4;
    const b = 0.75;
    for (const w of q) {
      const n = df.get(w);
      if (!n) continue;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      for (let i = 0; i < N; i++) {
        const f = tf[i].get(w);
        if (!f) continue;
        out[i] += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks[i].length) / avg));
      }
    }
    return out;
  };
}

/** Words that set a group of texts apart from the whole document. */
export function distinctive(group: string[], all: { df: Map<string, number>; N: number }, n = 3): string[] {
  const counts = new Map<string, { c: number; word: string }>();
  for (const text of group) {
    const raw = text.toLowerCase().replace(/[’']/g, "").match(/[a-z][a-z-]+/g) ?? [];
    const seen = new Set<string>();
    for (const word of raw) {
      if (STOP.has(word) || word.length < 4) continue;
      const s = stem(word);
      if (seen.has(s)) continue;
      seen.add(s);
      const e = counts.get(s);
      if (e) e.c++;
      else counts.set(s, { c: 1, word });
    }
  }
  return [...counts.entries()]
    .filter(([, e]) => e.c >= 2 || group.length <= 2)
    .map(([s, e]) => ({ word: e.word, score: (e.c / group.length) * Math.log(1 + all.N / (all.df.get(s) ?? 1)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.word);
}
