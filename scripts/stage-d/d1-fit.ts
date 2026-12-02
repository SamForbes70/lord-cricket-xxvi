/**
 * Stage D research slice D1: the fitting objective and the mechanical fitting step for `calibrated-odi-01`
 * (docs/pavilion/stage-d/D1_ODI_CALIBRATION.md section 4a, written before any candidate after c0 was run).
 *
 * RESEARCH ONLY. Reads real record files (train and validation splits) and game record files; writes candidate
 * parameter files. Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-d/d1-fit.ts objective <real-train.json> <real-validation.json> <game-records.json>
 *   node --import tsx scripts/stage-d/d1-fit.ts step [--stage=2] <real-train.json> <out-params.json> <params.json>:<game-records.json>...
 *   node --import tsx scripts/stage-d/d1-fit.ts choose <real-train.json> <real-validation.json> <params.json>:<game-records.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import { computeMetrics, PHASES, round, type Metrics, type OdiMatchRecord } from "./odi-metrics.js";
import type { CandidateParams, PhaseValues } from "./d1-candidate.js";

/** Objective terms: metric id and scale. J = sum of ((game - real) / scale)^2. */
export const OBJECTIVE_TERMS: readonly (readonly [string, number])[] = [
  ...PHASES.flatMap((p) => [
    [`inn1.${p}.runRate`, 0.1], [`inn1.${p}.wicketsPer10Overs`, 0.08], [`inn1.${p}.dotPct`, 1.0],
    [`inn1.${p}.fourPct`, 0.4], [`inn1.${p}.sixPct`, 0.2],
  ] as const),
  ["inn1.runs.mean", 5], ["inn1.wickets.mean", 0.2], ["inn2.runs.mean", 5],
];

export function objective(real: Metrics, game: Metrics): { J: number; terms: Record<string, { real: number; game: number; contribution: number }> } {
  let J = 0;
  const terms: Record<string, { real: number; game: number; contribution: number }> = {};
  for (const [id, scale] of OBJECTIVE_TERMS) {
    const r = real[id]!, g = game[id]!;
    const c = ((g - r) / scale) ** 2;
    J += c;
    terms[id] = { real: round(r, 4), game: round(g, 4), contribution: round(c, 3) };
  }
  return { J: round(J, 3), terms };
}

const logit = (p: number) => Math.log(p / (1 - p));
const KEYS = ["EARLY", "MIDDLE", "LATE"] as const;
/** Default slopes (section 4a): logit(dot) per logit unit of the miss and pad intercept; log(six%) per logit unit of
 * the aerial intercept; log(wickets) per log of the catch-chance opportunity. */
export const DEFAULT_SLOPE = { missPad: 0.37, aerial: 0.8 } as const;
/** The aerial and edge catch-chance base opportunity in bp (delivery V2's catchOpportunityBp, the aerial and edge mean). */
const BASE_OPPORTUNITY_BP = 2400;
const CAUGHT_SHARE = 0.63;
/** The real train split's bowled plus lbw share of wickets (0.174 + 0.101). */
const BOWLED_LBW_SHARE = 0.275;

type Fitted = { params: CandidateParams; metrics: Metrics };

/**
 * The next candidate from the last one, by the section 4a rule. For each phase, each parameter moves its own target
 * (miss and pad: dot %, aerial: six %, catch-chance term: wickets per 10 overs), with the secant slope of the last two
 * candidates that differ in that parameter when it has the right sign, otherwise the default slope.
 */
