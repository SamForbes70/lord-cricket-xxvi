/**
 * Stage E research slice E1: the fitting objective, the mechanical fitting step and the choice rule for the candidate
 * `calibrated-red-ball-01` (docs/pavilion/stage-e/E1_RED_BALL_CALIBRATION.md, Part A, registered before any candidate
 * was run).
 *
 * RESEARCH ONLY. Reads the real train and validation record files and game record files; writes candidate parameter
 * files. Never reads the holdout (e1-analyse.ts `assertNoHoldout` runs on every real file). Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-e/e1-fit.ts objective <real-train.json> <real-validation.json> <game-records.json>
 *   node --import tsx scripts/stage-e/e1-fit.ts step <real-train.json> <out-params.json> <name> <params.json>:<game-records.json>...
 *   node --import tsx scripts/stage-e/e1-fit.ts choose <real-train.json> <real-validation.json> <params.json>:<game-records.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { computeMetrics, PHASES, round, type Metrics } from "./red-ball-metrics.js";
import type { PhaseValues, RedCandidateParams } from "./e1-candidate.js";

/** Objective terms (Part A, A4): metric id and scale. J = sum of ((game - real) / scale)^2. */
export const OBJECTIVE_TERMS: readonly (readonly [string, number])[] = [
  ...PHASES.flatMap((p) => [
    [`${p}.runRate`, 0.05], [`${p}.wicketsPer10Overs`, 0.04], [`${p}.dotPct`, 1.0], [`${p}.fourPct`, 0.3],
  ] as const),
  ["all.sixPct", 0.05], ["dismissal.caught.share", 0.02], ["all.runsPerWicket", 1.0],
  ["inn1.runs.mean", 10], ["inn2.runs.mean", 10],
  ["all.wides.per100Overs", 0.3], ["all.noBalls.per100Overs", 0.4], ["all.byes.per100Overs", 0.5], ["all.legByes.per100Overs", 0.6],
];

export function objective(real: Metrics, game: Metrics): { J: number; terms: Record<string, { real: number; game: number; contribution: number }> } {
  let J = 0;
  const terms: Record<string, { real: number; game: number; contribution: number }> = {};
  for (const [id, scale] of OBJECTIVE_TERMS) {
    const r = real[id]!, g = game[id]!;
    const c = Number.isFinite(g) ? ((g - r) / scale) ** 2 : 1e6;
    J += c;
    terms[id] = { real: round(r, 4), game: round(g, 4), contribution: round(c, 3) };
  }
  return { J: round(J, 3), terms };
}

const logit = (p: number) => Math.log(p / (1 - p));
const KEYS = ["EARLY", "MIDDLE", "LATE"] as const;
type Key = (typeof KEYS)[number];
/** Default slopes (A6): D1's for the miss and pad, aerial and ground run terms; 1 for rare categories (log step). */
export const DEFAULT_SLOPE = { missPad: 0.37, aerial: 0.8, runsGround4: 0.8, runsGround1: 0.5, dismissalPhase: 1.0, legality: 1.0, missRuns: 1.0 } as const;
/** The aerial and edge catch-chance base opportunity in bp (as D1). */
const BASE_OPPORTUNITY_BP = 2400;

export type Fitted = { params: RedCandidateParams; metrics: Metrics; fitJ: number };

/** Which candidate the next step starts from, and the step factor (A6: best fit J so far; halve after a failed step). */
export function stepBase(history: readonly Fitted[]): { base: Fitted; factor: number } {
  let best = history[0]!, factor = 1;
  for (let i = 1; i < history.length; i += 1) {
    const h = history[i]!;
    if (h.fitJ <= best.fitJ) { best = h; factor = 1; } else factor /= 2;
  }
  return { base: best, factor };
}

type ScalarParam = "missPad" | "aerial" | "runsGround4" | "runsGround1" | "dismissalPhase";
function value(params: RedCandidateParams, param: string, k: string): number {
  const v = (params as unknown as Record<string, Record<string, number>>)[param]!;
  return v[k]!;
}

