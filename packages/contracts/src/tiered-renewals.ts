import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PersistentWorldPortableV14ManifestSchema, PersistentWorldStateV13CoreSchema } from "./tiered-targeting.js";

/**
 * Plan step 7, stage 7F (docs/pavilion/step7/STAGE7F_RENEWALS.md; owner items 107 to 114 of 16 December 2026): the
 * managed club's own contract renewals in the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - At each season's end, before the auction, the user decides for each of the managed club's players whose contract
 *   ends: keep him for 1, 2 or 3 seasons at his asking wage, or let him go (items 107 and 108). A player left undecided
 *   is renewed or not by the computer clubs' rule (item 110). A kept player may refuse, a flat seeded chance (item 112).
 * - Each season's renewals are recorded (`LC_TIERED_RENEWAL_RECORD_V1`): the rules they ran under and, for every
 *   expiring player of the managed club, what was decided and what came of it, hash-sealed.
 * - World state V14 (`LC_PERSISTENT_WORLD_STATE_V14_RENEWALS`) is world state V13 with the record of the last renewals
 *   (none at the first season, or until the first season end of a career upgraded from V13). It plays and is stored as
 *   V13 is, with its own match-day version, stored opening version (V5) and export V15.
 * - Renewals under way are kept beside the save (`LC_TIERED_RENEWAL_PROGRESS_V1`), as the auction's are, bound to the
 *   finished season's save. They are not exported.
 */
export const TIERED_RENEWAL_RECORD_VERSION = "LC_TIERED_RENEWAL_RECORD_V1" as const;
export const TIERED_RENEWAL_PROGRESS_VERSION = "LC_TIERED_RENEWAL_PROGRESS_V1" as const;
export const PERSISTENT_WORLD_STATE_V14_VERSION = "LC_PERSISTENT_WORLD_STATE_V14_RENEWALS" as const;
export const PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V14_RENEWALS_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V5_VERSION = "LC_TIERED_STORED_OPENING_V5" as const;
export const PERSISTENT_WORLD_PORTABLE_V15_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V15_WORLD_V14" as const;
/** Item 112: a kept player refuses with this flat chance (per cent), by a seeded draw. */
export const TIERED_RENEWAL_REFUSAL_PERCENT = 10;
/** Item 108: a kept player's new contract runs for 1, 2 or 3 seasons. */
export const MAX_TIERED_RENEWAL_TERM = 3;
/** The most expiring players one club can have (a squad is at most 22; room is left). */
export const MAX_TIERED_RENEWAL_PLAYERS = 40;

/** One decision: [player id, term]. Term 0 lets the player go; 1 to 3 keeps him for that many seasons. Undecided players are left out. */
export const TieredRenewalDecisionSchema = z.tuple([IDSchema, z.number().int().min(0).max(MAX_TIERED_RENEWAL_TERM)]);

/**
 * What came of an expiring player: kept and signed (RENEWED), kept but refused (REFUSED), let go (RELEASED), or, left
 * undecided, renewed or not by the computer clubs' rule (COMPUTER_RENEWED, COMPUTER_RELEASED).
 */
export const TieredRenewalOutcomeSchema = z.enum(["RENEWED", "REFUSED", "RELEASED", "COMPUTER_RENEWED", "COMPUTER_RELEASED"]);

export const TieredRenewalEntrySchema = z.strictObject({
  playerId: IDSchema,
  outcome: TieredRenewalOutcomeSchema,
  /** The new contract's term in seasons; 0 when no contract was signed. */
  termSeasons: CounterSchema.max(MAX_TIERED_RENEWAL_TERM),
  /** The player's asking wage (thousands a season), the wage of any contract signed. */
  askingWageK: CounterSchema.max(100000),
});

