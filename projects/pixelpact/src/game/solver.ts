// Breadth-first search over both characters, crates and filled pits. Finds the fewest total moves.
import { DIRS, move, stateKey, type Dir, type Level, type State, type Who } from "./engine.ts";

export type Solution = { moves: number; path: { who: Who; dir: Dir }[]; explored: number; touched?: Uint8Array };

/**
 * `track` also returns every tile a character or crate can ever reach (used to tidy generated levels).
 * Returns null when there is no solution, or when the search passes `limit` states and `soft` is set.
 */
export function solve(level: Level, limit = 3_000_000, only?: Who, opts: { track?: boolean; soft?: boolean } = {}): Solution | null {
  const touched = opts.track ? new Uint8Array(level.tiles.length) : undefined;
  const mark = (s: State) => {
    if (!touched) return;
    touched[s.p[0]] = 1;
    touched[s.p[1]] = 1;
    for (const c of s.crates) touched[c] = 1;
    for (const f of s.filled) touched[f] = 1;
  };
  mark(level.start);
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
          const r = move(level, s, who, dir, false);
          if (!r) continue;
          const key = stateKey(r.state);
          if (seen.has(key)) continue;
          seen.set(key, { prev: stateKey(s), who, dir });
          mark(r.state);
          if (r.state.won) {
            const path: { who: Who; dir: Dir }[] = [];
            let k: string | null = key;
            while (k) {
              const e: { prev: string | null; who: Who; dir: Dir } = seen.get(k)!;
              if (e.prev === null) break;
              path.unshift({ who: e.who, dir: e.dir });
              k = e.prev;
            }
            if (touched) {
              // keep searching only to learn the reachable tiles
              for (const st of frontier) mark(st);
              for (const st of next) mark(st);
              const rest = exploreAll(level, next.concat(r.state), seen, limit, mark);
              if (!rest && opts.soft) return null;
            }
            return { moves: path.length, path, explored: seen.size, touched };
          }
          next.push(r.state);
        }
      }
      if (seen.size > limit) {
        if (opts.soft) return null;
        throw new Error(`${level.id}: search space over ${limit}`);
      }
    }
    frontier = next;
  }
  return null;
}

/** Visits every remaining reachable state (for the reachable-tile map). False if it ran past the limit. */
function exploreAll(level: Level, start: State[], seen: Map<string, unknown>, limit: number, mark: (s: State) => void): boolean {
  let frontier = start;
  while (frontier.length) {
    const next: State[] = [];
    for (const s of frontier) {
      if (s.won) continue;
      for (const who of [0, 1] as Who[]) {
        for (const dir of DIRS) {
          const r = move(level, s, who, dir, false);
          if (!r) continue;
          const key = stateKey(r.state);
          if (seen.has(key)) continue;
          seen.set(key, null);
          mark(r.state);
          next.push(r.state);
        }
      }
      if (seen.size > limit) return false;
    }
    frontier = next;
  }
  return true;
}
