import { z } from "zod";
import { SquadPlayerTrainingConditionViewSchema, TrainingDirectiveSchema } from "./career.js";
import { WorldPackSchema } from "./configuration.js";
import {
  CounterSchema,
  FormatSkillsSchema,
  HashSchema,
  IDSchema,
  PlayerSchema,
  PositiveCounterSchema,
} from "./core.js";
import {
  CompletedSeasonRecordSchema,
  MAX_PERSISTENT_SEASONS,
  PersistentCareerProjectionSchema,
  PersistentWorldIdentitySchema,
  PersistentWorldRolloverReceiptSchema,
  PersistentWorldSaveSummarySchema,
} from "./persistent-world.js";
import {
  RosterCareerDayStateSchema,
  RosterMatchPreparationSchema,
  RosterSeasonProjectionSchema,
  RosterSeasonScheduleSchema,
  StagedRosterPackSchema,
  CareerGameplayModelIdSchema,
} from "./roster-import.js";
import { T20SeasonStateSchema, T20SeasonStateV2Schema, T20_SEASON_STATE_V2_VERSION } from "./season-persistence.js";
import { T20SeasonMatchCompletionSchema } from "./season-projections.js";
import { T20EventChainManifestSchema, T20MatchEventSchema } from "./t20-match.js";

export const PLAYER_LIFECYCLE_MODEL_VERSION = "LC_PLAYER_LIFECYCLE_MODEL_FICTIONAL_V1" as const;
export const PLAYER_LIFECYCLE_STATE_VERSION = "LC_PLAYER_LIFECYCLE_STATE_V1" as const;
/**
 * Lifecycle V2 (world state V4, docs/design/WORLD_STATE_HISTORY_V4.md): the same structure as V1, but
 * `historicalRosterPacks` holds at most the current and previous season's packs. Every pack is also stored
 * once in its own hash-keyed projection row (PERSISTENT_LIFECYCLE_ROSTER_PACK_V1), which is where older
 * seasons' packs are read from. V1 embeds every season's pack and grew about 320 KB a season.
 */
export const PLAYER_LIFECYCLE_STATE_V2_VERSION = "LC_PLAYER_LIFECYCLE_STATE_V2_BOUNDED_PACKS" as const;
export const MAX_LIFECYCLE_V2_EMBEDDED_ROSTER_PACKS = 2 as const;
export const LIFECYCLE_SEASON_STATE_VERSION = "LC_T20_LIFECYCLE_SEASON_STATE_V1" as const;
/**
 * Lifecycle season state V2 (docs/pavilion/CAREER_FIXTURE_POLICY_V2.md): the same shape as V1; the version means
 * career fixture policy V2. Only world state V6 accepts it.
 */
export const LIFECYCLE_SEASON_STATE_V2_VERSION = "LC_T20_LIFECYCLE_SEASON_STATE_V2" as const;
/**
 * Lifecycle season state V3 (rollout step 3, docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): V2's fields and fixture
 * policy, plus the gameplay model (`modelId`, `modelHash`) every T20 fixture of the season is played on, on the match
 * screen and off it. Only world state V7 accepts it. V1 and V2 seasons mean synthetic-alpha-01, for ever.
 */
export const LIFECYCLE_SEASON_STATE_V3_VERSION = "LC_T20_LIFECYCLE_SEASON_STATE_V3" as const;
/**
 * Lifecycle season state V4 (owner item 283, docs/pavilion/step12/T20_CAREER_TEMPO.md section 4): V3's fields, elevens
 * and gameplay model; the version means its computer-run fixtures are captained by `LC_FIXTURE_CAPTAIN_V3`. Only world
 * state V23 accepts it. A V3 season keeps `LC_FIXTURE_CAPTAIN_V2` to its end.
 */
export const LIFECYCLE_SEASON_STATE_V4_VERSION = "LC_T20_LIFECYCLE_SEASON_STATE_V4" as const;
export const LIFECYCLE_MATCH_EVENT_ARCHIVE_VERSION =
  "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V2_LIFECYCLE" as const;
