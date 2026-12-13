import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import {
  ClubCashLedgerEntryCoreSchema, ClubCashLedgerEntrySchema, ClubCashStateSchema, SquadEconomyStateV2CoreSchema,
} from "./tiered-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import {
  PersistentWorldPortableV11ManifestSchema, PersistentWorldStateV10CoreSchema, TieredSeasonHistoryIndexEntrySchema,
} from "./tiered-season-history.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";

/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md; owner items 54 and 58 to 61 of
 * 13 December 2026): scouted estimates for the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - Each club buys a scouting level each pre-season from club cash (item 58). The fee is a cash ledger entry of a new
 *   type, `SCOUTING_FEE`, so the cash ledger entry (`LC_CLUB_CASH_LEDGER_ENTRY_V2`), the cash state
 *   (`LC_CLUB_CASH_STATE_V2`, whose ledger keeps every V1 entry as it was) and the economy (`LC_SQUAD_ECONOMY_STATE_V3`)
 *   take new versions.
 * - The scouting state (`LC_TIERED_SCOUTING_STATE_V1`) holds the scouting rules in force (`LC_TIERED_SCOUTING_CONFIG_V1`,
 *   whose numbers the owner approved under item 63 of 13 December 2026), the user's standing level for the next
 *   pre-season, and for each club its level this season and, for every player in the game (at a club or a free agent),
 *   the matches it has seen of them (item 60) and its current range for each of the four ratings. Ranges are stored,
 *   not derived (item 64): each narrower range is drawn, seeded, inside the one before, so a club's earlier ranges add
 *   nothing to its current one.
 * - World state V11 (`LC_PERSISTENT_WORLD_STATE_V11_SCOUTING`) is world state V10 with the economy V3 and the scouting
 *   state. It plays as V10 does and is stored as V10 is (an opening row a season, history rows, a match day by its
 *   progress), with its own match-day version, stored opening version and export V12.
 */
export const TIERED_SCOUTING_CONFIG_VERSION = "LC_TIERED_SCOUTING_CONFIG_V1" as const;
export const TIERED_SCOUTING_STATE_VERSION = "LC_TIERED_SCOUTING_STATE_V1" as const;
export const CLUB_CASH_LEDGER_ENTRY_V2_VERSION = "LC_CLUB_CASH_LEDGER_ENTRY_V2" as const;
export const CLUB_CASH_STATE_V2_VERSION = "LC_CLUB_CASH_STATE_V2" as const;
export const SQUAD_ECONOMY_STATE_V3_VERSION = "LC_SQUAD_ECONOMY_STATE_V3" as const;
export const PERSISTENT_WORLD_STATE_V11_VERSION = "LC_PERSISTENT_WORLD_STATE_V11_SCOUTING" as const;
export const PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V11_SCOUTING_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V2_VERSION = "LC_TIERED_STORED_OPENING_V2" as const;
export const PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V12_WORLD_V11" as const;
/** The most players a club's knowledge lists (every active player and free agent fits well within it). */
export const MAX_SCOUTING_KNOWLEDGE_ENTRIES = 2000;

/** The scouting levels, cheapest first. */
export const ScoutingLevelSchema = z.enum(["BASIC", "GOOD", "ELITE"]);

/** One level's fee a season (whole thousands of club cash) and its range width before and after matches seen. */
export const ScoutingLevelRuleSchema = z.strictObject({
  level: ScoutingLevelSchema,
  feeK: CounterSchema.max(20000),
  /** The width of a range (high minus low, rating points) for a player the club has never seen. */
  baseWidth: z.number().int().min(1).max(60),
  /** The narrowest a range gets at this level, however many matches the club has seen. */
  floorWidth: z.number().int().min(1).max(60),
});

