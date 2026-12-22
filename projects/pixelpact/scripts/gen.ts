// Tries the endless generator. `npm run gen -- <fromRound> <toRound> <seed> [--maps]`
import { generate, difficulty } from "../src/game/generator.ts";

const [from = "1", to = "12", seed = "1"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const maps = process.argv.includes("--maps");
for (let round = Number(from); round <= Number(to); round++) {
  const g = generate(round, Number(seed));
  const s = g.stats;
  const d = difficulty(round);
  console.log(
    `round ${String(round).padStart(3)}  ${g.def.name.padEnd(16)} par ${String(s.par).padStart(3)}  score ${String(s.score).padStart(3)}/${d.target}  team ${s.teamwork}/${d.teamwork}  kinds ${s.kinds}  push ${s.pushes} fill ${s.fills} swap ${s.swaps} hold ${s.holds}  tries ${String(g.attempts).padStart(3)}  ${g.ms} ms`,
  );
  if (maps) console.log(g.def.map.map((r) => "    " + r).join("\n"));
}
