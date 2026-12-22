// Pixel Pact rules. Pure and deterministic: the browser, the server and the tests all run this file.

export const T = {
  VOID: 0,
  FLOOR: 1,
  WALL: 2,
  SUN: 3, // amber floor: only Sol
  MOON: 4, // teal floor: only Nox
  PIT: 5,
  EXIT_SUN: 6,
  EXIT_MOON: 7,
  PLATE: 8,
  GATE: 9,
  STONE: 10, // pact stone
} as const;
export type Tile = (typeof T)[keyof typeof T];

export type Who = 0 | 1; // 0 = Sol, 1 = Nox
export const NAMES = ["Sol", "Nox"] as const;
export type Dir = "up" | "down" | "left" | "right";
export const DIRS: Dir[] = ["up", "down", "left", "right"];

export type LevelDef = { id: string; name: string; hint?: string; par: number; map: string[] };

export type Level = {
  id: string;
  name: string;
  hint?: string;
  par: number;
  w: number;
  h: number;
  tiles: Tile[];
  link: number[]; // plate/gate link id (1-4), 0 otherwise
  plates: number[][]; // plate tile indexes for each link id
  gates: number[]; // every gate tile
  start: State;
};

export type State = {
  p: [number, number]; // tile index of Sol and Nox
  crates: number[]; // sorted tile indexes
  filled: number[]; // sorted pit indexes filled by a crate
  moves: number;
  won: boolean;
};

export type Event =
  | { k: "step"; who: Who; from: number; to: number }
  | { k: "bump"; who: Who; dir: Dir }
  | { k: "push"; from: number; to: number }
  | { k: "fill"; at: number }
  | { k: "plate"; at: number; down: boolean }
  | { k: "gate"; at: number; open: boolean }
  | { k: "swap" }
  | { k: "win" };

const CHARS: Record<string, Tile> = {
  " ": T.VOID, ".": T.FLOOR, "#": T.WALL, s: T.SUN, m: T.MOON, o: T.PIT, a: T.EXIT_SUN, b: T.EXIT_MOON,
  "*": T.STONE, A: T.FLOOR, B: T.FLOOR, c: T.FLOOR,
  "1": T.PLATE, "2": T.PLATE, "3": T.PLATE, "4": T.PLATE,
  "!": T.GATE, "@": T.GATE, $: T.GATE, "%": T.GATE,
};
const LINK: Record<string, number> = { "1": 1, "2": 2, "3": 3, "4": 4, "!": 1, "@": 2, $: 3, "%": 4 };

export function parseLevel(def: LevelDef): Level {
  const h = def.map.length;
  const w = Math.max(...def.map.map((r) => r.length));
  const tiles: Tile[] = [];
  const link: number[] = [];
  let sol = -1;
  let nox = -1;
  const crates: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = def.map[y][x] ?? " ";
      const t = CHARS[ch];
      if (t === undefined) throw new Error(`${def.id}: unknown map char "${ch}" at ${x},${y}`);
      const i = y * w + x;
      tiles.push(t);
      link.push(LINK[ch] ?? 0);
      if (ch === "A") sol = i;
      if (ch === "B") nox = i;
      if (ch === "c") crates.push(i);
    }
  }
  if (sol < 0 || nox < 0) throw new Error(`${def.id}: needs both A and B`);
  if (!tiles.includes(T.EXIT_SUN) || !tiles.includes(T.EXIT_MOON)) throw new Error(`${def.id}: needs both exits`);
  const stones = tiles.filter((t) => t === T.STONE).length;
  if (stones !== 0 && stones !== 2) throw new Error(`${def.id}: pact stones come in pairs`);
  return {
    id: def.id, name: def.name, hint: def.hint, par: def.par, w, h, tiles, link,
    plates: [0, 1, 2, 3, 4].map((id) => tiles.flatMap((t, i) => (t === T.PLATE && link[i] === id ? [i] : []))),
    gates: tiles.flatMap((t, i) => (t === T.GATE ? [i] : [])),
    start: { p: [sol, nox], crates: crates.sort((a, b) => a - b), filled: [], moves: 0, won: false },
  };
}

export function step(level: Level, i: number, dir: Dir): number {
  const x = i % level.w;
  const y = (i - x) / level.w;
  const nx = x + (dir === "left" ? -1 : dir === "right" ? 1 : 0);
  const ny = y + (dir === "up" ? -1 : dir === "down" ? 1 : 0);
  if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h) return -1;
  return ny * level.w + nx;
}

const occupied = (s: State, i: number) => s.p[0] === i || s.p[1] === i || s.crates.includes(i);

/** Is the plate set `id` held down by a character or a crate? */
export function pressed(level: Level, s: State, id: number): boolean {
  for (const i of level.plates[id]) if (occupied(s, i)) return true;
  return false;
}