/** `LC_TIERED_SCOUTING_CONFIG_V1`: the scouting rules a career is played under. */
export const TieredScoutingConfigSchema = z.strictObject({
  configVersion: z.literal(TIERED_SCOUTING_CONFIG_VERSION),
  levels: z.tuple([ScoutingLevelRuleSchema, ScoutingLevelRuleSchema, ScoutingLevelRuleSchema]),
  /** Each match seen narrows a range by this many tenths of a rating point, rounded down. */
  narrowTenthsPerMatchSeen: z.number().int().min(0).max(100),
  /** Matches seen of one player beyond this count no further. */
  matchesSeenCap: z.number().int().min(1).max(200),
  /** A computer-run club buys the dearest level whose fee is at most this share of its cash at the pre-season. */
  computerFeeShareOfCashPercent: z.number().int().min(0).max(100),
});

/** How a club's level for the season was set. */
export const ScoutingLevelBasisSchema = z.enum(["CAREER_START", "MIGRATION", "USER_SETTING", "COMPUTER_POLICY"]);

const RatingPointSchema = z.number().int().min(0).max(100);

/**
 * What a club knows of one player: [player id, matches seen, then the low and high of its range for batting, bowling,
 * fielding and keeping]. Each range contains the player's true rating; the low is at most the high.
 */
export const ScoutingKnowledgeEntrySchema = z.tuple([
  IDSchema, CounterSchema.max(200),
  RatingPointSchema, RatingPointSchema, RatingPointSchema, RatingPointSchema, RatingPointSchema, RatingPointSchema, RatingPointSchema, RatingPointSchema,
]);

/** A club's scouting this season: its level, the fee paid for it and what it knows of every player in the game. */
export const ClubScoutingSchema = z.strictObject({
  teamId: IDSchema,
  level: ScoutingLevelSchema,
  feeK: CounterSchema.max(20000),
  basis: ScoutingLevelBasisSchema,
  /** One entry for each player at a club (its own included) or a free agent, by player id. */
  known: z.array(ScoutingKnowledgeEntrySchema).max(MAX_SCOUTING_KNOWLEDGE_ENTRIES),
});

export const TieredScoutingStateV1CoreSchema = z.strictObject({
  scoutingVersion: z.literal(TIERED_SCOUTING_STATE_VERSION),
  config: TieredScoutingConfigSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  /** The user's standing order: the level the managed club buys at each pre-season, or the dearest it can afford below it. */
  userLevelSetting: ScoutingLevelSchema,
  clubs: z.array(ClubScoutingSchema).length(TIERED_WORLD_TEAM_COUNT),
});
/** `LC_TIERED_SCOUTING_STATE_V1`: the 24 clubs' scouting, hash-sealed. */
export const TieredScoutingStateV1Schema = z.strictObject({ ...TieredScoutingStateV1CoreSchema.shape, scoutingSha256: HashSchema });

/** The cash ledger's transaction types with the scouting fee (stage 7A). */
export const ClubCashTransactionTypeV2Schema = z.enum(["TITLE_BONUS", "ASSISTING_FEE", "WAGE_BUDGET_TOP_UP", "WAGES_OWED_CHARGE", "SCOUTING_FEE"]);
export const ClubCashLedgerEntryV2CoreSchema = ClubCashLedgerEntryCoreSchema.extend({
  ledgerEntryVersion: z.literal(CLUB_CASH_LEDGER_ENTRY_V2_VERSION),
  type: ClubCashTransactionTypeV2Schema,
});
/** `LC_CLUB_CASH_LEDGER_ENTRY_V2`: entry V1's fields, with the scouting fee among the types. */
export const ClubCashLedgerEntryV2Schema = z.strictObject({ ...ClubCashLedgerEntryV2CoreSchema.shape, entrySha256: HashSchema });
/** `LC_CLUB_CASH_STATE_V2`: cash state V1 whose ledger keeps its V1 entries and adds V2 entries after them. */
export const ClubCashStateV2Schema = ClubCashStateSchema.extend({
  cashStateVersion: z.literal(CLUB_CASH_STATE_V2_VERSION),
  ledger: z.array(z.union([ClubCashLedgerEntrySchema, ClubCashLedgerEntryV2Schema])).max(50000),
});
export const SquadEconomyStateV3CoreSchema = SquadEconomyStateV2CoreSchema.extend({
  economyVersion: z.literal(SQUAD_ECONOMY_STATE_V3_VERSION),
  cash: ClubCashStateV2Schema,
});
/** `LC_SQUAD_ECONOMY_STATE_V3`: economy V2 with cash state V2. */
export const SquadEconomyStateV3Schema = z.strictObject({ ...SquadEconomyStateV3CoreSchema.shape, economySha256: HashSchema });

