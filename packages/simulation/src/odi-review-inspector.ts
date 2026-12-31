import { canonicalJson, type DeliveryRecorded } from "@lcxxvi/contracts";
import { REVIEW_EVENT_TYPE, verdictOf } from "@lcxxvi/contracts/t20-review";
import type { ODIAppealEvent, ODIReviewEvent } from "@lcxxvi/contracts/odi-review";
import { scoreDelivery } from "@lcxxvi/domain";
import { explainBall, inspectorOutcomeOf, odiGeneratorRequest, ONE_DAY_ENGINE, unavailable, type DeliveryInspection } from "./delivery-inspector.js";
import { generateDelivery } from "./generator.js";
import { odiReviewMatchAsV2, replayODIReviewEvents, type ODISessionV3 } from "./odi-review-match.js";
import { decidedResolution } from "./t20-review-appeal.js";
import type { UmpireInspection } from "./t20-review-inspector.js";

export type ODIReviewInspection = Readonly<{ ball: DeliveryInspection; umpire: UmpireInspection | null }>;

/**
 * `inspectDelivery` for LC_ODI_MATCH_V3. The chances are the generator's, and the check is the same, with the umpire's decision
 * put on the generator's ball first. A close appeal that nobody reviewed is explained only if the decision was a clear mistake:
 * the chances would otherwise tell the page the answer that ADR 053 keeps from it. Never throws.
 */
export function inspectODIReviewDelivery(s: ODISessionV3, sequence: number): ODIReviewInspection {
  const none = (reason: string): ODIReviewInspection => ({ ball: unavailable(sequence, reason), umpire: null });
  try {
    const event = s.events[sequence - 1];
    if (!event || event.sequence !== sequence || event.type !== "DELIVERY_RECORDED") return none("That entry is not a recorded delivery.");
    const payload = event.payload as unknown as { event: DeliveryRecorded; attemptOrdinal: number; traceHash: string }, reviewed = s.events[sequence - 2]?.type === REVIEW_EVENT_TYPE;
    const before = replayODIReviewEvents(s.setup, s.events.slice(0, sequence - 1));
    if (before.core.phase !== "READY" || before.core.globalAttemptOrdinal !== payload.attemptOrdinal) return none("The state before this ball could not be rebuilt.");
    const v2 = odiReviewMatchAsV2(before);
    if (!reviewed) return { ball: explainBall(v2, payload, sequence, ONE_DAY_ENGINE), umpire: null };
    const review = s.events[sequence - 2]!.payload as unknown as ODIReviewEvent, { kind } = s.events[sequence - 3]!.payload as unknown as ODIAppealEvent, verdict = verdictOf(review.evidence);
    if ((review.outcome === "NOT_REVIEWED" || review.outcome === "NO_REVIEWS_LEFT") && (verdict === "UMPIRES_CALL" || verdict === review.onField))
      return none("There was a close appeal and nobody reviewed it, so what the cameras saw is not shown.");
    const req = odiGeneratorRequest(v2), { context } = req, was = scoreDelivery(context, generateDelivery(req).resolution);
    const ball = explainBall(v2, payload, sequence, ONE_DAY_ENGINE, (r) => decidedResolution(r, context, kind, review.onField, review.final));
    return { ball, umpire: ball.status === "VERIFIED" ? { kind, onField: review.onField, final: review.final, outcome: review.outcome, without: inspectorOutcomeOf(was), changedTheBall: canonicalJson(was) !== canonicalJson(payload.event) } : null };
  } catch (error) {
    return none(`This ball could not be explained (${error instanceof Error ? error.message : "unknown error"}).`);
  }
}