/** A gate is open while its plate is held, and never closes on whoever is standing in it. */
export function gateOpen(level: Level, s: State, i: number): boolean {
  return pressed(level, s, level.link[i]) || occupied(s, i);
}

function playerCanEnter(level: Level, s: State, who: Who, i: number): boolean {
  if (i < 0) return false;
  switch (level.tiles[i]) {
    case T.VOID:
    case T.WALL:
      return false;
    case T.PIT:
      if (!s.filled.includes(i)) return false;
      break;
    case T.SUN:
      if (who !== 0) return false;
      break;
    case T.MOON:
      if (who !== 1) return false;
      break;
    case T.GATE:
      if (!gateOpen(level, s, i)) return false;
      break;
  }
  return s.p[who === 0 ? 1 : 0] !== i;
}

function crateCanEnter(level: Level, s: State, i: number): boolean {
  if (i < 0 || occupied(s, i)) return false;
  switch (level.tiles[i]) {
    case T.VOID:
    case T.WALL:
    case T.EXIT_SUN:
    case T.EXIT_MOON:
    case T.STONE:
      return false;
    case T.GATE:
      return gateOpen(level, s, i);
    default:
      return true; // floor, colour floors, plates, pits (filled or not)
  }
}

const isWon = (level: Level, s: State) => level.tiles[s.p[0]] === T.EXIT_SUN && level.tiles[s.p[1]] === T.EXIT_MOON;

/** Try to move one character. Returns the new state and what happened, or null if nothing moved. */
export function move(level: Level, s: State, who: Who, dir: Dir, withEvents = true): { state: State; events: Event[] } | null {
  if (s.won) return null;
  const from = s.p[who];
  const to = step(level, from, dir);
  if (!playerCanEnter(level, s, who, to)) return null;

  const events: Event[] = [];
  let crates = s.crates;
  let filled = s.filled;
  if (s.crates.includes(to)) {
    const dest = step(level, to, dir);
    if (!crateCanEnter(level, s, dest)) return null;
    crates = s.crates.filter((c) => c !== to);
    if (level.tiles[dest] === T.PIT && !s.filled.includes(dest)) {
      filled = [...s.filled, dest].sort((a, b) => a - b);
      events.push({ k: "push", from: to, to: dest }, { k: "fill", at: dest });
    } else {
      crates = [...crates, dest].sort((a, b) => a - b);
      events.push({ k: "push", from: to, to: dest });
    }
  }

  const p: [number, number] = [s.p[0], s.p[1]];
  p[who] = to;
  events.unshift({ k: "step", who, from, to });
  let next: State = { p, crates, filled, moves: s.moves + 1, won: false };

  // Pact stones: arriving on one while the partner stands on the other swaps them.
  const other = who === 0 ? 1 : 0;
  if (level.tiles[to] === T.STONE && level.tiles[p[other]] === T.STONE) {
    next = { ...next, p: [p[1], p[0]] };
    events.push({ k: "swap" });
  }

  // Report plates and gates that changed.
  if (withEvents) for (let i = 0; i < level.tiles.length; i++) {
    const t = level.tiles[i];
    if (t === T.PLATE) {
      const was = occupied(s, i);
      const now = occupied(next, i);
      if (was !== now) events.push({ k: "plate", at: i, down: now });
    } else if (t === T.GATE) {
      const was = gateOpen(level, s, i);
      const now = gateOpen(level, next, i);
      if (was !== now) events.push({ k: "gate", at: i, open: now });
    }
  }

  if (isWon(level, next)) {
    next.won = true;
    events.push({ k: "win" });
  }
  return { state: next, events };
}

/** Why a move failed, for the bump animation and sound. */
export function bump(who: Who, dir: Dir): Event {
  return { k: "bump", who, dir };
}

/** A compact key for a state (tile indexes as characters), used by the solver. */
export const stateKey = (s: State) => String.fromCharCode(s.p[0], s.p[1], ...s.crates, 65535, ...s.filled);

/** Replays a list of operations from the level start. Used by the server and by joiners. */
export type Op = { k: "move"; who: Who; dir: Dir } | { k: "undo" } | { k: "restart" };

export class Game {
  readonly level: Level;
  state: State;
  history: State[] = [];

  constructor(level: Level) {
    this.level = level;
    this.state = level.start;
  }

  apply(op: Op): Event[] | null {
    if (op.k === "move") {
      const r = move(this.level, this.state, op.who, op.dir);
      if (!r) return null;
      this.history.push(this.state);
      this.state = r.state;
      return r.events;
    }
    if (op.k === "undo") {
      const prev = this.history.pop();
      if (!prev) return null;
      this.state = prev;
      return [];
    }
    if (this.state === this.level.start) return null;
    this.history.push(this.state);
    this.state = this.level.start;
    return [];
  }
}
