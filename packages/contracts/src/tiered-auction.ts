import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { ClubCashLedgerEntrySchema } from "./tiered-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import {
  ClubCashLedgerEntryV2CoreSchema, ClubCashLedgerEntryV2Schema, ClubCashStateV2Schema, PersistentWorldPortableV12ManifestSchema, PersistentWorldStateV11CoreSchema,
  SquadEconomyStateV3CoreSchema,
} from "./tiered-scouting.js";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner items 49 to 55, 72 and 73): the live pre-season T20
 * auction of the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - A winning bid is a one-off signing fee paid from club cash (item 51), a cash ledger entry of a new type,
 *   `AUCTION_SIGNING_FEE`. So the cash ledger entry (`LC_CLUB_CASH_LEDGER_ENTRY_V3`), the cash state
 *   (`LC_CLUB_CASH_STATE_V3`, whose ledger keeps every V1 and V2 entry as it was) and the economy
 *   (`LC_SQUAD_ECONOMY_STATE_V4`) take new versions.
 * - Each auction is recorded (item 55): the rules it ran under, and for every lot the player, the winning club, the
 *   fee and the user's decisions on it ("B" bid, "D" drop out; item 53 records decisions, never their timing). Running
 *   the auction again from the same season end with these decisions gives the same squads.
 * - World state V12 (`LC_PERSISTENT_WORLD_STATE_V12_AUCTION`) is world state V11 with economy V4 and the record of
 *   the auction that formed its squads (none at the first season). It plays and is stored as V11 is, with its own
 *   match-day version, stored opening version and export V13.
 * - An auction in progress is kept beside the save (`LC_TIERED_AUCTION_PROGRESS_V1`): the user's decisions so far,
 *   bound to the finished season's save. Replaying them resumes the room exactly where it was.
 */
export const TIERED_AUCTION_CONFIG_VERSION = "LC_TIERED_AUCTION_CONFIG_V1" as const;
export const TIERED_AUCTION_RECORD_VERSION = "LC_TIERED_AUCTION_RECORD_V1" as const;
export const TIERED_AUCTION_PROGRESS_VERSION = "LC_TIERED_AUCTION_PROGRESS_V1" as const;
export const CLUB_CASH_LEDGER_ENTRY_V3_VERSION = "LC_CLUB_CASH_LEDGER_ENTRY_V3" as const;
export const CLUB_CASH_STATE_V3_VERSION = "LC_CLUB_CASH_STATE_V3" as const;
export const SQUAD_ECONOMY_STATE_V4_VERSION = "LC_SQUAD_ECONOMY_STATE_V4" as const;
export const PERSISTENT_WORLD_STATE_V12_VERSION = "LC_PERSISTENT_WORLD_STATE_V12_AUCTION" as const;
export const PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V12_AUCTION_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V3_VERSION = "LC_TIERED_STORED_OPENING_V3" as const;
export const PERSISTENT_WORLD_PORTABLE_V13_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V13_WORLD_V12" as const;
/** The most lots one auction holds: every free agent (at most 120 after a rollover) and every unrenewed player. */
export const MAX_TIERED_AUCTION_LOTS = 1000;

/** `LC_TIERED_AUCTION_CONFIG_V1`: the rules an auction runs under. */
export const TieredAuctionConfigSchema = z.strictObject({
  configVersion: z.literal(TIERED_AUCTION_CONFIG_VERSION),
  /** Item 73: each new bid beats the current one by this share of it (per cent)... */
  bidStepPercent: z.number().int().min(1).max(100),
  /** ...and by at least this much (thousands)... */
  bidStepMinimumK: PositiveCounterSchema.max(10000),
  /** ...rounded to the nearest multiple of this (thousands). */
  bidRoundingK: PositiveCounterSchema.max(1000),
  /** The first bid on a lot (thousands). */
  openingBidK: CounterSchema.max(10000),
  /** A computer-run club bids while its squad is smaller than this (owner decision 25: 20 in the three-tier world). */
  computerSquadTarget: PositiveCounterSchema.max(40),
  /** A computer-run club keeps this share (per cent) of its tier's cash top-up limit back from the auction. */
  computerReservePercentOfTopUpLimit: CounterSchema.max(1000),
  /** A computer-run club values a player it believes rated at this, or less, at nothing above the opening bid. */
  computerValueFloorRating: CounterSchema.max(100),
  /** ...and one it believes rated this much higher at its full share of spendable cash per open slot. */
  computerValueSpanRating: PositiveCounterSchema.max(100),
});

