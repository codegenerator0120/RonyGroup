import "@fontsource/silkscreen/400.css";
import "@fontsource/silkscreen/700.css";
import "@fontsource-variable/inter";
import "./style.css";
import { Game, NAMES, move as tryMove, parseLevel, type Dir, type Event, type LevelDef, type Op, type Who } from "../game/engine.ts";
import { LEVELS } from "../game/levels.ts";
import { solve } from "../game/solver.ts";
import type { ServerMsg } from "../../server/rooms.ts";
import { Renderer, still } from "./render.ts";
import { sprites } from "./sprites.ts";
import { isMuted, setMuted, sfx } from "./audio.ts";
import { load, record } from "./store.ts";
import { Net } from "./net.ts";
import { SKIPS, bestRound, build, isEndless, loadRun, newRun, newSeed, parseId, saveRun } from "./endless.ts";

const stage = document.getElementById("stage") as HTMLCanvasElement;
const ui = document.getElementById("ui") as HTMLElement;
const live = document.getElementById("live") as HTMLElement;
const renderer = new Renderer(stage);
const coarse = matchMedia("(pointer: coarse)").matches;

type Screen = "title" | "levels" | "play" | "building";
type Overlay = null | "win" | "pause" | "lobby" | "error" | "building";

const app = {
  screen: "title" as Screen,
  overlay: null as Overlay,
  game: null as Game | null,
  def: null as LevelDef | null, // the level being played: one of the 12, or an Endless round
  index: 0,
  active: 0 as Who, // the character the touch pad moves in local play
  online: false,
  net: null as Net | null,
  you: 0 as Who,
  peers: [false, false] as [boolean, boolean],
  hintMoves: 0,
  levelsFrom: "title" as Screen,
};

// ---------- small helpers ----------

const $ = <T extends Element = HTMLElement>(sel: string) => ui.querySelector(sel) as T | null;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const say = (msg: string) => {
  live.textContent = "";
  requestAnimationFrame(() => (live.textContent = msg));
};
const charImg = (w: Who, cls = "chip-img") => {
  const sp = sprites();
  return `<img class="${cls}" alt="" src="${(w ? sp.nox : sp.sol).open[0].toDataURL()}" width="14" height="14">`;
};
const levelDef = (i: number) => LEVELS[i];
const cur = () => app.def ?? LEVELS[app.index];
const roundOf = (def: LevelDef = cur()) => parseId(def.id)?.round ?? 0;
const label = (def: LevelDef = cur()) => (isEndless(def) ? `Round ${roundOf(def)}` : `Level ${app.index + 1}`);
/** The level's hint; the first level (and the first Endless round) also explains the controls. */
function hintFor() {
  const def = cur();
  const how = coarse
    ? app.online
      ? "Use the pad to move."
      : "Use the pad to move; the button on the right switches between Sol and Nox."
    : app.online
      ? "WASD or the arrows move you."
      : "WASD moves Sol, the arrows move Nox.";
  if (isEndless(def)) {
    if (roundOf(def) !== 1) return "";
    return `${how} Endless: every round is a brand-new puzzle, a little harder than the last.${app.online ? "" : ` ${SKIPS} skips per run.`}`;
  }
  if (def.id !== "1") return def.hint ?? "";
  return `${how} ${def.hint}`;
}
const nextIndex = () => (app.index + 1) % LEVELS.length;

const ICONS: Record<string, string> = {
  menu: "M1 2h6v1H1zM1 4h6v1H1zM1 6h6v1H1z",
  undo: "M2 1h1v1h1v1h3v4H6V4H4v1H3v1H2V5H1V2h1z",
  restart: "M2 1h4v1h1v2H6V3H2v3h3V5h1v2H1V2h1z M5 4h3L6.5 5.5z",
  sound: "M1 3h2l2-2h1v6H5L3 5H1z",
  mute: "M1 3h2l2-2h1v6H5L3 5H1z",
  close: "M1 1h1v1h1v1h2V2h1V1h1v1H6v1H5v2h1v1h1v1H6V6H5V5H3v1H2v1H1V6h1V5h1V3H2V2H1z",
};
const icon = (name: string, extra = "") =>
  `<svg class="ico" viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges"><path d="${ICONS[name]}" fill="currentColor"/>${extra}</svg>`;
const soundIcon = () => (isMuted() ? icon("mute", '<path d="M6 3h1v1H6zM7 4h1v1H7z" fill="currentColor"/>') : icon("sound", '<path d="M7 2h1v4H7z" fill="currentColor" opacity=".7"/>'));

// ---------- the title screen and its self-playing demo ----------

type Demo = { game: Game; path: { who: Who; dir: Dir }[]; i: number; next: number; idx: number };
let demo: Demo | null = null;
const DEMO_LEVELS = [8, 5, 4]; // Crossfire, The pact, Mind the gap

