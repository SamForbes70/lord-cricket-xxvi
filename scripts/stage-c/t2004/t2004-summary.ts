/**
 * Stage C research, candidate calibrated-t20-04: pair directive arms with their baseline
 * (scripts/tactical-directives/td-summary.ts `summariseArm`) and apply the pre-registered selection rule and
 * acceptance tests A4 to A7 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md sections 4 and 6). RESEARCH ONLY.
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-summary.ts <raw-dir> <out.json>
 *
 * Reads, from <raw-dir>: k<k>-baseline.json and k<k>-death-yorkers-all.json for k in 600, 1000, 1400 (step 1);
 * k<k>-line-off-s<s>.json for s in 0, 1000, 2000, 3000 at the chosen k (step 2); cand-baseline.json (repeats 0 to 9),
 * cand-line-leg.json and cand-death-yorkers-none.json (step 3). A missing file is reported and skipped.
 * Deterministic.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { summariseArm } from "../../tactical-directives/td-summary.js";
import type { ArmRecord } from "../../tactical-directives/td-measure.js";

type ArmFile = { arm: string; area: string; description: string; model: string; matches: number; records: ArmRecord[]; candidate?: unknown; termSizesBp?: unknown };
type Summary = ReturnType<typeof summariseArm>;

const K_GRID = [600, 1000, 1400] as const;
const S_GRID = [1000, 2000, 3000] as const;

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
const mp = (s: Summary) => s.pairedChange.matchPoints;

export function chooseK(rows: { k: number; summary: Summary | null }[]): { k: number; met: boolean } {
  for (const r of rows) if (r.summary && mp(r.summary).mean <= 0) return { k: r.k, met: true };
  return { k: 1400, met: false };
}

export function chooseS(rows: { s: number; summary: Summary | null }[]): { s: number; rule: string } {
  const valid = rows.filter((r): r is { s: number; summary: Summary } => r.summary !== null);
  if (valid.length === 0) return { s: 2000, rule: "NOT RUN: no line-off arm yet (2,000 shown as a placeholder)" };
  const contains = (r: { summary: Summary }) => mp(r.summary).ci95[0] <= 0 && mp(r.summary).ci95[1] >= 0;
  const eligible = valid.filter((r) => contains(r) && r.summary.pairedChange.wicketsTaken.mean > 0 && r.summary.pairedChange.runsAgainst.mean > 0);
  const best = (xs: typeof valid) => [...xs].sort((a, b) => Math.abs(mp(a.summary).mean) - Math.abs(mp(b.summary).mean) || a.s - b.s)[0]!;
  if (eligible.length > 0) return { s: best(eligible).s, rule: "eligible: interval contains 0, wickets taken up, runs conceded up; smallest |match points|" };
  const containing = valid.filter(contains);
  if (containing.length > 0) return { s: best(containing).s, rule: "FAILED: none eligible; interval contains 0, smallest |match points|" };
  return { s: best(valid).s, rule: "FAILED: none eligible and no interval contains 0; smallest |match points|" };
}

const isMain = process.argv[1]?.endsWith("t2004-summary.ts");
if (isMain) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error("usage: t2004-summary.ts <raw-dir> <out.json>");
  const step1 = K_GRID.map((k) => ({ k, summary: pair(dir, `k${k}-death-yorkers-all`, `k${k}-baseline`) }));
  const k = chooseK(step1);
  const step2 = [0, ...S_GRID].map((s) => ({ s, summary: pair(dir, `k${k.k}-line-off-s${s}`, `k${k.k}-baseline`) }));
  const s = chooseS(step2.filter((r) => r.s !== 0));
  const finalArms = {
    "line-off": pair(dir, `k${k.k}-line-off-s${s.s}`, "cand-baseline"),
    "line-leg": pair(dir, "cand-line-leg", "cand-baseline"),
    "death-yorkers-all": pair(dir, `k${k.k}-death-yorkers-all`, "cand-baseline"),
    "death-yorkers-none": pair(dir, "cand-death-yorkers-none", "cand-baseline"),
  };
  const f = finalArms;
  const above = (x: Summary | null) => x !== null && mp(x).ci95[0] > 0;
  const acceptance = {
    A4: f["death-yorkers-all"] ? (mp(f["death-yorkers-all"]).mean <= 0 ? "PASS" : "FAIL") : "NOT RUN",
    A5: f["death-yorkers-none"] ? (above(f["death-yorkers-none"]) ? "FAIL" : "PASS") : "NOT RUN",
    A6: f["line-off"] ? (mp(f["line-off"]).ci95[0] <= 0 && mp(f["line-off"]).ci95[1] >= 0 && f["line-off"].pairedChange.wicketsTaken.mean > 0
      && f["line-off"].pairedChange.runsAgainst.mean > 0 ? "PASS" : "FAIL") : "NOT RUN",
    A7: f["line-leg"] ? (above(f["line-leg"]) ? "FAIL" : "PASS") : "NOT RUN",
  };
  writeFileSync(out, JSON.stringify({
    version: "LC_STAGE_C_T20_04_DOMINANCE_V1", researchOnly: true, captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    design: "corpus seeds x repeats 0 to 4; each directive arm plays every seed twice (directive on each side), paired with the baseline match of the same seed",
    step1: { rule: "smallest k whose death-yorkers-all mean paired change in match points is at or below 0", chosen: k, rows: step1 },
    step2: { rule: "section 4 step 2", chosen: s, rows: step2 },
    final: { candidate: { field: "02", predictabilityK: k.k, offS: s.s, legTerms: true }, arms: finalArms, acceptance },
  }, null, 2) + "\n");
  for (const r of step1) if (r.summary) console.log(`k=${r.k}: yorkers-all points ${JSON.stringify(mp(r.summary))}`);
  console.log(`chosen k ${JSON.stringify(k)}`);
  for (const r of step2) if (r.summary) console.log(`s=${r.s}: line-off points ${JSON.stringify(mp(r.summary))} wickets ${r.summary.pairedChange.wicketsTaken.mean} runs ${r.summary.pairedChange.runsAgainst.mean}`);
  console.log(`chosen s ${JSON.stringify(s)}`);
  for (const [name, x] of Object.entries(finalArms)) if (x) console.log(`${name}: ${x.directiveWinPercentOfDecided}% ${JSON.stringify(x.directiveWinPercent95)} points ${JSON.stringify(mp(x))}`);
  console.log(JSON.stringify(acceptance));
}
