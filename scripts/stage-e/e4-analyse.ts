/**
 * Stage E research slice E4: the compact measurement summary (docs/pavilion/stage-e/e4-analysis.json) and its Markdown
 * tables for E4_RED_BALL_ROUND_4.md (Part A, A6 to A9). Run only after the V4 choice is committed.
 *
 * RESEARCH ONLY and read-only. The measures, intervals and readiness rows are E3's (`analyseE3`, unchanged); this adds
 * the E4 readiness verdict (`readinessVerdict`: 5 of 7, and a band floor of max(31, the current captain's count less 2)).
 * Inputs: the real train and validation record files (outside the repository; the holdout is refused) and game record
 * files. The output holds derived aggregates only, with the Cricsheet ODC-By attribution.
 *
 *   node --import tsx scripts/stage-e/e4-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game <label>=<records.json>[@<firstN>]]... --out <out.json>
 *   node --import tsx scripts/stage-e/e4-analyse.ts report <analysis.json> [labels]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { analyseE3, reportE3 } from "./e3-analyse.js";
import { V3_OBJECTIVE_TERMS } from "./e3-captain.js";
import { E4_MEASUREMENT_REPEATS, E4_TUNING_REPEATS, EARLIER_ROUND_REPEATS, readinessVerdict, RESEARCH_CAPTAIN_V4, V4_CHOSEN_POINT, V4_GRID } from "./e4-captain.js";
import { HEADLINE_METRICS } from "./red-ball-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile;

type ArmOut = { gaps: Record<string, { within: number }>; readiness: { inside: number } };

/** The E4 verdict for every arm, judged against the current captain's band count on the same seeds. */
export function verdicts(arms: Record<string, unknown>, current: string) {
  const cur = arms[current] as ArmOut | undefined;
  if (!cur) throw new Error(`UNKNOWN_CURRENT_ARM ${current}`);
  return Object.fromEntries(Object.entries(arms).map(([label, a]) => {
    const arm = a as ArmOut;
    return [label, { insideOf7: arm.readiness.inside, trainWithin: arm.gaps.train!.within, ...readinessVerdict(arm.readiness.inside, arm.gaps.train!.within, cur.gaps.train!.within) }];
  }));
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.some((x) => x.includes("holdout"))) throw new Error("HOLDOUT_REFUSED: E4 research never reads the holdout");
  if (argv[0] === "report") {
    const a = JSON.parse(readFileSync(argv[1]!, "utf8"));
    console.log(reportE3(a, argv[2] ? argv[2].split(",") : Object.keys(a.arms)));
    console.log("\nVerdicts:", JSON.stringify(a.verdicts));
    return;
  }
  if (V4_CHOSEN_POINT === null) throw new Error("V4_CHOICE_NOT_COMMITTED: measure only after the choice is committed");
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), out = value("out"), current = value("current");
  if (argv[0] !== "analyse" || !train || !validation || !out || !current) throw new Error("usage: e4-analyse.ts analyse --real-train <f> --real-validation <f> --current <label> [--game label=f[@n]]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((x, i) => {
    if (x !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("="), at = spec.lastIndexOf("@");
    const path = at > eq ? spec.slice(eq + 1, at) : spec.slice(eq + 1);
    const file = load(path);
    if (at > eq) {
      const n = Number(spec.slice(at + 1));
      file.records = file.records.slice(0, n);
      file.repeats = [file.repeats?.[0] ?? 0, (file.repeats?.[0] ?? 0) + n / 100 - 1];
    }
    const reps = file.repeats ?? [];
    for (let r = reps[0] ?? 0; r <= (reps[1] ?? -1); r += 1) if (EARLIER_ROUND_REPEATS.includes(r)) throw new Error(`SEED_NOT_FRESH repeat ${r} in ${path}`);
    games[spec.slice(0, eq)] = file;
  });
  const holdout = holdoutIdsFrom();
  const real = { train: load(train), validation: load(validation) };
  assertNoHoldout(real.train, "train", holdout);
  assertNoHoldout(real.validation, "validation", holdout);
  const analysed = analyseE3(real, games, 200);
  writeFileSync(out, JSON.stringify({
    version: "LC_E4_TEST_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    captain: RESEARCH_CAPTAIN_V4, chosenPoint: V4_CHOSEN_POINT, chosenParams: V4_GRID[V4_CHOSEN_POINT],
    seeds: { earlierRoundRepeats: EARLIER_ROUND_REPEATS, tuningRepeats: E4_TUNING_REPEATS, measurementRepeats: E4_MEASUREMENT_REPEATS },
    tolerance: "relative gap game / real - 1 within +/-5%",
    objectiveTerms: V3_OBJECTIVE_TERMS,
    headlineMetrics: HEADLINE_METRICS,
    currentCaptainArm: current,
    ...analysed,
    verdicts: verdicts(analysed.arms, current),
  }) + "\n");
}

if (process.argv[1] && /e4-analyse\.ts$/.test(process.argv[1])) main();
