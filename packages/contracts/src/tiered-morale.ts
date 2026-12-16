import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import {
  MAX_TIERED_RENEWAL_PLAYERS, MAX_TIERED_RENEWAL_TERM, PersistentWorldPortableV15ManifestSchema, PersistentWorldStateV14CoreSchema, TieredRenewalOutcomeSchema, TieredRenewalRecordV1Schema,
} from "./tiered-renewals.js";

/**
 * Plan step 8, stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md; owner items 119 to 137): morale, club captains and
 * named friends and rivals in the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - `LC_TIERED_MORALE_STATE_V1` is every live player's morale at a season's opening (0 to 100, 50 neutral, item 128),
 *   his seasons at his club, the reason his morale stands where it does, each club's captain (item 130) and the named
 *   friendships and rivalries (item 131). A player's stored morale leaves out the captaincy's effect: that follows from
 *   the captains (`captainId` and the captain before him), so naming a captain at the opening changes only the captain.
 *   During the season morale follows from the opening and the matches played, so nothing more is saved per match day.
 * - `LC_TIERED_RENEWAL_RECORD_V2` is the renewal record V1 with each expiring player's morale and his chance of refusing
 *   (item 133: the refusal curve, drawn by `LC_TIERED_RENEWAL_REFUSAL_V2`).
 * - World state V15 (`LC_PERSISTENT_WORLD_STATE_V15_MORALE`) is world state V14 with the morale state. It plays and is
 *   stored as V14 is, with its own match-day version, stored opening version (V6) and export V16. A V14 career becomes
 *   V15 only by the one-way upgrade at a season opening (item 135).
 */
export const TIERED_MORALE_STATE_VERSION = "LC_TIERED_MORALE_STATE_V1" as const;
export const TIERED_MORALE_RULES_VERSION = "LC_TIERED_MORALE_RULES_V1" as const;
export const TIERED_RENEWAL_RECORD_V2_VERSION = "LC_TIERED_RENEWAL_RECORD_V2" as const;
export const TIERED_RENEWAL_REFUSAL_V2_VERSION = "LC_TIERED_RENEWAL_REFUSAL_V2" as const;
export const SEASON_XI_MORALE_V3_POLICY_ID = "LC_SEASON_XI_MORALE_V3" as const;
export const TIER_USER_XI_V2_POLICY_ID = "LC_TIER_USER_XI_V2" as const;
export const PERSISTENT_WORLD_STATE_V15_VERSION = "LC_PERSISTENT_WORLD_STATE_V15_MORALE" as const;
export const PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V15_MORALE_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V6_VERSION = "LC_TIERED_STORED_OPENING_V6" as const;
export const PERSISTENT_WORLD_PORTABLE_V16_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V16_WORLD_V15" as const;
/** Item 128: the morale scale. */
export const TIERED_MORALE_MIN = 0;
export const TIERED_MORALE_MAX = 100;
export const TIERED_MORALE_NEUTRAL = 50;
/** The most live players a world holds (24 squads of at most 22 and the free agents), with room. */
export const MAX_TIERED_MORALE_PLAYERS = 4000;
/** Item 131 (variant B2): at most two friends and one rival a player. */
export const MAX_TIERED_FRIENDS = 2;
export const MAX_TIERED_RIVALS = 1;
export const MAX_TIERED_BONDS = MAX_TIERED_MORALE_PLAYERS;

/**
 * Why a player's morale stands where it does: the driver that moved it most (the reason line of item 136). The codes
 * are the drivers of items 129 to 131, and NEUTRAL when nothing has moved it.
 */
