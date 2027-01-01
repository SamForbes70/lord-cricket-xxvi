import { z } from "zod";
import { CounterSchema, HashSchema, PositiveCounterSchema } from "./core.js";
import { CompletedLifecycleMatchEventArchiveCoreSchema } from "./player-lifecycle.js";
import { CALIBRATED_T20_06_MODEL_ID } from "./probability.js";
import { RosterT20MatchRequestV4Schema } from "./roster-t20-review.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { PersistentWorldPortableV27ManifestSchema, PersistentWorldStateV26CoreSchema, PersistentWorldStateV26MatchDayCoreSchema } from "./tiered-club-captain-v3.js";
import { TieredFeaturedPlayersRefV3Schema } from "./tiered-featured-v3.js";
import { TieredV27NameLayerRefSchema } from "./tiered-names-v3.js";
import { CompletedTierRecordV3Schema, CompletedTieredSeasonRecordV3CoreSchema, T20TierMatchCompletionV3Schema, TieredSeasonProgressV3Schema, TieredSeasonStateV3CoreSchema } from "./tiered-washouts.js";
import { CompletedInternationalMatchEventArchiveCoreSchema, FIXTURES_PER_TIER, T20TierMatchCompletionSchema, TierSeasonBlockSchema } from "./tiered-world.js";
import { tieredStoredOpeningState, tieredStoredSeasonHistory } from "./tiered-world-edit.js";

/**
 * Three-tier careers on the ball-choice bowling model with moments and umpire reviews (ADR 054; owner items 390, 392 to 395,
 * 398 and 401). New versions only; every earlier schema is unchanged and no career is upgraded.
 *
 * World state V27 (`LC_PERSISTENT_WORLD_STATE_V27_REVIEWS`) is V26 on the third star pack, with any of the three name layers, plus what the career's
 * one-moment-in-23 rule must remember. The version is the pin: every match, club or international, is played by `LC_T20_MATCH_ROSTER_V4` on
 * `calibrated-t20-06`, computer sides are captained by `LC_FIXTURE_CAPTAIN_V3` and answer reviews by
 * `LC_T20_REVIEW_CAPTAIN_V1`, and players tire by the balls they bowl. The season state, progress, record and kept
 * archives inside it have new versions because the old ones name the old model or cannot hold completion V4.
 */
export const PERSISTENT_WORLD_STATE_V27_VERSION = "LC_PERSISTENT_WORLD_STATE_V27_REVIEWS" as const;
export const PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V27_REVIEWS_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V17_VERSION = "LC_TIERED_STORED_OPENING_V17" as const;
export const PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V28_WORLD_V27" as const;
export const TIER_MATCH_COMPLETION_V4_VERSION = "LC_T20_TIER_MATCH_COMPLETION_V4" as const;
export const TIERED_SEASON_STATE_V4_VERSION = "LC_T20_TIERED_SEASON_STATE_V4" as const;
export const TIERED_SEASON_PROGRESS_V4_VERSION = "LC_TIERED_SEASON_PROGRESS_V4" as const;
export const COMPLETED_TIERED_SEASON_RECORD_V4_VERSION = "LC_COMPLETED_TIERED_SEASON_RECORD_V4" as const;
export const COMPLETED_TIERED_SEASON_RECORD_V4_ROW_SCOPE = "COMPLETED_TIERED_SEASON_RECORD_V4" as const;
export const TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION = "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V5_TIERED_REVIEWS" as const;
export const INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION = "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V6_INTERNATIONAL_REVIEWS" as const;

const BallLimitSchema = PositiveCounterSchema.max(120);
/** `LC_T20_TIER_MATCH_COMPLETION_V4`: a tier fixture played, by the computer or by the user, whose moment may have taken an over. */
export const T20TierMatchCompletionV4Schema = T20TierMatchCompletionSchema.extend({
  completionVersion: z.literal(TIER_MATCH_COMPLETION_V4_VERSION),
  source: z.enum(["OFFSCREEN", "USER_MATCH"]),
  /** The most legal balls each innings could have had, first innings first: 120, or fewer after an over was lost. */
  ballLimits: z.tuple([BallLimitSchema, BallLimitSchema]),
  /** The chasing side's target after its innings was shortened; null when it was not. */
  reworkedTarget: PositiveCounterSchema.nullable(),
});

