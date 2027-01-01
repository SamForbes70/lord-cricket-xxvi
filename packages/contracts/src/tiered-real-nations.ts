import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { PersistentWorldPortableV28ManifestSchema, PersistentWorldStateV27CoreSchema, PersistentWorldStateV27MatchDayCoreSchema, TieredSeasonProgressV4Schema, TieredSeasonStateV4CoreSchema } from "./tiered-reviews.js";
import { NationalSquadSchema } from "./tiered-match-day.js";
import { TieredNameLayerRefV3Schema } from "./tiered-names-v3.js";
import {
  InternationalCallUpEntrySchema, InternationalCallUpsCoreSchema, InternationalFixtureSchema, InternationalT20CalendarCoreSchema, INTERNATIONAL_MATCHES_PER_SEASON,
  INTERNATIONAL_WINDOWS_PER_SEASON, NATION_COUNT, NationIdSchema, NationSchema, TIERED_WORLD_PACK_ID, TIERED_WORLD_PLAYER_COUNT, TIERED_WORLD_TEAM_COUNT,
  type InternationalCallUps, type InternationalT20Calendar, type NationPack,
} from "./tiered-world.js";
import { tieredStoredOpeningState, tieredStoredSeasonHistory } from "./tiered-world-edit.js";

/**
 * Real nations (owner decisions 274 and 275; docs/pavilion/step13/REAL_NATIONS.md). New versions only: no earlier schema is
 * touched and no career is upgraded.
 *
 * World state V28 (`LC_PERSISTENT_WORLD_STATE_V28_REAL_NATIONS`) is V27 with the default names, whose internationals are played
 * between the eight nations of `LC_NATION_PACK_V2`. It adds one field, `nations`: the pack by hash and the nations ranking at the
 * end of each finished season. The players who belong to no club are not saved: they follow from the pack and the career's seed.
 */
export const REAL_NATION_PACK_ID = "real-nations-08-01" as const;
export const NATION_PACK_V2_VERSION = "LC_NATION_PACK_V2" as const;
export const INTERNATIONAL_T20_CALENDAR_V2_VERSION = "LC_INTERNATIONAL_T20_CALENDAR_V2" as const;
export const INTERNATIONAL_CALL_UPS_V2_VERSION = "LC_INTERNATIONAL_CALL_UPS_V2" as const;
export const TIERED_SEASON_STATE_V5_VERSION = "LC_T20_TIERED_SEASON_STATE_V5" as const;
export const TIERED_SEASON_PROGRESS_V5_VERSION = "LC_TIERED_SEASON_PROGRESS_V5" as const;
export const PERSISTENT_WORLD_STATE_V28_VERSION = "LC_PERSISTENT_WORLD_STATE_V28_REAL_NATIONS" as const;
export const PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V28_REAL_NATIONS_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V18_VERSION = "LC_TIERED_STORED_OPENING_V18" as const;
export const PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V29_WORLD_V28" as const;
/** The squad of 13 and one place for a player aged 18 to 21. */
export const REAL_NATION_SQUAD_SIZE = 14 as const;

