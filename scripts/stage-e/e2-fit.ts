/**
 * Stage E research slice E2 (the second registered red-ball round): the fitting objective, the mechanical fitting step
 * and the choice rule for `calibrated-red-ball-02` (docs/pavilion/stage-e/E2_RED_BALL_ROUND_2.md, Part A, registered
 * before any E2 candidate was run). E1's rule (scripts/stage-e/e1-fit.ts) with the E2 parameters and targets.
 *
 * RESEARCH ONLY. Reads the real train and validation record files and game record files; writes candidate parameter
 * files. Never reads the holdout (e1-analyse.ts `assertNoHoldout` runs on every real file). Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-e/e2-fit.ts objective <real-train.json> <real-validation.json> <game-records.json>
 *   node --import tsx scripts/stage-e/e2-fit.ts step <real-train.json> <out-params.json> <name> <params.json>:<game-records.json>...
 *   node --import tsx scripts/stage-e/e2-fit.ts choose <real-train.json> <real-validation.json> <params.json>:<game-records.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { choose, clampRound, OBJECTIVE_TERMS as E1_TERMS, stepBase as e1StepBase } from "./e1-fit.js";
import { computeMetrics, PHASES, round, type Metrics } from "./red-ball-metrics.js";
import type { E2Params } from "./e2-candidate.js";
import type { PhaseValues } from "./e1-candidate.js";

export { choose, clampRound };

/** Objective terms (E2 Part A, A4): E1's 21 terms plus the single and two-and-three shares by phase and the bowled and lbw shares. */
export const E2_OBJECTIVE_TERMS: readonly (readonly [string, number])[] = [
  ...E1_TERMS,
  ...PHASES.flatMap((p) => [[`${p}.onePct`, 0.5], [`${p}.twoThreePct`, 0.2]] as const),
  ["dismissal.bowled.share", 0.02], ["dismissal.lbw.share", 0.02],
];

export function objective(real: Metrics, game: Metrics): { J: number; terms: Record<string, { real: number; game: number; contribution: number }> } {
  let J = 0;
  const terms: Record<string, { real: number; game: number; contribution: number }> = {};
  for (const [id, scale] of E2_OBJECTIVE_TERMS) {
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
/** Default slopes (A6). */
export const E2_DEFAULT_SLOPE = { missPad: 0.37, aerial: 0.8, runsGround4: 0.8, runsGround1: 0.5, runsGround23: 0.8, dismissalBowled: 1.0, dismissalLbw: 1.0, legality: 1.0, missRuns: 1.0 } as const;
const BASE_OPPORTUNITY_BP = 2400;

export type E2Fitted = { params: E2Params; metrics: Metrics; fitJ: number };
export function stepBase(history: readonly E2Fitted[]): { base: E2Fitted; factor: number } {
  const r = e1StepBase(history as never);
  return r as unknown as { base: E2Fitted; factor: number };
}
function value(params: E2Params, param: string, k: string): number {
  return (params as unknown as Record<string, Record<string, number>>)[param]![k]!;
}

/** Per-phase moves (A6): parameter, transform of its own target metric, bounds. */
const PHASE_MOVES: readonly { param: keyof typeof E2_DEFAULT_SLOPE; metric: string; f: (x: number) => number; bound: number }[] = [
  { param: "missPad", metric: "dotPct", f: (x) => logit(x / 100), bound: 30000 },
  { param: "aerial", metric: "sixPct", f: Math.log, bound: 30000 },
  { param: "runsGround4", metric: "fourPct", f: Math.log, bound: 20000 },
  { param: "runsGround1", metric: "onePct", f: Math.log, bound: 20000 },
  { param: "runsGround23", metric: "twoThreePct", f: Math.log, bound: 20000 },
  { param: "dismissalBowled", metric: "bowledPer10Overs", f: Math.log, bound: 30000 },
  { param: "dismissalLbw", metric: "lbwPer10Overs", f: Math.log, bound: 30000 },
];

/** The next candidate (A6): from the best candidate so far, each value moves toward its own target by a secant step. */
export function nextParams(real: Metrics, history: readonly E2Fitted[], name: string): E2Params {
  const { base, factor } = stepBase(history);
  const next: E2Params = JSON.parse(JSON.stringify(base.params));
  next.candidate = name;
  next.note = `${base.params.candidate} moved by the E2 Part A rule (train figures, fitting seeds), step factor ${factor}`;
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
  const move = (param: keyof typeof E2_DEFAULT_SLOPE, k: string, f: (m: Metrics) => number, lo: number, hi: number) => {
    const slope = secant(param, k, f) ?? E2_DEFAULT_SLOPE[param];
    const now = value(base.params, param, k);
    const target = now + (factor * 10000 * (f(real) - f(base.metrics))) / slope;
    // No move without a figure (E1's fix, 04daec3): a phase never reached, or a zero rate, leaves the value as it is.
    (next as unknown as Record<string, Record<string, number>>)[param]![k] = Number.isFinite(target) ? clampRound(target, lo, hi, 100) : now;
  };
  for (const k of KEYS) {
    const p = PHASES[KEYS.indexOf(k)]!;
    for (const m of PHASE_MOVES) move(m.param, k, (x) => m.f(x[`${p}.${m.metric}`]!), -m.bound, m.bound);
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

/** The targets of the early stop (A7): each within +/-2.5% of train. */
export const E2_STOP_TARGETS = PHASES.flatMap((p) => ["dotPct", "fourPct", "sixPct", "onePct", "twoThreePct", "caughtPer10Overs", "bowledPer10Overs", "lbwPer10Overs"].map((m) => `${p}.${m}`))
  .concat(["all.wides.per100Overs", "all.noBalls.per100Overs", "all.byes.per100Overs", "all.legByes.per100Overs"]);
export function allTargetsWithin(real: Metrics, game: Metrics, tolerance = 0.025): boolean {
  return E2_STOP_TARGETS.every((id) => Math.abs(game[id]! / real[id]! - 1) <= tolerance);
}

const holdout = () => holdoutIdsFrom();
function loadReal(path: string, split: "train" | "validation"): Metrics {
  const file = JSON.parse(readFileSync(path, "utf8")) as RecordFile;
  assertNoHoldout(file, split, holdout());
  return computeMetrics(file.records);
}
const loadGame = (f: string) => computeMetrics((JSON.parse(readFileSync(f, "utf8")) as RecordFile).records);
function fitted(real: Metrics, pairs: readonly string[]): E2Fitted[] {
  return pairs.map((pair) => {
    const [paramsPath, recordsPath] = pair.split(":");
    const metrics = loadGame(recordsPath!);
    return { params: JSON.parse(readFileSync(paramsPath!, "utf8")) as E2Params, metrics, fitJ: objective(real, metrics).J };
  });
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (rest.some((a) => a.includes("holdout"))) throw new Error("HOLDOUT_REFUSED: E2 research never reads the holdout");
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
  } else throw new Error("usage: e2-fit.ts objective|step|choose ...");
}

if (process.argv[1] && /e2-fit\.ts$/.test(process.argv[1])) main();