const AnySeasonCompletionV4 = z.discriminatedUnion("completionVersion", [T20TierMatchCompletionV3Schema, T20TierMatchCompletionV4Schema]);
const SeasonCompletionsV4 = z.array(AnySeasonCompletionV4).max(FIXTURES_PER_TIER);

/** `LC_TIERED_SEASON_PROGRESS_V4`: V3's fields; every match played is a V4 completion. */
export const TieredSeasonProgressV4Schema = TieredSeasonProgressV3Schema.extend({
  progressVersion: z.literal(TIERED_SEASON_PROGRESS_V4_VERSION),
  tierCompletions: z.tuple([SeasonCompletionsV4, SeasonCompletionsV4, SeasonCompletionsV4]),
});

export const TierSeasonBlockV4Schema = TierSeasonBlockSchema.extend({ completedMatches: SeasonCompletionsV4 });
/** `LC_T20_TIERED_SEASON_STATE_V4`: V3's fields on `calibrated-t20-06`. A V27 career's every opening and finished season. */
export const TieredSeasonStateV4CoreSchema = TieredSeasonStateV3CoreSchema.extend({
  seasonStateVersion: z.literal(TIERED_SEASON_STATE_V4_VERSION),
  modelId: z.literal(CALIBRATED_T20_06_MODEL_ID),
  tiers: z.tuple([TierSeasonBlockV4Schema, TierSeasonBlockV4Schema, TierSeasonBlockV4Schema]),
});
export const TieredSeasonStateV4Schema = z.strictObject({ ...TieredSeasonStateV4CoreSchema.shape, stateSha256: HashSchema });

export const CompletedTierRecordV4Schema = CompletedTierRecordV3Schema.extend({ completedMatches: z.array(AnySeasonCompletionV4).length(FIXTURES_PER_TIER) });
export const CompletedTieredSeasonRecordV4CoreSchema = CompletedTieredSeasonRecordV3CoreSchema.extend({
  completedSeasonVersion: z.literal(COMPLETED_TIERED_SEASON_RECORD_V4_VERSION),
  tiers: z.tuple([CompletedTierRecordV4Schema, CompletedTierRecordV4Schema, CompletedTierRecordV4Schema]),
});
/** `LC_COMPLETED_TIERED_SEASON_RECORD_V4`: every season a V27 career finishes, in the row scope `COMPLETED_TIERED_SEASON_RECORD_V4`. */
export const CompletedTieredSeasonRecordV4Schema = z.strictObject({ ...CompletedTieredSeasonRecordV4CoreSchema.shape, recordSha256: HashSchema });

/** A kept club match: lifecycle archive V3's fields, with a preparation that names the set-up version, the model and the moment. */
export const CompletedTieredReviewsMatchEventArchiveCoreSchema = CompletedLifecycleMatchEventArchiveCoreSchema.extend({
  archiveVersion: z.literal(TIERED_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION),
  preparation: RosterT20MatchRequestV4Schema,
  modelId: z.literal(CALIBRATED_T20_06_MODEL_ID),
  modelHash: HashSchema,
});
export const CompletedTieredReviewsMatchEventArchiveSchema = z.strictObject({ ...CompletedTieredReviewsMatchEventArchiveCoreSchema.shape, archiveSha256: HashSchema });
/** A kept international, likewise from archive V4. */
export const CompletedInternationalReviewsMatchEventArchiveCoreSchema = CompletedInternationalMatchEventArchiveCoreSchema.extend({
  archiveVersion: z.literal(INTERNATIONAL_REVIEWS_MATCH_EVENT_ARCHIVE_VERSION),
  preparation: RosterT20MatchRequestV4Schema,
  modelId: z.literal(CALIBRATED_T20_06_MODEL_ID),
});
export const CompletedInternationalReviewsMatchEventArchiveSchema = z.strictObject({ ...CompletedInternationalReviewsMatchEventArchiveCoreSchema.shape, archiveSha256: HashSchema });

