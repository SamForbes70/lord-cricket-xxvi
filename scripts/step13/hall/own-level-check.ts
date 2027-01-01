/**
 * What the average player of a level scores against that same level's par (1,000 if the points were exactly even).
 * Explains mark F4 of docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md: anything this is above 1,000 lifts both
 * readings of a factor and cancels in their mean.
 *
 *   node --import tsx scripts/step13/hall/own-level-check.ts <store>=<save id>...
 */
import { PAVILION_FIRST_SEASON_PAR, pavilionFeats, pavilionMeasure, pavilionPar, type PavilionFeat } from "@lcxxvi/projections";
import { storedSeasons } from "./career-seasons.js";

const sums = new Map<string, { points: number; weight: number }>();
for (const source of process.argv.slice(2)) {
  const [root, saveId] = source.split("=") as [string, string];
  for await (const s of storedSeasons(root, saveId, () => false)) {
    const levels = new Map<string, PavilionFeat[]>();
    for (const m of [...s.clubs, ...s.internationals]) levels.set(m.level!, [...(levels.get(m.level!) ?? []), ...pavilionFeats(m, undefined)]);
    for (const [level, feats] of levels) {
      const par = pavilionPar(feats, PAVILION_FIRST_SEASON_PAR);
      for (const f of feats) if (f.discipline === "BATTING" || f.discipline === "BOWLING") {
        const key = `${level} ${f.discipline}`, sum = sums.get(key) ?? { points: 0, weight: 0 }, [points, weight] = pavilionMeasure(f, par);
        sum.points += Number(points); sum.weight += Number(weight);
        sums.set(key, sum);
      }
    }
  }
}
for (const [key, s] of [...sums].sort()) console.log(`${key} ${((1000 * s.points) / s.weight).toFixed(0)}`);
