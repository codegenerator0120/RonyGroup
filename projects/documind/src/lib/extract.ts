// Rule-based extraction: action items (who does what, by when) and dates & amounts.
import type { Doc, Sentence } from "./doc.ts";

const MONTH = "(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)";
const WEEKDAY = "(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)";
const DATE = `(?:\\d{1,2}(?:st|nd|rd|th)? ${MONTH}(?: \\d{4})?|${MONTH} \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}/\\d{1,2}/\\d{2,4})`;

const DUE: RegExp[] = [
  new RegExp(`\\b(?:by|before|until|no later than) (?:the )?(?:end of (?:the )?(?:day|week|month|year|${MONTH})|${WEEKDAY}|tomorrow|tonight|next week|${DATE}|the \\d{1,2}(?:st|nd|rd|th))`, "i"),
  new RegExp(`\\bon (?:${WEEKDAY}(?: the \\d{1,2}(?:st|nd|rd|th))?|${DATE}|the \\d{1,2}(?:st|nd|rd|th)|launch (?:day|morning))`, "i"),
  new RegExp(`\\bfrom ${DATE} to ${DATE}`, "i"),
  /\bwithin \d+ (?:working |business )?(?:days|hours|weeks|months)\b/i,
  new RegExp(`\\b(?:at|after|before) (?:${WEEKDAY}(?:'s)? \\w+|the \\w+ (?:board )?meeting)`, "i"),
  new RegExp(`\\b(?:this|next) ${WEEKDAY}\\b`, "i"),
];

const MODAL = /\b(will|must|shall|needs? to|has to|have to|should|is asked to|are asked to|agreed to|is responsible for|to-?do|action item)\b/i;
const FIRST = /\b(I'll|I will|I'm going to|I am going to|we'll|we will|let me)\b/i;
const ASK = /\b(can|could|would) you\b|\bplease\b|\byou (?:can|could|should)\b/i;
const IMPERATIVE = /^(?:please\s+)?(send|review|book|prepare|share|update|call|email|check|sign|pay|make|set up|schedule|ship|hire|run|test|write|draft|finish|submit|confirm|follow up|bring|walk)\b/i;
const NOT_TASK = /\b(was|were|had been|did|has been|have been)\b|^(?:if|when|unless|any|the rent|the lease)\b/i;
const VOCATIVE = /^(?:(?:then|so|and),?\s+)?([A-Z][a-z]+), (?:can|could|would|will|please|you can|you could|you should)\b/;
const SUBJECT = /^(?:(?:then|and|also|so),?\s+)?((?:The |the )[a-z]+|[A-Z][a-z]+(?: [A-Z][a-z]+)?|Both parties|Everyone|We|I)\s+(?:will|must|shall|should|needs? to|has to|is asked to|are asked to|agreed to|is responsible for|'ll)\b/;

export type Action = { sent: number; who: string; due: string | null; score: number };

export function dueIn(text: string): string | null {
  for (const re of DUE) {
    const m = re.exec(text);
    if (m) return m[0].replace(/^(?:by|on|before|until|no later than|from|at|after) /i, (w) => w.toLowerCase());
  }
  return null;
}

function ownerOf(s: Sentence, text: string): string {
  if (s.speaker && FIRST.test(text)) return /\bwe('ll| will)\b/i.test(text) && !/\bI\b/.test(text) ? "Everyone" : s.speaker;
  const voc = VOCATIVE.exec(text);
  if (voc) return voc[1];
  const sub = SUBJECT.exec(text);
  if (sub) {
    const w = sub[1].replace(/^the /i, "");
    if (w === "I") return s.speaker ?? "Author";
    if (w === "We") return "Everyone";
    return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return "";
}

/** Finds sentences that ask someone to do something, ideally with an owner and a deadline. */
export function actions(doc: Doc, max = 8): Action[] {
  const found: Action[] = [];
  for (const s of doc.sents) {
    const b = doc.blocks[s.block];
    if (b.kind === "h" || b.kind === "title" || s.text.length < 18 || s.text.endsWith("?") && !ASK.test(s.text)) continue;
    const text = s.text;
    const modal = MODAL.test(text);
    const first = !!s.speaker && FIRST.test(text);
    const ask = ASK.test(text) && (VOCATIVE.test(text) || /\byou\b/i.test(text));
    const imp = IMPERATIVE.test(text);
    if (!modal && !first && !ask && !imp) continue;
    if (NOT_TASK.test(text) && !first) continue;
    const due = dueIn(text);
    const who = ownerOf(s, text);
    let score = (modal ? 1 : 0) + (first ? 1.5 : 0) + (ask ? 1 : 0) + (imp ? 1 : 0) + (due ? 1.5 : 0) + (who ? 1 : 0) + (b.kind === "li" ? 0.75 : 0);
    if (/\b(next steps?|plan|actions?|to-?do)\b/i.test(s.heading)) score += 0.75;
    if (/\b(may|might|could)\b/i.test(text) && !ask) score -= 1;
    if (score >= 3) found.push({ sent: s.id, who, due, score });
  }
  // the strongest ones, back in document order
  return found
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .sort((a, b) => a.sent - b.sent);
}

export type Fact = { sent: number; kind: "money" | "percent" | "date" | "duration"; value: string; at: number };

const FACTS: [Fact["kind"], RegExp][] = [
  ["money", /(?:[$€£]\s?\d{1,3}(?:,\d{3})*(?:\.\d+)?(?:\s?(?:million|billion|k)\b)?)(?: (?:per|a) (?:month|year|seat|week|hour))?/gi],
  ["percent", /\b\d+(?:\.\d+)?%/g],
  ["date", new RegExp(`\\b${DATE}\\b`, "g")],
  ["duration", /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|eighteen|twenty)(?:-| )(?:working |business )?(?:days?|weeks?|months?|years?|hours?)\b/gi],
];

/** Money, percentages, dates and durations, first mention of each, in document order. */
export function facts(doc: Doc, max = 12): Fact[] {
  const out: Fact[] = [];
  const seen = new Set<string>();
  for (const s of doc.sents) {
    if (doc.blocks[s.block].kind === "title") continue;
    for (const [kind, re] of FACTS) {
      re.lastIndex = 0;
      for (const m of s.text.matchAll(re)) {
        const value = m[0].trim();
        const key = value.toLowerCase();
        if (seen.has(key)) continue;
        // a percent inside a money match, or a year alone, adds nothing
        if (kind === "date" && /^\d{4}$/.test(value)) continue;
        seen.add(key);
        out.push({ sent: s.id, kind, value, at: m.index ?? 0 });
      }
    }
  }
  const weight = { money: 0, percent: 1, date: 2, duration: 3 };
  return out
    .sort((a, b) => weight[a.kind] - weight[b.kind] || a.sent - b.sent)
    .slice(0, max)
    .sort((a, b) => a.sent - b.sent || a.at - b.at);
}
