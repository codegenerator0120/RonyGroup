# DocuMind

**Drop in a document. See what matters, marked in the text.** A Rony AI Labs project.

DocuMind reads a PDF, a text file or pasted text and highlights, right in the document:

- **Summary** (yellow): the few sentences that cover the most ground.
- **Key points** (mint): the document's topics, each with its most representative sentence.
- **Action items** (pink): who has to do what, and by when. Tick them off as you go.
- **Dates & amounts**: money, percentages, dates and durations, each linked to where it appears.

Then **ask it questions** in plain words. It points at the passages that answer them and says so when the
answer isn't in the document. Copy the brief as Markdown.

Everything it shows is a sentence from your document. It never writes new text, so it can't make things up.

## Free and private

- A small AI model (`Xenova/all-MiniLM-L6-v2`, about 23 MB) runs **in your browser** through Transformers.js,
  in a Web Worker. The browser downloads it once from the Hugging Face hub and caches it.
- PDFs are read in the browser by pdf.js. **Your document never leaves your computer.**
- No server, no API key, no account. If the model can't load (offline or blocked), DocuMind falls back to
  keyword statistics and says so.

## Run it

```bash
npm install
npm run dev      # http://localhost:3500
npm test         # the analysis on the three samples (keyword vectors, no model needed)
npm run build && npm start
node --experimental-strip-types scripts/brief.ts lease   # print a sample's brief in the terminal
```

Open a sample directly with `?sample=meeting`, `?sample=lease` or `?sample=report`.

## How it works

1. **Reads** (`src/lib/doc.ts`, `src/app/pdf.ts`): splits the text into pages, headings, paragraphs, list items
   and sentences. Transcripts ("Name: …") keep their speakers. In PDFs, headings and paragraphs are rebuilt
   from font sizes and line gaps.
2. **Understands** (`src/app/embed.worker.ts`): each sentence, with its section heading for context, becomes a
   384-number meaning vector.
3. **Marks up** (`src/lib/analyze.ts`, `src/lib/extract.ts`):
   - Summary: sentences closest to the document's overall meaning, favouring informative ones (numbers,
     decisions), picked so they don't repeat each other (maximal marginal relevance).
   - Key points: k-means groups sentences by meaning; each group's label is its section heading when there is
     one, else its two most distinctive words.
   - Actions: rules for obligations and promises ("will", "must", "I'll", "Ellie, can you…"), owners (speakers,
     names, roles such as "Tenant") and deadlines ("by Friday", "within 14 days", "on 1 February 2027").
   - Ask: meaning similarity plus a share of BM25 keyword overlap, a little credit from neighbouring
     sentences, and a boost for sentences about a person the question names. The thresholds for "Found it",
     "Probably here" and "Not clearly in this document" were set on the samples.

Vite + TypeScript, no framework. Schibsted Grotesk and IBM Plex Mono.

## Not in v1

Scanned PDFs (no OCR), Word files, more than one document at a time, written (generated) summaries.
