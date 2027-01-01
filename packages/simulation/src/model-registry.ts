import {
  CALIBRATED_ODI_01_MODEL_ID, CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_04_MODEL_ID, CALIBRATED_T20_05_MODEL_ID, CALIBRATED_T20_06_MODEL_ID, CALIBRATED_T20_MODEL_ID, PROBABILITY_MODEL_ID,
  type ProbabilityModelId,
} from "@lcxxvi/contracts";
import {
  CALIBRATED_ODI_01_DELIVERY_PACK, CALIBRATED_ODI_01_DELIVERY_PACK_SHA256, CALIBRATED_ODI_01_MODEL_HASH,
  CALIBRATED_ODI_01_RESEARCH_COMPONENTS_SHA256, CALIBRATED_ODI_01_SKILL_PACK, CALIBRATED_ODI_01_SKILL_PACK_SHA256,
  type CalibratedContactId, type CalibratedRunId,
  CALIBRATED_T20_02_DELIVERY_PACK, CALIBRATED_T20_02_DELIVERY_PACK_SHA256, CALIBRATED_T20_02_MODEL_HASH,
  CALIBRATED_T20_02_PACK, CALIBRATED_T20_02_PACK_SHA256,
  CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_03_DELIVERY_PACK_SHA256, CALIBRATED_T20_03_MODEL_HASH,
  CALIBRATED_T20_DELIVERY_PACK, CALIBRATED_T20_DELIVERY_PACK_SHA256, CALIBRATED_T20_MODEL_HASH,
  CALIBRATED_T20_PACK, CALIBRATED_T20_PACK_SHA256, CALIBRATED_T20_TACTICS_PACK, CALIBRATED_T20_TACTICS_PACK_SHA256,
  DELIVERY_STAGE_PACK_SHA256, MODEL_PACK_SHA256,
  CALIBRATED_T20_04_MODEL_HASH, CALIBRATED_T20_04_TERMS_PACK, CALIBRATED_T20_04_TERMS_PACK_SHA256, type CalibratedT20TermsPack,
} from "@lcxxvi/data";
import { CALIBRATED_T20_05_MODEL_HASH, CALIBRATED_T20_06_MODEL_HASH, T20_05_BOWLING_PACK, T20_05_BOWLING_PACK_SHA256, T20_06_BOWLING_PACK, T20_06_BOWLING_PACK_SHA256, type T20BowlingPack } from "@lcxxvi/data/t20-05";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";

/**
 * Stage C (owner decision, 25 November 2026, option A): probability models keyed by model id.
 * synthetic-alpha-01 is unchanged and remains the model of every V1 set-up, save and archive. calibrated-t20-01 adds the
 * CALIBRATED_T20_PACK skill terms to synthetic-alpha-01's packs. Owner decision, 29 November 2026: it is also a
 * gameplay model, for new T20 games through an `LC_T20_SETUP_V2` request (see docs/GAMEPLAY_MODEL_V2_2026-11-29.md).
 * Its packs and hashes are not touched: their manifests still say RESEARCH_ONLY because the manifests are hash-pinned
 * and the measured evidence is recorded against those hashes. The registry's `gameplay` flag is the approval.
 * Each entry pins the SHA-256 that a set-up records as `versions.modelHash`.
 * C4: calibrated-t20-01 also carries the delivery-outcome component CALIBRATED_T20_DELIVERY_PACK, and its model hash
 * covers both components (CALIBRATED_T20_MODEL_HASH).
 * C5: a third component, the tactics pack CALIBRATED_T20_TACTICS_PACK (bowling length, effort and slip cordon; design
 * choices, not fitted), and the model hash covers all three.
 * C6: a second research model, calibrated-t20-02, a separately versioned refit with its own skill pack (V6) and
 * delivery pack (V3, which adds catch-chance and bowled and lbw terms by phase), and calibrated-t20-01's tactics pack
 * shared unchanged. calibrated-t20-01's entry, packs and hashes are unchanged. Research only: gameplay false.
 * C7 (aggression balance, docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md): calibrated-t20-03, calibrated-t20-01's skill V5
 * and tactics V1 shared unchanged, with delivery V4 (delivery V2 plus the top-level slog's catch risk by phase). Gameplay
 * true: it met the three goals of that record, and it is the model for new T20 games (GAMEPLAY_T20_MODEL_ID below).
 */
