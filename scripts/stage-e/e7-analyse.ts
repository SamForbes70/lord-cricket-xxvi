/**
 * Stage E research slice E7: the compact measurement summary (docs/pavilion/stage-e/e7-analysis.json) for
 * E7_RED_BALL_ROUND_7.md (Part A, A9 to A12). Run only after the f8 choice is committed and pushed.
 *
 * RESEARCH ONLY and read-only. The measures, intervals and readiness rows are E3's (`analyseE3`, unchanged) and the
 * verdict is E4's (`verdicts`: 5 of 7, and a band floor of max(31, V1's count on the same seeds and model less 2)),
 * judged against the V1-on-f8 arm. E7 adds the late wicket rate of each innings and J8 (train, reported only). Every
 * game file must be f8 (`calibrated-red-ball-04`) or, for the reference arm, f7 (`calibrated-red-ball-03`), on E7's
 * measurement repeats (110 to 119), none of which an earlier round played. Inputs: the real train and validation record
 * files (outside the repository; the holdout is refused) and game record files. The output holds derived aggregates
 * only, with the Cricsheet ODC-By attribution.
 *
 *   node --import tsx scripts/stage-e/e7-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game <label>=<records.json>]... --out <out.json>
 *   node --import tsx scripts/stage-e/e7-analyse.ts report <analysis.json> [labels]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { analyseE3, reportE3 } from "./e3-analyse.js";
import { V3_OBJECTIVE_TERMS } from "./e3-captain.js";
import { verdicts } from "./e4-analyse.js";
import { E5_CANDIDATE_MODEL_ID } from "./e5-candidate.js";
import { RESEARCH_CAPTAIN_V5, V5_GRID } from "./e6-captain.js";
import { E7_CANDIDATE_MODEL_ID } from "./e7-candidate.js";
import {
  assertE7Repeats, E7_CAPTAIN_POINT, E7_CHOSEN_CANDIDATE, E7_EARLIER_ROUND_REPEATS, E7_FIT_REPEATS, E7_MEASUREMENT_REPEATS, E7_OBJECTIVE_TERMS,
  E7_SMOKE_REPEAT, e7Metrics, lateWicketsByInnings, objective,
} from "./e7-fit.js";
import { HEADLINE_METRICS, round } from "./red-ball-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile & { model?: string };

/** A measurement file must be f8 or f7 on E7's measurement repeats only. */
export function assertMeasurementFile(file: { repeats?: readonly number[]; model?: string }, path: string): void {
  if (file.model !== E7_CANDIDATE_MODEL_ID && file.model !== E5_CANDIDATE_MODEL_ID) throw new Error(`NOT_F8_OR_F7 ${String(file.model)} in ${path}`);
  assertE7Repeats(file.repeats, E7_MEASUREMENT_REPEATS, "MEASUREMENT", path);
}

const late = (records: RecordFile["records"]) => Object.fromEntries(Object.entries(lateWicketsByInnings(records)).map(([k, v]) => [k, round(v, 4)]));

function main() {
  const argv = process.argv.slice(2);
  if (argv.some((x) => /holdout/i.test(x))) throw new Error("HOLDOUT_REFUSED: E7 research never reads the holdout");
  if (argv[0] === "report") {
    const a = JSON.parse(readFileSync(argv[1]!, "utf8"));
    console.log(reportE3(a, argv[2] ? argv[2].split(",") : Object.keys(a.arms)));
    console.log("\nVerdicts:", JSON.stringify(a.verdicts));
    console.log("\nLate wickets by innings:", JSON.stringify(a.lateByInnings));
    console.log("\nJ8 train:", JSON.stringify(a.j8Train));
    return;
  }
  if (E7_CHOSEN_CANDIDATE === null) throw new Error("E7_CHOICE_NOT_COMMITTED: measure only after the choice is committed");
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), out = value("out"), current = value("current");
  if (argv[0] !== "analyse" || !train || !validation || !out || !current) throw new Error("usage: e7-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game label=f]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((x, i) => {
    if (x !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("=");
    const path = spec.slice(eq + 1);
    const file = load(path);
    assertMeasurementFile(file, path);
    games[spec.slice(0, eq)] = file;
  });
  const cur = games[current];
  if (!cur || cur.model !== E7_CANDIDATE_MODEL_ID) throw new Error("CURRENT_ARM_MUST_BE_V1_ON_F8");
  const holdout = holdoutIdsFrom();
  const real = { train: load(train), validation: load(validation) };
  assertNoHoldout(real.train, "train", holdout);
  assertNoHoldout(real.validation, "validation", holdout);
  const analysed = analyseE3(real, games, 200);
  const realTrain = e7Metrics(real.train.records);
  writeFileSync(out, JSON.stringify({
    version: "LC_E7_TEST_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    model: E7_CANDIDATE_MODEL_ID, chosenCandidate: E7_CHOSEN_CANDIDATE,
    captain: RESEARCH_CAPTAIN_V5, captainPoint: E7_CAPTAIN_POINT, captainParams: V5_GRID[E7_CAPTAIN_POINT],
    seeds: { earlierRoundRepeats: E7_EARLIER_ROUND_REPEATS, fitRepeats: E7_FIT_REPEATS, measurementRepeats: E7_MEASUREMENT_REPEATS, smokeRepeat: E7_SMOKE_REPEAT },
    tolerance: "relative gap game / real - 1 within +/-5%",
    objectiveTerms: V3_OBJECTIVE_TERMS,
    fitObjectiveTerms: E7_OBJECTIVE_TERMS,
    headlineMetrics: HEADLINE_METRICS,
    currentCaptainArm: current,
    models: Object.fromEntries(Object.entries(games).map(([k, f]) => [k, f.model ?? null])),
    drivers: Object.fromEntries(Object.entries(games).map(([k, f]) => [k, f.driver ?? null])),
    lateByInnings: {
      realTrain: late(real.train.records), realValidation: late(real.validation.records),
      ...Object.fromEntries(Object.entries(games).map(([k, f]) => [k, late(f.records)])),
    },
    j8Train: Object.fromEntries(Object.entries(games).map(([k, f]) => [k, objective(realTrain, e7Metrics(f.records)).J])),
    ...analysed,
    verdicts: verdicts(analysed.arms, current),
  }) + "\n");
}

if (process.argv[1] && /e7-analyse\.ts$/.test(process.argv[1])) main();
