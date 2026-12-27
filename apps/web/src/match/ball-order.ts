import type { BallOrder } from "./duel-view.js";
import type { Action, View } from "./protocol.js";

const PLAN_ID = { SWING: "plan-swing", YORKERS: "plan-yorkers", SHORT: "plan-short", CHANGE: "plan-change" } as const;
/**
 * The plan command that gives a bowler an order. The command is the one the game already has; an LC_T20_MATCH_V4 match reads
 * the order from `variationId`: the bowler's own choice, a leaning for the spell, or one ball at the plan's length.
 */
export function orderAction(order: BallOrder, view: View): Action | null {
  const plan = view.bowlingPlan;
  if (!plan) return null;
  return {
    kind: "SET_BOWLING_PLAN",
    payload: {
      bowlerId: plan.bowlerId, line: plan.line, effort: plan.effort,
      length: order.by === "CALLED" ? order.ball.length : plan.length,
      variationId: order.by === "BOWLER" ? "bowlers-choice" : order.by === "SPELL_PLAN" ? PLAN_ID[order.plan] : order.ball.kind,
    },
  };
}
