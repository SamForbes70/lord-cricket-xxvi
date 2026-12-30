import { z } from "zod";
import type { CompletedTieredSeasonRecordV4 } from "./tiered-reviews.js";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import {
  MAX_PERSISTENT_SEASONS,
  PersistentCareerPlayerStatsSchema,
  PersistentCareerTeamHistoryRowSchema,
  PersistentWorldSaveSummarySchema,
} from "./persistent-world.js";
import { PlayerLifecycleStateV2Schema } from "./player-lifecycle.js";
import { PersistentWorldPortableV4ManifestSchema } from "./portable-v4.js";
import { SeasonLeaderboardEntrySchema, SeasonLeaderboardsSchema, SeasonPlayerStatsSchema, SeasonTeamTableRowSchema } from "./season-projections.js";
import { CompletedSeasonReferenceSchema } from "./squad-economy.js";
import { ClubBudgetBasisSchema, SquadEconomyStateV2Schema } from "./tiered-economy.js";
import {
  FIXTURES_PER_TIER,
  INTERNATIONAL_MATCHES_PER_SEASON,
  NATION_COUNT,
  NATION_PACK_ID,
  NationIdSchema,
  T20InternationalMatchCompletionSchema,
  T20TierMatchCompletionV2Schema,
  T20TierMatchCompletionSchema,
  TEAMS_PER_TIER,
  TIERED_LEAGUE_COMPETITION_ID,
  TIERED_LEAGUE_FIXTURES_PER_SEASON,
  TIERED_WORLD_PACK_ID,
  TIERED_WORLD_TEAM_COUNT,
  TieredSeasonStateSchema,
  TierIdSchema,
} from "./tiered-world.js";
import type { CompletedTieredSeasonRecordV3 } from "./tiered-washouts.js";

/**
 * Plan step 5, stage 2: world state V8 and export V9 for the three-tier world (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md,
 * sections 7.1 to 7.4). World state V8 is a sibling of V7, not its successor: it holds only `fictional-tiers-24-01`, V7
 * holds only `fictional-eight-01`, and no career moves between them. Nothing writes or reads these yet; stage 3 builds
 * the seal, commit, load, recovery, export and import, and world state V8 is not released before stage 5.
 */
export const COMPLETED_TIERED_SEASON_RECORD_VERSION = "LC_COMPLETED_TIERED_SEASON_RECORD_V1" as const;
/** The row scope a finished tiered season is stored in, beside COMPLETED_SEASON_RECORD_V1 (design, section 7.3). */
export const COMPLETED_TIERED_SEASON_RECORD_ROW_SCOPE = "COMPLETED_TIERED_SEASON_RECORD_V1" as const;
/** Stage 4C: a finished season whose tiers may hold user-played completions, in its own row scope. */
export const COMPLETED_TIERED_SEASON_RECORD_V2_VERSION = "LC_COMPLETED_TIERED_SEASON_RECORD_V2" as const;
export const COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE = "COMPLETED_TIERED_SEASON_RECORD_V2" as const;
/** Stage 2 deviation: the world identity binds the nation pack too (design, section 7.3). */
export const PERSISTENT_WORLD_IDENTITY_V2_VERSION = "LC_PERSISTENT_WORLD_IDENTITY_V2" as const;
/** Stage 2 deviation: the career projection of 24 clubs; V1 fixes eight team rows and 56 matches a season. */
export const PERSISTENT_CAREER_PROJECTION_TIERED_VERSION = "LC_PERSISTENT_CAREER_PROJECTION_TIERED_V1" as const;
/** Stage 2 deviation: the rollover receipt names three tier schedules, the calendar and the tier moves. */
export const PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_VERSION = "LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_V1" as const;
export const NATIONALITY_LEDGER_ENTRY_VERSION = "LC_NATIONALITY_LEDGER_ENTRY_V1" as const;
export const PERSISTENT_WORLD_STATE_V8_VERSION = "LC_PERSISTENT_WORLD_STATE_V8" as const;
export const PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION = "LC_PERSISTENT_WORLD_SAVE_V8" as const;
export const PERSISTENT_WORLD_PRESENTATION_SAVE_V8_SCHEMA_VERSION = "LC_PERSISTENT_WORLD_SAVE_V8_PRESENTATION" as const;
/** Export V9 holds world state V8 (export N holds world state N minus 1, from V5 onwards). */
export const PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8" as const;
/** At most the user's tier (56) and all 24 internationals keep full archives in a season (design, section 8.2, option B). */
export const MAX_TIERED_KEPT_ARCHIVES_PER_SEASON = FIXTURES_PER_TIER + INTERNATIONAL_MATCHES_PER_SEASON;

