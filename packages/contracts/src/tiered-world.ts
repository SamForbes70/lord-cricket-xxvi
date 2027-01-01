import { z } from "zod";
import type { T20TierMatchCompletionV4 } from "./tiered-reviews.js";
import { AppliedMatchConditionSchema, ManualUnavailabilitySchema } from "./career.js";
import { SeasonFixtureSchema, SeasonRoundSchema } from "./competition.js";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { CALIBRATED_T20_03_MODEL_ID } from "./probability.js";
import { RosterCareerDayStateSchema, RosterMatchPreparationSchema, RosterSeasonProjectionSchema } from "./roster-import.js";
import { T20SeasonMatchCompletionSchema } from "./season-projections.js";
import { T20EventChainManifestSchema, T20MatchEventSchema, T20ScorecardSchema } from "./t20-match.js";
import { T20TeamSelectionSchema } from "./world.js";

/**
 * Plan step 5, stage 2: the three-tier world's contracts (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, section
 * 7.2; ADR 050). Every record here is new; none widens an eight-team schema. No game path reads or writes any of them
 * yet: stage 3 builds the scheduler, simulation and world state V8 on them.
 */
export const TIERED_WORLD_PACK_ID = "fictional-tiers-24-01" as const;
export const TIERED_WORLD_GENERATOR_VERSION = "LC_FICTIONAL_WORLD_GENERATOR_V2" as const;
export const NATION_PACK_ID = "fictional-nations-08-01" as const;
export const NATION_PACK_VERSION = "LC_NATION_PACK_V1" as const;
export const TIERED_LEAGUE_COMPETITION_VERSION = "LC_T20_TIERED_LEAGUE_COMPETITION_V1" as const;
export const TIERED_LEAGUE_COMPETITION_ID = "LC_T20_TIERED_LEAGUE_01" as const;
export const TIER_SEASON_SCHEDULE_VERSION = "LC_T20_TIER_SEASON_SCHEDULE_V1" as const;
export const INTERNATIONAL_T20_CALENDAR_VERSION = "LC_INTERNATIONAL_T20_CALENDAR_V1" as const;
export const INTERNATIONAL_CALL_UPS_VERSION = "LC_INTERNATIONAL_CALL_UPS_V1" as const;
export const TIER_MATCH_COMPLETION_VERSION = "LC_T20_TIER_MATCH_COMPLETION_V1" as const;
/** Stage 4C (owner decision 34): a tier fixture the user played on the match screen. */
export const TIER_MATCH_COMPLETION_V2_VERSION = "LC_T20_TIER_MATCH_COMPLETION_V2" as const;
export const INTERNATIONAL_MATCH_COMPLETION_VERSION = "LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1" as const;
/** Stage 2 deviation (docs/pavilion/step5/STAGE2_CONTRACTS_AND_DATA.md): a tier's table; the eight-team projection fixes its competition. */
export const TIER_SEASON_PROJECTION_VERSION = "LC_T20_TIER_SEASON_PROJECTION_V1" as const;
/** Stage 2 deviation: the season's player condition over three tier schedules and the calendar (192 matches). */
export const TIERED_CAREER_DAY_STATE_VERSION = "LC_T20_TIERED_CAREER_DAY_V1" as const;
export const TIERED_SEASON_STATE_VERSION = "LC_T20_TIERED_SEASON_STATE_V1" as const;
/** Stage 4C: a finished season whose tiers may hold user-played completions (V2). */
export const TIERED_SEASON_STATE_V2_VERSION = "LC_T20_TIERED_SEASON_STATE_V2" as const;
export const INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION = "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL" as const;

