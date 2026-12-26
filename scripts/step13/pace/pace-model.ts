/**
 * Bowling speed and stamina trial (phase 2a; docs/pavilion/step13/PACE_TRIAL.md): the candidate T20 model
 * `calibrated-t20-05-c1`.
 *
 * RESEARCH ONLY. Nothing in the game imports this file. The engine, generator, draw registry, random stream, model
 * registry, probability packs, conditions policy and every saved format are unchanged, and the candidate is not
 * registered, so no game path can name it.
 *
 * The candidate is `calibrated-t20-04` (its research form, which the release test shows is the same ball for ball) plus:
 *  - stamina: what a ball costs by its speed and the bowler's stamina rating, and what rest gives back. It takes the
 *    place of LC_T20_CONDITIONS_V1's fatigue: the generator's existing tiredness terms read 10,000 less stamina;
 *  - speed on the batter: additive basis-point terms (feature 10,000) folded into a copy of the tactics component's
 *    contact and run rows, which the generator already applies by executed length. The ball's speed depends on the
 *    length bowled, so each row gets the terms of the speed the ball would have at that length. Every term goes through the
 *    integer probability service on existing categories. No draw is added, removed or reordered.
 *
 * DESIGN CHOICES, NOT FITTED: the project has no recorded ball speeds. Pure and deterministic; integers throughout.
 */
import { ballSpeed, FEARSOME_SPEED, type BowlingEffortLevel, type BowlingSpeedRange, type ExecutedLength } from "@lcxxvi/data/bowling-speed";
import { componentsFor, candidate, type Candidate } from "../../stage-c/t2004/t2004-model.js";
import type { ResearchComponents } from "../../stage-d/odi-research-generator.js";

export const PACE_CANDIDATE_ID = "calibrated-t20-05-c1" as const;
/** The trial's conditions, beside `LC_T20_CONDITIONS_V1`, which is unchanged. */
export const PACE_CONDITIONS_ID = "LC_T20_CONDITIONS_V2_TRIAL" as const;

/** `calibrated-t20-04` as the research harness plays it (round 4's final candidate; tests/unit/calibrated-t20-04-release.test.ts). */
export const BASE_T20_04: Candidate = candidate({
  field: "02", predictabilityK: 1400, predictabilityScope: "spell", predictabilityCap: 5, offS: 3000, offB: 2000, offRunBp: 1500, legTerms: true, refit: {},
});

/** The owner's bound on every new effect: speed and effort together at most 0.7 logit. */
export const PACE_TERM_BOUND_BP = 7000;

export type PaceModel = Readonly<{
  /** Stamina cost of one ball in basis points for a stamina rating of 50, by speed (tenths of a km/h); straight lines between. */
  costBySpeed: readonly (readonly [number, number])[];
  /** Flat out costs at least this many times (in hundredths) what the bowler's usual ball costs, but no more than a ball at 160 for that. */
  flatOutTimesHundredths: number;
  /** Given back for each completed over in the field not bowled, and at the innings change. */
  restPerOverBp: number;
  restAtInningsBp: number;
  /** At a stamina rating of 50, what one over with a ball at 160 takes off the bowler for the rest of the match, however long they rest. */
  lastingFirstBp: number;
  /** How much more each further one takes than the one before it. */
  lastingGrowthBp: number;
  /** Below this Flat out is not offered. */
  flatOutFloorBp: number;
  /** From 145.0 to 159.9 km/h: straight lines from nothing at 145, through the value at 150 (misses and edges only), to the value at 160. */
  quick: Readonly<{ missEdgeAt150Bp: number; missEdgeBp: number; fourBp: number }>;
  /** At 160.0 and above. 4,055 bp is an odds ratio of 1.5. */
  fearsome: Readonly<{ missEdgeBp: number; fourBp: number }>;
  /** Added to calibrated-t20-04's effort terms on a miss or an edge, and on a four or six (feature +1 flat out, -1 Conserve). */
  effort: Readonly<{ missEdgeBp: number; boundaryBp: number }>;
  /** Taken off a miss and an edge for a bowler with no stamina left, in a straight line from nothing at 100%. */
  tiredMissEdgeBp: number;
}>;