function startDemo(k = 0) {
  const idx = DEMO_LEVELS[k % DEMO_LEVELS.length];
  const level = parseLevel(levelDef(idx));
  const sol = solve(level);
  const game = new Game(level);
  demo = { game, path: sol?.path ?? [], i: 0, next: performance.now() + 900, idx: k };
  renderer.setLevel(level, game.state);
}

function stepDemo(now: number) {
  if (!demo || now < demo.next) return;
  if (demo.game.state.won) return startDemo(demo.idx + 1);
  const m = demo.path[demo.i++];
  if (!m) return startDemo(demo.idx + 1);
  const ev = demo.game.apply({ k: "move", who: m.who, dir: m.dir });
  if (ev) renderer.apply(demo.game.state, ev);
  demo.next = now + (demo.game.state.won ? 2400 : 330);
}

function showTitle() {
  buildToken++;
  leaveOnline();
  app.screen = "title";
  app.overlay = null;
  app.game = null;
  const progress = load();
  const done = Object.keys(progress).length;
  const best = bestRound();
  ui.innerHTML = `
    <div class="title">
      <header class="title-top">
        <h1 class="logo" aria-label="Pixel Pact"><span class="l1">PIXEL</span><span class="l2">PACT</span></h1>
        <p class="tagline">A puzzle for two. Neither of you can finish it alone.</p>
      </header>
      <footer class="title-bottom">
        <div class="menu">
          <button class="btn primary" data-act="play">${done ? "Continue" : "Play"}${coarse ? "" : ' <span class="kbd">Enter</span>'}</button>
          <button class="btn" data-act="endless">Endless${best ? ` <span class="count">best round ${best}</span>` : ` <span class="count">new</span>`}</button>
          <button class="btn" data-act="levels">Levels${done ? ` <span class="count">${done}/12</span>` : ""}</button>
          <button class="btn" data-act="online">Play online with a friend</button>
        </div>
        <div class="cast">
          <span class="cast-item">${charImg(0)}<b>Sol</b> walks on amber</span>
          <span class="cast-item">${charImg(1)}<b>Nox</b> walks on teal</span>
        </div>
        <p class="credit">A <b>Rony Originals</b> game</p>
      </footer>
    </div>`;
  layoutTitle();
  startDemo(0);
}

function layoutTitle() {
  const top = $(".title-top");
  const bottom = $(".title-bottom");
  if (!top || !bottom) return;
  renderer.setInsets(top.getBoundingClientRect().bottom + 8, innerHeight - bottom.getBoundingClientRect().top + 8);
}

// ---------- level select ----------

function showLevels() {
  app.levelsFrom = app.screen === "levels" ? app.levelsFrom : app.screen;
  if (app.screen === "title") app.levelsFrom = "title";
  app.screen = "levels";
  app.overlay = null;
  const progress = load();
  const cards = LEVELS.map((def, i) => {
    const best = progress[def.id];
    const star = best !== undefined && best <= def.par;
    const img = still(parseLevel(def)).toDataURL();
    const status = best === undefined ? `<span class="muted">Par ${def.par}</span>` : `<span>${star ? "★ " : ""}Best ${best} · par ${def.par}</span>`;
    const current = app.game && cur().id === def.id ? " current" : "";
    return `<button class="card level-card${best !== undefined ? " done" : ""}${current}" data-level="${i}">
      <span class="thumb"><img src="${img}" alt=""></span>
      <span class="meta"><span class="num">${String(i + 1).padStart(2, "0")}</span><span class="name">${esc(def.name)}</span></span>
      <span class="status">${status}</span>
    </button>`;
  }).join("");
  ui.innerHTML = `
    <div class="panel-screen">
      <div class="levels">
        <div class="levels-head">
          <button class="btn small" data-act="back">${icon("close")} Back</button>
          <h2>Levels</h2>
          <span class="muted">${Object.keys(progress).length}/12 kept${app.online ? " · picks the level for both of you" : ""}</span>
        </div>
        <div class="level-grid">${cards}</div>
      </div>
    </div>`;
  ($(".level-card.current") ?? $(".level-card"))?.focus();
}

// ---------- playing ----------

function startLevel(i: number, fromNet = false) {
  app.index = i;
  playDef(levelDef(i), fromNet);
}

/** Starts any level: one of the 12, or an Endless round. Online, it asks the server to start it for both. */
function playDef(def: LevelDef, fromNet = false) {
  buildToken++;
  demo = null;
  app.def = def;
  app.screen = "play";
  app.overlay = null;
  app.hintMoves = 0;
  const level = parseLevel(def);
  app.game = new Game(level);
  if (!fromNet && app.online) {
    app.net?.send(isEndless(def) ? { t: "custom", def } : { t: "level", level: def.id });
    return;
  }
  renderHud();
  renderer.setLevel(level, app.game.state);
  say(`${label(def)}, ${def.name}. ${hintFor()}`);
  history.replaceState(null, "", app.online && app.net?.code ? `?room=${app.net.code}` : isEndless(def) ? "?endless" : `?level=${def.id}`);
  if (isEndless(def)) prefetchNext(def);
}