/** A generator phase that carries phase-keyed terms: the T20 phases, and the one-day phases for a one-day model. */
export type CalibratedPhaseKey = "T20_EARLY" | "T20_MIDDLE" | "T20_LATE" | "ODI_EARLY" | "ODI_MIDDLE" | "ODI_LATE";
type ByPhase<T> = Readonly<Partial<Record<CalibratedPhaseKey, T>>>;
/**
 * The delivery-outcome pack shape: V2's fields with its contact intercepts keyed by phase, plus V3's and V4's optional
 * phase terms (calibrated-t20-02 and -03), and the three one-day terms of calibrated-odi-01 (`runsPhaseBp`,
 * `legalityBp`, `missRunsBp`), which only a model registered with format ODI carries and the generator reads.
 */
export type CalibratedDeliveryPack = Omit<typeof CALIBRATED_T20_DELIVERY_PACK, "manifest" | "contact"> & {
  readonly manifest: Readonly<{ modelId: string; packVersion: string }>;
  readonly contact: Readonly<{ intercept: ByPhase<Readonly<Record<CalibratedContactId, number>>>; aggression: Readonly<Record<CalibratedContactId, number>> }>;
  readonly catchOpportunityPhaseBp?: ByPhase<Readonly<{ AERIAL: number; EDGE: number }>>;
  readonly dismissalPhaseBp?: ByPhase<Readonly<{ BOWLED: number; LBW: number }>>;
  readonly catchOpportunityTopAggressionPhaseBp?: ByPhase<number>;
  readonly runsPhaseBp?: ByPhase<Readonly<Partial<Record<"GROUND" | "AERIAL" | "EDGE", Readonly<Partial<Record<CalibratedRunId, number>>>>>>>;
  readonly legalityBp?: Readonly<{ WIDE: number; NO_BALL: number }>;
  readonly missRunsBp?: Readonly<{ MISS: number; PAD: number }>;
};
/** The skill component shape (calibrated-t20-01's skill V5, calibrated-t20-02's V6, calibrated-odi-01's one-day V1). */
export type CalibratedSkillPack = Omit<typeof CALIBRATED_T20_PACK, "manifest"> & { readonly manifest: Readonly<{ modelId: string; packVersion: string }> };
export type RegisteredModel = Readonly<{
  modelId: ProbabilityModelId;
  modelHash: string;
  /**
   * The format the model is for: null for synthetic-alpha-01 (every format), T20 for the calibrated T20 models, ODI for
   * calibrated-odi-01. The generator reads one-day phase keys and the one-day terms only for a model with format ODI.
   */
  format: "T20" | "ODI" | null;
  /**
   * Approved for new T20 games (the historic flag; owner decision of 29 November 2026). Every T20 gameplay check reads
   * it, so a one-day model always has it false and can never be chosen for a T20 match.
   */
  gameplay: boolean;
  /** Approved for new one-day games (owner decisions of 1 and 3 December 2026; ADR 045). Only calibrated-odi-01. */
  oneDayGameplay: boolean;
  skillPack: CalibratedSkillPack | null;
  deliveryPack: CalibratedDeliveryPack | null;
  tacticsPack: typeof CALIBRATED_T20_TACTICS_PACK | null;
  /**
   * ADR 048: approved for new standalone T20 exhibitions (and their super overs) only, through an `LC_T20_SETUP_V3`
   * request. Only calibrated-t20-04, whose `gameplay` flag is false, so every other T20 path (careers, scenarios,
   * tournaments, tours, auctions, rain and player reviews, imported rosters) refuses it without being edited.
   */
  t20ExhibitionGameplay: boolean;
  /**
   * ADR 048: the fourth component of calibrated-t20-04 (field contract 02, the spell predictability term and the line
   * channel), null for every other model. The engine reads its field contract and the generator its terms only when
   * it is present, so no other model's request or draw changes.
   */
  termsPack: CalibratedT20TermsPack | null;
  /**
   * ADR 051: the fifth component, of calibrated-t20-05 only: bowling speed, stamina and the bowler's choice of ball. A match on
   * a model that has it is played by the engine LC_T20_MATCH_V4; every other match by LC_T20_MATCH_V1, as before.
   */
  bowlingPack: T20BowlingPack | null;
}>;

