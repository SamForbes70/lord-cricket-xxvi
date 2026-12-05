/**
 * Stage E research slice E5 (the fifth registered red-ball round, a model refit): the seeds, the fitting objective J5,
 * the mechanical fitting step, the stop rule and the train-only choice for `calibrated-red-ball-03`
 * (docs/pavilion/stage-e/E5_RED_BALL_ROUND_5.md, Part A, registered before any E5 candidate was run).
 *
 * RESEARCH ONLY. Reads the real TRAIN record file only (a path naming validation or the holdout is refused, and
 * `assertNoHoldout` runs with split "train"), so nothing in the fit or the choice can see validation. Writes candidate
 * parameter files. Nothing here touches the game.
 *
 *   node --import tsx scripts/stage-e/e5-fit.ts objective <real-train.json> <game-records.json>
 *   node --import tsx scripts/stage-e/e5-fit.ts step <real-train.json> <out-params.json> <name> <params.json>:<game-records.json>...
 *   node --import tsx scripts/stage-e/e5-fit.ts choose <real-train.json> <params.json>:<game-records.json>...
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "./e1-analyse.js";
import { clampRound, E2_OBJECTIVE_TERMS } from "./e2-fit.js";
import { captainMetrics, captainObjective } from "./e3-captain.js";
import { compareMetrics, HEADLINE_METRICS, round, type Metrics } from "./red-ball-metrics.js";
import { E5_INNINGS, type E5Innings, type E5Params } from "./e5-candidate.js";
import { EARLIER_ROUND_REPEATS as E4_EARLIER, E4_MEASUREMENT_REPEATS, E4_SMOKE_REPEAT, E4_TUNING_REPEATS } from "./e4-captain.js";

/** Corpus repeats that earlier red-ball rounds (E1 to E4) played game records on. */
export const E5_EARLIER_ROUND_REPEATS: readonly number[] = [...E4_EARLIER, ...E4_TUNING_REPEATS, ...E4_MEASUREMENT_REPEATS, E4_SMOKE_REPEAT].sort((a, b) => a - b);
/** E5's fresh seeds (Part A, A6). None is in `E5_EARLIER_ROUND_REPEATS` (unit test). */
export const E5_FIT_REPEATS: readonly number[] = [50, 51, 52, 53];
export const E5_MEASUREMENT_REPEATS: readonly number[] = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69];
export const E5_SMOKE_REPEAT = 96;
/** The fitting driver (A1): captain V4 at E4's chosen point p5, both sides. */
export const E5_FIT_DRIVER = "captain-v4:p5" as const;

/**
 * The registered choice (Part A, A8), committed before any measurement arm: g1 (innings 1: wicket -1,200, scoring
 * +1,700; innings 4: wicket +1,400, scoring -1,000), the smallest J5 on the fitting seeds against real train
 * (docs/pavilion/stage-e/fit-e5/choice.json). `calibrated-red-ball-03` (f7) means fit-e5/g1-pack.json.
 */
export const E5_CHOSEN_CANDIDATE: string | null = "g1";

/**
 * The innings terms added to E2's 29 (A4): wickets per 10 overs and run rate of each innings 1 to 4, each scale the
 * half-width of the real train split's match-bootstrap 95% interval (E2's bootstrap, 200 replicates, seed 20261204, as
 * published in docs/pavilion/stage-e/e4-analysis.json), rounded to three places.
 */
export const E5_INNINGS_TERMS: readonly (readonly [string, number])[] = [
  ["inn1.wicketsPer10Overs", 0.034], ["inn2.wicketsPer10Overs", 0.037], ["inn3.wicketsPer10Overs", 0.045], ["inn4.wicketsPer10Overs", 0.049],
  ["inn1.runRate", 0.055], ["inn2.runRate", 0.048], ["inn3.runRate", 0.065], ["inn4.runRate", 0.086],
];
export const E5_OBJECTIVE_TERMS: readonly (readonly [string, number])[] = [...E2_OBJECTIVE_TERMS, ...E5_INNINGS_TERMS];

