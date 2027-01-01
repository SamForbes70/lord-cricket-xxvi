/**
 * One ball of a calibrated-t20-05 match, from the facts of the match just before it: which ball is bowled, what it does,
 * how it was read and how fast it was, and what all of that adds to the delivery model. The match engine, the super over
 * and the ball explainer all come through here, so none of them can disagree.
 *
 * No random draw: a bowler's pick, whether a ball came out and whether it was read are hashes of the match's own facts
 * (packages/data/src/balls). Pure and deterministic; integers throughout.
 */
import type { GeneratorBallTerms, Player } from "@lcxxvi/contracts";
import {
  aimTermBp, ballOutcome, ballSet, bowlerChoice, callsOf, EXECUTED_LENGTHS, heldTo,
  type BallCall, type BallKind, type BallOutcome, type BowlerRatings, type BowlingStyle, type IntendedLength, type ReadAnswer, type SeenBall, type SpellPlan,
} from "../balls/index.js";
import { ballSpeed, bowlingSpeedRange, type BowlingEffortLevel, type BowlingSpeedRange, type ExecutedLength } from "../bowling-speed.js";
import { CALIBRATED_T20_TACTICS_PACK } from "../calibrated-t20-tactics-pack.js";
import { CALIBRATED_T20_04_TERMS_PACK } from "../calibrated-t20-04-pack.js";
import { effortInForce, speedTerms, tiredTerm } from "./pace.js";
import type { T20BowlingPack } from "./pack.js";

/** What the captain or the player has asked for: nothing, a lean for the spell, or this one ball. The first two may leave lengths out. */
export type BallOrder = Readonly<{ kind: "OWN"; leftOut?: readonly IntendedLength[] }> | Readonly<{ kind: "SPELL"; plan: SpellPlan; leftOut?: readonly IntendedLength[] }> | Readonly<{ kind: "CALL"; call: BallCall }>;
export type BallFactsBefore = Readonly<{
  matchId: string; attemptOrdinal: number; legalBalls: number;
  bowler: Readonly<Player>; striker: Readonly<Player>;
  /** Balls the striker has faced, the aggression set for this ball, and the aggression everyone saw at the striker's last ball. */
  ballsFaced: number; aggression: number; aggressionSeen: number;
  /** The striker bats at number eight or lower in this innings' order, which both sides know. */
  lowerOrder: boolean;
  staminaBp: number; plannedEffort: BowlingEffortLevel;
  seamBp: number; turnBp: number;
  /** This bowler's earlier balls in this innings, oldest first, as both sides saw them. */
  seen: readonly SeenBall[];
  /** The spell's count of balls aimed at a length, for the repeat rule. */
  repeated: (length: IntendedLength) => number;
  order: BallOrder;
}>;

type Row = Record<string, number>;
export type ChosenT20Ball = Readonly<{
  call: BallCall; effort: BowlingEffortLevel; terms: GeneratorBallTerms;
  /** The rest of the ball's story, once the length bowled is known. */
  at: (executed: ExecutedLength) => Readonly<{ moved: boolean; read: ReadAnswer; speed: number }>;
}>;

export const isPaceBowler = (style: BowlingStyle): boolean => style === "FAST" || style === "MEDIUM";
/**
 * A bowler's speeds. calibrated-t20-05 plays only the eight-club world, so its names are that world's and need no birth date.
 * calibrated-t20-06's names have one (ADR 054).
 */
export const t20SpeedRange = (pack: T20BowlingPack, bowler: Readonly<Player>): BowlingSpeedRange => {
  const range = pack.speeds.named.find((n) => n.playerId === bowler.playerId && (n.birthDate === undefined || n.birthDate === bowler.birthDate))?.range ?? bowlingSpeedRange(bowler.playerId, bowler.bowlingStyle);
  if (range === null) throw new Error("LC_T20_NOT_A_BOWLER");
  return range;
};
export const bowlerRatings = (p: Readonly<Player>): BowlerRatings =>
  ({ playerId: p.playerId, style: p.bowlingStyle!, control: p.skills.T20.control, movement: p.skills.T20.movement, variation: p.skills.T20.variation });
/** Every kind and length this bowler may be asked for. */
export const callsFor = (pack: T20BowlingPack, bowler: Readonly<Player>): readonly BallCall[] => callsOf(pack.balls, ballSet(pack.balls, bowlerRatings(bowler)));

/**
 * What the ball seen by both sides was. A ball that did nothing was seen as a straight one, and so was a kind that needs a
 * length it did not get.
 */
export const seenKind = (kind: BallKind, moved: boolean): BallKind => (moved ? kind : "STRAIGHT");