function renderHud() {
  const def = cur();
  const endless = isEndless(def);
  const g = app.game!;
  const onlineBits = app.online
    ? `<span class="room-pill" title="Room code"><span class="dot ${app.peers[0] && app.peers[1] ? "on" : ""}"></span>Room ${app.net?.code ?? "…"}</span>`
    : "";
  const legend = app.online
    ? `<span class="chip">${charImg(app.you)} You are <b>${NAMES[app.you]}</b> · WASD or arrows</span><span class="chip"><span class="kbd">E</span> ping · click a tile to point</span>`
    : `<span class="chip">${charImg(0)}<b>Sol</b> <span class="kbd">W A S D</span></span><span class="chip">${charImg(1)}<b>Nox</b> <span class="kbd">↑ ← ↓ →</span></span>`;
  ui.innerHTML = `
    <header class="hud">
      <div class="hud-left">
        <button class="icon-btn" data-act="pause" aria-label="Menu">${icon("menu")}</button>
        <div class="lvl${endless ? " endless" : ""}"><span class="num">${endless ? `ROUND ${roundOf(def)}` : `LEVEL ${app.index + 1}`}</span><span class="name">${esc(def.name)}</span></div>
      </div>
      <div class="hud-mid" aria-label="Moves"><span class="moves" id="moves">${g.state.moves}</span><span class="par">moves · par ${def.par}</span></div>
      <div class="hud-right">
        ${onlineBits}
        <button class="icon-btn" data-act="undo" aria-label="Undo (Z)">${icon("undo")}</button>
        <button class="icon-btn" data-act="restart" aria-label="Restart (R)">${icon("restart")}</button>
        <button class="icon-btn" data-act="sound" aria-label="Sound" aria-pressed="${!isMuted()}">${soundIcon()}</button>
      </div>
    </header>
    ${hintFor() ? `<div class="hint" id="hint">${esc(hintFor())}</div>` : ""}
    ${coarse ? touchPad() : `<footer class="legend">${legend}<span class="chip"><span class="kbd">Z</span> undo <span class="kbd">R</span> restart <span class="kbd">Esc</span> menu</span></footer>`}
    <div id="overlay"></div>`;
  renderer.marker = app.online ? app.you : coarse ? app.active : null;
  layoutPlay();
  if (app.overlay === "lobby") showLobby();
}

/** Fit the board between the HUD (and hint) on top and the legend or touch pad below. */
function layoutPlay() {
  const hud = $(".hud");
  const hint = $(".hint");
  const foot = $(".legend") ?? $(".pad");
  const top = Math.max(hud?.getBoundingClientRect().bottom ?? 64, hint?.getBoundingClientRect().bottom ?? 0);
  const bottom = foot ? innerHeight - foot.getBoundingClientRect().top : 16;
  renderer.setInsets(top + 6, bottom + 6);
}

function touchPad() {
  const sw = app.online
    ? `<div class="pad-who">${charImg(app.you, "pad-img")}<span>You</span></div>`
    : `<button class="pad-who" data-act="switch" aria-label="Switch character">${charImg(app.active, "pad-img")}<span>${NAMES[app.active]}</span><small>tap to switch</small></button>`;
  return `<div class="pad">
    <div class="dpad">
      <button data-dir="up" aria-label="Up">▲</button>
      <button data-dir="left" aria-label="Left">◀</button>
      <button data-dir="right" aria-label="Right">▶</button>
      <button data-dir="down" aria-label="Down">▼</button>
    </div>
    ${sw}
  </div>`;
}

function updateMoves() {
  const el = document.getElementById("moves");
  if (el && app.game) el.textContent = String(app.game.state.moves);
  if (app.hintMoves > 3) document.getElementById("hint")?.classList.add("gone");
}

function playSounds(events: Event[]) {
  const seen = new Set<string>();
  for (const e of events) {
    const key = e.k === "plate" ? `p${e.down}` : e.k === "gate" ? `g${e.open}` : e.k;
    if (seen.has(key)) continue;
    seen.add(key);
    if (e.k === "step") sfx.step(e.who);
    else if (e.k === "push") sfx.push();
    else if (e.k === "fill") setTimeout(sfx.fill, 110);
    else if (e.k === "plate") sfx.plate(e.down);
    else if (e.k === "gate") sfx.gate(e.open);
    else if (e.k === "swap") sfx.swap();
    else if (e.k === "win") setTimeout(sfx.win, 150);
  }
}

