/**
 * Model `calibrated-t20-04` (ADR 048; owner decisions of 3 December 2026, sections 2 and 7 to 12, and 4 December 2026,
 * section 1): the fourth component, the terms pack `LC_CALIBRATED_T20_TERMS_V1`.
 *
 * calibrated-t20-04 is the research candidate `calibrated-t20-04-c4` (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md,
 * identical in every measured match to round 3's `-04-c3`). Its joint refit chose c0, so its skill, delivery and
 * tactics components are calibrated-t20-03's, shared unchanged (skill V5, delivery V4, tactics V1). This pack holds the
 * three terms the research added, with the values the owner fixed:
 *  - T1, field contract 02 (`LC_FIELD_CONTRACT_02`): each fielding slot's shot sector in the ADR 013 / ADR 041 convention
 *    (0 third man, 1 point, 2 cover, 3 mid-off, 4 mid-on, 5 midwicket, 6 square leg, 7 fine leg), the field being set
 *    for the batter on strike, so a slot's batter-relative sector is the same for either hand. Depths, roles, legality
 *    rules and slot names stay those of `LC_FIELD_CONTRACT_01`, which is unchanged;
 *  - T2, predictability over the bowler's spell: for a yorker or a short ball, k = 1,400 bp for each of the bowler's
 *    earlier legal balls in his current spell with the same intended length, at most 5 (7,000 bp, the 0.7-logit bound),
 *    taken from MISS and EDGE and given to GROUND and AERIAL on the contact row of the intended length;
 *  - T3, the line channel: additive bp on the tactics rows of every executed length, by the bowler's line. OFF: edge
 *    +3,000, pad -1,000, bowled +2,000, lbw +1,000, four +1,500 (s = 3,000, b = 2,000, run cost 1,500). STUMPS: none.
 *    LEG: round 1's fixed values, pad +1,000, aerial +500, four -1,000 (the leg-line directive itself stays off).
 * No slower ball. Every term is at most 7,000 bp at its largest feature value. Every term goes through the integer
 * probability service on existing categories; no draw is added, removed or reordered.
 * The holdout (2025-08-30 onward) was not read to make this pack. Design values and research choices; not fitted to it.
 */
function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) if (child && typeof child === "object") deepFreeze(child);
  return Object.freeze(value);
}

export type CalibratedLineId = "OFF" | "STUMPS" | "LEG";
export type CalibratedLineTerms = Readonly<{
  contact: Readonly<Partial<Record<"MISS" | "PAD" | "GROUND" | "AERIAL" | "EDGE", number>>>;
  runs: Readonly<Partial<Record<"0" | "1" | "2" | "3" | "4" | "6", number>>>;
  dismissal: Readonly<Partial<Record<"BOWLED" | "LBW", number>>>;
}>;

export const CALIBRATED_T20_04_TERMS_PACK = deepFreeze({
  manifest: {
    modelId: "calibrated-t20-04",
    packVersion: "LC_CALIBRATED_T20_TERMS_V1",
    researchCandidate: "calibrated-t20-04-c4",
    basis: "research round 4 final candidate; design values fixed by the owner (decisions of 3 December 2026, sections 7, 9, 10 and 12)",
    base: {
      probabilityPackSha256: "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
      stagePackSha256: "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
      skillPackSha256: "07949faa30bab7713ae2aa6d3e00e6b443c4812fc3bbfb5e3e4e26d4fb680bfa",
      deliveryPackSha256: "5cc9e04d2f3df5db81a0ce935a7fc59c71ce8b73a21ee114b722bb14e2e056ec",
      tacticsPackSha256: "006d7af87aa76d8c64bec76217c510df68447951ab60f9bf8e217e707d63f0e1",
    },
  },
  fieldContract: {
    registryId: "LC_FIELD_CONTRACT_02",
    setFor: "BATTER_ON_STRIKE",
    sectors: {
      "slip-1": 0, "slip-2": 0, point: 1, cover: 2, "mid-off": 3, "mid-on": 4, midwicket: 5,
      "deep-square-leg": 6, "fine-leg": 7, "deep-cover": 2, "long-on": 4,
    },
  },
  predictability: {
    scope: "SPELL",
    lengths: ["YORKER", "SHORT"],
    perBallBp: 1400,
    cap: 5,
  },
  line: {
    OFF: { contact: { EDGE: 3000, PAD: -1000 }, runs: { "4": 1500 }, dismissal: { BOWLED: 2000, LBW: 1000 } },
    STUMPS: { contact: {}, runs: {}, dismissal: {} },
    LEG: { contact: { PAD: 1000, AERIAL: 500 }, runs: { "4": -1000 }, dismissal: {} },
  },
});
export type CalibratedT20TermsPack = typeof CALIBRATED_T20_04_TERMS_PACK;

/** SHA-256 of LC canonical JSON of CALIBRATED_T20_04_TERMS_PACK; verified by the simulation model registry at load. */
export const CALIBRATED_T20_04_TERMS_PACK_SHA256 = "367958f121d304f1ead39080fd04de3e879f2d5c334a1a6b440dae90598a8d70";
/**
 * calibrated-t20-04's model hash: SHA-256 of LC canonical JSON of { deliveryPackSha256, skillPackSha256,
 * tacticsPackSha256, termsPackSha256 }, with calibrated-t20-03's delivery V4, skill V5 and tactics V1 hashes.
 */
export const CALIBRATED_T20_04_MODEL_HASH = "94f175612ff1e837ad2a92a8cce1acc3c24b6868b10e770efee6e85848202a1b";
