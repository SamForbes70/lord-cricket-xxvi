import { z } from "zod";
import { BowlingStyleSchema, HandSchema, HashSchema, IDSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import {
  PersistentWorldPortableV25ManifestSchema, PersistentWorldStateV24CoreSchema, PersistentWorldStateV24MatchDayCoreSchema,
} from "./tiered-captain-v3.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { PlayerLifecycleStateV4Schema } from "./tiered-world-edit.js";
import { TIERED_WORLD_PACK_ID } from "./tiered-world.js";

/**
 * Players whose abilities match their names, in new three-tier careers with the default names
 * (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md; owner items 310 and 311). New versions only; every earlier schema is
 * unchanged.
 *
 * - `LC_TIERED_ABILITIES_V1` is the list's data file: each listed player's role, hands, bowling type and ratings.
 * - `abilities` names the list a career started with, and the listed players the user's own edits kept out of it.
 * - `featuredPlayers` names the second star pack: up to nine players, and the place (player id) each took.
 * - World state V25 (`LC_PERSISTENT_WORLD_STATE_V25_ABILITIES`) is V24's fields, its captains included, with `abilities`
 *   and the wider `featuredPlayers`. Its match-day save is V24's beside the V25 opening; it is stored as stored opening
 *   V15 and exported as export V26. No career is upgraded to it.
 */
export const TIERED_ABILITIES_VERSION = "LC_TIERED_ABILITIES_V1" as const;
export const TIERED_ABILITIES_ID = "namesake-abilities-24-01" as const;
export const TIERED_FEATURED_PACK_V2_ID = "featured-tiers-24-02" as const;
export const PERSISTENT_WORLD_STATE_V25_VERSION = "LC_PERSISTENT_WORLD_STATE_V25_ABILITIES" as const;
export const PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V25_ABILITIES_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V15_VERSION = "LC_TIERED_STORED_OPENING_V15" as const;
export const PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V26_WORLD_V25" as const;

/**
 * The data file. A row is the player id, role, batting hand, bowling hand, bowling type (or null) and 42 ratings of two
 * digits each: T20, one-day and five-day, each in `ratingOrder`.
 */
export const TieredAbilitiesFileV1Schema = z.strictObject({
  abilitiesVersion: z.literal(TIERED_ABILITIES_VERSION),
  abilitiesId: z.literal(TIERED_ABILITIES_ID),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  description: z.string().min(1).max(400),
  ratingOrder: z.array(z.string().min(1).max(20)).length(14),
  players: z.array(z.tuple([
    IDSchema, z.enum(["BATTER", "BOWLER", "ALLROUNDER", "KEEPER"]), HandSchema, HandSchema, BowlingStyleSchema.nullable(), z.string().regex(/^[0-9]{84}$/),
  ])).min(1).max(480),
});

/** The abilities list a career started with. */
export const TieredAbilitiesRefSchema = z.strictObject({
  abilitiesId: z.literal(TIERED_ABILITIES_ID),
  abilitiesCanonicalSha256: HashSchema,
  /** Listed players the career's own edit set changed, who keep the user's version: sorted ids, each once. */
  leftOutPlayerIds: z.array(IDSchema).max(480),
});

/** The second star pack's players a career started with, and the place each took, in the pack's order. */
export const TieredFeaturedPlayersRefV2Schema = z.strictObject({
  featuredPackId: z.literal(TIERED_FEATURED_PACK_V2_ID),
  featuredPackCanonicalSha256: HashSchema,
  players: z.array(z.strictObject({ featuredId: IDSchema, playerId: IDSchema })).min(1).max(9),
});

/** `LC_PERSISTENT_WORLD_STATE_V25_ABILITIES` at a season opening. */
export const PersistentWorldStateV25CoreSchema = PersistentWorldStateV24CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V25_VERSION),
  abilities: TieredAbilitiesRefSchema.nullable(),
  featuredPlayers: TieredFeaturedPlayersRefV2Schema.nullable(),
});
export const PersistentWorldStateV25Schema = z.strictObject({ ...PersistentWorldStateV25CoreSchema.shape, stateSha256: HashSchema });

/** What a V25 match-day save's hash covers and its checkpoint stores: V24's fields under the V25 literal. */
export const PersistentWorldStateV25MatchDayCoreSchema = PersistentWorldStateV24MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION),
});
export const PersistentWorldStateV25MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV25MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V25 match-day save with its opening, as the game holds it and export V26 carries it. */
export const PersistentWorldStateV25MatchDaySchema = z.strictObject({ ...PersistentWorldStateV25MatchDayStoredSchema.shape, opening: PersistentWorldStateV25Schema });

/** `LC_TIERED_STORED_OPENING_V15`: a V25 opening as stored, as stored opening V14 holds a V24 opening. */
export const TieredStoredOpeningV15Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V15_VERSION),
  state: PersistentWorldStateV25Schema.extend({
    lifecycle: z.discriminatedUnion("lifecycleVersion", [
      PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
      PlayerLifecycleStateV4Schema.omit({ retiredPlayers: true }),
    ]),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V26_WORLD_V25`: export V25's layout and fields for a world state V25 career. */
export const PersistentWorldPortableV26ManifestSchema = PersistentWorldPortableV25ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V25_VERSION, PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION]),
});

export type TieredAbilitiesFileV1 = z.infer<typeof TieredAbilitiesFileV1Schema>;
export type TieredAbilitiesRef = z.infer<typeof TieredAbilitiesRefSchema>;
export type TieredFeaturedPlayersRefV2 = z.infer<typeof TieredFeaturedPlayersRefV2Schema>;
export type PersistentWorldStateV25Core = z.infer<typeof PersistentWorldStateV25CoreSchema>;
export type PersistentWorldStateV25 = z.infer<typeof PersistentWorldStateV25Schema>;
export type PersistentWorldStateV25MatchDayCore = z.infer<typeof PersistentWorldStateV25MatchDayCoreSchema>;
export type PersistentWorldStateV25MatchDayStored = z.infer<typeof PersistentWorldStateV25MatchDayStoredSchema>;
export type PersistentWorldStateV25MatchDay = z.infer<typeof PersistentWorldStateV25MatchDaySchema>;
export type TieredStoredOpeningV15 = z.infer<typeof TieredStoredOpeningV15Schema>;
export type PersistentWorldPortableV26Manifest = z.infer<typeof PersistentWorldPortableV26ManifestSchema>;