/** `LC_PERSISTENT_WORLD_STATE_V27_REVIEWS` at a season opening. */
export const PersistentWorldStateV27CoreSchema = PersistentWorldStateV26CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V27_VERSION),
  currentSeason: TieredSeasonStateV4Schema,
  /** Any of the three name layers, or none (owner request 22 added the third). */
  nameLayer: TieredV27NameLayerRefSchema.nullable(),
  /** The third star pack: the stars, the guests and the thirteen named cricketers (owner request 20). */
  featuredPlayers: TieredFeaturedPlayersRefV3Schema.nullable(),
  /** The managed club's league matches played, wash-outs left out, before this season. */
  matchesBefore: CounterSchema.max(MAX_PERSISTENT_SEASONS * 14),
  /** The block of 23 whose moment was put off by the last match before this season, or null. */
  owedBlock: CounterSchema.nullable(),
});
export const PersistentWorldStateV27Schema = z.strictObject({ ...PersistentWorldStateV27CoreSchema.shape, stateSha256: HashSchema });

export const PersistentWorldStateV27MatchDayCoreSchema = PersistentWorldStateV26MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION),
  progress: TieredSeasonProgressV4Schema,
});
export const PersistentWorldStateV27MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV27MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V27 match-day save with its opening, as the game holds it and export V28 carries it. */
export const PersistentWorldStateV27MatchDaySchema = z.strictObject({ ...PersistentWorldStateV27MatchDayStoredSchema.shape, opening: PersistentWorldStateV27Schema });

/** `LC_TIERED_STORED_OPENING_V17`: a V27 opening as stored, as stored opening V16 holds a V26 opening. */
export const TieredStoredOpeningV17Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V17_VERSION),
  state: PersistentWorldStateV27Schema.extend(tieredStoredOpeningState),
  seasonHistory: tieredStoredSeasonHistory,
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V28_WORLD_V27`: export V27's layout and fields for a world state V27 career. */
export const PersistentWorldPortableV28ManifestSchema = PersistentWorldPortableV27ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V27_VERSION, PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION]),
});

export type T20TierMatchCompletionV4 = z.infer<typeof T20TierMatchCompletionV4Schema>;
export type TieredSeasonProgressV4Record = z.infer<typeof TieredSeasonProgressV4Schema>;
export type TieredSeasonStateV4Core = z.infer<typeof TieredSeasonStateV4CoreSchema>;
export type TieredSeasonStateV4 = z.infer<typeof TieredSeasonStateV4Schema>;
export type CompletedTierRecordV4 = z.infer<typeof CompletedTierRecordV4Schema>;
export type CompletedTieredSeasonRecordV4 = z.infer<typeof CompletedTieredSeasonRecordV4Schema>;
export type CompletedTieredReviewsMatchEventArchive = z.infer<typeof CompletedTieredReviewsMatchEventArchiveSchema>;
export type CompletedInternationalReviewsMatchEventArchive = z.infer<typeof CompletedInternationalReviewsMatchEventArchiveSchema>;
export type PersistentWorldStateV27Core = z.infer<typeof PersistentWorldStateV27CoreSchema>;
export type PersistentWorldStateV27 = z.infer<typeof PersistentWorldStateV27Schema>;
export type PersistentWorldStateV27MatchDayCore = z.infer<typeof PersistentWorldStateV27MatchDayCoreSchema>;
export type PersistentWorldStateV27MatchDayStored = z.infer<typeof PersistentWorldStateV27MatchDayStoredSchema>;
export type PersistentWorldStateV27MatchDay = z.infer<typeof PersistentWorldStateV27MatchDaySchema>;
export type TieredStoredOpeningV17 = z.infer<typeof TieredStoredOpeningV17Schema>;
export type PersistentWorldPortableV28Manifest = z.infer<typeof PersistentWorldPortableV28ManifestSchema>;
