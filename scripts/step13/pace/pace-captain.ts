/**
 * Bowling speed and stamina trial: the candidate computer captain (design section 7), for watched play (asked before every
 * ball) and unwatched play (one plan an over). RESEARCH ONLY; nothing in the game imports this file.
 *
 * It is today's captain V6 (or, unwatched, the career's fixture captain V3) with speed and stamina added:
 *  - the fastest bowler opens;
 *  - Flat out is kept for a few moments: one over with the new ball, a new batter, a tail-ender and overs 16 to 20.
 *    Before the death it must leave 45%, and at the death enough for the bowler's next over, if they have one;
 *  - a pace bowler below 35% is rested while anyone else can bowl, never leaving overs that cannot be bowled;
 *  - batting, it attacks a step less against a bowler seen to reach 160 and a step more against one who is nearly spent.
 *
 * Public facts only. About its own bowlers it knows what any captain does: exact stamina and ratings. About the other
 * side's it is given only `OpposingBowlerView`: ball speeds already bowled and the Fresh, Tiring or Nearly spent label.
 * Pure and deterministic: no seed, no draw, no future ball.
 */
import { feasibleBowlerChoice, type T20BowlingEffort } from "@lcxxvi/ai";
import { FEARSOME_SPEED, type BowlingSpeedRange } from "@lcxxvi/data/bowling-speed";
import { lastingCost, staminaCost, type PaceModel, type StaminaLabel } from "./pace-model.js";

export const PACE_CAPTAIN_ID = "LC_T20_TACTICAL_CAPTAIN_V8_TRIAL" as const;
export const PACE_FIXTURE_CAPTAIN_ID = "LC_FIXTURE_CAPTAIN_V4_TRIAL" as const;

/** One of the captain's own bowlers. */
export type OwnBowlerView = Readonly<{ playerId: string; range: BowlingSpeedRange; staminaBp: number; staminaRating: number; oversLeft: number;
  /** Finished overs in which they reached 160, and whether they have in this one. */
  fearsomeOvers: number; fearsomeNow: boolean }>;
export type OpposingBowlerView = Readonly<{ label: StaminaLabel; /** The fastest ball of the bowler's last over and this one. */ fastestRecent: number | null }>;

export const REST_BELOW_BP = 3500;
export const KEEP_FOR_DEATH_BP = 4500;
const NEW_BATTER_BALLS = 6;
const DEATH_FROM_BALL = 90;

const isPace = (b: OwnBowlerView) => b.range.speedClass !== "SPIN";
export const needsRest = (b: OwnBowlerView): boolean => isPace(b) && b.staminaBp < REST_BELOW_BP;

/**
 * The tiredness the base captain is shown when it picks a bowler. It takes off a rating point for every 0.9% of tiredness,
 * a rate set when bowlers lost a few percent in a match. A bowler at 65% is only a little worse, so it is shown a fifth of
 * the tiredness, and a pace bowler who needs rest as spent.
 */
export const shownFatigue = (b: OwnBowlerView): number => (needsRest(b) ? 10000 : Math.floor((10000 - b.staminaBp) / 5));

/** The bowler for the next over: the base captain's choice, made with tired pace bowlers last, except that the fastest opens. */
export function paceBowlerChoice(input: Readonly<{ legalBalls: number; candidates: readonly OwnBowlerView[]; baseChoice: string }>): string {
  const { candidates, baseChoice } = input;
  if (input.legalBalls > 0) return baseChoice;
  const overs = candidates.map((c) => ({ playerId: c.playerId, oversLeft: c.oversLeft }));
  const fastest = candidates.filter(isPace).sort((a, b) => b.range.best - a.range.best || (a.playerId < b.playerId ? -1 : 1))[0];
  return feasibleBowlerChoice([...(fastest ? [fastest.playerId] : []), baseChoice], 20, overs, null) ?? baseChoice;
}

export type EffortView = Readonly<{
  bowler: OwnBowlerView;
  legalBalls: number;
  wicketsLost: number;
  strikerBallsFaced: number;
  strikerIsTail: boolean;
  /** The base captain's effort for this ball or over. */
  planned: T20BowlingEffort;
}>;

/** The effort for the next ball (or, unwatched, the over). */
export function paceEffort(m: PaceModel, v: EffortView): T20BowlingEffort {
  const { bowler } = v;
  if (!isPace(bowler)) return v.planned;
  const ballsLeft = 6 - (v.legalBalls % 6);
  const spent = ballsLeft * staminaCost(m, { speed: bowler.range.best - 15, effort: "MAXIMUM", range: bowler.range }, bowler.staminaRating);
  const reaches160 = bowler.range.best >= FEARSOME_SPEED;
  const flatOutLeaves = bowler.staminaBp - (reaches160 ? Math.max(spent, lastingCost(m, bowler.staminaRating, bowler.fearsomeOvers)) : spent);
  if (bowler.staminaBp < m.flatOutFloorBp) return v.planned === "MAXIMUM" ? "NORMAL" : v.planned;
  // An over at 160 costs the same for one ball as for six. Once it is paid the rest of the over is flat out too, and it is
  // not started with fewer than four balls to come.
  if (reaches160 && bowler.fearsomeNow) return "MAXIMUM";
  if (reaches160 && ballsLeft < 4) return v.planned === "MAXIMUM" ? "NORMAL" : v.planned;
  // At the death, flat out, unless the bowler has another over to come and would then have to be rested.
  if (v.legalBalls >= DEATH_FROM_BALL) return flatOutLeaves >= REST_BELOW_BP || (bowler.oversLeft < 1 || (bowler.oversLeft === 1 && ballsLeft === 6)) ? "MAXIMUM" : "NORMAL";
  const newBall = v.legalBalls < 6;
  const newBatter = v.strikerBallsFaced < NEW_BATTER_BALLS && v.wicketsLost > 0;
  if ((newBall || newBatter || v.strikerIsTail) && flatOutLeaves >= KEEP_FOR_DEATH_BP) return "MAXIMUM";
  return v.planned;
}

/** The base captain's aggression, moved by what the batters can see of the bowler. */
export function paceAggression(planned: number, bowler: OpposingBowlerView, v: Readonly<{ legalBalls: number; requiredRate: number | null }>): number {
  const ballsLeft = 120 - v.legalBalls;
  if (bowler.label === "NEARLY_SPENT") return Math.max(planned, Math.min(v.legalBalls >= DEATH_FROM_BALL ? 4 : 3, planned + 1));
  if ((bowler.fastestRecent ?? 0) >= FEARSOME_SPEED && ballsLeft > 12 && (v.requiredRate === null || v.requiredRate < 10)) return Math.max(1, planned - 1);
  return planned;
}
