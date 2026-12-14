import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";
import { ClubScoutingSchema, ScoutingLevelSchema, TieredScoutingConfigSchema } from "./tiered-scouting.js";
import { PersistentWorldPortableV13ManifestSchema, PersistentWorldStateV12CoreSchema, SquadEconomyStateV4Schema } from "./tiered-auction.js";

/**
 * Plan step 7, stage 7D (docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md; owner items 93 to 96 of 14 December 2026):
 * targeted scouting in the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - The rules take a new scouting config version (`LC_TIERED_SCOUTING_CONFIG_V2`, as the owner's record asks): config
 *   V1's fields and numbers unchanged (item 63), with the target slots and the target floor of each level, the fee of a
 *   target and how far a target narrows for each round of the season it is assigned.
 * - The scouting state V2 (`LC_TIERED_SCOUTING_STATE_V2`) is state V1 on config V2 with each club's targets this season:
 *   the player and the rounds of the season it is assigned for (item 94). Targets end at the rollover, where they are
 *   applied (item 96).
 * - A target's fee is a `SCOUTING_FEE` cash ledger entry, the type every scouting fee already has (items 58 and 93), so
 *   the cash ledger, cash state and economy keep their versions (entry V3, cash state V3, economy V4). The scouting state
 *   says which part of a club's scouting fees is its level and which its targets; the checks hold the two together.
 * - World state V13 (`LC_PERSISTENT_WORLD_STATE_V13_TARGETED_SCOUTING`) is world state V12 with the scouting state V2. It
 *   plays and is stored as V12 is, with its own match-day version, stored opening version (V4) and export V14.
 */
export const TIERED_SCOUTING_CONFIG_V2_VERSION = "LC_TIERED_SCOUTING_CONFIG_V2" as const;
export const TIERED_SCOUTING_STATE_V2_VERSION = "LC_TIERED_SCOUTING_STATE_V2" as const;
export const PERSISTENT_WORLD_STATE_V13_VERSION = "LC_PERSISTENT_WORLD_STATE_V13_TARGETED_SCOUTING" as const;
export const PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V13_TARGETED_SCOUTING_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V4_VERSION = "LC_TIERED_STORED_OPENING_V4" as const;
export const PERSISTENT_WORLD_PORTABLE_V14_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V14_WORLD_V13" as const;
/** The most targets any level allows a club in a season. */
export const MAX_SCOUTING_TARGETS = 8;

/** One level's targets (item 93): how many players a club at the level may target, and how narrow a target gets (item 94). */
export const ScoutingTargetRuleSchema = z.strictObject({
  level: ScoutingLevelSchema,
  slots: CounterSchema.max(MAX_SCOUTING_TARGETS),
  /** The narrowest width (high minus low) targeting takes a range to at this level. */
  floorWidth: z.number().int().min(1).max(60),
});

/** `LC_TIERED_SCOUTING_CONFIG_V2`: config V1's rules and numbers, with targeted scouting (items 93 and 94). */
export const TieredScoutingConfigV2Schema = TieredScoutingConfigSchema.extend({
  configVersion: z.literal(TIERED_SCOUTING_CONFIG_V2_VERSION),
  /** A target's fee for the season, from club cash (whole thousands). */
  targetFeeK: CounterSchema.max(20000),
  /** A target narrows by this many rating points for each round of the season it is assigned. */
  targetNarrowPointsPerRound: z.number().int().min(0).max(20),
  targets: z.tuple([ScoutingTargetRuleSchema, ScoutingTargetRuleSchema, ScoutingTargetRuleSchema]),
});

/** One target: [player id, the rounds of the season the target is assigned for]. */
export const ScoutingTargetSchema = z.tuple([IDSchema, PositiveCounterSchema.max(100)]);

/** A club's scouting this season (state V1's fields) with its targets, in the order they were bought. */
export const ClubScoutingV2Schema = ClubScoutingSchema.extend({
  targets: z.array(ScoutingTargetSchema).max(MAX_SCOUTING_TARGETS),
});

export const TieredScoutingStateV2CoreSchema = z.strictObject({
  scoutingVersion: z.literal(TIERED_SCOUTING_STATE_V2_VERSION),
  config: TieredScoutingConfigV2Schema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  userLevelSetting: ScoutingLevelSchema,
  clubs: z.array(ClubScoutingV2Schema).length(TIERED_WORLD_TEAM_COUNT),
});
/** `LC_TIERED_SCOUTING_STATE_V2`: the 24 clubs' scouting and targets, hash-sealed. */
export const TieredScoutingStateV2Schema = z.strictObject({ ...TieredScoutingStateV2CoreSchema.shape, scoutingSha256: HashSchema });

/** `LC_PERSISTENT_WORLD_STATE_V13_TARGETED_SCOUTING` at a season opening: world state V12's fields with the scouting state V2. */
export const PersistentWorldStateV13CoreSchema = PersistentWorldStateV12CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V13_VERSION),
  scouting: TieredScoutingStateV2Schema,
});
export const PersistentWorldStateV13Schema = z.strictObject({ ...PersistentWorldStateV13CoreSchema.shape, stateSha256: HashSchema });

/** What a V13 match-day save's hash covers and its checkpoint stores, as for V12: the progress and the opening's hash. */
export const PersistentWorldStateV13MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV13MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV13MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V13 match-day save with its opening, as the game holds it and export V14 carries it. */
export const PersistentWorldStateV13MatchDaySchema = z.strictObject({ ...PersistentWorldStateV13MatchDayStoredSchema.shape, opening: PersistentWorldStateV13Schema });

/** `LC_TIERED_STORED_OPENING_V4`: a V13 opening as stored, as stored opening V3 holds a V12 opening. */
export const TieredStoredOpeningV4Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V4_VERSION),
  state: PersistentWorldStateV13Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V14_WORLD_V13`: export V13's layout and fields for a world state V13 career. */
export const PersistentWorldPortableV14ManifestSchema = PersistentWorldPortableV13ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V14_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V13_VERSION, PERSISTENT_WORLD_STATE_V13_MATCH_DAY_VERSION]),
});

export type ScoutingTargetRule = z.infer<typeof ScoutingTargetRuleSchema>;
export type TieredScoutingConfigV2 = z.infer<typeof TieredScoutingConfigV2Schema>;
export type ScoutingTarget = z.infer<typeof ScoutingTargetSchema>;
export type ClubScoutingV2 = z.infer<typeof ClubScoutingV2Schema>;
export type TieredScoutingStateV2Core = z.infer<typeof TieredScoutingStateV2CoreSchema>;
export type TieredScoutingStateV2 = z.infer<typeof TieredScoutingStateV2Schema>;
export type PersistentWorldStateV13Core = z.infer<typeof PersistentWorldStateV13CoreSchema>;
export type PersistentWorldStateV13 = z.infer<typeof PersistentWorldStateV13Schema>;
export type PersistentWorldStateV13MatchDayCore = z.infer<typeof PersistentWorldStateV13MatchDayCoreSchema>;
export type PersistentWorldStateV13MatchDayStored = z.infer<typeof PersistentWorldStateV13MatchDayStoredSchema>;
export type PersistentWorldStateV13MatchDay = z.infer<typeof PersistentWorldStateV13MatchDaySchema>;
export type TieredStoredOpeningV4 = z.infer<typeof TieredStoredOpeningV4Schema>;
export type PersistentWorldPortableV14Manifest = z.infer<typeof PersistentWorldPortableV14ManifestSchema>;