/** `LC_PERSISTENT_WORLD_STATE_V11_SCOUTING` at a season opening: world state V10's fields, the economy V3 and the scouting state. */
export const PersistentWorldStateV11CoreSchema = PersistentWorldStateV10CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V11_VERSION),
  economy: SquadEconomyStateV3Schema,
  scouting: TieredScoutingStateV1Schema,
});
export const PersistentWorldStateV11Schema = z.strictObject({ ...PersistentWorldStateV11CoreSchema.shape, stateSha256: HashSchema });

/** What a V11 match-day save's hash covers and its checkpoint stores, as for V10: the progress and the opening's hash. */
export const PersistentWorldStateV11MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV11MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV11MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V11 match-day save with its opening, as the game holds it and export V12 carries it. */
export const PersistentWorldStateV11MatchDaySchema = z.strictObject({ ...PersistentWorldStateV11MatchDayStoredSchema.shape, opening: PersistentWorldStateV11Schema });

/** `LC_TIERED_STORED_OPENING_V2`: a V11 opening as stored, as stored opening V1 holds a V10 opening. */
export const TieredStoredOpeningV2Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V2_VERSION),
  state: PersistentWorldStateV11Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV3Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V12_WORLD_V11`: export V11's layout and fields for a world state V11 career. */
export const PersistentWorldPortableV12ManifestSchema = PersistentWorldPortableV11ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V11_VERSION, PERSISTENT_WORLD_STATE_V11_MATCH_DAY_VERSION]),
});

export type ScoutingLevel = z.infer<typeof ScoutingLevelSchema>;
export type ScoutingLevelRule = z.infer<typeof ScoutingLevelRuleSchema>;
export type TieredScoutingConfig = z.infer<typeof TieredScoutingConfigSchema>;
export type ScoutingLevelBasis = z.infer<typeof ScoutingLevelBasisSchema>;
export type ScoutingKnowledgeEntry = z.infer<typeof ScoutingKnowledgeEntrySchema>;
export type ClubScouting = z.infer<typeof ClubScoutingSchema>;
export type TieredScoutingStateV1Core = z.infer<typeof TieredScoutingStateV1CoreSchema>;
export type TieredScoutingStateV1 = z.infer<typeof TieredScoutingStateV1Schema>;
export type ClubCashTransactionTypeV2 = z.infer<typeof ClubCashTransactionTypeV2Schema>;
export type ClubCashLedgerEntryV2Core = z.infer<typeof ClubCashLedgerEntryV2CoreSchema>;
export type ClubCashLedgerEntryV2 = z.infer<typeof ClubCashLedgerEntryV2Schema>;
export type ClubCashStateV2 = z.infer<typeof ClubCashStateV2Schema>;
export type SquadEconomyStateV3Core = z.infer<typeof SquadEconomyStateV3CoreSchema>;
export type SquadEconomyStateV3 = z.infer<typeof SquadEconomyStateV3Schema>;
export type PersistentWorldStateV11Core = z.infer<typeof PersistentWorldStateV11CoreSchema>;
export type PersistentWorldStateV11 = z.infer<typeof PersistentWorldStateV11Schema>;
export type PersistentWorldStateV11MatchDayCore = z.infer<typeof PersistentWorldStateV11MatchDayCoreSchema>;
export type PersistentWorldStateV11MatchDayStored = z.infer<typeof PersistentWorldStateV11MatchDayStoredSchema>;
export type PersistentWorldStateV11MatchDay = z.infer<typeof PersistentWorldStateV11MatchDaySchema>;
export type TieredStoredOpeningV2 = z.infer<typeof TieredStoredOpeningV2Schema>;
export type PersistentWorldPortableV12Manifest = z.infer<typeof PersistentWorldPortableV12ManifestSchema>;
