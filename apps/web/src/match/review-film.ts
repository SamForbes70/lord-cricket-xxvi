import type { T20AppealEvent } from "@lcxxvi/contracts/t20-review";
import type { AppealView, DecidedView } from "../rain/rain-runtime.js";
import type { Reading, Tracking } from "../scenes/ball-path.js";
import { checks, type Verdict } from "../scenes/review-words.js";
import { FACTS, standing, type Panel } from "../scenes/umpire-list.js";
import type { SeenAppeal, View } from "./protocol.js";
import { reviewLine } from "./review-line.js";

/** ADR 053: an appeal of an ordinary match as the television review knows one. Nothing here decides anything. */
export type Told = "REVIEW" | "MISSED" | null;
/** What there is to show of an appeal that is over: a review, or a wrong decision that nobody reviewed. */
export const toldOf = ({ review }: SeenAppeal): Told => (review.evidence === null ? null : review.outcome === "NOT_REVIEWED" || review.outcome === "NO_REVIEWS_LEFT" ? "MISSED" : "REVIEW");
export const panelOf = (view: View): Panel => { const { ends, upstairs } = view.reviews!.umpires; return { ends: [ends[0].id, ends[1].id], upstairs: upstairs.id }; };

const overOf = (a: T20AppealEvent): string => `${Math.floor(a.legalBallsBefore / 6)}.${(a.legalBallsBefore % 6) + 1}`;
export function appealOf(a: T20AppealEvent, view: View): AppealView {
  const name = (playerId: string) => ({ playerId, name: view.names[playerId] ?? playerId }), over = overOf(a), out = a.onField === "OUT";
  const batting = view.teams.find((t) => t.playerIds.includes(a.strikerId))!, field = view.teams.find((t) => t.id !== batting.id)!;
  return {
    text: `Over ${over}: ${name(a.bowlerId).name} to ${name(a.strikerId).name}. The umpire is ${FACTS[standing(panelOf(view), over).bowlers].name}.`, feeling: "", kind: a.kind, out, sure: a.feeling === "SURE",
    teamId: a.reviewTeamId, batting: a.reviewTeamId === batting.id, left: a.reviewsLeft, over, leftHanded: view.hands[a.strikerId] === "L",
    striker: name(a.strikerId), bowler: name(a.bowlerId), keeper: name(field.keeperId), captain: name(field.captainId),
  };
}

const LIGHTS: Record<string, Reading> = { IN_LINE: "IN", OUTSIDE_OFF: "IN", FULL_TOSS: "IN", HITTING: "IN", UMPIRES_CALL: "UMPIRES_CALL", OUTSIDE_LEG: "OUT", OUTSIDE: "OUT", MISSING: "OUT" };
/** What an appeal came to. For a wrong decision that nobody reviewed, `out` is what it should have been. */
export function decidedOf(x: SeenAppeal): DecidedView {
  const { evidence: e, outcome, final, onField, reviewsLeft: left } = x.review, missed = toldOf(x) === "MISSED";
  const tracking: Tracking | null = e?.kind === "LBW" ? { pitching: LIGHTS[e.readings.pitching]!, impact: LIGHTS[e.readings.impact]!, wickets: LIGHTS[e.readings.wickets]! } : null;
  return { outcome, out: missed ? onField !== "OUT" : final === "OUT", tracking, length: e?.kind === "LBW" ? e.length : null, left, ...(e?.kind === "LBW" ? { places: e.places } : {}) };
}

/** The result in words, for whoever does not see it filmed: what was decided, and then the checks. */
export function resultWords(x: SeenAppeal, view: View): { said: string; checks: string } | null {
  if (!toldOf(x)) return null;
  const [, edge, track] = checks(x.appeal.kind, decidedOf(x) as Verdict), side = view.teams.find((t) => t.id === x.appeal.reviewTeamId)?.name ?? "The side";
  return { said: reviewLine(x, (id) => view.names[id] ?? id, side).text, checks: x.appeal.kind === "LBW" && toldOf(x) === "REVIEW" ? `${edge} ${track}` : x.appeal.kind === "LBW" ? track : edge };
}