/**
 * The next candidate (A6). From the base candidate, each value moves its own target by a secant step; `factor`
 * scales every step (1, then halved after each step that did not lower fit J).
 */
export function nextParams(real: Metrics, history: readonly Fitted[], name: string): RedCandidateParams {
  const { base, factor } = stepBase(history);
  const next: RedCandidateParams = JSON.parse(JSON.stringify(base.params));
  next.candidate = name;
  next.note = `${base.params.candidate} moved by the Part A rule (train figures, fitting seeds), step factor ${factor}`;
  /** Secant slope of f against a parameter over the most recent pair of candidates that differ in it; null if none or not positive. */
  const secant = (param: string, k: string, f: (m: Metrics) => number): number | null => {
    for (let j = history.length - 1; j >= 1; j -= 1) {
      for (let i = j - 1; i >= 0; i -= 1) {
        const a = history[i]!, b = history[j]!;
        const dx = (value(b.params, param, k) - value(a.params, param, k)) / 10000;
        if (dx === 0) continue;
        const slope = (f(b.metrics) - f(a.metrics)) / dx;
        return Number.isFinite(slope) && slope > 0 ? slope : null;
      }
    }
    return null;
  };
  const move = (param: ScalarParam | "legality" | "missRuns", k: string, f: (m: Metrics) => number, lo: number, hi: number) => {
    const slope = secant(param, k, f) ?? DEFAULT_SLOPE[param];
    const now = value(base.params, param, k);
    const target = now + (factor * 10000 * (f(real) - f(base.metrics))) / slope;
    // No move without a figure: a phase the base candidate's matches never reach (or a zero rate) leaves the value as it is.
    (next as unknown as Record<string, Record<string, number>>)[param]![k] = Number.isFinite(target) ? clampRound(target, lo, hi, 100) : now;
  };
  for (const k of KEYS) {
    const p = PHASES[KEYS.indexOf(k)]!;
    move("missPad", k, (m) => logit(m[`${p}.dotPct`]! / 100), -30000, 30000);
    move("aerial", k, (m) => Math.log(m[`${p}.sixPct`]!), -30000, 30000);
    move("runsGround4", k, (m) => Math.log(m[`${p}.fourPct`]!), -20000, 20000);
    move("runsGround1", k, (m) => Math.log(m[`${p}.nonBoundaryRunsPerBall`]!), -20000, 20000);
    move("dismissalPhase", k, (m) => Math.log(m[`${p}.bowledLbwPer10Overs`]!), -30000, 30000);
    const ratio = real[`${p}.caughtPer10Overs`]! / base.metrics[`${p}.caughtPer10Overs`]!;
    const caught = base.params.catchPhase[k] + factor * BASE_OPPORTUNITY_BP * (ratio - 1);
    (next.catchPhase as PhaseValues)[k as Key] = Number.isFinite(caught) ? clampRound(caught, -2400, 6000, 50) : base.params.catchPhase[k];
  }
  move("legality", "WIDE", (m) => Math.log(m["all.wides.per100Overs"]!), -30000, 30000);
  move("legality", "NO_BALL", (m) => Math.log(m["all.noBalls.per100Overs"]!), -30000, 30000);
  move("missRuns", "MISS", (m) => Math.log(m["all.byes.per100Overs"]!), -30000, 30000);
  move("missRuns", "PAD", (m) => Math.log(m["all.legByes.per100Overs"]!), -30000, 30000);
  return next;
}
export function clampRound(v: number, lo: number, hi: number, step: number): number {
  return Math.round(Math.min(hi, Math.max(lo, v)) / step) * step;
}

