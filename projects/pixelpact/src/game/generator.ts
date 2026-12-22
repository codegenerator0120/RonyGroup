// Endless mode: builds a new puzzle for any round, harder as the rounds go up.
// Every level it returns has been solved by the solver, so it can always be finished, and pieces that
// don't change the best solution are removed, so what's left on the board matters.
import { move, parseLevel, T, type Dir, type Level, type LevelDef, type Who } from "./engine.ts";
import { solve } from "./solver.ts";

// ---------- randomness (seeded, so a round can be rebuilt) ----------

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rand, xs: T[]): T => xs[Math.floor(r() * xs.length)];
function shuffle<T>(r: Rand, xs: T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- how hard a round is ----------

export type Difficulty = {
  w: [number, number];
  h: [number, number];
  crates: [number, number];
  gates: [number, number];
  pits: [number, number];
  stones: number; // chance of a pair of pact stones
  colours: [number, number];
  walls: number;
  target: number; // the score a level should reach (see `score`)
  teamwork: number; // moments that need both: holding a gate for the other, swapping, sharing a crate
  kinds: number; // different kinds of pieces that must matter
  limit: number; // solver states allowed
};

export function difficulty(round: number): Difficulty {
  const t = Math.min(1, (round - 1) / 30);
  return {
    w: [6 + Math.round(t * 3), 8 + Math.round(t * 4)],
    h: [4 + Math.round(t * 2), 5 + Math.round(t * 3)],
    crates: [round < 3 ? 0 : 1, 1 + Math.round(t * 2)],
    gates: [1, 1 + Math.round(t * 2)],
    pits: [0, Math.round(t * 2)],
    stones: round < 4 ? 0 : 0.3 + 0.3 * t,
    colours: [2, 3 + Math.round(t * 3)],
    walls: 0.1 + 0.08 * t,
    target: Math.min(150, Math.round(18 + 3.4 * (round - 1))),
    teamwork: round < 3 ? 0 : round < 10 ? 1 : round < 20 ? 2 : 3,
    kinds: Math.min(4, 1 + Math.floor(round / 5)),
    limit: Math.min(400_000, 120_000 + 10_000 * round),
  };
}

// ---------- building one candidate ----------

type Grid = string[][];
const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function build(r: Rand, d: Difficulty): Grid {
  const W = int(r, d.w[0], d.w[1]);
  const H = int(r, d.h[0], d.h[1]);
  const g: Grid = Array.from({ length: H + 2 }, (_, y) =>
    Array.from({ length: W + 2 }, (_, x) => (x === 0 || y === 0 || x === W + 1 || y === H + 1 ? "#" : ".")),
  );
  // inner walls: short straight runs
  const runs = Math.round((W * H * d.walls) / 2.5);
  for (let k = 0; k < runs; k++) {
    const horiz = r() < 0.5;
    const len = int(r, 2, 4);
    let x = int(r, 1, W);
    let y = int(r, 1, H);
    for (let s = 0; s < len; s++) {
      if (x < 1 || y < 1 || x > W || y > H) break;
      g[y][x] = "#";
      if (horiz) x++;
      else y++;
    }
  }
  keepLargestRoom(g);
  // amber and teal patches
  const patches = int(r, d.colours[0], d.colours[1]);
  for (let k = 0; k < patches; k++) {
    const ch = k % 2 ? "m" : "s";
    const pw = int(r, 1, 3);
    const ph = int(r, 1, 3);
    const x0 = int(r, 1, W);
    const y0 = int(r, 1, H);
    for (let y = y0; y < Math.min(H + 1, y0 + ph); y++) for (let x = x0; x < Math.min(W + 1, x0 + pw); x++) if (g[y][x] === ".") g[y][x] = ch;
  }
  const cells = (pred: (x: number, y: number) => boolean) => {
    const out: [number, number][] = [];
    for (let y = 1; y <= H; y++) for (let x = 1; x <= W; x++) if (pred(x, y)) out.push([x, y]);
    return out;
  };
  const wall = (x: number, y: number) => g[y][x] === "#";
  const plain = () => cells((x, y) => g[y][x] === ".");
  const corridor = () => cells((x, y) => g[y][x] === "." && ((wall(x - 1, y) && wall(x + 1, y) && !wall(x, y - 1) && !wall(x, y + 1)) || (wall(x, y - 1) && wall(x, y + 1) && !wall(x - 1, y) && !wall(x + 1, y))));
  const put = (ch: string, from: [number, number][]) => {
    if (!from.length) return null;
    const [x, y] = pick(r, from);
    g[y][x] = ch;
    return [x, y] as [number, number];
  };
  const far = (p: [number, number] | null, min: number) => (c: [number, number]) => !p || Math.abs(c[0] - p[0]) + Math.abs(c[1] - p[1]) >= min;

  const A = put("A", plain());
  const B = put("B", plain());
  const spread = Math.floor((W + H) / 3);
  put("a", plain().filter(far(A, spread)));
  put("b", plain().filter(far(B, spread)));
  const gates = int(r, d.gates[0], d.gates[1]);
  const GATE = ["!", "@", "$", "%"];
  for (let k = 0; k < gates; k++) {
    if (put(GATE[k], corridor())) put(String(k + 1), plain());
  }
  const pits = int(r, d.pits[0], d.pits[1]);
  for (let k = 0; k < pits; k++) put("o", corridor());
  const crates = int(r, d.crates[0], d.crates[1]);
  const open = (x: number, y: number) => DIR4.filter(([dx, dy]) => !wall(x + dx, y + dy)).length;
  for (let k = 0; k < crates; k++) put("c", plain().filter(([x, y]) => open(x, y) >= 3));
  if (r() < d.stones) {
    put("*", plain());
    put("*", plain());
  }
  return g;
}

/**
 * A world in two halves, joined only by gates, colour floor or pact stones. Each half holds the plates
 * for the other half's gates, and each character starts on the far side from their door, so the halves
 * have to work together.
 */
function buildSplit(r: Rand, d: Difficulty): Grid {
  const g = build(r, { ...d, gates: [0, 0], pits: [0, 0], crates: [0, 0], stones: 0, colours: [1, 2] });
  const H = g.length - 2;
  const W = g[0].length - 2;
  // clear the special pieces the base builder placed; keep walls, floor and colour
  for (const row of g) for (let x = 0; x < row.length; x++) if (!"#.sm".includes(row[x])) row[x] = ".";
  const vertical = W >= H;
  const mid = vertical ? Math.floor((W + 1) / 2) : Math.floor((H + 1) / 2);
  const onLine = (x: number, y: number) => (vertical ? x === mid : y === mid);
  for (let y = 1; y <= H; y++) for (let x = 1; x <= W; x++) if (onLine(x, y)) g[y][x] = "#";
  const side = (x: number, y: number) => (vertical ? (x < mid ? 0 : 1) : y < mid ? 0 : 1);
  const free = (want: 0 | 1, ok = ".") => {
    const out: [number, number][] = [];
    for (let y = 1; y <= H; y++) for (let x = 1; x <= W; x++) if (g[y][x] === ok && !onLine(x, y) && side(x, y) === want) out.push([x, y]);
    return out;
  };
  const put = (ch: string, from: [number, number][]) => {
    if (!from.length) return false;
    const [x, y] = pick(r, from);
    g[y][x] = ch;
    return true;
  };
  // openings in the dividing wall
  const line: [number, number][] = [];
  for (let k = 1; k <= (vertical ? H : W); k++) {
    const [x, y] = vertical ? [mid, k] : [k, mid];
    const [ax, ay] = vertical ? [x - 1, y] : [x, y - 1];
    const [bx, by] = vertical ? [x + 1, y] : [x, y + 1];
    if (g[ay][ax] !== "#" && g[by][bx] !== "#") line.push([x, y]);
  }
  const gates = int(r, Math.max(1, d.gates[0]), Math.max(2, d.gates[1]));
  const GATE = ["!", "@", "$", "%"];
  const holes = shuffle(r, line);
  let made = 0;
  for (let k = 0; k < gates && holes.length; k++) {
    const [x, y] = holes.pop()!;
    g[y][x] = GATE[k];
    // its plate goes on a random side; the solver keeps only layouts that work
    put(String(k + 1), free(r() < 0.5 ? 0 : 1));
    made++;
  }
  if (holes.length && r() < 0.5) {
    const [x, y] = holes.pop()!;
    g[y][x] = r() < 0.5 ? "s" : "m";
  }
  if (r() < 0.25 + d.stones) {
    put("*", free(0));
    put("*", free(1));
  }
  // starts and doors: each character crosses over
  const solSide: 0 | 1 = r() < 0.5 ? 0 : 1;
  const noxSide: 0 | 1 = r() < 0.5 ? 0 : 1;
  put("A", free(solSide));
  put("B", free(noxSide));
  put("a", free(solSide ? 0 : 1));
  put("b", free(noxSide ? 0 : 1));
  const crates = int(r, d.crates[0], d.crates[1]);
  const wall = (x: number, y: number) => g[y][x] === "#";
  const open = (x: number, y: number) => DIR4.filter(([dx, dy]) => !wall(x + dx, y + dy)).length;
  for (let k = 0; k < crates; k++) put("c", free(r() < 0.5 ? 0 : 1).filter(([x, y]) => open(x, y) >= 3));
  const pits = int(r, d.pits[0], d.pits[1]);
  const corridor = (want: 0 | 1) => free(want).filter(([x, y]) => (wall(x - 1, y) && wall(x + 1, y)) || (wall(x, y - 1) && wall(x, y + 1)));
  for (let k = 0; k < pits; k++) put("o", corridor(r() < 0.5 ? 0 : 1));
  if (!made) return g;
  return g;
}

function keepLargestRoom(g: Grid) {
  const H = g.length;
  const W = g[0].length;
  const seen = new Int32Array(W * H).fill(-1);
  let best = -1;
  let bestSize = 0;
  let id = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (g[y][x] === "#" || seen[y * W + x] >= 0) continue;
      let size = 0;
      const stack = [[x, y]];
      seen[y * W + x] = id;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        size++;
        for (const [dx, dy] of DIR4) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (g[ny]?.[nx] !== undefined && g[ny][nx] !== "#" && seen[ny * W + nx] < 0) {
            seen[ny * W + nx] = id;
            stack.push([nx, ny]);
          }
        }
      }
      if (size > bestSize) {
        bestSize = size;
        best = id;
      }
      id++;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] !== "#" && seen[y * W + x] !== best) g[y][x] = "#";
}

