import type { WorldPack } from "@lcxxvi/contracts";
import type { TieredNameLayerRef, TieredNameLayerRefV2, TieredNameLayerRefV3, TieredNameLayerV1, TieredNameLayerV2, TieredNameLayerV3, TieredV27NameLayerRef } from "@lcxxvi/contracts/tiered";
import { TIERED_NAME_LAYER_PINS, TIERED_NAME_LAYER_V2_PINS, TIERED_NAME_LAYER_V3_PINS, validateTieredNameLayer, validateTieredNameLayerV2, validateTieredNameLayerV3 } from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";

function assert(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(`INVALID_TIERED_NAME_LAYER: ${message}`);
}

/**
 * Byte, canonical-hash and structural verification of the optional name layer against `TIERED_NAME_LAYER_PINS`, over
 * the verified fictional three-tier world. The layer is presentation only: nothing here changes the world, a rating,
 * a seed or a result.
 */
export function verifyTieredNameLayerBytes(bytes: Readonly<Uint8Array>, world: WorldPack): TieredNameLayerV1 {
  const layer = validateTieredNameLayer(pinnedJson(bytes, TIERED_NAME_LAYER_PINS), world);
  assert(sha256Hex(canonicalStateBytes(layer)) === TIERED_NAME_LAYER_PINS.canonicalSha256, "canonical layer pin mismatch");
  return layer;
}

/** The same checks for the second layer, against `TIERED_NAME_LAYER_V2_PINS`. */
export function verifyTieredNameLayerV2Bytes(bytes: Readonly<Uint8Array>, world: WorldPack): TieredNameLayerV2 {
  const layer = validateTieredNameLayerV2(pinnedJson(bytes, TIERED_NAME_LAYER_V2_PINS), world);
  assert(sha256Hex(canonicalStateBytes(layer)) === TIERED_NAME_LAYER_V2_PINS.canonicalSha256, "canonical layer pin mismatch");
  return layer;
}

/** The same checks for the third layer, against `TIERED_NAME_LAYER_V3_PINS`. */
export function verifyTieredNameLayerV3Bytes(bytes: Readonly<Uint8Array>, world: WorldPack): TieredNameLayerV3 {
  const layer = validateTieredNameLayerV3(pinnedJson(bytes, TIERED_NAME_LAYER_V3_PINS), world);
  assert(sha256Hex(canonicalStateBytes(layer)) === TIERED_NAME_LAYER_V3_PINS.canonicalSha256, "canonical layer pin mismatch");
  return layer;
}

/** Whichever layer `id` names, verified against its own pins. */
export function verifyAnyTieredNameLayerBytes(id: TieredV27NameLayerRef["nameLayerId"], bytes: Readonly<Uint8Array>, world: WorldPack): TieredNameLayerV1 | TieredNameLayerV2 | TieredNameLayerV3 {
  return id === TIERED_NAME_LAYER_V3_PINS.nameLayerId ? verifyTieredNameLayerV3Bytes(bytes, world)
    : id === TIERED_NAME_LAYER_V2_PINS.nameLayerId ? verifyTieredNameLayerV2Bytes(bytes, world) : verifyTieredNameLayerBytes(bytes, world);
}

function pinnedJson(bytes: Readonly<Uint8Array>, pins: Readonly<{ fileSha256: string; byteLength: number }>): unknown {
  assert(bytes instanceof Uint8Array && bytes.byteLength > 0, "layer bytes missing");
  assert(sha256Hex(bytes) === pins.fileSha256 && bytes.byteLength === pins.byteLength, "layer bytes are not the pinned layer");
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error("INVALID_TIERED_NAME_LAYER: layer bytes are not strict UTF-8 JSON");
  }
}

/** The reference a world state V16 career keeps to the pinned layer. */
export function tieredNameLayerRef(): TieredNameLayerRef {
  return { nameLayerId: TIERED_NAME_LAYER_PINS.nameLayerId, nameLayerCanonicalSha256: TIERED_NAME_LAYER_PINS.canonicalSha256 };
}

/** The reference a world state V22 career keeps to the pinned second layer. */
export function tieredNameLayerV2Ref(): TieredNameLayerRefV2 {
  return { nameLayerId: TIERED_NAME_LAYER_V2_PINS.nameLayerId, nameLayerCanonicalSha256: TIERED_NAME_LAYER_V2_PINS.canonicalSha256 };
}

/** The reference a world state V27 career keeps to the pinned third layer. */
export function tieredNameLayerV3Ref(): TieredNameLayerRefV3 {
  return { nameLayerId: TIERED_NAME_LAYER_V3_PINS.nameLayerId, nameLayerCanonicalSha256: TIERED_NAME_LAYER_V3_PINS.canonicalSha256 };
}

/** The reference to the pinned layer with this id. */
export function tieredNameLayerRefOf(id: TieredV27NameLayerRef["nameLayerId"]): TieredV27NameLayerRef {
  return [tieredNameLayerRef(), tieredNameLayerV2Ref(), tieredNameLayerV3Ref()].find((ref) => ref.nameLayerId === id)!;
}
