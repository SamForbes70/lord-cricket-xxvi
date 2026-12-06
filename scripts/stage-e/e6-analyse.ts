/**
 * Stage E research slice E6: the compact measurement summary (docs/pavilion/stage-e/e6-analysis.json) and its Markdown
 * tables for E6_RED_BALL_ROUND_6.md (Part A, A6 to A9). Run only after the V5 choice is committed and pushed.
 *
 * RESEARCH ONLY and read-only. The measures, intervals and readiness rows are E3's (`analyseE3`, unchanged) and the
 * verdict is E4's (`verdicts`: 5 of 7, and a band floor of max(31, V1's count on the same seeds and model less 2)).
 * Every game file must be f7 on E6's measurement repeats (80 to 89), none of which an earlier round played. Inputs: the
 * real train and validation record files (outside the repository; the holdout is refused) and game record files. The
 * output holds derived aggregates only, with the Cricsheet ODC-By attribution.
 *
 *   node --import tsx scripts/stage-e/e6-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game <label>=<records.json>]... --out <out.json>
 *   node --import tsx scripts/stage-e/e6-analyse.ts report <analysis.json> [labels]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { analyseE3, reportE3 } from "./e3-analyse.js";
import { V3_OBJECTIVE_TERMS } from "./e3-captain.js";
import { verdicts } from "./e4-analyse.js";
import { E5_CANDIDATE_MODEL_ID } from "./e5-candidate.js";
import {
  assertRepeatsIn, E6_EARLIER_ROUND_REPEATS, E6_MEASUREMENT_REPEATS, E6_SMOKE_REPEAT, E6_TUNING_REPEATS, RESEARCH_CAPTAIN_V5, V5_CHOSEN_POINT, V5_GRID,
} from "./e6-captain.js";
import { HEADLINE_METRICS } from "./red-ball-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile & { model?: string };

/** A measurement file must be f7 on E6's measurement repeats only. */
export function assertMeasurementFile(file: { repeats?: readonly number[]; model?: string }, path: string): void {
  if (file.model !== E5_CANDIDATE_MODEL_ID) throw new Error(`NOT_F7 ${String(file.model)} in ${path}`);
  assertRepeatsIn(file.repeats, E6_MEASUREMENT_REPEATS, "MEASUREMENT", path);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.some((x) => /holdout/i.test(x))) throw new Error("HOLDOUT_REFUSED: E6 research never reads the holdout");
  if (argv[0] === "report") {
    const a = JSON.parse(readFileSync(argv[1]!, "utf8"));
    console.log(reportE3(a, argv[2] ? argv[2].split(",") : Object.keys(a.arms)));
    console.log("\nVerdicts:", JSON.stringify(a.verdicts));
    return;
  }
  if (V5_CHOSEN_POINT === null) throw new Error("V5_CHOICE_NOT_COMMITTED: measure only after the choice is committed");
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), out = value("out"), current = value("current");
  if (argv[0] !== "analyse" || !train || !validation || !out || !current) throw new Error("usage: e6-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game label=f]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((x, i) => {
    if (x !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("=");
    const path = spec.slice(eq + 1);
    const file = load(path);
    assertMeasurementFile(file, path);
    games[spec.slice(0, eq)] = file;
  });
  const holdout = holdoutIdsFrom();
  const real = { train: load(train), validation: load(validation) };
  assertNoHoldout(real.train, "train", holdout);
  assertNoHoldout(real.validation, "validation", holdout);
  const analysed = analyseE3(real, games, 200);
  writeFileSync(out, JSON.stringify({
    version: "LC_E6_TEST_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    model: E5_CANDIDATE_MODEL_ID,
    captain: RESEARCH_CAPTAIN_V5, chosenPoint: V5_CHOSEN_POINT, chosenParams: V5_GRID[V5_CHOSEN_POINT],
    seeds: { earlierRoundRepeats: E6_EARLIER_ROUND_REPEATS, tuningRepeats: E6_TUNING_REPEATS, measurementRepeats: E6_MEASUREMENT_REPEATS, smokeRepeat: E6_SMOKE_REPEAT },
    tolerance: "relative gap game / real - 1 within +/-5%",
    objectiveTerms: V3_OBJECTIVE_TERMS,
    headlineMetrics: HEADLINE_METRICS,
    currentCaptainArm: current,
    drivers: Object.fromEntries(Object.entries(games).map(([k, f]) => [k, (f as { driver?: string }).driver ?? null])),
    ...analysed,
    verdicts: verdicts(analysed.arms, current),
  }) + "\n");
}

if (process.argv[1] && /e6-analyse\.ts$/.test(process.argv[1])) main();