if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_PACK)) !== CALIBRATED_T20_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 pack bytes do not match the pinned hash");
if (CALIBRATED_T20_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 base pack is not the pinned synthetic-alpha-01 pack");
if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_DELIVERY_PACK)) !== CALIBRATED_T20_DELIVERY_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 delivery pack bytes do not match the pinned hash");
if (CALIBRATED_T20_DELIVERY_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_T20_DELIVERY_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256 ||
    CALIBRATED_T20_DELIVERY_PACK.manifest.base.skillPackSha256 !== CALIBRATED_T20_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 delivery pack is not built on the pinned packs");
if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_TACTICS_PACK)) !== CALIBRATED_T20_TACTICS_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 tactics pack bytes do not match the pinned hash");
if (CALIBRATED_T20_TACTICS_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_T20_TACTICS_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 tactics pack is not built on the pinned packs");
if (sha256Hex(canonicalStateBytes({ deliveryPackSha256: CALIBRATED_T20_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256 })) !== CALIBRATED_T20_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-01 model hash does not cover its pinned components");
// C6: calibrated-t20-02's own chain (skill V6, delivery V3 built on skill V6, the shared tactics V1).
if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_02_PACK)) !== CALIBRATED_T20_02_PACK_SHA256 ||
    CALIBRATED_T20_02_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_T20_02_PACK.manifest.modelId !== CALIBRATED_T20_02_MODEL_ID)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-02 skill pack bytes or base do not match the pinned hash");
if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_02_DELIVERY_PACK)) !== CALIBRATED_T20_02_DELIVERY_PACK_SHA256 ||
    CALIBRATED_T20_02_DELIVERY_PACK.manifest.modelId !== CALIBRATED_T20_02_MODEL_ID ||
    CALIBRATED_T20_02_DELIVERY_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_T20_02_DELIVERY_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256 ||
    CALIBRATED_T20_02_DELIVERY_PACK.manifest.base.skillPackSha256 !== CALIBRATED_T20_02_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-02 delivery pack is not the pinned pack built on the pinned packs");
if (sha256Hex(canonicalStateBytes({ deliveryPackSha256: CALIBRATED_T20_02_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_02_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256 })) !== CALIBRATED_T20_02_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-02 model hash does not cover its pinned components");
// C7: calibrated-t20-03's chain (calibrated-t20-01's skill V5, delivery V4 built on it, the shared tactics V1).
if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_03_DELIVERY_PACK)) !== CALIBRATED_T20_03_DELIVERY_PACK_SHA256 ||
    CALIBRATED_T20_03_DELIVERY_PACK.manifest.modelId !== CALIBRATED_T20_03_MODEL_ID ||
    CALIBRATED_T20_03_DELIVERY_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_T20_03_DELIVERY_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256 ||
    CALIBRATED_T20_03_DELIVERY_PACK.manifest.base.skillPackSha256 !== CALIBRATED_T20_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-03 delivery pack is not the pinned pack built on the pinned packs");
