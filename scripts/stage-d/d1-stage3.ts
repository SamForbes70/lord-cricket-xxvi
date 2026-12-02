/**
 * Stage D research slice D1, stage 3: the pre-registered fitting steps and choice
 * (docs/pavilion/stage-d/D1_STAGE3_ODI_CALIBRATION.md, Part A, committed before any stage 3 candidate was run).
 *
 * RESEARCH ONLY. Reads real record files (train and validation splits) and game record files; writes candidate
 * parameter files. Nothing here touches the game, and nothing reads the holdout.
 *
 *   node --import tsx scripts/stage-d/d1-stage3.ts bisect  --name=<id> <real-train.json> <out-params.json> <params.json>:<records.json>...
 *   node --import tsx scripts/stage-d/d1-stage3.ts step3b  --name=<id> <real-train.json> <out-params.json> <params.json>:<records.json>...
 *   node --import tsx scripts/stage-d/d1-stage3.ts step3c  --name=<id> <real-train.json> <out-params.json> <params.json>:<records.json>...
 *   node --import tsx scripts/stage-d/d1-stage3.ts choose [--extras] <real-train.json> <real-validation.json> <params.json>:<records.json>...
 *
 * In every command the history is in fitting order with the stage's start first.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { computeMetrics, PHASES, round, type Metrics, type OdiMatchRecord } from "./odi-metrics.js";
import { objective } from "./d1-fit.js";
import type { CandidateParams, PhaseValues } from "./d1-candidate.js";

export type Fitted = { params: CandidateParams; metrics: Metrics };
const KEYS = ["EARLY", "MIDDLE", "LATE"] as const;
type Key = (typeof KEYS)[number];
const phaseOf = (k: Key) => PHASES[KEYS.indexOf(k)]!;

/** Rounded to the nearest 100 (A5: `Math.round(x / 100) * 100`), then clamped. */
export function clampRound(v: number, lo: number, hi: number, step = 100): number {
  return Math.min(hi, Math.max(lo, Math.round(v / step) * step));
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 3a (A5): bisection of dismissalPhase.EARLY on first-innings wickets per 10 overs in overs 1 to 10.

export const BISECT = { lower: -30000, upper: 0, tolerance: 0.025, minWidth: 1000, maxMidpoints: 7 } as const;
export type BisectPoint = { x: number; wickets: number };
export type BisectState = { A: number; B: number | null; midpoints: number; stop: string | null; next: number | null };

/**
 * The next bisection point from the evaluated points (the start, x = 0, first). A: the smallest x with wickets above
 * the target; B: the largest x with wickets at or below it. Until a point at or below the target exists, the next
 * point is the lower bound (the bracket check).
 */
export function bisectState(points: readonly BisectPoint[], target: number): BisectState {
  const above = points.filter((p) => p.wickets > target).map((p) => p.x);
  const below = points.filter((p) => p.wickets <= target).map((p) => p.x);
  const A = above.length ? Math.min(...above) : BISECT.upper;
  const B = below.length ? Math.max(...below) : null;
  const midpoints = points.filter((p) => p.x !== BISECT.upper && p.x !== BISECT.lower).length;
  const last = points.at(-1)!;
  const lowerDone = points.some((p) => p.x === BISECT.lower);
  const out = (stop: string | null, next: number | null): BisectState => ({ A, B, midpoints, stop, next });
  if (points.length > 1 && Math.abs(last.wickets / target - 1) <= BISECT.tolerance) return out("WITHIN_TOLERANCE", null);
  if (!lowerDone) return out(null, BISECT.lower);
  if (B === null) return out("BRACKET_FAILED", null);
  if (B >= A) return out("NON_MONOTONE", null);
  if (A - B <= BISECT.minWidth) return out("BRACKET_NARROW", null);
  if (midpoints >= BISECT.maxMidpoints) return out("MIDPOINT_LIMIT", null);
  return out(null, clampRound((A + B) / 2, BISECT.lower, BISECT.upper));
}

export const earlyWickets = (m: Metrics) => m["inn1.overs1to10.wicketsPer10Overs"]!;

export function bisectNext(real: Metrics, history: readonly Fitted[], name: string): { state: BisectState; params: CandidateParams | null } {
  const target = earlyWickets(real);
  const points = history.map((h) => ({ x: h.params.dismissalPhase?.EARLY ?? 0, wickets: earlyWickets(h.metrics) }));
  const state = bisectState(points, target);
  if (state.next === null) return { state, params: null };
  const params: CandidateParams = JSON.parse(JSON.stringify(history[0]!.params));
  params.candidate = name;
  params.note = `stage 3a bisection point (A5): ${history[0]!.params.candidate} with dismissalPhase.EARLY ${state.next}`;
  params.dismissalPhase = { EARLY: state.next, MIDDLE: 0, LATE: 0 };
  return { state, params };
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 3b (A6): run values by phase (g4: GROUND "4"; g1: GROUND "1") and the aerial intercept.

/** Non-boundary runs per legal ball in a first-innings phase: run rate / 6 - (4 x four % + 6 x six %) / 100. */
export const nbRuns = (m: Metrics, p: string) =>
  m[`inn1.${p}.runRate`]! / 6 - (4 * m[`inn1.${p}.fourPct`]! + 6 * m[`inn1.${p}.sixPct`]!) / 100;
export const DEFAULT_SLOPE_3B = { g4: 0.8, g1: 0.5, aerial: 0.8 } as const;
export const DEFAULT_SLOPE_3C = 1.0;
const ZERO: PhaseValues = { EARLY: 0, MIDDLE: 0, LATE: 0 };

type Getter = (p: CandidateParams) => number;
/** The positive secant slope over the history for one value (A6, A7), or null. */
export function secant(history: readonly Fitted[], get: Getter, f: (m: Metrics) => number): number | null {
  const last = history.at(-1)!;
  for (let i = history.length - 2; i >= 0; i -= 1) {
    const a = history[i]!;
    const dx = (get(last.params) - get(a.params)) / 10000;
    if (dx === 0) continue;
    const slope = (f(last.metrics) - f(a.metrics)) / dx;
    return slope > 0 ? slope : null;
  }
  return null;
}

export function within(real: number, game: number, tol: number): boolean {
  return Math.abs(game / real - 1) <= tol + 1e-12;
}

export function step3b(real: Metrics, history: readonly Fitted[], name: string): { stop: string | null; params: CandidateParams | null } {
  const last = history.at(-1)!;
  if (history.length > 1) {
    const all = PHASES.every((p) => within(real[`inn1.${p}.fourPct`]!, last.metrics[`inn1.${p}.fourPct`]!, 0.025) &&
      within(nbRuns(real, p), nbRuns(last.metrics, p), 0.025) && within(real[`inn1.${p}.sixPct`]!, last.metrics[`inn1.${p}.sixPct`]!, 0.025));
    if (all) return { stop: "WITHIN_TOLERANCE", params: null };
  }
  if (history.length - 1 >= 5) return { stop: "CANDIDATE_LIMIT", params: null };
  const next: CandidateParams = JSON.parse(JSON.stringify(last.params));
  next.candidate = name;
  next.note = `${last.params.candidate} moved by the stage 3b rule (A6, train figures, fitting seeds)`;
  next.runsGround4 = { ...(last.params.runsGround4 ?? ZERO) };
  next.runsGround1 = { ...(last.params.runsGround1 ?? ZERO) };
  for (const k of KEYS) {
    const p = phaseOf(k);
    const four = (m: Metrics) => Math.log(m[`inn1.${p}.fourPct`]!);
    const nb = (m: Metrics) => Math.log(nbRuns(m, p));
    const six = (m: Metrics) => Math.log(m[`inn1.${p}.sixPct`]!);
    const g4 = (q: CandidateParams) => q.runsGround4?.[k] ?? 0;
    const g1 = (q: CandidateParams) => q.runsGround1?.[k] ?? 0;
    const ae = (q: CandidateParams) => q.aerial[k];
    const s4 = secant(history, g4, four) ?? DEFAULT_SLOPE_3B.g4;
    const s1 = secant(history, g1, nb) ?? DEFAULT_SLOPE_3B.g1;
    const s6 = secant(history, ae, six) ?? DEFAULT_SLOPE_3B.aerial;
    next.runsGround4[k] = clampRound(g4(last.params) + (10000 * (four(real) - four(last.metrics))) / s4, -20000, 20000);
    next.runsGround1[k] = clampRound(g1(last.params) + (10000 * (nb(real) - nb(last.metrics))) / s1, -20000, 20000);
    next.aerial[k] = clampRound(ae(last.params) + (10000 * (six(real) - six(last.metrics))) / s6, -30000, 30000);
  }
  if (JSON.stringify([next.runsGround4, next.runsGround1, next.aerial]) ===
      JSON.stringify([last.params.runsGround4 ?? ZERO, last.params.runsGround1 ?? ZERO, last.params.aerial])) return { stop: "NO_CHANGE", params: null };
  return { stop: null, params: next };
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 3c (A7): the one-day legality component.

export function step3c(real: Metrics, history: readonly Fitted[], name: string): { stop: string | null; params: CandidateParams | null } {
  const last = history.at(-1)!;
  const w = (m: Metrics) => m["all.wides.perInnings"]!, n = (m: Metrics) => m["all.noBalls.perInnings"]!;
  if (history.length > 1 && within(w(real), w(last.metrics), 0.025) && within(n(real), n(last.metrics), 0.025))
    return { stop: "WITHIN_TOLERANCE", params: null };
  if (history.length - 1 >= 3) return { stop: "CANDIDATE_LIMIT", params: null };
  const next: CandidateParams = JSON.parse(JSON.stringify(last.params));
  next.candidate = name;
  next.note = `${last.params.candidate} moved by the stage 3c rule (A7, train figures, fitting seeds)`;
  const now = last.params.legality ?? { WIDE: 0, NO_BALL: 0 };
  const getW = (q: CandidateParams) => q.legality?.WIDE ?? 0, getN = (q: CandidateParams) => q.legality?.NO_BALL ?? 0;
  const sW = secant(history, getW, (m) => Math.log(w(m))) ?? DEFAULT_SLOPE_3C;
  const sN = secant(history, getN, (m) => Math.log(n(m))) ?? DEFAULT_SLOPE_3C;
  next.legality = {
    WIDE: clampRound(now.WIDE + (10000 * Math.log(w(real) / w(last.metrics))) / sW, -30000, 30000),
    NO_BALL: clampRound(now.NO_BALL + (10000 * Math.log(n(real) / n(last.metrics))) / sN, -30000, 30000),
  };
  if (next.legality.WIDE === now.WIDE && next.legality.NO_BALL === now.NO_BALL) return { stop: "NO_CHANGE", params: null };
  return { stop: null, params: next };
}

// ---------------------------------------------------------------------------------------------------------------
// Objectives and the choice (A4, A5).

/** J_x (A4): D1's J plus wides (scale 0.3) and no-balls (scale 0.1) per innings. */
export function objectiveX(real: Metrics, game: Metrics): { J: number; base: number; extras: number } {
  const base = objective(real, game).J;
  const extras = ((game["all.wides.perInnings"]! - real["all.wides.perInnings"]!) / 0.3) ** 2 +
    ((game["all.noBalls.perInnings"]! - real["all.noBalls.perInnings"]!) / 0.1) ** 2;
  return { J: round(base + extras, 3), base, extras: round(extras, 3) };
}

export type ChoiceRow = { candidate: string; fitJ: number; validationJ: number; eligible: boolean };
/** D1's rule: eligible when fit J is at most 1.5 x the smallest; chosen: smallest validation J (ties: smaller fit J). */
export function choose(rows: readonly Omit<ChoiceRow, "eligible">[]): { chosen: string; smallestFitJ: number; rows: ChoiceRow[] } {
  const best = Math.min(...rows.map((r) => r.fitJ));
  const out = rows.map((r) => ({ ...r, eligible: r.fitJ <= 1.5 * best }));
  const chosen = out.filter((r) => r.eligible).sort((a, b) => a.validationJ - b.validationJ || a.fitJ - b.fitJ)[0]!;
  return { chosen: chosen.candidate, smallestFitJ: best, rows: out };
}

// ---------------------------------------------------------------------------------------------------------------

const loadRecords = (f: string) => (JSON.parse(readFileSync(f, "utf8")) as { records: OdiMatchRecord[] }).records;
function fittedFrom(pairs: readonly string[]): Fitted[] {
  return pairs.map((pair) => {
    const [paramsPath, recordsPath] = pair.split(":");
    return { params: JSON.parse(readFileSync(paramsPath!, "utf8")) as CandidateParams, metrics: computeMetrics(loadRecords(recordsPath!)) };
  });
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  const flags = rest.filter((a) => a.startsWith("--")), args = rest.filter((a) => !a.startsWith("--"));
  const name = flags.find((f) => f.startsWith("--name="))?.slice(7) ?? "next";
  if (command === "bisect" || command === "step3b" || command === "step3c") {
    const [train, out, ...pairs] = args;
    const real = computeMetrics(loadRecords(train!));
    const history = fittedFrom(pairs);
    const result = command === "bisect" ? bisectNext(real, history, name)
      : command === "step3b" ? step3b(real, history, name) : step3c(real, history, name);
    if (result.params) writeFileSync(out!, JSON.stringify(result.params, null, 1) + "\n");
    console.log(JSON.stringify({ ...result, wrote: result.params ? out : null }, null, 1));
  } else if (command === "choose") {
    const extras = flags.includes("--extras");
    const [train, validation, ...pairs] = args;
    const real = computeMetrics(loadRecords(train!)), val = computeMetrics(loadRecords(validation!));
    const J = (r: Metrics, g: Metrics) => (extras ? objectiveX(r, g).J : objective(r, g).J);
    const result = choose(fittedFrom(pairs).map((f) => ({ candidate: f.params.candidate, fitJ: J(real, f.metrics), validationJ: J(val, f.metrics) })));
    console.log(JSON.stringify({ objective: extras ? "J_x (A4)" : "J (D1, A4)",
      rule: "eligible: fit J at most 1.5 x the smallest; chosen: smallest validation J (ties: smaller fit J)", ...result }, null, 1));
  } else throw new Error("usage: d1-stage3.ts bisect|step3b|step3c|choose ...");
}

if (process.argv[1] && /d1-stage3\.ts$/.test(process.argv[1])) main();
