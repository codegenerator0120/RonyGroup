import "@fontsource-variable/schibsted-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./style.css";
import { buildDoc, contextText, parseText, type Doc } from "../lib/doc.ts";
import { brief, keywordVectors, makeSearch, toMarkdown, type Answer, type Brief, type Mode } from "../lib/analyze.ts";
import type { Vec } from "../lib/text.ts";
import { SAMPLES, type Sample } from "../samples/index.ts";
import { embed, modelState, on as onModel, warm } from "./model.ts";

const app = document.getElementById("app")!;
const live = document.getElementById("live")!;
const MAX_SENTS = 1500;

type Layer = "sum" | "key" | "act";
type View = {
  doc: Doc;
  sample?: Sample;
  mode?: Mode;
  brief?: Brief;
  search?: ReturnType<typeof makeSearch>;
  query?: (q: string) => Promise<Vec>;
  layers: Record<Layer, boolean>;
  tab: "brief" | "doc";
  ms?: number;
  answer?: { q: string; a: Answer };
  done: Set<number>;
};
let view: View | null = null;
let token = 0;

// ---------- helpers ----------

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T | null;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];
const say = (msg: string) => {
  live.textContent = "";
  requestAnimationFrame(() => (live.textContent = msg));
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const narrow = () => innerWidth < 960;

function toast(text: string) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = text;
  document.body.appendChild(t);
  say(text);
  setTimeout(() => t.classList.add("gone"), 2400);
  setTimeout(() => t.remove(), 3000);
}

const MARK = `<svg class="mark" viewBox="0 0 28 28" aria-hidden="true"><rect x="5" y="3" width="18" height="22" rx="2.5" fill="#fbfaf5"/><rect x="7.5" y="7.5" width="13" height="3.4" rx="1" fill="#fff06a"/><rect x="7.5" y="13" width="9" height="2" rx="1" fill="#c9c6bc"/><rect x="7.5" y="17.5" width="11" height="3.4" rx="1" fill="#ffb2d2"/></svg>`;
const LOCK = `<svg viewBox="0 0 16 16" aria-hidden="true" class="ico"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/></svg>`;

function topbar(inner = "") {
  return `<header class="topbar">
    <a class="brand" href="./" data-act="home" aria-label="DocuMind home">${MARK}<span class="brand-name">DocuMind</span><span class="brand-by">Rony AI Labs</span></a>
    ${inner}
    <span class="private" title="Your document is read on this device. Only the AI model is downloaded.">${LOCK} Runs in your browser. Nothing is uploaded.</span>
  </header>`;
}

// ---------- home ----------

function renderHome() {
  token++;
  view = null;
  document.title = "DocuMind: the parts that matter, marked in the text";
  history.replaceState(null, "", location.pathname);
  const cards = SAMPLES.map(
    (s, i) => `<button class="sample" data-sample="${s.id}" style="--i:${i}">
      <span class="sheet" aria-hidden="true">${sheetLines(i)}</span>
      <span class="sample-kind">${esc(s.kind)}</span>
      <span class="sample-title">${esc(s.title)}</span>
      <span class="sample-blurb">${esc(s.blurb)}</span>
    </button>`,
  ).join("");
  app.innerHTML = `${topbar()}
    <main class="home">
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">Rony AI Labs · free, private, in your browser</p>
          <h1>Drop in a document. See what matters, <span class="hl">marked in the text.</span></h1>
          <p class="lede">DocuMind highlights the summary, the key points and every action item right where they appear, then answers your questions by pointing at the passage. Everything it shows is quoted from your document. Nothing is made up.</p>
          <div class="drop" id="drop" tabindex="-1">
            <div class="drop-inner">
              <svg viewBox="0 0 24 24" class="drop-ico" aria-hidden="true"><path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <p><b>Drop a PDF or text file here</b><span>PDF, TXT or Markdown, up to 15 MB</span></p>
              <div class="drop-actions">
                <label class="btn primary">Choose a file<input type="file" id="file" accept=".pdf,.txt,.md,.markdown,text/plain,application/pdf" hidden></label>
                <button class="btn" data-act="paste">Paste text</button>
              </div>
            </div>
          </div>
        </div>
        <div class="hero-demo" aria-hidden="true">${demoSheet()}</div>
      </section>
      <section class="samples-wrap" aria-labelledby="samples-h">
        <h2 id="samples-h" class="h-small">Or open a sample</h2>
        <div class="samples">${cards}</div>
      </section>
      <section class="how" aria-labelledby="how-h">
        <h2 id="how-h" class="h-small">How it works</h2>
        <ol class="steps">
          <li><span class="n">1</span><b>Reads</b> the document and splits it into sentences, keeping its headings and pages.</li>
          <li><span class="n">2</span><b>Understands</b> each sentence with a small AI model (23 MB) that runs on this device, not on a server.</li>
          <li><span class="n">3</span><b>Marks up</b> the sentences that cover the most ground, groups the rest into topics, and finds who has to do what, by when.</li>
        </ol>
        <p class="fine">DocuMind picks sentences; it doesn't write new ones. That keeps it free, fast and honest: if something isn't in the document, it says so.</p>
      </section>
    </main>
    <footer class="foot">A <b>Rony AI Labs</b> project · <a href="https://github.com/codegenerator0120/RonyGroup/tree/main/projects/documind">Source</a></footer>`;
  const file = $<HTMLInputElement>("#file")!;
  file.addEventListener("change", () => file.files?.[0] && openFile(file.files[0]));
  // start fetching the model while the visitor looks around
  const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1200));
  idle(() => warm());
}