/** Apply an operation to the game and show it. Used for local input and for the server's ops. */
function applyOp(op: Op) {
  const g = app.game;
  if (!g) return;
  const events = g.apply(op);
  if (!events) return;
  if (op.k === "move") {
    renderer.apply(g.state, events);
    playSounds(events);
    app.hintMoves++;
    if (events.some((e) => e.k === "swap")) say("Swapped places.");
  } else {
    renderer.snap(g.state);
    sfx.click();
  }
  updateMoves();
  if (g.state.won && events.some((e) => e.k === "win")) {
    const def = cur();
    const best = isEndless(def) ? endlessCleared(def) : record(def.id, g.state.moves).best;
    setTimeout(() => showWin(g.state.moves, best), 900);
  } else if (app.overlay === "win" && !g.state.won) closeOverlay();
}

function tryMoveFor(who: Who, dir: Dir) {
  const g = app.game;
  if (!g || app.overlay || g.state.won) return;
  const dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
  const dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
  if (!tryMove(g.level, g.state, who, dir)) {
    renderer.bump(who, dx, dy);
    sfx.bump();
    return;
  }
  if (app.online) app.net?.send({ t: "move", dir });
  else applyOp({ k: "move", who, dir });
}

function undo() {
  if (!app.game || app.overlay === "lobby") return;
  if (app.online) app.net?.send({ t: "undo" });
  else applyOp({ k: "undo" });
}

function restart() {
  if (!app.game || app.overlay === "lobby") return;
  closeOverlay();
  if (app.online) app.net?.send({ t: "restart" });
  else applyOp({ k: "restart" });
}

function ping(at: number) {
  if (!app.online || !app.game) return;
  app.net?.send({ t: "ping", at });
}

// ---------- overlays ----------

function overlayEl() {
  return document.getElementById("overlay");
}

function closeOverlay() {
  app.overlay = null;
  const el = overlayEl();
  if (el) el.innerHTML = "";
}

function showWin(moves: number, best: number) {
  if (app.screen !== "play") return;
  const def = cur();
  if (isEndless(def)) return showEndlessWin(moves, best);
  const perfect = moves <= def.par;
  const last = app.index === LEVELS.length - 1;
  app.overlay = "win";
  overlayEl()!.innerHTML = `
    <div class="modal-back"><div class="modal win" role="dialog" aria-labelledby="win-title">
      <p class="eyebrow">Level ${app.index + 1} · ${esc(def.name)}</p>
      <h2 id="win-title">${last ? "Every pact kept!" : "Pact kept!"}</h2>
      <div class="score">
        <div><span class="big">${moves}</span><span class="lbl">moves</span></div>
        <div><span class="big">${def.par}</span><span class="lbl">par</span></div>
        <div><span class="big">${best}</span><span class="lbl">your best</span></div>
      </div>
      <p class="verdict ${perfect ? "perfect" : ""}">${perfect ? "★ Perfect pact. Not a single wasted step." : `Done in ${moves - def.par} more than par. A perfect pact is possible.`}</p>
      <div class="row">
        <button class="btn primary" data-act="next">${last ? "Back to level 1" : "Next level"}${coarse ? "" : ' <span class="kbd">Enter</span>'}</button>
        <button class="btn" data-act="restart">Play again</button>
        <button class="btn" data-act="levels">Levels</button>
      </div>
    </div></div>`;
  say(`Pact kept in ${moves} moves. Par is ${def.par}.`);
  ($('[data-act="next"]') as HTMLButtonElement | null)?.focus();
}

function showPause() {
  app.overlay = "pause";
  const endless = isEndless(cur());
  const run = loadRun();
  const skips = run?.skips ?? 0;
  const endlessBits = endless
    ? app.online
      ? ""
      : `<button class="btn" data-act="skip"${skips ? "" : " disabled"}>Skip this round <span class="count">${skips} left</span></button>
        <button class="btn" data-act="newrun">Start a new run</button>`
    : app.online
      ? `<button class="btn" data-act="endless-online">Play Endless together</button>`
      : "";
  overlayEl()!.innerHTML = `
    <div class="modal-back"><div class="modal pause" role="dialog" aria-label="Menu">
      <h2>Paused</h2>
      ${endless ? `<p class="muted small">Endless · round ${roundOf()} · your best is round ${Math.max(bestRound(), 1)}</p>` : ""}
      <div class="col">
        <button class="btn primary" data-act="resume">Resume <span class="kbd">Esc</span></button>
        <button class="btn" data-act="restart">Restart ${endless ? "round" : "level"}</button>
        ${endlessBits}
        <button class="btn" data-act="levels">${endless ? "Play the 12 levels" : "Choose a level"}</button>
        ${app.online ? `<button class="btn" data-act="invite">Show the invite link</button>` : `<button class="btn" data-act="online">Play this online with a friend</button>`}
        <button class="btn" data-act="title">${app.online ? "Leave the room" : "Title screen"}</button>
      </div>
      <p class="muted small">Undo <span class="kbd">Z</span> · Restart <span class="kbd">R</span>${app.online ? " · Ping <span class=\"kbd\">E</span>" : ""}</p>
    </div></div>`;
  ($('[data-act="resume"]') as HTMLButtonElement | null)?.focus();
}

