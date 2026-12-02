/**
 * Stage D research slice D1, stage 4: the pre-registered fitting steps and choice
 * (docs/pavilion/stage-d/D1_STAGE4_ODI_CALIBRATION.md, Part A, committed before any stage 4 code or candidate).
 *
 * RESEARCH ONLY. Reads real record files (train and validation splits) and game record files; writes candidate
 * parameter files. Nothing here touches the game, and nothing reads the holdout.
 *
 *   node --import tsx scripts/stage-d/d1-stage4.ts step4a --name=<id> <real-train.json> <out-params.json> <params.json>:<records.json>...
 *   node --import tsx scripts/stage-d/d1-stage4.ts step4b --name=<id> <real-train.json> <out-params.json> <params.json>:<records.json>...
 *   node --import tsx scripts/stage-d/d1-stage4.ts choose [--band] <real-train.json> <real-validation.json> <params.json>:<records.json>...
 *
 * In every command the history is in fitting order with the stage's start first.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { computeMetrics, round, type Metrics, type OdiMatchRecord } from "./odi-metrics.js";
import { objectiveX, clampRound, nbRuns, within, choose, secant, type Fitted } from "./d1-stage3.js";
import type { CandidateParams } from "./d1-candidate.js";

// ---------------------------------------------------------------------------------------------------------------
// Objective (A4).

const legByes = (m: Metrics) => m["all.legByes.perInnings"]!;
const byes = (m: Metrics) => m["all.byes.perInnings"]!;

/** J_s4 (A4): stage 3c's J_x plus leg-byes (scale 0.3) and byes (scale 0.1) per innings. */
export function objectiveS4(real: Metrics, game: Metrics): { J: number; x: number; missRuns: number } {
  const x = objectiveX(real, game).J;
  const missRuns = ((legByes(game) - legByes(real)) / 0.3) ** 2 + ((byes(game) - byes(real)) / 0.1) ** 2;
  return { J: round(x + missRuns, 3), x, missRuns: round(missRuns, 3) };
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 4a (A5): leg-byes and byes.

export const STAGE4A = { maxCandidates: 3, tolerance: 0.025, defaultSlope: 1.0, bound: 30000 } as const;

export function step4a(real: Metrics, history: readonly Fitted[], name: string): { stop: string | null; params: CandidateParams | null } {
  const last = history.at(-1)!;
  if (history.length > 1 && within(legByes(real), legByes(last.metrics), STAGE4A.tolerance) && within(byes(real), byes(last.metrics), STAGE4A.tolerance))
    return { stop: "WITHIN_TOLERANCE", params: null };
  if (history.length - 1 >= STAGE4A.maxCandidates) return { stop: "CANDIDATE_LIMIT", params: null };
  const now = last.params.missRuns ?? { MISS: 0, PAD: 0 };
  const getL = (q: CandidateParams) => q.missRuns?.PAD ?? 0, getB = (q: CandidateParams) => q.missRuns?.MISS ?? 0;
  const sL = secant(history, getL, (m) => Math.log(legByes(m))) ?? STAGE4A.defaultSlope;
  const sB = secant(history, getB, (m) => Math.log(byes(m))) ?? STAGE4A.defaultSlope;
  const b = STAGE4A.bound;
  const missRuns = {
    MISS: clampRound(now.MISS + (10000 * Math.log(byes(real) / byes(last.metrics))) / sB, -b, b),
    PAD: clampRound(now.PAD + (10000 * Math.log(legByes(real) / legByes(last.metrics))) / sL, -b, b),
  };
  if (missRuns.MISS === now.MISS && missRuns.PAD === now.PAD) return { stop: "NO_CHANGE", params: null };
  const next: CandidateParams = JSON.parse(JSON.stringify(last.params));
  next.candidate = name;
  next.note = `${last.params.candidate} moved by the stage 4a rule (A5, train figures, fitting seeds)`;
  next.missRuns = missRuns;
  return { stop: null, params: next };
}

// ---------------------------------------------------------------------------------------------------------------
// Stage 4b (A6): the overs 1 to 10 bowled and lbw term with an overs 11 to 40 block, jointly.

const MID = "overs11to40";
export const earlyWickets = (m: Metrics) => m["inn1.overs1to10.wicketsPer10Overs"]!;
export const middleWickets = (m: Metrics) => m[`inn1.${MID}.wicketsPer10Overs`]!;
export const middleRunRate = (m: Metrics) => m[`inn1.${MID}.runRate`]!;
export const STAGE4B = {
  maxCandidates: 6,
  defaults: { E: 0.8, g4: 0.8, g1: 0.5, aerial: 0.8 },
  slopeGuard: [0.5, 2] as const,
  bounds: { E: [-30000, 0], g4: [-20000, 20000], g1: [-20000, 20000], aerial: [-30000, 30000], catch: [-2400, 6000] },
  catchBase: 2400, caughtShare: 0.63,
  tight: 0.025, loose: 0.05, band: 0.05,
} as const;

/** The secant slope, clamped to [0.5, 2] times the default (A6 guard); the default when there is no positive secant. */
export function guardedSlope(s: number | null, d: number): number {
  if (s === null) return d;
  return Math.min(STAGE4B.slopeGuard[1] * d, Math.max(STAGE4B.slopeGuard[0] * d, s));
}

export function stop4bTargets(real: Metrics, game: Metrics): boolean {
  const t = STAGE4B.tight, l = STAGE4B.loose;
  return within(earlyWickets(real), earlyWickets(game), t) && within(real[`inn1.${MID}.fourPct`]!, game[`inn1.${MID}.fourPct`]!, t) &&
    within(nbRuns(real, MID), nbRuns(game, MID), t) && within(real[`inn1.${MID}.sixPct`]!, game[`inn1.${MID}.sixPct`]!, l) &&
    within(middleWickets(real), middleWickets(game), l);
}

export function step4b(real: Metrics, history: readonly Fitted[], name: string): { stop: string | null; params: CandidateParams | null } {
  const last = history.at(-1)!;
  if (history.length > 1 && stop4bTargets(real, last.metrics)) return { stop: "WITHIN_TOLERANCE", params: null };
  if (history.length - 1 >= STAGE4B.maxCandidates) return { stop: "CANDIDATE_LIMIT", params: null };
  const B = STAGE4B.bounds, D = STAGE4B.defaults;
  const getE = (q: CandidateParams) => q.dismissalPhase?.EARLY ?? 0;
  const getG4 = (q: CandidateParams) => q.runsGround4?.MIDDLE ?? 0;
  const getG1 = (q: CandidateParams) => q.runsGround1?.MIDDLE ?? 0;
  const getA = (q: CandidateParams) => q.aerial.MIDDLE;
  const lnE = (m: Metrics) => Math.log(earlyWickets(m));
  const ln4 = (m: Metrics) => Math.log(m[`inn1.${MID}.fourPct`]!);
  const ln1 = (m: Metrics) => Math.log(nbRuns(m, MID));
  const ln6 = (m: Metrics) => Math.log(m[`inn1.${MID}.sixPct`]!);
  const sE = guardedSlope(secant(history, getE, lnE), D.E);
  const s4 = guardedSlope(secant(history, getG4, ln4), D.g4);
  const s1 = guardedSlope(secant(history, getG1, ln1), D.g1);
  const s6 = guardedSlope(secant(history, getA, ln6), D.aerial);
  const p = last.params, m = last.metrics;
  const E = clampRound(getE(p) + (10000 * (lnE(real) - lnE(m))) / sE, B.E[0], B.E[1]);
  const g4 = clampRound(getG4(p) + (10000 * (ln4(real) - ln4(m))) / s4, B.g4[0], B.g4[1]);
  const g1 = clampRound(getG1(p) + (10000 * (ln1(real) - ln1(m))) / s1, B.g1[0], B.g1[1]);
  const aM = clampRound(getA(p) + (10000 * (ln6(real) - ln6(m))) / s6, B.aerial[0], B.aerial[1]);
  const cM = clampRound(p.catchPhase.MIDDLE + (STAGE4B.catchBase * Math.log(middleWickets(real) / middleWickets(m))) / STAGE4B.caughtShare,
    B.catch[0], B.catch[1], 50);
  if (E === getE(p) && g4 === getG4(p) && g1 === getG1(p) && aM === getA(p) && cM === p.catchPhase.MIDDLE) return { stop: "NO_CHANGE", params: null };
  const next: CandidateParams = JSON.parse(JSON.stringify(p));
  next.candidate = name;
  next.note = `${p.candidate} moved by the stage 4b rule (A6, joint, train figures, fitting seeds)`;
  next.dismissalPhase = { ...(p.dismissalPhase ?? { EARLY: 0, MIDDLE: 0, LATE: 0 }), EARLY: E };
  next.runsGround4 = { ...(p.runsGround4 ?? { EARLY: 0, MIDDLE: 0, LATE: 0 }), MIDDLE: g4 };
  next.runsGround1 = { ...(p.runsGround1 ?? { EARLY: 0, MIDDLE: 0, LATE: 0 }), MIDDLE: g1 };
  next.aerial = { ...p.aerial, MIDDLE: aM };
  next.catchPhase = { ...p.catchPhase, MIDDLE: cM };
  return { stop: null, params: next };
}

// ---------------------------------------------------------------------------------------------------------------
// Choice (A5: D1's rule with J_s4; A6: the band rule).

export type BandRow = { candidate: string; fitJ: number; validationJ: number; earlyWickets: number; middleRunRate: number; inBand: boolean; eligible: boolean };

/** A6's band rule: eligible = fit J_s4 at most 1.5 x the smallest and both band metrics within ±5% of train. */
export function chooseBand(real: Metrics, rows: readonly { candidate: string; fitJ: number; validationJ: number; metrics: Metrics }[]):
  { chosen: string; smallestFitJ: number; fallback: boolean; rows: BandRow[] } {
  const best = Math.min(...rows.map((r) => r.fitJ));
  const out: BandRow[] = rows.map((r) => {
    const inBand = within(earlyWickets(real), earlyWickets(r.metrics), STAGE4B.band) && within(middleRunRate(real), middleRunRate(r.metrics), STAGE4B.band);
    return { candidate: r.candidate, fitJ: r.fitJ, validationJ: r.validationJ, earlyWickets: round(earlyWickets(r.metrics), 4),
      middleRunRate: round(middleRunRate(r.metrics), 4), inBand, eligible: inBand && r.fitJ <= 1.5 * best };
  });
  const eligible = out.filter((r) => r.eligible).sort((a, b) => a.validationJ - b.validationJ || a.fitJ - b.fitJ);
  if (eligible.length) return { chosen: eligible[0]!.candidate, smallestFitJ: best, fallback: false, rows: out };
  return { chosen: choose(rows).chosen, smallestFitJ: best, fallback: true, rows: out };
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
  if (command === "step4a" || command === "step4b") {
    const [train, out, ...pairs] = args;
    const real = computeMetrics(loadRecords(train!));
    const history = fittedFrom(pairs);
    const result = command === "step4a" ? step4a(real, history, name) : step4b(real, history, name);
    if (result.params) writeFileSync(out!, JSON.stringify(result.params, null, 1) + "\n");
    console.log(JSON.stringify({ ...result, wrote: result.params ? out : null }, null, 1));
  } else if (command === "choose") {
    const band = flags.includes("--band");
    const [train, validation, ...pairs] = args;
    const real = computeMetrics(loadRecords(train!)), val = computeMetrics(loadRecords(validation!));
    const rows = fittedFrom(pairs).map((f) => ({ candidate: f.params.candidate, fitJ: objectiveS4(real, f.metrics).J, validationJ: objectiveS4(val, f.metrics).J, metrics: f.metrics }));
    const result = band ? chooseBand(real, rows)
      : { ...choose(rows.map(({ candidate, fitJ, validationJ }) => ({ candidate, fitJ, validationJ }))), fallback: false };
    console.log(JSON.stringify({ objective: "J_s4 (A4)",
      rule: band ? "A6 band rule: eligible when fit J_s4 is at most 1.5 x the smallest and overs 1 to 10 wickets per 10 overs and overs 11 to 40 run rate are within 5% of train; chosen: smallest validation J_s4; fallback D1's rule"
        : "D1's rule: eligible when fit J_s4 is at most 1.5 x the smallest; chosen: smallest validation J_s4 (ties: smaller fit J_s4)", ...result }, null, 1));
  } else throw new Error("usage: d1-stage4.ts step4a|step4b|choose ...");
}

if (process.argv[1] && /d1-stage4\.ts$/.test(process.argv[1])) main();
