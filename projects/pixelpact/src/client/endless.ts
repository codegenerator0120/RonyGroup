// Endless mode: the run kept in this browser, and the background builder for its rounds.
import type { LevelDef } from "../game/engine.ts";
import type { GenReply, GenRequest } from "./gen.worker.ts";

const KEY = "pixelpact.endless.v1";
export const SKIPS = 3;
/** How long the builder may search for a better puzzle before it takes the best one it has. */
const BUDGET_MS = 9000;

export type Run = {
  seed: number;
  round: number; // the round being played
  skips: number; // skips left
  current?: LevelDef; // the built level for `round`
  next?: LevelDef; // the built level for `round + 1`, made in the background
  best: number; // highest round ever reached, across runs
};

const newSeed = () => 1 + Math.floor(Math.random() * 2_000_000_000);

export function loadRun(): Run | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object" && Number.isInteger(v.seed) && Number.isInteger(v.round) && v.round >= 1) return v as Run;
  } catch {
    /* a broken save starts a new run */
  }
  return null;
}

export function saveRun(run: Run) {
  try {
    localStorage.setItem(KEY, JSON.stringify(run));
  } catch {
    /* private mode: the run just isn't kept */
  }
}

export function newRun(): Run {
  const best = loadRun()?.best ?? 0;
  const run: Run = { seed: newSeed(), round: 1, skips: SKIPS, best };
  saveRun(run);
  return run;
}

export const bestRound = () => loadRun()?.best ?? 0;

/** "e12-345" → round 12, seed 345. */
export function parseId(id: string): { round: number; seed: number } | null {
  const m = /^e(\d+)-(\d+)$/.exec(id);
  return m ? { round: Number(m[1]), seed: Number(m[2]) } : null;
}
export const isEndless = (def: LevelDef | null | undefined) => !!def && parseId(def.id) !== null;
export { newSeed };

// ---------- the builder ----------

let worker: Worker | null = null;
let nextId = 1;
const waiting = new Map<number, { ok: (d: LevelDef) => void; fail: (e: Error) => void }>();
const built = new Map<string, Promise<LevelDef>>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./gen.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<GenReply>) => {
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    if (e.data.def) w.ok(e.data.def);
    else w.fail(new Error(e.data.error ?? "could not build the round"));
  };
  return worker;
}

/** Builds round `round` of run `seed` (once; later calls get the same promise). */
export function build(round: number, seed: number): Promise<LevelDef> {
  const key = `${round}-${seed}`;
  const have = built.get(key);
  if (have) return have;
  const p = new Promise<LevelDef>((ok, fail) => {
    const id = nextId++;
    waiting.set(id, { ok, fail });
    getWorker().postMessage({ id, round, seed, budgetMs: BUDGET_MS } satisfies GenRequest);
  });
  p.catch(() => built.delete(key));
  built.set(key, p);
  if (built.size > 12) built.delete(built.keys().next().value!);
  return p;
}
