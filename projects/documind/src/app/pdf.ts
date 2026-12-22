// Reads a PDF's text in the browser with pdf.js and rebuilds headings and paragraphs from the layout.
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { RawBlock } from "../lib/doc.ts";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

type Line = { text: string; y: number; h: number; x: number };

export async function readPdf(data: ArrayBuffer, onPage?: (n: number, total: number) => void): Promise<{ pages: RawBlock[][]; title?: string }> {
  const pdf = await pdfjs.getDocument({ data }).promise;
  const meta = await pdf.getMetadata().catch(() => null);
  const raw = (meta?.info as { Title?: string } | undefined)?.Title?.trim();
  // metadata titles are often junk: "about:blank", "Microsoft Word - draft3.docx", a URL
  const title = raw && !/^(about:|https?:|file:|untitled|microsoft word|document\d*$)|\.(docx?|pdf|pages)$/i.test(raw) ? raw : undefined;
  const pages: RawBlock[][] = [];
  const max = Math.min(pdf.numPages, 80);
  for (let n = 1; n <= max; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    // group text items into lines by their baseline
    const lines: Line[] = [];
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const [, , , d, x, y] = it.transform as number[];
      const h = Math.abs(d) || it.height || 10;
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - y) < h * 0.5) {
        last.text += (x - last.x > 1 && !last.text.endsWith(" ") && !it.str.startsWith(" ") ? " " : "") + it.str;
        last.h = Math.max(last.h, h);
      } else lines.push({ text: it.str, y, h, x });
    }
    pages.push(toBlocks(lines));
    onPage?.(n, max);
  }
  // a heading at the very top of the first page is the document's title
  if (pages[0]?.[0]?.kind === "h") pages[0][0].kind = "title";
  return { pages, title };
}

function toBlocks(lines: Line[]): RawBlock[] {
  if (!lines.length) return [];
  const heights = lines.map((l) => l.h).sort((a, b) => a - b);
  const body = heights[Math.floor(heights.length / 2)];
  const gaps = lines.slice(1).map((l, i) => lines[i].y - l.y).filter((g) => g > 0).sort((a, b) => a - b);
  const lineGap = gaps[Math.floor(gaps.length / 2)] ?? body * 1.3;
  const blocks: RawBlock[] = [];
  let buf: string[] = [];
  const flush = () => {
    if (buf.length) blocks.push({ kind: "p", text: buf.join(" ").replace(/(\w)- (\w)/g, "$1$2") });
    buf = [];
  };
  lines.forEach((l, i) => {
    const text = l.text.replace(/\s+/g, " ").trim();
    const gap = i ? lines[i - 1].y - l.y : 0;
    const big = l.h > body * 1.15;
    const short = text.length < 80 && !/[.,;:]$/.test(text);
    if (/^\d+$/.test(text) && (i === lines.length - 1 || i === 0)) return; // page numbers
    if (big && short) {
      flush();
      blocks.push({ kind: "h", text });
      return;
    }
    if (/^([•●▪–-]|\d+[.)])\s+/.test(text)) {
      flush();
      buf.push(text.replace(/^([•●▪–-]|\d+[.)])\s+/, ""));
      blocks.push({ kind: "li", text: buf.join(" ") });
      buf = [];
      return;
    }
    if (gap > lineGap * 1.45) flush();
    buf.push(text);
  });
  flush();
  return blocks;
}
