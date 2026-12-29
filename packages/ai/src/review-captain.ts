import type { T20ReviewNote } from "@lcxxvi/contracts/t20-review";

/**
 * LC_T20_REVIEW_CAPTAIN_V1: whether a computer club reviews a decision (ADR 053). A function of the public note and of nothing
 * else: no random draw, no name to look anything up by, and no answer.
 */
export const T20_REVIEW_CAPTAIN_VERSION = "LC_T20_REVIEW_CAPTAIN_V1";
/** What the captain weighs. A wicket is worth asking about when the batter could still bat for long. */
export const T20_REVIEW_CAPTAIN = Object.freeze({
  /** Batters who come in this early are worth a review on a doubt, and are worth the last review. */
  topOrder: 5,
  /** With this many balls or fewer to go, a review not used is a review lost. */
  lastBalls: 24,
});
export function captainReviews(n: T20ReviewNote): boolean {
  const top = n.battingPlace <= T20_REVIEW_CAPTAIN.topOrder, late = n.ballsLeft <= T20_REVIEW_CAPTAIN.lastBalls;
  // Sure: yes, but the last review is kept for a batter who matters, the last overs, or an umpire who is often wrong.
  if (n.feeling === "SURE") return n.reviewsLeft > 1 || late || top || n.umpireForm === "BOLD";
  // Unsure: only a spare review, for a top batter, with an umpire who is often wrong or little time left to use it.
  return n.reviewsLeft > 1 && top && (late || n.umpireForm === "BOLD");
}
