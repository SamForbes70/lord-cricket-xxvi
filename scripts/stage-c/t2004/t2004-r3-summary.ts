/**
 * Stage C research, candidate calibrated-t20-04, round 3: pair directive arms with their baseline
 * (scripts/tactical-directives/td-summary.ts `summariseArm`), apply round 3's pre-registered choice of the off-stump run
 * cost and the dominance acceptance tests A4 to A7 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND3.md sections 5
 * and 7). RESEARCH ONLY. Deterministic.
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-r3-summary.ts <raw-dir> <out.json>
 *
 * Reads, from <raw-dir>: step1-baseline.json (repeats 0 to 4), step1-death-yorkers-all.json and
 * step1-line-off-rc<r>.json for r in 1500, 3000, 4500 (step 1); cand-baseline.json (repeats 0 to 9),
 * cand-line-leg.json and cand-death-yorkers-none.json (step 2). A missing file is reported and skipped.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { summariseArm } from "../../tactical-directives/td-summary.js";
import type { ArmRecord } from "../../tactical-directives/td-measure.js";
import { dominanceTests } from "./t2004-r2-summary.js";

type ArmFile = { arm: string; area: string; description: string; model: string; matches: number; records: ArmRecord[]; candidate?: unknown; termSizesBp?: unknown };
type Summary = ReturnType<typeof summariseArm>;

/** Owner decisions 9 and 10 (3 December 2026): fixed, not selected. */
export const R3_K = 1400;
export const R3_S = 3000;
export const R3_B = 2000;
/** The off-stump run cost on a four: s/2, s and 3s/2 at s = 3,000 ("half the edge term or more"), all within 7,000 bp. */
export const R3_RUN_COST_GRID = [1500, 3000, 4500] as const;

function read(dir: string, name: string): ArmFile | null {
  const path = `${dir}/${name}.json`;
  if (!existsSync(path)) { console.error(`missing ${path}`); return null; }
  return JSON.parse(readFileSync(path, "utf8")) as ArmFile;
}
function pair(dir: string, arm: string, baseline: string): (Summary & { file: string; model: string; candidate: unknown }) | null {
  const a = read(dir, arm), b = read(dir, baseline);
  if (!a || !b) return null;
  return { ...summariseArm(a, b), file: `${arm}.json against ${baseline}.json`, model: a.model, candidate: a.candidate ?? null };
}
type Interval = { mean: number; ci95: readonly number[] };
type Changes = { matchPoints: Interval; wicketsTaken: Interval; runsAgainst: Interval };
const mp = (s: { pairedChange: Changes }) => s.pairedChange.matchPoints;

/**
 * Step 1: an off-stump run cost r is eligible when the 95% interval for match points contains 0 and the mean changes in
 * wickets taken and runs conceded are both above 0; the eligible r with the smallest absolute mean, ties to the smaller
 * r. With none eligible: among those whose interval contains 0, the same order; else among all; recorded as a failure.
 */
export function chooseRunCost(rows: { r: number; summary: { pairedChange: Changes } | null }[]): { r: number; rule: string } {
  type Row = { r: number; summary: { pairedChange: Changes } };
  const valid = rows.filter((x): x is Row => x.summary !== null);
  if (valid.length === 0) return { r: 0, rule: "NOT RUN: no line-off arm" };
  const contains = (x: Row) => mp(x.summary).ci95[0]! <= 0 && mp(x.summary).ci95[1]! >= 0;
  const eligible = valid.filter((x) => contains(x) && x.summary.pairedChange.wicketsTaken.mean > 0 && x.summary.pairedChange.runsAgainst.mean > 0);
  const best = (xs: Row[]) => [...xs].sort((x, y) => Math.abs(mp(x.summary).mean) - Math.abs(mp(y.summary).mean) || x.r - y.r)[0]!;
  if (eligible.length > 0) return { r: best(eligible).r, rule: "eligible: interval contains 0, wickets taken up, runs conceded up; smallest |match points|" };
  const containing = valid.filter(contains);
  if (containing.length > 0) return { r: best(containing).r, rule: "FAILED: none eligible; interval contains 0, smallest |match points|" };
  return { r: best(valid).r, rule: "FAILED: none eligible and no interval contains 0; smallest |match points|" };
}

const isMain = process.argv[1]?.endsWith("t2004-r3-summary.ts");
if (isMain) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error("usage: t2004-r3-summary.ts <raw-dir> <out.json>");
  const yorkersStep1 = pair(dir, "step1-death-yorkers-all", "step1-baseline");
  const step1 = R3_RUN_COST_GRID.map((r) => ({ r, summary: pair(dir, `step1-line-off-rc${r}`, "step1-baseline") }));
  const rc = chooseRunCost(step1);
  const finalArms = {
    "line-off": pair(dir, `step1-line-off-rc${rc.r}`, "cand-baseline"),
    "line-leg": pair(dir, "cand-line-leg", "cand-baseline"),
    "death-yorkers-all": pair(dir, "step1-death-yorkers-all", "cand-baseline"),
    "death-yorkers-none": pair(dir, "cand-death-yorkers-none", "cand-baseline"),
  };
  const acceptance = dominanceTests(finalArms);
  writeFileSync(out, JSON.stringify({
    version: "LC_STAGE_C_T20_04_R3_DOMINANCE_V1", researchOnly: true, captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    design: "corpus seeds x repeats 0 to 4; each directive arm plays every seed twice (directive on each side), paired with the baseline match of the same seed",
    step1: {
      rule: "round 3 section 5 step 1: off-stump run cost on a four at s = 3,000, b = 2,000, k = 1,400", chosen: rc, rows: step1,
      deathYorkersAllAgainstStep1Baseline: yorkersStep1,
    },
    final: {
      candidate: { field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: R3_K, offS: R3_S, offB: R3_B, offRunBp: rc.r, legTerms: true },
      arms: finalArms, acceptance,
    },
  }, null, 2) + "\n");
  if (yorkersStep1) console.log(`death-yorkers-all (step 1 baseline): points ${JSON.stringify(mp(yorkersStep1))}`);
  for (const r of step1) if (r.summary) console.log(`r=${r.r}: line-off points ${JSON.stringify(mp(r.summary))} wickets ${JSON.stringify(r.summary.pairedChange.wicketsTaken)} runs ${JSON.stringify(r.summary.pairedChange.runsAgainst)}`);
  console.log(`chosen ${JSON.stringify(rc)}`);
  for (const [name, x] of Object.entries(finalArms)) if (x) console.log(`${name}: ${x.directiveWinPercentOfDecided}% ${JSON.stringify(x.directiveWinPercent95)} points ${JSON.stringify(mp(x))}`);
  console.log(JSON.stringify(acceptance));
}
