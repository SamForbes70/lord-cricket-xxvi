/**
 * Stage E research slice E7 (the seventh registered red-ball round, a model step on late-innings wickets aimed at
 * draws): the seeds, the fitting objective J8, the mechanical fitting step, the stop rule and the train-only choice for
 * `calibrated-red-ball-04` (docs/pavilion/stage-e/E7_RED_BALL_ROUND_7.md, Part A, registered before any E7 candidate
 * was run).
 *
 * RESEARCH ONLY. Reads the real TRAIN record file only (any argument naming validation or the holdout is refused before
 * anything is read, and `assertNoHoldout` runs with split "train"), so nothing in the fit or the choice can see
 * validation. Every game file must be a `calibrated-red-ball-04` candidate on E7's fitting repeats (100 to 103).
 * Writes candidate parameter files. Nothing here touches the game. Captain V5 at q4 (E6) is fixed on both sides.
 *
 *   node --import tsx scripts/stage-e/e7-fit.ts objective <real-train.json> <game-records.json>
 *   node --import tsx scripts/stage-e/e7-fit.ts step <real-train.json> <out-params.json> <name> <params.json>:<game-records.json>...
 *   node --import tsx scripts/stage-e/e7-fit.ts choose <real-train.json> <params.json>:<game-records.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { clampRound } from "./e2-fit.js";
import { captainMetrics, captainObjective, V3_OBJECTIVE_TERMS } from "./e3-captain.js";
import { E5_OBJECTIVE_TERMS } from "./e5-fit.js";
import { E6_EARLIER_ROUND_REPEATS, E6_MEASUREMENT_REPEATS, E6_SMOKE_REPEAT, E6_TUNING_REPEATS, V5_CHOSEN_POINT } from "./e6-captain.js";
import { E7_CANDIDATE_MODEL_ID, type E7Params } from "./e7-candidate.js";
import { compareMetrics, HEADLINE_METRICS, round, type Metrics, type RedMatchRecord } from "./red-ball-metrics.js";

/** Corpus repeats that earlier red-ball rounds (E1 to E6) played game records on. */
export const E7_EARLIER_ROUND_REPEATS: readonly number[] = [
  ...E6_EARLIER_ROUND_REPEATS, ...E6_TUNING_REPEATS, ...E6_MEASUREMENT_REPEATS, E6_SMOKE_REPEAT,
].sort((a, b) => a - b);
/** E7's fresh seeds (Part A, A9). None is in `E7_EARLIER_ROUND_REPEATS` (unit test). */
export const E7_FIT_REPEATS: readonly number[] = [100, 101, 102, 103];
export const E7_MEASUREMENT_REPEATS: readonly number[] = [110, 111, 112, 113, 114, 115, 116, 117, 118, 119];
export const E7_SMOKE_REPEAT = 98;
/** The captain on both sides in every E7 run: E6's V5 at its chosen point q4, fixed (not retuned). */
export const E7_CAPTAIN_POINT = "q4" as const;
export const E7_DRIVER = `captain-v5:${E7_CAPTAIN_POINT}` as const;
if (V5_CHOSEN_POINT !== E7_CAPTAIN_POINT) throw new Error("E7_CAPTAIN_MUST_BE_V5_AT_Q4");

/**
 * The registered choice (Part A, A8), committed and pushed before any measurement arm: h2 (late wicket L +1,100 in
 * overs 81 on of innings 1, 3 and 4; fourth-innings late term L4 +1,400), the smallest J8 on the fitting seeds against
 * real train (docs/pavilion/stage-e/fit-e7/choice.json). `calibrated-red-ball-04` (f8) means fit-e7/h2-pack.json
 * (components SHA-256 7e36f7a50719976681f8e272f571522ad9d778c87d27eed0a334ebbdbb8f3305).
 */
export const E7_CHOSEN_CANDIDATE: string | null = "h2";