/** Little fake text lines with highlighter strokes, for the sample cards. */
function sheetLines(seed: number) {
  const pattern = [
    ["w90", "w70 sum", "w85", "w40"],
    ["w60 key", "w95", "w80 act", "w55"],
    ["w85", "w75 sum", "w90 act", "w35"],
  ][seed % 3];
  return `<i class="sh-title"></i>${pattern.map((c) => `<i class="ln ${c}"></i>`).join("")}`;
}

/** The hero's live specimen: a few lines of the meeting sample being marked up. */
function demoSheet() {
  return `<div class="specimen">
    <div class="spec-head"><span class="spec-kind">Meeting transcript</span><span class="spec-title">Lumen Studio: booking launch sync</span></div>
    <p><span class="who">Priya</span> <span class="m sum" style="--d:0">We want online booking live before Valentine's week, because that is our busiest week of the winter.</span></p>
    <p><span class="who">Ellie</span> I'd ask for a deposit only on the long services. <span class="m key" style="--d:1">A cut is 45 minutes, and if someone doesn't come, we usually fill it from walk-ins.</span></p>
    <p><span class="who">Priya</span> <span class="m sum" style="--d:2">A $20 deposit on any service over 90 minutes, refunded automatically if the client cancels more than 24 hours before.</span></p>
    <p><span class="who">Jonas</span> Yes. <span class="m act" style="--d:3">I'll switch on deposits for the long services and test a booking myself by Thursday.</span></p>
    <div class="spec-notes">
      <span class="note sum" style="--d:4"><i></i>Summary</span>
      <span class="note key" style="--d:5"><i></i>Key point</span>
      <span class="note act" style="--d:6"><i></i>Jonas · by Thursday</span>
    </div>
  </div>`;
}

// ---------- opening documents ----------

async function openFile(f: File) {
  if (f.size > 15 * 1024 * 1024) return toast("That file is over 15 MB. Try a smaller one.");
  const name = f.name.replace(/\.[^.]+$/, "");
  try {
    if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") {
      showOpening(`Opening ${f.name}`);
      const { readPdf } = await import("./pdf.ts");
      const { pages, title } = await readPdf(await f.arrayBuffer(), (n, total) => showOpening(`Reading page ${n} of ${total}`));
      const doc = buildDoc(pages, title || name);
      if (!doc.sents.length) return failOpen("This PDF has no text to read. It may be a scan (a picture of text).");
      return openDoc(doc);
    }
    const text = await f.text();
    if (!text.trim() || /\u0000/.test(text.slice(0, 2000))) return failOpen("That file doesn't look like text. Try a PDF, TXT or Markdown file.");
    openDoc(parseText(text, name));
  } catch (e) {
    console.warn(e);
    failOpen("That file couldn't be read. If it's a PDF, it may be protected or damaged.");
  }
}

