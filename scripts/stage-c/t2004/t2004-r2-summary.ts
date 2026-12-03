/**
 * Stage C research, candidate calibrated-t20-04, round 2: pair directive arms with their baseline
 * (scripts/tactical-directives/td-summary.ts `summariseArm`) and apply round 2's pre-registered selection rule and the
 * dominance acceptance tests A4 to A7 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND2.md sections 5 and 7).
 * RESEARCH ONLY. Deterministic.
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-r2-summary.ts <raw-dir> <out.json>
 *
 * Reads, from <raw-dir>: k<k>-baseline.json and k<k>-death-yorkers-all.json for k in 1000, 1200, 1400 (step 1);
 * k<k>-line-off-s<s>-b<b>.json for s in 3000, 5000, 7000 and b in 1000, 2000, 3000 at the chosen k (step 2);
 * cand-baseline.json (repeats 0 to 9), cand-line-leg.json and cand-death-yorkers-none.json (step 3). A missing file is
 * reported and skipped.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { summariseArm } from "../../tactical-directives/td-summary.js";
import type { ArmRecord } from "../../tactical-directives/td-measure.js";

type ArmFile = { arm: string; area: string; description: string; model: string; matches: number; records: ArmRecord[]; candidate?: unknown; termSizesBp?: unknown };
type Summary = ReturnType<typeof summariseArm>;

export const R2_K_GRID = [1000, 1200, 1400] as const;
export const R2_S_GRID = [3000, 5000, 7000] as const;
export const R2_B_GRID = [1000, 2000, 3000] as const;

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

/** Step 1: the smallest k whose death-yorkers-all mean paired change in match points is at or below 0; else 1,400 (a failure). */
export function chooseK(rows: { k: number; summary: { pairedChange: Changes } | null }[]): { k: number; met: boolean } {
  for (const r of rows) if (r.summary && mp(r.summary).mean <= 0) return { k: r.k, met: true };
  return { k: 1400, met: false };
}

/**
 * Step 2: eligible when the 95% interval for match points contains 0 and the mean changes in wickets taken and runs
 * conceded are both above 0; the eligible (s, b) with the smallest absolute mean, ties to the smaller s + b, then the
 * smaller s. With none eligible: among those whose interval contains 0, the same order; else among all; recorded as a failure.
 */
export function chooseSB(rows: { s: number; b: number; summary: { pairedChange: Changes } | null }[]): { s: number; b: number; rule: string } {
  type Row = { s: number; b: number; summary: { pairedChange: Changes } };
  const valid = rows.filter((r): r is Row => r.summary !== null);
  if (valid.length === 0) return { s: 0, b: 0, rule: "NOT RUN: no line-off arm" };
  const contains = (r: Row) => mp(r.summary).ci95[0]! <= 0 && mp(r.summary).ci95[1]! >= 0;
  const eligible = valid.filter((r) => contains(r) && r.summary.pairedChange.wicketsTaken.mean > 0 && r.summary.pairedChange.runsAgainst.mean > 0);
  const best = (xs: Row[]) => [...xs].sort((x, y) => Math.abs(mp(x.summary).mean) - Math.abs(mp(y.summary).mean) || x.s + x.b - (y.s + y.b) || x.s - y.s)[0]!;
  if (eligible.length > 0) { const r = best(eligible); return { s: r.s, b: r.b, rule: "eligible: interval contains 0, wickets taken up, runs conceded up; smallest |match points|" }; }
  const containing = valid.filter(contains);
  if (containing.length > 0) { const r = best(containing); return { s: r.s, b: r.b, rule: "FAILED: none eligible; interval contains 0, smallest |match points|" }; }
  const r = best(valid);
  return { s: r.s, b: r.b, rule: "FAILED: none eligible and no interval contains 0; smallest |match points|" };
}