export const TIER_COUNT = 3 as const;
export const TEAMS_PER_TIER = 8 as const;
export const TIERED_WORLD_TEAM_COUNT = 24 as const;
export const TIERED_WORLD_PLAYER_COUNT = 480 as const;
export const NATION_COUNT = 8 as const;
export const FIXTURES_PER_TIER = 56 as const;
export const TIERED_LEAGUE_FIXTURES_PER_SEASON = 168 as const;
export const INTERNATIONAL_WINDOWS_PER_SEASON = 2 as const;
export const INTERNATIONAL_MATCHES_PER_WINDOW = 12 as const;
export const INTERNATIONAL_MATCHES_PER_SEASON = 24 as const;
export const NATIONAL_SQUAD_SIZE = 13 as const;
export const MAX_INTERNATIONAL_CALL_UPS_PER_SEASON = NATIONAL_SQUAD_SIZE * NATION_COUNT * INTERNATIONAL_WINDOWS_PER_SEASON;
/** Every match a tiered season plays: 168 league fixtures and 24 internationals. */
export const TIERED_SEASON_MATCHES = TIERED_LEAGUE_FIXTURES_PER_SEASON + INTERNATIONAL_MATCHES_PER_SEASON;

export const TierIdSchema = z.enum(["tier-1", "tier-2", "tier-3"]);
export const NationIdSchema = z.enum(["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"]);
export const InternationalWindowIndexSchema = z.union([z.literal(1), z.literal(2)]);
const ColourSchema = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const RecordById = <T extends z.ZodType>(value: T) => z.record(IDSchema, value);

// ----- Nation pack (section 4.2) -----------------------------------------------------------------------------------

export const NationSchema = z.strictObject({
  nationId: NationIdSchema,
  name: z.string().regex(/^[\s\S]{1,80}$/u),
  colours: z.tuple([ColourSchema, ColourSchema]),
});

/** `LC_NATION_PACK_V1`: eight fictional nations, each club's home nation and each player's nationality, bound to the world by hash. */
export const NationPackSchema = z.strictObject({
  nationPackVersion: z.literal(NATION_PACK_VERSION),
  nationPackId: z.literal(NATION_PACK_ID),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  nations: z.array(NationSchema).length(NATION_COUNT),
  clubHomeNation: RecordById(NationIdSchema),
  nationality: RecordById(NationIdSchema),
});

// ----- World manifest (section 4.3) --------------------------------------------------------------------------------

export const TieredWorldInitialTierSchema = z.strictObject({
  tierId: TierIdSchema,
  tierNumber: z.number().int().min(1).max(TIER_COUNT),
  teamIds: z.array(IDSchema).length(TEAMS_PER_TIER),
});

/** The manifest of `fictional-tiers-24-01` (generator V2), with the nation pack's hashes. */
export const TieredWorldManifestSchema = z.strictObject({
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  schemaVersion: z.literal("1.0.0"),
  worldGeneratorVersion: z.literal(TIERED_WORLD_GENERATOR_VERSION),
  worldSeed: z.string().min(1).max(256),
  generatorSourceSha256: HashSchema,
  provenanceSourceSha256: HashSchema,
  worldFileSha256: HashSchema,
  worldCanonicalSha256: HashSchema,
  worldByteLength: z.number().int().min(1).max(25_000_000),
  rulesIds: z.array(IDSchema).length(3),
  modelId: z.literal("synthetic-alpha-01"),
  modelHash: HashSchema,
  stagePackId: z.literal("synthetic-alpha-01-delivery-v1"),
  stagePackHash: HashSchema,
  randomId: z.literal("SHA256_COUNTER_V1"),
  variationIds: z.array(IDSchema).min(1),
  provenance: z.literal("FICTIONAL"),
  modelStatus: z.literal("SYNTHETIC_ALPHA"),
  teamIds: z.array(IDSchema).length(TIERED_WORLD_TEAM_COUNT),
  groundIds: z.array(IDSchema).length(TIERED_WORLD_TEAM_COUNT),
  homeGroundIds: z.record(IDSchema, IDSchema),
  sourceWorldPackId: z.literal("fictional-eight-01"),
  sourceWorldFileSha256: HashSchema,
  carriedTeamIds: z.array(IDSchema).length(TEAMS_PER_TIER),
  initialTiers: z.tuple([TieredWorldInitialTierSchema, TieredWorldInitialTierSchema, TieredWorldInitialTierSchema]),
  tierSkillOffsets: z.tuple([
    z.strictObject({ tierId: z.literal("tier-1"), skillOffset: z.literal(0) }),
    z.strictObject({ tierId: z.literal("tier-2"), skillOffset: z.number().int().min(0).max(30) }),
    z.strictObject({ tierId: z.literal("tier-3"), skillOffset: z.number().int().min(0).max(30) }),
  ]),
  nationPackVersion: z.literal(NATION_PACK_VERSION),
  nationPackId: z.literal(NATION_PACK_ID),
  nationPackFileSha256: HashSchema,
  nationPackCanonicalSha256: HashSchema,
  nationPackByteLength: z.number().int().min(1).max(25_000_000),
  homePlayersPerClub: z.literal(14),
  foreignPlayersPerClub: z.literal(6),
  playersPerNation: z.literal(60),
});