export const TieredMoraleReasonSchema = z.enum([
  "NEUTRAL", "CLUB_WINNING", "CLUB_LOSING", "DROPPED", "GETTING_GAMES", "NOT_PICKED", "INTERNATIONAL", "CONTRACT_YEAR", "NEW_CONTRACT",
  "UNDERPAID", "NEW_CLUB", "PROMOTED", "RELEGATED", "CHAMPIONS", "MADE_CAPTAIN", "LOST_CAPTAINCY", "PLAYED_WITH_FRIEND", "WON_RIVALRY",
  "LOST_RIVALRY", "FRIEND_LEFT", "RIVAL_LEFT", "FRIEND_REUNITED",
]);

const MoraleSchema = z.number().int().min(TIERED_MORALE_MIN).max(TIERED_MORALE_MAX);

/**
 * One live player at the opening: [player id, morale (without the captaincy's effect), seasons at his club (0 for a
 * free agent), reason, the reason's points, the other player the reason names (a friend or rival) or null].
 */
export const TieredMoralePlayerSchema = z.tuple([
  IDSchema, MoraleSchema, CounterSchema.max(MAX_PERSISTENT_SEASONS), TieredMoraleReasonSchema, z.number().int().min(-200).max(200), IDSchema.nullable(),
]);

/**
 * One club's captain: [team id, captain, the captain of the season before or null]. With a captain before him who is
 * someone else, the new captain is made (+5) and the old one, if still at the club, stripped (-6). Null (the first
 * captain of a career or of an upgraded career) has no effect.
 */
export const TieredClubCaptainSchema = z.tuple([IDSchema, IDSchema, IDSchema.nullable()]);

export const TieredBondKindSchema = z.enum(["FRIEND", "RIVAL"]);
/** One named bond: [lower player id, higher player id, kind, the season it formed, seasons the two have been apart]. */
export const TieredBondSchema = z.tuple([IDSchema, IDSchema, TieredBondKindSchema, PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS), CounterSchema.max(MAX_PERSISTENT_SEASONS)]);

export const TieredMoraleStateV1CoreSchema = z.strictObject({
  moraleVersion: z.literal(TIERED_MORALE_STATE_VERSION),
  rulesVersion: z.literal(TIERED_MORALE_RULES_VERSION),
  /** The season this opening begins. */
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  /** Every live player (squads and free agents), by player id. */
  players: z.array(TieredMoralePlayerSchema).max(MAX_TIERED_MORALE_PLAYERS),
  /** Each club's captain, by team id. */
  captains: z.array(TieredClubCaptainSchema).max(24),
  /** The named bonds, by the two player ids. */
  bonds: z.array(TieredBondSchema).max(MAX_TIERED_BONDS),
});
/** `LC_TIERED_MORALE_STATE_V1`: morale, captains and bonds at a season's opening, hash-sealed. */
export const TieredMoraleStateV1Schema = z.strictObject({ ...TieredMoraleStateV1CoreSchema.shape, moraleSha256: HashSchema });

/** An expiring player's renewal outcome (as V1's entry) with his morale and chance of refusing when it was drawn. */
export const TieredRenewalEntryV2Schema = z.strictObject({
  playerId: IDSchema,
  outcome: TieredRenewalOutcomeSchema,
  termSeasons: CounterSchema.max(MAX_TIERED_RENEWAL_TERM),
  askingWageK: CounterSchema.max(100000),
  /** His morale when the refusal was drawn (after the season's titles, moves and team-mates; item 133). */
  morale: MoraleSchema,
  /** His chance of refusing a renewal, per cent, by the refusal curve (item 133). */
  refusalPercent: CounterSchema.max(100),
});

export const TieredRenewalRecordV2CoreSchema = z.strictObject({
  renewalVersion: z.literal(TIERED_RENEWAL_RECORD_V2_VERSION),
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  managedTeamId: IDSchema,
  ceilingPercent: PositiveCounterSchema.max(100),
  squadMax: PositiveCounterSchema.max(40),
  /** The draw the refusals were decided by. */
  refusalVersion: z.literal(TIERED_RENEWAL_REFUSAL_V2_VERSION),
  players: z.array(TieredRenewalEntryV2Schema).max(MAX_TIERED_RENEWAL_PLAYERS),
});
/** `LC_TIERED_RENEWAL_RECORD_V2`: one season's renewals of the managed club under the morale rules, hash-sealed. */
export const TieredRenewalRecordV2Schema = z.strictObject({ ...TieredRenewalRecordV2CoreSchema.shape, recordSha256: HashSchema });

