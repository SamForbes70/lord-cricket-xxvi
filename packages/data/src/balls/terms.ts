/**
 * What a ball adds to the delivery model: basis points on categories it already has, for each length that might be bowled.
 * Pure and deterministic.
 */
import type { ExecutedLength } from "../bowling-speed.js";
import type { BallKind, BallPack, BallTerms, ContactKey, DismissalKey, IntendedLength, RunKey } from "./pack.js";
import { ballRolls, comesOutPercent, readChances, readFrom, readiness, type BallFacts, type BatterRatings, type ReadAnswer, type SeenBall } from "./read.js";
import { conditionPercent, isPaceStyle, moveFor, onLine, shapeFor, type BallCall, type BallConditions, type BowlerRatings, type Hand } from "./set.js";

export const EXECUTED_LENGTHS: readonly ExecutedLength[] = ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"];
const div = (n: number, d: number): number => Math.floor((2 * n + d) / (2 * d));
export type TermSums = { contact: Record<ContactKey, number>; runs: Record<RunKey, number>; dismissal: Record<DismissalKey, number> };
export const noTerms = (): TermSums => ({ contact: { MISS: 0, PAD: 0, GROUND: 0, AERIAL: 0, EDGE: 0 }, runs: { "0": 0, "4": 0, "6": 0 }, dismissal: { BOWLED: 0, LBW: 0 } });
export function addTerms(to: TermSums, t: BallTerms, percent = 100): void {
  for (const group of ["contact", "runs", "dismissal"] as const)
    for (const [key, bp] of Object.entries(t[group] ?? {})) (to[group] as Record<string, number>)[key]! += div(bp * percent, 100);
}

export type BallSituation = Readonly<{ bowler: BowlerRatings; batHand: Hand; batter: BatterRatings | null; ballsFaced: number; aggression: number; at: BallConditions; seen: readonly SeenBall[] }>;

/** The ball the batter faces: a bouncer that is not short, a full toss, or a ball that did nothing, is just a straight one. */
export const effectiveKind = (p: BallPack, kind: BallKind, length: ExecutedLength, cameOut: boolean): BallKind =>
  (cameOut && p.kinds[kind].lengths[length] > 0 ? kind : "STRAIGHT");

/** The terms of one ball at one length, given how it came out and how it was read. */
export function termsFor(p: BallPack, s: BallSituation, kind: BallKind, length: ExecutedLength, cameOut: boolean, read: ReadAnswer): TermSums {
  const out = noTerms(), style = s.bowler.style, pace = isPaceStyle(style);
  addTerms(out, pace ? p.centre.PACE : p.centre.SPIN);
  if (length === "FULL_TOSS") return out;
  const facing = effectiveKind(p, kind, length, cameOut), k = p.kinds[facing];
  if (facing !== "STRAIGHT") {
    const way = moveFor(p, style, facing, s.batHand);
    const own = way === null ? (k.own as BallTerms) : (k.own as Readonly<{ AWAY: BallTerms; IN: BallTerms }>)[way];
    addTerms(out, own, div(k.lengths[length] * conditionPercent(p, facing, s.at, s.aggression), 100));
  } else if (!cameOut) addTerms(out, p.failed);
  if (pace && length === "FULL") addTerms(out, p.stage.fullNewBall, Math.max(0, onLine(p.conditions.NEW_BALL, s.at.legalBalls) - p.conditions.NEW_BALL.to));
  if (length === "GOOD" && s.at.legalBalls >= p.stage.lateFromBall && s.aggression >= 3) addTerms(out, p.stage.goodLateAttack);
  if (read !== "AS_IT_CAME") addTerms(out, p.fooled[shapeFor(p, style, facing, s.batHand)], read === "FOOLED" ? 100 : -p.pickedPercent);
  return out;
}

export type BallOutcome = Readonly<{ cameOut: boolean; byLength: Readonly<Record<ExecutedLength, Readonly<{ facing: BallKind; read: ReadAnswer; terms: TermSums }>>> }>;
export function chancesFor(p: BallPack, s: BallSituation, kind: BallKind, length: ExecutedLength, cameOut: boolean): Readonly<{ fooled: number; picked: number }> {
  return readChances(p, readiness(p, { style: s.bowler.style, kind: effectiveKind(p, kind, length, cameOut), length, seen: s.seen, variation: s.bowler.variation, ballsFaced: s.ballsFaced, batter: s.batter }));
}
/** What this ball does at every length it might turn out to be. The generator then draws the length as it always has. */
export function ballOutcome(p: BallPack, s: BallSituation, call: BallCall, grip: number, facts: BallFacts): BallOutcome {
  const rolls = ballRolls(facts);
  const cameOut = rolls.comesOut < 100 * comesOutPercent(p, call.kind, grip, conditionPercent(p, call.kind, s.at, s.aggression));
  return { cameOut, byLength: Object.fromEntries(EXECUTED_LENGTHS.map((length) => {
    const read = length === "FULL_TOSS" ? "AS_IT_CAME" : readFrom(chancesFor(p, s, call.kind, length, cameOut), rolls.read);
    return [length, { facing: effectiveKind(p, call.kind, length, cameOut), read, terms: termsFor(p, s, call.kind, length, cameOut, read) }];
  })) as unknown as BallOutcome["byLength"] };
}

/** What the call takes from the weight of the length aimed at. Better control loses less. */
export const aimTermBp = (p: BallPack, call: BallCall, control: number): number =>
  -div((p.kinds[call.kind].difficultyBp + p.accuracy.lengthDifficultyBp[call.length as IntendedLength]) * (150 - control), 100);
/** Holds an outcome's total inside the limit. `present` is what speed, effort, tiredness and repetition already add. */
export const heldTo = (boundBp: number, present: number, ball: number): number => Math.max(-boundBp, Math.min(boundBp, present + ball)) - present;