/** Every repeat of a game file must lie in `allowed` and none may be an earlier round's. `reps` is [first, last]. */
export function assertE7Repeats(reps: readonly number[] | undefined, allowed: readonly number[], kind: string, path: string): void {
  if (!reps || reps.length !== 2) throw new Error(`NO_REPEATS ${path}`);
  for (let r = reps[0]!; r <= reps[1]!; r += 1) {
    if (E7_EARLIER_ROUND_REPEATS.includes(r)) throw new Error(`SEED_NOT_FRESH repeat ${r} in ${path}`);
    if (!allowed.includes(r)) throw new Error(`NOT_A_${kind}_REPEAT repeat ${r} in ${path}`);
  }
}
/** A fitting file must be a `calibrated-red-ball-04` candidate on E7's fitting repeats. */
export function assertFitFile(file: { repeats?: readonly number[]; model?: string }, path: string): void {
  if (file.model !== E7_CANDIDATE_MODEL_ID) throw new Error(`NOT_AN_E7_CANDIDATE ${String(file.model)} in ${path}`);
  assertE7Repeats(file.repeats, E7_FIT_REPEATS, "FIT", path);
}
/** Refuse any argument that names the validation split or the holdout (A4): the fit and the choice see train only. */
export function assertTrainOnlyArgs(args: readonly string[]): void {
  if (args.some((a) => /holdout|validation/i.test(a))) throw new Error("HOLDOUT_REFUSED: the E7 fit reads the train split only");
}

/**
 * Wickets per 10 overs in the late overs (81 on, legal balls 480 on) of innings n (1 to 4), over every match with that
 * innings: the target of the fourth-innings term (n = 4). Computed the same way for real and game records from the
 * records' per-innings phase counts (`phases[2]`).
 */
export function lateWicketsByInnings(records: readonly RedMatchRecord[]): Record<string, number> {
  const out: Record<string, number> = {};
  const played = records.filter((r) => r.result !== "NO_RESULT");
  for (let k = 0; k < 4; k += 1) {
    let legal = 0, wkts = 0;
    for (const r of played) {
      const p = r.innings[k]?.phases[2];
      if (p) { legal += p.legal; wkts += p.wkts; }
    }
    out[`inn${k + 1}.overs81on.wicketsPer10Overs`] = legal ? (60 * wkts) / legal : NaN;
  }
  return out;
}
/** captainMetrics plus the late wicket rate of each innings. */
export function e7Metrics(records: readonly RedMatchRecord[]): Metrics {
  return { ...captainMetrics(records), ...lateWicketsByInnings(records) };
}

/**
 * The objective J8 (A4): E5's J5 terms unchanged (E2's 29 plus E5's 8 innings terms, 37) plus E3's 13 captain terms
 * (J_cap, unchanged), each scale as published in those rounds. 50 terms, no id twice (unit test).
 */
export const E7_OBJECTIVE_TERMS: readonly (readonly [string, number])[] = [...E5_OBJECTIVE_TERMS, ...V3_OBJECTIVE_TERMS];

export function objective(real: Metrics, game: Metrics): { J: number; terms: Record<string, { real: number; game: number; contribution: number }> } {
  let J = 0;
  const terms: Record<string, { real: number; game: number; contribution: number }> = {};
  for (const [id, scale] of E7_OBJECTIVE_TERMS) {
    const r = real[id]!, g = game[id]!;
    const c = Number.isFinite(g) && Number.isFinite(r) ? ((g - r) / scale) ** 2 : 1e6;
    J += c;
    terms[id] = { real: round(r, 4), game: round(g, 4), contribution: round(c, 3) };
  }
  return { J: round(J, 3), terms };
}

/**
 * The step targets (A6) and the early stop (A7). `late` moves L toward the pooled late rate of every innings; `lateI4`
 * moves the whole fourth-innings late term E4 = L + L4 toward the fourth innings' own late rate, and L4 = E4 - L.
 * Default slopes (d ln rate per 10,000 bp): 0.5 for L (it reaches about 60% of late overs, innings 2 excluded, at E5's
 * measured 0.83 for a wicket term) and 0.8 for E4.
 */