function showOpening(msg: string) {
  const d = $("#drop");
  if (d) d.innerHTML = `<div class="drop-inner"><p class="opening"><span class="spin"></span>${esc(msg)}</p></div>`;
}
function failOpen(msg: string) {
  renderHome();
  toast(msg);
}

function openSample(id: string) {
  const s = SAMPLES.find((x) => x.id === id);
  if (!s) return renderHome();
  openDoc(parseText(s.text), s);
  history.replaceState(null, "", `?sample=${s.id}`);
}

function openDoc(doc: Doc, sample?: Sample) {
  if (doc.sents.length > MAX_SENTS) {
    const keep = new Set(doc.sents.slice(0, MAX_SENTS).map((s) => s.block));
    doc.blocks = doc.blocks.filter((_, i) => keep.has(i));
    doc.sents = doc.sents.slice(0, MAX_SENTS);
    toast(`Long document: DocuMind reads the first ${MAX_SENTS} sentences.`);
  }
  view = { doc, sample, layers: { sum: true, key: true, act: true }, tab: "brief", done: new Set() };
  document.title = `${doc.title} · DocuMind`;
  renderReader();
  void analyze();
}

// ---------- reading ----------

async function analyze() {
  const v = view!;
  const t = ++token;
  const doc = v.doc;
  const t0 = performance.now();
  const texts = doc.sents.map((s) => contextText(doc, s));
  setProgress({ step: modelState() === "ready" ? 2 : 1 });
  const offLoading = onModel((m) => {
    if (t !== token) return;
    if (m.t === "loading") setProgress({ step: 1, loaded: m.loaded, total: m.total });
    if (m.t === "ready") setProgress({ step: 2, done: 0, of: texts.length });
  });
  let vecs: Vec[];
  try {
    vecs = await embed(texts, (done, of) => t === token && setProgress({ step: 2, done, of }));
    v.mode = "model";
    v.query = async (q) => (await embed([q]))[0];
  } catch (e) {
    console.warn("DocuMind: model unavailable, using keywords", e);
    const kv = keywordVectors(doc);
    vecs = kv.vecs;
    v.mode = "keywords";
    v.query = async (q) => kv.query(q);
  } finally {
    offLoading();
  }
  if (t !== token) return;
  setProgress({ step: 3 });
  v.brief = brief(doc, vecs);
  v.search = makeSearch(doc, vecs, v.mode);
  v.ms = Math.round(performance.now() - t0);
  renderBrief(true);
  applyMarks(true);
  const b = v.brief;
  say(`Read. ${b.summary.length} summary sentences, ${b.topics.length} key points, ${b.actions.length} action items marked.`);
}

type Progress = { step: 1 | 2 | 3; loaded?: number; total?: number; done?: number; of?: number };
function setProgress(p: Progress) {
  const el = $("#brief");
  if (!el || !view) return;
  const n = view.doc.sents.length;
  const mb = (x: number) => (x / 1e6).toFixed(1);
  const pct = p.step === 1 ? (p.total ? p.loaded! / p.total : 0) : p.step === 2 ? (p.of ? p.done! / p.of : 0) : 1;
  const step = (k: number, label: string, detail = "") =>
    `<li class="${p.step > k ? "ok" : p.step === k ? "now" : ""}"><span class="dot"></span><span>${label}${detail ? `<small>${detail}</small>` : ""}</span></li>`;
  el.innerHTML = `<div class="reading" role="status" aria-live="polite">
    <p class="eyebrow">Reading</p>
    <ol class="steps-live">
      <li class="ok"><span class="dot"></span><span>Split into ${n} sentences on ${view.doc.pages} page${view.doc.pages === 1 ? "" : "s"}</span></li>
      ${step(1, "Loading the reading model", p.step === 1 ? (p.total ? `${mb(p.loaded!)} of ${mb(p.total)} MB · first time only` : "23 MB · first time only") : "")}
      ${step(2, "Understanding each sentence", p.step === 2 && p.of ? `${p.done} of ${p.of}` : "")}
      ${step(3, "Marking it up")}
    </ol>
    <div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>
  </div>`;
}