/** The design's starting values (BOWLING_SPEED_AND_STAMINA_DESIGN.md sections 4 and 6). */
export const PACE_START: PaceModel = Object.freeze({
  costBySpeed: Object.freeze([[900, 35], [1250, 60], [1380, 90], [1450, 120], [1500, 180], [1550, 260], [1600, 450], [1620, 600]] as const),
  flatOutTimesHundredths: 100, restPerOverBp: 300, restAtInningsBp: 2500, lastingFirstBp: 0, lastingGrowthBp: 0, flatOutFloorBp: 2000,
  quick: Object.freeze({ missEdgeAt150Bp: 333, missEdgeBp: 1000, fourBp: 500 }),
  fearsome: Object.freeze({ missEdgeBp: 4055, fourBp: 1500 }),
  effort: Object.freeze({ missEdgeBp: 0, boundaryBp: 0 }),
  tiredMissEdgeBp: 0,
});

/** The first trial's values, tuned on repeats 100 to 199 (docs/pavilion/step13/PACE_TRIAL.md gives each round's reason). */
export const PACE_C1: PaceModel = Object.freeze({
  ...PACE_START, flatOutTimesHundredths: 500, lastingFirstBp: 3600, lastingGrowthBp: 0,
  quick: Object.freeze({ missEdgeAt150Bp: 3000, missEdgeBp: 3600, fourBp: 0 }), fearsome: Object.freeze({ missEdgeBp: 4055, fourBp: 0 }),
  effort: Object.freeze({ missEdgeBp: 1900, boundaryBp: -1000 }), tiredMissEdgeBp: 4000,
});

/**
 * The second trial's values (PACE_TRIAL_2.md; owner item 302, a trial only). An average bowler has about half left after two
 * overs at 160. Each further over at 160 costs more, so a very fit bowler (85) is too tired to reach 160 after three.
 */
export const PACE_C2: PaceModel = Object.freeze({ ...PACE_C1, lastingFirstBp: 1500, lastingGrowthBp: 2050 });

const divRound = (n: number, d: number) => Math.floor((2 * n + d) / (2 * d));

function costAt(m: PaceModel, speed: number): number {
  const table = m.costBySpeed, last = table[table.length - 1]!;
  let base = speed <= table[0]![0] ? table[0]![1] : last[1];
  for (let i = 1; i < table.length; i += 1) {
    const [x0, y0] = table[i - 1]!, [x1, y1] = table[i]!;
    if (speed > x0 && speed <= x1) base = y0 + divRound((y1 - y0) * (speed - x0), x1 - x0);
  }
  return base;
}
/** What one ball takes from a bowler with this stamina rating, in basis points. */
export function staminaCost(m: PaceModel, b: Readonly<{ speed: number; effort: BowlingEffortLevel; range: BowlingSpeedRange }>, staminaRating: number): number {
  const flatOut = b.effort === "MAXIMUM" ? Math.min(divRound(costAt(m, b.range.normal) * m.flatOutTimesHundredths, 100), costAt(m, FEARSOME_SPEED)) : 0;
  return divRound(Math.max(costAt(m, b.speed), flatOut) * (150 - staminaRating), 100);
}

/** Stamina now, and the most that rest can bring each player back to in this match. */
export type StaminaState = Readonly<{ bp: Readonly<Record<string, number>>; ceiling: Readonly<Record<string, number>>;
  /** Overs with a ball at 160 so far. */
  fearsomeOvers: Readonly<Record<string, number>> }>;
export const freshStamina = (playerIds: readonly string[]): StaminaState => {
  const full = Object.fromEntries(playerIds.map((id) => [id, 10000]));
  return { bp: full, ceiling: full, fearsomeOvers: Object.fromEntries(playerIds.map((id) => [id, 0])) };
};
const rest = (s: StaminaState, ids: readonly string[], bp: number): StaminaState =>
  ({ ...s, bp: { ...s.bp, ...Object.fromEntries(ids.map((id) => [id, Math.max(s.bp[id]!, Math.min(s.ceiling[id]!, s.bp[id]! + bp))])) } });
