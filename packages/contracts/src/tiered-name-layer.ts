import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PersistentWorldPortableV16ManifestSchema, PersistentWorldStateV15CoreSchema } from "./tiered-morale.js";
import { TIERED_WORLD_PACK_ID, TIERED_WORLD_PLAYER_COUNT, TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";

/**
 * The optional name layer of the three-tier career (owner decisions of 17 December 2026). New versions only; every
 * earlier schema is unchanged.
 *
 * - `LC_TIERED_NAME_LAYER_V1` is a presentation layer over the fictional world `fictional-tiers-24-01`: for each club
 *   (`team-01` to `team-24`) a display name, its home ground's display name, its competition and gender and the captain
 *   its list names; for each starting player (`p001` to `p480`) a display name, competition, gender and contract status.
 *   The list's own ids (`CLB-01` to `CLB-24`, `PLR-001` to `PLR-480`) are display data only. The world pack, its pins and
 *   hashes, ratings, roles, nations and every engine path are untouched: the layer changes only what screens show.
 *   The layer `australian-domestic-names-24-01` holds altered names of real Australian domestic clubs and players, so it
 *   is not fictional; the default world stays fictional and the fictional-name check is not applied to the layer.
 * - The listed captain is information from the list only; the game's captain (stage 8A) is chosen as before.
 * - World state V16 (`LC_PERSISTENT_WORLD_STATE_V16_NAME_LAYER`) is world state V15 with a reference to the layer (id and
 *   canonical hash). It plays and is stored exactly as V15 is, with its own match-day version, stored opening version
 *   (V7) and export V17. Only a new career started with the layer is V16; no career is ever upgraded to it.
 */
export const TIERED_NAME_LAYER_VERSION = "LC_TIERED_NAME_LAYER_V1" as const;
export const TIERED_NAME_LAYER_ID = "australian-domestic-names-24-01" as const;
export const PERSISTENT_WORLD_STATE_V16_VERSION = "LC_PERSISTENT_WORLD_STATE_V16_NAME_LAYER" as const;
export const PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V16_NAME_LAYER_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V7_VERSION = "LC_TIERED_STORED_OPENING_V7" as const;
export const PERSISTENT_WORLD_PORTABLE_V17_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V17_WORLD_V16" as const;

const DisplayNameSchema = z.string().regex(/^[\s\S]{1,80}$/u);
const ListedIdSchema = z.string().regex(/^(CLB-\d{2}|PLR-\d{3})$/);

export const TieredNameLayerClubSchema = z.strictObject({
  teamId: IDSchema,
  listedClubId: ListedIdSchema,
  name: DisplayNameSchema,
  competition: z.enum(["Sheffield Shield", "Big Bash League", "Women's Big Bash League", "WNCL Expansion", "Australia Domestic Select"]),
  gender: z.enum(["Men", "Women"]),
  groundId: IDSchema,
  groundName: DisplayNameSchema,
  /** True when the list repeated this ground name and the layer added a qualifier to keep names unique. */
  groundNameModified: z.boolean(),
  /** The captain the list names, shown as information only; not the game's captain. */
  listedCaptain: DisplayNameSchema,
  /** The player the listed captain is in this layer, when the list names one of the club's own players. */
  listedCaptainPlayerId: IDSchema.nullable(),
});

export const TieredNameLayerPlayerSchema = z.strictObject({
  playerId: IDSchema,
  listedPlayerId: ListedIdSchema,
  listedClubId: ListedIdSchema,
  name: DisplayNameSchema,
  /** True when the list repeated this name and the layer changed it slightly to keep names unique. */
  nameModified: z.boolean(),
  competition: z.enum(["Sheffield Shield", "Big Bash League", "Women's Big Bash League", "WNCL Expansion", "Australia Domestic Select"]),
  gender: z.enum(["Men", "Women"]),
  contractStatus: z.string().regex(/^[\s\S]{1,40}$/u),
});

/** `LC_TIERED_NAME_LAYER_V1`: display names over the fictional three-tier world, bound to it by canonical hash. */
export const TieredNameLayerV1Schema = z.strictObject({
  nameLayerVersion: z.literal(TIERED_NAME_LAYER_VERSION),
  nameLayerId: z.literal(TIERED_NAME_LAYER_ID),
  worldPackId: z.literal(TIERED_WORLD_PACK_ID),
  worldCanonicalSha256: HashSchema,
  fictional: z.literal(false),
  description: z.string().min(1).max(400),
  clubs: z.array(TieredNameLayerClubSchema).length(TIERED_WORLD_TEAM_COUNT),
  players: z.array(TieredNameLayerPlayerSchema).length(TIERED_WORLD_PLAYER_COUNT),
});

/** The layer a world state V16 career shows, by id and canonical hash. */
export const TieredNameLayerRefSchema = z.strictObject({
  nameLayerId: z.literal(TIERED_NAME_LAYER_ID),
  nameLayerCanonicalSha256: HashSchema,
});

/** `LC_PERSISTENT_WORLD_STATE_V16_NAME_LAYER` at a season opening: world state V15's fields with the name layer. */
export const PersistentWorldStateV16CoreSchema = PersistentWorldStateV15CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V16_VERSION),
  nameLayer: TieredNameLayerRefSchema,
});
export const PersistentWorldStateV16Schema = z.strictObject({ ...PersistentWorldStateV16CoreSchema.shape, stateSha256: HashSchema });

/** What a V16 match-day save's hash covers and its checkpoint stores, as for V15: the progress and the opening's hash. */
export const PersistentWorldStateV16MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV16MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV16MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V16 match-day save with its opening, as the game holds it and export V17 carries it. */
export const PersistentWorldStateV16MatchDaySchema = z.strictObject({ ...PersistentWorldStateV16MatchDayStoredSchema.shape, opening: PersistentWorldStateV16Schema });

/** `LC_TIERED_STORED_OPENING_V7`: a V16 opening as stored, as stored opening V6 holds a V15 opening. */
export const TieredStoredOpeningV7Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V7_VERSION),
  state: PersistentWorldStateV16Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V17_WORLD_V16`: export V16's layout and fields for a world state V16 career. */
export const PersistentWorldPortableV17ManifestSchema = PersistentWorldPortableV16ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V17_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V16_VERSION, PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION]),
});

export type TieredNameLayerClub = z.infer<typeof TieredNameLayerClubSchema>;
export type TieredNameLayerPlayer = z.infer<typeof TieredNameLayerPlayerSchema>;
export type TieredNameLayerV1 = z.infer<typeof TieredNameLayerV1Schema>;
export type TieredNameLayerRef = z.infer<typeof TieredNameLayerRefSchema>;
export type PersistentWorldStateV16Core = z.infer<typeof PersistentWorldStateV16CoreSchema>;
export type PersistentWorldStateV16 = z.infer<typeof PersistentWorldStateV16Schema>;
export type PersistentWorldStateV16MatchDayCore = z.infer<typeof PersistentWorldStateV16MatchDayCoreSchema>;
export type PersistentWorldStateV16MatchDayStored = z.infer<typeof PersistentWorldStateV16MatchDayStoredSchema>;
export type PersistentWorldStateV16MatchDay = z.infer<typeof PersistentWorldStateV16MatchDaySchema>;
export type TieredStoredOpeningV7 = z.infer<typeof TieredStoredOpeningV7Schema>;
export type PersistentWorldPortableV17Manifest = z.infer<typeof PersistentWorldPortableV17ManifestSchema>;