/**
 * The archive of a finished fixture in a lifecycle season state V3: V2's fields plus the season's model and hash, which
 * a replay must use. V2 archives mean synthetic-alpha-01 and replay unchanged.
 */
export const LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION =
  "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V3_LIFECYCLE_MODEL" as const;
export const PERSISTENT_WORLD_STATE_V2_VERSION = "LC_PERSISTENT_WORLD_STATE_V2" as const;
export const PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION = "LC_PERSISTENT_WORLD_SAVE_V2" as const;
export const PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION =
  "LC_PERSISTENT_WORLD_SAVE_V2_PRESENTATION" as const;
export const PERSISTENT_WORLD_PORTABLE_V2_ARCHIVE_VERSION =
  "LC_PERSISTENT_WORLD_PORTABLE_V2_LIFECYCLE" as const;

export const MIN_ACTIVE_TEAM_SQUAD_SIZE = 18 as const;
export const TARGET_ACTIVE_TEAM_SQUAD_SIZE = 20 as const;
export const MAX_ACTIVE_TEAM_SQUAD_SIZE = 22 as const;
export const YOUTH_PROSPECTS_PER_TEAM_PER_SEASON = 3 as const;

export const FictionalPlayerLifecycleModelSchema = z.strictObject({
  modelVersion: z.literal(PLAYER_LIFECYCLE_MODEL_VERSION),
  calibrationStatus: z.literal("FICTIONAL_PLACEHOLDER"),
  disclaimer: z.string().min(1).max(400),
  minPermanentSkill: z.number().int().min(10).max(40),
  maxPermanentSkill: z.number().int().min(80).max(100),
  youthMinAgeYears: z.number().int().min(16).max(20),
  youthMaxAgeYears: z.number().int().min(17).max(22),
  growthWindowMaxAgeYears: z.number().int().min(22).max(28),
  primeWindowMaxAgeYears: z.number().int().min(27).max(33),
  earliestVoluntaryRetirementAgeYears: z.number().int().min(32).max(38),
  mandatoryRetirementAgeYears: z.number().int().min(37).max(45),
  minSquadKeepers: z.number().int().min(1).max(4),
  minSquadBowlingCapable: z.number().int().min(5).max(12),
});

export const PlayerTrainingExposureRecordSchema = z.strictObject({
  playerId: IDSchema,
  battingPracticeDays: CounterSchema.max(366),
  bowlingPracticeDays: CounterSchema.max(366),
  fieldingPracticeDays: CounterSchema.max(366),
  restDays: CounterSchema.max(366),
});

export const SignedSkillDeltaSchema = z.number().int().min(-25).max(25);

export const PlayerSkillDeltaSummarySchema = z.strictObject({
  battingDelta: SignedSkillDeltaSchema,
  bowlingDelta: SignedSkillDeltaSchema,
  fieldingDelta: SignedSkillDeltaSchema,
  keepingDelta: SignedSkillDeltaSchema,
  staminaDelta: SignedSkillDeltaSchema,
});

export const PlayerSeasonDevelopmentReportSchema = z.strictObject({
  playerId: IDSchema,
  teamId: IDSchema,
  ageBefore: z.number().int().min(15).max(60),
  ageAfter: z.number().int().min(16).max(61),
  matchesPlayed: CounterSchema.max(56),
  ballsFaced: CounterSchema,
  ballsBowled: CounterSchema,
  battingPracticeDays: CounterSchema.max(366),
  bowlingPracticeDays: CounterSchema.max(366),
  fieldingPracticeDays: CounterSchema.max(366),
  restDays: CounterSchema.max(366),
  deltas: PlayerSkillDeltaSummarySchema,
  phaseLabel: z.enum(["YOUTH_GROWTH", "EARLY_DEVELOPMENT", "PRIME_MAINTENANCE", "VETERAN_DECLINE"]),
});

