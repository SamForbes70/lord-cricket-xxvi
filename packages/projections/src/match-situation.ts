/**
 * The match situation in plain words (E4): what the game needs right now.
 * Pure and deterministic. It reads scores only; it runs no simulation and never touches the match random stream.
 * The pressure reading is a guide built from the rates and wickets on the board. It is not a win probability.
 */

/** Starting values. Design choices to tune after playtests, not calibration. */
export const MATCH_SITUATION_RULES = {
  /** Balls that must be bowled in an innings before a rate is steady enough to judge pressure or project a total. */
  minBallsForReading: 12,
  /** Wickets lost beyond this add to the pressure on a chasing side. */
  wicketsBeforePenalty: 5,
  penaltyPerWicket: 0.5,
  /** Pressure score (required rate minus current rate, plus wicket penalty): below the first is in control, above the second is under pressure. */
  inTheBalanceFrom: 0,
  underPressureFrom: 3,
} as const;

import { T20_EXPECTATION_TABLE } from "./t20-expectation-table.js";
import { T20_EXPECTATION_TABLE_CALIBRATED_T20_03 } from "./t20-expectation-table-calibrated-t20-03.js";
import { T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN } from "./t20-expectation-table-calibrated-t20-03-captain.js";
import { T20_EXPECTATION_TABLE_CALIBRATED_T20_04 } from "./t20-expectation-table-calibrated-t20-04.js";
import { T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN } from "./t20-expectation-table-calibrated-t20-04-captain.js";
import { T20_EXPECTATION_TABLE_CALIBRATED_T20_05 } from "./t20-expectation-table-calibrated-t20-05.js";
import { T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN } from "./t20-expectation-table-calibrated-t20-05-captain.js";

/**
 * ADR 051 and 054: the models whose likely total and win chance both read calibrated-t20-05's captain table. calibrated-t20-06 is
 * the same engine with the three-tier world's own named speeds; that it may share the table was measured on 159 career matches
 * (docs/pavilion/step13/T20_06_WIN_CHANCE.md).
 */
const CAPTAIN_T05_MODELS: ReadonlySet<string> = new Set([T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN.modelId, "calibrated-t20-06"]);

/** Cells with fewer innings than this fall back to every wicket band at that over. */
const MIN_CELL_INNINGS = 5;

/** A runs-still-to-come table as the generator writes it: rows[over][wicket band]. */
export interface T20ExpectationTable {
  readonly version: string;
  readonly rows: readonly (readonly { readonly n: number; readonly meanX10: number | null; readonly sdX10: number | null }[])[];
}

/**
 * Stage C slice C8 (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md): the table measured on the model a match records.
 * synthetic-alpha-01, or no model recorded (every match from before rollout step 2), reads T20_EXPECTATION_TABLE
 * exactly as before; calibrated-t20-03 reads its own table, and (ADR 048; docs/pavilion/stage-c/C6_CALIBRATED_T20_04_RELEASE.md,
 * section 5) so does calibrated-t20-04. Any other model has no measured table, so null: the game then shows no likely
 * total and no win chance rather than another model's.
 */
export function t20ExpectationTableFor(modelId: string | null | undefined): T20ExpectationTable | null {
  if (modelId === undefined || modelId === null || modelId === "synthetic-alpha-01") return T20_EXPECTATION_TABLE;
  if (modelId === T20_EXPECTATION_TABLE_CALIBRATED_T20_03.modelId) return T20_EXPECTATION_TABLE_CALIBRATED_T20_03;
  if (modelId === T20_EXPECTATION_TABLE_CALIBRATED_T20_04.modelId) return T20_EXPECTATION_TABLE_CALIBRATED_T20_04;
  if (modelId === T20_EXPECTATION_TABLE_CALIBRATED_T20_05.modelId) return T20_EXPECTATION_TABLE_CALIBRATED_T20_05; // ADR 051
  return null;
}

/**
 * Stage C slice C8B (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md, section 10): the table the likely total reads.
 * A calibrated-t20-03 match reads the table measured with the live computer captain batting
 * (LC_T20_EXPECTATION_TABLE_C03_CAPTAIN_V1), since the computer side bats under that captain; every other model reads
 * exactly what t20ExpectationTableFor gives, so synthetic-alpha-01 is unchanged.
 */
