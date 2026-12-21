import { test } from "node:test";
import assert from "node:assert/strict";
import { Game, gateOpen, move, parseLevel, T, type LevelDef, type Who, type Dir } from "./engine.ts";

const lv = (map: string[]) => parseLevel({ id: "t", name: "t", par: 0, map } as LevelDef);
const at = (l: ReturnType<typeof lv>, x: number, y: number) => y * l.w + x;
function run(l: ReturnType<typeof lv>, moves: string) {
  const g = new Game(l);
  for (const m of moves.split(" ").filter(Boolean)) {
    const who = (m[0] === "S" ? 0 : 1) as Who;
    const dir = ({ u: "up", d: "down", l: "left", r: "right" } as Record<string, Dir>)[m[1]];
    g.apply({ k: "move", who, dir });
  }
  return g;
}

test("colour floors hold only their owner", () => {
  const l = lv(["#######", "#Asm.a#", "#B...b#", "#######"]);
  let g = run(l, "Sr");
  assert.equal(g.state.p[0], at(l, 2, 1), "Sol walks on amber");
  g = run(l, "Sr Sr");
  assert.equal(g.state.p[0], at(l, 2, 1), "Sol stops at teal");
  g = run(l, "Nu");
  assert.equal(g.state.p[1], at(l, 1, 2), "Nox can't step where Sol stands");
  assert.equal(move(l, l.start, 1, "up"), null);
});

test("characters block each other and walls block everyone", () => {
  const l = lv(["#####", "#AB.#", "#a.b#", "#####"]);
  assert.equal(move(l, l.start, 0, "right"), null);
  assert.equal(move(l, l.start, 0, "up"), null);
  assert.equal(move(l, l.start, 0, "left"), null);
});

test("crates push one at a time, never into walls, crates, doors or stones", () => {
  const l = lv(["#########", "#A.cc...#", "#.c#....#", "#B..*.ab#", "#......*#", "#########"]);
  assert.equal(run(l, "Sr Sr").state.p[0], at(l, 2, 1), "two crates in a row don't move");
  const down = run(l, "Sd");
  assert.equal(down.state.p[0], at(l, 1, 2));
  const g = run(l, "Sd Sr");
  assert.equal(g.state.p[0], at(l, 1, 2), "crate against a wall doesn't move");
});

test("crates fill pits and become floor", () => {
  const l = lv(["#######", "#Aco.a#", "#B...b#", "#######"]);
  const g = run(l, "Sr");
  assert.deepEqual(g.state.crates, []);
  assert.deepEqual(g.state.filled, [at(l, 3, 1)]);
  const g2 = run(l, "Sr Sr");
  assert.equal(g2.state.p[0], at(l, 3, 1), "walk over the filled pit");
  assert.equal(move(l, l.start, 1, "up"), null);
  const l2 = lv(["######", "#Ao.a#", "#B..b#", "######"]);
  assert.equal(move(l2, l2.start, 0, "right"), null, "nobody walks into an open pit");
});

test("plates open gates, crates hold them, gates never close on anyone", () => {
  const l = lv(["########", "#A1..!a#", "#B....b#", "########"]);
  const gate = at(l, 5, 1);
  assert.equal(gateOpen(l, l.start, gate), false);
  let g = run(l, "Sr");
  assert.equal(gateOpen(l, g.state, gate), true);
  const r = move(l, l.start, 0, "right")!;
  assert.ok(r.events.some((e) => e.k === "plate" && e.down));
  assert.ok(r.events.some((e) => e.k === "gate" && e.open));
  // Nox walks into the open gate, then Sol steps off the plate: the gate stays open under Nox.
  g = run(l, "Sr Nr Nr Nr Nr Nu");
  assert.equal(g.state.p[1], gate);
  g = run(l, "Sr Nr Nr Nr Nr Nu Sl");
  assert.equal(gateOpen(l, g.state, gate), true, "occupied gate stays open");
  g = run(l, "Sr Nr Nr Nr Nr Nu Sl Nr");
  assert.equal(gateOpen(l, g.state, gate), false, "closes once clear");
  const lc = lv(["########", "#Ac1.!a#", "#B....b#", "########"]);
  assert.equal(gateOpen(lc, run(lc, "Sr").state, at(lc, 5, 1)), true, "crate holds the plate");
});

test("pact stones swap once per arrival", () => {
  const l = lv(["#######", "#A*.a##", "###.###", "#B*.b##", "#######"]);
  let g = run(l, "Sr");
  assert.equal(g.state.p[0], at(l, 2, 1), "no swap alone");
  g = run(l, "Sr Nr");
  assert.deepEqual(g.state.p, [at(l, 2, 3), at(l, 2, 1)], "swapped");
  g = run(l, "Sr Nr Sr Sl");
  assert.deepEqual(g.state.p, [at(l, 2, 1), at(l, 2, 3)], "step off and on swaps back");
});

test("both doors win; undo and restart", () => {
  const l = lv(["#####", "#Aa.#", "#Bb.#", "#####"]);
  let g = run(l, "Sr");
  assert.equal(g.state.won, false);
  g = run(l, "Sr Nr");
  assert.equal(g.state.won, true);
  assert.equal(move(l, g.state, 0, "right"), null, "nothing moves after the win");
  g.apply({ k: "undo" });
  assert.equal(g.state.won, false);
  assert.equal(g.state.moves, 1);
  g.apply({ k: "restart" });
  assert.equal(g.state, l.start);
  g.apply({ k: "undo" });
  assert.equal(g.state.moves, 1, "restart can be undone");
});

test("parser rejects broken maps", () => {
  assert.throws(() => lv(["###", "#A#", "###"]));
  assert.throws(() => lv(["#####", "#AB?#", "#ab.#", "#####"]));
  assert.throws(() => lv(["######", "#AB*.#", "#ab..#", "######"]));
  assert.equal(lv(["#####", "#AB.#", "#ab.#", "#####"]).tiles[6], T.FLOOR);
});