export const RetiredPlayerRecordSchema = z.strictObject({
  playerId: IDSchema,
  player: PlayerSchema,
  debutSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  retiredAfterSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  retiredCalendarYear: z.number().int().min(1900).max(9999),
  ageAtRetirement: z.number().int().min(18).max(65),
  lastTeamId: IDSchema,
  careerTeamIds: z.array(IDSchema).min(1).max(8),
  retirementReason: z.enum(["AGE_AND_WORKLOAD", "VETERAN_TRANSITION", "MANDATORY_AGE_LIMIT"]),
});

export const YouthCeilingTierSchema = z.enum([
  "ACADEMY_GRADUATE",
  "FIRST_TEAM_PROSPECT",
  "HIGH_CEILING_PROSPECT",
]);

export const AcademyTrainingFocusSchema = z.enum([
  "BALANCED",
  "BATTING_PRACTICE",
  "BOWLING_PRACTICE",
  "FIELDING_PRACTICE",
]);

export const YouthProspectSchema = z.strictObject({
  prospectId: IDSchema,
  teamId: IDSchema,
  generatedInSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  generatedCalendarYear: z.number().int().min(1900).max(9999),
  intakeRank: z.number().int().min(1).max(YOUTH_PROSPECTS_PER_TEAM_PER_SEASON),
  fictionalCeilingTier: YouthCeilingTierSchema,
  academyFocus: AcademyTrainingFocusSchema,
  queuedForPromotion: z.boolean(),
  promotedInSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS).nullable(),
  player: PlayerSchema,
});

export const SeasonLifecycleTransitionRecordCoreSchema = z.strictObject({
  fromSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS - 1),
  toSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  calendarYear: z.number().int().min(1900).max(9999),
  agedPlayerCount: CounterSchema.max(10000),
  developedPlayers: z.array(PlayerSeasonDevelopmentReportSchema).max(10000),
  retiredPlayerIds: z.array(IDSchema).max(10000),
  promotedYouthIds: z.array(IDSchema).max(10000),
  generatedYouthIds: z.array(IDSchema).max(10000),
});

export const SeasonLifecycleTransitionRecordSchema = z.strictObject({
  ...SeasonLifecycleTransitionRecordCoreSchema.shape,
  transitionSha256: HashSchema,
});

export const PlayerLifecycleSkillLedgerEntrySchema = z.strictObject({
  playerId: IDSchema,
  debutSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  careerEntryT20Skills: FormatSkillsSchema,
  priorSeasonT20Skills: FormatSkillsSchema,
  lastSeasonDelta: PlayerSkillDeltaSummarySchema,
});

export const PlayerLifecycleStateCoreSchema = z.strictObject({
  lifecycleVersion: z.literal(PLAYER_LIFECYCLE_STATE_VERSION),
  model: FictionalPlayerLifecycleModelSchema,
  activeWorld: WorldPackSchema,
  activeRosterPack: StagedRosterPackSchema.nullable(),
  historicalRosterPacks: z.array(StagedRosterPackSchema).max(MAX_PERSISTENT_SEASONS * 4),
  skillLedger: z.array(PlayerLifecycleSkillLedgerEntrySchema).min(22).max(10000),
  seasonTrainingExposure: z.array(PlayerTrainingExposureRecordSchema).min(22).max(10000),
  retiredPlayers: z.array(RetiredPlayerRecordSchema).max(10000),
  youthAcademy: z.array(YouthProspectSchema).max(10000),
  transitions: z.array(SeasonLifecycleTransitionRecordSchema).max(MAX_PERSISTENT_SEASONS),
  squadRegistrationRevision: CounterSchema,
});

export const PlayerLifecycleStateSchema = z.strictObject({
  ...PlayerLifecycleStateCoreSchema.shape,
  lifecycleSha256: HashSchema,
});

