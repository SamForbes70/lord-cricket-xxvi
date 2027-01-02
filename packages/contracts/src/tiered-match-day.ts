import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { CareerMatchDigestSchema } from "./match-digest.js";
import {
  PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION, PersistentWorldStateV8Lifecycle3Schema, PersistentWorldStateV9Schema,
} from "./tiered-persistence.js";
import { PersistentWorldPortableV9ManifestSchema } from "./tiered-world-state.js";
import {
  FIXTURES_PER_TIER, INTERNATIONAL_MATCHES_PER_SEASON, INTERNATIONAL_WINDOWS_PER_SEASON, InternationalCallUpsSchema, InternationalWindowIndexSchema,
  NATION_COUNT, NATIONAL_SQUAD_SIZE, NationIdSchema, T20InternationalMatchCompletionSchema, T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema, TIERED_SEASON_MATCHES,
  TIERED_WORLD_TEAM_COUNT, TieredCareerDayStateSchema, TierIdSchema,
} from "./tiered-world.js";
import type { PersistentWorldStateV10MatchDay } from "./tiered-season-history.js";
import type { PersistentWorldStateV11MatchDay } from "./tiered-scouting.js";
import type { PersistentWorldStateV12MatchDay } from "./tiered-auction.js";
import type { PersistentWorldStateV13MatchDay } from "./tiered-targeting.js";
import type { PersistentWorldStateV14MatchDay } from "./tiered-renewals.js";
import type { PersistentWorldStateV15MatchDay } from "./tiered-morale.js";
import type { PersistentWorldStateV16MatchDay } from "./tiered-name-layer.js";
import type { PersistentWorldStateV17MatchDay } from "./tiered-traits.js";
import type { PersistentWorldStateV18MatchDay } from "./tiered-press.js";
import type { PersistentWorldStateV19MatchDay } from "./tiered-world-edit.js";
import type { PersistentWorldStateV21MatchDay } from "./tiered-user-order.js";
import type { PersistentWorldStateV24MatchDay } from "./tiered-captain-v3.js";
import type { PersistentWorldStateV25MatchDay } from "./tiered-abilities.js";
import type { PersistentWorldStateV26MatchDay } from "./tiered-club-captain-v3.js";
import type { PersistentWorldStateV28MatchDay } from "./tiered-real-nations.js";
import type { PersistentWorldStateV27MatchDay } from "./tiered-reviews.js";
import type { PersistentWorldStateV22MatchDay } from "./tiered-names-v2.js";
import type { PersistentWorldStateV20MatchDay } from "./tiered-washouts.js";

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
/** Stage 4C: the season progress of a world state V9 match-day save (tier completions may be user-played). */
export const TIERED_SEASON_PROGRESS_V2_VERSION = "LC_TIERED_SEASON_PROGRESS_V2" as const;
export const PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V9_USER_MATCHES_MATCH_DAY" as const;
/** Stage 4C: export V10 holds any 24-club save, at a season opening or after a match day. */
export const PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V10_WORLD_V9" as const;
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

const AnyTierCompletions = z.array(z.discriminatedUnion("completionVersion", [T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema])).max(FIXTURES_PER_TIER);

/** `LC_TIERED_SEASON_PROGRESS_V2` (stage 4C): V1's fields with tier completions that may be user-played (V2). */
export const TieredSeasonProgressV2Schema = TieredSeasonProgressSchema.extend({
  progressVersion: z.literal(TIERED_SEASON_PROGRESS_V2_VERSION),
  tierCompletions: z.tuple([AnyTierCompletions, AnyTierCompletions, AnyTierCompletions]),
});

export const PersistentWorldStateV9MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION),
  opening: PersistentWorldStateV9Schema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});

/**
 * `LC_PERSISTENT_WORLD_STATE_V9_USER_MATCHES_MATCH_DAY` (stage 4C): a world state V9 career after a match day. The V8
 * match-day save's layout, holding a world state V9 opening and season progress V2.
 */
export const PersistentWorldStateV9MatchDaySchema = z.strictObject({
  ...PersistentWorldStateV9MatchDayCoreSchema.shape,
  stateSha256: HashSchema,
});

/**
 * `LC_PERSISTENT_WORLD_PORTABLE_V10_WORLD_V9` (stage 4C): export V9's layout and manifest fields for any 24-club save:
 * world state V8 with lifecycle V3 or V9, at a season opening or after a match day. `stateVersion` names the save's
 * state. A match-day save's kept archives of the season under way follow the finished seasons' in `match-events.ndjson`.
 */
export const PersistentWorldPortableV10ManifestSchema = PersistentWorldPortableV9ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V10_ARCHIVE_VERSION),
  stateVersion: z.enum([
    PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3_VERSION, PERSISTENT_WORLD_STATE_V8_MATCH_DAY_VERSION,
    PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION, PERSISTENT_WORLD_STATE_V9_MATCH_DAY_VERSION,
  ]),
});

export type NationalSquadRecord = z.infer<typeof NationalSquadSchema>;
export type ProtectionHitRecord = z.infer<typeof ProtectionHitSchema>;
export type MatchKeepRecordEntry = z.infer<typeof MatchKeepRecordSchema>;
export type TieredSeasonProgressRecord = z.infer<typeof TieredSeasonProgressSchema>;
export type PersistentWorldStateV8MatchDayCore = z.infer<typeof PersistentWorldStateV8MatchDayCoreSchema>;
export type PersistentWorldStateV8MatchDay = z.infer<typeof PersistentWorldStateV8MatchDaySchema>;
export type TieredSeasonProgressV2Record = z.infer<typeof TieredSeasonProgressV2Schema>;
export type PersistentWorldStateV9MatchDayCore = z.infer<typeof PersistentWorldStateV9MatchDayCoreSchema>;
export type PersistentWorldStateV9MatchDay = z.infer<typeof PersistentWorldStateV9MatchDaySchema>;
/** A match-day save: V8 (stage 4A), V9 (stage 4C), V10 (stage 5E, held with its opening) or V11 (stage 7A, likewise). */
export type TieredMatchDayState = PersistentWorldStateV8MatchDay | PersistentWorldStateV9MatchDay | PersistentWorldStateV10MatchDay | PersistentWorldStateV11MatchDay | PersistentWorldStateV12MatchDay |
  PersistentWorldStateV13MatchDay | PersistentWorldStateV14MatchDay | PersistentWorldStateV15MatchDay | PersistentWorldStateV16MatchDay | PersistentWorldStateV17MatchDay |
  PersistentWorldStateV18MatchDay | PersistentWorldStateV19MatchDay | PersistentWorldStateV20MatchDay | PersistentWorldStateV21MatchDay | PersistentWorldStateV22MatchDay | PersistentWorldStateV24MatchDay | PersistentWorldStateV25MatchDay | PersistentWorldStateV26MatchDay | PersistentWorldStateV27MatchDay | PersistentWorldStateV28MatchDay;
export type PersistentWorldPortableV10Manifest = z.infer<typeof PersistentWorldPortableV10ManifestSchema>;