function inviteLink() {
  return `${location.origin}/?room=${app.net?.code ?? ""}`;
}

function showLobby() {
  app.overlay = "lobby";
  const el = overlayEl();
  if (!el) return;
  const code = app.net?.code;
  el.innerHTML = `
    <div class="modal-back"><div class="modal lobby" role="dialog" aria-labelledby="lobby-title">
      <p class="eyebrow">Online room</p>
      <h2 id="lobby-title">${code ? `<span class="code">${code}</span>` : "Making a room…"}</h2>
      ${code ? `
      <p>Send this link to a friend. You play <b class="c${app.you}">${NAMES[app.you]}</b>, they play <b class="c${app.you ? 0 : 1}">${NAMES[app.you ? 0 : 1]}</b>.</p>
      <div class="copy-row"><input id="invite" readonly value="${esc(inviteLink())}" aria-label="Invite link"><button class="btn primary" data-act="copy">Copy link</button></div>
      <p class="waiting"><span class="dots"><i></i><i></i><i></i></span>${app.peers[0] && app.peers[1] ? "Your partner is here." : "Waiting for your partner"}</p>` : ""}
      <div class="row">
        ${app.peers[0] && app.peers[1] ? `<button class="btn" data-act="resume">Back to the game</button>` : ""}
        <button class="btn" data-act="title">Leave</button>
      </div>
    </div></div>`;
}

function showError(text: string) {
  app.overlay = "error";
  if (!overlayEl()) ui.insertAdjacentHTML("beforeend", `<div id="overlay"></div>`);
  overlayEl()!.innerHTML = `
    <div class="modal-back"><div class="modal" role="alertdialog" aria-labelledby="err-title">
      <h2 id="err-title">${esc(text)}</h2>
      <div class="row">
        <button class="btn primary" data-act="online">Make a new room</button>
        <button class="btn" data-act="title">Play on this computer</button>
      </div>
    </div></div>`;
}

function toast(text: string) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = text;
  document.body.appendChild(t);
  say(text);
  setTimeout(() => t.classList.add("gone"), 2600);
  setTimeout(() => t.remove(), 3200);
}

// ---------- endless ----------

let buildToken = 0;

/** Starts (or continues) this browser's Endless run, building the round first if it isn't ready. */
async function startEndless(fresh = false) {
  if (app.online) return startEndlessOnline();
  const run = fresh ? newRun() : (loadRun() ?? newRun());
  const id = `e${run.round}-${run.seed}`;
  let def = run.current?.id === id ? run.current : run.next?.id === id ? run.next : undefined;
  if (!def) {
    const token = ++buildToken;
    showBuilding(run.round);
    try {
      def = await build(run.round, run.seed);
    } catch {
      if (token === buildToken) showBuildError();
      return;
    }
    if (token !== buildToken) return; // the player went elsewhere while it was building
  }
  const now = loadRun() ?? run;
  if (now.seed === run.seed && now.round === run.round) {
    now.current = def;
    if (now.next?.id === def.id) now.next = undefined;
    saveRun(now);
  }
  playDef(def);
}

/** Builds the next round in the background while this one is played. */
function prefetchNext(def: LevelDef) {
  const id = parseId(def.id);
  if (!id) return;
  build(id.round + 1, id.seed).then(
    (d) => {
      const run = loadRun();
      if (!app.online && run && run.seed === id.seed && run.round === id.round) saveRun({ ...run, next: d });
    },
    () => {},
  );
}

/** Records a cleared round. Returns the best round reached. */
function endlessCleared(def: LevelDef): number {
  const id = parseId(def.id)!;
  const run = loadRun();
  if (!run) return id.round;
  run.best = Math.max(run.best, id.round);
  if (!app.online && run.seed === id.seed && run.round === id.round) {
    run.round++;
    run.current = run.next?.id === `e${run.round}-${run.seed}` ? run.next : undefined;
    run.next = undefined;
  }
  saveRun(run);
  return run.best;
}

function skipRound() {
  const run = loadRun();
  const id = parseId(cur().id);
  if (!run || !id || run.skips <= 0 || run.seed !== id.seed) return;
  run.skips--;
  run.round = id.round + 1;
  run.current = run.next?.id === `e${run.round}-${run.seed}` ? run.next : undefined;
  run.next = undefined;
  saveRun(run);
  closeOverlay();
  toast(`Skipped. ${run.skips} skip${run.skips === 1 ? "" : "s"} left.`);
  void startEndless();
}

