// Breadth-first search over both characters, crates and filled pits. Finds the fewest total moves.
import { DIRS, move, stateKey, type Dir, type Level, type State, type Who } from "./engine.ts";

export type Solution = { moves: number; path: { who: Who; dir: Dir }[]; explored: number };

export function solve(level: Level, limit = 3_000_000, only?: Who): Solution | null {
  const start = level.start;
  const seen = new Map<string, { prev: string | null; who: Who; dir: Dir }>();
  seen.set(stateKey(start), { prev: null, who: 0, dir: "up" });
  let frontier: State[] = [start];
  while (frontier.length) {
    const next: State[] = [];
    for (const s of frontier) {
      for (const who of [0, 1] as Who[]) {
        if (only !== undefined && who !== only) continue;
        for (const dir of DIRS) {
          const r = move(level, s, who, dir);
          if (!r) continue;
          const key = stateKey(r.state);
          if (seen.has(key)) continue;
          seen.set(key, { prev: stateKey(s), who, dir });
          if (r.state.won) {
            const path: { who: Who; dir: Dir }[] = [];
            let k: string | null = key;
            while (k) {
              const e: { prev: string | null; who: Who; dir: Dir } = seen.get(k)!;
              if (e.prev === null) break;
              path.unshift({ who: e.who, dir: e.dir });
              k = e.prev;
            }
            return { moves: path.length, path, explored: seen.size };
          }
          next.push(r.state);
        }
      }
      if (seen.size > limit) throw new Error(`${level.id}: search space over ${limit}`);
    }
    frontier = next;
  }
  return null;
}