/**
 * `LC_PERSISTENT_WORLD_STATE_V15_MORALE` at a season opening: world state V14's fields with the morale state. The last
 * renewals are V2 once a V15 season has ended, or V1 (or null) in the season a V14 career was upgraded.
 */
export const PersistentWorldStateV15CoreSchema = PersistentWorldStateV14CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V15_VERSION),
  lastRenewals: z.discriminatedUnion("renewalVersion", [TieredRenewalRecordV1Schema, TieredRenewalRecordV2Schema]).nullable(),
  morale: TieredMoraleStateV1Schema,
});
export const PersistentWorldStateV15Schema = z.strictObject({ ...PersistentWorldStateV15CoreSchema.shape, stateSha256: HashSchema });

/** What a V15 match-day save's hash covers and its checkpoint stores, as for V14: the progress and the opening's hash. */
export const PersistentWorldStateV15MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV15MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV15MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V15 match-day save with its opening, as the game holds it and export V16 carries it. */
export const PersistentWorldStateV15MatchDaySchema = z.strictObject({ ...PersistentWorldStateV15MatchDayStoredSchema.shape, opening: PersistentWorldStateV15Schema });

/** `LC_TIERED_STORED_OPENING_V6`: a V15 opening as stored, as stored opening V5 holds a V14 opening. */
export const TieredStoredOpeningV6Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V6_VERSION),
  state: PersistentWorldStateV15Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V16_WORLD_V15`: export V15's layout and fields for a world state V15 career. */
export const PersistentWorldPortableV16ManifestSchema = PersistentWorldPortableV15ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V16_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V15_VERSION, PERSISTENT_WORLD_STATE_V15_MATCH_DAY_VERSION]),
});

export type TieredMoraleReason = z.infer<typeof TieredMoraleReasonSchema>;
export type TieredMoralePlayer = z.infer<typeof TieredMoralePlayerSchema>;
export type TieredClubCaptain = z.infer<typeof TieredClubCaptainSchema>;
export type TieredBondKind = z.infer<typeof TieredBondKindSchema>;
export type TieredBond = z.infer<typeof TieredBondSchema>;
export type TieredMoraleStateV1Core = z.infer<typeof TieredMoraleStateV1CoreSchema>;
export type TieredMoraleStateV1 = z.infer<typeof TieredMoraleStateV1Schema>;
export type TieredRenewalEntryV2 = z.infer<typeof TieredRenewalEntryV2Schema>;
export type TieredRenewalRecordV2Core = z.infer<typeof TieredRenewalRecordV2CoreSchema>;
export type TieredRenewalRecordV2 = z.infer<typeof TieredRenewalRecordV2Schema>;
export type PersistentWorldStateV15Core = z.infer<typeof PersistentWorldStateV15CoreSchema>;
export type PersistentWorldStateV15 = z.infer<typeof PersistentWorldStateV15Schema>;
export type PersistentWorldStateV15MatchDayCore = z.infer<typeof PersistentWorldStateV15MatchDayCoreSchema>;
export type PersistentWorldStateV15MatchDayStored = z.infer<typeof PersistentWorldStateV15MatchDayStoredSchema>;
export type PersistentWorldStateV15MatchDay = z.infer<typeof PersistentWorldStateV15MatchDaySchema>;
export type TieredStoredOpeningV6 = z.infer<typeof TieredStoredOpeningV6Schema>;
export type PersistentWorldPortableV16Manifest = z.infer<typeof PersistentWorldPortableV16ManifestSchema>;