function renderReader() {
  const v = view!;
  const doc = v.doc;
  app.innerHTML = `${topbar(`<div class="doc-meta"><span class="doc-title">${esc(doc.title)}</span><span class="doc-sub">${doc.pages} page${doc.pages === 1 ? "" : "s"} · ${doc.sents.length} sentences</span></div>
      <div class="top-actions">
        <button class="btn small" data-act="copy" disabled>Copy brief</button>
        <button class="btn small" data-act="home">New document</button>
      </div>`)}
    <div class="tabs" role="tablist" aria-label="View">
      <button role="tab" data-tab="brief" aria-selected="${v.tab === "brief"}">Brief</button>
      <button role="tab" data-tab="doc" aria-selected="${v.tab === "doc"}">Document</button>
    </div>
    <main class="reader" data-tab="${v.tab}">
      <nav class="rail" aria-label="Outline">
        <p class="rail-h">Outline</p>
        <ol class="outline">${doc.blocks
          .map((b, i) => (b.kind === "h" ? `<li><a href="#b${i}" data-block="${i}">${esc(b.text)}</a></li>` : ""))
          .join("")}</ol>
        <div class="layers" aria-label="Highlights">
          <p class="rail-h">Highlights</p>
          ${(["sum", "key", "act"] as Layer[])
            .map((l) => `<label class="layer"><input type="checkbox" data-layer="${l}" ${v.layers[l] ? "checked" : ""}><i class="sw sw-${l}"></i>${LAYER_NAME[l]}</label>`)
            .join("")}
        </div>
        <div class="strip" id="strip" aria-hidden="true"></div>
      </nav>
      <article class="paper" id="paper" aria-label="${esc(doc.title)}">${renderDoc(doc)}</article>
      <aside class="margin" aria-label="Brief">
        <form class="ask" id="ask" autocomplete="off">
          <label for="q" class="ask-label">Ask the document</label>
          <div class="ask-row"><input id="q" name="q" placeholder="${esc(v.sample ? v.sample.questions[0] : "What does it say about…")}" maxlength="200"><button class="btn primary" type="submit" disabled>Ask</button></div>
          ${v.sample ? `<div class="chips">${v.sample.questions.map((q) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : ""}
        </form>
        <div id="answer"></div>
        <div id="brief"></div>
      </aside>
    </main>`;
}

const LAYER_NAME: Record<Layer, string> = { sum: "Summary", key: "Key points", act: "Action items" };

function renderDoc(doc: Doc) {
  let html = "";
  let page = 0;
  let inList = false;
  doc.blocks.forEach((b, i) => {
    if (b.page !== page) {
      if (inList) html += "</ul>";
      inList = false;
      if (page) html += `</section>`;
      page = b.page;
      html += `<section class="page" data-page="${page}">${doc.pages > 1 ? `<p class="page-no">Page ${page} of ${doc.pages}</p>` : ""}`;
    }
    const s = b.sents.map((id) => `<span class="s" data-s="${id}">${esc(doc.sents[id].text)}</span>`).join(" ");
    if (b.kind !== "li" && inList) {
      html += "</ul>";
      inList = false;
    }
    if (b.kind === "title") html += `<h1 id="b${i}">${s}</h1>`;
    else if (b.kind === "h") html += `<h2 id="b${i}">${s}</h2>`;
    else if (b.kind === "li") {
      if (!inList) html += "<ul>";
      inList = true;
      html += `<li>${s}</li>`;
    } else if (b.speaker) html += `<p class="turn"><span class="who">${esc(b.speaker)}</span><span class="said">${s}</span></p>`;
    else html += `<p>${s}</p>`;
  });
  if (inList) html += "</ul>";
  return html + "</section>";
}

function sentEl(i: number) {
  return $(`#paper [data-s="${i}"]`);
}

/** Puts the highlighter strokes on the document, sweeping in one after another the first time. */
function applyMarks(animate = false) {
  const v = view!;
  const b = v.brief!;
  const kinds = new Map<number, Layer[]>();
  const add = (i: number, k: Layer) => kinds.set(i, [...(kinds.get(i) ?? []), k]);
  b.summary.forEach((i) => add(i, "sum"));
  b.topics.forEach((t) => add(t.sent, "key"));
  b.actions.forEach((a) => add(a.sent, "act"));
  const order = [...kinds.keys()].sort((x, y) => x - y);
  const step = order.length ? Math.min(140, 1800 / order.length) : 0;
  order.forEach((i, n) => {
    const el = sentEl(i);
    if (!el) return;
    const ks = kinds.get(i)!;
    el.classList.add("mk", ...ks.map((k) => `mk-${k}`));
    el.title = ks.map((k) => LAYER_NAME[k].replace(/s$/, "")).join(" · ");
    if (animate && !reduced) {
      el.style.setProperty("--d", `${Math.round(n * step)}ms`);
      el.classList.add("sweep");
    }
  });
  const paper = $("#paper")!;
  (["sum", "key", "act"] as Layer[]).forEach((l) => paper.classList.toggle(`hide-${l}`, !v.layers[l]));
  drawStrip();
  $<HTMLButtonElement>('[data-act="copy"]')!.disabled = false;
  $<HTMLButtonElement>("#ask button[type=submit]")!.disabled = false;
}

/** The thin strip in the rail: where each highlight sits in the document. */
function drawStrip() {
  const v = view;
  const strip = $("#strip");
  const paper = $("#paper");
  if (!v?.brief || !strip || !paper) return;
  const H = paper.scrollHeight || 1;
  const ticks: string[] = [];
  const tick = (i: number, k: string) => {
    const el = sentEl(i);
    if (el) ticks.push(`<i class="tick t-${k}" style="top:${((el.offsetTop / H) * 100).toFixed(2)}%" data-s="${i}"></i>`);
  };
  if (v.layers.sum) v.brief.summary.forEach((i) => tick(i, "sum"));
  if (v.layers.key) v.brief.topics.forEach((t) => tick(t.sent, "key"));
  if (v.layers.act) v.brief.actions.forEach((a) => tick(a.sent, "act"));
  v.answer?.a.hits.forEach((h) => tick(h.sent, "hit"));
  strip.innerHTML = ticks.join("");
}

function ref(i: number) {
  return `<span class="ref">p.${view!.doc.sents[i].page}</span>`;
}

function renderBrief(animate = false) {
  const v = view!;
  const b = v.brief!;
  const doc = v.doc;
  const txt = (i: number) => esc(doc.sents[i].text);
  let n = 0;
  const d = () => (animate && !reduced ? ` style="--d:${n++ * 60}ms"` : "");
  const sec = (layer: Layer | "facts", title: string, count: number, body: string, note = "") =>
    `<section class="sec${animate && !reduced ? " rise" : ""}"${d()}>
      <h2 class="sec-h">${layer !== "facts" ? `<i class="sw sw-${layer}"></i>` : ""}${title}<span class="count">${count}</span></h2>
      ${note ? `<p class="sec-note">${note}</p>` : ""}${body}</section>`;
  const summary = sec("sum", "Summary", b.summary.length, `<ol class="items">${b.summary.map((i) => `<li><button class="item" data-s="${i}"><span class="txt">${txt(i)}</span>${ref(i)}</button></li>`).join("")}</ol>`);
  const topics = b.topics.length
    ? sec("key", "Key points", b.topics.length, `<ol class="items">${b.topics
        .map((t) => `<li><button class="item" data-s="${t.sent}"><span class="txt"><b class="label">${esc(t.label)}</b>${txt(t.sent)}</span>${ref(t.sent)}</button></li>`)
        .join("")}</ol>`, "Topics found by grouping sentences by meaning.")
    : "";
  const acts = b.actions.length
    ? sec("act", "Action items", b.actions.length, `<ol class="items">${b.actions
        .map(
          (a) => `<li class="act-li${v.done.has(a.sent) ? " is-done" : ""}"><input type="checkbox" class="tickbox" data-done="${a.sent}" aria-label="Mark done" ${v.done.has(a.sent) ? "checked" : ""}>
          <button class="item" data-s="${a.sent}"><span class="txt">${a.who || a.due ? `<span class="meta">${a.who ? `<b class="who-tag">${esc(a.who)}</b>` : ""}${a.due ? `<span class="due">${esc(a.due)}</span>` : ""}</span>` : ""}${txt(a.sent)}</span>${ref(a.sent)}</button></li>`,
        )
        .join("")}</ol>`)
    : sec("act", "Action items", 0, `<p class="empty">No one is asked to do anything in this document.</p>`);
  const facts = b.facts.length
    ? sec("facts", "Dates & amounts", b.facts.length, `<div class="facts">${b.facts
        .map((f) => `<button class="fact f-${f.kind}" data-s="${f.sent}" title="${esc(doc.sents[f.sent].text)}"><span class="v">${esc(f.value)}</span><span class="k">${f.kind}</span></button>`)
        .join("")}</div>`)
    : "";
  const how =
    v.mode === "model"
      ? `Read on this device by <b>all-MiniLM-L6-v2</b> in ${((v.ms ?? 0) / 1000).toFixed(1)} s. Every line above is quoted from the document.`
      : `The AI model couldn't load (offline or blocked), so this brief uses keyword statistics. It's rougher. Every line is still quoted from the document.`;
  $("#brief")!.innerHTML = `${summary}${topics}${acts}${facts}<p class="how-read${v.mode === "keywords" ? " warn" : ""}">${how}</p>`;
}

// ---------- asking ----------

async function ask(q: string) {
  const v = view;
  if (!v?.search || !v.query || !q.trim()) return;
  q = q.trim().slice(0, 200);
  const t = token;
  $("#answer")!.innerHTML = `<div class="answer"><p class="ans-h"><span class="spin"></span>Looking…</p></div>`;
  const qv = await v.query(q);
  if (t !== token || view !== v) return;
  const a = v.search(q, qv);
  v.answer = { q, a };
  renderAnswer();
  markHits();
  if (a.hits.length && !narrow()) jump(a.hits[0].sent, false);
  say(a.strength === "weak" ? `Not clearly in the document. ${a.hits.length} closest passages shown.` : `Found ${a.hits.length} passages. Best on page ${v.doc.sents[a.hits[0].sent].page}.`);
}

function renderAnswer() {
  const v = view!;
  const el = $("#answer")!;
  if (!v.answer) return void (el.innerHTML = "");
  const { q, a } = v.answer;
  const head =
    a.strength === "strong" ? "Found it" : a.strength === "partial" ? "Probably here" : "Not clearly in this document";
  const note = a.strength === "weak" ? `<p class="ans-note">Nothing matches the question well. These are the closest passages.</p>` : "";
  const hits = a.hits
    .map((h, n) => {
      const passage = h.passage
        .map((i) => (i === h.sent ? `<mark>${esc(v.doc.sents[i].text)}</mark>` : esc(v.doc.sents[i].text)))
        .join(" ");
      return `<li><button class="hit-card${n === 0 && a.strength !== "weak" ? " best" : ""}" data-s="${h.sent}"><span class="hit-n">${n + 1}</span><span class="txt">${passage}</span>${ref(h.sent)}</button></li>`;
    })
    .join("");
  el.innerHTML = `<div class="answer s-${a.strength}">
    <div class="ans-top"><p class="ans-h">${head}</p><button class="x" data-act="clear" aria-label="Clear the answer">×</button></div>
    <p class="ans-q">“${esc(q)}”</p>${note}
    <ol class="hits">${hits}</ol></div>`;
}

function markHits() {
  $$("#paper .hit").forEach((e) => {
    e.classList.remove("hit");
    delete e.dataset.hit;
  });
  view?.answer?.a.hits.forEach((h, n) => {
    const el = sentEl(h.sent);
    if (!el) return;
    el.classList.add("hit");
    el.dataset.hit = String(n + 1);
  });
  drawStrip();
}

function clearAnswer() {
  if (!view) return;
  view.answer = undefined;
  renderAnswer();
  markHits();
}

// ---------- moving around ----------

function setTab(tab: "brief" | "doc") {
  if (!view) return;
  view.tab = tab;
  $(".reader")?.setAttribute("data-tab", tab);
  $$('[role="tab"]').forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
}

function jump(i: number, focus = true) {
  const el = sentEl(i);
  if (!el) return;
  if (narrow()) setTab("doc");
  el.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1800);
  if (focus) {
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
}

// ---------- paste dialog ----------

function showPaste() {
  const d = document.createElement("dialog");
  d.className = "paste";
  d.innerHTML = `<form method="dialog" class="paste-form">
    <h2>Paste text</h2>
    <p class="muted">A report, contract, meeting notes, an article: anything in sentences. Use blank lines between paragraphs.</p>
    <label class="sr-only" for="paste-title">Title</label>
    <input id="paste-title" placeholder="Title (optional)" maxlength="120">
    <label class="sr-only" for="paste-text">Text</label>
    <textarea id="paste-text" rows="12" placeholder="Paste here…" required></textarea>
    <div class="row"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="ok">Read it</button></div>
  </form>`;
  document.body.appendChild(d);
  d.showModal();
  d.addEventListener("close", () => {
    const text = (d.querySelector("#paste-text") as HTMLTextAreaElement).value;
    const title = (d.querySelector("#paste-title") as HTMLInputElement).value.trim();
    d.remove();
    if (d.returnValue === "ok" && text.trim().length > 40) {
      const doc = parseText(title ? `# ${title}\n\n${text}` : text, "Pasted text");
      openDoc(doc);
    } else if (d.returnValue === "ok") toast("That's a bit short. Paste a few sentences at least.");
  });
}

// ---------- events ----------

app.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act],[data-sample],[data-s],[data-q],[data-tab],[data-block]");
  if (!el) return;
  if (el.dataset.sample) return openSample(el.dataset.sample);
  if (el.dataset.tab) return setTab(el.dataset.tab as "brief" | "doc");
  if (el.dataset.q) {
    const input = $<HTMLInputElement>("#q")!;
    input.value = el.dataset.q;
    return void ask(el.dataset.q);
  }
  if (el.dataset.block) {
    e.preventDefault();
    if (narrow()) setTab("doc");
    document.getElementById(`b${el.dataset.block}`)?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    return;
  }
  if (el.dataset.s && !el.closest("#paper")) return jump(Number(el.dataset.s));
  switch (el.dataset.act) {
    case "home":
      e.preventDefault();
      return renderHome();
    case "paste":
      return showPaste();
    case "clear":
      return clearAnswer();
    case "copy": {
      if (!view?.brief) return;
      const md = toMarkdown(view.doc, view.brief);
      navigator.clipboard?.writeText(md).then(
        () => toast("Brief copied as Markdown."),
        () => toast("Couldn't copy. Your browser blocked the clipboard."),
      );
      return;
    }
  }
});

