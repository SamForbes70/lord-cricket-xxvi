/**
 * ADR 051: what a bowler was told in a match where the bowler chooses the ball (LC_T20_MATCH_V4), from the record alone and in
 * plain words. The plan's `length` means nothing there unless one ball is called, so no text may read a length from the plan.
 * Display only.
 */
import { BOWLERS_CHOICE, isCalledBall, standingOrderId, standingOrderOf, T20_BALL_EVENT_TYPE, type LeftOutLength, type SpellPlanId, type T20BallRecord } from "@lcxxvi/contracts";
import { PLAN_EFFORTS, PLAN_LINES } from "./commentary-phrases.js";

type EventLike = Readonly<{ type: string; payload: unknown }>;
/** Did the bowlers choose the balls of this match? Known from its first ball; every older match says no. */
export const isBallChoiceRecord = (events: readonly EventLike[]): boolean => events.some((e) => e.type === T20_BALL_EVENT_TYPE);

/**
 * Follows the order in force (a plan's `variationId`) through the events as the engine does: a new over starts with the
 * bowler's own choice, or their order from two overs before when they bowled that over too, with nothing left out; a called
 * ball lasts one ball, and the order before it is back.
 */
export function ballOrderFollower(): (event: EventLike) => string {
  let byOver = new Map<number, Readonly<{ bowlerId: string; order: string }>>(), legal = 0, now: string = BOWLERS_CHOICE;
  return (event) => {
    const p = event.payload as Record<string, unknown>, over = Math.floor(legal / 6);
    if (event.type === "INNINGS_STARTED") { byOver = new Map(); legal = 0; now = BOWLERS_CHOICE; }
    else if (event.type === "BOWLER_SELECTED") {
      const bowlerId = String(p.playerId), before = byOver.get(over - 2), standing = before?.bowlerId === bowlerId ? standingOrderOf(before.order) : null;
      now = standing ? standingOrderId({ ...standing, leftOut: [] }) : BOWLERS_CHOICE;
      byOver.set(over, { bowlerId, order: now });
    } else if (event.type === "BOWLING_PLAN_CHANGED") {
      now = String(p.variationId);
      if (!isCalledBall(now)) byOver.set(over, { bowlerId: String(p.bowlerId), order: now });
    } else if (event.type === "DELIVERY_RECORDED" && (p.event as { legalBall?: boolean } | undefined)?.legalBall) legal += 1;
    else if (event.type === T20_BALL_EVENT_TYPE && isCalledBall(now)) now = byOver.get(Math.floor((p as unknown as T20BallRecord).legalBallsBefore / 6))?.order ?? BOWLERS_CHOICE;
    return now;
  };
}

/** Bowling styles by player, for the words: a spinner's spell plans are not a fast bowler's. */
export type BowlingStyles = Readonly<Record<string, string | null | undefined>>;
const isSpin = (style: string | null | undefined): boolean => style !== null && style !== undefined && style !== "FAST" && style !== "MEDIUM";
const LEANING: Readonly<Record<SpellPlanId, readonly [pace: string, spin: string]>> = {
  "plan-swing": ["swing", "big turn"],
  "plan-yorkers": ["yorkers", "a full length"],
  "plan-short": ["short balls", "quicker, flatter balls"],
  "plan-change": ["changes of pace", "a mix of balls"],
};
const LEFT_OUT: Readonly<Record<LeftOutLength, string>> = { YORKER: "yorkers", SHORT: "short balls" };
const CALLED = { YORKER: "a yorker", FULL: "a full ball", GOOD: "a good-length ball", SHORT: "a short ball" } as const;
export type PlanLength = keyof typeof CALLED;

/** "their own choice", "their own choice, leaning towards swing, with no short balls", or null for a called ball. */
export function standingOrderWords(order: string, style: string | null | undefined): string | null {
  const standing = standingOrderOf(order);
  if (!standing) return null;
  const leaning = standing.order === BOWLERS_CHOICE ? "" : `, leaning towards ${LEANING[standing.order][isSpin(style) ? 1 : 0]}`;
  return `their own choice${leaning}${standing.leftOut.length ? `, with no ${standing.leftOut.map((l) => LEFT_OUT[l]).join(" or ")}` : ""}`;
}
/** What changed in the orders, for a list of changes, or null when nothing did. */
export function orderChangeWords(before: string, after: string, length: string, style: string | null | undefined): string | null {
  if (isCalledBall(after)) return `called one ball, ${CALLED[length as PlanLength]}`;
  // A called ball that was never bowled, taken back: what the bowler goes back to is not a change worth a line.
  return before === after || isCalledBall(before) ? null : `the ball is ${standingOrderWords(after, style)}`;
}
/** A bowling plan as a captain's note. Only a called ball has a length; any other plan leaves the ball to the bowler. */
export function ballPlanText(bowler: string, plan: Readonly<{ line: string; length: string; effort: string; variationId: string }>, style: string | null | undefined): Readonly<{ called: boolean; text: string }> | null {
  const where = `${PLAN_LINES[plan.line] ?? `on a ${plan.line.toLowerCase()} line`}${PLAN_EFFORTS[plan.effort] ?? ""}`;
  if (isCalledBall(plan.variationId)) return { called: true, text: `${bowler} is asked for ${CALLED[plan.length as PlanLength]} next, ${where}.` };
  const words = standingOrderWords(plan.variationId, style);
  return words === null ? null : { called: false, text: `${bowler} will bowl ${words}, ${where}.` };
}
