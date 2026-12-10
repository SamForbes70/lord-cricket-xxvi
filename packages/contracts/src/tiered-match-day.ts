import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { CareerMatchDigestSchema } from "./match-digest.js";
import { PersistentWorldStateV8Lifecycle3Schema } from "./tiered-persistence.js";
import {
  FIXTURES_PER_TIER, INTERNATIONAL_MATCHES_PER_SEASON, INTERNATIONAL_WINDOWS_PER_SEASON, InternationalCallUpsSchema, InternationalWindowIndexSchema,
  NATION_COUNT, NATIONAL_SQUAD_SIZE, NationIdSchema, T20InternationalMatchCompletionSchema, T20TierMatchCompletionSchema, TIERED_SEASON_MATCHES,
  TIERED_WORLD_TEAM_COUNT, TieredCareerDayStateSchema, TierIdSchema,
} from "./tiered-world.js";

/**
 * Plan step 5, stage 4A (docs/pavilion/step5/STAGE4A_PLAY_AND_SAVING.md; owner decision 31 of 10 December 2026): the
 * 24-club career saved at each match day, not only at a season's opening.
 *
 * `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3` (stage 3C) accepts a season's opening only, and its reader refuses a
 * season under way (`MID_SEASON_STATE_NOT_SUPPORTED`). A schema is never widened, so a season under way is a new
 * version beside it, `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_MATCH_DAY`:
 *
 * - `opening` is the season's opening state, exactly as committed at the season boundary (world state V8 with
 *   lifecycle V3, with its own hash). Nothing in it changes during the season: the lifecycle and the economy move only
 *   at the rollover, and the season's schedules, calendar and seed are fixed at the opening.
 * - `progress` (`LC_TIERED_SEASON_PROGRESS_V1`) is the season after its last played match day: the condition state at
 *   the end of that day, the call-ups and squads named so far, every completion in play order, the digests written for
 *   the matches that keep no archive, a keep record for each match, and the fewest players each club had available.
 *   The kept archives are rows, written at the match day's commit, as at the season's end.
 * - `revision` counts commits, so it is above the opening's revision.
 *
 * At the rollover the career returns to world state V8 with lifecycle V3 (the next season's opening). An export V9
 * holds only that opening state; a match-day state is not exported (stage 4A deviation and owner question).
 */
export const PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_MATCH_DAY" as const;
export const TIERED_SEASON_PROGRESS_VERSION = "LC_TIERED_SEASON_PROGRESS_V1" as const;
/** A season's last day is 39 days after its first (round 14); a little room above it. */
export const MAX_TIERED_SEASON_DAY_OFFSET = 60 as const;
/** The most players the protection rule can pass over in a season: every player of the world, in each window. */
export const MAX_TIERED_PROTECTION_HITS_PER_SEASON = 2 * 500 * INTERNATIONAL_WINDOWS_PER_SEASON;

/** A national squad as named for a window (the simulation's `NationalSquad`). */
export const NationalSquadSchema = z.strictObject({
  nationId: NationIdSchema,
  windowIndex: InternationalWindowIndexSchema,
  playerIds: z.array(IDSchema).min(11).max(NATIONAL_SQUAD_SIZE),
  keeperCoverId: IDSchema.nullable(),
  bowlerCoverId: IDSchema.nullable(),
  /** Present only when the fuller search named the squad (owner decision 25, layer 2). */
  fullerSearch: z.strictObject({ elevensTried: PositiveCounterSchema }).optional(),
});

/** A player the club-protection rule passed over (the simulation's `ProtectionHit`). */
export const ProtectionHitSchema = z.strictObject({
  windowIndex: InternationalWindowIndexSchema,
  nationId: NationIdSchema,
  playerId: IDSchema,
  clubTeamId: IDSchema,
  reason: z.enum(["MIN_AVAILABLE_PLAYERS", "NO_AVAILABLE_KEEPER", "MIN_BOWLING_CAPABLE"]),
  stage: z.enum(["ELEVEN", "KEEPER_COVER", "BOWLER_COVER"]),
});

/** Whether a played match keeps its full archive (the keep rule), and whether its digest was written instead. */
export const MatchKeepRecordSchema = z.strictObject({
  fixtureId: IDSchema,
  kind: z.enum(["CLUB", "INTERNATIONAL"]),
  tierId: TierIdSchema.nullable(),
  keepsArchive: z.boolean(),
  digestWritten: z.boolean(),
});

export const TieredSeasonProgressSchema = z.strictObject({
  progressVersion: z.literal(TIERED_SEASON_PROGRESS_VERSION),
  seasonId: IDSchema,
  /** The last day whose matches are all played (a match day). */
  lastPlayedDate: z.iso.date(),
  /** Days from the season's first day to `lastPlayedDate`. */
  dayOffset: CounterSchema.max(MAX_TIERED_SEASON_DAY_OFFSET),
  /** The condition state at the end of `lastPlayedDate`, before the day advances. */
  careerState: TieredCareerDayStateSchema,
  callUps: InternationalCallUpsSchema,
  squads: z.array(NationalSquadSchema).max(NATION_COUNT * INTERNATIONAL_WINDOWS_PER_SEASON),
  protectionHits: z.array(ProtectionHitSchema).max(MAX_TIERED_PROTECTION_HITS_PER_SEASON),
  /** Each tier's completions, in play order. */
  tierCompletions: z.tuple([
    z.array(T20TierMatchCompletionSchema).max(FIXTURES_PER_TIER),
    z.array(T20TierMatchCompletionSchema).max(FIXTURES_PER_TIER),
    z.array(T20TierMatchCompletionSchema).max(FIXTURES_PER_TIER),
  ]),
  internationalCompletions: z.array(T20InternationalMatchCompletionSchema).max(INTERNATIONAL_MATCHES_PER_SEASON),
  /** The digests of the matches that keep no archive, in play order. */
  digests: z.array(CareerMatchDigestSchema).max(TIERED_SEASON_MATCHES),
  keepRecords: z.array(MatchKeepRecordSchema).max(TIERED_SEASON_MATCHES),
  minimumAvailableByClub: z.record(IDSchema, CounterSchema.max(100)).refine((r) => Object.keys(r).length <= TIERED_WORLD_TEAM_COUNT, "at most 24 clubs"),
});

export const PersistentWorldStateV8MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION),
  /** The season's opening state as committed at the season boundary. */
  opening: PersistentWorldStateV8Lifecycle3Schema,
  progress: TieredSeasonProgressSchema,
  revision: CounterSchema,
});

export const PersistentWorldStateV8MatchDaySchema = z.strictObject({
  ...PersistentWorldStateV8MatchDayCoreSchema.shape,
  stateSha256: HashSchema,
});

export type NationalSquadRecord = z.infer<typeof NationalSquadSchema>;
export type ProtectionHitRecord = z.infer<typeof ProtectionHitSchema>;
export type MatchKeepRecordEntry = z.infer<typeof MatchKeepRecordSchema>;
export type TieredSeasonProgressRecord = z.infer<typeof TieredSeasonProgressSchema>;
export type PersistentWorldStateV8MatchDayCore = z.infer<typeof PersistentWorldStateV8MatchDayCoreSchema>;
export type PersistentWorldStateV8MatchDay = z.infer<typeof PersistentWorldStateV8MatchDaySchema>;
