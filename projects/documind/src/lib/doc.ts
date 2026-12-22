// A document as DocuMind sees it: pages of blocks (headings, paragraphs, list items), split into sentences.

export type BlockKind = "title" | "h" | "p" | "li";
export type RawBlock = { kind: BlockKind; text: string; speaker?: string };
export type Block = RawBlock & { page: number; sents: number[] };
export type Sentence = { id: number; text: string; block: number; page: number; heading: string; speaker?: string };
export type Doc = { title: string; pages: number; blocks: Block[]; sents: Sentence[]; transcript: boolean };

const SPEAKER = /^([A-Z][\w.'-]{1,20}(?: [A-Z][\w.'-]{1,20})?):\s+(\S.*)$/s;

/** Splits text into sentences, keeping very short fragments attached to the one before. */
export function sentences(text: string): string[] {
  const seg = new Intl.Segmenter("en", { granularity: "sentence" });
  const out: string[] = [];
  for (const { segment } of seg.segment(text)) {
    const s = segment.trim();
    if (!s) continue;
    // "e.g." or "No. 4" style splits and stray fragments join the previous sentence
    if (out.length && (s.length < 3 || /\b(?:e\.g|i\.e|No|Mr|Mrs|Ms|Dr|St|vs)\.$/.test(out[out.length - 1]))) out[out.length - 1] += " " + s;
    else out.push(s);
  }
  // very long run-ons are split at semicolons so a highlight stays readable
  return out.flatMap((s) => (s.length > 420 ? s.split(/(?<=;)\s+/) : [s]));
}

/** Builds a Doc from pages of raw blocks (from text or a PDF). */
export function buildDoc(pages: RawBlock[][], fallbackTitle = "Untitled document"): Doc {
  const blocks: Block[] = [];
  const sents: Sentence[] = [];
  let heading = "";
  let title = "";
  // a transcript has at least three "Name: ..." paragraphs
  const speakerParas = pages.flat().filter((b) => b.kind === "p" && (b.speaker || SPEAKER.test(b.text))).length;
  const transcript = speakerParas >= 3;
  pages.forEach((page, pi) => {
    for (const raw of page) {
      let { text, speaker } = raw;
      text = text.replace(/\s+/g, " ").trim();
      if (!text) continue;
      if (transcript && raw.kind === "p" && !speaker) {
        const m = SPEAKER.exec(text);
        if (m) {
          speaker = m[1];
          text = m[2];
        }
      }
      const b: Block = { kind: raw.kind, text, speaker, page: pi + 1, sents: [] };
      const bi = blocks.push(b) - 1;
      if (raw.kind === "title") title ||= text;
      if (raw.kind === "h" || raw.kind === "title") heading = raw.kind === "h" ? text : heading;
      const parts = raw.kind === "p" || raw.kind === "li" ? sentences(text) : [text];
      for (const s of parts) {
        const id = sents.length;
        sents.push({ id, text: s, block: bi, page: pi + 1, heading, speaker });
        b.sents.push(id);
      }
    }
  });
  return { title: title || fallbackTitle, pages: pages.length, blocks, sents, transcript };
}

/**
 * Plain text to a Doc. Understands a little markup (`# title`, `## heading`, `- item`) and page breaks
 * (a line of `===` or a form feed). In unmarked text, a short line without end punctuation that is
 * followed by a paragraph is treated as a heading.
 */
export function parseText(raw: string, fallbackTitle?: string): Doc {
  const pages = raw.replace(/\r\n?/g, "\n").split(/\n\s*={3,}\s*\n|\f/);
  const out: RawBlock[][] = pages.map((page) => {
    const blocks: RawBlock[] = [];
    const paras = page.split(/\n\s*\n/);
    for (const para of paras) {
      const lines = para.split("\n").map((l) => l.trim()).filter(Boolean);
      if (!lines.length) continue;
      let buf: string[] = [];
      const flush = () => {
        if (buf.length) blocks.push({ kind: "p", text: buf.join(" ") });
        buf = [];
      };
      for (const line of lines) {
        if (/^#\s+/.test(line)) {
          flush();
          blocks.push({ kind: "title", text: line.replace(/^#\s+/, "") });
        } else if (/^#{2,6}\s+/.test(line)) {
          flush();
          blocks.push({ kind: "h", text: line.replace(/^#+\s+/, "") });
        } else if (/^([-*•]|\d+[.)])\s+/.test(line)) {
          flush();
          blocks.push({ kind: "li", text: line.replace(/^([-*•]|\d+[.)])\s+/, "") });
        } else buf.push(line);
      }
      flush();
    }
    // unmarked headings: a lone short line with no end punctuation, before a paragraph
    for (let i = 0; i < blocks.length - 1; i++) {
      const b = blocks[i];
      if (b.kind === "p" && b.text.length < 70 && !/[.:;,!?]$/.test(b.text) && !SPEAKER.test(b.text) && blocks[i + 1].kind !== "h") b.kind = "h";
    }
    return blocks;
  });
  const doc = buildDoc(out, fallbackTitle);
  if (!out.flat().some((b) => b.kind === "title") && doc.blocks[0]?.kind === "h") {
    doc.blocks[0].kind = "title";
    doc.title = doc.blocks[0].text;
  }
  return doc;
}

/** The text sent to the model for a sentence: its heading gives it context. */
export const contextText = (doc: Doc, s: Sentence) =>
  (s.heading && doc.blocks[s.block].kind !== "h" ? `${s.heading.replace(/^\d+\.\s*/, "")}: ` : "") + s.text;