async function startEndlessOnline() {
  await sendEndlessRound(1, newSeed());
}

async function nextEndlessOnline() {
  const id = parseId(cur().id);
  if (id) await sendEndlessRound(id.round + 1, id.seed);
}

/** Online: builds a round and sends it to the room; skipped if the partner already started it. */
async function sendEndlessRound(round: number, seed: number) {
  const token = ++buildToken;
  showBuilding(round);
  let def: LevelDef;
  try {
    def = await build(round, seed);
  } catch {
    if (token === buildToken) showBuildError();
    return;
  }
  if (token !== buildToken || !app.online) return;
  if (isEndless(cur()) && roundOf() >= round && parseId(cur().id)?.seed === seed) return;
  app.net?.send({ t: "custom", def });
}

function cancelBuild() {
  buildToken++;
  if (app.screen === "play") closeOverlay();
  else showTitle();
}

/** "Building round N": over the board while playing, or on its own from the title screen. */
function showBuilding(round: number) {
  const card = `
    <div class="modal-back"><div class="modal building" role="dialog" aria-labelledby="build-title" aria-busy="true">
      <p class="eyebrow">Endless</p>
      <h2 id="build-title">Round ${round}</h2>
      <p class="waiting"><span class="dots"><i></i><i></i><i></i></span>Building a new puzzle</p>
      <p class="muted small">Every round is made fresh and checked by a solver, so it can always be done.</p>
      <div class="row"><button class="btn" data-act="cancel-build">Cancel</button></div>
    </div></div>`;
  if (app.screen === "play" && overlayEl()) {
    app.overlay = "building";
    overlayEl()!.innerHTML = card;
  } else {
    app.screen = "building";
    app.overlay = null;
    ui.innerHTML = card;
  }
  say(`Building round ${round}.`);
}

function showBuildError() {
  const html = `
    <div class="modal-back"><div class="modal" role="alertdialog" aria-labelledby="err-title">
      <h2 id="err-title">That round wouldn't build.</h2>
      <div class="row">
        <button class="btn primary" data-act="endless">Try again</button>
        <button class="btn" data-act="title">Title screen</button>
      </div>
    </div></div>`;
  if (app.screen === "play" && overlayEl()) overlayEl()!.innerHTML = html;
  else ui.innerHTML = html;
}

function showEndlessWin(moves: number, best: number) {
  const def = cur();
  const round = roundOf(def);
  const perfect = moves <= def.par;
  app.overlay = "win";
  overlayEl()!.innerHTML = `
    <div class="modal-back"><div class="modal win" role="dialog" aria-labelledby="win-title">
      <p class="eyebrow">Endless · ${esc(def.name)}</p>
      <h2 id="win-title">Round ${round} cleared!</h2>
      <div class="score">
        <div><span class="big">${moves}</span><span class="lbl">moves</span></div>
        <div><span class="big">${def.par}</span><span class="lbl">par</span></div>
        <div><span class="big">${Math.max(best, round)}</span><span class="lbl">best round</span></div>
      </div>
      <p class="verdict ${perfect ? "perfect" : ""}">${perfect ? "★ Perfect pact. Not a single wasted step." : `Done in ${moves - def.par} more than par.`} Round ${round + 1} is a little harder.</p>
      <div class="row">
        <button class="btn primary" data-act="next">Round ${round + 1}${coarse ? "" : ' <span class="kbd">Enter</span>'}</button>
        <button class="btn" data-act="restart">Play again</button>
        ${app.online ? "" : `<button class="btn" data-act="title">Title screen</button>`}
      </div>
    </div></div>`;
  say(`Round ${round} cleared in ${moves} moves. Par is ${def.par}.`);
  ($('[data-act="next"]') as HTMLButtonElement | null)?.focus();
}

// ---------- online ----------

function startOnline(code?: string) {
  leaveOnline();
  app.online = true;
  app.peers = [false, false];
  const net = new Net();
  app.net = net;
  net.onMessage = onNet;
  net.onStatus = (s) => {
    if (s === "lost") toast("Connection lost. Reconnecting…");
  };
  if (code) net.code = code.toUpperCase();
  else {
    const playing = app.screen === "play" && app.def;
    net.send({ t: "create", level: playing && !isEndless(app.def) ? app.def!.id : levelDef(playing ? app.index : firstUnfinished()).id });
    if (playing && isEndless(app.def)) net.send({ t: "custom", def: app.def! });
  }
  net.open();
  if (!code) {
    demo = null;
    app.screen = "play";
    if (!app.game) {
      app.index = firstUnfinished();
      app.def = levelDef(app.index);
      app.game = new Game(parseLevel(app.def));
      renderer.setLevel(app.game.level, app.game.state);
    }
    renderHud();
    showLobby();
  }
}