/** A user decision on a lot: B bids the next legal bid, D drops out of the lot (a lot whose clock runs out is a D). */
export const TieredAuctionDecisionSchema = z.enum(["B", "D"]);

/** One lot as it ended. `winnerTeamId` null: no club bid and the player stays a free agent. */
export const TieredAuctionLotResultSchema = z.strictObject({
  playerId: IDSchema,
  winnerTeamId: IDSchema.nullable(),
  feeK: CounterSchema,
  /** Bids made on the lot by every club. */
  bids: CounterSchema.max(10000),
  /** The user's decisions on the lot, in order ("" when the lot never needed one). */
  user: z.string().regex(/^B*D?$/).max(10000),
});

export const TieredAuctionRecordV1CoreSchema = z.strictObject({
  auctionVersion: z.literal(TIERED_AUCTION_RECORD_VERSION),
  /** The season the auction signed players for. */
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  config: TieredAuctionConfigSchema,
  managedTeamId: IDSchema.nullable(),
  lots: z.array(TieredAuctionLotResultSchema).max(MAX_TIERED_AUCTION_LOTS),
});
/** `LC_TIERED_AUCTION_RECORD_V1`: one auction, hash-sealed. */
export const TieredAuctionRecordV1Schema = z.strictObject({ ...TieredAuctionRecordV1CoreSchema.shape, recordSha256: HashSchema });

/** `LC_TIERED_AUCTION_PROGRESS_V1`: an auction in progress, stored beside the finished season's save. */
export const TieredAuctionProgressV1Schema = z.strictObject({
  progressVersion: z.literal(TIERED_AUCTION_PROGRESS_VERSION),
  saveId: IDSchema,
  /** The finished season's save the auction follows: its hash and revision. */
  stateSha256: HashSchema,
  revision: CounterSchema,
  decisions: z.array(TieredAuctionDecisionSchema).max(100000),
});

/** The cash ledger's transaction types with the auction's signing fee (plan step 6). */
export const ClubCashTransactionTypeV3Schema = z.enum(["TITLE_BONUS", "ASSISTING_FEE", "WAGE_BUDGET_TOP_UP", "WAGES_OWED_CHARGE", "SCOUTING_FEE", "AUCTION_SIGNING_FEE"]);
export const ClubCashLedgerEntryV3CoreSchema = ClubCashLedgerEntryV2CoreSchema.extend({
  ledgerEntryVersion: z.literal(CLUB_CASH_LEDGER_ENTRY_V3_VERSION),
  type: ClubCashTransactionTypeV3Schema,
});
/** `LC_CLUB_CASH_LEDGER_ENTRY_V3`: entry V2's fields, with the auction's signing fee among the types. */
export const ClubCashLedgerEntryV3Schema = z.strictObject({ ...ClubCashLedgerEntryV3CoreSchema.shape, entrySha256: HashSchema });
/** `LC_CLUB_CASH_STATE_V3`: cash state V2 whose ledger keeps its V1 and V2 entries and adds V3 entries after them. */
export const ClubCashStateV3Schema = ClubCashStateV2Schema.extend({
  cashStateVersion: z.literal(CLUB_CASH_STATE_V3_VERSION),
  ledger: z.array(z.union([ClubCashLedgerEntrySchema, ClubCashLedgerEntryV2Schema, ClubCashLedgerEntryV3Schema])).max(50000),
});
export const SquadEconomyStateV4CoreSchema = SquadEconomyStateV3CoreSchema.extend({
  economyVersion: z.literal(SQUAD_ECONOMY_STATE_V4_VERSION),
  cash: ClubCashStateV3Schema,
});
/** `LC_SQUAD_ECONOMY_STATE_V4`: economy V3 with cash state V3. */
export const SquadEconomyStateV4Schema = z.strictObject({ ...SquadEconomyStateV4CoreSchema.shape, economySha256: HashSchema });

