/**
 * P1 item 3, stage 1 measurement: pair each arm with its baseline and summarise (td-summary.ts statistics).
 *
 *   node --import tsx scripts/tactical-directives/td7-summary.ts <raw-dir> <model> <out.json>
 *
 * v7-vs-v6 is paired with baseline-v6 (V6 on both sides): the "directive side" is the V7 side. Every directive arm is
 * paired with baseline-v7 (V7 on both sides): the directive side is V7 with the arm's orders in place of its own.
 * Deterministic. MEASUREMENT ONLY.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { summariseArm } from "./td-summary.js";
import { ARMS7 } from "./td7-measure.js";

type ArmFile = Parameters<typeof summariseArm>[0];
const [dir, model, out] = process.argv.slice(2);
if (!dir || !model || !out) throw new Error("usage: td7-summary.ts <raw-dir> <model> <out.json>");
const path = (arm: string) => `${dir}/${model}-${arm}.json`;
const read = (arm: string) => JSON.parse(readFileSync(path(arm), "utf8")) as ArmFile;
const baseV6 = read("baseline-v6"), baseV7 = read("baseline-v7");
const arms = Object.entries(ARMS7).filter(([, a]) => a.kind !== "baseline").map(([name]) => name);
const missing = arms.filter((a) => !existsSync(path(a)));
const results = arms.filter((a) => existsSync(path(a))).map((a) => ({
  ...summariseArm(read(a), a === "v7-vs-v6" ? baseV6 : baseV7),
  pairedWith: a === "v7-vs-v6" ? "baseline-v6" : "baseline-v7",
}));
// Whole-match baselines: share of matches won by the side batting first, mean first-innings total (sanity only).
writeFileSync(out, JSON.stringify({
  version: "LC_TACTICAL_DIRECTIVES_STAGE1_SUMMARY_V1", model,
  design: "100 frozen corpus seeds x 5 repeats (-c1r<r>), suggested elevens, captains asked before every ball through the live opponent's proposal path; each non-baseline arm plays every seed twice (the arm's side on each team), 1,000 matches, paired with the same seed's baseline match (500 matches, V6 or V7 on both sides)",
  baselineMatches: { v6: baseV6.records.length, v7: baseV7.records.length },
  notRun: missing,
  results,
}, null, 2) + "\n");
for (const r of results) console.log(`${r.arm}: ${r.directiveWinPercentOfDecided}% ${JSON.stringify(r.directiveWinPercent95)} points ${JSON.stringify(r.pairedChange.matchPoints)} runsFor ${JSON.stringify(r.pairedChange.runsFor)} runsAgainst ${JSON.stringify(r.pairedChange.runsAgainst)} wktsLost ${JSON.stringify(r.pairedChange.wicketsLost)} wktsTaken ${JSON.stringify(r.pairedChange.wicketsTaken)}`);
if (missing.length) console.log(`not yet run: ${missing.join(" ")}`);