export const PlayerLifecycleStateV2CoreSchema = PlayerLifecycleStateCoreSchema.extend({
  lifecycleVersion: z.literal(PLAYER_LIFECYCLE_STATE_V2_VERSION),
  historicalRosterPacks: z.array(StagedRosterPackSchema).max(MAX_LIFECYCLE_V2_EMBEDDED_ROSTER_PACKS),
});

export const PlayerLifecycleStateV2Schema = z.strictObject({
  ...PlayerLifecycleStateV2CoreSchema.shape,
  lifecycleSha256: HashSchema,
});

export const AnyPlayerLifecycleStateCoreSchema = z.discriminatedUnion("lifecycleVersion", [
  PlayerLifecycleStateCoreSchema,
  PlayerLifecycleStateV2CoreSchema,
]);
export const AnyPlayerLifecycleStateSchema = z.discriminatedUnion("lifecycleVersion", [
  PlayerLifecycleStateSchema,
  PlayerLifecycleStateV2Schema,
]);

export const LifecycleSeasonStateCoreSchema = z.strictObject({
  seasonStateVersion: z.literal(LIFECYCLE_SEASON_STATE_VERSION),
  seasonId: IDSchema,
  gameId: IDSchema,
  careerId: IDSchema,
  controlledTeamId: IDSchema.nullable(),
  rosterPackSha256: HashSchema,
  schedule: RosterSeasonScheduleSchema,
  careerState: RosterCareerDayStateSchema,
  projection: RosterSeasonProjectionSchema,
  completedMatches: z.array(T20SeasonMatchCompletionSchema).max(56),
  revision: CounterSchema,
  phase: z.enum(["ACTIVE", "COMPLETE"]),
});

export const LifecycleSeasonStateSchema = z.strictObject({
  ...LifecycleSeasonStateCoreSchema.shape,
  stateSha256: HashSchema,
});

/** The season states world states V2 to V5 accept: policy V1 only. Unchanged. */
export const ActivePersistentSeasonStateSchema = z.discriminatedUnion("seasonStateVersion", [
  T20SeasonStateSchema,
  LifecycleSeasonStateSchema,
]);

export const LifecycleSeasonStateV2CoreSchema = LifecycleSeasonStateCoreSchema.extend({
  seasonStateVersion: z.literal(LIFECYCLE_SEASON_STATE_V2_VERSION),
});
export const LifecycleSeasonStateV2Schema = z.strictObject({
  ...LifecycleSeasonStateV2CoreSchema.shape,
  stateSha256: HashSchema,
});
export const AnyLifecycleSeasonStateCoreSchema = z.discriminatedUnion("seasonStateVersion", [
  LifecycleSeasonStateCoreSchema,
  LifecycleSeasonStateV2CoreSchema,
]);
export const AnyLifecycleSeasonStateSchema = z.discriminatedUnion("seasonStateVersion", [
  LifecycleSeasonStateSchema,
  LifecycleSeasonStateV2Schema,
]);
/** The season states world state V6 accepts: policy V2 only. */
export const ActivePersistentSeasonStateV2Schema = z.discriminatedUnion("seasonStateVersion", [
  T20SeasonStateV2Schema,
  LifecycleSeasonStateV2Schema,
]);
/** Any season state of any world version, for code that handles them all. */
export const AnyActivePersistentSeasonStateSchema = z.discriminatedUnion("seasonStateVersion", [
  T20SeasonStateSchema,
  LifecycleSeasonStateSchema,
  T20SeasonStateV2Schema,
  LifecycleSeasonStateV2Schema,
]);

export const LifecycleSeasonStateV3CoreSchema = LifecycleSeasonStateCoreSchema.extend({
  seasonStateVersion: z.literal(LIFECYCLE_SEASON_STATE_V3_VERSION),
  modelId: CareerGameplayModelIdSchema,
  modelHash: HashSchema,
});
export const LifecycleSeasonStateV3Schema = z.strictObject({
  ...LifecycleSeasonStateV3CoreSchema.shape,
  stateSha256: HashSchema,
});
/**
 * Lifecycle season states V1 to V3. The `AnyLifecycleSeason...` unions above stay V1 and V2 only, and these stay V1 to
 * V3, so their generated schemas are unchanged; code that handles every version reads the `...V1ToV4` unions below.
 */
