/**
 * Stage E research slice E6: the captain objective (E3's J_cap, unchanged) on train figures and the registered choice
 * among the V5 grid points (docs/pavilion/stage-e/E6_RED_BALL_ROUND_6.md, Part A, A4 and A5).
 *
 * RESEARCH ONLY. Reads the real TRAIN record file only: any argument naming validation or the holdout is refused before
 * anything is read, and E3's `realTrainMetrics` checks the file against the holdout ids with split "train". Every game
 * file must be f7 (`calibrated-red-ball-03`) on E6's tuning repeats (70 to 73) only. Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-e/e6-tune.ts choose <real-train.json> <point>:<game-records.json>...
 */
import { readFileSync } from "node:fs";
import type { RecordFile } from "./e1-analyse.js";
import { realTrainMetrics, score, type Scored } from "./e3-tune.js";
import { assertRepeatsIn, E6_TUNING_REPEATS, V5_GRID } from "./e6-captain.js";
import { E5_CANDIDATE_MODEL_ID } from "./e5-candidate.js";

/** Refuse any argument that names the validation split or the holdout (A4): the choice sees train only. */
export function assertTrainOnlyArgs(args: readonly string[]): void {
  if (args.some((a) => /holdout|validation/i.test(a))) throw new Error("HOLDOUT_REFUSED: the E6 choice reads the train split only");
}

/** A5: among q1 to q8, the smallest J_cap; ties go to the earlier point. Every grid point must have been scored. */
export function chooseV5(scored: readonly Scored[]): Scored {
  const order = Object.keys(V5_GRID);
  const eligible = scored.filter((s) => order.includes(s.point));
  if (eligible.length !== order.length || new Set(eligible.map((s) => s.point)).size !== order.length) throw new Error("V5_CHOICE_NEEDS_EVERY_GRID_POINT");
  return [...eligible].sort((a, b) => a.J - b.J || order.indexOf(a.point) - order.indexOf(b.point))[0]!;
}

/** A game file is usable for tuning only when it is f7 on E6's tuning repeats. */
export function assertTuningFile(file: { repeats?: readonly number[]; model?: string }, path: string): void {
  if (file.model !== E5_CANDIDATE_MODEL_ID) throw new Error(`NOT_F7 ${String(file.model)} in ${path}`);
  assertRepeatsIn(file.repeats, E6_TUNING_REPEATS, "TUNING", path);
}

function main() {
  const [cmd, train, ...rest] = process.argv.slice(2);
  assertTrainOnlyArgs(process.argv);
  if (cmd !== "choose" || !train || rest.length === 0) throw new Error("usage: e6-tune.ts choose <real-train.json> <point>:<records.json>...");
  const real = realTrainMetrics(train);
  const scored = rest.map((spec) => {
    const i = spec.indexOf(":"), path = spec.slice(i + 1);
    const file = JSON.parse(readFileSync(path, "utf8")) as RecordFile & { model?: string };
    assertTuningFile(file, path);
    return score(real, spec.slice(0, i), file.records);
  });
  const chosen = chooseV5(scored);
  const show = ["result.draw.rate", "followOn.enforcedGivenAvailable", "inn1.declared.rate", "inn1.600plus.rate", "chase.target.mean", "chase.win.rate", "result.inningsWin.rate", "chase.draw.rate", "inn3.declared.rate"];
  console.log(JSON.stringify({
    rule: "E6 Part A, A5: among q1 to q8, the smallest J_cap (E3's 13 terms, unchanged) on the tuning seeds (corpus repeats 70 to 73, model f7) against real train; ties to the earlier point.",
    chosen: chosen.point, params: V5_GRID[chosen.point],
    table: scored.map((s) => ({
      point: s.point, params: V5_GRID[s.point], J: s.J, trainWithin: s.trainWithin, matches: s.matches,
      game: Object.fromEntries(show.map((id) => [id, s.terms[id]?.game ?? null])),
    })),
    terms: Object.fromEntries(scored.map((s) => [s.point, s.terms])),
  }, null, 1));
}

if (process.argv[1] && /e6-tune\.ts$/.test(process.argv[1])) main();
