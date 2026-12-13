import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV2Schema } from "./tiered-economy.js";
import { PlayerLifecycleStateV3Schema, RetiredPlayerRecordV2Schema } from "./tiered-lifecycle.js";
import { PersistentWorldPortableV10ManifestSchema, TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { PersistentWorldStateV9CoreSchema } from "./tiered-persistence.js";

/**
 * Plan step 5, stage 5E (docs/pavilion/step5/STAGE5E_SAVE_SIZE.md; owner item 43 of 7 December 2026, recorded on
 * 12 December): the three-tier career's save size. New versions only; every earlier schema is unchanged.
 *
 * - World state V10 (`LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY`) has world state V9's fields and rules. The game
 *   holds and plays it exactly as V9, so a V10 career plays the same seasons. What differs is how it is stored.
 * - After a match day a V10 career saves only that day's progress: `LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY_MATCH_DAY`
 *   is the season progress V2 and the hash of the season's opening, not the opening itself. Its hash covers the opening
 *   by that hash. In memory, and in export V11, the opening travels with it (`PersistentWorldStateV10MatchDaySchema`).
 * - The opening is stored once a season (`LC_TIERED_STORED_OPENING_V1`, one row a season), without its history: the
 *   retired players and the economy ledger entries of finished seasons are in one row a finished season
 *   (`LC_TIERED_SEASON_HISTORY_V1`), bound by hash. A load joins them back and checks every hash of the full state.
 * - A checkpoint at a season opening is a reference to that row (`LC_TIERED_OPENING_CHECKPOINT_V1`).
 * - Export V11 (`LC_PERSISTENT_WORLD_PORTABLE_V11_WORLD_V10`) is export V10's layout for a V10 career.
 */
export const PERSISTENT_WORLD_STATE_V10_VERSION = "LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY" as const;
export const PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_VERSION = "LC_TIERED_STORED_OPENING_V1" as const;
/** The row scope of a V10 career's stored openings (key: the season id). */
export const TIERED_STORED_OPENING_ROW_SCOPE = "TIERED_STORED_OPENING_V1" as const;
export const TIERED_SEASON_HISTORY_VERSION = "LC_TIERED_SEASON_HISTORY_V1" as const;
/** The row scope of a V10 career's finished-season history (key: the finished season's id). */
export const TIERED_SEASON_HISTORY_ROW_SCOPE = "TIERED_SEASON_HISTORY_V1" as const;
export const TIERED_OPENING_CHECKPOINT_VERSION = "LC_TIERED_OPENING_CHECKPOINT_V1" as const;
export const PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V11_WORLD_V10" as const;

/** `LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY` at a season opening: world state V9's fields under a new version. */
export const PersistentWorldStateV10CoreSchema = PersistentWorldStateV9CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V10_VERSION),
});
export const PersistentWorldStateV10Schema = z.strictObject({ ...PersistentWorldStateV10CoreSchema.shape, stateSha256: HashSchema });

/** What a V10 match-day save's hash covers, and what its checkpoint stores: the progress and the opening's hash. */
export const PersistentWorldStateV10MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION),
  /** The `stateSha256` of the season's opening (world state V10), stored in its own row. */
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
/** The per-day save as a checkpoint stores it (no opening). */
export const PersistentWorldStateV10MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV10MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The per-day save with its opening, as the game holds it and as export V11 carries it. The opening is not in the hash. */
export const PersistentWorldStateV10MatchDaySchema = z.strictObject({ ...PersistentWorldStateV10MatchDayStoredSchema.shape, opening: PersistentWorldStateV10Schema });

/**
 * `LC_TIERED_SEASON_HISTORY_V1`: one finished season's history, moved out of the stored opening: the players who
 * retired after that season (`retiredAfterSeasonNumber`) and the economy ledger entries of that season
 * (`seasonNumber`), in ledger order.
 */
export const TieredSeasonHistorySchema = z.strictObject({
  historyVersion: z.literal(TIERED_SEASON_HISTORY_VERSION),
  seasonId: IDSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  retiredPlayers: z.array(RetiredPlayerRecordV2Schema).max(10000),
  economyLedger: z.array(EconomyTransactionLedgerEntrySchema).max(50000),
});

/** The stored opening's reference to one finished season's history row. */
export const TieredSeasonHistoryIndexEntrySchema = z.strictObject({
  seasonId: IDSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  retiredPlayerCount: CounterSchema.max(10000),
  economyLedgerEntryCount: CounterSchema.max(50000),
  /** SHA-256 of the history row's canonical JSON (also its row hash). */
  historySha256: HashSchema,
});

/**
 * `LC_TIERED_STORED_OPENING_V1`: a V10 opening as stored, once a season. `state` is the opening with its own hashes
 * (state, lifecycle, economy) but without the retired players and without the economy ledger entries of finished
 * seasons; `seasonHistory` names the rows that hold them, one a finished season in order.
 */
export const TieredStoredOpeningSchema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_VERSION),
  state: PersistentWorldStateV10Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV2Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_TIERED_OPENING_CHECKPOINT_V1`: a V10 career's checkpoint at a season opening, naming the stored opening. */
export const TieredOpeningCheckpointSchema = z.strictObject({
  checkpointVersion: z.literal(TIERED_OPENING_CHECKPOINT_VERSION),
  seasonId: IDSchema,
  openingStateSha256: HashSchema,
  revision: CounterSchema,
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V11_WORLD_V10`: export V10's layout and fields for a world state V10 career. */
export const PersistentWorldPortableV11ManifestSchema = PersistentWorldPortableV10ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V11_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V10_VERSION, PERSISTENT_WORLD_STATE_V10_MATCH_DAY_VERSION]),
});

export type PersistentWorldStateV10Core = z.infer<typeof PersistentWorldStateV10CoreSchema>;
export type PersistentWorldStateV10 = z.infer<typeof PersistentWorldStateV10Schema>;
export type PersistentWorldStateV10MatchDayCore = z.infer<typeof PersistentWorldStateV10MatchDayCoreSchema>;
export type PersistentWorldStateV10MatchDayStored = z.infer<typeof PersistentWorldStateV10MatchDayStoredSchema>;
export type PersistentWorldStateV10MatchDay = z.infer<typeof PersistentWorldStateV10MatchDaySchema>;
export type TieredSeasonHistory = z.infer<typeof TieredSeasonHistorySchema>;
export type TieredSeasonHistoryIndexEntry = z.infer<typeof TieredSeasonHistoryIndexEntrySchema>;
export type TieredStoredOpening = z.infer<typeof TieredStoredOpeningSchema>;
export type TieredOpeningCheckpoint = z.infer<typeof TieredOpeningCheckpointSchema>;
export type PersistentWorldPortableV11Manifest = z.infer<typeof PersistentWorldPortableV11ManifestSchema>;
