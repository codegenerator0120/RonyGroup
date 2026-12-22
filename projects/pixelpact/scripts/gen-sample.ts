import { generate } from "../src/game/generator.ts";
for (const round of [8, 14, 20, 26, 32, 40, 60]) {
  const g = generate(round, 11);
  const s = g.stats;
  console.log(`round ${round} ${g.def.name} par ${s.par} score ${s.score} team ${s.teamwork} kinds ${s.kinds} push ${s.pushes} swap ${s.swaps} hold ${s.holds} tries ${g.attempts} ${g.ms}ms`);
  if (round === 26 || round === 40) console.log(g.def.map.map((r) => "   " + r).join("\n"));
}
