/**
 * Stage C research, candidate calibrated-t20-04, round 4 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md): pair
 * directive arms with their baseline (scripts/tactical-directives/td-summary.ts `summariseArm`), report the single
 * off-stump cell (owner decision 12: run cost 1,500 fixed, no grid) and the dominance acceptance tests A4 to A7 (sections
 * 5 and 7). Also holds `rotationNext`, the TypeScript mirror of the ROT step in t2004-r4-fit.py (C6's rotation rule),
 * which the unit test checks on the same fixed cases as the Python self-test. RESEARCH ONLY. Deterministic.
 *
 *   node --import tsx scripts/stage-c/t2004/t2004-r4-summary.ts <raw-dir> <out.json>
 *
 * Reads, from <raw-dir>: step1-baseline.json (repeats 0 to 4), step1-death-yorkers-all.json, step1-line-off-rc1500.json
 * (step 1); cand-baseline.json (repeats 0 to 9), cand-line-leg.json and cand-death-yorkers-none.json (step 2). A missing
 * file is reported and skipped.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { summariseArm } from "../../tactical-directives/td-summary.js";
import type { ArmRecord } from "../../tactical-directives/td-measure.js";
import { dominanceTests } from "./t2004-r2-summary.js";
import { chooseRunCost } from "./t2004-r3-summary.js";

type ArmFile = { arm: string; area: string; description: string; model: string; matches: number; records: ArmRecord[]; candidate?: unknown; termSizesBp?: unknown };
type Summary = ReturnType<typeof summariseArm>;

/** Owner decisions 10 and 12 (3 December 2026): fixed, not selected. */
export const R4_K = 1400;
export const R4_S = 3000;
export const R4_B = 2000;
export const R4_RUN_COST = 1500;

/** C6's rotation rule (C6_REFIT.md section 1e), as round 4 section 3d states it. */
export const ROT_START = -13000;
export const NONDOT_MID = 1.2345;
export const NONDOT_RANGE = [1.212, 1.257] as const;
export const ROT_DEFAULT_SLOPE = -0.00001;
export const ROT_CAP = 3000;
export const R4_MAX_CANDIDATE = 10;

/** Rounded to the nearest 100, halves away from zero (rounds 2 and 3's `round_to`). */
export function roundTo100(x: number): number {
  return Math.sign(x) * Math.floor(Math.abs(x) / 100 + 0.5) * 100 || 0;
}

/**
 * The next ROT value from c0..ci, each [ROT value, batter non-dot ratio]. Unchanged while the ratio is inside 1.212 to
 * 1.257 and ROT has never moved; otherwise error e = ln(ratio / 1.2345), slope the secant between the last candidate and
 * the most recent earlier one with a different ROT when below 0 (else -0.00001 a bp), step -e / slope within 3,000 either
 * way, rounded to 100. Mirrors `rot_next` in t2004-r4-fit.py.
 */
export function rotationNext(points: readonly (readonly [number, number])[]): number {
  const [v, nd] = points[points.length - 1]!;
  const moved = new Set(points.map(([p]) => p)).size > 1;
  if (!moved && nd >= NONDOT_RANGE[0] && nd <= NONDOT_RANGE[1]) return v;
  const err = (x: number) => Math.log(x / NONDOT_MID);
  let slope = ROT_DEFAULT_SLOPE;
  for (let i = points.length - 2; i >= 0; i -= 1) {
    const [pv, pnd] = points[i]!;
    if (pv !== v) {
      const s = (err(nd) - err(pnd)) / (v - pv);
      if (s < 0) slope = s;
      break;
    }
  }
  const step = Math.max(-ROT_CAP, Math.min(ROT_CAP, -err(nd) / slope));
  return v + roundTo100(step);
}

/** The fixed cases shared with `t2004-r4-fit.py selftest`. */
export const ROT_CASES: readonly [readonly (readonly [number, number])[], number][] = [
  [[[-13000, 1.248]], -13000],
  [[[-13000, 1.248], [-13000, 1.232]], -13000],
  [[[-13000, 1.23]], -13000],
  [[[-13000, 1.191]], -16000],
  [[[-13000, 1.26]], -11000],
  [[[-13000, 1.191], [-16000, 1.221]], -17300],
  [[[-13000, 1.191], [-16000, 1.24]], -15700],
  [[[-13000, 1.191], [-16000, 1.18]], -19000],
  [[[-13000, 1.2345], [-13000, 1.2345]], -13000],
];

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
const mp = (s: { pairedChange: { matchPoints: Interval } }) => s.pairedChange.matchPoints;

const isMain = process.argv[1]?.endsWith("t2004-r4-summary.ts");
if (isMain) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error("usage: t2004-r4-summary.ts <raw-dir> <out.json>");
  const yorkersStep1 = pair(dir, "step1-death-yorkers-all", "step1-baseline");
  const step1 = [{ r: R4_RUN_COST, summary: pair(dir, `step1-line-off-rc${R4_RUN_COST}`, "step1-baseline") }];
  const cell = chooseRunCost(step1);
  const finalArms = {
    "line-off": pair(dir, `step1-line-off-rc${R4_RUN_COST}`, "cand-baseline"),
    "line-leg": pair(dir, "cand-line-leg", "cand-baseline"),
    "death-yorkers-all": pair(dir, "step1-death-yorkers-all", "cand-baseline"),
    "death-yorkers-none": pair(dir, "cand-death-yorkers-none", "cand-baseline"),
  };
  const acceptance = dominanceTests(finalArms);
  writeFileSync(out, JSON.stringify({
    version: "LC_STAGE_C_T20_04_R4_DOMINANCE_V1", researchOnly: true, captain: "LC_T20_TACTICAL_CAPTAIN_V6",
    design: "corpus seeds x repeats 0 to 4; each directive arm plays every seed twice (directive on each side), paired with the baseline match of the same seed",
    step1: {
      rule: "round 4 section 5 step 1: the single off-stump cell at s = 3,000, b = 2,000, run cost 1,500, k = 1,400 (no grid; A6's test applied and reported)",
      cell, rows: step1, deathYorkersAllAgainstStep1Baseline: yorkersStep1,
    },
    final: {
      candidate: { field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: R4_K, offS: R4_S, offB: R4_B, offRunBp: R4_RUN_COST, legTerms: true },
      arms: finalArms, acceptance,
    },
  }, null, 2) + "\n");
  if (yorkersStep1) console.log(`death-yorkers-all (step 1 baseline): points ${JSON.stringify(mp(yorkersStep1))}`);
  for (const r of step1) if (r.summary) console.log(`r=${r.r}: line-off points ${JSON.stringify(mp(r.summary))} wickets ${JSON.stringify(r.summary.pairedChange.wicketsTaken)} runs ${JSON.stringify(r.summary.pairedChange.runsAgainst)}`);
  console.log(`cell ${JSON.stringify(cell)}`);
  for (const [name, x] of Object.entries(finalArms)) if (x) console.log(`${name}: ${x.directiveWinPercentOfDecided}% ${JSON.stringify(x.directiveWinPercent95)} points ${JSON.stringify(mp(x))}`);
  console.log(JSON.stringify(acceptance));
}
