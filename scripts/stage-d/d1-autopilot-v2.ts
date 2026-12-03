/**
 * Stage D research slice D1: the one-day fixture autopilot V2 family, its objective, the registered choice and the
 * wiring gates (docs/pavilion/stage-d/D1_ODI_AUTOPILOT_V2.md, Part A, committed before this file or any V2 run).
 *
 * RESEARCH ONLY. Reads real record files (train and validation splits) and game record files; writes choice and gate
 * files. Nothing here touches the game, and nothing reads the holdout.
 *
 *   node --import tsx scripts/stage-d/d1-autopilot-v2.ts choose <real-train.json> <real-validation.json> <out.json> <candidate>=<records.json>...
 *   node --import tsx scripts/stage-d/d1-autopilot-v2.ts gate <real-train.json> <out.json> <label>=<v2-records.json> <label>=<v1-records.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { OdiAutopilotV2Params } from "@lcxxvi/simulation";
import { compareMetrics, computeMetrics, HEADLINE_METRICS, round, type Metrics, type OdiMatchRecord } from "./odi-metrics.js";

/** Registration A4: the whole candidate family, in candidate order. */
export const AUTOPILOT_V2_CANDIDATES: Readonly<Record<string, OdiAutopilotV2Params>> = {
  "ap2-k1": { powerplayAggression: 2, middleAggression: 2, bowling: "V1" },
  "ap2-k2": { powerplayAggression: 1, middleAggression: 2, bowling: "V1" },
  "ap2-k3": { powerplayAggression: 2, middleAggression: 1, bowling: "V1" },
  "ap2-k4": { powerplayAggression: 1, middleAggression: 1, bowling: "V1" },
  "ap2-k5": { powerplayAggression: 2, middleAggression: 2, bowling: "BEST" },
  "ap2-k6": { powerplayAggression: 1, middleAggression: 2, bowling: "BEST" },
  "ap2-k7": { powerplayAggression: 2, middleAggression: 1, bowling: "BEST" },
  "ap2-k8": { powerplayAggression: 1, middleAggression: 1, bowling: "BEST" },
};

/** Registration A5: the 13 metrics of J_ap. */
export const J_AP_METRICS = [
  "inn1.runs.mean", "inn2.runs.mean",
  "inn1.overs1to10.runRate", "inn1.overs11to40.runRate", "inn1.overs41to50.runRate",
  "inn2.overs1to10.runRate", "inn2.overs11to40.runRate", "inn2.overs41to50.runRate",
  "inn1.wickets.mean", "inn2.wickets.mean", "inn1.allOut.rate", "inn2.allOut.rate", "chase.success",
] as const;

/** J_ap: the sum of (gap in % / 5)^2 over the 13 metrics, game against real. */
export function objectiveAp(real: Metrics, game: Metrics): number {
  const rows = compareMetrics(real, game, J_AP_METRICS);
  let j = 0;
  for (const r of rows) {
    if (r.gapPct === null) throw new Error(`J_AP_UNMEASURABLE ${r.id}`);
    j += (r.gapPct / 5) ** 2;
  }
  return round(j, 3);
}

/** Count of headline metrics within +/-5%. */
export function withinCount(real: Metrics, game: Metrics): number {
  return compareMetrics(real, game, HEADLINE_METRICS).filter((r) => r.withinTolerance === true).length;
}

export type Scored = { candidate: string; Jtrain: number; Jvalidation: number; withinTrain: number; withinValidation: number };

/** Registration A6: the smallest train J_ap; ties (0.001) to bowling V1, then the lower candidate number. */
export function chooseCandidate(rows: readonly Scored[]): Scored {
  const order = Object.keys(AUTOPILOT_V2_CANDIDATES);
  const sorted = [...rows].sort((a, b) => {
    if (Math.abs(a.Jtrain - b.Jtrain) > 0.001) return a.Jtrain - b.Jtrain;
    const ba = AUTOPILOT_V2_CANDIDATES[a.candidate]!.bowling === "V1" ? 0 : 1, bb = AUTOPILOT_V2_CANDIDATES[b.candidate]!.bowling === "V1" ? 0 : 1;
    return ba - bb || order.indexOf(a.candidate) - order.indexOf(b.candidate);
  });
  return sorted[0]!;
}

/** Registration A8: V2 passes a gate when its J_ap is smaller and it has at least as many metrics within +/-5%. */
export function gatePasses(v2: { J: number; within: number }, v1: { J: number; within: number }): boolean {
  return v2.J < v1.J && v2.within >= v1.within;
}

const loadRecords = (path: string) => (JSON.parse(readFileSync(path, "utf8")) as { records: OdiMatchRecord[] }).records;
const pairs = (args: string[]) => args.map((a) => { const eq = a.indexOf("="); return [a.slice(0, eq), a.slice(eq + 1)] as const; });

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "choose") {
    const [train, validation, out, ...specs] = rest;
    if (!train || !validation || !out || specs.length === 0) throw new Error("usage: choose <train> <validation> <out> <candidate>=<records>...");
    const realT = computeMetrics(loadRecords(train)), realV = computeMetrics(loadRecords(validation));
    const rows: Scored[] = pairs(specs).map(([candidate, path]) => {
      if (!AUTOPILOT_V2_CANDIDATES[candidate]) throw new Error(`UNKNOWN_CANDIDATE ${candidate}`);
      const m = computeMetrics(loadRecords(path));
      return { candidate, Jtrain: objectiveAp(realT, m), Jvalidation: objectiveAp(realV, m), withinTrain: withinCount(realT, m), withinValidation: withinCount(realV, m) };
    });
    if (rows.length !== Object.keys(AUTOPILOT_V2_CANDIDATES).length) throw new Error("EVERY_CANDIDATE_REQUIRED");
    const chosen = chooseCandidate(rows);
    writeFileSync(out, JSON.stringify({
      version: "LC_D1_AUTOPILOT_V2_CHOICE_V1",
      rule: "D1_ODI_AUTOPILOT_V2.md A6: smallest train J_ap on the fitting sample (repeats 20 to 23, 400 matches, s4b-3); ties to bowling V1, then the lower candidate",
      candidates: rows.map((r) => ({ ...r, params: AUTOPILOT_V2_CANDIDATES[r.candidate] })),
      chosen: chosen.candidate,
      params: AUTOPILOT_V2_CANDIDATES[chosen.candidate],
    }, null, 1) + "\n");
    console.log(JSON.stringify({ chosen: chosen.candidate, rows }, null, 1));
    return;
  }
  if (command === "gate") {
    const [train, out, ...specs] = rest;
    const p = pairs(specs);
    if (!train || !out || p.length !== 2) throw new Error("usage: gate <train> <out> <v2label>=<records> <v1label>=<records>");
    const realT = computeMetrics(loadRecords(train));
    const [v2, v1] = p.map(([label, path]) => { const m = computeMetrics(loadRecords(path)); return { label, J: objectiveAp(realT, m), within: withinCount(realT, m) }; });
    const result = { version: "LC_D1_AUTOPILOT_V2_GATE_V1", rule: "D1_ODI_AUTOPILOT_V2.md A8: V2 J_ap < V1 J_ap and V2 within >= V1 within (train)", v2, v1, passes: gatePasses(v2!, v1!) };
    writeFileSync(out, JSON.stringify(result, null, 1) + "\n");
    console.log(JSON.stringify(result));
    return;
  }
  throw new Error("usage: d1-autopilot-v2.ts choose|gate ...");
}

if (process.argv[1] && /d1-autopilot-v2\.ts$/.test(process.argv[1])) main();