// ----- Competition manifest (sections 5 and 6) ---------------------------------------------------------------------

export const InternationalWindowRuleSchema = z.strictObject({
  windowIndex: InternationalWindowIndexSchema,
  squadsNamedAfterRound: z.number().int().min(1).max(14),
  namingDayOffset: CounterSchema.max(60),
  clubRoundsMissed: z.tuple([PositiveCounterSchema.max(14), PositiveCounterSchema.max(14)]),
  unavailableFromDayOffset: CounterSchema.max(60),
  unavailableToDayOffset: CounterSchema.max(60),
  matchDayOffsets: z.tuple([CounterSchema.max(60), CounterSchema.max(60), CounterSchema.max(60)]),
  returnRound: PositiveCounterSchema.max(14),
});

/**
 * `LC_T20_TIERED_LEAGUE_COMPETITION_V1`, competition `LC_T20_TIERED_LEAGUE_01`: the world and nation packs by hash, three
 * tiers and their starting clubs, each tier's league rules (copied values of `LC_T20_LEAGUE_01`), the movement rule (Q1)
 * and the international calendar rules (Q2 to Q4).
 */
export const T20TieredLeagueCompetitionManifestSchema = z.strictObject({
  competitionVersion: z.literal(TIERED_LEAGUE_COMPETITION_VERSION),
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  format: z.literal("T20"),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  nationPackId: z.literal(NATION_PACK_ID),
  nationPackCanonicalSha256: HashSchema,
  teamIds: z.array(IDSchema).length(TIERED_WORLD_TEAM_COUNT),
  groundIds: z.array(IDSchema).length(TIERED_WORLD_TEAM_COUNT),
  homeGroundIds: z.record(IDSchema, IDSchema),
  tierCount: z.literal(TIER_COUNT),
  initialTiers: z.tuple([TieredWorldInitialTierSchema, TieredWorldInitialTierSchema, TieredWorldInitialTierSchema]),
  tierLeague: z.strictObject({
    sourceCompetitionId: z.literal("LC_T20_LEAGUE_01"),
    teamCount: z.literal(TEAMS_PER_TIER),
    rounds: z.literal(14),
    matchesPerRound: z.literal(4),
    totalFixtures: z.literal(FIXTURES_PER_TIER),
    roundSpacingDays: z.literal(3),
    playoffs: z.literal(false),
    points: z.strictObject({ win: z.literal(2), tie: z.literal(1), noResult: z.literal(1), loss: z.literal(0) }),
    tableOrder: z.tuple([
      z.literal("POINTS"), z.literal("WINS"), z.literal("NET_RUN_RATE"), z.literal("HEAD_TO_HEAD_POINTS"), z.literal("TEAM_ID"),
    ]),
    rainAdjustedNrr: z.literal(false),
    schedulerAlgorithm: z.literal("CIRCLE_REVERSE_VENUES_V1"),
  }),
  totalLeagueFixtures: z.literal(TIERED_LEAGUE_FIXTURES_PER_SEASON),
  sharedMatchDays: z.literal(true),
  matchDayTierOrder: z.tuple([z.literal("tier-1"), z.literal("tier-2"), z.literal("tier-3")]),
  championTierId: z.literal("tier-1"),
  movement: z.strictObject({
    rule: z.literal("TWO_UP_TWO_DOWN_NO_PLAYOFF"),
    promotedPerTier: z.literal(2),
    relegatedPerTier: z.literal(2),
    playoff: z.literal(false),
    appliedAt: z.literal("SEASON_ROLLOVER"),
  }),
  internationals: z.strictObject({
    format: z.literal("T20"),
    playedByUser: z.literal(false),
    nationCount: z.literal(NATION_COUNT),
    windowsPerSeason: z.literal(INTERNATIONAL_WINDOWS_PER_SEASON),
    seriesPerWindow: z.literal(4),
    matchesPerSeries: z.literal(3),
    matchesPerWindow: z.literal(INTERNATIONAL_MATCHES_PER_WINDOW),
    matchesPerSeason: z.literal(INTERNATIONAL_MATCHES_PER_SEASON),
    pairingRule: z.literal("CIRCLE_METHOD_ONE_STEP_PER_WINDOW"),
    hostRule: z.literal("ALTERNATE_BY_SEASON"),
    venueRule: z.literal("HOST_NATION_CLUB_HOME_GROUNDS_TEAM_ID_ORDER"),
    windows: z.tuple([InternationalWindowRuleSchema, InternationalWindowRuleSchema]),
    squadSize: z.literal(NATIONAL_SQUAD_SIZE),
    selectionPolicyId: z.literal("LC_SEASON_XI_BASELINE_V2"),
    cover: z.tuple([z.literal("KEEPER"), z.literal("BOWLING_CAPABLE")]),
    clubProtection: z.strictObject({
      minAvailablePlayers: z.literal(14),
      minAvailableKeepers: z.literal(1),
      minBowlingCapable: z.literal(6),
    }),
    nationMinimum: z.strictObject({ players: z.literal(11), keepers: z.literal(1), bowlingCapable: z.literal(5) }),
    processingOrder: z.literal("NATION_ID_THEN_POLICY_ORDER"),
    captainPolicyId: z.literal("LC_FIXTURE_CAPTAIN_V2"),
    userInfluence: z.literal(false),
  }),
});