if (sha256Hex(canonicalStateBytes({ deliveryPackSha256: CALIBRATED_T20_03_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256 })) !== CALIBRATED_T20_03_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-03 model hash does not cover its pinned components");

// Stage D (ADR 045): calibrated-odi-01's chain (one-day skill V1, one-day delivery V1 built on it, the shared tactics V1),
// and the link to the research record: the three components without their manifests are the research candidate s4b-3.
if (sha256Hex(canonicalStateBytes(CALIBRATED_ODI_01_SKILL_PACK)) !== CALIBRATED_ODI_01_SKILL_PACK_SHA256 ||
    CALIBRATED_ODI_01_SKILL_PACK.manifest.modelId !== CALIBRATED_ODI_01_MODEL_ID ||
    CALIBRATED_ODI_01_SKILL_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_ODI_01_SKILL_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-odi-01 skill pack bytes or base do not match the pinned hash");
if (sha256Hex(canonicalStateBytes(CALIBRATED_ODI_01_DELIVERY_PACK)) !== CALIBRATED_ODI_01_DELIVERY_PACK_SHA256 ||
    CALIBRATED_ODI_01_DELIVERY_PACK.manifest.modelId !== CALIBRATED_ODI_01_MODEL_ID ||
    CALIBRATED_ODI_01_DELIVERY_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_ODI_01_DELIVERY_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256 ||
    CALIBRATED_ODI_01_DELIVERY_PACK.manifest.base.skillPackSha256 !== CALIBRATED_ODI_01_SKILL_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-odi-01 delivery pack is not the pinned pack built on the pinned packs");
if (sha256Hex(canonicalStateBytes({ deliveryPackSha256: CALIBRATED_ODI_01_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_ODI_01_SKILL_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256 })) !== CALIBRATED_ODI_01_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-odi-01 model hash does not cover its pinned components");
{
  const values = (pack: object) => Object.fromEntries(Object.entries(pack).filter(([key]) => key !== "manifest"));
  if (sha256Hex(canonicalStateBytes({ skill: values(CALIBRATED_ODI_01_SKILL_PACK), delivery: values(CALIBRATED_ODI_01_DELIVERY_PACK),
    tactics: values(CALIBRATED_T20_TACTICS_PACK) })) !== CALIBRATED_ODI_01_RESEARCH_COMPONENTS_SHA256)
    throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-odi-01 components are not the research candidate s4b-3");
}

// ADR 048: calibrated-t20-04's chain: calibrated-t20-03's three components, shared unchanged, and the terms pack built on
// them. The model hash covers all four.
if (sha256Hex(canonicalStateBytes(CALIBRATED_T20_04_TERMS_PACK)) !== CALIBRATED_T20_04_TERMS_PACK_SHA256 ||
    CALIBRATED_T20_04_TERMS_PACK.manifest.modelId !== CALIBRATED_T20_04_MODEL_ID ||
    CALIBRATED_T20_04_TERMS_PACK.manifest.base.probabilityPackSha256 !== MODEL_PACK_SHA256 ||
    CALIBRATED_T20_04_TERMS_PACK.manifest.base.stagePackSha256 !== DELIVERY_STAGE_PACK_SHA256 ||
    CALIBRATED_T20_04_TERMS_PACK.manifest.base.skillPackSha256 !== CALIBRATED_T20_PACK_SHA256 ||
    CALIBRATED_T20_04_TERMS_PACK.manifest.base.deliveryPackSha256 !== CALIBRATED_T20_03_DELIVERY_PACK_SHA256 ||
    CALIBRATED_T20_04_TERMS_PACK.manifest.base.tacticsPackSha256 !== CALIBRATED_T20_TACTICS_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-04 terms pack is not the pinned pack built on calibrated-t20-03's components");
if (sha256Hex(canonicalStateBytes({ deliveryPackSha256: CALIBRATED_T20_03_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256, termsPackSha256: CALIBRATED_T20_04_TERMS_PACK_SHA256 })) !== CALIBRATED_T20_04_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-04 model hash does not cover its pinned components");

// ADR 051: calibrated-t20-05's chain: calibrated-t20-04's four components, shared unchanged, and the bowling pack.
if (T20_05_BOWLING_PACK.manifest.modelId !== CALIBRATED_T20_05_MODEL_ID || sha256Hex(canonicalStateBytes(T20_05_BOWLING_PACK)) !== T20_05_BOWLING_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-05 bowling pack bytes do not match the pinned hash");
if (sha256Hex(canonicalStateBytes({ bowlingPackSha256: T20_05_BOWLING_PACK_SHA256, deliveryPackSha256: CALIBRATED_T20_03_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256, termsPackSha256: CALIBRATED_T20_04_TERMS_PACK_SHA256 })) !== CALIBRATED_T20_05_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-05 model hash does not cover its pinned components");
// ADR 054: calibrated-t20-06's chain: the same four components, and calibrated-t20-05's bowling pack with another world's named speeds.
if (T20_06_BOWLING_PACK.manifest.modelId !== CALIBRATED_T20_06_MODEL_ID || sha256Hex(canonicalStateBytes(T20_06_BOWLING_PACK)) !== T20_06_BOWLING_PACK_SHA256)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-06 bowling pack bytes do not match the pinned hash");
if (sha256Hex(canonicalStateBytes({ bowlingPackSha256: T20_06_BOWLING_PACK_SHA256, deliveryPackSha256: CALIBRATED_T20_03_DELIVERY_PACK_SHA256, skillPackSha256: CALIBRATED_T20_PACK_SHA256,
  tacticsPackSha256: CALIBRATED_T20_TACTICS_PACK_SHA256, termsPackSha256: CALIBRATED_T20_04_TERMS_PACK_SHA256 })) !== CALIBRATED_T20_06_MODEL_HASH)
  throw new Error("UNSUPPORTED_MODEL_HASH: calibrated-t20-06 model hash does not cover its pinned components");

export const MODEL_REGISTRY: Readonly<Record<ProbabilityModelId, RegisteredModel>> = Object.freeze({
  [PROBABILITY_MODEL_ID]: Object.freeze({ modelId: PROBABILITY_MODEL_ID, modelHash: MODEL_PACK_SHA256, format: null, gameplay: true, oneDayGameplay: false,
    skillPack: null, deliveryPack: null, tacticsPack: null, t20ExhibitionGameplay: false, termsPack: null, bowlingPack: null }),
  [CALIBRATED_T20_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_MODEL_ID, modelHash: CALIBRATED_T20_MODEL_HASH, format: "T20", gameplay: true, oneDayGameplay: false,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: false, termsPack: null, bowlingPack: null }),
  [CALIBRATED_T20_02_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_02_MODEL_ID, modelHash: CALIBRATED_T20_02_MODEL_HASH, format: "T20", gameplay: false, oneDayGameplay: false,
    skillPack: CALIBRATED_T20_02_PACK, deliveryPack: CALIBRATED_T20_02_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: false, termsPack: null, bowlingPack: null }),
  [CALIBRATED_T20_03_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_03_MODEL_ID, modelHash: CALIBRATED_T20_03_MODEL_HASH, format: "T20", gameplay: true, oneDayGameplay: false,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_03_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: false, termsPack: null, bowlingPack: null }),
  [CALIBRATED_ODI_01_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_ODI_01_MODEL_ID, modelHash: CALIBRATED_ODI_01_MODEL_HASH, format: "ODI", gameplay: false, oneDayGameplay: true,
    skillPack: CALIBRATED_ODI_01_SKILL_PACK, deliveryPack: CALIBRATED_ODI_01_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: false, termsPack: null, bowlingPack: null }),
  [CALIBRATED_T20_04_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_04_MODEL_ID, modelHash: CALIBRATED_T20_04_MODEL_HASH, format: "T20", gameplay: false, oneDayGameplay: false,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_03_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: true,
    termsPack: CALIBRATED_T20_04_TERMS_PACK, bowlingPack: null }),
  [CALIBRATED_T20_05_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_05_MODEL_ID, modelHash: CALIBRATED_T20_05_MODEL_HASH, format: "T20", gameplay: false, oneDayGameplay: false,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_03_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: false,
    termsPack: CALIBRATED_T20_04_TERMS_PACK, bowlingPack: T20_05_BOWLING_PACK }),
  [CALIBRATED_T20_06_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_06_MODEL_ID, modelHash: CALIBRATED_T20_06_MODEL_HASH, format: "T20", gameplay: false, oneDayGameplay: false,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_03_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK, t20ExhibitionGameplay: false,
    termsPack: CALIBRATED_T20_04_TERMS_PACK, bowlingPack: T20_06_BOWLING_PACK }),
});

/**
 * The model that new T20 games use (owner decision, 29 November 2026). A new T20 set-up request is
 * `LC_T20_SETUP_V2` and names this id and hash; V1 requests keep synthetic-alpha-01.
 * C7 (owner order of 29 November 2026: fix the aggression balance before quick match and scenarios use the calibrated
 * model): calibrated-t20-03, because under calibrated-t20-01 batting at aggression 4 on every ball was not worse than
 * the captain (43.5% of decided matches to the captain over 1,000 matches), and under calibrated-t20-03 it loses
 * (54.3%, 95% interval 51.2 to 57.4), with the calibration gates of the C5 and C6 records held
 * (docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md). calibrated-t20-01 stays a gameplay model, unchanged, so any V2
 * request or save that names it behaves as before.
 */
export const GAMEPLAY_T20_MODEL_ID = CALIBRATED_T20_03_MODEL_ID;
export const GAMEPLAY_T20_MODEL_HASH = CALIBRATED_T20_03_MODEL_HASH;

/**
 * The model that new one-day games use (owner decisions of 1 and 3 December 2026; ADR 045). A new one-day set-up request
 * is `LC_ODI_SETUP_V2` and names this id and hash; V1 requests keep synthetic-alpha-01.
 */
export const GAMEPLAY_ODI_MODEL_ID = CALIBRATED_ODI_01_MODEL_ID;
export const GAMEPLAY_ODI_MODEL_HASH = CALIBRATED_ODI_01_MODEL_HASH;
/**
 * ADR 048: the model that, before ADR 051, new standalone T20 exhibitions with the world's clubs (quick, guided and custom matches, with or
 * without an edited world copy) and their super overs use. A new such match is an `LC_T20_SETUP_V3` request naming this
 * id and hash. Every other T20 path keeps GAMEPLAY_T20_MODEL_ID (calibrated-t20-03) in this step.
 */
export const EXHIBITION_T20_MODEL_ID = CALIBRATED_T20_04_MODEL_ID;
export const EXHIBITION_T20_MODEL_HASH = CALIBRATED_T20_04_MODEL_HASH;
/** True for a registered model approved for new standalone T20 exhibitions only (calibrated-t20-04). */
export function isT20ExhibitionModel(model: RegisteredModel | null): model is RegisteredModel {
  return model !== null && model.format === "T20" && model.t20ExhibitionGameplay && !model.gameplay && model.modelId !== PROBABILITY_MODEL_ID;
}
/** The registered model with this id, or null. Its hash is the caller's to check. */
export const registeredModelById = (modelId: string): RegisteredModel | null => (Object.hasOwn(MODEL_REGISTRY, modelId) ? MODEL_REGISTRY[modelId as ProbabilityModelId] : null);
/** ADR 051: true for calibrated-t20-05 (and ADR 054's calibrated-t20-06, which only the roster engine V4 plays), the model whose matches LC_T20_MATCH_V4 plays. New standalone T20 exhibitions with the world's clubs name it. */
export function isT20BallChoiceModel(model: RegisteredModel | null): model is RegisteredModel & Readonly<{ bowlingPack: T20BowlingPack; termsPack: CalibratedT20TermsPack }> {
  return model !== null && model.bowlingPack !== null;
}
/** True for a registered model approved for new one-day games (calibrated-odi-01). */
export function isOneDayGameplayModel(model: RegisteredModel | null): model is RegisteredModel {
  return model !== null && model.format === "ODI" && model.oneDayGameplay && model.modelId !== PROBABILITY_MODEL_ID;
}

/** The registered model for an id and hash pair, or null when the pair is not registered. */
export function registeredModel(modelId: unknown, modelHash: unknown): RegisteredModel | null {
  if (typeof modelId !== "string" || !Object.hasOwn(MODEL_REGISTRY, modelId)) return null;
  const entry = MODEL_REGISTRY[modelId as ProbabilityModelId];
  return entry.modelHash === modelHash ? entry : null;
}
