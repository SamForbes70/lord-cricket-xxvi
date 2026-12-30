import type { SeenAppeal } from "./protocol.js";
import { appealWord, given, KEPT, missedWords, reviewsLeft, speech, type Missed } from "../scenes/review-words.js";
import { FACTS } from "../scenes/umpire-list.js";

/** ADR 053: one appeal that is over, in a line. The commentary, the match screen and the ball inspector all say this. */
export type ReviewLine = { text: string; umpire: string; told: "won" | "lost" | "call" | "missed" | "none" | "passed" };
export function reviewLine({ appeal: a, review: r }: SeenAppeal, name: (playerId: string) => string, side: string): ReviewLine {
  const umpire = FACTS[a.umpire].name, how = appealWord(a.kind), out = a.onField === "OUT";
  if (r.outcome === "NOT_REVIEWED" || r.outcome === "NO_REVIEWS_LEFT") {
    if (r.evidence) return { umpire, told: r.outcome === "NOT_REVIEWED" ? "missed" : "none", text: `${out ? `${umpire} gave ${name(a.strikerId)} out, ${how}.` : `${umpire} said not out to ${name(a.bowlerId)}'s appeal for ${how}.`} ${missedWords("The umpire", !out, r.outcome as Missed)}` };
    return { umpire, told: "passed", text: `${out ? `${umpire} gives ${name(a.strikerId)} out, ${how}.` : `${name(a.bowlerId)} appeals for ${how} against ${name(a.strikerId)}. ${umpire} says not out.`} ${r.outcome === "NOT_REVIEWED" ? "No review." : `${side} have no reviews left.`}` };
  }
  const told = r.outcome === "OVERTURNED" ? "won" : r.outcome === "STRUCK_DOWN" ? "lost" : "call";
  return { umpire, told, text: `${umpire} gives it ${given(out).toLowerCase()}, ${how}, and ${side} ask for a review. \u201c${speech({ outcome: r.outcome })}\u201d ${given(r.final === "OUT")}. ${told === "call" ? `${KEPT} ` : ""}${reviewsLeft(r.reviewsLeft)}` };
}
