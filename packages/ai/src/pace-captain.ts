/**
 * LC_T20_TACTICAL_CAPTAIN_V9 (ADR 051; docs/pavilion/step13/PACE_PHASE_2B_VERSIONS.md, section 2): the computer captain of a
 * calibrated-t20-05 match. It is V8 (directives.ts, unchanged) with bowling speed and stamina added:
 *
 * 1. choosing the next bowler, V8 is shown a fifth of each bowler's tiredness, and a pace bowler who needs rest as spent;
 * 2. V8's base advice;
 * 3. the fastest bowler opens;
 * 4. the temperament rules, then V8's standing orders;
 * 5. batting: a level less against a bowler seen to reach 160, a level more against one who is nearly spent;
 * 6. bowling effort: Flat out is kept for the new ball, a new batter, a tail-ender and overs 16 to 20.
 *
 * It chooses no ball. In these matches the bowler does (`@lcxxvi/data/t20-05`), so V8's lengths are not sent.
 *
 * Public facts only. About its own bowlers it knows what any captain does. About the other side's it is given
 * `OpposingBowlerFacts`: a stamina label and whether they reached 160, both of which everybody can see. The costs come in as
 * numbers because this package reads no model. The trials put these steps on V6; V9 itself is checked in docs/pavilion/step13/T20_05_V9_CHECK.md.
 */
import { TAIL_BELOW, battingSkill, type BatterSkills } from "./batting-policy.js";
import { feasibleBowlerChoice } from "./bowling-plan.js";
import { compileT20CaptainV8, type T20CaptainV7Result, type T20DirectiveContext } from "./directives.js";
import type { T20BowlingEffort, T20TacticalAdvice, T20TacticalPublicView } from "./t20-captain.js";

export const T20_TACTICAL_CAPTAIN_V9_ID = "LC_T20_TACTICAL_CAPTAIN_V9" as const;

/** One of the captain's own bowlers. */
export type OwnBowlerFacts = Readonly<{
  playerId: string;
  pace: boolean;
  /** Their fastest ball, in tenths of km/h, and whether that is 160 or more. */
  best: number;
  reaches160: boolean;
  staminaBp: number;
  /** Full overs left in their quota, the one in progress not counted. */
  oversLeft: number;
  /** Whether they have reached 160 in this over. */
  fearsomeNow: boolean;
  /** What bowling the rest of this over flat out would take off their stamina. */
  flatOutCostBp: number;
}>;
/** All a batting side can see of the bowler. */
export type OpposingBowlerFacts = Readonly<{ label: "FRESH" | "TIRING" | "NEARLY_SPENT"; /** In their last over or this one. */ reached160: boolean }>;

/** A pace bowler below this is rested while anyone else can bowl. */
export const V9_REST_BELOW_BP = 3500;
/** Flat out before the death must leave this much. */
export const V9_KEEP_FOR_DEATH_BP = 4500;
const NEW_BATTER_BALLS = 6;
const DEATH_FROM_BALL = 90;

const needsRest = (b: OwnBowlerFacts): boolean => b.pace && b.staminaBp < V9_REST_BELOW_BP;
/** Step 1. V8 takes off a rating point for every 0.9% of tiredness, a rate set when bowlers lost a few percent in a match. */
export const v9ShownFatigue = (b: OwnBowlerFacts): number => (needsRest(b) ? 10000 : Math.floor((10000 - b.staminaBp) / 5));

/** Step 3: V8's choice, except that the fastest bowler opens. */
export function v9BowlerChoice(input: Readonly<{ legalBalls: number; candidates: readonly OwnBowlerFacts[]; baseChoice: string | null }>): string | null {
  const { candidates, baseChoice } = input;
  if (input.legalBalls > 0 || baseChoice === null) return baseChoice;
  const fastest = candidates.filter((b) => b.pace).sort((a, b) => b.best - a.best || (a.playerId < b.playerId ? -1 : 1))[0];
  return feasibleBowlerChoice([...(fastest ? [fastest.playerId] : []), baseChoice], 20, candidates.map((c) => ({ playerId: c.playerId, oversLeft: c.oversLeft })), null) ?? baseChoice;
}

