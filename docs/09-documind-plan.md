# DocuMind (Rony AI Labs): plan

The portfolio's AI Labs division had nothing a visitor could try: RonyBot and the original DocuMind both need a
paid model. This version costs nothing to run: a small AI model runs inside the visitor's browser.

## What it does

Drop in a PDF, a text file or pasted text (or open one of three samples) and DocuMind marks up the document the
way a sharp analyst would, then answers questions by pointing at the exact passage.

- **Summary**: the 3 to 6 sentences that best cover the whole document, highlighted in yellow.
- **Key points**: the document's topics (found by grouping sentences by meaning), each with a short label and
  its most representative sentence, highlighted in mint.
- **Action items**: who has to do what, and by when, highlighted in pink.
- **Dates & amounts**: money, percentages, dates and durations, each linked to where it appears.
- **Ask**: a question in plain words returns the passages that answer it, ranked, with the best sentence
  marked. If nothing matches well, it says so instead of guessing.
- Copy the brief as Markdown.

It is **extractive**: everything it shows is a sentence from the document, never made-up text. That keeps it
free (no text-writing model needed), fast, and honest. The page says so.

## Why it is free

- Embeddings: `Xenova/all-MiniLM-L6-v2` (about 23 MB, quantized) through Transformers.js, in a Web Worker.
  The browser downloads it once from the Hugging Face hub and caches it. WebGPU when available, else WASM.
- PDFs are read by pdf.js in the browser. The document never leaves the visitor's computer.
- If the model can't load (offline, blocked), it falls back to keyword statistics (TF-IDF and BM25) and says so.
- Hosting is a static site.

## Design: "Marked up"

Research: the best document-AI tools (Acrobat's PDF Spaces, Denser, PDF Pals, the Semantic Reader project)
have one thing in common: every answer highlights the exact passage in the source, not just a page number.
Readers trust what they can check. So the document is the main thing on screen, not a chat thread.

- A graphite desk with the document as a sheet of paper in the middle. The brief sits in a margin on the
  right, and a rail on the left shows the outline and a strip of where the highlights fall.
- Three highlighter colours, one per kind of finding: yellow (summary), mint (key points), pink (actions).
  Search results get a violet ring. Each brief item has a matching marker, and hovering it lights its sentence.
- The wow moment: when reading finishes, the highlighter strokes sweep across the document one by one while
  the brief fills in beside them.
- Type: Schibsted Grotesk (upright grotesk, no serif or italic display), IBM Plex Mono for page refs and counts.
- Phone: Brief and Document tabs; the brief comes first.
- Guided demo: the home page opens a sample in one click, with suggested questions for each sample.

## Samples (invented, in the Rony demo universe)

1. **Lease**: 14 Harbor Street, Unit 4, for Little Harbor Coffee (contract, 3 pages).
2. **Tidepool Q3 update to the board** (report, 3 pages).
3. **Lumen Studio: online booking launch sync** (meeting transcript, 2 pages).

## Stack

Vite + TypeScript, no framework (like Pixel Pact). Port 3500. `npm test` runs the analysis on the samples
with keyword vectors (no model needed); a browser test runs the real model.

## Build notes (v1)

- Built as planned. Unit tests: 12 (parsing, sentences, transcripts, deadlines, actions per sample, dates and
  amounts, the brief and search on every sample). A 35-step browser test reads a sample with the real model,
  asks questions (including one the document can't answer), ticks an action, copies the brief, uploads a real
  PDF, pastes text, blocks the model to check the keyword fallback, and checks the phone layout.
- With the model: first visit takes about 30 s (the 23 MB download, then cached); a document then reads in
  about 2 s. Answer thresholds are set from the samples: real answers score 0.41 to 0.74, unrelated questions
  0.08 to 0.25.
- Topic labels use the section heading when most of a topic's sentences sit in one section (contracts,
  reports); otherwise the two most distinctive words.
- A question that names a person favours what that person said or was asked to do ("What is Jonas doing?").
- The ONNX runtime (WebAssembly, 6.7 MB gzipped) is served with the site; only the model comes from the hub.
