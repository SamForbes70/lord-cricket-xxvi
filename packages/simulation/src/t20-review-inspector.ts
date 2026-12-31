import { canonicalJson, type DeliveryRecorded } from "@lcxxvi/contracts";
import { REVIEW_EVENT_TYPE, verdictOf, type T20AppealEvent, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { explainBall, inspectorOutcomeOf, unavailable, type DeliveryInspection, type InspectorOutcomeId } from "./delivery-inspector.js";
import { decidedResolution } from "./t20-review-appeal.js";
import { replayT20ReviewEvents, t20ReviewMatchAsV5, type T20SessionV6 } from "./t20-review-match.js";
import type { T20Session } from "./t20-match.js";
import { scoreDelivery } from "@lcxxvi/domain";
import { t20GeneratorRequest } from "./t20-match.js";
import { generateDelivery } from "./generator.js";

/** What the umpires did to a ball: null when there was no close appeal. `without` is what the ball was before anybody decided. */
export type UmpireInspection = Readonly<{ kind: T20AppealEvent["kind"]; onField: "OUT" | "NOT_OUT"; final: "OUT" | "NOT_OUT"; outcome: T20ReviewEvent["outcome"]; without: InspectorOutcomeId; changedTheBall: boolean }>;
export type T20ReviewInspection = Readonly<{ ball: DeliveryInspection; umpire: UmpireInspection | null }>;

/**
 * `inspectT20Delivery` for LC_T20_MATCH_V6. The chances are the generator's, and the check is the same, with the umpire's decision
 * put on the generator's ball first. A close appeal that nobody reviewed is explained only if the decision was a clear mistake:
 * the chances would otherwise tell the page the answer that ADR 053 keeps from it. Never throws.
 */
export function inspectT20ReviewDelivery(s: T20SessionV6, sequence: number): T20ReviewInspection {
  return inspectUmpiredDelivery(s.events, sequence, (events) => t20ReviewMatchAsV5(replayT20ReviewEvents(s.setup, events)));
}
/** The explanation itself, for every match with these umpires. `playedTo` gives the match as V5 knows it after the events given. */
export function inspectUmpiredDelivery(events: T20SessionV6["events"], sequence: number, playedTo: (events: T20SessionV6["events"]) => Readonly<T20Session>): T20ReviewInspection {
  const none = (reason: string): T20ReviewInspection => ({ ball: unavailable(sequence, reason), umpire: null });
  try {
    const event = events[sequence - 1];
    if (!event || event.sequence !== sequence || event.type !== "DELIVERY_RECORDED") return none("That entry is not a recorded delivery.");
    const payload = event.payload as unknown as { event: DeliveryRecorded; attemptOrdinal: number; traceHash: string }, reviewed = events[sequence - 2]?.type === REVIEW_EVENT_TYPE;
    const v5 = playedTo(events.slice(0, sequence - 1));
    if (v5.core.phase !== "READY" || v5.core.globalAttemptOrdinal !== payload.attemptOrdinal) return none("The state before this ball could not be rebuilt.");
    if (!reviewed) return { ball: explainBall(v5, payload, sequence, null), umpire: null };
    const review = events[sequence - 2]!.payload as unknown as T20ReviewEvent, { kind } = events[sequence - 3]!.payload as unknown as T20AppealEvent, verdict = verdictOf(review.evidence);
    if ((review.outcome === "NOT_REVIEWED" || review.outcome === "NO_REVIEWS_LEFT") && (verdict === "UMPIRES_CALL" || verdict === review.onField))
      return none("There was a close appeal and nobody reviewed it, so what the cameras saw is not shown.");
    const { req, context } = t20GeneratorRequest(v5), was = scoreDelivery(context, generateDelivery(req).resolution);
    const ball = explainBall(v5, payload, sequence, null, (r) => decidedResolution(r, context, kind, review.onField, review.final));
    return { ball, umpire: ball.status === "VERIFIED" ? { kind, onField: review.onField, final: review.final, outcome: review.outcome, without: inspectorOutcomeOf(was), changedTheBall: canonicalJson(was) !== canonicalJson(payload.event) } : null };
  } catch (error) {
    return none(`This ball could not be explained (${error instanceof Error ? error.message : "unknown error"}).`);
  }
}
