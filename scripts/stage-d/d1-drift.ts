/**
 * Stage D research slice D1, stage 4 (A8): the real first-innings figures by calendar year, 2015 to 2024, from the
 * train and validation record files only. Reported as a known validation drift; it feeds no fitting step or choice.
 *
 * RESEARCH ONLY and read-only. Never pass the holdout: the command refuses any record dated 2025 or later.
 *
 *   node --import tsx scripts/stage-d/d1-drift.ts <real-train.json> <real-validation.json> <out.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { computeMetrics, round, type OdiMatchRecord } from "./odi-metrics.js";

export const DRIFT_METRICS = [
  "inn1.runs.mean", "inn1.overs1to10.runRate", "inn1.overs11to40.runRate", "inn1.overs41to50.runRate",
  "inn1.overs1to10.wicketsPer10Overs", "all.fourPct", "all.sixPct", "inn1.overs1to10.fourPct", "inn1.overs11to40.sixPct", "inn1.overs41to50.sixPct",
] as const;

/** Metrics per calendar year of the match date; throws on a record dated 2025 or later (the holdout period). */
export function byYear(records: readonly OdiMatchRecord[]): Record<string, { matches: number; metrics: Record<string, number> }> {
  const groups = new Map<string, OdiMatchRecord[]>();
  for (const r of records) {
    const year = (r.date ?? "").slice(0, 4);
    if (!/^\d{4}$/.test(year)) throw new Error(`NO_DATE ${r.matchId}`);
    if (Number(year) >= 2025) throw new Error(`HOLDOUT_PERIOD_RECORD ${r.matchId}`);
    groups.set(year, [...(groups.get(year) ?? []), r]);
  }
  return Object.fromEntries([...groups.keys()].sort().map((y) => {
    const m = computeMetrics(groups.get(y)!);
    return [y, { matches: groups.get(y)!.length, metrics: Object.fromEntries(DRIFT_METRICS.map((k) => [k, round(m[k]!, 4)])) }];
  }));
}

function main() {
  const [train, validation, out] = process.argv.slice(2);
  if (!train || !validation || !out) throw new Error("usage: d1-drift.ts <real-train.json> <real-validation.json> <out.json>");
  const load = (f: string) => (JSON.parse(readFileSync(f, "utf8")) as { records: OdiMatchRecord[] }).records;
  writeFileSync(out, JSON.stringify({
    version: "LC_D1_ODI_DRIFT_V1",
    attribution: "Contains information from Cricsheet (https://cricsheet.org/), made available under the Open Data Commons Attribution License (ODC-By) 1.0, https://cricsheet.org/licensing/. Only derived aggregates are included.",
    note: "Train and validation splits only; report only, feeds no fit or choice (D1_STAGE4_ODI_CALIBRATION.md A8).",
    years: byYear([...load(train), ...load(validation)]),
  }, null, 1) + "\n");
}

if (process.argv[1] && /d1-drift\.ts$/.test(process.argv[1])) main();