export function nextParams(real: Metrics, history: readonly Fitted[], name: string, stage: 1 | 2 = 1): CandidateParams {
  const last = history.at(-1)!;
  const next: CandidateParams = JSON.parse(JSON.stringify(last.params));
  next.candidate = name;
  next.note = `${last.params.candidate} moved by the section 4a rule (train figures, fitting seeds)`;
  const phaseId = (k: (typeof KEYS)[number]) => PHASES[KEYS.indexOf(k)]!;
  const secant = (k: (typeof KEYS)[number], param: "missPad" | "aerial", f: (m: Metrics) => number): number | null => {
    for (let i = history.length - 2; i >= 0; i -= 1) {
      const a = history[i]!, b = last;
      const dx = (b.params[param][k] - a.params[param][k]) / 10000;
      if (dx === 0) continue;
      const slope = (f(b.metrics) - f(a.metrics)) / dx;
      return slope > 0 ? slope : null;
    }
    return null;
  };
  for (const k of KEYS) {
    const p = phaseId(k);
    // Miss and pad intercept: logit(dot %).
    const dot = (m: Metrics) => logit(m[`inn1.${p}.dotPct`]! / 100);
    const sDot = secant(k, "missPad", dot) ?? DEFAULT_SLOPE.missPad;
    next.missPad[k] = clampRound(last.params.missPad[k] + (10000 * (dot(real) - dot(last.metrics))) / sDot, -30000, 30000, 100);
    // Aerial intercept: log(six %).
    const six = (m: Metrics) => Math.log(m[`inn1.${p}.sixPct`]!);
    const sSix = secant(k, "aerial", six) ?? DEFAULT_SLOPE.aerial;
    next.aerial[k] = clampRound(last.params.aerial[k] + (10000 * (six(real) - six(last.metrics))) / sSix, -30000, 30000, 100);
    const ratio = real[`inn1.${p}.wicketsPer10Overs`]! / last.metrics[`inn1.${p}.wicketsPer10Overs`]!;
    if (stage === 1) {
      // Catch-chance term: wickets per 10 overs, through the caught share.
      next.catchPhase[k] = clampRound(last.params.catchPhase[k] + (BASE_OPPORTUNITY_BP * (ratio - 1)) / CAUGHT_SHARE, -2400, 6000, 50);
    } else {
      // Stage 2 (section 4c): catch terms frozen; the bowled and lbw phase term takes wickets per 10 overs, through
      // the real bowled-and-lbw share of wickets.
      const now = last.params.dismissalPhase?.[k] ?? 0;
      next.dismissalPhase = { ...(next.dismissalPhase ?? { EARLY: 0, MIDDLE: 0, LATE: 0 }) };
      next.dismissalPhase[k] = clampRound(now + (10000 * Math.log(ratio)) / BOWLED_LBW_SHARE, -30000, 30000, 100);
    }
  }
  return next;
}
function clampRound(v: number, lo: number, hi: number, step: number): number {
  return Math.round(Math.min(hi, Math.max(lo, v)) / step) * step;
}

const loadRecords = (f: string) => (JSON.parse(readFileSync(f, "utf8")) as { records: OdiMatchRecord[] }).records;
function fitted(pairs: readonly string[]): Fitted[] {
  return pairs.map((pair) => {
    const [paramsPath, recordsPath] = pair.split(":");
    return { params: JSON.parse(readFileSync(paramsPath!, "utf8")) as CandidateParams, metrics: computeMetrics(loadRecords(recordsPath!)) };
  });
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "objective") {
    const [train, validation, game] = rest;
    const g = computeMetrics(loadRecords(game!));
    const fit = objective(computeMetrics(loadRecords(train!)), g), sel = objective(computeMetrics(loadRecords(validation!)), g);
    console.log(JSON.stringify({ fitJ: fit.J, validationJ: sel.J, fitTerms: fit.terms, validationTerms: sel.terms }, null, 1));
  } else if (command === "step") {
    const stage = rest[0] === "--stage=2" ? 2 : 1;
    const [train, out, ...pairs] = stage === 2 ? rest.slice(1) : rest;
    const history = fitted(pairs);
    const name = process.env.D1_CANDIDATE_NAME ?? `c${history.length}`;
    const next = nextParams(computeMetrics(loadRecords(train!)), history, name, stage);
    writeFileSync(out!, JSON.stringify(next, null, 1) + "\n");
    console.log(JSON.stringify(next));
  } else if (command === "choose") {
    const [train, validation, ...pairs] = rest;
    const real = computeMetrics(loadRecords(train!)), val = computeMetrics(loadRecords(validation!));
    const rows = fitted(pairs).map((f) => ({ candidate: f.params.candidate, fitJ: objective(real, f.metrics).J, validationJ: objective(val, f.metrics).J, params: f.params }));
    const best = Math.min(...rows.map((r) => r.fitJ));
    const eligible = rows.filter((r) => r.fitJ <= 1.5 * best);
    const chosen = [...eligible].sort((a, b) => a.validationJ - b.validationJ || a.fitJ - b.fitJ)[0]!;
    console.log(JSON.stringify({ rule: "eligible: fit J at most 1.5 x the smallest; chosen: smallest validation J (ties: smaller fit J)", smallestFitJ: best,
      candidates: rows.map((r) => ({ ...r, eligible: eligible.includes(r) })), chosen: chosen.candidate }, null, 1));
  } else throw new Error("usage: d1-fit.ts objective|step|choose ...");
}

if (process.argv[1] && /d1-fit\.ts$/.test(process.argv[1])) main();
export type { PhaseValues };