// ----- Finished season ---------------------------------------------------------------------------------------------

export const CompletedTierRecordSchema = z.strictObject({
  tierId: TierIdSchema,
  scheduleSha256: HashSchema,
  championTeamId: IDSchema,
  runnerUpTeamId: IDSchema,
  table: z.array(SeasonTeamTableRowSchema).length(TEAMS_PER_TIER),
  leaders: SeasonLeaderboardsSchema,
  promotedTeamIds: z.array(IDSchema).max(2),
  relegatedTeamIds: z.array(IDSchema).max(2),
  completedMatches: z.array(T20TierMatchCompletionSchema).length(FIXTURES_PER_TIER),
});

/** A nations table row, for display only (design, section 6.5). */
export const NationsTableRowSchema = z.strictObject({
  rank: PositiveCounterSchema.max(NATION_COUNT),
  nationId: NationIdSchema,
  played: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  won: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  lost: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  tied: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  noResults: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  runsFor: CounterSchema,
  ballsFor: CounterSchema,
  runsAgainst: CounterSchema,
  ballsAgainst: CounterSchema,
  nrrX1000: z.number().int().min(Number.MIN_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).nullable(),
});

export const InternationalPlayerSeasonStatsSchema = z.strictObject({
  playerId: IDSchema,
  nationId: NationIdSchema,
  matches: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  runs: CounterSchema,
  wickets: CounterSchema,
});

/** Each club's money at the end of the season (design, sections 13.5 and 13.9.5). */
export const ClubSeasonFinanceSchema = z.strictObject({
  teamId: IDSchema,
  tierId: TierIdSchema,
  annualWageBudgetK: z.number().int().min(500).max(20000),
  basis: ClubBudgetBasisSchema,
  committedWagesK: CounterSchema.max(20000),
  titleBonusK: CounterSchema,
  assistingFeeK: CounterSchema,
  cashBalanceK: CounterSchema,
});

export const CompletedTieredSeasonRecordCoreSchema = z.strictObject({
  completedSeasonVersion: z.literal(COMPLETED_TIERED_SEASON_RECORD_VERSION),
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  calendarYear: z.number().int().min(1900).max(9999),
  seasonId: IDSchema,
  gameId: IDSchema,
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  finalSeasonStateSha256: HashSchema,
  championTeamId: IDSchema,
  tiers: z.tuple([CompletedTierRecordSchema, CompletedTierRecordSchema, CompletedTierRecordSchema]),
  players: z.array(SeasonPlayerStatsSchema).max(10000),
  calendarSha256: HashSchema,
  internationalCompletions: z.array(T20InternationalMatchCompletionSchema).length(INTERNATIONAL_MATCHES_PER_SEASON),
  nationsTable: z.array(NationsTableRowSchema).length(NATION_COUNT),
  internationalPlayers: z.array(InternationalPlayerSeasonStatsSchema).max(10000),
  clubFinances: z.array(ClubSeasonFinanceSchema).length(TIERED_WORLD_TEAM_COUNT),
});

/**
 * `LC_COMPLETED_TIERED_SEASON_RECORD_V1`: three tier tables, champions, promoted and relegated clubs, every completion, the
 * nations table and each club's money. Stored once in its own row and referenced by `recordSha256` (V5 pattern).
 */
