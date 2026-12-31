import type { ODIReviewNote } from "@lcxxvi/contracts/odi-review";

/**
 * LC_ODI_REVIEW_CAPTAIN_V1: whether a computer club reviews a decision in a one-day match (ADR 053). As in T20, a function of the
 * public note and of nothing else: no random draw, no name to look anything up by, and no answer.
 */
export const ODI_REVIEW_CAPTAIN_VERSION = "LC_ODI_REVIEW_CAPTAIN_V1";
export const ODI_REVIEW_CAPTAIN = Object.freeze({
  /** Batters who come in this early are worth a review on a doubt, and are worth the last review. */
  topOrder: 5,
  /** With this many balls or fewer to go, a review not used is a review lost: the last ten overs, the same share as T20's last four. */
  lastBalls: 60,
});
export function captainReviewsODI(n: ODIReviewNote): boolean {
  const top = n.battingPlace <= ODI_REVIEW_CAPTAIN.topOrder, late = n.ballsLeft <= ODI_REVIEW_CAPTAIN.lastBalls;
  // Sure: yes, but the last review is kept for a batter who matters, the last overs, or an umpire who is often wrong.
  if (n.feeling === "SURE") return n.reviewsLeft > 1 || late || top || n.umpireForm === "BOLD";
  // Unsure: only a spare review, for a top batter, with an umpire who is often wrong or little time left to use it.
  return n.reviewsLeft > 1 && top && (late || n.umpireForm === "BOLD");
}