export const TieredRenewalRecordV1CoreSchema = z.strictObject({
  renewalVersion: z.literal(TIERED_RENEWAL_RECORD_VERSION),
  /** The season the renewed contracts start in (the season this opening begins). */
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  managedTeamId: IDSchema,
  /** The rules the user's renewals ran under (items 111 and 112). */
  ceilingPercent: PositiveCounterSchema.max(100),
  squadMax: PositiveCounterSchema.max(40),
  refusalPercent: CounterSchema.max(100),
  /** Every expiring player of the managed club, by player id. */
  players: z.array(TieredRenewalEntrySchema).max(MAX_TIERED_RENEWAL_PLAYERS),
});
/** `LC_TIERED_RENEWAL_RECORD_V1`: one season's renewals of the managed club, hash-sealed. */
export const TieredRenewalRecordV1Schema = z.strictObject({ ...TieredRenewalRecordV1CoreSchema.shape, recordSha256: HashSchema });

/** `LC_TIERED_RENEWAL_PROGRESS_V1`: renewals under way, stored beside the finished season's save (not exported). */
export const TieredRenewalProgressV1Schema = z.strictObject({
  progressVersion: z.literal(TIERED_RENEWAL_PROGRESS_VERSION),
  saveId: IDSchema,
  /** The finished season's save the renewals follow: its hash and revision. */
  stateSha256: HashSchema,
  revision: CounterSchema,
  decisions: z.array(TieredRenewalDecisionSchema).max(MAX_TIERED_RENEWAL_PLAYERS),
  /** True once the user has confirmed; the decisions are then fixed and the auction may start. */
  confirmed: z.boolean(),
});

/** `LC_PERSISTENT_WORLD_STATE_V14_RENEWALS` at a season opening: world state V13's fields with the last renewals. */
export const PersistentWorldStateV14CoreSchema = PersistentWorldStateV13CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V14_VERSION),
  /** The renewals that formed this season's squad; null before the first V14 season end, or with no managed club. */
  lastRenewals: TieredRenewalRecordV1Schema.nullable(),
});
export const PersistentWorldStateV14Schema = z.strictObject({ ...PersistentWorldStateV14CoreSchema.shape, stateSha256: HashSchema });

/** What a V14 match-day save's hash covers and its checkpoint stores, as for V13: the progress and the opening's hash. */
export const PersistentWorldStateV14MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV14MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV14MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V14 match-day save with its opening, as the game holds it and export V15 carries it. */
export const PersistentWorldStateV14MatchDaySchema = z.strictObject({ ...PersistentWorldStateV14MatchDayStoredSchema.shape, opening: PersistentWorldStateV14Schema });

/** `LC_TIERED_STORED_OPENING_V5`: a V14 opening as stored, as stored opening V4 holds a V13 opening. */
export const TieredStoredOpeningV5Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V5_VERSION),
  state: PersistentWorldStateV14Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V15_WORLD_V14`: export V14's layout and fields for a world state V14 career. */
export const PersistentWorldPortableV15ManifestSchema = PersistentWorldPortableV14ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V15_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V14_VERSION, PERSISTENT_WORLD_STATE_V14_MATCH_DAY_VERSION]),
});

export type TieredRenewalDecision = z.infer<typeof TieredRenewalDecisionSchema>;
export type TieredRenewalOutcome = z.infer<typeof TieredRenewalOutcomeSchema>;
export type TieredRenewalEntry = z.infer<typeof TieredRenewalEntrySchema>;
export type TieredRenewalRecordV1Core = z.infer<typeof TieredRenewalRecordV1CoreSchema>;
export type TieredRenewalRecordV1 = z.infer<typeof TieredRenewalRecordV1Schema>;
export type TieredRenewalProgressV1 = z.infer<typeof TieredRenewalProgressV1Schema>;
export type PersistentWorldStateV14Core = z.infer<typeof PersistentWorldStateV14CoreSchema>;
export type PersistentWorldStateV14 = z.infer<typeof PersistentWorldStateV14Schema>;
export type PersistentWorldStateV14MatchDayCore = z.infer<typeof PersistentWorldStateV14MatchDayCoreSchema>;
export type PersistentWorldStateV14MatchDayStored = z.infer<typeof PersistentWorldStateV14MatchDayStoredSchema>;
export type PersistentWorldStateV14MatchDay = z.infer<typeof PersistentWorldStateV14MatchDaySchema>;
export type TieredStoredOpeningV5 = z.infer<typeof TieredStoredOpeningV5Schema>;
export type PersistentWorldPortableV15Manifest = z.infer<typeof PersistentWorldPortableV15ManifestSchema>;
