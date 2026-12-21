import { test } from "node:test";
import assert from "node:assert/strict";
import { Game, parseLevel } from "./engine.ts";
import { LEVELS } from "./levels.ts";
import { solve } from "./solver.ts";

test("there are twelve levels with unique ids", () => {
  assert.equal(LEVELS.length, 12);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, 12);
});

for (const def of LEVELS) {
  test(`level ${def.id} "${def.name}" is solvable and its par is the true minimum`, () => {
    const level = parseLevel(def);
    const sol = solve(level);
    assert.ok(sol, "solvable");
    assert.equal(sol.moves, def.par);
    // The solution replays through the game to a win.
    const g = new Game(level);
    for (const m of sol.path) assert.ok(g.apply({ k: "move", who: m.who, dir: m.dir }));
    assert.equal(g.state.won, true);
    // Neither character can finish it alone.
    assert.equal(solve(level, 3_000_000, 0), null);
    assert.equal(solve(level, 3_000_000, 1), null);
  });
}