// ---------- tidying: remove what doesn't matter ----------

type Piece = { cells: [number, number][]; also?: [number, number][] };

function pieces(g: Grid): Piece[] {
  const out: Piece[] = [];
  const at = (ch: string) => {
    const xs: [number, number][] = [];
    g.forEach((row, y) => row.forEach((c, x) => c === ch && xs.push([x, y])));
    return xs;
  };
  for (const c of at("c")) out.push({ cells: [c] });
  for (const c of at("o")) out.push({ cells: [c] });
  ["!", "@", "$", "%"].forEach((gch, k) => {
    const gs = at(gch);
    if (gs.length) out.push({ cells: gs, also: at(String(k + 1)) });
  });
  const stones = at("*");
  if (stones.length === 2) out.push({ cells: stones });
  // colour patches, one connected patch at a time
  const seen = new Set<string>();
  for (const ch of ["s", "m"]) {
    for (const [x, y] of at(ch)) {
      if (seen.has(`${x},${y}`)) continue;
      const patch: [number, number][] = [];
      const stack: [number, number][] = [[x, y]];
      seen.add(`${x},${y}`);
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        patch.push([cx, cy]);
        for (const [dx, dy] of DIR4) {
          const k = `${cx + dx},${cy + dy}`;
          if (g[cy + dy]?.[cx + dx] === ch && !seen.has(k)) {
            seen.add(k);
            stack.push([cx + dx, cy + dy]);
          }
        }
      }
      out.push({ cells: patch });
    }
  }
  return out;
}

