/**
 * Stage C model `calibrated-t20-03` (slice C7, aggression balance): the delivery-outcome component.
 *
 * Owner decision of 29 November 2026: fix the aggression balance of the calibrated T20 model before quick matches and
 * scenarios use it. Under calibrated-t20-01, batting at aggression 4 on every ball was not measurably worse than the
 * tactical captain (docs/pavilion/BATTING_POLICY_V3.md section 5). The cause is in the powerplay: there the step from
 * aggression 3 to 4 cost about 0.07 extra wickets for each extra run, against about 0.13 (fit period) and 0.16
 * (selection period) in the repository's only real yardstick for the price of attacking, the middle-to-death phase
 * comparison of full-member men's T20 internationals (C4_DELIVERY_MIX.md section 4e). See
 * docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md.
 *
 * V4 is delivery V2 (calibrated-t20-01, calibrated-t20-delivery-pack.ts) with every V2 value kept by construction, plus
 * one mechanism on an existing branch (no run or result multiplier, no forced outcome):
 *  - catchOpportunityTopAggressionPhaseBp: added, by phase, to the chance that a covered aerial shot becomes a catch
 *    chance, for each aggression level above 3 (so only at aggression 4, the all-out slog). Aggression 0 to 3 play
 *    exactly as in calibrated-t20-01.
 * The skill component (LC_CALIBRATED_T20_SKILL_V5) and the tactics component (LC_CALIBRATED_T20_TACTICS_V1) are
 * calibrated-t20-01's, shared unchanged. calibrated-t20-01 and its packs are unchanged.
 * The holdout (2025-08-30 onward) was not read.
 * Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).
 */
import { CALIBRATED_T20_DELIVERY_PACK } from "./calibrated-t20-delivery-pack.js";

function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) if (child && typeof child === "object") deepFreeze(child);
  return Object.freeze(value);
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const { manifest: v2Manifest, ...v2Values } = CALIBRATED_T20_DELIVERY_PACK;

export const CALIBRATED_T20_03_DELIVERY_PACK = deepFreeze({
  ...copy(v2Values),
  manifest: {
    ...copy(v2Manifest),
    modelId: "calibrated-t20-03",
    packVersion: "LC_CALIBRATED_T20_DELIVERY_V4",
    status: "RESEARCH_ONLY",
    gameplayIntegrationPermitted: false,
    base: {
      probabilityPackSha256: "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
      stagePackSha256: "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
      skillPackSha256: "07949faa30bab7713ae2aa6d3e00e6b443c4812fc3bbfb5e3e4e26d4fb680bfa",
    },
  },
  /**
   * V4: added to the aerial catch chance (bp, before the clamp to 0 to 10,000) for each aggression level above 3, by
   * phase. Powerplay 2,300: interpolated between measured candidates (1,200 and 2,400) so that the powerplay step from
   * aggression 2 to 4 costs the real fit-period rate of about 0.13 extra wickets per extra run (calibrated-t20-01: 0.067).
   * Middle and death 0: there calibrated-t20-01's step from 2 to 4 (0.144 and 0.120) already lies within the
   * real fit-to-selection span (0.126 to 0.155) or its sampling interval.
   */
  catchOpportunityTopAggressionPhaseBp: { T20_EARLY: 2300, T20_MIDDLE: 0, T20_LATE: 0 },
});

/** SHA-256 of LC canonical JSON of CALIBRATED_T20_03_DELIVERY_PACK; verified by the simulation model registry at load. */
export const CALIBRATED_T20_03_DELIVERY_PACK_SHA256 = "5cc9e04d2f3df5db81a0ce935a7fc59c71ce8b73a21ee114b722bb14e2e056ec";
/**
 * calibrated-t20-03's model hash: SHA-256 of LC canonical JSON of { deliveryPackSha256, skillPackSha256,
 * tacticsPackSha256 }, with calibrated-t20-01's skill V5 and tactics V1 hashes.
 */
export const CALIBRATED_T20_03_MODEL_HASH = "520d635a602fff7ba01eb43469d2dc6d14ef9e455bfde312277ba179bca56ca6";