export function t20Ball(pack: T20BowlingPack, f: BallFactsBefore): ChosenT20Ball {
  const p = pack.balls, m = pack.pace, bowler = bowlerRatings(f.bowler), set = ballSet(p, bowler), pace = isPaceBowler(bowler.style);
  const skills = f.striker.skills.T20, predict = CALIBRATED_T20_04_TERMS_PACK.predictability;
  const situation = {
    bowler, batHand: f.striker.batHand as "R" | "L", batter: { timing: skills.timing, defence: skills.defence, against: pace ? skills.vsPace : skills.vsSpin },
    ballsFaced: f.ballsFaced, aggression: f.aggression, lowerOrder: f.lowerOrder, at: { legalBalls: f.legalBalls, seamBp: f.seamBp, turnBp: f.turnBp }, seen: f.seen,
  };
  const facts = { matchId: f.matchId, attemptOrdinal: f.attemptOrdinal, bowlerId: bowler.playerId };
  const repeatBp = (length: IntendedLength) => predict.perBallBp * Math.min(predict.cap, f.repeated(length));
  // The bowler knows how the batter has been batting, not the plan for this ball, and none of the batter's ratings.
  const call = f.order.kind === "CALL" ? f.order.call : bowlerChoice(p, {
    situation: { ...situation, batter: null, aggression: f.aggressionSeen },
    repeatedBp: { YORKER: repeatBp("YORKER"), FULL: repeatBp("FULL"), GOOD: repeatBp("GOOD"), SHORT: repeatBp("SHORT") }, leftOut: f.order.leftOut,
  }, facts, f.order.kind === "SPELL" ? f.order.plan : null).call;
  const grip = set.find((b) => b.kind === call.kind)?.grip;
  if (grip === undefined || !p.kinds[call.kind].aims.includes(call.length)) throw new Error("LC_T20_UNSUPPORTED_VARIATION");
  const outcome = ballOutcome(p, situation, call, grip, facts), effort = effortInForce(m, f.plannedEffort, f.staminaBp), range = t20SpeedRange(pack, f.bowler);
  const speed = (executed: ExecutedLength) =>
    ballSpeed({ range, effort, executedLength: executed, matchId: f.matchId, attemptOrdinal: f.attemptOrdinal, bowlerId: bowler.playerId, staminaBp: f.staminaBp }) + p.kinds[call.kind].speedTenths;
  return {
    call, effort, terms: ballTerms(pack, { call, control: bowler.control, outcome, effort, pace, staminaBp: f.staminaBp, vsPaceRating: skills.vsPace, repeatBp: repeatBp(call.length), speed }),
    at: (executed) => {
      const { facing, read } = outcome.byLength[executed];
      return { moved: facing === call.kind, read, speed: speed(executed) };
    },
  };
}

/**
 * Speed, tiredness and effort, then the ball and its reading, held so that together with the repeat rule no outcome moves by
 * more than the limit. The line's own terms are calibrated-t20-04's and are outside the limit, as in the trial.
 */
function ballTerms(pack: T20BowlingPack, b: Readonly<{ call: BallCall; control: number; outcome: BallOutcome; effort: BowlingEffortLevel; pace: boolean; staminaBp: number; vsPaceRating: number;
  repeatBp: number; speed: (executed: ExecutedLength) => number }>): GeneratorBallTerms {
  const p = pack.balls, m = pack.pace, tired = tiredTerm(m, b.staminaBp), units = b.effort === "MAXIMUM" ? 1 : b.effort === "CONSERVE" ? -1 : 0;
  const hard = b.pace && units !== 0;
  const effort: GeneratorBallTerms["effort"] = {
    contact: { MISS: hard ? m.effort.missEdgeBp : 0, EDGE: hard ? m.effort.missEdgeBp : 0 },
    runs: { "4": hard ? m.effort.boundaryBp : 0, "6": hard ? m.effort.boundaryBp : 0 },
  };
  const base = CALIBRATED_T20_TACTICS_PACK.effort as unknown as { contact: Row; runs: Row };
  const length = Object.fromEntries(EXECUTED_LENGTHS.map((executed) => {
    const fast = b.pace ? speedTerms(m, b.speed(executed), b.vsPaceRating, b.effort) : { missEdgeBp: 0, fourBp: 0 };
    const repeat = executed === b.call.length ? b.repeatBp : 0, own = b.outcome.byLength[executed].terms;
    const row: Record<"contact" | "runs" | "dismissal", Row> = {
      contact: { MISS: fast.missEdgeBp + tired, PAD: 0, GROUND: 0, AERIAL: 0, EDGE: fast.missEdgeBp + tired }, runs: { "0": 0, "4": fast.fourBp, "6": 0 }, dismissal: { BOWLED: 0, LBW: 0 },
    };
    const repeats: Row = { MISS: -repeat, EDGE: -repeat, GROUND: repeat, AERIAL: repeat };
    for (const group of ["contact", "runs", "dismissal"] as const) for (const [key, bp] of Object.entries(own[group])) {
      const already = row[group][key]! + (group === "contact" ? repeats[key] ?? 0 : 0) + (group === "dismissal" ? 0 : units * (base[group][key]! + ((effort[group] as Row)[key] ?? 0)));
      row[group][key]! += heldTo(p.boundBp, already, bp);
    }
    return [executed, row];
  })) as GeneratorBallTerms["length"];
  return { length, effort, yorkerMiss: { ...p.accuracy.yorkerMiss }, intendedBp: aimTermBp(p, b.call, b.control) };
}