export const CompletedTieredSeasonRecordSchema = z.strictObject({ ...CompletedTieredSeasonRecordCoreSchema.shape, recordSha256: HashSchema });

/** Stage 4C: a tier's record whose completions may be user-played (V2). */
export const CompletedTierRecordV2Schema = CompletedTierRecordSchema.extend({
  completedMatches: z.array(z.discriminatedUnion("completionVersion", [T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema])).length(FIXTURES_PER_TIER),
});

export const CompletedTieredSeasonRecordV2CoreSchema = CompletedTieredSeasonRecordCoreSchema.extend({
  completedSeasonVersion: z.literal(COMPLETED_TIERED_SEASON_RECORD_V2_VERSION),
  tiers: z.tuple([CompletedTierRecordV2Schema, CompletedTierRecordV2Schema, CompletedTierRecordV2Schema]),
});

/**
 * `LC_COMPLETED_TIERED_SEASON_RECORD_V2` (stage 4C): V1's fields with tier records that may hold user-played completions
 * (`LC_T20_TIER_MATCH_COMPLETION_V2`). Written for every season a world state V9 finishes, in the row scope
 * `COMPLETED_TIERED_SEASON_RECORD_V2`; V1 rows are never rewritten.
 */
export const CompletedTieredSeasonRecordV2Schema = z.strictObject({ ...CompletedTieredSeasonRecordV2CoreSchema.shape, recordSha256: HashSchema });

// ----- World identity, career projection, rollover receipt, nationality ledger --------------------------------------

/** The world identity of a three-tier career: the V1 fields for a new career, plus the competition and nation pack by hash. */
export const PersistentWorldIdentityV2Schema = z.strictObject({
  worldIdentityVersion: z.literal(PERSISTENT_WORLD_IDENTITY_V2_VERSION),
  worldId: IDSchema,
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  nationPackId: z.literal(NATION_PACK_ID),
  nationPackCanonicalSha256: HashSchema,
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  baseSeed: z.string().min(1).max(256),
  originKind: z.literal("NEW_PERSISTENT_CAREER"),
});

export const TieredRollOfHonourEntrySchema = z.strictObject({
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  calendarYear: z.number().int().min(1900).max(9999),
  seasonId: IDSchema,
  championTeamId: IDSchema,
  runnerUpTeamId: IDSchema,
  tierChampionTeamIds: z.tuple([IDSchema, IDSchema, IDSchema]),
  promotedTeamIds: z.array(IDSchema).max(4),
  relegatedTeamIds: z.array(IDSchema).max(4),
  leadingRunScorer: SeasonLeaderboardEntrySchema.nullable(),
  leadingWicketTaker: SeasonLeaderboardEntrySchema.nullable(),
  finalSeasonStateSha256: HashSchema,
});

/** A club's career history: the V1 row (where `titles` counts tier 1 titles) plus titles and seasons in each tier. */
export const TieredTeamHistoryRowSchema = PersistentCareerTeamHistoryRowSchema.extend({
  tierTitles: z.tuple([CounterSchema.max(MAX_PERSISTENT_SEASONS), CounterSchema.max(MAX_PERSISTENT_SEASONS), CounterSchema.max(MAX_PERSISTENT_SEASONS)]),
  seasonsInTier: z.tuple([CounterSchema.max(MAX_PERSISTENT_SEASONS), CounterSchema.max(MAX_PERSISTENT_SEASONS), CounterSchema.max(MAX_PERSISTENT_SEASONS)]),
  promotions: CounterSchema.max(MAX_PERSISTENT_SEASONS),
  relegations: CounterSchema.max(MAX_PERSISTENT_SEASONS),
});

