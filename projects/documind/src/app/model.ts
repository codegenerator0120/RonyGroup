// Talks to the model worker. If the model can't load, callers fall back to keyword vectors.
import type { Vec } from "../lib/text.ts";
import type { WorkerIn, WorkerOut } from "./embed.worker.ts";

type Listener = (m: WorkerOut) => void;

let worker: Worker | null = null;
let state: "idle" | "loading" | "ready" | "failed" = "idle";
let nextId = 1;
const listeners = new Set<Listener>();

function get(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./embed.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<WorkerOut>) => {
    if (e.data.t === "ready") state = "ready";
    if (e.data.t === "failed") state = "failed";
    for (const l of listeners) l(e.data);
  };
  worker.onerror = () => {
    state = "failed";
    for (const l of listeners) l({ t: "failed", error: "The model worker stopped." });
  };
  return worker;
}

export const modelState = () => state;

export function on(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Starts downloading the model in the background (safe to call more than once). */
export function warm() {
  if (state !== "idle") return;
  state = "loading";
  get().postMessage({ t: "load" } satisfies WorkerIn);
}

/** Embeds texts. Resolves with one unit vector per text, or rejects if the model fails. */
export function embed(texts: string[], onProgress?: (done: number, total: number) => void): Promise<Vec[]> {
  warm();
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const off = on((m) => {
      if (m.t === "progress" && m.id === id) onProgress?.(m.done, m.total);
      else if (m.t === "vectors" && m.id === id) {
        off();
        const out: Vec[] = [];
        for (let i = 0; i < texts.length; i++) out.push(m.data.subarray(i * m.dim, (i + 1) * m.dim));
        resolve(out);
      } else if (m.t === "failed") {
        off();
        reject(new Error(m.error));
      }
    });
    get().postMessage({ t: "embed", id, texts } satisfies WorkerIn);
  });
}
