import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { CareerMatchDigestSchema } from "./match-digest.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { CompletedSeasonReferenceSchema } from "./squad-economy.js";
import { SquadEconomyStateV2Schema } from "./tiered-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import {
  MAX_TIERED_KEPT_ARCHIVES_PER_SEASON,
  NationalityLedgerEntrySchema,
  PersistentWorldIdentityV2Schema,
  TieredCareerProjectionSchema,
  TieredRolloverReceiptSchema,
} from "./tiered-world-state.js";
import { TIERED_SEASON_MATCHES, TieredSeasonStateSchema, TierIdSchema } from "./tiered-world.js";

/**
 * Plan step 5, stage 3 part C (docs/pavilion/step5/STAGE3C_PERSISTENCE_AND_STORAGE.md): the world state the 24-club
 * career persists. Stage 2's `LC_PERSISTENT_WORLD_STATE_V8` names lifecycle V2, whose retired records keep at most 8
 * clubs; stage 3 part B moved the 24-club career to lifecycle V3 (`LC_PLAYER_LIFECYCLE_STATE_V3_TIERED`). A schema is
 * never widened, so this is a new version of world state V8 with three changes:
 *
 * - `lifecycle` is lifecycle V3.
 * - `currentSeasonSeed` keeps the current season's seed, so a loaded career plays the same season (the season state
 *   keeps only the seed's hash).
 * - Finished seasons are held as references (`{ seasonId, recordSha256 }`) in memory too, not only in the checkpoint:
 *   a record is read from its row when a screen needs it, so memory does not grow with every finished season. The
 *   state hash is unchanged by this: world states V5 to V8 already hash finished seasons by reference.
 * - `seasonArchiveIndex` binds, for each finished season, which matches kept a full archive (the keep rule) and the
 *   hash of the digests written for the others, so a digest is a fact the state's hash covers.
 *
 * Stage 2's world state V8 stays as it is; nothing writes it, and the part C reader refuses it.
 */
export const PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION = "LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3" as const;
/** The row scope that holds one finished season's match digests (one row a season). */
export const TIERED_MATCH_DIGEST_SET_ROW_SCOPE = "TIERED_MATCH_DIGEST_SET_V1" as const;
export const TIERED_MATCH_DIGEST_SET_VERSION = "LC_TIERED_MATCH_DIGEST_SET_V1" as const;

/** One finished season's archive keep record (design, section 8.2, option B). */
export const TieredSeasonArchiveIndexEntrySchema = z.strictObject({
  seasonId: IDSchema,
  /** The tier of the user's club that season; null for a career with no managed club. */
  managedTierId: TierIdSchema.nullable(),
  /** The fixtures that kept a full ball-by-ball archive, in play order. */
  keptFixtureIds: z.array(IDSchema).max(MAX_TIERED_KEPT_ARCHIVES_PER_SEASON),
  digestCount: CounterSchema.max(TIERED_SEASON_MATCHES),
  /** SHA-256 of the canonical JSON of the season's digest set (`LC_TIERED_MATCH_DIGEST_SET_V1`). */
  digestSetSha256: HashSchema,
});

/** The digests written when the matches that keep no archive were simulated, for one season, in play order. */
export const TieredMatchDigestSetSchema = z.strictObject({
  digestSetVersion: z.literal(TIERED_MATCH_DIGEST_SET_VERSION),
  seasonId: IDSchema,
  digests: z.array(CareerMatchDigestSchema).max(TIERED_SEASON_MATCHES),
});

export const PersistentWorldStateV8Lifecycle3CoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION),
  worldIdentity: PersistentWorldIdentityV2Schema,
  careerId: IDSchema,
  controlledTeamId: IDSchema.nullable(),
  currentSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  currentCalendarYear: z.number().int().min(1900).max(9999),
  currentSeasonSeed: z.string().min(1).max(256),
  currentSeason: TieredSeasonStateSchema,
  completedSeasons: z.array(CompletedSeasonReferenceSchema).max(MAX_PERSISTENT_SEASONS - 1),
  seasonArchiveIndex: z.array(TieredSeasonArchiveIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
  careerProjection: TieredCareerProjectionSchema,
  lifecycle: PlayerLifecycleStateV3Schema,
  economy: SquadEconomyStateV2Schema,
  nationalityLedger: z.array(NationalityLedgerEntrySchema).max(20000),
  lastRolloverReceipt: TieredRolloverReceiptSchema.nullable(),
  revision: CounterSchema,
});

/** `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3`: in memory and in a checkpoint alike (finished seasons by reference). */
export const PersistentWorldStateV8Lifecycle3Schema = z.strictObject({
  ...PersistentWorldStateV8Lifecycle3CoreSchema.shape,
  stateSha256: HashSchema,
});

export type TieredSeasonArchiveIndexEntry = z.infer<typeof TieredSeasonArchiveIndexEntrySchema>;
export type TieredMatchDigestSet = z.infer<typeof TieredMatchDigestSetSchema>;
export type PersistentWorldStateV8Lifecycle3Core = z.infer<typeof PersistentWorldStateV8Lifecycle3CoreSchema>;
export type PersistentWorldStateV8Lifecycle3 = z.infer<typeof PersistentWorldStateV8Lifecycle3Schema>;
