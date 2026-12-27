import { z } from "zod";
import { HashSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { PersistentWorldPortableV23ManifestSchema, PersistentWorldStateV22CoreSchema, PersistentWorldStateV22MatchDayCoreSchema } from "./tiered-names-v2.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { PlayerLifecycleStateV4Schema } from "./tiered-world-edit.js";

/**
 * Three-tier internationals under fixture captain V3 (docs/pavilion/step12/T20_CAREER_TEMPO.md section 5; owner item 283).
 * New versions only; every earlier schema is unchanged.
 *
 * World state V24 (`LC_PERSISTENT_WORLD_STATE_V24_INTERNATIONAL_CAPTAIN`) has exactly V22's fields. The version is the
 * pin: its internationals are captained by `LC_FIXTURE_CAPTAIN_V3`, its club fixtures by `LC_FIXTURE_CAPTAIN_V2` as in
 * every earlier version. Its match-day save is V22's beside the V24 opening; it is stored as stored opening V14 and
 * exported as export V25. No career is upgraded to it. (World state V23 and export V24 belong to the eight-team career.)
 */
export const PERSISTENT_WORLD_STATE_V24_VERSION = "LC_PERSISTENT_WORLD_STATE_V24_INTERNATIONAL_CAPTAIN" as const;
export const PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V24_INTERNATIONAL_CAPTAIN_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V14_VERSION = "LC_TIERED_STORED_OPENING_V14" as const;
export const PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V25_WORLD_V24" as const;

/** `LC_PERSISTENT_WORLD_STATE_V24_INTERNATIONAL_CAPTAIN` at a season opening. */
export const PersistentWorldStateV24CoreSchema = PersistentWorldStateV22CoreSchema.extend({ worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V24_VERSION) });
export const PersistentWorldStateV24Schema = z.strictObject({ ...PersistentWorldStateV24CoreSchema.shape, stateSha256: HashSchema });

/** What a V24 match-day save's hash covers and its checkpoint stores: V22's fields under the V24 literal. */
export const PersistentWorldStateV24MatchDayCoreSchema = PersistentWorldStateV22MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION),
});
export const PersistentWorldStateV24MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV24MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V24 match-day save with its opening, as the game holds it and export V25 carries it. */
export const PersistentWorldStateV24MatchDaySchema = z.strictObject({ ...PersistentWorldStateV24MatchDayStoredSchema.shape, opening: PersistentWorldStateV24Schema });

/** `LC_TIERED_STORED_OPENING_V14`: a V24 opening as stored, as stored opening V13 holds a V22 opening. */
export const TieredStoredOpeningV14Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V14_VERSION),
  state: PersistentWorldStateV24Schema.extend({
    lifecycle: z.discriminatedUnion("lifecycleVersion", [
      PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
      PlayerLifecycleStateV4Schema.omit({ retiredPlayers: true }),
    ]),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V25_WORLD_V24`: export V23's layout and fields for a world state V24 career. */
export const PersistentWorldPortableV25ManifestSchema = PersistentWorldPortableV23ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V24_VERSION, PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION]),
});

export type PersistentWorldStateV24Core = z.infer<typeof PersistentWorldStateV24CoreSchema>;
export type PersistentWorldStateV24 = z.infer<typeof PersistentWorldStateV24Schema>;
export type PersistentWorldStateV24MatchDayCore = z.infer<typeof PersistentWorldStateV24MatchDayCoreSchema>;
export type PersistentWorldStateV24MatchDayStored = z.infer<typeof PersistentWorldStateV24MatchDayStoredSchema>;
export type PersistentWorldStateV24MatchDay = z.infer<typeof PersistentWorldStateV24MatchDaySchema>;
export type TieredStoredOpeningV14 = z.infer<typeof TieredStoredOpeningV14Schema>;
export type PersistentWorldPortableV25Manifest = z.infer<typeof PersistentWorldPortableV25ManifestSchema>;
