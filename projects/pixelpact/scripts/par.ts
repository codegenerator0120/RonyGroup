// Prints each level's true par next to the stored one. `npm run par`
import { parseLevel } from "../src/game/engine.ts";
import { LEVELS } from "../src/game/levels.ts";
import { solve } from "../src/game/solver.ts";

const only = process.argv[2];
for (const def of LEVELS) {
  if (only && def.id !== only) continue;
  const level = parseLevel(def);
  const t = Date.now();
  const sol = solve(level);
  const ms = Date.now() - t;
  const mark = sol && sol.moves === def.par ? "ok " : "!! ";
  console.log(`${mark}${def.id.padEnd(4)} ${def.name.padEnd(16)} par ${String(def.par).padStart(3)}  solver ${sol ? String(sol.moves).padStart(3) : "UNSOLVABLE"}  (${sol?.explored ?? "-"} states, ${ms} ms)`);
  if (process.argv.includes("--path") && sol) console.log("    " + sol.path.map((m) => (m.who ? "N" : "S") + m.dir[0]).join(" "));
}