export const afterBall = (m: PaceModel, s: StaminaState, bowlerId: string, ball: Parameters<typeof staminaCost>[1], staminaRating: number): StaminaState =>
  ({ ...s, bp: { ...s.bp, [bowlerId]: Math.max(0, s.bp[bowlerId]! - staminaCost(m, ball, staminaRating)) } });
/** What a bowler's next over with a ball at 160 takes off them for the rest of the match, after `before` such overs. */
export const lastingCost = (m: PaceModel, staminaRating: number, before: number): number =>
  divRound((m.lastingFirstBp + before * m.lastingGrowthBp) * (150 - staminaRating), 100);
/** A completed over: its bowler, if they reached 160, cannot get all of it back in this match, and every other fielder rests. */
export function afterOver(m: PaceModel, s: StaminaState, fieldingIds: readonly string[], bowlerId: string, reached160: boolean, staminaRating: number): StaminaState {
  const ceiling = reached160 ? Math.max(0, s.ceiling[bowlerId]! - lastingCost(m, staminaRating, s.fearsomeOvers[bowlerId]!)) : s.ceiling[bowlerId]!;
  const spent = { bp: { ...s.bp, [bowlerId]: Math.min(ceiling, s.bp[bowlerId]!) }, ceiling: { ...s.ceiling, [bowlerId]: ceiling },
    fearsomeOvers: { ...s.fearsomeOvers, [bowlerId]: s.fearsomeOvers[bowlerId]! + (reached160 ? 1 : 0) } };
  return rest(spent, fieldingIds.filter((id) => id !== bowlerId), m.restPerOverBp);
}
export const afterInnings = (m: PaceModel, s: StaminaState): StaminaState => rest(s, Object.keys(s.bp), m.restAtInningsBp);

/** What the other side sees: never the figure, which would give the hidden stamina rating away. */
export type StaminaLabel = "FRESH" | "TIRING" | "NEARLY_SPENT";
export const staminaLabel = (staminaBp: number): StaminaLabel => (staminaBp >= 6500 ? "FRESH" : staminaBp >= 3500 ? "TIRING" : "NEARLY_SPENT");

/** The effort in force: Flat out below the floor is bowled at Normal. */
export const effortInForce = (m: PaceModel, effort: BowlingEffortLevel, staminaBp: number): BowlingEffortLevel =>
  effort === "MAXIMUM" && staminaBp < m.flatOutFloorBp ? "NORMAL" : effort;

/** How much of the speed effect a batter feels, in percent: 100 at a rating of 50 against pace, 40 at 80, at most 160. */
export const fearPercent = (vsPaceRating: number): number => Math.max(20, Math.min(160, 200 - 2 * vsPaceRating));

/** `calibrated-t20-04`'s own effort term on a miss, an edge, a four or a six (the tactics component's four values are equal). */
const BASE_EFFORT_BP = 1000;
export type SpeedTerms = Readonly<{ missEdgeBp: number; fourBp: number }>;
/** The speed terms of one ball, before any effort term, held so that speed and effort together stay in the bound. */
export function speedTerms(m: PaceModel, speed: number, vsPaceRating: number, effort: BowlingEffortLevel): SpeedTerms {
  if (speed <= 1450) return { missEdgeBp: 0, fourBp: 0 };
  const at = speed >= FEARSOME_SPEED ? m.fearsome
    : { missEdgeBp: speed <= 1500 ? divRound(m.quick.missEdgeAt150Bp * (speed - 1450), 50)
      : m.quick.missEdgeAt150Bp + divRound((m.quick.missEdgeBp - m.quick.missEdgeAt150Bp) * (speed - 1500), 100), fourBp: divRound(m.quick.fourBp * (speed - 1450), 150) };
  const effortUnits = effort === "MAXIMUM" ? 1 : 0;
  const room = (own: number) => PACE_TERM_BOUND_BP - effortUnits * Math.max(0, BASE_EFFORT_BP + own);
  return {
    missEdgeBp: Math.min(room(m.effort.missEdgeBp), divRound(at.missEdgeBp * fearPercent(vsPaceRating), 100)),
    fourBp: Math.min(room(m.effort.boundaryBp), at.fourBp),
  };
}

