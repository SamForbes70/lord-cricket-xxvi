/**
 * Stage E research slice E5: the compact measurement summary (docs/pavilion/stage-e/e5-analysis.json) and its Markdown
 * tables for E5_RED_BALL_ROUND_5.md (Part A, A9 to A11). Run only after the model choice is committed.
 *
 * RESEARCH ONLY and read-only. The measures, intervals and readiness rows are E3's (`analyseE3`, unchanged) and the
 * verdict is E4's (`verdicts`: 5 of 7, and a band floor of max(31, the current captain's count on the same seeds less
 * 2)). Every game file must lie on E5's measurement repeats (60 to 69), none of which an earlier round played.
 * Inputs: the real train and validation record files (outside the repository; the holdout is refused) and game record
 * files. The output holds derived aggregates only, with the Cricsheet ODC-By attribution.
 *
 *   node --import tsx scripts/stage-e/e5-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game <label>=<records.json>]... --out <out.json>
 *   node --import tsx scripts/stage-e/e5-analyse.ts report <analysis.json> [labels]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { analyseE3, reportE3 } from "./e3-analyse.js";
import { V3_OBJECTIVE_TERMS } from "./e3-captain.js";
import { verdicts } from "./e4-analyse.js";
import { RESEARCH_CAPTAIN_V4, V4_CHOSEN_POINT, V4_GRID } from "./e4-captain.js";
import { E5_CANDIDATE_MODEL_ID } from "./e5-candidate.js";
import { E5_CHOSEN_CANDIDATE, E5_EARLIER_ROUND_REPEATS, E5_FIT_REPEATS, E5_MEASUREMENT_REPEATS, E5_SMOKE_REPEAT } from "./e5-fit.js";
import { HEADLINE_METRICS } from "./red-ball-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile;

/** Every repeat of a measurement file must be an E5 measurement repeat (and so fresh). */
export function assertMeasurementRepeats(reps: readonly number[] | undefined, path: string): void {
  if (!reps || reps.length !== 2) throw new Error(`NO_REPEATS ${path}`);
  for (let r = reps[0]!; r <= reps[1]!; r += 1) {
    if (E5_EARLIER_ROUND_REPEATS.includes(r)) throw new Error(`SEED_NOT_FRESH repeat ${r} in ${path}`);
    if (!E5_MEASUREMENT_REPEATS.includes(r)) throw new Error(`NOT_A_MEASUREMENT_REPEAT repeat ${r} in ${path}`);
  }
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.some((x) => x.includes("holdout"))) throw new Error("HOLDOUT_REFUSED: E5 research never reads the holdout");
  if (argv[0] === "report") {
    const a = JSON.parse(readFileSync(argv[1]!, "utf8"));
    console.log(reportE3(a, argv[2] ? argv[2].split(",") : Object.keys(a.arms)));
    console.log("\nVerdicts:", JSON.stringify(a.verdicts));
    return;
  }
  if (E5_CHOSEN_CANDIDATE === null) throw new Error("E5_CHOICE_NOT_COMMITTED: measure only after the choice is committed");
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), out = value("out"), current = value("current");
  if (argv[0] !== "analyse" || !train || !validation || !out || !current) throw new Error("usage: e5-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game label=f]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((x, i) => {
    if (x !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("=");
    const path = spec.slice(eq + 1);
    const file = load(path);
    assertMeasurementRepeats(file.repeats, path);
    games[spec.slice(0, eq)] = file;
  });
  const holdout = holdoutIdsFrom();
  const real = { train: load(train), validation: load(validation) };
  assertNoHoldout(real.train, "train", holdout);
  assertNoHoldout(real.validation, "validation", holdout);
  const analysed = analyseE3(real, games, 200);
  writeFileSync(out, JSON.stringify({
    version: "LC_E5_TEST_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    model: E5_CANDIDATE_MODEL_ID, chosenCandidate: E5_CHOSEN_CANDIDATE,
    captain: RESEARCH_CAPTAIN_V4, captainPoint: V4_CHOSEN_POINT, captainParams: V4_GRID[V4_CHOSEN_POINT!],
    seeds: { earlierRoundRepeats: E5_EARLIER_ROUND_REPEATS, fitRepeats: E5_FIT_REPEATS, measurementRepeats: E5_MEASUREMENT_REPEATS, smokeRepeat: E5_SMOKE_REPEAT },
    tolerance: "relative gap game / real - 1 within +/-5%",
    objectiveTerms: V3_OBJECTIVE_TERMS,
    headlineMetrics: HEADLINE_METRICS,
    currentCaptainArm: current,
    models: Object.fromEntries(Object.entries(games).map(([k, f]) => [k, f.model ?? null])),
    ...analysed,
    verdicts: verdicts(analysed.arms, current),
  }) + "\n");
}

if (process.argv[1] && /e5-analyse\.ts$/.test(process.argv[1])) main();
