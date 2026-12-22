import { test } from "node:test";
import assert from "node:assert/strict";
import { Game, parseLevel } from "./engine.ts";
import { difficulty, generate, roundName } from "./generator.ts";
import { solve } from "./solver.ts";

for (const round of [1, 2, 5, 9]) {
  test(`endless round ${round}: solvable, par is the true minimum, and it needs both players`, () => {
    const g = generate(round, 7);
    const level = parseLevel(g.def);
    const sol = solve(level);
    assert.ok(sol, "solvable");
    assert.equal(sol.moves, g.def.par);
    const game = new Game(level);
    for (const m of sol.path) assert.ok(game.apply({ k: "move", who: m.who, dir: m.dir }));
    assert.equal(game.state.won, true);
    assert.equal(solve(level, 3_000_000, 0), null);
    assert.equal(solve(level, 3_000_000, 1), null);
    assert.match(g.def.id, new RegExp(`^e${round}-7$`));
    assert.ok(g.def.map.length <= 20 && g.def.map.every((r) => r.length <= 24), "fits what the server accepts");
  });
}

test("the same round and seed always build the same level", () => {
  assert.deepEqual(generate(3, 42).def, generate(3, 42).def);
  assert.notDeepEqual(generate(3, 42).def.map, generate(3, 43).def.map);
});

test("a time budget still returns a solved level", () => {
  const g = generate(12, 5, 240, 1);
  const sol = solve(parseLevel(g.def));
  assert.ok(sol);
  assert.equal(sol.moves, g.def.par);
});

test("rounds get harder", () => {
  assert.ok(difficulty(30).target > difficulty(10).target);
  assert.ok(difficulty(10).target > difficulty(1).target);
  assert.ok(difficulty(30).teamwork > difficulty(1).teamwork);
  assert.match(roundName(9), /^[A-Z][a-z]+ [A-Z][a-z]+$/);
});
