/**
 * ADR 051, LC_T20_MATCH_V4 (calibrated-t20-05): the facts a ball needs from the match so far, worked out from the recorded
 * events alone, and the ball's record. The match engine, the super over and the ball explainer share these, so a match
 * needs no new saved state and a replay or an explanation sees exactly what the engine saw.
 */
import {
  BOWLERS_CHOICE, intendedPath, isCalledBall, standingOrderId, standingOrderOf, T20_BALL_EVENT_TYPE, T20_BALL_RECORD_VERSION,
  type BowlingPlan, type DeliveryRecorded, type Player, type SpellPlanId, type T20BallRecord,
} from "@lcxxvi/contracts";
import {
  callsFor, FEARSOME_SPEED, freshStamina, isPaceBowler, kindFromRecord, lastingCost, recordedKind, seenKind, staminaCost, staminaLabel, t20Ball, t20SpeedRange,
  type BallOrder, type ChosenT20Ball, type StaminaLabel, type StaminaState, type T20BowlingPack,
} from "@lcxxvi/data/t20-05";

export type RecordedEvent = Readonly<{ type: string; payload: unknown }>;
type Style = NonNullable<Player["bowlingStyle"]>;
type Length = BowlingPlan["length"];
const PLAN_OF = { "plan-swing": "SWING", "plan-yorkers": "YORKERS", "plan-short": "SHORT", "plan-change": "CHANGE" } as const satisfies Record<SpellPlanId, string>;

export const recordedBall = (e: RecordedEvent): T20BallRecord | null => (e.type === T20_BALL_EVENT_TYPE ? (e.payload as T20BallRecord) : null);
export const recordedBalls = (events: readonly RecordedEvent[]): T20BallRecord[] => events.flatMap((e) => recordedBall(e) ?? []);

/** Is this plan one the bowler can bowl: their own choice, a lean for the spell, or a ball from their own set at a length it is aimed at? */
export function planIsBowlable(pack: T20BowlingPack, bowler: Readonly<Player>, plan: Pick<BowlingPlan, "variationId" | "length">): boolean {
  if (standingOrderOf(plan.variationId) !== null) return true;
  if (!isCalledBall(plan.variationId)) return false;
  const kind = kindFromRecord(plan.variationId, bowler.bowlingStyle!);
  return callsFor(pack, bowler).some((c) => c.kind === kind && c.length === plan.length);
}
export function orderOf(plan: Pick<BowlingPlan, "variationId" | "length">, style: Style): BallOrder {
  if (isCalledBall(plan.variationId)) return { kind: "CALL", call: { kind: kindFromRecord(plan.variationId, style), length: plan.length } };
  const { order, leftOut } = standingOrderOf(plan.variationId) ?? { order: BOWLERS_CHOICE, leftOut: [] };
  return order === BOWLERS_CHOICE ? { kind: "OWN", leftOut } : { kind: "SPELL", plan: PLAN_OF[order], leftOut };
}

export type StandingOrder = Readonly<{ variationId: string; length: Length }>;
const OWN_CHOICE: StandingOrder = Object.freeze({ variationId: BOWLERS_CHOICE, length: "GOOD" });
/**
 * What the innings' overs so far were bowled to, by over: the last order that was not for one ball. A new over starts with the
 * bowler's order from two overs before when they bowled that over too (the same spell), and otherwise with their own choice.
 * Lengths left out are not carried over: they belong to the standing orders, which are worked out afresh every over.
 */
function standingOrders(events: readonly RecordedEvent[]): Map<number, StandingOrder & Readonly<{ bowlerId: string }>> {
  let orders = new Map<number, StandingOrder & Readonly<{ bowlerId: string }>>(), legal = 0;
  for (const e of events) {
    const p = e.payload as Record<string, unknown>, over = Math.floor(legal / 6);
    if (e.type === "INNINGS_STARTED") { orders = new Map(); legal = 0; }
    else if (e.type === "BOWLER_SELECTED") orders.set(over, { ...carried(orders, over, p.playerId as string), bowlerId: p.playerId as string });
    else if (e.type === "BOWLING_PLAN_CHANGED" && !isCalledBall(p.variationId as string))
      orders.set(over, { variationId: p.variationId as string, length: p.length as Length, bowlerId: p.bowlerId as string });
    else if (e.type === "DELIVERY_RECORDED" && (p.event as DeliveryRecorded).legalBall) legal += 1;
  }
  return orders;
}
function carried(orders: ReadonlyMap<number, StandingOrder & Readonly<{ bowlerId: string }>>, over: number, bowlerId: string): StandingOrder {
  const before = orders.get(over - 2);
  const standing = before?.bowlerId === bowlerId ? standingOrderOf(before.variationId) : null;
  return standing ? { variationId: standingOrderId({ ...standing, leftOut: [] }), length: before!.length } : OWN_CHOICE;
}
/** The order a bowler starts an over with. */
export const orderAtOverStart = (events: readonly RecordedEvent[], over: number, bowlerId: string): StandingOrder => carried(standingOrders(events), over, bowlerId);
/** The order to go back to after a called ball in this over. */
export function orderAfterCall(events: readonly RecordedEvent[], over: number): StandingOrder {
  const now = standingOrders(events).get(over);
  return now ? { variationId: now.variationId, length: now.length } : OWN_CHOICE;
}