function onNet(m: ServerMsg) {
  if (m.t === "room") {
    const wasLobby = app.overlay === "lobby";
    app.you = m.you;
    app.peers = m.peers;
    const i = LEVELS.findIndex((l) => l.id === m.level);
    if (i >= 0) app.index = i;
    app.def = m.def ?? levelDef(Math.max(0, i));
    app.game = new Game(parseLevel(app.def));
    for (const op of m.ops) app.game.apply(op);
    app.screen = "play";
    demo = null;
    renderHud();
    renderer.setLevel(app.game.level, app.game.state);
    history.replaceState(null, "", `?room=${m.code}`);
    if (isEndless(app.def)) prefetchNext(app.def);
    if (!(m.peers[0] && m.peers[1]) || wasLobby) showLobby();
    if (m.peers[0] && m.peers[1]) {
      closeOverlay();
      if (m.you === 1) toast(`You joined room ${m.code}. You play ${NAMES[m.you]}.`);
    }
  } else if (m.t === "op") {
    applyOp(m.op);
  } else if (m.t === "level") {
    if (m.def) return playDef(m.def, true);
    const i = LEVELS.findIndex((l) => l.id === m.level);
    startLevel(i < 0 ? 0 : i, true);
  } else if (m.t === "peers") {
    const had = app.peers[0] && app.peers[1];
    app.peers = m.peers;
    const both = m.peers[0] && m.peers[1];
    document.querySelector(".room-pill .dot")?.classList.toggle("on", both);
    if (both && !had) {
      sfx.join();
      if (app.overlay === "lobby") closeOverlay();
      toast(`${NAMES[app.you ? 0 : 1]} joined. Play together!`);
    } else if (!both && had) {
      toast("Your partner left. They can come back with the same link.");
    }
  } else if (m.t === "ping") {
    renderer.ping(m.who, m.at);
    sfx.ping();
  } else if (m.t === "error") {
    if (m.error === "not_found") {
      leaveOnline();
      showError("That room doesn't exist anymore.");
    } else if (m.error === "full") {
      leaveOnline();
      showError("That room already has two players.");
    } else if (m.error === "busy") {
      leaveOnline();
      showError("The server is full right now. Try again soon.");
    }
  }
}

function leaveOnline() {
  if (!app.net) return;
  app.net.close();
  app.net = null;
  app.online = false;
  app.peers = [false, false];
  history.replaceState(null, "", location.pathname);
}

function firstUnfinished() {
  const p = load();
  const i = LEVELS.findIndex((l) => p[l.id] === undefined);
  return i < 0 ? 0 : i;
}

// ---------- input ----------

const KEYS: Record<string, { who: Who | "any"; dir: Dir }> = {
  KeyW: { who: 0, dir: "up" }, KeyA: { who: 0, dir: "left" }, KeyS: { who: 0, dir: "down" }, KeyD: { who: 0, dir: "right" },
  ArrowUp: { who: 1, dir: "up" }, ArrowLeft: { who: 1, dir: "left" }, ArrowDown: { who: 1, dir: "down" }, ArrowRight: { who: 1, dir: "right" },
};
const held = new Map<string, { who: Who; dir: Dir; next: number }>();

function whoFor(k: { who: Who | "any" }): Who {
  return app.online ? app.you : (k.who as Who);
}

addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target as HTMLElement).tagName;
  if (tag === "INPUT") return;
  if (app.screen === "title" && !app.overlay && e.code === "Enter" && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    return startLevel(firstUnfinished());
  }
  if (e.code === "Escape") {
    e.preventDefault();
    if (app.screen === "levels") return back();
    if (app.screen === "building") return showTitle();
    if (app.overlay === "building") return cancelBuild();
    if (app.screen === "play") {
      if (app.overlay === "pause") return closeOverlay();
      if (!app.overlay) return showPause();
    }
    return;
  }
  if (app.screen !== "play") return;
  if (app.overlay === "win" && e.code === "Enter" && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    return next();
  }
  if (app.overlay) return;
  const k = KEYS[e.code];
  if (k) {
    e.preventDefault();
    if (e.repeat) return;
    const who = whoFor(k);
    tryMoveFor(who, k.dir);
    held.set(e.code, { who, dir: k.dir, next: performance.now() + 220 });
    return;
  }
  if (e.code === "KeyZ" || e.code === "Backspace") {
    e.preventDefault();
    undo();
  } else if (e.code === "KeyR") {
    restart();
  } else if (e.code === "KeyE" && app.online && app.game) {
    ping(app.game.state.p[app.you]);
  } else if (e.code === "Tab" && coarse) {
    // not used
  }
});
addEventListener("keyup", (e) => held.delete(e.code));
addEventListener("blur", () => held.clear());

