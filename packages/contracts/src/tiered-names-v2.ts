import { z } from "zod";
import { HashSchema, IDSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredNameLayerClubSchema, TieredNameLayerPlayerSchema, TieredNameLayerRefSchema } from "./tiered-name-layer.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import {
  PersistentWorldPortableV22ManifestSchema, PersistentWorldStateV21CoreSchema, PersistentWorldStateV21MatchDayCoreSchema,
} from "./tiered-user-order.js";
import { PlayerLifecycleStateV4Schema } from "./tiered-world-edit.js";
import { TIERED_WORLD_PACK_ID, TIERED_WORLD_PLAYER_COUNT, TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";

/**
 * Plan step 5, the default names of new three-tier careers (docs/pavilion/step5/TIER_NAMES_V2_BUILD.md; owner items 242 to
 * 248, 269 and 271 to 273). New versions only; every earlier schema is unchanged.
 *
 * - `LC_TIERED_NAME_LAYER_V2` is the second name layer over `fictional-tiers-24-01`: display names only, as V1 is, with
 *   its own id, competitions and gender, and the ordinary names shown for players created during a career
 *   (`createdNames`: a player is given one of a group's first names with one of the same group's surnames).
 * - `featuredPlayers` names the shipped pack of two star players a career started with, and which of them are in it.
 *   They are the only part of the choice that changes play, and the only players who may pass the usual rating limit.
 * - World state V22 (`LC_PERSISTENT_WORLD_STATE_V22_NAMES`) is V21's fields with a name layer reference of either layer
 *   (or null) and `featuredPlayers`. Its match-day save is V21's beside the V22 opening; it is stored as stored opening
 *   V13 and exported as export V23. No career is upgraded to it.
 */
export const TIERED_NAME_LAYER_V2_VERSION = "LC_TIERED_NAME_LAYER_V2" as const;
export const TIERED_NAME_LAYER_V2_ID = "australian-indian-names-24-02" as const;
export const TIERED_FEATURED_PACK_ID = "featured-tiers-24-01" as const;
export const PERSISTENT_WORLD_STATE_V22_VERSION = "LC_PERSISTENT_WORLD_STATE_V22_NAMES" as const;
export const PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V22_NAMES_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V13_VERSION = "LC_TIERED_STORED_OPENING_V13" as const;
export const PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V23_WORLD_V22" as const;

const CompetitionV2Schema = z.enum(["Sheffield Shield", "Big Bash League", "Australia Domestic Select", "Indian Premier League", "Men's Second XI"]);
const PartNameSchema = z.string().regex(/^\p{L}{2,20}$/u);

export const TieredNameLayerClubV2Schema = TieredNameLayerClubSchema.extend({ competition: CompetitionV2Schema, gender: z.literal("Men") });
export const TieredNameLayerPlayerV2Schema = TieredNameLayerPlayerSchema.extend({ competition: CompetitionV2Schema, gender: z.literal("Men") });

/** `LC_TIERED_NAME_LAYER_V2`: display names over the fictional three-tier world, bound to it by canonical hash. */
export const TieredNameLayerV2Schema = z.strictObject({
  nameLayerVersion: z.literal(TIERED_NAME_LAYER_V2_VERSION),
  nameLayerId: z.literal(TIERED_NAME_LAYER_V2_ID),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  fictional: z.literal(false),
  description: z.string().min(1).max(400),
  clubs: z.array(TieredNameLayerClubV2Schema).length(TIERED_WORLD_TEAM_COUNT),
  players: z.array(TieredNameLayerPlayerV2Schema).length(TIERED_WORLD_PLAYER_COUNT),
  createdNames: z.array(z.strictObject({
    /** The competitions whose clubs' academies use this group; a generated free agent is given a name from any group. */
    competitions: z.array(CompetitionV2Schema).min(1).max(5),
    given: z.array(PartNameSchema).min(1).max(400),
    family: z.array(PartNameSchema).min(1).max(400),
  })).min(1).max(8),
});

/** The second layer, by id and canonical hash. */
export const TieredNameLayerRefV2Schema = z.strictObject({ nameLayerId: z.literal(TIERED_NAME_LAYER_V2_ID), nameLayerCanonicalSha256: HashSchema });
/** The layer a world state V22 career shows: the first (carried from an older career) or the second. */
export const TieredAnyNameLayerRefSchema = z.discriminatedUnion("nameLayerId", [TieredNameLayerRefSchema, TieredNameLayerRefV2Schema]);

/** The star players a career started with: the pack by id and canonical hash, and the ids it placed, sorted. */
export const TieredFeaturedPlayersRefSchema = z.strictObject({
  featuredPackId: z.literal(TIERED_FEATURED_PACK_ID),
  featuredPackCanonicalSha256: HashSchema,
  /** Fewer than the pack's where the career's own edit set changed or replaced the player whose place a star takes. */
  playerIds: z.array(IDSchema).min(1).max(2),
});

/** `LC_PERSISTENT_WORLD_STATE_V22_NAMES` at a season opening. */
export const PersistentWorldStateV22CoreSchema = PersistentWorldStateV21CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V22_VERSION),
  nameLayer: TieredAnyNameLayerRefSchema.nullable(),
  featuredPlayers: TieredFeaturedPlayersRefSchema.nullable(),
});
export const PersistentWorldStateV22Schema = z.strictObject({ ...PersistentWorldStateV22CoreSchema.shape, stateSha256: HashSchema });