/** Stamina now. The figures are the match state's own tiredness; what rest can bring back is counted from the recorded balls. */
export function staminaState(pack: T20BowlingPack, fatigueBp: Readonly<Record<string, number>>, events: readonly RecordedEvent[], player: (id: string) => Readonly<Player>): StaminaState {
  const start = freshStamina(Object.keys(fatigueBp)), ceiling: Record<string, number> = { ...start.ceiling }, fearsomeOvers: Record<string, number> = { ...start.fearsomeOvers };
  let reached = false;
  for (const e of events) {
    const ball = recordedBall(e);
    if (ball) reached ||= ball.speedTenths >= FEARSOME_SPEED;
    else if (e.type === "INNINGS_STARTED") reached = false;
    else if (e.type === "OVER_COMPLETED") {
      const id = (e.payload as { bowlerId: string }).bowlerId;
      if (reached) {
        ceiling[id] = Math.max(0, ceiling[id]! - lastingCost(pack.pace, player(id).skills.T20.stamina, fearsomeOvers[id]!));
        fearsomeOvers[id] = fearsomeOvers[id]! + 1;
      }
      reached = false;
    }
  }
  return { bp: Object.fromEntries(Object.entries(fatigueBp).map(([id, tired]) => [id, 10000 - tired])), ceiling, fearsomeOvers };
}
/** Whether a ball of the over in progress, or just finished, reached 160. */
export function overReached160(events: readonly RecordedEvent[]): boolean {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const e = events[i]!;
    if (e.type === "OVER_COMPLETED" || e.type === "INNINGS_STARTED") return false;
    if ((recordedBall(e)?.speedTenths ?? 0) >= FEARSOME_SPEED) return true;
  }
  return false;
}

/** The aggression everyone saw at a batter's last ball in this innings, or the normal 2 before they have faced one. */
export function aggressionLastSeen(events: readonly RecordedEvent[], strikerId: string): number {
  const plans = new Map<string, number>();
  let seen = 2;
  for (const e of events) {
    const p = e.payload as Record<string, unknown>;
    if (e.type === "INNINGS_STARTED") seen = 2;
    else if (e.type === "BATTING_PLAN_CHANGED") plans.set(p.playerId as string, p.aggression as number);
    else if (e.type === "DELIVERY_RECORDED" && (p.event as DeliveryRecorded).strikerId === strikerId) seen = plans.get(strikerId) ?? 2;
  }
  return seen;
}

export type BallBefore = Readonly<{
  matchId: string; attemptOrdinal: number; inningsIndex: 0 | 1; legalBalls: number;
  bowler: Readonly<Player>; striker: Readonly<Player>; ballsFaced: number; aggression: number; aggressionSeen: number;
  /** The innings' batting order, for whether the striker is number eight or lower. */
  battingOrder: readonly string[];
  staminaBp: number; plan: Pick<BowlingPlan, "variationId" | "length" | "effort">; seamBp: number; turnBp: number;
  /** The balls recorded so far; only this bowler's in this innings are read. */
  balls: readonly T20BallRecord[];
  repeated: (length: Length) => number;
}>;
export type BowledT20Ball = Readonly<{ chosen: ChosenT20Ball; record: (event: DeliveryRecorded) => T20BallRecord }>;