// ----- Tier schedule (section 5.1) ---------------------------------------------------------------------------------

const TierSeasonScheduleCoreShape = {
  scheduleVersion: z.literal(TIER_SEASON_SCHEDULE_VERSION),
  schedulerAlgorithm: z.literal("CIRCLE_REVERSE_VENUES_V1"),
  seasonId: IDSchema,
  gameId: IDSchema,
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  tierId: TierIdSchema,
  seasonSeedHash: HashSchema,
  startDate: z.iso.date(),
  teamIds: z.array(IDSchema).length(TEAMS_PER_TIER),
  groundIds: z.array(IDSchema).length(TEAMS_PER_TIER),
  homeGroundIds: z.record(IDSchema, IDSchema),
  rounds: z.array(SeasonRoundSchema).length(14),
  fixtures: z.array(SeasonFixtureSchema).length(FIXTURES_PER_TIER),
} as const;

/** `LC_T20_TIER_SEASON_SCHEDULE_V1`: the fields of `LC_T20_SEASON_SCHEDULE_V1` plus `tierId`, for one tier. */
export const TierSeasonScheduleCoreSchema = z.strictObject(TierSeasonScheduleCoreShape);
export const TierSeasonScheduleSchema = z.strictObject({ ...TierSeasonScheduleCoreShape, scheduleSha256: HashSchema });

// ----- International calendar (sections 6.1 and 6.2) ---------------------------------------------------------------