export function t20LikelyTotalTableFor(modelId: string | null | undefined): T20ExpectationTable | null {
  if (modelId === T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN.modelId) return T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN;
  // ADR 048: calibrated-t20-04 by the same rule, from its own captain table (LC_T20_EXPECTATION_TABLE_C04_CAPTAIN_V1).
  if (modelId === T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN.modelId) return T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN;
  // ADR 051: and calibrated-t20-05, from first innings under captain V9 (LC_T20_EXPECTATION_TABLE_C05_CAPTAIN_V1).
  if (modelId && CAPTAIN_T05_MODELS.has(modelId)) return T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN;
  return t20ExpectationTableFor(modelId);
}

/**
 * C8B: the table the experimental chase win chance reads. It stays t20ExpectationTableFor's table for every model before
 * calibrated-t20-05, calibrated-t20-03 included (LC_T20_EXPECTATION_TABLE_C03_V1): on the B9 evaluation the captain-based table scored
 * worse on the calibrated corpus chases (Brier 0.134 against 0.105) and was not consistently better on chases played by
 * the live computer captain (0.158 against 0.162 overall, better in one fold and worse in the other); section 10.
 *
 * ADR 051: calibrated-t20-05 is the exception and reads its captain table. Captain V9 is in every match on that model, and on
 * chases V9 played the captain table scored better in both folds (Brier 0.130 against 0.149, and 0.094 against 0.111;
 * docs/pavilion/step13/T20_05_BUILD.md). On chases the autopilot played it scored worse (0.150 against 0.086).
 */
export function t20WinChanceTableFor(modelId: string | null | undefined): T20ExpectationTable | null {
  if (modelId && CAPTAIN_T05_MODELS.has(modelId)) return T20_EXPECTATION_TABLE_CALIBRATED_T20_05_CAPTAIN;
  return t20ExpectationTableFor(modelId);
}

/**
 * Pavilion B7: the likely T20 first-innings total from the game's own model: runs so far plus the mean runs that
 * innings in the model's 100-match corpus went on to add from the same over and wicket band, interpolated within
 * the over and rounded to the nearest 5. Null before the first ball or once ten wickets are down.
 */
export function likelyT20Total(runs: number, wickets: number, legalBalls: number, table: T20ExpectationTable = T20_EXPECTATION_TABLE): number | null {
  if (wickets >= 10 || legalBalls >= 120) return runs;
  const band = wickets >= 6 ? 3 : Math.floor(wickets / 2);
  const remainingAt = (over: number): number | null => {
    if (over >= 20) return 0;
    const row = table.rows[over]!;
    const cell = row[band]!;
    if (cell.n >= MIN_CELL_INNINGS && cell.meanX10 !== null) return cell.meanX10 / 10;
    let n = 0, sumX10 = 0;
    for (const c of row) if (c.meanX10 !== null) { n += c.n; sumX10 += c.meanX10 * c.n; }
    return n >= MIN_CELL_INNINGS ? sumX10 / n / 10 : null;
  };
  const over = Math.floor(legalBalls / 6);
  const from = remainingAt(over), to = remainingAt(over + 1);
  if (from === null || to === null) return null;
  const within = (legalBalls % 6) / 6;
  return Math.round((runs + from + (to - from) * within) / 5) * 5;
}

/** Standard normal cumulative distribution (Abramowitz and Stegun 7.1.26; error below 1.5e-7). Deterministic. */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/** Mean and spread of the runs still to come from a point in a T20 innings, from the model's own table. */
function t20RemainingRuns(wickets: number, legalBalls: number, table: T20ExpectationTable): { mean: number; sd: number } | null {
  const band = wickets >= 6 ? 3 : Math.floor(wickets / 2);
  const at = (over: number): { mean: number; sd: number } | null => {
    if (over >= 20) return { mean: 0, sd: 0 };
    const row = table.rows[over]!;
    const cell = row[band]!;
    if (cell.n >= MIN_CELL_INNINGS && cell.meanX10 !== null && cell.sdX10 !== null) return { mean: cell.meanX10 / 10, sd: cell.sdX10 / 10 };
    let n = 0, mean = 0, square = 0;
    for (const c of row) if (c.meanX10 !== null && c.sdX10 !== null) {
      n += c.n; mean += (c.meanX10 / 10) * c.n; square += ((c.sdX10 / 10) ** 2 + (c.meanX10 / 10) ** 2) * c.n;
    }
    if (n < MIN_CELL_INNINGS) return null;
    mean /= n;
    return { mean, sd: Math.sqrt(Math.max(0, square / n - mean * mean)) };
  };
  const over = Math.floor(legalBalls / 6);
  const from = at(over), to = at(over + 1);
  if (!from || !to) return null;
  const within = (legalBalls % 6) / 6;
  return { mean: from.mean + (to.mean - from.mean) * within, sd: from.sd + (to.sd - from.sd) * within };
}

