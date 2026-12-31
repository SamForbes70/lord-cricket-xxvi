import { REVIEW_GEOMETRY, REVIEWS_AN_INNINGS } from "@lcxxvi/contracts/t20-review";
import { ODI_REVIEW_POLICY_VERSION } from "@lcxxvi/contracts/odi-review";
import { T20_REVIEW_POLICY, type T20ReviewPolicy } from "./index.js";

/**
 * LC_ODI_REVIEW_POLICY_V1 (ADR 053), in basis points. The umpires, their numbers and the draw are the T20 ones. The names mean
 * what they mean in `T20_REVIEW_POLICY`. The figures under `tunable` are for one-day matches, where far more balls hit the pad
 * without being out. They come from
 * a count of 480 tuning matches, by the arithmetic the tests repeat, and are judged in docs/pavilion/step13/ODI_V3_PASS_MARKS.md. Once a match can be saved, any change is a new version.
 */
export const ODI_REVIEW_POLICY = Object.freeze({
  version: ODI_REVIEW_POLICY_VERSION, geometry: REVIEW_GEOMETRY.version, reviewsAnInnings: REVIEWS_AN_INNINGS,
  /** The owner's, as in T20. */
  umpiresCallGivenOutBp: T20_REVIEW_POLICY.umpiresCallGivenOutBp,
  tunable: Object.freeze({
    lbwOutClippingBp: 3000, lbwNotOutClippingBp: 181,
    lbwNotOutAppealBp: 1000, thinEdgeBp: 4500, missAppealBp: 600,
    lbwOutMissed: 11905, lbwNotOutGiven: 5117, edgeMissed: 13032, noEdgeGiven: 12268,
    sureWhenWrongBp: 8500, sureWhenUmpiresCallBp: 4000, sureWhenRightBp: 1500,
  }),
});
export type ODIReviewPolicy = Omit<T20ReviewPolicy, "version"> & Readonly<{ version: typeof ODI_REVIEW_POLICY_VERSION }>;
