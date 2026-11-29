import {
  CALIBRATED_T20_02_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_MODEL_ID, PROBABILITY_MODEL_ID, type ProbabilityModelId,
} from "@lcxxvi/contracts";
import {
  CALIBRATED_T20_02_DELIVERY_PACK, CALIBRATED_T20_02_DELIVERY_PACK_SHA256, CALIBRATED_T20_02_MODEL_HASH,
  CALIBRATED_T20_02_PACK, CALIBRATED_T20_02_PACK_SHA256,
  CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_03_DELIVERY_PACK_SHA256, CALIBRATED_T20_03_MODEL_HASH,
  CALIBRATED_T20_DELIVERY_PACK, CALIBRATED_T20_DELIVERY_PACK_SHA256, CALIBRATED_T20_MODEL_HASH,
  CALIBRATED_T20_PACK, CALIBRATED_T20_PACK_SHA256, CALIBRATED_T20_TACTICS_PACK, CALIBRATED_T20_TACTICS_PACK_SHA256,
  DELIVERY_STAGE_PACK_SHA256, MODEL_PACK_SHA256,
} from "@lcxxvi/data";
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
/** The delivery-outcome pack shape: V2's fields, plus V3's optional phase terms (calibrated-t20-02 only). */
export type CalibratedDeliveryPack = typeof CALIBRATED_T20_DELIVERY_PACK & Partial<Pick<typeof CALIBRATED_T20_02_DELIVERY_PACK,
  "catchOpportunityPhaseBp" | "dismissalPhaseBp">> & Partial<Pick<typeof CALIBRATED_T20_03_DELIVERY_PACK, "catchOpportunityTopAggressionPhaseBp">>;
export type RegisteredModel = Readonly<{
  modelId: ProbabilityModelId;
  modelHash: string;
  gameplay: boolean;
  skillPack: typeof CALIBRATED_T20_PACK | null;
  deliveryPack: CalibratedDeliveryPack | null;
  tacticsPack: typeof CALIBRATED_T20_TACTICS_PACK | null;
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

export const MODEL_REGISTRY: Readonly<Record<ProbabilityModelId, RegisteredModel>> = Object.freeze({
  [PROBABILITY_MODEL_ID]: Object.freeze({ modelId: PROBABILITY_MODEL_ID, modelHash: MODEL_PACK_SHA256, gameplay: true, skillPack: null, deliveryPack: null, tacticsPack: null }),
  [CALIBRATED_T20_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_MODEL_ID, modelHash: CALIBRATED_T20_MODEL_HASH, gameplay: true,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK }),
  [CALIBRATED_T20_02_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_02_MODEL_ID, modelHash: CALIBRATED_T20_02_MODEL_HASH, gameplay: false,
    skillPack: CALIBRATED_T20_02_PACK, deliveryPack: CALIBRATED_T20_02_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK }),
  [CALIBRATED_T20_03_MODEL_ID]: Object.freeze({ modelId: CALIBRATED_T20_03_MODEL_ID, modelHash: CALIBRATED_T20_03_MODEL_HASH, gameplay: true,
    skillPack: CALIBRATED_T20_PACK, deliveryPack: CALIBRATED_T20_03_DELIVERY_PACK, tacticsPack: CALIBRATED_T20_TACTICS_PACK }),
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

/** The registered model for an id and hash pair, or null when the pair is not registered. */
export function registeredModel(modelId: unknown, modelHash: unknown): RegisteredModel | null {
  if (typeof modelId !== "string" || !Object.hasOwn(MODEL_REGISTRY, modelId)) return null;
  const entry = MODEL_REGISTRY[modelId as ProbabilityModelId];
  return entry.modelHash === modelHash ? entry : null;
}
