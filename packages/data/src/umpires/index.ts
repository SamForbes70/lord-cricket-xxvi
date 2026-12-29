import { REVIEW_GEOMETRY, REVIEWS_AN_INNINGS, T20_REVIEW_POLICY_VERSION, UMPIRE_NUMBERS_VERSION, type MatchUmpire, type MatchUmpireId, type UmpireForm } from "@lcxxvi/contracts/t20-review";

/**
 * LC_UMPIRE_NUMBERS_V1 (ADR 053): clear mistakes in 10,000 close appeals, before any review. The ten are the owner's (items 375
 * and 378) and average 1,400. A match stores its own three, so a new table never changes an old match. Changing one is a new version.
 */
const CLEAR_MISTAKES_BP: Readonly<Record<MatchUmpireId, number>> = Object.freeze({
  perpetua: 1000, bettina: 1100, hyacinth: 1200, nalini: 1300, tavita: 1400, dulcie: 1400, cornelius: 1500, horace: 1600, magnus: 1700, osric: 1800,
});
/** The form card's three grades. The player and the computer read the grade, never the number. */
export const umpireFormOf = (clearMistakesBp: number): UmpireForm => clearMistakesBp <= 1200 ? "SHARP" : clearMistakesBp <= 1500 ? "STEADY" : "BOLD";
export const UMPIRE_NUMBERS: Readonly<{ version: typeof UMPIRE_NUMBERS_VERSION; umpires: Readonly<Record<MatchUmpireId, Readonly<MatchUmpire>>> }> = Object.freeze({
  version: UMPIRE_NUMBERS_VERSION,
  umpires: Object.freeze(Object.fromEntries(Object.entries(CLEAR_MISTAKES_BP).map(([id, clearMistakesBp]) => [id, Object.freeze({ id, clearMistakesBp, form: umpireFormOf(clearMistakesBp) })])) as Record<MatchUmpireId, MatchUmpire>),
});

/**
 * LC_T20_REVIEW_POLICY_V1: STARTING figures for the trial, in basis points, none of them measured in a V6 match. Tuning may change
 * those under `tunable` before the result run (docs/pavilion/step13/T20_V6_PASS_MARKS.md). Once a match can be saved, any change
 * is a new version. How often each kind of appeal is wrong is worked out in the trial from the umpires' numbers.
 */
export const T20_REVIEW_POLICY = Object.freeze({
  version: T20_REVIEW_POLICY_VERSION, geometry: REVIEW_GEOMETRY.version, reviewsAnInnings: REVIEWS_AN_INNINGS,
  /** An umpire's call is given out this often, whichever way the generator had it. */
  umpiresCallGivenOutBp: 5000,
  tunable: Object.freeze({
    /** Balls that hit the pad and only clip the stumps: of those the generator gave out, and of those it did not. */
    lbwOutClippingBp: 3000, lbwNotOutClippingBp: 370,
    /** How often the side a decision went against feels sure: when it is wrong, an umpire's call, and right. */
    sureWhenWrongBp: 8500, sureWhenUmpiresCallBp: 4000, sureWhenRightBp: 1500,
  }),
});
