/**
 * Stage D research slice D1: one-day metrics for the real train and validation splits and for game record files, the
 * gap of each game file against each real split, and the +/-5% tolerance verdict per headline metric.
 *
 * RESEARCH ONLY and read-only. Inputs are the record files of d1-real-extract.py (kept outside the repository) and
 * d1-odi-game.ts. The output holds derived aggregates only, with the Cricsheet ODC-By attribution.
 *
 *   node --import tsx scripts/stage-d/d1-analyse.ts --real-train <real-train.json> --real-validation <real-validation.json> \
 *     [--real-holdout <real-holdout.json>] [--game <label>=<records.json>]... [--bootstrap=200] [--game-bootstrap=0] --out <out.json>
 *
 * `--real-holdout` (calibrated-odi-01 release, ADR 045) adds the holdout split as a third real split, read once at release
 * by d1-holdout-read.py. Without it the output is exactly as before.
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  bootstrapMetrics, compareMetrics, computeMetrics, HEADLINE_METRICS, jsonMetrics, round, type Metrics, type OdiMatchRecord,
} from "./odi-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";

type RecordFile = { version: string; records: OdiMatchRecord[]; model?: string; driver?: string; matches?: number; archiveSha256?: string; split?: string; repeats?: [number, number] };
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile;

function interval(b: Record<string, [number, number, number, number]>) {
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map((x) => (Number.isFinite(x) ? round(x, 4) : null))]));
}

export function analyse(real: { train: RecordFile; validation: RecordFile; holdout?: RecordFile }, games: Record<string, RecordFile>, reps: number, gameReps = 0) {
  const realOut: Record<string, unknown> = {};
  const realMetrics: Record<string, Metrics> = {};
  for (const [split, file] of Object.entries(real)) {
    realMetrics[split] = computeMetrics(file.records);
    realOut[split] = {
      matches: file.records.length,
      metrics: jsonMetrics(realMetrics[split]!),
      bootstrap: reps > 0 ? { reps, percentiles: ["p2.5", "p10", "p90", "p97.5"], values: interval(bootstrapMetrics(file.records, reps, 20261201)) } : null,
    };
  }
  const gameOut: Record<string, unknown> = {};
  for (const [label, file] of Object.entries(games)) {
    const metrics = computeMetrics(file.records);
    const gaps = Object.fromEntries(Object.entries(realMetrics).map(([split, rm]) => {
      const rows = compareMetrics(rm, metrics, HEADLINE_METRICS);
      return [split, { within: rows.filter((r) => r.withinTolerance === true).length, of: rows.filter((r) => r.withinTolerance !== null).length, rows }];
    }));
    gameOut[label] = {
      model: file.model, driver: file.driver, matches: file.records.length, repeats: file.repeats, metrics: jsonMetrics(metrics), gaps,
      // Optional (--game-bootstrap, D1_ODI_AUTOPILOT_V2.md A7): the game value's own match bootstrap; absent by default.
      ...(gameReps > 0 ? { bootstrap: { reps: gameReps, percentiles: ["p2.5", "p10", "p90", "p97.5"], values: interval(bootstrapMetrics(file.records, gameReps, 20261203)) } } : {}),
    };
  }
  return { real: realOut, games: gameOut };
}

function main() {
  const argv = process.argv.slice(2);
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), holdout = value("real-holdout"), out = value("out");
  const reps = Number(argv.find((a) => a.startsWith("--bootstrap="))?.slice(12) ?? 200);
  const gameReps = Number(argv.find((a) => a.startsWith("--game-bootstrap="))?.slice(17) ?? 0);
  if (!train || !validation || !out) throw new Error("usage: d1-analyse.ts --real-train <f> --real-validation <f> [--game label=f]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((a, i) => {
    if (a !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("=");
    games[spec.slice(0, eq)] = load(spec.slice(eq + 1));
  });
  const real = { train: load(train), validation: load(validation), ...(holdout ? { holdout: load(holdout) } : {}) };
  const result = analyse(real, games, reps, gameReps);
  writeFileSync(out, JSON.stringify({
    version: "LC_D1_ODI_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    tolerance: "relative gap game / real - 1 within +/-5%",
    headlineMetrics: HEADLINE_METRICS,
    ...result,
  }, null, 1) + "\n");
}

if (process.argv[1] && /d1-analyse\.ts$/.test(process.argv[1])) main();