export const TieredCareerProjectionCoreSchema = z.strictObject({
  careerProjectionVersion: z.literal(PERSISTENT_CAREER_PROJECTION_TIERED_VERSION),
  worldId: IDSchema,
  completedSeasonCount: CounterSchema.max(MAX_PERSISTENT_SEASONS),
  activeSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  activeSeasonMatchesApplied: CounterSchema.max(TIERED_LEAGUE_FIXTURES_PER_SEASON),
  activeSeasonInternationalsApplied: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  totalMatchesApplied: CounterSchema,
  totalInternationalsApplied: CounterSchema,
  rollOfHonour: z.array(TieredRollOfHonourEntrySchema).max(MAX_PERSISTENT_SEASONS),
  teamHistory: z.array(TieredTeamHistoryRowSchema).length(TIERED_WORLD_TEAM_COUNT),
  players: z.array(PersistentCareerPlayerStatsSchema).max(10000),
  leaders: SeasonLeaderboardsSchema,
});

export const TieredCareerProjectionSchema = z.strictObject({ ...TieredCareerProjectionCoreSchema.shape, projectionSha256: HashSchema });

export const TieredRolloverReceiptSchema = z.strictObject({
  receiptVersion: z.literal(PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_VERSION),
  fromSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS - 1),
  toSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  closedSeasonId: IDSchema,
  closedSeasonStateSha256: HashSchema,
  closedSeasonRecordSha256: HashSchema,
  nextSeasonId: IDSchema,
  nextStartDate: z.iso.date(),
  nextTierScheduleSha256s: z.tuple([HashSchema, HashSchema, HashSchema]),
  nextCalendarSha256: HashSchema,
  promotedTeamIds: z.array(IDSchema).length(4),
  relegatedTeamIds: z.array(IDSchema).length(4),
});

/** A nationality given to a player created during a career (design, section 4.2). Append-only; never changes. */
export const NationalityLedgerEntrySchema = z.strictObject({
  ledgerEntryVersion: z.literal(NATIONALITY_LEDGER_ENTRY_VERSION),
  sequence: PositiveCounterSchema,
  playerId: IDSchema,
  nationId: NationIdSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  reason: z.enum(["YOUTH_PROSPECT", "GENERATED_FREE_AGENT"]),
  sourceTeamId: IDSchema.nullable(),
});

// ----- World state V8 ----------------------------------------------------------------------------------------------

export const PersistentWorldStateV8CoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V8_VERSION),
  worldIdentity: PersistentWorldIdentityV2Schema,
  careerId: IDSchema,
  controlledTeamId: IDSchema.nullable(),
  currentSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  currentCalendarYear: z.number().int().min(1900).max(9999),
  currentSeason: TieredSeasonStateSchema,
  completedSeasons: z.array(CompletedTieredSeasonRecordSchema).max(MAX_PERSISTENT_SEASONS - 1),
  careerProjection: TieredCareerProjectionSchema,
  lifecycle: PlayerLifecycleStateV2Schema,
  economy: SquadEconomyStateV2Schema,
  nationalityLedger: z.array(NationalityLedgerEntrySchema).max(20000),
  lastRolloverReceipt: TieredRolloverReceiptSchema.nullable(),
  revision: CounterSchema,
});

/**
 * `LC_PERSISTENT_WORLD_STATE_V8`. In memory finished seasons are held in full; `stateSha256` covers them by their
 * `recordSha256` only, in order, exactly as world states V5 to V7 do.
 */
export const PersistentWorldStateV8Schema = z.strictObject({ ...PersistentWorldStateV8CoreSchema.shape, stateSha256: HashSchema });

/** A world state V8 checkpoint payload: finished seasons as references to their COMPLETED_TIERED_SEASON_RECORD_V1 rows. */
export const PersistentWorldStateV8StoredSchema = z.strictObject({
  ...PersistentWorldStateV8Schema.shape,
  completedSeasons: z.array(CompletedSeasonReferenceSchema).max(MAX_PERSISTENT_SEASONS - 1),
});

