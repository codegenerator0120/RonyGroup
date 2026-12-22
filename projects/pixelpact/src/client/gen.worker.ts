// Builds Endless rounds off the main thread, so the game never stutters while the next round is made.
import { generate } from "../game/generator.ts";

export type GenRequest = { id: number; round: number; seed: number; budgetMs: number };
export type GenReply = { id: number; def?: import("../game/engine.ts").LevelDef; error?: string };

self.onmessage = (e: MessageEvent<GenRequest>) => {
  const { id, round, seed, budgetMs } = e.data;
  try {
    const g = generate(round, seed, 240, budgetMs);
    (self as unknown as Worker).postMessage({ id, def: g.def } satisfies GenReply);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) } satisfies GenReply);
  }
};