/** `LC_PERSISTENT_WORLD_STATE_V12_AUCTION` at a season opening: world state V11's fields, economy V4 and the last auction. */
export const PersistentWorldStateV12CoreSchema = PersistentWorldStateV11CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V12_VERSION),
  economy: SquadEconomyStateV4Schema,
  /** The auction that formed this season's squads; null at the first season, which follows no auction. */
  lastAuction: TieredAuctionRecordV1Schema.nullable(),
});
export const PersistentWorldStateV12Schema = z.strictObject({ ...PersistentWorldStateV12CoreSchema.shape, stateSha256: HashSchema });

/** What a V12 match-day save's hash covers and its checkpoint stores, as for V11: the progress and the opening's hash. */
export const PersistentWorldStateV12MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
});
export const PersistentWorldStateV12MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV12MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V12 match-day save with its opening, as the game holds it and export V13 carries it. */
export const PersistentWorldStateV12MatchDaySchema = z.strictObject({ ...PersistentWorldStateV12MatchDayStoredSchema.shape, opening: PersistentWorldStateV12Schema });

/** `LC_TIERED_STORED_OPENING_V3`: a V12 opening as stored, as stored opening V2 holds a V11 opening. */
export const TieredStoredOpeningV3Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V3_VERSION),
  state: PersistentWorldStateV12Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V13_WORLD_V12`: export V12's layout and fields for a world state V12 career. */
export const PersistentWorldPortableV13ManifestSchema = PersistentWorldPortableV12ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V13_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V12_VERSION, PERSISTENT_WORLD_STATE_V12_MATCH_DAY_VERSION]),
});

export type TieredAuctionConfig = z.infer<typeof TieredAuctionConfigSchema>;
export type TieredAuctionDecision = z.infer<typeof TieredAuctionDecisionSchema>;
export type TieredAuctionLotResult = z.infer<typeof TieredAuctionLotResultSchema>;
export type TieredAuctionRecordV1Core = z.infer<typeof TieredAuctionRecordV1CoreSchema>;
export type TieredAuctionRecordV1 = z.infer<typeof TieredAuctionRecordV1Schema>;
export type TieredAuctionProgressV1 = z.infer<typeof TieredAuctionProgressV1Schema>;
export type ClubCashTransactionTypeV3 = z.infer<typeof ClubCashTransactionTypeV3Schema>;
export type ClubCashLedgerEntryV3 = z.infer<typeof ClubCashLedgerEntryV3Schema>;
export type ClubCashStateV3 = z.infer<typeof ClubCashStateV3Schema>;
export type SquadEconomyStateV4Core = z.infer<typeof SquadEconomyStateV4CoreSchema>;
export type SquadEconomyStateV4 = z.infer<typeof SquadEconomyStateV4Schema>;
export type PersistentWorldStateV12Core = z.infer<typeof PersistentWorldStateV12CoreSchema>;
export type PersistentWorldStateV12 = z.infer<typeof PersistentWorldStateV12Schema>;
export type PersistentWorldStateV12MatchDayCore = z.infer<typeof PersistentWorldStateV12MatchDayCoreSchema>;
export type PersistentWorldStateV12MatchDayStored = z.infer<typeof PersistentWorldStateV12MatchDayStoredSchema>;
export type PersistentWorldStateV12MatchDay = z.infer<typeof PersistentWorldStateV12MatchDaySchema>;
export type TieredStoredOpeningV3 = z.infer<typeof TieredStoredOpeningV3Schema>;
export type PersistentWorldPortableV13Manifest = z.infer<typeof PersistentWorldPortableV13ManifestSchema>;