/** Step 5. */
export function v9Aggression(planned: T20TacticalAdvice["aggression"], bowler: OpposingBowlerFacts, v: Readonly<{ legalBalls: number; requiredRate: number | null }>): T20TacticalAdvice["aggression"] {
  if (bowler.label === "NEARLY_SPENT") return Math.max(planned, Math.min(v.legalBalls >= DEATH_FROM_BALL ? 4 : 3, planned + 1)) as T20TacticalAdvice["aggression"];
  if (bowler.reached160 && 120 - v.legalBalls > 12 && (v.requiredRate === null || v.requiredRate < 10)) return Math.max(1, planned - 1) as T20TacticalAdvice["aggression"];
  return planned;
}

export type V9EffortView = Readonly<{ bowler: OwnBowlerFacts; flatOutFloorBp: number; legalBalls: number; wicketsLost: number; strikerBallsFaced: number; strikerIsTail: boolean; planned: T20BowlingEffort }>;
/** Step 6. Never Flat out below the model's stamina floor. */
export function v9Effort(v: V9EffortView): T20BowlingEffort {
  const { bowler } = v, held = v.planned === "MAXIMUM" ? "NORMAL" : v.planned;
  if (bowler.staminaBp < v.flatOutFloorBp) return held;
  if (!bowler.pace) return v.planned;
  const ballsLeft = 6 - (v.legalBalls % 6), leaves = bowler.staminaBp - bowler.flatOutCostBp;
  // An over at 160 costs the same for one ball as for six. Once it is paid the rest of the over is flat out too, and it is
  // not started with fewer than four balls to come.
  if (bowler.reaches160 && bowler.fearsomeNow) return "MAXIMUM";
  if (bowler.reaches160 && ballsLeft < 4) return held;
  // At the death, flat out, unless the bowler has another over to come and would then have to be rested.
  if (v.legalBalls >= DEATH_FROM_BALL) return leaves >= V9_REST_BELOW_BP || bowler.oversLeft < 1 || (bowler.oversLeft === 1 && ballsLeft === 6) ? "MAXIMUM" : "NORMAL";
  const newBatter = v.strikerBallsFaced < NEW_BATTER_BALLS && v.wicketsLost > 0;
  return (v.legalBalls < 6 || newBatter || v.strikerIsTail) && leaves >= V9_KEEP_FOR_DEATH_BP ? "MAXIMUM" : v.planned;
}

export type T20CaptainV9Facts = Readonly<{ /** The bowler of this over as each side knows them. */ own: OwnBowlerFacts; opposing: OpposingBowlerFacts; flatOutFloorBp: number; strikerBallsFaced: number }>;
/** Steps 4 (V8's standing orders), 5 and 6, from a base advice that already has the temperament rules in it. */
export function compileT20CaptainV9(view: Readonly<T20TacticalPublicView>, ctx: T20DirectiveContext, base: T20TacticalAdvice, facts: T20CaptainV9Facts): T20CaptainV7Result {
  const v8 = compileT20CaptainV8(view, ctx, base, "A"), legalBalls = view.inningsLegalBalls;
  const requiredRate = view.targetToWin === null ? null : (Math.max(0, view.targetToWin - view.inningsRuns) * 6) / Math.max(1, 120 - legalBalls);
  const aggression = v9Aggression(v8.advice.aggression, facts.opposing, { legalBalls, requiredRate });
  const tail = (s: BatterSkills | null | undefined) => (s ? battingSkill(s) < TAIL_BELOW : false);
  const effort = v9Effort({ bowler: facts.own, flatOutFloorBp: facts.flatOutFloorBp, legalBalls, wicketsLost: view.wicketsLost, strikerBallsFaced: facts.strikerBallsFaced,
    strikerIsTail: tail(view.striker), planned: v8.advice.bowlingEffort });
  return {
    advice: { ...v8.advice, policyId: T20_TACTICAL_CAPTAIN_V9_ID, aggression, bowlingEffort: effort }, sheet: v8.sheet,
    // An order whose value step 5 or 6 then changed did not set the plan, and no length is ever sent.
    batting: v8.batting.filter((s) => s.field !== "aggression" || aggression === v8.advice.aggression),
    bowling: v8.bowling.filter((s) => s.field === "effort" && effort === v8.advice.bowlingEffort),
  };
}