const NameSchema = z.string().regex(/^[\s\S]{1,80}$/u);
const NamePartSchema = z.string().regex(/^[A-Z][A-Za-z' -]{1,30}$/);

/** A nation: its real name, two plain colours, the shape of its own emblem, and what the game starts it with. */
export const RealNationSchema = NationSchema.extend({
  /** The emblem's drawing in the web app. Each is the game's own; none follows a board's badge. */
  emblem: z.enum(["FEATHER", "OAK", "SUN", "WAVE", "BAOBAB", "PEAK", "SHELL", "BOAT"]),
  startingPoints: PositiveCounterSchema.max(5000),
  /** The players at clubs with this nation as a career starts: new free agents lean to a nation that has fallen below it. */
  startingClubPlayers: CounterSchema.max(TIERED_WORLD_PLAYER_COUNT),
  /** The average a home-based player's main ratings are drawn about. */
  homeLevel: z.number().int().min(40).max(75),
  /** The clubs whose home grounds stage its matches, in turn. Empty for a nation without clubs, which has `venues`. */
  hostClubTeamIds: z.array(IDSchema).max(TIERED_WORLD_TEAM_COUNT),
  /** Three grounds away from any club: a plain city name over the boundaries and pitch of one of the world's own grounds. Empty for a nation with clubs. */
  venues: z.array(z.strictObject({ groundId: IDSchema, name: NameSchema, basedOnGroundId: IDSchema })).max(3),
  /** Names for this nation's invented players. No pair of them was found in the cricket register the check used. */
  given: z.array(NamePartSchema).min(20).max(60),
  family: z.array(NamePartSchema).min(20).max(60),
});

/** `LC_NATION_PACK_V2`: eight real nations over the three-tier world and the third name layer, bound to both by hash. */
export const NationPackV2Schema = z.strictObject({
  nationPackVersion: z.literal(NATION_PACK_V2_VERSION),
  nationPackId: z.literal(REAL_NATION_PACK_ID),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  nameLayerCanonicalSha256: HashSchema,
  rankingSource: z.strictObject({ published: z.iso.date(), url: z.url() }),
  nations: z.array(RealNationSchema).length(NATION_COUNT),
  clubHomeNation: z.record(IDSchema, NationIdSchema),
  /** Each starting player's nation, but for those in `outside`. */
  nationality: z.record(IDSchema, NationIdSchema),
  /** Players of a country that is not one of the eight. They are never given another nation. */
  outside: z.record(IDSchema, NameSchema),
  /** Players whose nation the list does not mark outright, and which rule gave it. */
  unmarked: z.record(IDSchema, z.enum(["BBL_CAPTAIN", "BBL_REPLACEMENT", "IPL_CAPTAIN"])),
  /** The nation of each star, guest and named cricketer, by `featuredId`: the owner shared them among the eight. */
  featuredNationality: z.record(IDSchema, NationIdSchema),
});
export const NationPackV2RefSchema = z.strictObject({ nationPackId: z.literal(REAL_NATION_PACK_ID), nationPackCanonicalSha256: HashSchema });

// ----- The ranking ------------------------------------------------------------------------------------------------

/** The nations in ranking order, first place first, with their points. */
export const NationRankingSchema = z.array(z.strictObject({ nationId: NationIdSchema, points: z.number().int().min(-10_000).max(20_000) })).length(NATION_COUNT);
/** World state V28's `nations`: the pack, and the ranking at the end of each finished season. */
export const TieredCareerNationsSchema = z.strictObject({ pack: NationPackV2RefSchema, seasonRankings: z.array(NationRankingSchema).max(MAX_PERSISTENT_SEASONS - 1) });

// ----- Calendar, call-ups and squads --------------------------------------------------------------------------------

export const InternationalFixtureV2Schema = InternationalFixtureSchema.extend({ /** Null at a ground that is no club's. */ hostClubTeamId: IDSchema.nullable() });
/** `LC_INTERNATIONAL_T20_CALENDAR_V2`: V1's fields on pack V2, with the ranking the second window was drawn from. */
export const InternationalT20CalendarV2CoreSchema = InternationalT20CalendarCoreSchema.extend({
  calendarVersion: z.literal(INTERNATIONAL_T20_CALENDAR_V2_VERSION),
  nationPackId: z.literal(REAL_NATION_PACK_ID),
  openingRanking: NationRankingSchema,
  fixtures: z.array(InternationalFixtureV2Schema).length(INTERNATIONAL_MATCHES_PER_SEASON),
});
export const InternationalT20CalendarV2Schema = z.strictObject({ ...InternationalT20CalendarV2CoreSchema.shape, calendarSha256: HashSchema });

/** `LC_INTERNATIONAL_CALL_UPS_V2`: V1's fields with room for squads of 14. Only players at clubs are in it. */
export const InternationalCallUpsV2CoreSchema = InternationalCallUpsCoreSchema.extend({
  callUpsVersion: z.literal(INTERNATIONAL_CALL_UPS_V2_VERSION),
  entries: z.array(InternationalCallUpEntrySchema).max(REAL_NATION_SQUAD_SIZE * NATION_COUNT * INTERNATIONAL_WINDOWS_PER_SEASON),
});
export const InternationalCallUpsV2Schema = z.strictObject({ ...InternationalCallUpsV2CoreSchema.shape, callUpsSha256: HashSchema });

/** A squad of up to 14, with the player who took the junior place, if one did. */
export const NationalSquadV2Schema = NationalSquadSchema.extend({ playerIds: z.array(IDSchema).min(11).max(REAL_NATION_SQUAD_SIZE), juniorId: IDSchema.nullable() });

// ----- Season, world state, stored opening and export ---------------------------------------------------------------

export const TieredSeasonStateV5CoreSchema = TieredSeasonStateV4CoreSchema.extend({
  seasonStateVersion: z.literal(TIERED_SEASON_STATE_V5_VERSION),
  calendar: InternationalT20CalendarV2Schema,
  callUps: InternationalCallUpsV2Schema,
});
export const TieredSeasonStateV5Schema = z.strictObject({ ...TieredSeasonStateV5CoreSchema.shape, stateSha256: HashSchema });

export const TieredSeasonProgressV5Schema = TieredSeasonProgressV4Schema.extend({
  progressVersion: z.literal(TIERED_SEASON_PROGRESS_V5_VERSION),
  callUps: InternationalCallUpsV2Schema,
  squads: z.array(NationalSquadV2Schema).max(NATION_COUNT * INTERNATIONAL_WINDOWS_PER_SEASON),
});

export const PersistentWorldStateV28CoreSchema = PersistentWorldStateV27CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V28_VERSION),
  currentSeason: TieredSeasonStateV5Schema,
  /** The pack gives nations to the players of this layer, so a V28 career always shows it. */
  nameLayer: TieredNameLayerRefV3Schema,
  nations: TieredCareerNationsSchema,
});
export const PersistentWorldStateV28Schema = z.strictObject({ ...PersistentWorldStateV28CoreSchema.shape, stateSha256: HashSchema });