export const E7_STEP_TARGETS = {
  late: { metric: "overs81on.wicketsPer10Overs", slope: 0.5, tolerance: 0.025 },
  lateI4: { metric: "inn4.overs81on.wicketsPer10Overs", slope: 0.8, tolerance: 0.05 },
} as const;
export const E7_BOUND = 5000;
export const E7_MAX_STEPS = 6;

export type E7Fitted = { params: E7Params; metrics: Metrics; fitJ: number };
const e4Term = (p: E7Params) => p.late.wicket + p.late.wicketI4;

/** The base of the next step (A6, E1's and E5's rule): the smallest J8 so far (ties: the later); factor halves after a step that is not at or below the best. */
export function stepBase(history: readonly E7Fitted[]): { base: E7Fitted; factor: number } {
  let best = history[0]!, factor = 1;
  for (let i = 1; i < history.length; i += 1) {
    const h = history[i]!;
    if (h.fitJ <= best.fitJ) { best = h; factor = 1; } else factor /= 2;
  }
  return { base: best, factor };
}

/** Secant of ln(metric) against a term (per 10,000 bp) over the most recent pair of candidates that differ in it; null if none, or not positive and finite. */
function secant(history: readonly E7Fitted[], metric: string, term: (p: E7Params) => number): number | null {
  for (let j = history.length - 1; j >= 1; j -= 1) {
    for (let i = j - 1; i >= 0; i -= 1) {
      const a = history[i]!, b = history[j]!;
      const dx = (term(b.params) - term(a.params)) / 10000;
      if (dx === 0) continue;
      const s = (Math.log(b.metrics[metric]!) - Math.log(a.metrics[metric]!)) / dx;
      return Number.isFinite(s) && s > 0 ? s : null;
    }
  }
  return null;
}

/** The next candidate (A6): from the base, L moves toward the pooled late rate and E4 = L + L4 toward the fourth innings' late rate, by secant steps on the log of each. */
export function nextParams(real: Metrics, history: readonly E7Fitted[], name: string): E7Params {
  const { base, factor } = stepBase(history);
  const next: E7Params = JSON.parse(JSON.stringify(base.params));
  next.candidate = name;
  next.note = `${base.params.candidate} moved by the E7 Part A rule (train figures, fitting seeds), step factor ${factor}`;
  const move = (now: number, t: { metric: string; slope: number }, term: (p: E7Params) => number) => {
    const s = secant(history, t.metric, term) ?? t.slope;
    const target = now + (factor * 10000 * (Math.log(real[t.metric]!) - Math.log(base.metrics[t.metric]!))) / s;
    return Number.isFinite(target) ? target : now;
  };
  const L = clampRound(move(base.params.late.wicket, E7_STEP_TARGETS.late, (p) => p.late.wicket), -E7_BOUND, E7_BOUND, 100);
  const E4 = move(e4Term(base.params), E7_STEP_TARGETS.lateI4, e4Term);
  next.late = { wicket: L, wicketI4: clampRound(E4 - L, -E7_BOUND, E7_BOUND, 100) };
  return next;
}

/** A7: both targets within their tolerance of train (pooled late rate ±2.5%, fourth-innings late rate ±5%). */
export function allTargetsWithin(real: Metrics, game: Metrics): boolean {
  return Object.values(E7_STEP_TARGETS).every((t) => Math.abs(game[t.metric]! / real[t.metric]! - 1) <= t.tolerance);
}

/** A8: the evaluated candidate (h0 included) with the smallest J8 on the fitting seeds; ties to the earlier candidate. */
export function chooseE7(rows: readonly { candidate: string; fitJ: number }[]): string {
  if (rows.length === 0) throw new Error("E7_CHOICE_NEEDS_A_CANDIDATE");
  let best = rows[0]!;
  for (const r of rows.slice(1)) if (r.fitJ < best.fitJ) best = r;
  return best.candidate;
}

