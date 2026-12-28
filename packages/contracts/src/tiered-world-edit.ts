import { z } from "zod";
import { HashSchema, IDSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { FictionalPlayerLifecycleModelSchema } from "./player-lifecycle.js";
import { PlayerEditModeSchema } from "./player-edit-set.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PlayerLifecycleStateV3CoreSchema, PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import {
  PersistentWorldPortableV19ManifestSchema, PersistentWorldStateV18CoreSchema, PersistentWorldStateV18MatchDayCoreSchema,
} from "./tiered-press.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { PersistentWorldIdentityV2Schema } from "./tiered-world-state.js";
import { WORLD_EDIT_MAX_CREATED_NATIONALITY, WorldEditCreatedNationalitySchema, WorldEditOriginSchema, WorldEditSetIdSchema } from "./world-edit-set.js";

/**
 * Player Editor stage E2b (docs/pavilion/editor/STAGE_E2B_BUILD.md): new three-tier careers started from a world edit
 * set (`LC_WORLD_EDIT_SET_V1`, stage 10A), on one new world state version for every new three-tier career (owner
 * item 196). New versions only; every earlier schema is unchanged.
 *
 * - Identity V3 (`LC_PERSISTENT_WORLD_IDENTITY_V3_EDITED`) is identity V2's fields unchanged plus `worldEdit`: the set
 *   by id and hash, its origin and mode, whether it edits ratings, the effective world's canonical hash and the
 *   resolved nationalities of created players.
 * - Lifecycle model V2 (`LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED`) is model V1's fields and values plus the
 *   season-close ceiling of owner item 194: every player of the career (edited or not) may develop up to the edit
 *   mode's maximum, 95 for Realism and 100 for Unrestricted. `maxPermanentSkill` stays 86 and is still what youth
 *   generation and the academy read. `editedPlayerIds` (item 195: players whose ratings were changed, and created
 *   players) is fixed at creation and decides marking only.
 * - Lifecycle state V4 (`LC_PLAYER_LIFECYCLE_STATE_V4_TIERED_EDITED`) is lifecycle state V3 with model V2.
 * - World state V19 (`LC_PERSISTENT_WORLD_STATE_V19_WORLD_EDIT`) is world state V18's fields with `worldIdentity`
 *   identity V2 or V3 and `lifecycle` lifecycle V3 or V4. Its match-day save is V18's with the V19 opening; it is stored
 *   as stored opening V10 and exported as export V20, which carries the career's set as `world-edit-set.json`.
 */
export const PERSISTENT_WORLD_IDENTITY_V3_VERSION = "LC_PERSISTENT_WORLD_IDENTITY_V3_EDITED" as const;
export const PLAYER_LIFECYCLE_MODEL_V2_VERSION = "LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED" as const;
export const PLAYER_LIFECYCLE_STATE_V4_VERSION = "LC_PLAYER_LIFECYCLE_STATE_V4_TIERED_EDITED" as const;
export const PERSISTENT_WORLD_STATE_V19_VERSION = "LC_PERSISTENT_WORLD_STATE_V19_WORLD_EDIT" as const;
export const PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V19_WORLD_EDIT_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V10_VERSION = "LC_TIERED_STORED_OPENING_V10" as const;
export const PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V20_WORLD_V19" as const;
/** The projection row scope of a career's world edit set: one row, keyed by the set's hash, written once. */
export const TIERED_WORLD_EDIT_SET_ROW_SCOPE = "TIERED_WORLD_EDIT_SET_V1" as const;
/** The export V20 entry that holds the career's world edit set (gzip, as every entry). */
export const TIERED_WORLD_EDIT_SET_EXPORT_ENTRY = "world-edit-set.json" as const;
/** At most 480 base players and 200 created players are edited. */
export const MAX_EDITED_PLAYER_IDS = 680;

export const WorldEditIdentityRefSchema = z.strictObject({
  worldEditSetId: WorldEditSetIdSchema,
  worldEditSetSha256: HashSchema,
  origin: WorldEditOriginSchema,
  /** The world set's declared mode. */
  mode: PlayerEditModeSchema,
  /** Whether the set changes any of a player's 42 ratings or creates a player (item 195). */
  ratingEdited: z.boolean(),
  /** The canonical hash of `applyWorldEditSet(base, set)`. */
  effectiveWorldCanonicalSha256: HashSchema,
  /** Every created player's nation, resolved (the entry, or the replaced player's nation), sorted by player id. */
  createdNationality: z.array(WorldEditCreatedNationalitySchema).max(WORLD_EDIT_MAX_CREATED_NATIONALITY),
});

/** `LC_PERSISTENT_WORLD_IDENTITY_V3_EDITED`: identity V2's fields unchanged, plus the world edit reference. */
export const PersistentWorldIdentityV3Schema = PersistentWorldIdentityV2Schema.extend({
  worldIdentityVersion: z.literal(PERSISTENT_WORLD_IDENTITY_V3_VERSION),
  worldEdit: WorldEditIdentityRefSchema,
});