export const EveryLifecycleSeasonStateCoreSchema = z.discriminatedUnion("seasonStateVersion", [
  LifecycleSeasonStateCoreSchema,
  LifecycleSeasonStateV2CoreSchema,
  LifecycleSeasonStateV3CoreSchema,
]);
export const EveryLifecycleSeasonStateSchema = z.discriminatedUnion("seasonStateVersion", [
  LifecycleSeasonStateSchema,
  LifecycleSeasonStateV2Schema,
  LifecycleSeasonStateV3Schema,
]);
/** The season states of world states V2 to V7 (`AnyActivePersistentSeasonStateSchema` plus lifecycle V3). */
export const EveryActivePersistentSeasonStateSchema = z.discriminatedUnion("seasonStateVersion", [
  T20SeasonStateSchema,
  LifecycleSeasonStateSchema,
  T20SeasonStateV2Schema,
  LifecycleSeasonStateV2Schema,
  LifecycleSeasonStateV3Schema,
]);

export const LifecycleSeasonStateV4CoreSchema = LifecycleSeasonStateV3CoreSchema.extend({
  seasonStateVersion: z.literal(LIFECYCLE_SEASON_STATE_V4_VERSION),
});
export const LifecycleSeasonStateV4Schema = z.strictObject({
  ...LifecycleSeasonStateV4CoreSchema.shape,
  stateSha256: HashSchema,
});
/** Every lifecycle season state version, and every season state of every world version. */
export const LifecycleSeasonStateV1ToV4CoreSchema = z.discriminatedUnion("seasonStateVersion", [
  LifecycleSeasonStateCoreSchema,
  LifecycleSeasonStateV2CoreSchema,
  LifecycleSeasonStateV3CoreSchema,
  LifecycleSeasonStateV4CoreSchema,
]);
export const LifecycleSeasonStateV1ToV4Schema = z.discriminatedUnion("seasonStateVersion", [
  LifecycleSeasonStateSchema,
  LifecycleSeasonStateV2Schema,
  LifecycleSeasonStateV3Schema,
  LifecycleSeasonStateV4Schema,
]);
export const ActivePersistentSeasonStateV1ToV4Schema = z.discriminatedUnion("seasonStateVersion", [
  T20SeasonStateSchema,
  LifecycleSeasonStateSchema,
  T20SeasonStateV2Schema,
  LifecycleSeasonStateV2Schema,
  LifecycleSeasonStateV3Schema,
  LifecycleSeasonStateV4Schema,
]);

/** Whether a season is a lifecycle (roster pack) season, of any version. */
export function isLifecycleSeasonState<S extends { seasonStateVersion: string }>(
  state: S,
): state is Extract<S, { seasonStateVersion: typeof LIFECYCLE_SEASON_STATE_VERSION | typeof LIFECYCLE_SEASON_STATE_V2_VERSION | typeof LIFECYCLE_SEASON_STATE_V3_VERSION | typeof LIFECYCLE_SEASON_STATE_V4_VERSION }> {
  return state.seasonStateVersion === LIFECYCLE_SEASON_STATE_VERSION || state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V2_VERSION ||
    state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V3_VERSION || state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V4_VERSION;
}

/**
 * Whether a season's computer-run fixtures use career fixture policy V2: its version says so, nothing else. Lifecycle
 * season state V3 keeps policy V2 (it adds only the model); V4 keeps policy V2's elevens and changes the captain
 * (`usesFixtureCaptainV3`).
 */
export function usesFixturePolicyV2(state: { seasonStateVersion: string }): boolean {
  return state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V2_VERSION || state.seasonStateVersion === T20_SEASON_STATE_V2_VERSION ||
    state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V3_VERSION || state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V4_VERSION;
}