const toDef = (g: Grid, id: string, name: string, par: number): LevelDef => ({ id, name, par, map: g.map((r) => r.join("")) });
const clone = (g: Grid) => g.map((r) => r.slice());

/** Walls in every tile nobody can ever reach, then trims all-wall borders down to one. */
function tidy(g: Grid, touched: Uint8Array): Grid {
  const W = g[0].length;
  const out = clone(g);
  out.forEach((row, y) => row.forEach((c, x) => {
    if (c !== "#" && !touched[y * W + x]) out[y][x] = "#";
  }));
  // crop
  const rowAllWall = (y: number) => out[y].every((c) => c === "#");
  const colAllWall = (x: number) => out.every((row) => row[x] === "#");
  let top = 0;
  while (top + 1 < out.length && rowAllWall(top + 1)) top++;
  let bottom = out.length - 1;
  while (bottom - 1 > top && rowAllWall(bottom - 1)) bottom--;
  let left = 0;
  while (left + 1 < W && colAllWall(left + 1)) left++;
  let right = W - 1;
  while (right - 1 > left && colAllWall(right - 1)) right--;
  const cropped = out.slice(top, bottom + 1).map((row) => row.slice(left, right + 1));
  // walls that touch no open tile at all become empty space, so the level has a clean outline
  const H2 = cropped.length;
  const W2 = cropped[0].length;
  const openNear = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = cropped[y + dy]?.[x + dx];
      if (c !== undefined && c !== "#" && c !== " ") return true;
    }
    return false;
  };
  return cropped.map((row, y) => row.map((c, x) => (c === "#" && !openNear(x, y) ? " " : c))).filter((_, y) => y < H2 && W2 > 0);
}