/**
 * Pavilion B9: the chasing side's chance of winning a T20, in percent, from the game's own model: the runs still
 * needed against the spread of runs the model's first innings went on to add from the same over and wicket band.
 * Returns 100 or 0 once the chase is decided, otherwise a multiple of 5 from 5 to 95. Null when the table has too
 * few innings at that point. It describes this synthetic model, not real cricket.
 */
export function t20ChaseWinChance(runsNeeded: number, wickets: number, legalBalls: number, table: T20ExpectationTable = T20_EXPECTATION_TABLE): number | null {
  if (runsNeeded <= 0) return 100;
  if (wickets >= 10 || legalBalls >= 120) return 0;
  const raw = t20ChaseWinChanceRaw(runsNeeded, wickets, legalBalls, table);
  if (raw === null) return null;
  // Nearest 5, and never 0 or 100 while the chase is open: on the corpus the estimate is off by up to about 14
  // points in the middle range (docs/pavilion/b9), so more precision would be false.
  return Math.min(95, Math.max(5, Math.round(raw * 20) * 5));
}

/** The unrounded chance as a probability (0 to 1), or null where the table is too thin. Used by the evaluation script. */
export function t20ChaseWinChanceRaw(runsNeeded: number, wickets: number, legalBalls: number, table: T20ExpectationTable = T20_EXPECTATION_TABLE): number | null {
  if (runsNeeded <= 0) return 1;
  if (wickets >= 10 || legalBalls >= 120) return 0;
  const remaining = t20RemainingRuns(wickets, legalBalls, table);
  if (!remaining) return null;
  // Needing r runs means scoring at least r: the continuity correction takes the half run below.
  return remaining.sd > 0 ? 1 - normalCdf((runsNeeded - 0.5 - remaining.mean) / remaining.sd) : remaining.mean >= runsNeeded ? 1 : 0;
}

export type PressureLevel = "IN_CONTROL" | "IN_THE_BALANCE" | "UNDER_PRESSURE";

export interface MatchSituationInput {
  format: "T20" | "ODI" | "RED_BALL";
  runs: number;
  wickets: number;
  legalBalls: number;
  targetToWin: number | null;
  /** Score and ball count when the last wicket fell, or null when no wicket has fallen or it is not known. */
  lastWicket: { runs: number; legalBalls: number } | null;
  /** True when the fall-of-wickets record accounts for every wicket, so a partnership can be stated honestly. */
  partnershipKnown: boolean;
  matchComplete: boolean;
  /** Legal balls this innings has, when a moment has made it shorter than the format's (ADR 052). */
  ballLimit?: number | null;
  /**
   * C8: the model the match's own setup records. Absent or null means synthetic-alpha-01 (every match from before
   * rollout step 2), read exactly as before. A T20 likely total reads that model's table (t20LikelyTotalTableFor, C8B).
   */
  modelId?: string | null;
}

export interface MatchSituation {
  kind: "FIRST_INNINGS" | "CHASE";
  currentRateX100: number | null;
  projectedTotal: number | null;
  partnership: { runs: number; balls: number } | null;
  runsNeeded: number | null;
  ballsLeft: number;
  wicketsInHand: number;
  requiredRateX100: number | null;
  pressure: { level: PressureLevel; label: string } | null;
  /** The equation or the innings state as one sentence. */
  headline: string;
  /** Supporting facts, each a short phrase. */
  facts: string[];
}