/** Whether a season's computer-run fixtures are captained by `LC_FIXTURE_CAPTAIN_V3`: lifecycle season state V4 only. */
export function usesFixtureCaptainV3(state: { seasonStateVersion: string }): boolean {
  return state.seasonStateVersion === LIFECYCLE_SEASON_STATE_V4_VERSION;
}

/**
 * The gameplay model a season's T20 fixtures are played on: the one a lifecycle season state V3 or V4 names, otherwise null,
 * which means synthetic-alpha-01 (every earlier season version, for ever). A season never changes model.
 */
export function seasonGameplayModel(state: { seasonStateVersion: string }): { modelId: z.infer<typeof CareerGameplayModelIdSchema>; modelHash: string } | null {
  if (state.seasonStateVersion !== LIFECYCLE_SEASON_STATE_V3_VERSION && state.seasonStateVersion !== LIFECYCLE_SEASON_STATE_V4_VERSION) return null;
  const { modelId, modelHash } = state as unknown as { modelId: z.infer<typeof CareerGameplayModelIdSchema>; modelHash: string };
  return { modelId, modelHash };
}

export const CompletedLifecycleMatchEventArchiveCoreSchema = z.strictObject({
  archiveVersion: z.literal(LIFECYCLE_MATCH_EVENT_ARCHIVE_VERSION),
  seasonId: IDSchema,
  scheduleSha256: HashSchema,
  fixtureId: IDSchema,
  matchId: IDSchema,
  fixtureOrdinal: z.number().int().min(0).max(55),
  roundNumber: PositiveCounterSchema.max(14),
  matchDayDate: z.iso.date(),
  source: z.enum(["OFFSCREEN", "USER_MATCH"]),
  sourceCompletionSha256: HashSchema,
  rosterPackSha256: HashSchema,
  preparation: RosterMatchPreparationSchema,
  eventChain: T20EventChainManifestSchema,
  events: z.array(T20MatchEventSchema).min(1).max(2000),
  scorecardSha256: HashSchema,
});

export const CompletedLifecycleMatchEventArchiveSchema = z.strictObject({
  ...CompletedLifecycleMatchEventArchiveCoreSchema.shape,
  archiveSha256: HashSchema,
});

/** Lifecycle archive V3: the V2 archive with the season's model and hash (lifecycle season state V3 only). */
export const CompletedLifecycleModelMatchEventArchiveCoreSchema = CompletedLifecycleMatchEventArchiveCoreSchema.extend({
  archiveVersion: z.literal(LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION),
  modelId: CareerGameplayModelIdSchema,
  modelHash: HashSchema,
});
export const CompletedLifecycleModelMatchEventArchiveSchema = z.strictObject({
  ...CompletedLifecycleModelMatchEventArchiveCoreSchema.shape,
  archiveSha256: HashSchema,
});

export const PersistentWorldStateV2CoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V2_VERSION),
  worldIdentity: PersistentWorldIdentitySchema,
  careerId: IDSchema,
  controlledTeamId: IDSchema.nullable(),
  currentSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  currentCalendarYear: z.number().int().min(1900).max(9999),
  currentSeason: ActivePersistentSeasonStateSchema,
  completedSeasons: z.array(CompletedSeasonRecordSchema).max(MAX_PERSISTENT_SEASONS - 1),
  careerProjection: PersistentCareerProjectionSchema,
  lifecycle: PlayerLifecycleStateSchema,
  lastRolloverReceipt: PersistentWorldRolloverReceiptSchema.nullable(),
  revision: CounterSchema,
});

export const PersistentWorldStateV2Schema = z.strictObject({
  ...PersistentWorldStateV2CoreSchema.shape,
  stateSha256: HashSchema,
});