/** Chooses the next ball and works out what it does. The record is made once the delivery itself is known. */
export function bowlT20Ball(pack: T20BowlingPack, f: BallBefore): BowledT20Ball {
  const style = f.bowler.bowlingStyle!, order = orderOf(f.plan, style);
  const seen = f.balls.filter((b) => b.inningsIndex === f.inningsIndex && b.bowlerId === f.bowler.playerId)
    .map((b) => ({ kind: seenKind(kindFromRecord(b.meant.kind, style), b.bowled.moved), length: b.bowled.length }));
  const chosen = t20Ball(pack, { matchId: f.matchId, attemptOrdinal: f.attemptOrdinal, legalBalls: f.legalBalls, bowler: f.bowler, striker: f.striker, ballsFaced: f.ballsFaced,
    aggression: f.aggression, aggressionSeen: f.aggressionSeen, lowerOrder: f.battingOrder.indexOf(f.striker.playerId) >= 7, staminaBp: f.staminaBp, plannedEffort: f.plan.effort, seamBp: f.seamBp, turnBp: f.turnBp, seen, repeated: f.repeated, order });
  return {
    chosen,
    record: (event) => {
      const length = event.executedLength ?? chosen.call.length, at = chosen.at(length), kind = recordedKind(chosen.call.kind);
      const path = at.moved ? intendedPath(kind, style, f.striker.batHand) : { path: "STRAIGHT" as const, movesFrom: "NONE" as const };
      return {
        version: T20_BALL_RECORD_VERSION, attemptOrdinal: f.attemptOrdinal, inningsIndex: f.inningsIndex, legalBallsBefore: f.legalBalls,
        bowlerId: f.bowler.playerId, strikerId: f.striker.playerId,
        chosenBy: order.kind === "CALL" ? "CALLED" : order.kind === "SPELL" ? "SPELL_PLAN" : "BOWLER",
        meant: { kind, length: chosen.call.length }, bowled: { length, moved: at.moved, path: path.path, movesFrom: path.movesFrom },
        read: event.legality === "WIDE" ? null : at.read, speedTenths: at.speed, effort: chosen.effort,
      };
    },
  };
}

/** What a bowler's own side knows of them, for its captain and its screen. */
export type OwnBowlerSummary = Readonly<{ playerId: string; pace: boolean; best: number; reaches160: boolean; staminaBp: number; label: StaminaLabel; oversLeft: number; fearsomeNow: boolean; flatOutCostBp: number }>;
/** What the other side can see of a bowler: a label, and whether they reached 160 in their last over or this one. */
export type OpposingBowlerSummary = Readonly<{ label: StaminaLabel; reached160: boolean }>;
type BowlerNow = Readonly<{ pack: T20BowlingPack; bowler: Readonly<Player>; staminaBp: number; inningsIndex: number; legalBalls: number; bowlerLegalBalls: number; events: readonly RecordedEvent[]; stamina: StaminaState }>;
export function ownBowlerSummary(v: BowlerNow): OwnBowlerSummary {
  const id = v.bowler.playerId, range = t20SpeedRange(v.pack, v.bowler), rating = v.bowler.skills.T20.stamina, reaches160 = range.best >= FEARSOME_SPEED, over = Math.floor(v.legalBalls / 6);
  const spent = (6 - (v.legalBalls % 6)) * staminaCost(v.pack.pace, { speed: range.best - 15, effort: "MAXIMUM", range }, rating);
  return {
    playerId: id, pace: isPaceBowler(v.bowler.bowlingStyle!), best: range.best, reaches160, staminaBp: v.staminaBp, label: staminaLabel(v.staminaBp), oversLeft: Math.floor((24 - v.bowlerLegalBalls) / 6),
    fearsomeNow: recordedBalls(v.events).some((b) => b.bowlerId === id && b.inningsIndex === v.inningsIndex && Math.floor(b.legalBallsBefore / 6) === over && b.speedTenths >= FEARSOME_SPEED),
    flatOutCostBp: reaches160 ? Math.max(spent, lastingCost(v.pack.pace, rating, v.stamina.fearsomeOvers[id]!)) : spent,
  };
}
export function opposingBowlerSummary(v: Omit<BowlerNow, "pack" | "bowlerLegalBalls" | "stamina">): OpposingBowlerSummary {
  const over = Math.floor(v.legalBalls / 6);
  return { label: staminaLabel(v.staminaBp), reached160: recordedBalls(v.events).some((b) => b.bowlerId === v.bowler.playerId && b.inningsIndex === v.inningsIndex &&
    Math.floor(b.legalBallsBefore / 6) >= over - 2 && b.speedTenths >= FEARSOME_SPEED) };
}
