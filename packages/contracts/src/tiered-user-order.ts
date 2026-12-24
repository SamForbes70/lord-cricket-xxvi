import { z } from "zod";
import { HashSchema, IDSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import {
  PersistentWorldPortableV21ManifestSchema, PersistentWorldStateV20CoreSchema, PersistentWorldStateV20MatchDayCoreSchema,
} from "./tiered-washouts.js";
import { PlayerLifecycleStateV4Schema } from "./tiered-world-edit.js";

/**
 * Plan step 5, the remembered batting order (docs/pavilion/step5/TIER_SAVED_ORDER_DESIGN.md; owner items 235 to 239).
 * New versions only; every earlier schema is unchanged.
 *
 * - `LC_TIERED_USER_ORDER_V1` holds the order, first choice keeper and stand-in captain the user last used for the
 *   managed club. It is null until the user changes one of them, and it never reaches a match the computer plays.
 * - World state V21 (`LC_PERSISTENT_WORLD_STATE_V21_USER_ORDER`) is V20's fields plus `userOrder`. Its match-day save is
 *   V20's with the same field, so a day played, a press answer or a wash-out can change or carry it. It is stored as
 *   stored opening V12 and exported as export V22.
 */
export const TIERED_USER_ORDER_VERSION = "LC_TIERED_USER_ORDER_V1" as const;
export const PERSISTENT_WORLD_STATE_V21_VERSION = "LC_PERSISTENT_WORLD_STATE_V21_USER_ORDER" as const;
export const PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V21_USER_ORDER_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V12_VERSION = "LC_TIERED_STORED_OPENING_V12" as const;
export const PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V22_WORLD_V21" as const;

/** What the user last used, each part null where the computer's suggestion is used. `tieredUserOrderProblem` checks the ids. */
export const TieredUserOrderV1Schema = z.strictObject({
  orderVersion: z.literal(TIERED_USER_ORDER_VERSION),
  /** The remembered players, best placed first: up to a whole squad, as players who miss a match keep their places. */
  battingOrder: z.array(IDSchema).min(1).max(22).nullable(),
  keeperId: IDSchema.nullable(),
  standInCaptainId: IDSchema.nullable(),
});

/** `LC_PERSISTENT_WORLD_STATE_V21_USER_ORDER` at a season opening: world state V20's fields and the remembered order. */
export const PersistentWorldStateV21CoreSchema = PersistentWorldStateV20CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V21_VERSION),
  userOrder: TieredUserOrderV1Schema.nullable(),
});
export const PersistentWorldStateV21Schema = z.strictObject({ ...PersistentWorldStateV21CoreSchema.shape, stateSha256: HashSchema });

/** What a V21 match-day save's hash covers and its checkpoint stores: V20's fields and the order as it stands that day. */
export const PersistentWorldStateV21MatchDayCoreSchema = PersistentWorldStateV20MatchDayCoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION),
  userOrder: TieredUserOrderV1Schema.nullable(),
});
export const PersistentWorldStateV21MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV21MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V21 match-day save with its opening, as the game holds it and export V22 carries it. */
export const PersistentWorldStateV21MatchDaySchema = z.strictObject({ ...PersistentWorldStateV21MatchDayStoredSchema.shape, opening: PersistentWorldStateV21Schema });

/** `LC_TIERED_STORED_OPENING_V12`: a V21 opening as stored, as stored opening V11 holds a V20 opening. */
export const TieredStoredOpeningV12Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V12_VERSION),
  state: PersistentWorldStateV21Schema.extend({
    lifecycle: z.discriminatedUnion("lifecycleVersion", [
      PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
      PlayerLifecycleStateV4Schema.omit({ retiredPlayers: true }),
    ]),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V22_WORLD_V21`: export V21's layout and fields for a world state V21 career. */
export const PersistentWorldPortableV22ManifestSchema = PersistentWorldPortableV21ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V21_VERSION, PERSISTENT_WORLD_STATE_V21_MATCH_DAY_VERSION]),
});

export type TieredUserOrderV1 = z.infer<typeof TieredUserOrderV1Schema>;
export type PersistentWorldStateV21Core = z.infer<typeof PersistentWorldStateV21CoreSchema>;
export type PersistentWorldStateV21 = z.infer<typeof PersistentWorldStateV21Schema>;
export type PersistentWorldStateV21MatchDayCore = z.infer<typeof PersistentWorldStateV21MatchDayCoreSchema>;
export type PersistentWorldStateV21MatchDayStored = z.infer<typeof PersistentWorldStateV21MatchDayStoredSchema>;
export type PersistentWorldStateV21MatchDay = z.infer<typeof PersistentWorldStateV21MatchDaySchema>;
export type TieredStoredOpeningV12 = z.infer<typeof TieredStoredOpeningV12Schema>;
export type PersistentWorldPortableV22Manifest = z.infer<typeof PersistentWorldPortableV22ManifestSchema>;

/**
 * Why a remembered order does not fit the managed club's squad, or null when it does: checked wherever a save is made,
 * stored, loaded or imported. `squad` is the managed club's players, or null for a career without a managed club.
 */
export function tieredUserOrderProblem(order: TieredUserOrderV1 | null, squad: readonly Readonly<{ playerId: string; role: string }>[] | null): string | null {
  if (order === null) return null;
  if (squad === null) return "WITHOUT_CLUB";
  if (order.battingOrder === null && order.keeperId === null && order.standInCaptainId === null) return "EMPTY";
  const ids = order.battingOrder ?? [];
  if (new Set(ids).size !== ids.length) return "REPEATED_PLAYER";
  const roles = new Map(squad.map((p) => [p.playerId, p.role]));
  if ([...ids, order.keeperId, order.standInCaptainId].some((id) => id !== null && !roles.has(id))) return "NOT_IN_SQUAD";
  if (order.keeperId !== null && roles.get(order.keeperId) !== "KEEPER") return "NOT_A_KEEPER";
  return null;
}