export const PersistentWorldPortableV2ManifestSchema = z.strictObject({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V2_ARCHIVE_VERSION),
  saveSchema: z.enum([
    PERSISTENT_WORLD_SAVE_V2_SCHEMA_VERSION,
    PERSISTENT_WORLD_PRESENTATION_SAVE_V2_SCHEMA_VERSION,
  ]),
  exportedAt: z.iso.datetime(),
  summary: PersistentWorldSaveSummarySchema,
  careerProjectionSha256: HashSchema,
  lifecycleSha256: HashSchema,
  worldCopySha256: HashSchema.optional(),
  rosterPackHashes: z.array(HashSchema).max(MAX_PERSISTENT_SEASONS),
  matchEventArchiveCount: CounterSchema.max(MAX_PERSISTENT_SEASONS * 56),
  files: z.record(z.string().min(1), z.strictObject({ bytes: CounterSchema, sha256: HashSchema })),
});

export const SetAcademyProspectFocusRequestSchema = z.strictObject({
  command: z.literal("SET_ACADEMY_PROSPECT_FOCUS"),
  prospectId: IDSchema,
  academyFocus: AcademyTrainingFocusSchema,
});

export const SetAcademyProspectQueueRequestSchema = z.strictObject({
  command: z.literal("SET_ACADEMY_PROSPECT_QUEUE"),
  prospectId: IDSchema,
  queuedForPromotion: z.boolean(),
});

export const PromoteYouthProspectRequestSchema = z.strictObject({
  command: z.literal("PROMOTE_YOUTH_PROSPECT"),
  prospectId: IDSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
});

export const LifecycleAbilityBandSummarySchema = z.strictObject({
  min: z.number().int().min(0).max(100),
  p10: z.number().int().min(0).max(100),
  median: z.number().int().min(0).max(100),
  meanX10: z.number().int().min(0).max(1000),
  p90: z.number().int().min(0).max(100),
  max: z.number().int().min(0).max(100),
});

export const LifecycleDiagnosticSeasonSnapshotSchema = z.strictObject({
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  calendarYear: z.number().int().min(1900).max(9999),
  activePlayerCount: CounterSchema,
  cumulativeRetiredCount: CounterSchema,
  cumulativeYouthPromotedCount: CounterSchema,
  minClubSquadSize: CounterSchema,
  maxClubSquadSize: CounterSchema,
  minClubKeepers: CounterSchema,
  minClubBowlingCapable: CounterSchema,
  clubsWithRoleShortage: CounterSchema,
  meanAgeX10: CounterSchema,
  battingAbility: LifecycleAbilityBandSummarySchema,
  bowlingAbility: LifecycleAbilityBandSummarySchema,
  fieldingAbility: LifecycleAbilityBandSummarySchema,
  keepingAbility: LifecycleAbilityBandSummarySchema,
  roleCounts: z.strictObject({
    BATTER: CounterSchema,
    BOWLER: CounterSchema,
    ALLROUNDER: CounterSchema,
    KEEPER: CounterSchema,
  }),
  directiveSampleCheck: TrainingDirectiveSchema.optional(),
});

export type FictionalPlayerLifecycleModel = z.infer<typeof FictionalPlayerLifecycleModelSchema>;
export type PlayerTrainingExposureRecord = z.infer<typeof PlayerTrainingExposureRecordSchema>;
export type PlayerSkillDeltaSummary = z.infer<typeof PlayerSkillDeltaSummarySchema>;
export type PlayerSeasonDevelopmentReport = z.infer<typeof PlayerSeasonDevelopmentReportSchema>;
export type RetiredPlayerRecord = z.infer<typeof RetiredPlayerRecordSchema>;
export type YouthCeilingTier = z.infer<typeof YouthCeilingTierSchema>;
export type AcademyTrainingFocus = z.infer<typeof AcademyTrainingFocusSchema>;
export type YouthProspect = z.infer<typeof YouthProspectSchema>;
export type SeasonLifecycleTransitionRecordCore = z.infer<
  typeof SeasonLifecycleTransitionRecordCoreSchema
