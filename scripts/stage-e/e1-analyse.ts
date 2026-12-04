/**
 * Stage E research slice E1: Test metrics for the real train and validation splits and for game record files, the gap
 * of each game file against each real split, the +/-5% verdict per headline metric, and the rare events with Wilson 95%
 * intervals.
 *
 * RESEARCH ONLY and read-only. Inputs are the record files of e1-real-extract.py (kept outside the repository) and
 * e1-red-game.ts. The output holds derived aggregates only, with the Cricsheet ODC-By attribution.
 *
 * The holdout is refused (owner decisions of 1 December 2026, section 2): a real file whose split is not train or
 * validation, or any real record whose match id is listed in the holdout of docs/pavilion/stage-e/e1-splits.json,
 * stops the script (`assertNoHoldout`).
 *
 *   node --import tsx scripts/stage-e/e1-analyse.ts --real-train <real-train.json> --real-validation <real-validation.json> \
 *     [--game <label>=<records.json>]... [--bootstrap=200] --out <out.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  bootstrapMetrics, compareMetrics, computeMetrics, HEADLINE_METRICS, jsonMetrics, rareEvents, round, type Metrics, type RedMatchRecord,
} from "./red-ball-metrics.js";

const ATTRIBUTION = "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included; no raw Cricsheet file.";
export const SPLITS_FILE = "docs/pavilion/stage-e/e1-splits.json";

export type RecordFile = { version: string; records: RedMatchRecord[]; model?: string; driver?: string; matches?: number; archiveSha256?: string; split?: string; repeats?: [number, number] };
const load = (path: string) => JSON.parse(readFileSync(path, "utf8")) as RecordFile;

/** Throws HOLDOUT_REFUSED if a real file is the holdout or holds any holdout match. */
export function assertNoHoldout(file: RecordFile, expectedSplit: "train" | "validation", holdoutIds: ReadonlySet<string>): void {
  if (file.split !== expectedSplit) throw new Error(`HOLDOUT_REFUSED: expected a ${expectedSplit} file, got split ${String(file.split)}`);
  for (const r of file.records) if (holdoutIds.has(r.matchId)) throw new Error(`HOLDOUT_REFUSED: record ${r.matchId} is a holdout match`);
}
export function holdoutIdsFrom(path = SPLITS_FILE): Set<string> {
  const s = JSON.parse(readFileSync(path, "utf8")) as { splits: { holdout: { matchId: string }[] } };
  return new Set(s.splits.holdout.map((x) => x.matchId));
}

function interval(b: Record<string, [number, number, number, number]>) {
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.map((x) => (Number.isFinite(x) ? round(x, 4) : null))]));
}

export function analyse(real: { train: RecordFile; validation: RecordFile }, games: Record<string, RecordFile>, reps: number) {
  const realOut: Record<string, unknown> = {};
  const realMetrics: Record<string, Metrics> = {};
  for (const [split, file] of Object.entries(real)) {
    realMetrics[split] = computeMetrics(file.records);
    realOut[split] = {
      matches: file.records.length,
      metrics: jsonMetrics(realMetrics[split]!),
      rareEvents: rareEvents(file.records),
      bootstrap: reps > 0 ? { reps, percentiles: ["p2.5", "p10", "p90", "p97.5"], values: interval(bootstrapMetrics(file.records, reps, 20261204)) } : null,
    };
  }
  const gameOut: Record<string, unknown> = {};
  for (const [label, file] of Object.entries(games)) {
    const metrics = computeMetrics(file.records);
    const gaps = Object.fromEntries(Object.entries(realMetrics).map(([split, rm]) => {
      const rows = compareMetrics(rm, metrics, HEADLINE_METRICS);
      return [split, { within: rows.filter((r) => r.withinTolerance === true).length, of: rows.filter((r) => r.withinTolerance !== null).length, rows }];
    }));
    gameOut[label] = { model: file.model, driver: file.driver, matches: file.records.length, repeats: file.repeats, metrics: jsonMetrics(metrics), rareEvents: rareEvents(file.records), gaps };
  }
  return { real: realOut, games: gameOut };
}

function main() {
  const argv = process.argv.slice(2);
  const value = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
  const train = value("real-train"), validation = value("real-validation"), out = value("out");
  const reps = Number(argv.find((a) => a.startsWith("--bootstrap="))?.slice(12) ?? 200);
  if (argv.some((a) => a.includes("holdout"))) throw new Error("HOLDOUT_REFUSED: E1 research never reads the holdout");
  if (!train || !validation || !out) throw new Error("usage: e1-analyse.ts --real-train <f> --real-validation <f> [--game label=f]... --out <f>");
  const games: Record<string, RecordFile> = {};
  argv.forEach((a, i) => {
    if (a !== "--game") return;
    const spec = argv[i + 1]!, eq = spec.indexOf("=");
    games[spec.slice(0, eq)] = load(spec.slice(eq + 1));
  });
  const holdout = holdoutIdsFrom();
  const real = { train: load(train), validation: load(validation) };
  assertNoHoldout(real.train, "train", holdout);
  assertNoHoldout(real.validation, "validation", holdout);
  const result = analyse(real, games, reps);
  writeFileSync(out, JSON.stringify({
    version: "LC_E1_TEST_ANALYSIS_V1",
    attribution: ATTRIBUTION,
    archiveSha256: real.train.archiveSha256,
    tolerance: "relative gap game / real - 1 within +/-5%",
    headlineMetrics: HEADLINE_METRICS,
    ...result,
  }, null, 1) + "\n");
}

if (process.argv[1] && /e1-analyse\.ts$/.test(process.argv[1])) main();
