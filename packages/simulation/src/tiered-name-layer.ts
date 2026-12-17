import type { WorldPack } from "@lcxxvi/contracts";
import type { TieredNameLayerRef, TieredNameLayerV1 } from "@lcxxvi/contracts/tiered";
import { TIERED_NAME_LAYER_PINS, validateTieredNameLayer } from "@lcxxvi/data/tiered";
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
  assert(bytes instanceof Uint8Array && bytes.byteLength > 0, "layer bytes missing");
  assert(sha256Hex(bytes) === TIERED_NAME_LAYER_PINS.fileSha256 && bytes.byteLength === TIERED_NAME_LAYER_PINS.byteLength, "layer bytes are not the pinned layer");
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error("INVALID_TIERED_NAME_LAYER: layer bytes are not strict UTF-8 JSON");
  }
  const layer = validateTieredNameLayer(raw, world);
  assert(sha256Hex(canonicalStateBytes(layer)) === TIERED_NAME_LAYER_PINS.canonicalSha256, "canonical layer pin mismatch");
  return layer;
}

/** The reference a world state V16 career keeps to the pinned layer. */
export function tieredNameLayerRef(): TieredNameLayerRef {
  return { nameLayerId: TIERED_NAME_LAYER_PINS.nameLayerId, nameLayerCanonicalSha256: TIERED_NAME_LAYER_PINS.canonicalSha256 };
}