// ----- Export V9 ---------------------------------------------------------------------------------------------------

/** The save summary of a world state V8 save: the V1 summary's fields with 168 league fixtures and the internationals. */
export const TieredWorldSaveSummarySchema = PersistentWorldSaveSummarySchema.extend({
  completedFixtures: CounterSchema.max(TIERED_LEAGUE_FIXTURES_PER_SEASON),
  completedInternationals: CounterSchema.max(INTERNATIONAL_MATCHES_PER_SEASON),
  controlledTeamTierId: TierIdSchema.nullable(),
});

/**
 * `LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`: export V8's layout (gzip entries, `game.json` with the full state,
 * `match-events.ndjson` with only the kept archives) for a world state V8 save. The V9 reader accepts only world state V8.
 */
export const PersistentWorldPortableV9ManifestSchema = PersistentWorldPortableV4ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V9_ARCHIVE_VERSION),
  saveSchema: z.enum([PERSISTENT_WORLD_SAVE_V8_SCHEMA_VERSION, PERSISTENT_WORLD_PRESENTATION_SAVE_V8_SCHEMA_VERSION]),
  summary: TieredWorldSaveSummarySchema,
  nationPackCanonicalSha256: HashSchema,
  matchEventArchiveCount: CounterSchema.max(MAX_PERSISTENT_SEASONS * MAX_TIERED_KEPT_ARCHIVES_PER_SEASON),
});

export type CompletedTierRecord = z.infer<typeof CompletedTierRecordSchema>;
export type NationsTableRow = z.infer<typeof NationsTableRowSchema>;
export type InternationalPlayerSeasonStats = z.infer<typeof InternationalPlayerSeasonStatsSchema>;
export type ClubSeasonFinance = z.infer<typeof ClubSeasonFinanceSchema>;
export type CompletedTieredSeasonRecordCore = z.infer<typeof CompletedTieredSeasonRecordCoreSchema>;
export type CompletedTieredSeasonRecordV1 = z.infer<typeof CompletedTieredSeasonRecordSchema>;
export type CompletedTieredSeasonRecordV2Core = z.infer<typeof CompletedTieredSeasonRecordV2CoreSchema>;
export type CompletedTieredSeasonRecordV2 = z.infer<typeof CompletedTieredSeasonRecordV2Schema>;
/** A finished season's record: V1 (world state V8), V2 (world state V9, stage 4C), V3 (world state V20, stage 9B) or V4 (world state V27). */
export type CompletedTieredSeasonRecord = CompletedTieredSeasonRecordV1 | CompletedTieredSeasonRecordV2 | CompletedTieredSeasonRecordV3 | CompletedTieredSeasonRecordV4;
export type PersistentWorldIdentityV2 = z.infer<typeof PersistentWorldIdentityV2Schema>;
export type TieredRollOfHonourEntry = z.infer<typeof TieredRollOfHonourEntrySchema>;
export type TieredTeamHistoryRow = z.infer<typeof TieredTeamHistoryRowSchema>;
export type TieredCareerProjectionCore = z.infer<typeof TieredCareerProjectionCoreSchema>;
export type TieredCareerProjection = z.infer<typeof TieredCareerProjectionSchema>;
export type TieredRolloverReceipt = z.infer<typeof TieredRolloverReceiptSchema>;
export type NationalityLedgerEntry = z.infer<typeof NationalityLedgerEntrySchema>;
export type PersistentWorldStateV8Core = z.infer<typeof PersistentWorldStateV8CoreSchema>;
export type PersistentWorldStateV8 = z.infer<typeof PersistentWorldStateV8Schema>;
export type PersistentWorldStateV8Stored = z.infer<typeof PersistentWorldStateV8StoredSchema>;
export type TieredWorldSaveSummary = z.infer<typeof TieredWorldSaveSummarySchema>;
export type PersistentWorldPortableV9Manifest = z.infer<typeof PersistentWorldPortableV9ManifestSchema>;
