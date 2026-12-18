import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { MAX_TIERED_RENEWAL_PLAYERS, PersistentWorldStateV14CoreSchema, TieredRenewalRecordV1Schema } from "./tiered-renewals.js";
import {
  MAX_TIERED_BONDS, MAX_TIERED_MORALE_PLAYERS, TIERED_MORALE_MAX, TIERED_MORALE_MIN, TieredBondSchema, TieredClubCaptainSchema, TieredRenewalEntryV2Schema,
  TieredRenewalRecordV2CoreSchema, TieredRenewalRecordV2Schema,
} from "./tiered-morale.js";
import { PersistentWorldPortableV17ManifestSchema, TieredNameLayerRefSchema } from "./tiered-name-layer.js";

/**
 * Plan step 8, stage 8B (docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md; owner items 154 to 165): personality traits in
 * the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - Five traits, each at level 0, 1 or 2 (item 154): temperament (Fiery, Even-tempered, Calm), ambition (Content, Keen,
 *   Ambitious), loyalty (Itchy feet, Steady, Loyal), leadership (Quiet presence, Team player, Natural leader) and
 *   sociability (Private, Easy-going, Sociable). A player's traits are stored as five digits in that order.
 * - `LC_TIERED_MORALE_STATE_V2` is morale state V1 with each player's traits, the latest trait change of each player
 *   within three seasons, the rules `LC_TIERED_MORALE_RULES_V2` (items 155 to 159) and reason codes V2 (V1's codes and
 *   four more: WANTS_HIGHER_TIER, LOOKED_AFTER, FELL_OUT and MADE_PEACE).
 * - `LC_TIERED_RENEWAL_RECORD_V3` is renewal record V2 whose entries also carry the player's loyalty: the chance of
 *   refusing is the refusal curve plus 4, 0 or -4 by loyalty, clamped to 1 to 40, drawn by `LC_TIERED_RENEWAL_REFUSAL_V3`.
 * - World state V17 (`LC_PERSISTENT_WORLD_STATE_V17_TRAITS`) is world state V15's fields with morale state V2 and a
 *   name layer reference that is null (the fictional names) or the pinned layer (item 161). A V15 career (null) and a
 *   V16 career (its layer) both reach it by the one-way upgrade at a season opening; a new three-tier career starts as
 *   V17. It plays and is stored as V15 is, with its own match-day version, stored opening version (V8) and export V18.
 */
export const TIERED_MORALE_STATE_V2_VERSION = "LC_TIERED_MORALE_STATE_V2" as const;
export const TIERED_MORALE_RULES_V2_VERSION = "LC_TIERED_MORALE_RULES_V2" as const;
/** The seeded trait draws (item 157 and 158): first appearance and change. */
export const TIERED_TRAIT_DRAW_VERSION = "LC_TIERED_TRAIT_V1" as const;
/** The seeded bond flip draws (item 159). */
export const TIERED_BOND_FLIP_DRAW_VERSION = "LC_TIERED_BOND_FLIP_V1" as const;
export const TIERED_RENEWAL_RECORD_V3_VERSION = "LC_TIERED_RENEWAL_RECORD_V3" as const;
export const TIERED_RENEWAL_REFUSAL_V3_VERSION = "LC_TIERED_RENEWAL_REFUSAL_V3" as const;
export const PERSISTENT_WORLD_STATE_V17_VERSION = "LC_PERSISTENT_WORLD_STATE_V17_TRAITS" as const;
export const PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V17_TRAITS_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V8_VERSION = "LC_TIERED_STORED_OPENING_V8" as const;
export const PERSISTENT_WORLD_PORTABLE_V18_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V18_WORLD_V17" as const;
/** The five traits in their stored order. */
export const TIERED_TRAIT_NAMES = ["TEMPERAMENT", "AMBITION", "LOYALTY", "LEADERSHIP", "SOCIABILITY"] as const;
/** How long a player's latest trait change is kept for the line on his page (design section 3.3). */
export const TIERED_TRAIT_CHANGE_KEPT_SEASONS = 3;

/** A player's five traits, each 0, 1 or 2, in the order of `TIERED_TRAIT_NAMES`. */
export const TieredTraitsSchema = z.string().regex(/^[0-2]{5}$/);