const PRESSURE_LABEL: Record<PressureLevel, string> = { IN_CONTROL: "In control", IN_THE_BALANCE: "In the balance", UNDER_PRESSURE: "Under pressure" };
const rate = (x100: number) => (x100 / 100).toFixed(2);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** C8: the T20 likely total from the table of the match's own model, or null when that model has no measured table. */
function t20LikelyTotalFor(input: MatchSituationInput): number | null {
  const table = t20LikelyTotalTableFor(input.modelId);
  // The tables know innings of 120 balls, so a shorter one is read at the same number of balls left.
  return table ? likelyT20Total(input.runs, input.wickets, input.legalBalls + 120 - (input.ballLimit ?? 120), table) : null;
}

export function matchSituation(input: MatchSituationInput): MatchSituation | null {
  if (input.format === "RED_BALL" || input.matchComplete) return null;
  const inningsBalls = input.ballLimit ?? (input.format === "ODI" ? 300 : 120);
  const ballsLeft = Math.max(0, inningsBalls - input.legalBalls);
  const wicketsInHand = Math.max(0, 10 - input.wickets);
  const steady = input.legalBalls >= MATCH_SITUATION_RULES.minBallsForReading;
  const currentRateX100 = input.legalBalls > 0 ? Math.round((input.runs * 600) / input.legalBalls) : null;
  const partnership = input.partnershipKnown
    ? { runs: input.runs - (input.lastWicket?.runs ?? 0), balls: input.legalBalls - (input.lastWicket?.legalBalls ?? 0) }
    : null;
  const facts: string[] = [];
  if (currentRateX100 !== null) facts.push(`Run rate ${rate(currentRateX100)}`);

  if (input.targetToWin === null) {
    // T20 reads the model's own scoring; a one-day innings still reads the current rate, and says so.
    const projectedTotal = !steady || wicketsInHand === 0 ? null
      : input.format === "T20" ? t20LikelyTotalFor(input)
      : Math.round((input.runs * inningsBalls) / input.legalBalls);
    if (projectedTotal !== null) facts.push(input.format === "T20" ? `Likely total about ${projectedTotal}` : `On course for ${projectedTotal} at this rate`);
    if (partnership && partnership.balls > 0) facts.push(`Partnership ${partnership.runs} from ${plural(partnership.balls, "ball")}`);
    return {
      kind: "FIRST_INNINGS", currentRateX100, projectedTotal, partnership, runsNeeded: null, ballsLeft, wicketsInHand, requiredRateX100: null, pressure: null,
      headline: `${plural(ballsLeft, "ball")} left, ${plural(wicketsInHand, "wicket")} in hand.`,
      facts,
    };
  }

  const runsNeeded = Math.max(0, input.targetToWin - input.runs);
  const requiredRateX100 = ballsLeft > 0 ? Math.round((runsNeeded * 600) / ballsLeft) : null;
  if (requiredRateX100 !== null) facts.unshift(`Required rate ${rate(requiredRateX100)}`);
  if (partnership && partnership.balls > 0) facts.push(`Partnership ${partnership.runs} from ${plural(partnership.balls, "ball")}`);
  let pressure: MatchSituation["pressure"] = null;
  if (steady && requiredRateX100 !== null && currentRateX100 !== null && runsNeeded > 0) {
    const penalty = Math.max(0, input.wickets - MATCH_SITUATION_RULES.wicketsBeforePenalty) * MATCH_SITUATION_RULES.penaltyPerWicket;
    const score = (requiredRateX100 - currentRateX100) / 100 + penalty;
    const level: PressureLevel = score < MATCH_SITUATION_RULES.inTheBalanceFrom ? "IN_CONTROL" : score > MATCH_SITUATION_RULES.underPressureFrom ? "UNDER_PRESSURE" : "IN_THE_BALANCE";
    pressure = { level, label: PRESSURE_LABEL[level] };
  }
  return {
    kind: "CHASE", currentRateX100, projectedTotal: null, partnership, runsNeeded, ballsLeft, wicketsInHand, requiredRateX100, pressure,
    headline: `${runsNeeded} needed from ${plural(ballsLeft, "ball")}, ${plural(wicketsInHand, "wicket")} in hand.`,
    facts,
  };
}