>;
export type SeasonLifecycleTransitionRecord = z.infer<typeof SeasonLifecycleTransitionRecordSchema>;
export type PlayerLifecycleSkillLedgerEntry = z.infer<
  typeof PlayerLifecycleSkillLedgerEntrySchema
>;
export type PlayerLifecycleStateCore = z.infer<typeof PlayerLifecycleStateCoreSchema>;
/** Lifecycle V1 only (worlds V2 and V3). */
export type PlayerLifecycleStateV1 = z.infer<typeof PlayerLifecycleStateSchema>;
export type PlayerLifecycleStateV2 = z.infer<typeof PlayerLifecycleStateV2Schema>;
/** Either lifecycle version; the simulation handles both with the same rules apart from pack retention. */
export type PlayerLifecycleState = PlayerLifecycleStateV1 | PlayerLifecycleStateV2;
/** Any lifecycle season state version (V2 selects the fixture policy; V3 adds the gameplay model; V4 changes the captain). */
export type LifecycleSeasonStateCore = z.infer<typeof LifecycleSeasonStateV1ToV4CoreSchema>;
export type LifecycleSeasonState = z.infer<typeof LifecycleSeasonStateV1ToV4Schema>;
export type LifecycleSeasonStateV1 = z.infer<typeof LifecycleSeasonStateSchema>;
export type LifecycleSeasonStateV2 = z.infer<typeof LifecycleSeasonStateV2Schema>;
export type LifecycleSeasonStateV3 = z.infer<typeof LifecycleSeasonStateV3Schema>;
export type LifecycleSeasonStateV4 = z.infer<typeof LifecycleSeasonStateV4Schema>;
/**
 * Any season state of any version. World states V2 to V5 hold only `ActivePersistentSeasonStateV1`, V6 only V2, V7
 * only a lifecycle season state V3, V23 only a lifecycle season state V4.
 */
export type ActivePersistentSeasonState = z.infer<typeof ActivePersistentSeasonStateV1ToV4Schema>;
export type ActivePersistentSeasonStateV1 = z.infer<typeof ActivePersistentSeasonStateSchema>;
export type ActivePersistentSeasonStateV2 = z.infer<typeof ActivePersistentSeasonStateV2Schema>;
export type CompletedLifecycleMatchEventArchiveCore = z.infer<
  typeof CompletedLifecycleMatchEventArchiveCoreSchema
>;
export type CompletedLifecycleMatchEventArchive = z.infer<
  typeof CompletedLifecycleMatchEventArchiveSchema
>;
export type CompletedLifecycleModelMatchEventArchiveCore = z.infer<typeof CompletedLifecycleModelMatchEventArchiveCoreSchema>;
export type CompletedLifecycleModelMatchEventArchive = z.infer<typeof CompletedLifecycleModelMatchEventArchiveSchema>;
export type PersistentWorldStateV2Core = z.infer<typeof PersistentWorldStateV2CoreSchema>;
export type PersistentWorldStateV2 = z.infer<typeof PersistentWorldStateV2Schema>;
export type PersistentWorldPortableV2Manifest = z.infer<
  typeof PersistentWorldPortableV2ManifestSchema
>;
export const LifecycleSquadTrainingConditionViewSchema = z.strictObject({
  teamId: IDSchema,
  date: z.iso.date(),
  players: z
    .array(SquadPlayerTrainingConditionViewSchema)
    .min(MIN_ACTIVE_TEAM_SQUAD_SIZE)
    .max(MAX_ACTIVE_TEAM_SQUAD_SIZE),
});

export type LifecycleAbilityBandSummary = z.infer<typeof LifecycleAbilityBandSummarySchema>;
export type LifecycleDiagnosticSeasonSnapshot = z.infer<
  typeof LifecycleDiagnosticSeasonSnapshotSchema
>;
export type LifecycleSquadTrainingConditionView = z.infer<
  typeof LifecycleSquadTrainingConditionViewSchema
>;
