import { z } from "zod";
import { HashSchema, IDSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import {
  PersistentWorldPortableV20ManifestSchema, PersistentWorldStateV19CoreSchema, PersistentWorldStateV19MatchDayCoreSchema, PlayerLifecycleStateV4Schema,
} from "./tiered-world-edit.js";
import { CompletedTierRecordSchema, CompletedTieredSeasonRecordCoreSchema } from "./tiered-world-state.js";
import {
  FIXTURES_PER_TIER, T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema, TieredSeasonStateV2CoreSchema, TierIdSchema, TierSeasonBlockSchema,
} from "./tiered-world.js";

/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md; owner items 171 and 206): whole-fixture wash-outs
 * in the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - The weather config (`LC_TIERED_WEATHER_CONFIG_V1`) holds the fictional 5% chance and the forecast table. A world
 *   state names it by version and hash.
 * - Tier match completion V3 is a wash-out only: the fixture, the rules it was drawn under and the condition state
 *   around it. It has no elevens, scorecard, archive or digest. A played fixture stays V1 (computer) or V2 (user).
 * - Season progress V3, season state V3 and completed season record V3 are V2's fields with tier completions that may be
 *   V3. Record V3 also keeps the finished season's seed, so an import can draw each fixture again; no earlier format
 *   kept it.
 * - World state V20 (`LC_PERSISTENT_WORLD_STATE_V20_WASHOUTS`) is V19's fields plus `weather`. Its match-day save is V19's
 *   with progress V3; it is stored as stored opening V11 and exported as export V21.
 */
export const TIERED_WEATHER_CONFIG_VERSION = "LC_TIERED_WEATHER_CONFIG_V1" as const;
export const TIERED_WASHOUT_DRAW_VERSION = "LC_TIERED_WASHOUT_DRAW_V1" as const;
export const TIERED_WASHOUT_FORECAST_VERSION = "LC_TIERED_WASHOUT_FORECAST_V1" as const;
export const TIER_MATCH_COMPLETION_V3_VERSION = "LC_T20_TIER_MATCH_COMPLETION_V3" as const;
export const TIERED_SEASON_STATE_V3_VERSION = "LC_T20_TIERED_SEASON_STATE_V3" as const;
export const TIERED_SEASON_PROGRESS_V3_VERSION = "LC_TIERED_SEASON_PROGRESS_V3" as const;
export const COMPLETED_TIERED_SEASON_RECORD_V3_VERSION = "LC_COMPLETED_TIERED_SEASON_RECORD_V3" as const;
export const COMPLETED_TIERED_SEASON_RECORD_V3_ROW_SCOPE = "COMPLETED_TIERED_SEASON_RECORD_V3" as const;
export const PERSISTENT_WORLD_STATE_V20_VERSION = "LC_PERSISTENT_WORLD_STATE_V20_WASHOUTS" as const;
export const PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V20_WASHOUTS_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V11_VERSION = "LC_TIERED_STORED_OPENING_V11" as const;
export const PERSISTENT_WORLD_PORTABLE_V21_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V21_WORLD_V20" as const;

/** The forecast bands, from driest to wettest. */
export const TieredForecastBandSchema = z.enum(["FAIR", "UNSETTLED", "WET"]);
const BasisPointsSchema = z.number().int().min(0).max(10000);
/** One band's chance in basis points, for a fixture that will be washed out and for one that will not. */
export const TieredForecastBandRuleSchema = z.strictObject({ band: TieredForecastBandSchema, ifWashedOutBp: BasisPointsSchema, ifPlayedBp: BasisPointsSchema });

export const TieredWeatherConfigSchema = z.strictObject({
  configVersion: z.literal(TIERED_WEATHER_CONFIG_VERSION),
  drawVersion: z.literal(TIERED_WASHOUT_DRAW_VERSION),
  forecastVersion: z.literal(TIERED_WASHOUT_FORECAST_VERSION),
  /** The chance of a wash-out for each tier fixture, in basis points. Fictional. */
  washoutBp: BasisPointsSchema,
  /** FAIR, UNSETTLED, WET in that order; each column adds up to 10,000. */
  forecast: z.tuple([TieredForecastBandRuleSchema, TieredForecastBandRuleSchema, TieredForecastBandRuleSchema])
    .refine((rows) => rows.map((r) => r.band).join() === "FAIR,UNSETTLED,WET", "bands in order")
    .refine((rows) => rows.reduce((n, r) => n + r.ifWashedOutBp, 0) === 10000 && rows.reduce((n, r) => n + r.ifPlayedBp, 0) === 10000, "each column adds up to 10000"),
});

