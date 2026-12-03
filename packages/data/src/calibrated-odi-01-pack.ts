/**
 * Stage D model `calibrated-odi-01`: the calibrated one-day model (owner decisions of 1 December 2026, sections 1 and 2,
 * and 3 December 2026, sections 3 and 4; ADR 045). It is the D1 stage 4 candidate s4b-3
 * (docs/pavilion/stage-d/fit/s4b-3-pack.json, components SHA-256 `cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d`;
 * docs/pavilion/stage-d/D1_STAGE4_ODI_CALIBRATION.md), turned into versioned packs with pinned hashes. Every value is the
 * research candidate's, unchanged; the simulation model registry checks at load that the three components, without
 * their manifests, hash to that research SHA-256.
 *
 * Three components, as for the calibrated T20 models:
 *  - skill (LC_CALIBRATED_ODI_SKILL_V1, this file): calibrated-t20-01's skill V5 terms unchanged, re-centred on the
 *    world pack's ODI rating means (the one-day engine reads `skills.ODI`), D1 section 4a;
 *  - delivery (LC_CALIBRATED_ODI_DELIVERY_V1, this file): calibrated-t20-03's delivery V4 values with one-day phase
 *    keys (ODI_EARLY, ODI_MIDDLE, ODI_LATE) for the phase-keyed terms, plus three one-day terms that no other model
 *    carries: `runsPhaseBp` (run values by phase, stage 3b), `legalityBp` (a one-day legality component, stage 3c) and
 *    `missRunsBp` (the bye and leg-bye run term after a miss or pad, stage 4a). The generator reads one-day phase keys
 *    and these three terms only for a model whose registry entry has format ODI, so no other model's draws change;
 *  - tactics: calibrated-t20-01's tactics V1 (CALIBRATED_T20_TACTICS_PACK), shared unchanged.
 * Every term is an integer coefficient in basis points on a feature of 10,000 bp, normalised by the existing
 * probability service (BigInt arithmetic, the frozen EXP_LUT). No term adds, removes or reorders a draw, an address or a
 * category.
 * Fitted to men's ODIs between two ICC full members from 2015-07-05 to 2022-12-31 (train), chosen on 2023-01-01 to
 * 2024-12-31 (validation). The holdout (2025-01-01 onward) was read once, after these values were frozen and committed,
 * and its result is published in docs/pavilion/stage-d/D1_ODI_CALIBRATION.md section 7; no value was changed after it.
 * Derived from Cricsheet data (https://cricsheet.org/), ODC-By 1.0 (https://cricsheet.org/licensing/).
 */
import type { CalibratedTerms } from "./calibrated-t20-pack.js";

function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) if (child && typeof child === "object") deepFreeze(child);
  return Object.freeze(value);
}

const SOURCE = {
  dataset: "Cricsheet odis_json.zip",
  licence: "ODC-By-1.0",
  archiveSha256: "9a508b6fbc1f777d8bebee531273496a17323a2079392cb38cade7342313a70e",
  licenceNoticeSha256: "11a6d83734845ad09d809667aa219857a5b985b28c258a2eebf5677668a6bd3b",
  reference: "men's ODIs between two full members from 2015-07-05",
  fitPeriod: "2015-07-05 to 2022-12-31",
  selectionPeriod: "2023-01-01 to 2024-12-31",
  researchCandidate: "s4b-3",
  researchComponentsSha256: "cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d",
} as const;

export const CALIBRATED_ODI_01_SKILL_PACK = deepFreeze({
  manifest: {
    modelId: "calibrated-odi-01",
    packVersion: "LC_CALIBRATED_ODI_SKILL_V1",
    ratingMapping: "calibrated-t20-01 skill V5 terms, re-centred on the world pack's ODI rating means (D1 section 4a)",
    status: "GAMEPLAY_ONE_DAY",
    base: {
      probabilityPackSha256: "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
      stagePackSha256: "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
    },
    source: { ...SOURCE },
  },
  /** World-pack means of each ODI skill (batting: keepers, batters, all-rounders; bowling: bowling-capable players). */
  centres: {
    "TIMING": 61,
    "POWER": 60,
    "DEFENCE": 59,
    "ROTATION": 59,
    "CONTROL": 61,
    "MOVEMENT": 60,
    "VARIATION": 59
  },
  /** Contact class (MISS, PAD, GROUND, AERIAL, EDGE, HIT_WICKET). */
  contact: {
    "MISS": {
      "CONTROL": 21000
    },
    "AERIAL": {
      "VARIATION": 8000
    },
    "EDGE": {
      "VARIATION": 8000
    }
  } as CalibratedTerms,
  /** Run value after bat contact (categories 0, 1, 2, 3, 4, 6). */
  runs: {
    "0": {
      "CONTROL": 24000,
      "ROTATION": -13000
    },
    "4": {
      "TIMING": 1200,
      "POWER": 1200,
      "CONTROL": -13000,
      "MOVEMENT": -13000,
      "VARIATION": 3000
    },
    "6": {
      "TIMING": 1200,
      "POWER": 1200,
      "CONTROL": -13000,
      "MOVEMENT": -13000,
      "VARIATION": 3000
    }
  } as CalibratedTerms,
  /** Cancels synthetic-alpha-01's bowled and lbw skill terms (controlBp, defenceBp in DELIVERY_STAGE_PACK). */
  cancelMissDismissalSkill: true,
});

