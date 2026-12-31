import type { BowledLength, DeliveryResolution, ScoringContext } from "@lcxxvi/contracts";
import { readBallPlaces, verdictOf, type MatchUmpire, type T20ReviewEvidence } from "@lcxxvi/contracts/t20-review";
import { ODI_REVIEW_POLICY, type ODIReviewPolicy } from "@lcxxvi/data/odi-umpires";
import { createRandomService } from "./determinism.js";
import { appealGroupOf, givenOutBp, placeBall, type T20Appeal } from "./t20-review-appeal.js";

/**
 * ADR 053: the umpire of an LC_ODI_MATCH_V3 match. Which balls can bring an appeal, how likely each umpire is to give it, where a
 * ball is placed and how it goes in the book are T20's own functions (t20-review-appeal.ts). The figures are the one-day policy's,
 * and the draws have addresses of their own.
 */
const random = createRandomService();
/** The stage is new, so no draw of the generator, of T20's reviews or of the old review layer moves. Never renumber. */
export const ODI_REVIEW_STAGE = "odi-review-v1";
type Roll = Parameters<typeof placeBall>[3];
const DRAW: Readonly<Record<Parameters<Roll>[0], number>> = Object.freeze({ APPEAL: 0, CLIPPING: 1, REASON: 2, DECISION: 3, FEELING: 4, IMPACT: 5, PITCH: 6, SIDE: 7, LINE: 8, TURN: 9, HEIGHT: 10, EDGE: 11 });

/**
 * A one-day match records the length of a ball and not how it moved, so the ball is placed as one that went nearly straight on.
 * Saying more would be a claim about the ball that nothing in the match supports.
 */
const NOT_RECORDED = Object.freeze({ path: "STRAIGHT", movesFrom: "NONE" } as const);

export type ODIAppealInput = Readonly<{ seed: string; matchId: string; attemptOrdinal: number; context: ScoringContext; resolution: DeliveryResolution; contact: string | null; length: BowledLength; umpire: Pick<MatchUmpire, "clearMistakesBp"> }>;
/** The close appeal this ball brings, with its hidden answer, or null as on most balls. */
export function drawODIAppeal(o: ODIAppealInput, policy: ODIReviewPolicy = ODI_REVIEW_POLICY): T20Appeal | null {
  const group = appealGroupOf(o.context, o.resolution, o.contact);
  if (!group) return null;
  const roll: Roll = (draw) => random.uint32({ seed: o.seed, domain: "MATCH_DELIVERY", entityId: `${o.matchId}:${o.context.inningsIndex}`, eventOrdinal: o.attemptOrdinal, stageName: ODI_REVIEW_STAGE, drawIndex: DRAW[draw] });
  const chance = (draw: Parameters<Roll>[0], bp: number) => roll(draw) % 10000 < bp, t = policy.tunable, kind = group === "PAD_OUT" || group === "PAD_NOT_OUT" ? "LBW" as const : "CAUGHT_BEHIND" as const;
  const verdict: T20Appeal["verdict"] = group === "PAD_OUT" ? (chance("CLIPPING", t.lbwOutClippingBp) ? "UMPIRES_CALL" : "OUT")
    : group === "PAD_NOT_OUT" ? (chance("CLIPPING", t.lbwNotOutClippingBp) ? "UMPIRES_CALL" : "NOT_OUT") : group === "EDGE_CAUGHT" ? "OUT" : "NOT_OUT";
  const appeals = group === "PAD_OUT" || verdict === "UMPIRES_CALL" || chance("APPEAL", group === "PAD_NOT_OUT" ? t.lbwNotOutAppealBp : group === "EDGE_CAUGHT" ? t.thinEdgeBp : t.missAppealBp);
  if (!appeals) return null;
  let evidence: T20ReviewEvidence = { kind: "CAUGHT_BEHIND", edge: verdict === "OUT" };
  if (kind === "LBW") {
    const places = placeBall(verdict, o.length, NOT_RECORDED, roll);
    evidence = { kind, edge: false, length: o.length, places, readings: readBallPlaces(places) };
  }
  if (verdictOf(evidence) !== verdict) throw new Error("LC_ODI_REVIEW_PLACES_DO_NOT_FIT");
  const onField = chance("DECISION", givenOutBp(kind, verdict, o.umpire.clearMistakesBp, policy)) ? "OUT" as const : "NOT_OUT" as const;
  const sureBp = verdict === "UMPIRES_CALL" ? t.sureWhenUmpiresCallBp : verdict === onField ? t.sureWhenRightBp : t.sureWhenWrongBp;
  return { kind, verdict, onField, feeling: chance("FEELING", sureBp) ? "SURE" : "UNSURE", evidence };
}