export function objective(real: Metrics, game: Metrics): { J: number; terms: Record<string, { real: number; game: number; contribution: number }> } {
  let J = 0;
  const terms: Record<string, { real: number; game: number; contribution: number }> = {};
  for (const [id, scale] of E5_OBJECTIVE_TERMS) {
    const r = real[id]!, g = game[id]!;
    const c = Number.isFinite(g) ? ((g - r) / scale) ** 2 : 1e6;
    J += c;
    terms[id] = { real: round(r, 4), game: round(g, 4), contribution: round(c, 3) };
  }
  return { J: round(J, 3), terms };
}

/** The step targets (A6) and the early stop (A7): each moved value's own innings metric. */
export const E5_STEP_TARGETS: readonly { innings: E5Innings; param: "wicket" | "scoring"; metric: string; slope: number }[] = [
  { innings: "I1", param: "wicket", metric: "inn1.wicketsPer10Overs", slope: 1.0 },
  { innings: "I1", param: "scoring", metric: "inn1.runRate", slope: 0.5 },
  { innings: "I4", param: "wicket", metric: "inn4.wicketsPer10Overs", slope: 1.0 },
  { innings: "I4", param: "scoring", metric: "inn4.runRate", slope: 0.5 },
];
export const E5_BOUND = 10000;
export const E5_MAX_STEPS = 6;

export type E5Fitted = { params: E5Params; metrics: Metrics; fitJ: number };

/** The base of the next step (A6, E1's rule): the smallest J5 so far (ties: the later); factor halves after a step that is not at or below the best. */
export function stepBase(history: readonly E5Fitted[]): { base: E5Fitted; factor: number } {
  let best = history[0]!, factor = 1;
  for (let i = 1; i < history.length; i += 1) {
    const h = history[i]!;
    if (h.fitJ <= best.fitJ) { best = h; factor = 1; } else factor /= 2;
  }
  return { base: best, factor };
}

/** The next candidate (A6): from the base, each innings value moves toward its own target by a secant step on the log of the metric. */
export function nextParams(real: Metrics, history: readonly E5Fitted[], name: string): E5Params {
  const { base, factor } = stepBase(history);
  const next: E5Params = JSON.parse(JSON.stringify(base.params));
  next.candidate = name;
  next.note = `${base.params.candidate} moved by the E5 Part A rule (train figures, fitting seeds), step factor ${factor}`;
  for (const t of E5_STEP_TARGETS) {
    const f = (m: Metrics) => Math.log(m[t.metric]!);
    let slope: number | null = null;
    outer: for (let j = history.length - 1; j >= 1; j -= 1) {
      for (let i = j - 1; i >= 0; i -= 1) {
        const a = history[i]!, b = history[j]!;
        const dx = (b.params.innings[t.innings][t.param] - a.params.innings[t.innings][t.param]) / 10000;
        if (dx === 0) continue;
        const s = (f(b.metrics) - f(a.metrics)) / dx;
        slope = Number.isFinite(s) && s > 0 ? s : null;
        break outer;
      }
    }
    // The wicket term raises wickets and the scoring term raises the run rate, so both slopes are positive.
    const now = base.params.innings[t.innings][t.param];
    const target = now + (factor * 10000 * (f(real) - f(base.metrics))) / (slope ?? t.slope);
    next.innings[t.innings][t.param] = Number.isFinite(target) ? clampRound(target, -E5_BOUND, E5_BOUND, 100) : now;
  }
  return next;
}

export function allTargetsWithin(real: Metrics, game: Metrics, tolerance = 0.025): boolean {
  return E5_STEP_TARGETS.every((t) => Math.abs(game[t.metric]! / real[t.metric]! - 1) <= tolerance);
}

