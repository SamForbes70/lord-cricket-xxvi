import { z } from "zod";
import { HashSchema } from "./core.js";
import { PersistentWorldPortableV26ManifestSchema, PersistentWorldStateV25CoreSchema, PersistentWorldStateV25MatchDayCoreSchema } from "./tiered-abilities.js";
import { tieredStoredOpeningState, tieredStoredSeasonHistory } from "./tiered-world-edit.js";

/**
 * Three-tier club fixtures the computer plays alone under fixture captain V3 (docs/pavilion/step13/TIERED_CAPTAIN_SEASONS.md;
 * owner items 351 and 352). New versions only; every earlier schema is unchanged.
 *
 * World state V26 (`LC_PERSISTENT_WORLD_STATE_V26_CLUB_CAPTAIN`) has exactly V25's fields. The version is the pin: its
 * club fixtures, like its internationals, are captained by `LC_FIXTURE_CAPTAIN_V3`. Its match-day save is V25's beside
 * the V26 opening; it is stored as stored opening V16 and exported as export V27. No career is upgraded to it.
 */
export const PERSISTENT_WORLD_STATE_V26_VERSION = "LC_PERSISTENT_WORLD_STATE_V26_CLUB_CAPTAIN" as const;
export const PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V26_CLUB_CAPTAIN_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V16_VERSION = "LC_TIERED_STORED_OPENING_V16" as const;
export const PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V27_WORLD_V26" as const;

/** `LC_PERSISTENT_WORLD_STATE_V26_CLUB_CAPTAIN` at a season opening. */
export const PersistentWorldStateV26CoreSchema = PersistentWorldStateV25CoreSchema.extend({ worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V26_VERSION) });
export const PersistentWorldStateV26Schema = z.strictObject({ ...PersistentWorldStateV26CoreSchema.shape, stateSha256: HashSchema });

/** What a V26 match-day save's hash covers and its checkpoint stores: V25's fields under the V26 literal. */
export const PersistentWorldStateV26MatchDayCoreSchema = PersistentWorldStateV25MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION),
});
export const PersistentWorldStateV26MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV26MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V26 match-day save with its opening, as the game holds it and export V27 carries it. */
export const PersistentWorldStateV26MatchDaySchema = z.strictObject({ ...PersistentWorldStateV26MatchDayStoredSchema.shape, opening: PersistentWorldStateV26Schema });

/** `LC_TIERED_STORED_OPENING_V16`: a V26 opening as stored, as stored opening V15 holds a V25 opening. */
export const TieredStoredOpeningV16Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V16_VERSION),
  state: PersistentWorldStateV26Schema.extend(tieredStoredOpeningState),
  seasonHistory: tieredStoredSeasonHistory,
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V27_WORLD_V26`: export V26's layout and fields for a world state V26 career. */
export const PersistentWorldPortableV27ManifestSchema = PersistentWorldPortableV26ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION]),
});

export type PersistentWorldStateV26Core = z.infer<typeof PersistentWorldStateV26CoreSchema>;
export type PersistentWorldStateV26 = z.infer<typeof PersistentWorldStateV26Schema>;
export type PersistentWorldStateV26MatchDayCore = z.infer<typeof PersistentWorldStateV26MatchDayCoreSchema>;
export type PersistentWorldStateV26MatchDayStored = z.infer<typeof PersistentWorldStateV26MatchDayStoredSchema>;
export type PersistentWorldStateV26MatchDay = z.infer<typeof PersistentWorldStateV26MatchDaySchema>;
export type TieredStoredOpeningV16 = z.infer<typeof TieredStoredOpeningV16Schema>;
export type PersistentWorldPortableV27Manifest = z.infer<typeof PersistentWorldPortableV27ManifestSchema>;