function repeatHeld(now: number) {
  for (const h of held.values()) {
    if (now >= h.next) {
      tryMoveFor(h.who, h.dir);
      h.next = now + 135;
    }
  }
}

// touch: the d-pad repeats while held, swipes on the board move the active character
let padHold: { dir: Dir; next: number } | null = null;
ui.addEventListener("pointerdown", (e) => {
  const b = (e.target as HTMLElement).closest("[data-dir]") as HTMLElement | null;
  if (!b) return;
  e.preventDefault();
  const dir = b.dataset.dir as Dir;
  const who = app.online ? app.you : app.active;
  tryMoveFor(who, dir);
  padHold = { dir, next: performance.now() + 260 };
});
addEventListener("pointerup", () => (padHold = null));
addEventListener("pointercancel", () => (padHold = null));

let swipe: { x: number; y: number; t: number } | null = null;
stage.addEventListener("pointerdown", (e) => {
  swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
});
stage.addEventListener("pointerup", (e) => {
  if (!swipe || app.screen !== "play" || app.overlay) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  const far = Math.max(Math.abs(dx), Math.abs(dy));
  swipe = null;
  if (far > 28) {
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    return tryMoveFor(app.online ? app.you : app.active, dir);
  }
  // a tap: point at a tile online, or pick a character locally
  const at = renderer.tileAt(e.clientX, e.clientY);
  if (at < 0 || !app.game) return;
  if (app.online) return ping(at);
  const w = app.game.state.p.indexOf(at);
  if (w >= 0 && coarse) {
    app.active = w as Who;
    renderHud();
  }
});

// buttons
ui.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest("[data-act],[data-level]") as HTMLElement | null;
  if (!el) return;
  if (el.dataset.level !== undefined) {
    sfx.click();
    const i = Number(el.dataset.level);
    if (app.online) {
      app.screen = "play";
      app.net?.send({ t: "level", level: levelDef(i).id });
      renderHud();
      return;
    }
    return startLevel(i);
  }
  const act = el.dataset.act;
  sfx.click();
  switch (act) {
    case "play":
      return startLevel(firstUnfinished());
    case "levels":
      return showLevels();
    case "online":
      return startOnline();
    case "endless":
      return void startEndless();
    case "newrun":
      return void startEndless(true);
    case "skip":
      return skipRound();
    case "endless-online":
      return void startEndlessOnline();
    case "cancel-build":
      return cancelBuild();
    case "back":
      return back();
    case "pause":
      return showPause();
    case "resume":
      return closeOverlay();
    case "undo":
      return undo();
    case "restart":
      return restart();
    case "next":
      return next();
    case "title":
      return showTitle();
    case "invite":
      return showLobby();
    case "switch":
      app.active = app.active ? 0 : 1;
      return renderHud();
    case "sound":
      setMuted(!isMuted());
      el.innerHTML = soundIcon();
      el.setAttribute("aria-pressed", String(!isMuted()));
      return;
    case "copy": {
      const input = document.getElementById("invite") as HTMLInputElement;
      input.select();
      void navigator.clipboard?.writeText(input.value).then(
        () => (el.textContent = "Copied!"),
        () => (el.textContent = "Select and copy"),
      );
      return;
    }
  }
});

function next() {
  closeOverlay();
  if (isEndless(cur())) return void (app.online ? nextEndlessOnline() : startEndless());
  startLevel(app.index === LEVELS.length - 1 ? 0 : nextIndex());
}

function back() {
  if (app.levelsFrom === "play" && app.game) {
    app.screen = "play";
    renderHud();
    renderer.snap(app.game.state);
    return;
  }
  showTitle();
}

addEventListener("resize", () => {
  if (app.screen === "title") layoutTitle();
  else if (app.screen === "play") layoutPlay();
  else renderer.resize();
});

// ---------- loop & boot ----------

function loop(now: number) {
  repeatHeld(now);
  if (padHold && now >= padHold.next) {
    tryMoveFor(app.online ? app.you : app.active, padHold.dir);
    padHold.next = now + 150;
  }
  if (app.screen !== "play") stepDemo(now);
  renderer.frame(now);
  requestAnimationFrame(loop);
}

const params = new URLSearchParams(location.search);
const room = params.get("room");
const lvl = params.get("level");
if (params.has("endless")) {
  showTitle();
  void startEndless();
} else if (room && /^[A-Za-z]{4}$/.test(room)) {
  showTitle();
  startOnline(room);
} else if (lvl && LEVELS.some((l) => l.id === lvl)) {
  startLevel(LEVELS.findIndex((l) => l.id === lvl));
} else {
  showTitle();
}
requestAnimationFrame(loop);

// For tests and curious players: window.pixelpact exposes the current game.
(window as unknown as { pixelpact: unknown }).pixelpact = { app, LEVELS, loadRun };