function loadTrain(path: string): Metrics {
  const file = JSON.parse(readFileSync(path, "utf8")) as RecordFile;
  assertNoHoldout(file, "train", holdoutIdsFrom());
  return e7Metrics(file.records);
}
function loadGame(path: string): Metrics {
  const file = JSON.parse(readFileSync(path, "utf8")) as RecordFile;
  assertFitFile(file, path);
  return e7Metrics(file.records);
}
function fitted(real: Metrics, pairs: readonly string[]): E7Fitted[] {
  return pairs.map((pair) => {
    const [paramsPath, recordsPath] = pair.split(":");
    const metrics = loadGame(recordsPath!);
    return { params: JSON.parse(readFileSync(paramsPath!, "utf8")) as E7Params, metrics, fitJ: objective(real, metrics).J };
  });
}
const SHOWN = [
  "overs81on.wicketsPer10Overs", "inn1.overs81on.wicketsPer10Overs", "inn2.overs81on.wicketsPer10Overs", "inn3.overs81on.wicketsPer10Overs",
  "inn4.overs81on.wicketsPer10Overs", "inn4.wicketsPer10Overs", "result.draw.rate", "chase.draw.rate",
];
const targetSummary = (real: Metrics, m: Metrics) => Object.fromEntries(SHOWN.map((id) => [id, { real: round(real[id]!, 4), game: round(m[id]!, 4), gapPct: round((m[id]! / real[id]! - 1) * 100, 1) }]));

function main() {
  const [command, ...rest] = process.argv.slice(2);
  assertTrainOnlyArgs(process.argv.slice(2));
  if (command === "objective") {
    const [train, game] = rest;
    const real = loadTrain(train!), g = loadGame(game!);
    const o = objective(real, g);
    console.log(JSON.stringify({ fitJ: o.J, allTargetsWithin: allTargetsWithin(real, g), targets: targetSummary(real, g), terms: o.terms }, null, 1));
  } else if (command === "step") {
    const [train, out, name, ...pairs] = rest;
    const real = loadTrain(train!);
    const history = fitted(real, pairs);
    const next = nextParams(real, history, name!);
    writeFileSync(out!, JSON.stringify(next, null, 1) + "\n");
    const { base, factor } = stepBase(history);
    console.log(JSON.stringify({ base: base.params.candidate, factor, history: history.map((h) => ({ candidate: h.params.candidate, fitJ: h.fitJ, late: h.params.late })), next: next.late }));
  } else if (command === "choose") {
    const [train, ...pairs] = rest;
    const real = loadTrain(train!);
    const rows = fitted(real, pairs).map((f) => ({
      candidate: f.params.candidate, fitJ: f.fitJ, late: f.params.late,
      // Reported only, not used in the choice (A8).
      captainJTrain: captainObjective(real, f.metrics).J,
      headlineWithinTrain: compareMetrics(real, f.metrics, HEADLINE_METRICS).filter((r) => r.withinTolerance === true).length,
      targets: targetSummary(real, f.metrics),
    }));
    const chosen = chooseE7(rows);
    console.log(JSON.stringify({
      rule: "E7 Part A, A8: among every evaluated candidate (h0 included), the smallest J8 (J5's 37 terms plus J_cap's 13) on the fitting seeds (corpus repeats 100 to 103, captain V5 at q4) against real train; ties to the earlier candidate. Train only.",
      chosen, lateOfChosen: rows.find((r) => r.candidate === chosen)!.late, candidates: rows,
    }, null, 1));
  } else throw new Error("usage: e7-fit.ts objective|step|choose ...");
}

if (process.argv[1] && /e7-fit\.ts$/.test(process.argv[1])) main();
