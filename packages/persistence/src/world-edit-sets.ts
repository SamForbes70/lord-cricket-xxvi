import { canonicalJson } from "@lcxxvi/contracts";
import { WorldEditSetV1Schema, type WorldEditSetV1 } from "@lcxxvi/contracts/tiered";
import { EditSetStore, editSetSha256Hex, IndexedDbPlayerEditSetKv, WORLD_EDIT_SET_KEY_PREFIX, type PlayerEditSetKv } from "./player-edit-sets.js";

/**
 * Plan step 10, stage 10C: where `LC_WORLD_EDIT_SET_V1` sets live, as stage 10A section 1.11 says. Rows of the existing
 * `settings` store under `world-edit-set:v1:<worldEditSetId>`, with five backups a set under
 * `world-edit-set-backup:v1:<worldEditSetId>:<worldEditSetSha256>`. The database stays at version 1. On its own entry
 * (`@lcxxvi/persistence/world-edit`), so only the world editor's screens load the format.
 */
export const WORLD_EDIT_SET_BACKUP_KEY_PREFIX = "world-edit-set-backup:v1:";

/** Strict schema, then the player set's seal, then the world set's (stage 10A section 1.9). */
export async function validateStoredWorldEditSet(raw: unknown): Promise<WorldEditSetV1> {
  const set = WorldEditSetV1Schema.parse(raw);
  const { editSetSha256, ...players } = set.players;
  if ((await editSetSha256Hex(canonicalJson(players))) !== editSetSha256) throw new Error("WORLD_EDIT_PLAYER_SET_SEAL_MISMATCH");
  const { worldEditSetSha256, ...core } = set;
  if ((await editSetSha256Hex(canonicalJson(core))) !== worldEditSetSha256) throw new Error("WORLD_EDIT_SET_SEAL_MISMATCH");
  return set;
}

export class WorldEditSetStore extends EditSetStore<WorldEditSetV1> {
  constructor(kv: PlayerEditSetKv = new IndexedDbPlayerEditSetKv()) {
    super(kv, {
      prefix: WORLD_EDIT_SET_KEY_PREFIX, backupPrefix: WORLD_EDIT_SET_BACKUP_KEY_PREFIX, keyMismatch: "WORLD_EDIT_SET_KEY_MISMATCH",
      id: (set) => set.worldEditSetId, seal: (set) => set.worldEditSetSha256, validate: validateStoredWorldEditSet,
    });
  }
}