/** What a V22 match-day save's hash covers and its checkpoint stores: V21's fields under the V22 literal. */
export const PersistentWorldStateV22MatchDayCoreSchema = PersistentWorldStateV21MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION),
});
export const PersistentWorldStateV22MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV22MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V22 match-day save with its opening, as the game holds it and export V23 carries it. */
export const PersistentWorldStateV22MatchDaySchema = z.strictObject({ ...PersistentWorldStateV22MatchDayStoredSchema.shape, opening: PersistentWorldStateV22Schema });

/** `LC_TIERED_STORED_OPENING_V13`: a V22 opening as stored, as stored opening V12 holds a V21 opening. */
export const TieredStoredOpeningV13Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V13_VERSION),
  state: PersistentWorldStateV22Schema.extend({
    lifecycle: z.discriminatedUnion("lifecycleVersion", [
      PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
      PlayerLifecycleStateV4Schema.omit({ retiredPlayers: true }),
    ]),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V23_WORLD_V22`: export V22's layout and fields for a world state V22 career. */
export const PersistentWorldPortableV23ManifestSchema = PersistentWorldPortableV22ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V22_VERSION, PERSISTENT_WORLD_STATE_V22_MATCH_DAY_VERSION]),
});

export type TieredNameLayerV2 = z.infer<typeof TieredNameLayerV2Schema>;
export type TieredNameLayerRefV2 = z.infer<typeof TieredNameLayerRefV2Schema>;
export type TieredAnyNameLayerRef = z.infer<typeof TieredAnyNameLayerRefSchema>;
export type TieredFeaturedPlayersRef = z.infer<typeof TieredFeaturedPlayersRefSchema>;
export type PersistentWorldStateV22Core = z.infer<typeof PersistentWorldStateV22CoreSchema>;
export type PersistentWorldStateV22 = z.infer<typeof PersistentWorldStateV22Schema>;
export type PersistentWorldStateV22MatchDayCore = z.infer<typeof PersistentWorldStateV22MatchDayCoreSchema>;
export type PersistentWorldStateV22MatchDayStored = z.infer<typeof PersistentWorldStateV22MatchDayStoredSchema>;
export type PersistentWorldStateV22MatchDay = z.infer<typeof PersistentWorldStateV22MatchDaySchema>;
export type TieredStoredOpeningV13 = z.infer<typeof TieredStoredOpeningV13Schema>;
export type PersistentWorldPortableV23Manifest = z.infer<typeof PersistentWorldPortableV23ManifestSchema>;