/** SHA-256 of LC canonical JSON of CALIBRATED_ODI_01_SKILL_PACK; verified by the simulation model registry at load. */
export const CALIBRATED_ODI_01_SKILL_PACK_SHA256 = "3850495db18e76cea4bb3bd7cca95d992ccdfa66c0354a42b6b46ad287724807";

export const CALIBRATED_ODI_01_DELIVERY_PACK = deepFreeze({
  manifest: {
    modelId: "calibrated-odi-01",
    packVersion: "LC_CALIBRATED_ODI_DELIVERY_V1",
    status: "GAMEPLAY_ONE_DAY",
    base: {
      probabilityPackSha256: "d47d5caca955b7a374b0052d712b1674bca6d855e222194ce9f0587d8580b7ab",
      stagePackSha256: "34efa3037702e44a134ea38b414eab3e97c6f79f10b3e5458bc2ab05412e5d7a",
      skillPackSha256: "3850495db18e76cea4bb3bd7cca95d992ccdfa66c0354a42b6b46ad287724807",
    },
    source: { ...SOURCE },
  },
  contact: {
    /** Additive intercepts (bp of logit) by one-day phase (D1 stage 1, stage 4b in overs 11 to 40). */
    intercept: {
      "ODI_EARLY": {
        "MISS": 7700,
        "PAD": 7700,
        "GROUND": 0,
        "AERIAL": -8400,
        "EDGE": 0,
        "HIT_WICKET": -16000
      },
      "ODI_MIDDLE": {
        "MISS": -22600,
        "PAD": -22600,
        "GROUND": 0,
        "AERIAL": -2600,
        "EDGE": 0,
        "HIT_WICKET": -16000
      },
      "ODI_LATE": {
        "MISS": -27700,
        "PAD": -27700,
        "GROUND": 0,
        "AERIAL": -5900,
        "EDGE": 0,
        "HIT_WICKET": -16000
      }
    },
    /** Additive coefficient (bp) on the aggression feature (aggression - 2) x 10,000. */
    aggression: {"MISS": -1000, "PAD": 0, "GROUND": 0, "AERIAL": 0, "EDGE": -1000, "HIT_WICKET": -1000},
  },
  /** Base weights for run categories 0, 1, 2, 3, 4, 6 after bat contact. */
  runs: {
    GROUND: [1450, 5900, 1000, 60, 2900, 0],
    AERIAL: [1500, 1600, 900, 100, 2000, 3800],
    EDGE: [4500, 2300, 500, 0, 2400, 0],
  },
  /** Coefficients (bp) on ring and deep coverage (0 to 10,000 bp each) for each run category. */
  runsCoverageBp: {
    RING: {"0": 14000, "1": -6000, "2": -9000, "3": -6000, "4": -2000, "6": -5000},
    DEEP: {"0": -8000, "1": 3000, "2": 5000, "3": 0, "4": -30000, "6": -20000},
  },
  /** Coefficient (bp) on (aggression - 2) x 10,000 for each run category after a GROUND or AERIAL shot. */
  runsAggressionBp: {"0": -3500, "1": 0, "2": 0, "3": 0, "4": 3500, "6": 2000},
  catchOpportunityBp: {"AERIAL": 1800, "EDGE": 3000},
  dismissalInterceptBp: {"BOWLED": -26000, "LBW": -21000, "RUN_OUT": -57000},
  /** Coefficient (bp) on max(0, aggression - 2) x the field's spread (bp) for each run category after a GROUND or AERIAL shot. */
  runsAggressionDeepBp: {"0": -7000, "1": 2500, "2": 2000, "3": 0, "4": 0, "6": 0},
  /** Added to catchOpportunityBp for each aggression level above 2 (subtracted below), clamped to 0 to 10,000. */
  catchOpportunityAggressionBp: {"AERIAL": 300, "EDGE": 0},
  /** Coefficient (bp) on the aggression feature (aggression - 2) x 10,000 in the run-out category. */
  runOutAggressionBp: 8000,
  /** Stumping chance as a fraction of the keeping sigmoid (synthetic-alpha-01: 3 / 1000). */
  stumping: {"numerator": 70, "denominator": 1000},
  /** Coefficients (bp) on the pitch feature seamBp + turnBp - 2 x centreBp of the current pitch. */
  pitch: {
    centreBp: 5600,
    contact: {"MISS": 4500, "PAD": 4500, "GROUND": 0, "AERIAL": 0, "EDGE": 4500, "HIT_WICKET": 0},
    runs: {"0": 3000, "1": 0, "2": 0, "3": 0, "4": -3750, "6": -3750},
  },
  /** Added to the aerial catch chance for each aggression level above 3, by one-day phase (C7's term by phase analogy). */
  catchOpportunityTopAggressionPhaseBp: {"ODI_EARLY": 2300, "ODI_MIDDLE": 0, "ODI_LATE": 0},
  /** Catch-chance term by one-day phase, aerial and edge tied (D1 stage 1; stage 4b in overs 11 to 40). */
  catchOpportunityPhaseBp: {
    "ODI_EARLY": {
      "AERIAL": -2400,
      "EDGE": -2400
    },
    "ODI_MIDDLE": {
      "AERIAL": -250,
      "EDGE": -250
    },
    "ODI_LATE": {
      "AERIAL": -450,
      "EDGE": -450
    }
  },
  /** Bowled and lbw intercepts after a miss or pad, by one-day phase, tied (D1 stage 3a; stage 4b in overs 1 to 10). */
  dismissalPhaseBp: {
    "ODI_EARLY": {
      "BOWLED": -11900,
      "LBW": -11900
    },
    "ODI_MIDDLE": {
      "BOWLED": 0,
      "LBW": 0
    },
    "ODI_LATE": {
      "BOWLED": 0,
      "LBW": 0
    }
  },
  /**
   * One-day only (D1 stage 3b; stage 4b in overs 11 to 40): added (bp, feature 10,000) to a run category after a
   * covered shot, by one-day phase and contact.
   */
  runsPhaseBp: {
    "ODI_EARLY": {
      "GROUND": {
        "1": 3500,
        "4": 4000
      }
    },
    "ODI_MIDDLE": {
      "GROUND": {
        "1": -12700,
        "4": -7900
      }
    },
    "ODI_LATE": {
      "GROUND": {
        "1": 8800,
        "4": 2600
      }
    }
  },
  /** One-day only (D1 stage 3c): added (bp, feature 10,000) to the WIDE and NO_BALL legality categories. */
  legalityBp: {"WIDE": 8700, "NO_BALL": -8000},
  /**
   * One-day only (D1 stage 4a): added (bp, feature 10,000) to the "1" and "4" categories, tied, of the run draw after a
   * MISS (byes) or a PAD (leg-byes). The draw keeps its three categories in the same order.
   */
  missRunsBp: {"MISS": -2000, "PAD": 22000},
});

/** SHA-256 of LC canonical JSON of CALIBRATED_ODI_01_DELIVERY_PACK; verified by the simulation model registry at load. */
export const CALIBRATED_ODI_01_DELIVERY_PACK_SHA256 = "dd576c8cf2d19d94774cafdf7c2213f8c87617f985f0b169c006ed6bf665f33c";
/**
 * calibrated-odi-01's model hash, recorded in an `LC_ODI_SETUP_V2` set-up's `versions.modelHash`: SHA-256 of LC
 * canonical JSON of { deliveryPackSha256, skillPackSha256, tacticsPackSha256 }, the tactics being calibrated-t20-01's
 * tactics V1 (CALIBRATED_T20_TACTICS_PACK_SHA256).
 */
export const CALIBRATED_ODI_01_MODEL_HASH = "f2f9ac1088af1db786e7c641b3f2965ef83f5c8241a2126da04fa27f5d1157b8";
/** The research candidate's components SHA-256 (s4b-3): the three components above without their manifests. */
export const CALIBRATED_ODI_01_RESEARCH_COMPONENTS_SHA256 = "cdafa8a6ea5bf75f20d8cd3245448d44eba232e8308bc44e7f527e16539fe08d";