export const InternationalFixtureSchema = z.strictObject({
  internationalFixtureId: IDSchema,
  matchId: IDSchema,
  ordinal: z.number().int().min(0).max(INTERNATIONAL_MATCHES_PER_SEASON - 1),
  windowIndex: InternationalWindowIndexSchema,
  seriesIndex: z.number().int().min(1).max(4),
  matchNumber: z.number().int().min(1).max(3),
  matchDate: z.iso.date(),
  hostNationId: NationIdSchema,
  awayNationId: NationIdSchema,
  hostClubTeamId: IDSchema,
  groundId: IDSchema,
  matchSeed: HashSchema,
  status: z.literal("SCHEDULED"),
});

export const InternationalSeriesSchema = z.strictObject({
  seriesId: IDSchema,
  windowIndex: InternationalWindowIndexSchema,
  seriesIndex: z.number().int().min(1).max(4),
  hostNationId: NationIdSchema,
  awayNationId: NationIdSchema,
  fixtureIds: z.array(IDSchema).length(3),
});

export const InternationalWindowSchema = z.strictObject({
  windowIndex: InternationalWindowIndexSchema,
  pairingStep: z.number().int().min(0).max(NATION_COUNT - 2),
  namingDate: z.iso.date(),
  unavailableFromDate: z.iso.date(),
  unavailableToDate: z.iso.date(),
  clubRoundsMissed: z.tuple([PositiveCounterSchema.max(14), PositiveCounterSchema.max(14)]),
  returnRound: PositiveCounterSchema.max(14),
  matchDates: z.tuple([z.iso.date(), z.iso.date(), z.iso.date()]),
  series: z.array(InternationalSeriesSchema).length(4),
});

const InternationalT20CalendarCoreShape = {
  calendarVersion: z.literal(INTERNATIONAL_T20_CALENDAR_VERSION),
  seasonId: IDSchema,
  gameId: IDSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  nationPackId: z.literal(NATION_PACK_ID),
  nationPackCanonicalSha256: HashSchema,
  seasonSeedHash: HashSchema,
  startDate: z.iso.date(),
  windows: z.tuple([InternationalWindowSchema, InternationalWindowSchema]),
  fixtures: z.array(InternationalFixtureSchema).length(INTERNATIONAL_MATCHES_PER_SEASON),
} as const;

/** `LC_INTERNATIONAL_T20_CALENDAR_V1`: windows, series, hosts, dates and match seeds for one season. */
export const InternationalT20CalendarCoreSchema = z.strictObject(InternationalT20CalendarCoreShape);
export const InternationalT20CalendarSchema = z.strictObject({ ...InternationalT20CalendarCoreShape, calendarSha256: HashSchema });

// ----- Call-ups (section 6.4) --------------------------------------------------------------------------------------

/** A call-up: a manual unavailability entry's shape (`playerId`, dates, `reason`) with its own source, nation, club and window. */
export const InternationalCallUpEntrySchema = ManualUnavailabilitySchema.extend({
  source: z.literal("INTERNATIONAL_CALL_UP"),
  nationId: NationIdSchema,
  clubTeamId: IDSchema,
  windowIndex: InternationalWindowIndexSchema,
});

const InternationalCallUpsCoreShape = {
  callUpsVersion: z.literal(INTERNATIONAL_CALL_UPS_VERSION),
  seasonId: IDSchema,
  calendarSha256: HashSchema,
  windowsNamed: z.array(InternationalWindowIndexSchema).max(INTERNATIONAL_WINDOWS_PER_SEASON),
  entries: z.array(InternationalCallUpEntrySchema).max(MAX_INTERNATIONAL_CALL_UPS_PER_SEASON),
} as const;

/** `LC_INTERNATIONAL_CALL_UPS_V1`: the season's call-ups, in nation id order and each squad in selection order. */
export const InternationalCallUpsCoreSchema = z.strictObject(InternationalCallUpsCoreShape);
export const InternationalCallUpsSchema = z.strictObject({ ...InternationalCallUpsCoreShape, callUpsSha256: HashSchema });