/** `LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V2_EDITED`: model V1's fields plus the item 194 season-close ceiling. */
export const FictionalPlayerLifecycleModelV2Schema = FictionalPlayerLifecycleModelSchema.extend({
  modelVersion: z.literal(PLAYER_LIFECYCLE_MODEL_V2_VERSION),
  ceilingRule: z.literal("ALL_PLAYERS_MODE_MAX"),
  /** The upper bound of every rating at each season close: 95 (Realism) or 100 (Unrestricted). The floor stays 18. */
  seasonCloseCeiling: z.union([z.literal(95), z.literal(100)]),
  /** The players whose ratings the set changed, and the created players, sorted and unique; marking only. */
  editedPlayerIds: z.array(IDSchema).max(MAX_EDITED_PLAYER_IDS),
});

/** `LC_PLAYER_LIFECYCLE_STATE_V4_TIERED_EDITED`: lifecycle state V3's fields with model V2. */
export const PlayerLifecycleStateV4CoreSchema = PlayerLifecycleStateV3CoreSchema.extend({
  lifecycleVersion: z.literal(PLAYER_LIFECYCLE_STATE_V4_VERSION),
  model: FictionalPlayerLifecycleModelV2Schema,
});
export const PlayerLifecycleStateV4Schema = z.strictObject({ ...PlayerLifecycleStateV4CoreSchema.shape, lifecycleSha256: HashSchema });

export const TieredWorldIdentitySchema = z.discriminatedUnion("worldIdentityVersion", [PersistentWorldIdentityV2Schema, PersistentWorldIdentityV3Schema]);
export const TieredLifecycleStateSchema = z.discriminatedUnion("lifecycleVersion", [PlayerLifecycleStateV3Schema, PlayerLifecycleStateV4Schema]);

/** `LC_PERSISTENT_WORLD_STATE_V19_WORLD_EDIT` at a season opening: world state V18's fields with the two unions. */
export const PersistentWorldStateV19CoreSchema = PersistentWorldStateV18CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V19_VERSION),
  worldIdentity: TieredWorldIdentitySchema,
  lifecycle: TieredLifecycleStateSchema,
});
export const PersistentWorldStateV19Schema = z.strictObject({ ...PersistentWorldStateV19CoreSchema.shape, stateSha256: HashSchema });

/** What a V19 match-day save's hash covers and its checkpoint stores: V18's fields under the V19 literal. */
export const PersistentWorldStateV19MatchDayCoreSchema = PersistentWorldStateV18MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION),
});
export const PersistentWorldStateV19MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV19MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V19 match-day save with its opening, as the game holds it and export V20 carries it. */
export const PersistentWorldStateV19MatchDaySchema = z.strictObject({ ...PersistentWorldStateV19MatchDayStoredSchema.shape, opening: PersistentWorldStateV19Schema });

/** The parts of an opening kept smaller in its stored form, and its season history: the same in every stored opening from V10. */
export const tieredStoredOpeningState = {
  lifecycle: z.discriminatedUnion("lifecycleVersion", [
    PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    PlayerLifecycleStateV4Schema.omit({ retiredPlayers: true }),
  ]),
  economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
};
export const tieredStoredSeasonHistory = z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1);

/** `LC_TIERED_STORED_OPENING_V10`: a V19 opening as stored, as stored opening V9 holds a V18 opening. */
export const TieredStoredOpeningV10Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V10_VERSION),
  state: PersistentWorldStateV19Schema.extend(tieredStoredOpeningState),
  seasonHistory: tieredStoredSeasonHistory,
});

/**
 * `LC_PERSISTENT_WORLD_PORTABLE_V20_WORLD_V19`: export V19's layout and fields for a world state V19 career, plus the
 * career's world edit set by hash (null for a career not started from a set); when not null the archive holds the set
 * as the gzip entry `world-edit-set.json`.
 */
export const PersistentWorldPortableV20ManifestSchema = PersistentWorldPortableV19ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V19_VERSION, PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION]),
  worldEditSetSha256: HashSchema.nullable(),
});

export type WorldEditIdentityRef = z.infer<typeof WorldEditIdentityRefSchema>;
export type PersistentWorldIdentityV3 = z.infer<typeof PersistentWorldIdentityV3Schema>;
export type FictionalPlayerLifecycleModelV2 = z.infer<typeof FictionalPlayerLifecycleModelV2Schema>;
export type PlayerLifecycleStateV4Core = z.infer<typeof PlayerLifecycleStateV4CoreSchema>;
export type PlayerLifecycleStateV4 = z.infer<typeof PlayerLifecycleStateV4Schema>;
export type TieredWorldIdentity = z.infer<typeof TieredWorldIdentitySchema>;
export type TieredLifecycleState = z.infer<typeof TieredLifecycleStateSchema>;
export type PersistentWorldStateV19Core = z.infer<typeof PersistentWorldStateV19CoreSchema>;
export type PersistentWorldStateV19 = z.infer<typeof PersistentWorldStateV19Schema>;
export type PersistentWorldStateV19MatchDayCore = z.infer<typeof PersistentWorldStateV19MatchDayCoreSchema>;
export type PersistentWorldStateV19MatchDayStored = z.infer<typeof PersistentWorldStateV19MatchDayStoredSchema>;
export type PersistentWorldStateV19MatchDay = z.infer<typeof PersistentWorldStateV19MatchDaySchema>;
export type TieredStoredOpeningV10 = z.infer<typeof TieredStoredOpeningV10Schema>;
export type PersistentWorldPortableV20Manifest = z.infer<typeof PersistentWorldPortableV20ManifestSchema>;