/** Reason codes V2: V1's 22 codes and the four of rules V2. */
export const TieredMoraleReasonV2Schema = z.enum([
  "NEUTRAL", "CLUB_WINNING", "CLUB_LOSING", "DROPPED", "GETTING_GAMES", "NOT_PICKED", "INTERNATIONAL", "CONTRACT_YEAR", "NEW_CONTRACT",
  "UNDERPAID", "NEW_CLUB", "PROMOTED", "RELEGATED", "CHAMPIONS", "MADE_CAPTAIN", "LOST_CAPTAINCY", "PLAYED_WITH_FRIEND", "WON_RIVALRY",
  "LOST_RIVALRY", "FRIEND_LEFT", "RIVAL_LEFT", "FRIEND_REUNITED", "WANTS_HIGHER_TIER", "LOOKED_AFTER", "FELL_OUT", "MADE_PEACE",
]);

const MoraleSchema = z.number().int().min(TIERED_MORALE_MIN).max(TIERED_MORALE_MAX);
const LevelSchema = z.number().int().min(0).max(2);

/**
 * One live player at the opening: morale state V1's six fields ([player id, morale (without the captaincy's effect),
 * seasons at his club, reason, the reason's points, the other player the reason names or null]) and his traits.
 */
export const TieredMoralePlayerV2Schema = z.tuple([
  IDSchema, MoraleSchema, CounterSchema.max(MAX_PERSISTENT_SEASONS), TieredMoraleReasonV2Schema, z.number().int().min(-200).max(200), IDSchema.nullable(), TieredTraitsSchema,
]);

/** The 11 change rules of design section 3.3 (item 158). */
export const TieredTraitChangeCodeSchema = z.enum([
  "TEMP_MATURES", "TEMP_CALMS", "AMB_FADES", "AMB_CONTENT", "AMB_RISES", "LOY_GROWS", "LOY_FALLS", "LEAD_CAPTAIN", "LEAD_SENIOR", "SOC_FRIENDS", "SOC_ALONE",
]);

/**
 * A player's latest trait change: [player id, trait (0 to 4, `TIERED_TRAIT_NAMES`), level before, level after, the
 * season whose opening it took effect at, the rule].
 */
export const TieredTraitChangeSchema = z.tuple([IDSchema, z.number().int().min(0).max(4), LevelSchema, LevelSchema, PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS), TieredTraitChangeCodeSchema]);

export const TieredMoraleStateV2CoreSchema = z.strictObject({
  moraleVersion: z.literal(TIERED_MORALE_STATE_V2_VERSION),
  rulesVersion: z.literal(TIERED_MORALE_RULES_V2_VERSION),
  /** The season this opening begins. */
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  /** Every live player (squads and free agents), by player id, with his traits. */
  players: z.array(TieredMoralePlayerV2Schema).max(MAX_TIERED_MORALE_PLAYERS),
  /** Each club's captain, by team id. */
  captains: z.array(TieredClubCaptainSchema).max(24),
  /** The named bonds, by the two player ids. */
  bonds: z.array(TieredBondSchema).max(MAX_TIERED_BONDS),
  /** Each live player's latest trait change within the last three seasons, by player id. */
  traitChanges: z.array(TieredTraitChangeSchema).max(MAX_TIERED_MORALE_PLAYERS),
});
/** `LC_TIERED_MORALE_STATE_V2`: morale, traits, captains and bonds at a season's opening, hash-sealed. */
export const TieredMoraleStateV2Schema = z.strictObject({ ...TieredMoraleStateV2CoreSchema.shape, moraleSha256: HashSchema });

/** An expiring player's renewal outcome (as V2's entry) with his loyalty, which moves his chance of refusing. */
export const TieredRenewalEntryV3Schema = TieredRenewalEntryV2Schema.extend({
  /** His loyalty when the refusal was drawn: 0 Itchy feet (+4), 1 Steady, 2 Loyal (-4). */
  loyalty: LevelSchema,
});