/** What tiredness takes off a miss and an edge. */
export const tiredTerm = (m: PaceModel, staminaBp: number): number => -divRound(m.tiredMissEdgeBp * (10000 - staminaBp), 10000);

const EXECUTED: readonly ExecutedLength[] = ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"];
export type PaceBall = Readonly<{
  range: BowlingSpeedRange; staminaBp: number; matchId: string; attemptOrdinal: number; bowlerId: string;
  effort: BowlingEffortLevel; vsPaceRating: number;
  line: "OFF" | "STUMPS" | "LEG"; intendedLength: "YORKER" | "FULL" | "GOOD" | "SHORT"; repeatedLengthBalls: number;
  /** Ball choice trial only: a slower or quicker ball, in tenths of a km/h. Absent: no change. */
  speedShift?: number;
}>;
export const speedAt = (b: PaceBall, executedLength: ExecutedLength | null): number =>
  ballSpeed({ range: b.range, effort: b.effort, executedLength, matchId: b.matchId, attemptOrdinal: b.attemptOrdinal, bowlerId: b.bowlerId, staminaBp: b.staminaBp }) + (b.speedShift ?? 0);

type Mutable = { length: { contact: Record<string, Record<string, number>>; runs: Record<string, Record<string, number>> }; effort: { contact: Record<string, number>; runs: Record<string, number> } };
const cache = new Map<string, ResearchComponents>();
/** The components one ball is generated with. The registered packs are frozen and never changed: only copies are edited. */
export function paceComponents(m: PaceModel, b: PaceBall): ResearchComponents {
  const base = componentsFor(BASE_T20_04, b.line, b.intendedLength, b.repeatedLengthBalls);
  const pace = b.range.speedClass !== "SPIN";
  const terms = EXECUTED.map((length) => (pace ? speedTerms(m, speedAt(b, length), b.vsPaceRating, b.effort) : { missEdgeBp: 0, fourBp: 0 }));
  const tired = tiredTerm(m, b.staminaBp);
  const effort = pace && b.effort !== "NORMAL" && (m.effort.missEdgeBp !== 0 || m.effort.boundaryBp !== 0);
  if (!effort && tired === 0 && terms.every((t) => t.missEdgeBp === 0 && t.fourBp === 0)) return base;
  const n = Math.min(b.repeatedLengthBalls, 5);
  const key = JSON.stringify([b.line, b.intendedLength, n, effort, m.effort, tired, terms.map((t) => [t.missEdgeBp, t.fourBp])]);
  const hit = cache.get(key);
  if (hit) return hit;
  const tactics = JSON.parse(JSON.stringify(base.tactics)) as Mutable;
  EXECUTED.forEach((length, i) => {
    const contact = tactics.length.contact[length]!, runs = tactics.length.runs[length]!, t = terms[i]!;
    contact.MISS! += t.missEdgeBp + tired; contact.EDGE! += t.missEdgeBp + tired; runs["4"]! += t.fourBp;
  });
  if (effort) {
    tactics.effort.contact.MISS! += m.effort.missEdgeBp; tactics.effort.contact.EDGE! += m.effort.missEdgeBp;
    tactics.effort.runs["4"]! += m.effort.boundaryBp; tactics.effort.runs["6"]! += m.effort.boundaryBp;
  }
  const out = { ...base, tactics: tactics as unknown as NonNullable<ResearchComponents["tactics"]> };
  if (cache.size > 20000) cache.clear();
  cache.set(key, out);
  return out;
}
