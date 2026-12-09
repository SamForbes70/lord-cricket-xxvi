import { TIERED_WORLD_PINS, validateTieredWorld } from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";

function assert(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(`INVALID_TIERED_WORLD: ${message}`);
}

function strictJson(bytes: Readonly<Uint8Array>, label: string): unknown {
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error(`INVALID_TIERED_WORLD: ${label} bytes are not strict UTF-8 JSON`);
  }
}

/**
 * Byte, canonical-hash and structural verification of the three-tier world and its nation pack against
 * `TIERED_WORLD_PINS` (plan step 5, stage 2). The counterpart of `verifyFrozenWorldBytes`, which is unchanged. No game
 * path calls this yet.
 */
export function verifyTieredWorldBytes(
  worldBytes: Readonly<Uint8Array>,
  manifestInput: unknown,
  nationPackBytes: Readonly<Uint8Array>,
): ReturnType<typeof validateTieredWorld> {
  assert(worldBytes instanceof Uint8Array && worldBytes.byteLength > 0, "world bytes missing");
  assert(nationPackBytes instanceof Uint8Array && nationPackBytes.byteLength > 0, "nation pack bytes missing");
  const worldHash = sha256Hex(worldBytes);
  const nationHash = sha256Hex(nationPackBytes);
  assert(worldHash === TIERED_WORLD_PINS.worldFileSha256, "world file bytes are not the pinned tiered world");
  assert(worldBytes.byteLength === TIERED_WORLD_PINS.worldByteLength, "world file length mismatch");
  assert(nationHash === TIERED_WORLD_PINS.nationPackFileSha256, "nation pack bytes are not the pinned nation pack");
  assert(nationPackBytes.byteLength === TIERED_WORLD_PINS.nationPackByteLength, "nation pack length mismatch");
  const validated = validateTieredWorld(strictJson(worldBytes, "world"), manifestInput, strictJson(nationPackBytes, "nation pack"));
  assert(sha256Hex(canonicalStateBytes(validated.world)) === TIERED_WORLD_PINS.worldCanonicalSha256, "canonical world pin mismatch");
  assert(sha256Hex(canonicalStateBytes(validated.nationPack)) === TIERED_WORLD_PINS.nationPackCanonicalSha256, "canonical nation pack pin mismatch");
  return validated;
}