/** A8: the evaluated candidate (g0 included) with the smallest J5 on the fitting seeds; ties to the earlier candidate. */
export function chooseE5(rows: readonly { candidate: string; fitJ: number }[]): string {
  if (rows.length === 0) throw new Error("E5_CHOICE_NEEDS_A_CANDIDATE");
  let best = rows[0]!;
  for (const r of rows.slice(1)) if (r.fitJ < best.fitJ) best = r;
  return best.candidate;
}

function refuse(args: readonly string[]) {
  if (args.some((a) => a.includes("holdout") || a.includes("validation"))) throw new Error("HOLDOUT_REFUSED: the E5 fit reads the train split only");
}
function loadTrain(path: string): Metrics {
  const file = JSON.parse(readFileSync(path, "utf8")) as RecordFile;
  assertNoHoldout(file, "train", holdoutIdsFrom());
  return captainMetrics(file.records);
}
const loadGame = (f: string) => captainMetrics((JSON.parse(readFileSync(f, "utf8")) as RecordFile).records);
function fitted(real: Metrics, pairs: readonly string[]): E5Fitted[] {
  return pairs.map((pair) => {
    const [paramsPath, recordsPath] = pair.split(":");
    const metrics = loadGame(recordsPath!);
    return { params: JSON.parse(readFileSync(paramsPath!, "utf8")) as E5Params, metrics, fitJ: objective(real, metrics).J };
  });
}
const inningsSummary = (real: Metrics, m: Metrics) => Object.fromEntries(E5_INNINGS_TERMS.map(([id]) => [id, { real: round(real[id]!, 4), game: round(m[id]!, 4), gapPct: round((m[id]! / real[id]! - 1) * 100, 1) }]));

function main() {
  const [command, ...rest] = process.argv.slice(2);
  refuse(rest);
  if (command === "objective") {
    const [train, game] = rest;
    const real = loadTrain(train!), g = loadGame(game!);
    const o = objective(real, g);
    console.log(JSON.stringify({ fitJ: o.J, allTargetsWithin2_5pct: allTargetsWithin(real, g), innings: inningsSummary(real, g), terms: o.terms }, null, 1));
  } else if (command === "step") {
    const [train, out, name, ...pairs] = rest;
    const real = loadTrain(train!);
    const history = fitted(real, pairs);
    const next = nextParams(real, history, name!);
    writeFileSync(out!, JSON.stringify(next, null, 1) + "\n");
    const { base, factor } = stepBase(history);
    console.log(JSON.stringify({ base: base.params.candidate, factor, history: history.map((h) => ({ candidate: h.params.candidate, fitJ: h.fitJ })), next: next.innings }));
  } else if (command === "choose") {
    const [train, ...pairs] = rest;
    const real = loadTrain(train!);
    const rows = fitted(real, pairs).map((f) => ({
      candidate: f.params.candidate, fitJ: f.fitJ, innings: f.params.innings,
      // Reported only, not used in the choice (A8).
      captainJTrain: captainObjective(real, f.metrics).J,
      headlineWithinTrain: compareMetrics(real, f.metrics, HEADLINE_METRICS).filter((r) => r.withinTolerance === true).length,
      inningsMetrics: inningsSummary(real, f.metrics),
    }));
    const chosen = chooseE5(rows);
    console.log(JSON.stringify({
      rule: "E5 Part A, A8: among every evaluated candidate (g0 included), the smallest J5 on the fitting seeds (corpus repeats 50 to 53, captain V4 at p5) against real train; ties to the earlier candidate. Train only.",
      chosen, inningsOfChosen: E5_INNINGS.map((i) => [i, rows.find((r) => r.candidate === chosen)!.innings[i]]), candidates: rows,
    }, null, 1));
  } else throw new Error("usage: e5-fit.ts objective|step|choose ...");
}

if (process.argv[1] && /e5-fit\.ts$/.test(process.argv[1])) main();