export const PersistentWorldStateV28MatchDayCoreSchema = PersistentWorldStateV27MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION),
  progress: TieredSeasonProgressV5Schema,
});
export const PersistentWorldStateV28MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV28MatchDayCoreSchema.shape, stateSha256: HashSchema });
export const PersistentWorldStateV28MatchDaySchema = z.strictObject({ ...PersistentWorldStateV28MatchDayStoredSchema.shape, opening: PersistentWorldStateV28Schema });

/** `LC_TIERED_STORED_OPENING_V18`: a V28 opening as stored, as stored opening V17 holds a V27 opening. */
export const TieredStoredOpeningV18Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V18_VERSION),
  state: PersistentWorldStateV28Schema.extend(tieredStoredOpeningState),
  seasonHistory: tieredStoredSeasonHistory,
});
/** `LC_PERSISTENT_WORLD_PORTABLE_V29_WORLD_V28`: export V28's layout and fields for a world state V28 career. */
export const PersistentWorldPortableV29ManifestSchema = PersistentWorldPortableV28ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V28_VERSION, PERSISTENT_WORLD_STATE_V28_MATCH_DAY_VERSION]),
});

/** What any three-tier career may hold: the invented nations of every version to V27, or the real ones of V28. */
export type AnyNationPack = NationPack | NationPackV2;
export type AnyInternationalT20Calendar = InternationalT20Calendar | InternationalT20CalendarV2;
export type AnyInternationalCallUps = InternationalCallUps | InternationalCallUpsV2;

export type RealNation = z.infer<typeof RealNationSchema>;
export type NationPackV2 = z.infer<typeof NationPackV2Schema>;
export type NationRanking = z.infer<typeof NationRankingSchema>;
export type TieredCareerNations = z.infer<typeof TieredCareerNationsSchema>;
export type InternationalT20CalendarV2 = z.infer<typeof InternationalT20CalendarV2Schema>;
export type InternationalCallUpsV2 = z.infer<typeof InternationalCallUpsV2Schema>;
export type NationalSquadV2Record = z.infer<typeof NationalSquadV2Schema>;
export type TieredSeasonStateV5 = z.infer<typeof TieredSeasonStateV5Schema>;
export type TieredSeasonProgressV5Record = z.infer<typeof TieredSeasonProgressV5Schema>;
export type PersistentWorldStateV28 = z.infer<typeof PersistentWorldStateV28Schema>;
export type PersistentWorldStateV28MatchDayCore = z.infer<typeof PersistentWorldStateV28MatchDayCoreSchema>;
export type PersistentWorldStateV28MatchDayStored = z.infer<typeof PersistentWorldStateV28MatchDayStoredSchema>;
export type PersistentWorldStateV28MatchDay = z.infer<typeof PersistentWorldStateV28MatchDaySchema>;
export type TieredStoredOpeningV18 = z.infer<typeof TieredStoredOpeningV18Schema>;
export type PersistentWorldPortableV29Manifest = z.infer<typeof PersistentWorldPortableV29ManifestSchema>;
export type InternationalFixtureV2 = z.infer<typeof InternationalFixtureV2Schema>;