// ----- Match completions -------------------------------------------------------------------------------------------

/** `LC_T20_TIER_MATCH_COMPLETION_V1`: the season match completion V1's fields plus `tierId`. */
export const T20TierMatchCompletionSchema = T20SeasonMatchCompletionSchema.extend({
  completionVersion: z.literal(TIER_MATCH_COMPLETION_VERSION),
  tierId: TierIdSchema,
});

/**
 * `LC_T20_TIER_MATCH_COMPLETION_V2` (stage 4C): a tier fixture the user played on the match screen. V1's fields, with the
 * source always `USER_MATCH`. A computer-run fixture stays V1, so a season the user leaves to the computer keeps its
 * hashes. V1 is not widened.
 */
export const T20TierMatchCompletionV2Schema = T20SeasonMatchCompletionSchema.extend({
  completionVersion: z.literal(TIER_MATCH_COMPLETION_V2_VERSION),
  source: z.literal("USER_MATCH"),
  tierId: TierIdSchema,
});

/** Either tier completion; only the stage 4C containers (season state V2, record V2, progress V2) hold V2. */
const T20TierMatchCompletionV1OrV2 = z.discriminatedUnion("completionVersion", [T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema]);

/** `LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1`: nations, window, series and scorecard. Internationals are never user matches. */
export const T20InternationalMatchCompletionSchema = z.strictObject({
  completionVersion: z.literal(INTERNATIONAL_MATCH_COMPLETION_VERSION),
  seasonId: IDSchema,
  calendarSha256: HashSchema,
  internationalFixtureId: IDSchema,
  matchId: IDSchema,
  ordinal: z.number().int().min(0).max(INTERNATIONAL_MATCHES_PER_SEASON - 1),
  windowIndex: InternationalWindowIndexSchema,
  seriesIndex: z.number().int().min(1).max(4),
  matchNumber: z.number().int().min(1).max(3),
  matchDate: z.iso.date(),
  hostNationId: NationIdSchema,
  awayNationId: NationIdSchema,
  groundId: IDSchema,
  source: z.literal("OFFSCREEN"),
  sourceCompletionSha256: HashSchema,
  selectedTeams: z.tuple([T20TeamSelectionSchema, T20TeamSelectionSchema]),
  scorecard: T20ScorecardSchema,
  scorecardSha256: HashSchema,
});

// ----- Season state ------------------------------------------------------------------------------------------------

/** One tier's table and statistics: the roster season projection's fields for the tiered competition, with `tierId`. */
export const TierSeasonProjectionSchema = RosterSeasonProjectionSchema.extend({
  projectionVersion: z.literal(TIER_SEASON_PROJECTION_VERSION),
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  tierId: TierIdSchema,
});

/**
 * The season's player condition, readiness and training (the roster career day state V3's fields) over the three tier
 * schedules and the international calendar: up to 192 applied match conditions instead of 56.
 */
export const TieredCareerDayStateSchema = RosterCareerDayStateSchema.omit({ version: true, scheduleSha256: true, appliedMatchConditions: true, stateSha256: true }).extend({
  version: z.literal(TIERED_CAREER_DAY_STATE_VERSION),
  tierScheduleSha256s: z.tuple([HashSchema, HashSchema, HashSchema]),
  calendarSha256: HashSchema,
  appliedMatchConditions: z.array(AppliedMatchConditionSchema).max(TIERED_SEASON_MATCHES),
  stateSha256: HashSchema,
});

export const TierSeasonBlockSchema = z.strictObject({
  tierId: TierIdSchema,
  teamIds: z.array(IDSchema).length(TEAMS_PER_TIER),
  schedule: TierSeasonScheduleSchema,
  projection: TierSeasonProjectionSchema,
  completedMatches: z.array(T20TierMatchCompletionSchema).max(FIXTURES_PER_TIER),
});

