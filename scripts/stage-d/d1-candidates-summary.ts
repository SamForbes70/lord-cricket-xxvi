/**
 * Stage D research slice D1: one summary of every fitted candidate (parameters, components SHA-256, fit and
 * validation J, and the objective's terms), for the D1 record. Research only and read-only.
 *
 *   node --import tsx scripts/stage-d/d1-candidates-summary.ts <real-train.json> <real-validation.json> <out.json> <pack.json>:<records.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import { computeMetrics, jsonMetrics, type OdiMatchRecord } from "./odi-metrics.js";
import { objective } from "./d1-fit.js";

const [train, validation, out, ...pairs] = process.argv.slice(2);
if (!train || !validation || !out || pairs.length === 0) throw new Error("usage: d1-candidates-summary.ts <train> <validation> <out> <pack:records>...");
const records = (f: string) => (JSON.parse(readFileSync(f, "utf8")) as { records: OdiMatchRecord[] }).records;
const realTrain = computeMetrics(records(train)), realValidation = computeMetrics(records(validation));
const candidates = pairs.map((pair) => {
  const [packPath, recordsPath] = pair.split(":");
  const pack = JSON.parse(readFileSync(packPath!, "utf8")) as { candidate: string; params: unknown; componentsSha256: string };
  const game = computeMetrics(records(recordsPath!));
  const fit = objective(realTrain, game), sel = objective(realValidation, game);
  return { candidate: pack.candidate, componentsSha256: pack.componentsSha256, params: pack.params, matches: records(recordsPath!).length,
    fitJ: fit.J, validationJ: sel.J, terms: Object.fromEntries(Object.entries(fit.terms).map(([k, v]) => [k, { real: v.real, game: v.game, fit: v.contribution, validationReal: sel.terms[k]!.real, validation: sel.terms[k]!.contribution }])),
    extra: jsonMetrics(Object.fromEntries(["inn1.allOut.rate", "inn2.allOut.rate", "chase.success", "all.dotPct", "all.boundaryPct"].map((k) => [k, game[k]!]))) };
});
writeFileSync(out, JSON.stringify({ version: "LC_D1_ODI_CANDIDATES_V1", seeds: "corpus repeats 20 to 23 (400 matches), captain LC_ODI_TACTICAL_CAPTAIN_V2 both sides",
  attribution: "Real targets contain information from Cricsheet (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).", candidates }, null, 1) + "\n");