export const TieredRenewalRecordV3CoreSchema = TieredRenewalRecordV2CoreSchema.extend({
  renewalVersion: z.literal(TIERED_RENEWAL_RECORD_V3_VERSION),
  refusalVersion: z.literal(TIERED_RENEWAL_REFUSAL_V3_VERSION),
  players: z.array(TieredRenewalEntryV3Schema).max(MAX_TIERED_RENEWAL_PLAYERS),
});
/** `LC_TIERED_RENEWAL_RECORD_V3`: one season's renewals of the managed club under morale rules V2, hash-sealed. */
export const TieredRenewalRecordV3Schema = z.strictObject({ ...TieredRenewalRecordV3CoreSchema.shape, recordSha256: HashSchema });

/**
 * `LC_PERSISTENT_WORLD_STATE_V17_TRAITS` at a season opening: world state V14's fields with morale state V2 and the
 * optional name layer. The last renewals are V3 once a V17 season has ended, or V2 or V1 (or null) in the season an
 * older career was upgraded.
 */
export const PersistentWorldStateV17CoreSchema = PersistentWorldStateV14CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V17_VERSION),
  lastRenewals: z.discriminatedUnion("renewalVersion", [TieredRenewalRecordV1Schema, TieredRenewalRecordV2Schema, TieredRenewalRecordV3Schema]).nullable(),
  morale: TieredMoraleStateV2Schema,
  /** The name layer the career shows (item 161), or null for the fictional names. */
  nameLayer: TieredNameLayerRefSchema.nullable(),
});
export const PersistentWorldStateV17Schema = z.strictObject({ ...PersistentWorldStateV17CoreSchema.shape, stateSha256: HashSchema });

/** What a V17 match-day save's hash covers and its checkpoint stores, as for V15: the progress and the opening's hash. */
export const PersistentWorldStateV17MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV17MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV17MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V17 match-day save with its opening, as the game holds it and export V18 carries it. */
export const PersistentWorldStateV17MatchDaySchema = z.strictObject({ ...PersistentWorldStateV17MatchDayStoredSchema.shape, opening: PersistentWorldStateV17Schema });

/** `LC_TIERED_STORED_OPENING_V8`: a V17 opening as stored, as stored opening V6 holds a V15 opening. */
export const TieredStoredOpeningV8Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V8_VERSION),
  state: PersistentWorldStateV17Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V18_WORLD_V17`: export V17's layout and fields for a world state V17 career. */
export const PersistentWorldPortableV18ManifestSchema = PersistentWorldPortableV17ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V18_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V17_VERSION, PERSISTENT_WORLD_STATE_V17_MATCH_DAY_VERSION]),
});

export type TieredTraits = z.infer<typeof TieredTraitsSchema>;
export type TieredMoraleReasonV2 = z.infer<typeof TieredMoraleReasonV2Schema>;
export type TieredMoralePlayerV2 = z.infer<typeof TieredMoralePlayerV2Schema>;
export type TieredTraitChangeCode = z.infer<typeof TieredTraitChangeCodeSchema>;
export type TieredTraitChange = z.infer<typeof TieredTraitChangeSchema>;
export type TieredMoraleStateV2Core = z.infer<typeof TieredMoraleStateV2CoreSchema>;
export type TieredMoraleStateV2 = z.infer<typeof TieredMoraleStateV2Schema>;
export type TieredRenewalEntryV3 = z.infer<typeof TieredRenewalEntryV3Schema>;
export type TieredRenewalRecordV3Core = z.infer<typeof TieredRenewalRecordV3CoreSchema>;
export type TieredRenewalRecordV3 = z.infer<typeof TieredRenewalRecordV3Schema>;
export type PersistentWorldStateV17Core = z.infer<typeof PersistentWorldStateV17CoreSchema>;
export type PersistentWorldStateV17 = z.infer<typeof PersistentWorldStateV17Schema>;
export type PersistentWorldStateV17MatchDayCore = z.infer<typeof PersistentWorldStateV17MatchDayCoreSchema>;
export type PersistentWorldStateV17MatchDayStored = z.infer<typeof PersistentWorldStateV17MatchDayStoredSchema>;
export type PersistentWorldStateV17MatchDay = z.infer<typeof PersistentWorldStateV17MatchDaySchema>;
export type TieredStoredOpeningV8 = z.infer<typeof TieredStoredOpeningV8Schema>;
export type PersistentWorldPortableV18Manifest = z.infer<typeof PersistentWorldPortableV18ManifestSchema>;
