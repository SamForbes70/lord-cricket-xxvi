/**
 * Stage E research slice E4: the captain objective (E3's J_cap, unchanged) on train figures and the registered choice
 * among the V4 grid points (docs/pavilion/stage-e/E4_RED_BALL_ROUND_4.md, Part A, A4 and A5).
 *
 * RESEARCH ONLY. Reads the real TRAIN record file only (E3's `realTrainMetrics`: a validation or holdout file is
 * refused), so nothing in the choice can see validation. The V3 reference on the tuning seeds is scored and reported
 * but is not a candidate for the choice. Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-e/e4-tune.ts choose <real-train.json> <point>:<game-records.json>... [ref:<v3-records.json>]
 */
import { readFileSync } from "node:fs";
import type { RecordFile } from "./e1-analyse.js";
import { realTrainMetrics, score, type Scored } from "./e3-tune.js";
import { V4_GRID } from "./e4-captain.js";

/** A5: among the V4 grid points only, the smallest J_cap; ties go to the earlier point (p1 before p6). */
export function chooseV4(scored: readonly Scored[]): Scored {
  const order = Object.keys(V4_GRID);
  const eligible = scored.filter((s) => order.includes(s.point));
  if (eligible.length !== order.length) throw new Error("V4_CHOICE_NEEDS_EVERY_GRID_POINT");
  return [...eligible].sort((a, b) => a.J - b.J || order.indexOf(a.point) - order.indexOf(b.point))[0]!;
}

function main() {
  const [cmd, train, ...rest] = process.argv.slice(2);
  if (process.argv.some((a) => a.includes("holdout") || a.includes("validation"))) throw new Error("HOLDOUT_REFUSED: the E4 choice reads the train split only");
  if (cmd !== "choose" || !train) throw new Error("usage: e4-tune.ts choose <real-train.json> <point>:<records.json>... [ref:<records.json>]");
  const real = realTrainMetrics(train);
  const scored = rest.map((spec) => {
    const i = spec.indexOf(":");
    return score(real, spec.slice(0, i), (JSON.parse(readFileSync(spec.slice(i + 1), "utf8")) as RecordFile).records);
  });
  const chosen = chooseV4(scored);
  const params = (p: string) => V4_GRID[p] ?? (p === "ref" ? "V3 (E3 g4), reference only, not eligible" : null);
  console.log(JSON.stringify({
    rule: "E4 Part A, A5: among p1 to p6, the smallest J_cap on the tuning seeds (corpus repeats 30 to 33) against real train; ties to the earlier point. The V3 reference is not eligible.",
    chosen: chosen.point, params: V4_GRID[chosen.point],
    table: scored.map((s) => ({ point: s.point, params: params(s.point), J: s.J, trainWithin: s.trainWithin, matches: s.matches })),
    terms: Object.fromEntries(scored.map((s) => [s.point, s.terms])),
  }, null, 1));
}

if (process.argv[1] && /e4-tune\.ts$/.test(process.argv[1])) main();
