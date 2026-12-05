/**
 * Stage E research slice E3: the captain objective on train figures and the registered choice among the V3 grid points
 * (docs/pavilion/stage-e/E3_RED_BALL_ROUND_3.md, Part A, A4 and A5).
 *
 * RESEARCH ONLY. Reads the real TRAIN record file only: a validation or holdout file is refused (`assertNoHoldout` with
 * split "train"), so nothing in the choice can see validation. Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-e/e3-tune.ts objective <real-train.json> <game-records.json>
 *   node --import tsx scripts/stage-e/e3-tune.ts choose <real-train.json> <grid-point>:<game-records.json>...
 */
import { readFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { captainMetrics, captainObjective, V3_GRID } from "./e3-captain.js";
import { compareMetrics, HEADLINE_METRICS, type Metrics, type RedMatchRecord } from "./red-ball-metrics.js";

const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile;

export function realTrainMetrics(path: string): Metrics {
  const file = load(path);
  assertNoHoldout(file, "train", holdoutIdsFrom());
  return captainMetrics(file.records);
}

export type Scored = { point: string; J: number; trainWithin: number; matches: number; terms: ReturnType<typeof captainObjective>["terms"] };
export function score(real: Metrics, point: string, records: readonly RedMatchRecord[]): Scored {
  const game = captainMetrics(records);
  const o = captainObjective(real, game);
  const within = compareMetrics(real, game, HEADLINE_METRICS).filter((r) => r.withinTolerance === true).length;
  return { point, J: o.J, trainWithin: within, matches: records.length, terms: o.terms };
}

/** A5: the grid point with the smallest J_cap; ties go to the earlier grid point (g1 before g8). */
export function chooseV3(scored: readonly Scored[]): Scored {
  const order = Object.keys(V3_GRID);
  return [...scored].sort((a, b) => a.J - b.J || order.indexOf(a.point) - order.indexOf(b.point))[0]!;
}

function main() {
  const [cmd, train, ...rest] = process.argv.slice(2);
  if (process.argv.some((a) => a.includes("holdout") || a.includes("validation"))) throw new Error("HOLDOUT_REFUSED: the E3 choice reads the train split only");
  if (!train) throw new Error("usage: e3-tune.ts objective|choose <real-train.json> ...");
  const real = realTrainMetrics(train);
  if (cmd === "objective") {
    const s = score(real, "game", load(rest[0]!).records);
    console.log(JSON.stringify(s, null, 1));
    return;
  }
  if (cmd === "choose") {
    const scored = rest.map((spec) => {
      const i = spec.indexOf(":");
      return score(real, spec.slice(0, i), load(spec.slice(i + 1)).records);
    });
    const chosen = chooseV3(scored);
    console.log(JSON.stringify({
      rule: "E3 Part A, A5: smallest J_cap on the tuning seeds (corpus repeats 20 to 23) against real train; ties to the earlier grid point",
      chosen: chosen.point, params: V3_GRID[chosen.point],
      table: scored.map((s) => ({ point: s.point, params: V3_GRID[s.point], J: s.J, trainWithin: s.trainWithin, matches: s.matches })),
      terms: Object.fromEntries(scored.map((s) => [s.point, s.terms])),
    }, null, 1));
    return;
  }
  throw new Error(`UNKNOWN_COMMAND ${String(cmd)}`);
}

if (process.argv[1] && /e3-tune\.ts$/.test(process.argv[1])) main();