// ---------- judging a level ----------

export type Stats = { par: number; pushes: number; fills: number; swaps: number; holds: number; shared: boolean; kinds: number; score: number; teamwork: number };

/** Plays the best solution and counts what it takes. */
export function judge(level: Level, path: { who: Who; dir: Dir }[]): Stats {
  let s = level.start;
  let pushes = 0;
  let fills = 0;
  let swaps = 0;
  let holds = 0;
  const pushedBy = [0, 0];
  for (const m of path) {
    const to = s.p[m.who];
    const r = move(level, s, m.who, m.dir)!;
    const dest = r.state.p[m.who];
    if (level.tiles[dest] === T.GATE && dest !== to) {
      // stepping through a gate that the partner is holding open
      const other = m.who ? 0 : 1;
      if (level.plates[level.link[dest]].includes(s.p[other])) holds++;
    }
    for (const e of r.events) {
      if (e.k === "push") {
        pushes++;
        pushedBy[m.who]++;
      } else if (e.k === "fill") fills++;
      else if (e.k === "swap") swaps++;
    }
    s = r.state;
  }
  const has = (t: number) => level.tiles.includes(t as never);
  const kinds =
    (level.start.crates.length ? 1 : 0) + (has(T.PIT) ? 1 : 0) + (has(T.GATE) ? 1 : 0) + (has(T.STONE) ? 1 : 0) + (has(T.SUN) || has(T.MOON) ? 1 : 0);
  const shared = pushedBy[0] > 0 && pushedBy[1] > 0;
  const teamwork = holds + swaps + (shared ? 1 : 0);
  const par = path.length;
  const score = par + 3 * pushes + 4 * fills + 6 * swaps + 6 * holds + (shared ? 6 : 0) + 5 * kinds;
  return { par, pushes, fills, swaps, holds, shared, kinds, score, teamwork };
}

// ---------- names ----------