/** The weather rules a world state plays by: the config's version and the hash of its canonical JSON. */
export const TieredWeatherRefSchema = z.strictObject({ configVersion: z.literal(TIERED_WEATHER_CONFIG_VERSION), configSha256: HashSchema });

/** What a wash-out's `sourceCompletionSha256` covers: every other field of the completion. */
export const T20TierMatchCompletionV3CoreSchema = z.strictObject({
  completionVersion: z.literal(TIER_MATCH_COMPLETION_V3_VERSION),
  seasonId: IDSchema,
  scheduleSha256: HashSchema,
  fixtureId: IDSchema,
  matchId: IDSchema,
  fixtureOrdinal: T20TierMatchCompletionSchema.shape.fixtureOrdinal,
  roundNumber: T20TierMatchCompletionSchema.shape.roundNumber,
  matchDayDate: z.iso.date(),
  homeTeamId: IDSchema,
  awayTeamId: IDSchema,
  tierId: TierIdSchema,
  groundId: IDSchema,
  outcome: z.literal("ABANDONED_WITHOUT_A_BALL"),
  drawVersion: z.literal(TIERED_WASHOUT_DRAW_VERSION),
  weatherConfigVersion: z.literal(TIERED_WEATHER_CONFIG_VERSION),
  careerStateSha256Before: HashSchema,
  careerStateSha256After: HashSchema,
});
/** `LC_T20_TIER_MATCH_COMPLETION_V3`: a tier fixture abandoned without a ball. */
export const T20TierMatchCompletionV3Schema = z.strictObject({ ...T20TierMatchCompletionV3CoreSchema.shape, sourceCompletionSha256: HashSchema });

const AnySeasonCompletion = z.discriminatedUnion("completionVersion", [T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema, T20TierMatchCompletionV3Schema]);
const SeasonCompletions = z.array(AnySeasonCompletion).max(FIXTURES_PER_TIER);

/** `LC_TIERED_SEASON_PROGRESS_V3`: V2's fields; a wash-out's keep record has neither an archive nor a digest. */
export const TieredSeasonProgressV3Schema = TieredSeasonProgressV2Schema.extend({
  progressVersion: z.literal(TIERED_SEASON_PROGRESS_V3_VERSION),
  tierCompletions: z.tuple([SeasonCompletions, SeasonCompletions, SeasonCompletions]),
});

export const TierSeasonBlockV3Schema = TierSeasonBlockSchema.extend({ completedMatches: SeasonCompletions });

/**
 * `LC_T20_TIERED_SEASON_STATE_V3`: V2's fields with tier blocks that may hold wash-outs. Only a finished season with at
 * least one wash-out is sealed as V3 (its hash is the record's `finalSeasonStateSha256`); every opening stays V1.
 */
export const TieredSeasonStateV3CoreSchema = TieredSeasonStateV2CoreSchema.extend({
  seasonStateVersion: z.literal(TIERED_SEASON_STATE_V3_VERSION),
  tiers: z.tuple([TierSeasonBlockV3Schema, TierSeasonBlockV3Schema, TierSeasonBlockV3Schema]),
});
export const TieredSeasonStateV3Schema = z.strictObject({ ...TieredSeasonStateV3CoreSchema.shape, stateSha256: HashSchema });

export const CompletedTierRecordV3Schema = CompletedTierRecordSchema.extend({ completedMatches: z.array(AnySeasonCompletion).length(FIXTURES_PER_TIER) });
export const CompletedTieredSeasonRecordV3CoreSchema = CompletedTieredSeasonRecordCoreSchema.extend({
  completedSeasonVersion: z.literal(COMPLETED_TIERED_SEASON_RECORD_V3_VERSION),
  /** The season's seed, from which its schedules and each fixture's wash-out draw follow. */
  seasonSeed: z.string().min(1).max(256),
  tiers: z.tuple([CompletedTierRecordV3Schema, CompletedTierRecordV3Schema, CompletedTierRecordV3Schema]),
});
/**
 * `LC_COMPLETED_TIERED_SEASON_RECORD_V3`: written for every season a world state V20 finishes, in the row scope
 * `COMPLETED_TIERED_SEASON_RECORD_V3`. The seasons an upgraded career finished before keep their V2 rows.
 */