/** The targets of the early stop (A7): each within +/-2.5% of train. */
export const STOP_TARGETS = PHASES.flatMap((p) => [`${p}.dotPct`, `${p}.fourPct`, `${p}.sixPct`, `${p}.nonBoundaryRunsPerBall`, `${p}.caughtPer10Overs`, `${p}.bowledLbwPer10Overs`])
  .concat(["all.wides.per100Overs", "all.noBalls.per100Overs", "all.byes.per100Overs", "all.legByes.per100Overs"]);
export function allTargetsWithin(real: Metrics, game: Metrics, tolerance = 0.025): boolean {
  return STOP_TARGETS.every((id) => Math.abs(game[id]! / real[id]! - 1) <= tolerance);
}

/** D1's choice rule (A8): eligible when fit J is at most 1.5 x the smallest; chosen: smallest validation J (ties: smaller fit J). */
export function choose(rows: readonly { candidate: string; fitJ: number; validationJ: number }[]): { smallestFitJ: number; eligible: string[]; chosen: string } {
  const best = Math.min(...rows.map((r) => r.fitJ));
  const eligible = rows.filter((r) => r.fitJ <= 1.5 * best);
  const chosen = [...eligible].sort((a, b) => a.validationJ - b.validationJ || a.fitJ - b.fitJ)[0]!;
  return { smallestFitJ: best, eligible: eligible.map((r) => r.candidate), chosen: chosen.candidate };
}

const holdout = () => holdoutIdsFrom();
function loadReal(path: string, split: "train" | "validation"): Metrics {
  const file = JSON.parse(readFileSync(path, "utf8")) as RecordFile;
  assertNoHoldout(file, split, holdout());
  return computeMetrics(file.records);
}
const loadGame = (f: string) => computeMetrics((JSON.parse(readFileSync(f, "utf8")) as RecordFile).records);
function fitted(real: Metrics, pairs: readonly string[]): Fitted[] {
  return pairs.map((pair) => {
    const [paramsPath, recordsPath] = pair.split(":");
    const metrics = loadGame(recordsPath!);
    return { params: JSON.parse(readFileSync(paramsPath!, "utf8")) as RedCandidateParams, metrics, fitJ: objective(real, metrics).J };
  });
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (rest.some((a) => a.includes("holdout"))) throw new Error("HOLDOUT_REFUSED: E1 research never reads the holdout");
  if (command === "objective") {
    const [train, validation, game] = rest;
    const g = loadGame(game!);
    const real = loadReal(train!, "train");
    const fit = objective(real, g), sel = objective(loadReal(validation!, "validation"), g);
    console.log(JSON.stringify({ fitJ: fit.J, validationJ: sel.J, allTargetsWithin2_5pct: allTargetsWithin(real, g), fitTerms: fit.terms, validationTerms: sel.terms }, null, 1));
  } else if (command === "step") {
    const [train, out, name, ...pairs] = rest;
    const real = loadReal(train!, "train");
    const history = fitted(real, pairs);
    const next = nextParams(real, history, name!);
    writeFileSync(out!, JSON.stringify(next, null, 1) + "\n");
    const { base, factor } = stepBase(history);
    console.log(JSON.stringify({ base: base.params.candidate, factor, history: history.map((h) => ({ candidate: h.params.candidate, fitJ: h.fitJ })), next }));
  } else if (command === "choose") {
    const [train, validation, ...pairs] = rest;
    const real = loadReal(train!, "train"), val = loadReal(validation!, "validation");
    const rows = fitted(real, pairs).map((f) => ({ candidate: f.params.candidate, fitJ: f.fitJ, validationJ: objective(val, f.metrics).J, params: f.params }));
    const c = choose(rows);
    console.log(JSON.stringify({ rule: "eligible: fit J at most 1.5 x the smallest; chosen: smallest validation J (ties: smaller fit J)", ...c,
      candidates: rows.map((r) => ({ ...r, eligible: c.eligible.includes(r.candidate) })) }, null, 1));
  } else throw new Error("usage: e1-fit.ts objective|step|choose ...");
}

if (process.argv[1] && /e1-fit\.ts$/.test(process.argv[1])) main();