const ADJ = ["Amber", "Quiet", "Hollow", "Silver", "Sleepy", "Crooked", "Lantern", "Velvet", "Tidal", "Ember", "Moss", "Copper", "Misty", "Starlit", "Rusty", "Gentle", "Hidden", "Twin", "Folded", "Paper"];
const NOUN = ["Steps", "Hallway", "Locks", "Crossing", "Garden", "Vault", "Bridge", "Corner", "Loop", "Cellar", "Tower", "Maze", "Harbor", "Stair", "Yard", "Knot", "Gate", "Well", "Attic", "Pass"];
export function roundName(seed: number) {
  const r = rng(seed ^ 0x9e3779b9);
  return `${pick(r, ADJ)} ${pick(r, NOUN)}`;
}

// ---------- the generator ----------

export type Generated = { def: LevelDef; stats: Stats; attempts: number; ms: number };

/**
 * Builds round `round` of the run with this seed. The same inputs always give the same level, unless
 * `budgetMs` runs out first: then it returns the best level found so far (still solved and tidied).
 */
export function generate(round: number, seed: number, maxAttempts = 240, budgetMs = Infinity): Generated {
  const t0 = Date.now();
  const d = difficulty(round);
  const r = rng(seed * 7919 + round * 104729);
  const id = `e${round}-${seed}`;
  const name = roundName(seed * 31 + round);
  let best: Generated | null = null;
  let need = d.target;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (best && Date.now() - t0 > budgetMs) return { ...best, ms: Date.now() - t0 };
    // lower the bar a little every 40 failed tries, so a round always arrives
    if (attempt % 40 === 0) need = Math.round(need * 0.92);
    const team = attempt > maxAttempts / 2 ? Math.max(0, d.teamwork - 1) : d.teamwork;
    const splitChance = round < 4 ? 0.15 : Math.min(0.85, 0.35 + round * 0.02);
    let g = r() < splitChance ? buildSplit(r, d) : build(r, d);
    let level: Level;
    try {
      level = parseLevel(toDef(g, id, name, 0));
    } catch {
      continue;
    }
    let sol = solve(level, d.limit, undefined, { soft: true });
    if (!sol || sol.moves < 6) continue;
    // cheap early look: a level whose raw score is far below the bar won't get there by tidying
    const raw = judge(level, sol.path);
    if (raw.score < need * 0.7 || raw.teamwork < team || sol.moves > 170) continue;
    // remove pieces that don't change the best solution
    for (const p of shuffle(r, pieces(g))) {
      const cand = clone(g);
      for (const [x, y] of [...p.cells, ...(p.also ?? [])]) cand[y][x] = ".";
      let cl: Level;
      try {
        cl = parseLevel(toDef(cand, id, name, 0));
      } catch {
        continue;
      }
      const s2 = solve(cl, d.limit, undefined, { soft: true });
      if (s2 && s2.moves === sol.moves) {
        g = cand;
        level = cl;
        sol = s2;
      }
    }
    const tracked = solve(level, d.limit, undefined, { soft: true, track: true });
    if (!tracked?.touched) continue;
    g = tidy(g, tracked.touched);
    try {
      level = parseLevel(toDef(g, id, name, sol.moves));
    } catch {
      continue;
    }
    const fin = solve(level, d.limit, undefined, { soft: true });
    if (!fin) continue;
    const stats = judge(level, fin.path);
    const def = toDef(g, id, name, fin.moves);
    const cand: Generated = { def, stats, attempts: attempt, ms: Date.now() - t0 };
    const ok = stats.score >= need && stats.teamwork >= team && stats.kinds >= Math.min(d.kinds, 4) && fin.moves <= 170;
    if (ok) return cand;
    if (!best || stats.score > best.stats.score) best = cand;
  }
  if (best) return { ...best, attempts: maxAttempts, ms: Date.now() - t0 };
  if (round <= 1) throw new Error("could not build a level");
  // Nothing passed: build it with an easier round's settings, keeping this round's id and name.
  const easier = generate(Math.max(1, round - 4), seed + 1, maxAttempts, budgetMs);
  return { ...easier, def: { ...easier.def, id, name }, ms: Date.now() - t0 };
}
