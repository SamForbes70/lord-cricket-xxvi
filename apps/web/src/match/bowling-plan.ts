import type { BowlingPlan } from "@lcxxvi/contracts";

/**
 * A bowling plan's own fields only, for a SET_BOWLING_PLAN payload. After a plan change within an over every engine
 * stores the BOWLING_PLAN_CHANGED event payload as the plan, so the stored plan (and the view's copy) also carries the
 * event's `type`, which the strict command schema (BowlingPlanSchema) refuses.
 */
export function bowlingPlanFields(plan: Readonly<BowlingPlan>): BowlingPlan {
  return { bowlerId: plan.bowlerId, line: plan.line, length: plan.length, variationId: plan.variationId, effort: plan.effort };
}