/** A4 to A7 as pre-registered in round 1 (C6_CALIBRATED_T20_04.md section 6), unchanged. */
export function dominanceTests(f: Record<"line-off" | "line-leg" | "death-yorkers-all" | "death-yorkers-none", { pairedChange: Changes } | null>) {
  const above = (x: { pairedChange: Changes } | null) => x !== null && mp(x).ci95[0]! > 0;
  const off = f["line-off"];
  return {
    A4: f["death-yorkers-all"] ? (mp(f["death-yorkers-all"]).mean <= 0 ? "PASS" : "FAIL") : "NOT RUN",
    A5: f["death-yorkers-none"] ? (above(f["death-yorkers-none"]) ? "FAIL" : "PASS") : "NOT RUN",
    A6: off ? (mp(off).ci95[0]! <= 0 && mp(off).ci95[1]! >= 0 && off.pairedChange.wicketsTaken.mean > 0 && off.pairedChange.runsAgainst.mean > 0 ? "PASS" : "FAIL") : "NOT RUN",
    A7: f["line-leg"] ? (above(f["line-leg"]) ? "FAIL" : "PASS") : "NOT RUN",
  };
}

const isMain = process.argv[1]?.endsWith("t2004-r2-summary.ts");
if (isMain) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error("usage: t2004-r2-summary.ts <raw-dir> <out.json>");
  const step1 = R2_K_GRID.map((k) => ({ k, summary: pair(dir, `k${k}-death-yorkers-all`, `k${k}-baseline`) }));
  const k = chooseK(step1);
  const step2 = R2_S_GRID.flatMap((s) => R2_B_GRID.map((b) => ({ s, b, summary: pair(dir, `k${k.k}-line-off-s${s}-b${b}`, `k${k.k}-baseline`) })));
  const sb = chooseSB(step2);
  const finalArms = {
    "line-off": pair(dir, `k${k.k}-line-off-s${sb.s}-b${sb.b}`, "cand-baseline"),
    "line-leg": pair(dir, "cand-line-leg", "cand-baseline"),
    "death-yorkers-all": pair(dir, `k${k.k}-death-yorkers-all`, "cand-baseline"),
    "death-yorkers-none": pair(dir, "cand-death-yorkers-none", "cand-baseline"),
  };
  const acceptance = dominanceTests(finalArms);
  writeFileSync(out, JSON.stringify({
    version: "LC_STAGE_C_T20_04_R2_DOMINANCE_V1", researchOnly: true, captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    design: "corpus seeds x repeats 0 to 4; each directive arm plays every seed twice (directive on each side), paired with the baseline match of the same seed",
    step1: { rule: "smallest k whose death-yorkers-all mean paired change in match points is at or below 0 (else 1,400, a failure)", chosen: k, rows: step1 },
    step2: { rule: "round 2 section 5 step 2", chosen: sb, rows: step2 },
    final: { candidate: { field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: k.k, offS: sb.s, offB: sb.b, offRunDivisor: 4, legTerms: true }, arms: finalArms, acceptance },
  }, null, 2) + "\n");
  for (const r of step1) if (r.summary) console.log(`k=${r.k}: yorkers-all points ${JSON.stringify(mp(r.summary))} runs ${r.summary.pairedChange.runsAgainst.mean} wickets ${r.summary.pairedChange.wicketsTaken.mean}`);
  console.log(`chosen k ${JSON.stringify(k)}`);
  for (const r of step2) if (r.summary) console.log(`s=${r.s} b=${r.b}: line-off points ${JSON.stringify(mp(r.summary))} wickets ${r.summary.pairedChange.wicketsTaken.mean} runs ${r.summary.pairedChange.runsAgainst.mean}`);
  console.log(`chosen ${JSON.stringify(sb)}`);
  for (const [name, x] of Object.entries(finalArms)) if (x) console.log(`${name}: ${x.directiveWinPercentOfDecided}% ${JSON.stringify(x.directiveWinPercent95)} points ${JSON.stringify(mp(x))}`);
  console.log(JSON.stringify(acceptance));
}
