/**
 * What the person may read about plans before the next ball. The computer captain sets its next plan straight after each
 * ball, and the view holds it at once, so the page showed the other side's plan before it was bowled. In a match against
 * the computer captain its plan stays off the page, and its notes wait until the ball they apply to is recorded. The
 * person's own plans, and the field (which can be seen on the ground), show at once. Display only.
 */
import type { CommentaryEntry, DelegationCategoryValue } from "@lcxxvi/contracts";
import type { View } from "./protocol.js";
import { ownSideControls } from "./side-control.js";

/** The side whose plans are the other captain's secret for now. */
export interface HiddenPlans {
  readonly batting: boolean;
  readonly bowling: boolean;
}
export const NOTHING_HIDDEN: HiddenPlans = { batting: false, bowling: false };
export const HIDDEN_PLAN = "Not shown";

const PLANS: readonly DelegationCategoryValue[] = ["BATTING_PLAN", "BOWLING_PLAN"];

/**
 * Nothing is hidden when the person runs both sides, when they have handed their own side's plans to the computer too
 * (they are watching, not playing), or once the match is over.
 */
export function hiddenPlans(view: Pick<View, "phase" | "innings" | "activeIndex">, aiTeamId: string | null, delegated: (teamId: string) => readonly DelegationCategoryValue[]): HiddenPlans {
  const innings = view.innings[view.activeIndex]?.innings;
  if (!innings || !aiTeamId || view.phase === "COMPLETE") return NOTHING_HIDDEN;
  const own = ownSideControls(innings, aiTeamId);
  if (own.batting === own.bowling) return NOTHING_HIDDEN;
  const handedOver = delegated(own.batting ? innings.battingTeamId : innings.bowlingTeamId);
  if (PLANS.every((plan) => handedOver.includes(plan))) return NOTHING_HIDDEN;
  return { batting: !own.batting, bowling: !own.bowling };
}

const NEW_START = new Set(["DELIVERY_RECORDED", "INNINGS_STARTED", "INNINGS_COMPLETED", "DECLARED"]);

/** The feed without the other side's plans for the ball still to come. */
export function withoutComingPlans(entries: readonly CommentaryEntry[], hidden: HiddenPlans): readonly CommentaryEntry[] {
  if (!hidden.batting && !hidden.bowling) return entries;
  let start = entries.length;
  while (start > 0 && !NEW_START.has(entries[start - 1]!.eventType)) start -= 1;
  const secret = (type: string) => (type === "BATTING_PLAN_CHANGED" && hidden.batting) || (type === "BOWLING_PLAN_CHANGED" && hidden.bowling);
  return entries.filter((entry, index) => index < start || !secret(entry.eventType));
}