/** Stage 4C: a tier block whose completions may be user-played (V2). Used only by season state V2. */
export const TierSeasonBlockV2Schema = TierSeasonBlockSchema.extend({
  completedMatches: z.array(T20TierMatchCompletionV1OrV2).max(FIXTURES_PER_TIER),
});

const TieredSeasonStateCoreShape = {
  seasonStateVersion: z.literal(TIERED_SEASON_STATE_VERSION),
  seasonId: IDSchema,
  gameId: IDSchema,
  careerId: IDSchema,
  controlledTeamId: IDSchema.nullable(),
  competitionId: z.literal(TIERED_LEAGUE_COMPETITION_ID),
  rosterPackSha256: HashSchema,
  modelId: z.literal(CALIBRATED_T20_03_MODEL_ID),
  modelHash: HashSchema,
  tiers: z.tuple([TierSeasonBlockSchema, TierSeasonBlockSchema, TierSeasonBlockSchema]),
  careerState: TieredCareerDayStateSchema,
  calendar: InternationalT20CalendarSchema,
  callUps: InternationalCallUpsSchema,
  internationalCompletions: z.array(T20InternationalMatchCompletionSchema).max(INTERNATIONAL_MATCHES_PER_SEASON),
  revision: CounterSchema,
  phase: z.enum(["ACTIVE", "COMPLETE"]),
} as const;

/**
 * `LC_T20_TIERED_SEASON_STATE_V1`: the lifecycle season state V3's fields (roster pack, gameplay model and hash) with three
 * tier schedules and their completions, the calendar, call-ups and international completions. Every T20 match of the
 * season, club or international, is played on the model it names (`calibrated-t20-03`, design section 9).
 */
export const TieredSeasonStateCoreSchema = z.strictObject(TieredSeasonStateCoreShape);
export const TieredSeasonStateSchema = z.strictObject({ ...TieredSeasonStateCoreShape, stateSha256: HashSchema });

/**
 * `LC_T20_TIERED_SEASON_STATE_V2` (stage 4C): V1's fields with tier blocks that may hold user-played completions. Only a
 * finished season with at least one user-played match is sealed as V2 (its hash is the record's `finalSeasonStateSha256`);
 * every opening stays V1.
 */
const TieredSeasonStateV2CoreShape = {
  ...TieredSeasonStateCoreShape,
  seasonStateVersion: z.literal(TIERED_SEASON_STATE_V2_VERSION),
  tiers: z.tuple([TierSeasonBlockV2Schema, TierSeasonBlockV2Schema, TierSeasonBlockV2Schema]),
} as const;
export const TieredSeasonStateV2CoreSchema = z.strictObject(TieredSeasonStateV2CoreShape);
export const TieredSeasonStateV2Schema = z.strictObject({ ...TieredSeasonStateV2CoreShape, stateSha256: HashSchema });

// ----- Match event archive for internationals (section 7.2) --------------------------------------------------------

const InternationalMatchEventArchiveCoreShape = {
  archiveVersion: z.literal(INTERNATIONAL_MATCH_EVENT_ARCHIVE_VERSION),
  seasonId: IDSchema,
  calendarSha256: HashSchema,
  internationalFixtureId: IDSchema,
  matchId: IDSchema,
  windowIndex: InternationalWindowIndexSchema,
  seriesIndex: z.number().int().min(1).max(4),
  matchNumber: z.number().int().min(1).max(3),
  matchDate: z.iso.date(),
  hostNationId: NationIdSchema,
  awayNationId: NationIdSchema,
  source: z.literal("OFFSCREEN"),
  sourceCompletionSha256: HashSchema,
  rosterPackSha256: HashSchema,
  preparation: RosterMatchPreparationSchema,
  eventChain: T20EventChainManifestSchema,
  events: z.array(T20MatchEventSchema).min(1).max(2000),
  scorecardSha256: HashSchema,
  modelId: z.literal(CALIBRATED_T20_03_MODEL_ID),
  modelHash: HashSchema,
} as const;