export const CompletedTieredSeasonRecordV3Schema = z.strictObject({ ...CompletedTieredSeasonRecordV3CoreSchema.shape, recordSha256: HashSchema });

/** `LC_PERSISTENT_WORLD_STATE_V20_WASHOUTS` at a season opening: world state V19's fields and the weather rules. */
export const PersistentWorldStateV20CoreSchema = PersistentWorldStateV19CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V20_VERSION),
  weather: TieredWeatherRefSchema,
});
export const PersistentWorldStateV20Schema = z.strictObject({ ...PersistentWorldStateV20CoreSchema.shape, stateSha256: HashSchema });

/** What a V20 match-day save's hash covers and its checkpoint stores: V19's fields with season progress V3. */
export const PersistentWorldStateV20MatchDayCoreSchema = PersistentWorldStateV19MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION),
  progress: TieredSeasonProgressV3Schema,
});
export const PersistentWorldStateV20MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV20MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V20 match-day save with its opening, as the game holds it and export V21 carries it. */
export const PersistentWorldStateV20MatchDaySchema = z.strictObject({ ...PersistentWorldStateV20MatchDayStoredSchema.shape, opening: PersistentWorldStateV20Schema });

/** `LC_TIERED_STORED_OPENING_V11`: a V20 opening as stored, as stored opening V10 holds a V19 opening. */
export const TieredStoredOpeningV11Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V11_VERSION),
  state: PersistentWorldStateV20Schema.extend({
    lifecycle: z.discriminatedUnion("lifecycleVersion", [
      PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
      PlayerLifecycleStateV4Schema.omit({ retiredPlayers: true }),
    ]),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V21_WORLD_V20`: export V20's layout and fields for a world state V20 career. */
export const PersistentWorldPortableV21ManifestSchema = PersistentWorldPortableV20ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V21_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V20_VERSION, PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION]),
});

export type TieredForecastBand = z.infer<typeof TieredForecastBandSchema>;
export type TieredWeatherConfig = z.infer<typeof TieredWeatherConfigSchema>;
export type TieredWeatherRef = z.infer<typeof TieredWeatherRefSchema>;
export type T20TierMatchCompletionV3 = z.infer<typeof T20TierMatchCompletionV3Schema>;
/** Any tier completion a season may hold: V1 (computer-run), V2 (user-played) or V3 (washed out, no cricket). */
export type TieredSeasonCompletion = z.infer<typeof AnySeasonCompletion>;
export type TieredSeasonProgressV3Record = z.infer<typeof TieredSeasonProgressV3Schema>;
export type TieredSeasonStateV3Core = z.infer<typeof TieredSeasonStateV3CoreSchema>;
export type TieredSeasonStateV3 = z.infer<typeof TieredSeasonStateV3Schema>;
export type CompletedTierRecordV3 = z.infer<typeof CompletedTierRecordV3Schema>;
export type CompletedTieredSeasonRecordV3 = z.infer<typeof CompletedTieredSeasonRecordV3Schema>;
export type PersistentWorldStateV20Core = z.infer<typeof PersistentWorldStateV20CoreSchema>;
export type PersistentWorldStateV20 = z.infer<typeof PersistentWorldStateV20Schema>;
export type PersistentWorldStateV20MatchDayCore = z.infer<typeof PersistentWorldStateV20MatchDayCoreSchema>;
export type PersistentWorldStateV20MatchDayStored = z.infer<typeof PersistentWorldStateV20MatchDayStoredSchema>;
export type PersistentWorldStateV20MatchDay = z.infer<typeof PersistentWorldStateV20MatchDaySchema>;
export type TieredStoredOpeningV11 = z.infer<typeof TieredStoredOpeningV11Schema>;
export type PersistentWorldPortableV21Manifest = z.infer<typeof PersistentWorldPortableV21ManifestSchema>;

/** Whether a completion is a fixture that was played (it has elevens and a scorecard), not a wash-out. */
export function tierFixturePlayed<T extends { completionVersion: string }>(completion: T): completion is Exclude<T, { completionVersion: typeof TIER_MATCH_COMPLETION_V3_VERSION }> {
  return completion.completionVersion !== TIER_MATCH_COMPLETION_V3_VERSION;
}