app.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.layer && view) {
    view.layers[el.dataset.layer as Layer] = el.checked;
    $("#paper")?.classList.toggle(`hide-${el.dataset.layer}`, !el.checked);
    drawStrip();
  }
  if (el.dataset.done && view) {
    const i = Number(el.dataset.done);
    if (el.checked) view.done.add(i);
    else view.done.delete(i);
    el.closest("li")?.classList.toggle("is-done", el.checked);
    sentEl(i)?.classList.toggle("is-done", el.checked);
  }
});

app.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $<HTMLInputElement>("#q")?.value ?? "";
  void ask(q);
});

// hovering a brief item lights its sentence
app.addEventListener("pointerover", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>(".margin [data-s]");
  $$("#paper .glow").forEach((x) => x.classList.remove("glow"));
  if (el) sentEl(Number(el.dataset.s))?.classList.add("glow");
});

// drag and drop anywhere on the home page
addEventListener("dragover", (e) => {
  if (view) return;
  e.preventDefault();
  $("#drop")?.classList.add("over");
});
addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) $("#drop")?.classList.remove("over");
});
addEventListener("drop", (e) => {
  if (view) return;
  e.preventDefault();
  $("#drop")?.classList.remove("over");
  const f = e.dataTransfer?.files?.[0];
  if (f) void openFile(f);
});

addEventListener("keydown", (e) => {
  if (e.key === "/" && view && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
    e.preventDefault();
    if (narrow()) setTab("brief");
    $<HTMLInputElement>("#q")?.focus();
  } else if (e.key === "Escape" && view?.answer && !document.querySelector("dialog[open]")) clearAnswer();
});

let resizeT = 0;
addEventListener("resize", () => {
  clearTimeout(resizeT);
  resizeT = window.setTimeout(drawStrip, 150);
});

// ---------- boot ----------

const sample = new URLSearchParams(location.search).get("sample");
if (sample && SAMPLES.some((s) => s.id === sample)) openSample(sample);
else renderHome();

// For tests: the current view.
(window as unknown as { documind: unknown }).documind = { get view() { return view; }, modelState };