/**
 * `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL`: a kept international's events. Club fixtures of a tiered
 * season keep the existing `..._V3_LIFECYCLE_MODEL` archive: its fields fit (its `scheduleSha256` names the tier schedule,
 * and fixture ids are unique across tiers).
 */
export const CompletedInternationalMatchEventArchiveCoreSchema = z.strictObject(InternationalMatchEventArchiveCoreShape);
export const CompletedInternationalMatchEventArchiveSchema = z.strictObject({ ...InternationalMatchEventArchiveCoreShape, archiveSha256: HashSchema });

export type TierId = z.infer<typeof TierIdSchema>;
export type NationId = z.infer<typeof NationIdSchema>;
export type Nation = z.infer<typeof NationSchema>;
export type NationPack = z.infer<typeof NationPackSchema>;
export type TieredWorldInitialTier = z.infer<typeof TieredWorldInitialTierSchema>;
export type TieredWorldManifest = z.infer<typeof TieredWorldManifestSchema>;
export type InternationalWindowRule = z.infer<typeof InternationalWindowRuleSchema>;
export type T20TieredLeagueCompetitionManifest = z.infer<typeof T20TieredLeagueCompetitionManifestSchema>;
export type TierSeasonScheduleCore = z.infer<typeof TierSeasonScheduleCoreSchema>;
export type TierSeasonSchedule = z.infer<typeof TierSeasonScheduleSchema>;
export type InternationalFixture = z.infer<typeof InternationalFixtureSchema>;
export type InternationalSeries = z.infer<typeof InternationalSeriesSchema>;
export type InternationalWindow = z.infer<typeof InternationalWindowSchema>;
export type InternationalT20CalendarCore = z.infer<typeof InternationalT20CalendarCoreSchema>;
export type InternationalT20Calendar = z.infer<typeof InternationalT20CalendarSchema>;
export type InternationalCallUpEntry = z.infer<typeof InternationalCallUpEntrySchema>;
export type InternationalCallUpsCore = z.infer<typeof InternationalCallUpsCoreSchema>;
export type InternationalCallUps = z.infer<typeof InternationalCallUpsSchema>;
/** A computer-run tier completion (V1). */
export type T20TierMatchCompletionV1 = z.infer<typeof T20TierMatchCompletionSchema>;
export type T20TierMatchCompletionV2 = z.infer<typeof T20TierMatchCompletionV2Schema>;
/** Any played tier completion: V1 (computer-run), V2 (user-played, stage 4C) or V4 (either, in a world state V27 career). */
export type T20TierMatchCompletion = T20TierMatchCompletionV1 | T20TierMatchCompletionV2 | T20TierMatchCompletionV4;
export type T20InternationalMatchCompletion = z.infer<typeof T20InternationalMatchCompletionSchema>;
export type TierSeasonProjection = z.infer<typeof TierSeasonProjectionSchema>;
export type TieredCareerDayState = z.infer<typeof TieredCareerDayStateSchema>;
export type TierSeasonBlock = z.infer<typeof TierSeasonBlockSchema>;
export type TieredSeasonStateCore = z.infer<typeof TieredSeasonStateCoreSchema>;
export type TieredSeasonState = z.infer<typeof TieredSeasonStateSchema>;
export type TierSeasonBlockV2 = z.infer<typeof TierSeasonBlockV2Schema>;
export type TieredSeasonStateV2Core = z.infer<typeof TieredSeasonStateV2CoreSchema>;
export type TieredSeasonStateV2 = z.infer<typeof TieredSeasonStateV2Schema>;
export type CompletedInternationalMatchEventArchiveCore = z.infer<typeof CompletedInternationalMatchEventArchiveCoreSchema>;
export type CompletedInternationalMatchEventArchive = z.infer<typeof CompletedInternationalMatchEventArchiveSchema>;
