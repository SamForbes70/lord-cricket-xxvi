import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { EconomyTransactionLedgerEntrySchema } from "./squad-economy.js";
import { PlayerLifecycleStateV3Schema } from "./tiered-lifecycle.js";
import { TieredSeasonProgressV2Schema } from "./tiered-match-day.js";
import { TieredSeasonHistoryIndexEntrySchema } from "./tiered-season-history.js";
import { SquadEconomyStateV4Schema } from "./tiered-auction.js";
import { MAX_TIERED_BONDS, MAX_TIERED_MORALE_PLAYERS, TIERED_MORALE_MAX, TIERED_MORALE_MIN, TieredBondSchema, TieredClubCaptainSchema } from "./tiered-morale.js";
import {
  PersistentWorldPortableV18ManifestSchema, PersistentWorldStateV17CoreSchema, TieredMoraleReasonV2Schema, TieredTraitChangeSchema, TieredTraitsSchema,
} from "./tiered-traits.js";

/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md; owner items 125, 127, 172, 173 and 177 to 181):
 * press conferences in the three-tier career. New versions only; every earlier schema is unchanged.
 *
 * - After each of the managed club's 14 tier matches the press asks one or two questions with three answers each. The
 *   first is the result (WIN or LOSS; none after a no result or a tie); the second is drawn from one pool (TARGET,
 *   CAPTAIN, SLUMP, FORM, STAR, MISFIRE); round 1's second question is always the season TARGET (items 177 to 181).
 * - `LC_TIERED_MORALE_STATE_V3` is morale state V2 with reason codes V3 (V2's 26 codes and 12 press codes, in that
 *   order), played by `LC_TIERED_MORALE_RULES_V3` (rules V2 with the press events).
 * - `LC_TIERED_PRESS_RECORD_V1` holds one season's conferences of the managed club in play order, hash-sealed. It lives
 *   only in the match-day save (item 173, Q9).
 * - World state V18 (`LC_PERSISTENT_WORLD_STATE_V18_PRESS`) is world state V17's fields with morale state V3. Its
 *   match-day save adds the press record; it is stored as stored opening V9 and exported as export V19.
 */
export const TIERED_MORALE_STATE_V3_VERSION = "LC_TIERED_MORALE_STATE_V3" as const;
export const TIERED_MORALE_RULES_V3_VERSION = "LC_TIERED_MORALE_RULES_V3" as const;
/** The seeded press draws: the second question's topic, the wording and the computer rule's number. */
export const TIERED_PRESS_DRAW_VERSION = "LC_TIERED_PRESS_V1" as const;
/** The computer clubs' and the assistant's answer rule (`packages/ai/src/tiered-press.ts`). */
export const TIERED_PRESS_OFFICER_VERSION = "LC_TIERED_PRESS_OFFICER_V1" as const;
export const TIERED_PRESS_RECORD_VERSION = "LC_TIERED_PRESS_RECORD_V1" as const;
export const PERSISTENT_WORLD_STATE_V18_VERSION = "LC_PERSISTENT_WORLD_STATE_V18_PRESS" as const;
export const PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION = "LC_PERSISTENT_WORLD_STATE_V18_PRESS_MATCH_DAY" as const;
export const TIERED_STORED_OPENING_V9_VERSION = "LC_TIERED_STORED_OPENING_V9" as const;
export const PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V19_WORLD_V18" as const;
/** A club's tier matches a season: at most one conference after each. */
export const MAX_TIERED_PRESS_CONFERENCES = 14;

/** The 12 press reason codes of rules V3 (design section 3.3), in their fixed order. */
export const TIERED_PRESS_REASONS = [
  "PRESS_PRAISED", "PRESS_CRITICISED", "PRESS_BACKED", "PRESS_WORD_BROKEN", "PRESS_CHANCE", "PRESS_RIVAL_PRAISED", "PRESS_MODEST_AIMS",
  "PRESS_TEAM_PRAISED", "PRESS_TEAM_CRITICISED", "PRESS_TARGET_SET", "PRESS_CAPTAIN_DOUBTED", "PRESS_TARGET_MISSED",
] as const;

/** Reason codes V3: V2's 26 codes followed by the 12 press codes (38). */
export const TieredMoraleReasonV3Schema = z.enum([...TieredMoraleReasonV2Schema.options, ...TIERED_PRESS_REASONS]);

const MoraleSchema = z.number().int().min(TIERED_MORALE_MIN).max(TIERED_MORALE_MAX);

/** One live player at the opening: morale state V2's seven fields, with a reason of codes V3. */
export const TieredMoralePlayerV3Schema = z.tuple([
  IDSchema, MoraleSchema, CounterSchema.max(MAX_PERSISTENT_SEASONS), TieredMoraleReasonV3Schema, z.number().int().min(-200).max(200), IDSchema.nullable(), TieredTraitsSchema,
]);

export const TieredMoraleStateV3CoreSchema = z.strictObject({
  moraleVersion: z.literal(TIERED_MORALE_STATE_V3_VERSION),
  rulesVersion: z.literal(TIERED_MORALE_RULES_V3_VERSION),
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  players: z.array(TieredMoralePlayerV3Schema).max(MAX_TIERED_MORALE_PLAYERS),
  captains: z.array(TieredClubCaptainSchema).max(24),
  bonds: z.array(TieredBondSchema).max(MAX_TIERED_BONDS),
  traitChanges: z.array(TieredTraitChangeSchema).max(MAX_TIERED_MORALE_PLAYERS),
});
/** `LC_TIERED_MORALE_STATE_V3`: morale state V2's fields with reason codes V3, hash-sealed. */
export const TieredMoraleStateV3Schema = z.strictObject({ ...TieredMoraleStateV3CoreSchema.shape, moraleSha256: HashSchema });

/** The press topics (design section 3.1): slot 1 is WIN or LOSS, slot 2 one of the others. */
export const TieredPressTopicSchema = z.enum(["WIN", "LOSS", "TARGET", "CAPTAIN", "SLUMP", "FORM", "STAR", "MISFIRE"]);

/**
 * One answered question: [topic, the player it names (or null), the answer (0 A, 1 B, 2 C), who answered (0 the user,
 * 1 the assistant)].
 */
export const TieredPressAnswerSchema = z.tuple([TieredPressTopicSchema, IDSchema.nullable(), z.number().int().min(0).max(2), z.number().int().min(0).max(1)]);

/** One conference: [the tier fixture it follows, its one or two answered questions in slot order]. */
export const TieredPressConferenceSchema = z.tuple([IDSchema, z.array(TieredPressAnswerSchema).min(1).max(2)]);

export const TieredPressRecordV1CoreSchema = z.strictObject({
  pressVersion: z.literal(TIERED_PRESS_RECORD_VERSION),
  drawVersion: z.literal(TIERED_PRESS_DRAW_VERSION),
  officerVersion: z.literal(TIERED_PRESS_OFFICER_VERSION),
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  managedTeamId: IDSchema,
  /** The managed club's conferences in play order; the latest played fixture's may still be open (absent). */
  conferences: z.array(TieredPressConferenceSchema).max(MAX_TIERED_PRESS_CONFERENCES),
});
/** `LC_TIERED_PRESS_RECORD_V1`: one season's press conferences of the managed club, hash-sealed. */
export const TieredPressRecordV1Schema = z.strictObject({ ...TieredPressRecordV1CoreSchema.shape, pressSha256: HashSchema });

/** `LC_PERSISTENT_WORLD_STATE_V18_PRESS` at a season opening: world state V17's fields with morale state V3. */
export const PersistentWorldStateV18CoreSchema = PersistentWorldStateV17CoreSchema.extend({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V18_VERSION),
  morale: TieredMoraleStateV3Schema,
});
export const PersistentWorldStateV18Schema = z.strictObject({ ...PersistentWorldStateV18CoreSchema.shape, stateSha256: HashSchema });

/** What a V18 match-day save's hash covers and its checkpoint stores: V17's fields and the season's press record. */
export const PersistentWorldStateV18MatchDayCoreSchema = z.strictObject({
  worldStateVersion: z.literal(PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION),
  openingStateSha256: HashSchema,
  progress: TieredSeasonProgressV2Schema,
  revision: CounterSchema,
  /** The season's press record; null only for a career with no managed club (no conference of its own). */
  press: TieredPressRecordV1Schema.nullable(),
});
export const PersistentWorldStateV18MatchDayStoredSchema = z.strictObject({ ...PersistentWorldStateV18MatchDayCoreSchema.shape, stateSha256: HashSchema });
/** The V18 match-day save with its opening, as the game holds it and export V19 carries it. */
export const PersistentWorldStateV18MatchDaySchema = z.strictObject({ ...PersistentWorldStateV18MatchDayStoredSchema.shape, opening: PersistentWorldStateV18Schema });

/** `LC_TIERED_STORED_OPENING_V9`: a V18 opening as stored, as stored opening V8 holds a V17 opening. */
export const TieredStoredOpeningV9Schema = z.strictObject({
  storedOpeningVersion: z.literal(TIERED_STORED_OPENING_V9_VERSION),
  state: PersistentWorldStateV18Schema.extend({
    lifecycle: PlayerLifecycleStateV3Schema.omit({ retiredPlayers: true }),
    economy: SquadEconomyStateV4Schema.extend({ ledger: z.array(EconomyTransactionLedgerEntrySchema).max(50000) }),
  }),
  seasonHistory: z.array(TieredSeasonHistoryIndexEntrySchema).max(MAX_PERSISTENT_SEASONS - 1),
});

/** `LC_PERSISTENT_WORLD_PORTABLE_V19_WORLD_V18`: export V18's layout and fields for a world state V18 career. */
export const PersistentWorldPortableV19ManifestSchema = PersistentWorldPortableV18ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V19_ARCHIVE_VERSION),
  stateVersion: z.enum([PERSISTENT_WORLD_STATE_V18_VERSION, PERSISTENT_WORLD_STATE_V18_MATCH_DAY_VERSION]),
});

export type TieredMoraleReasonV3 = z.infer<typeof TieredMoraleReasonV3Schema>;
export type TieredMoralePlayerV3 = z.infer<typeof TieredMoralePlayerV3Schema>;
export type TieredMoraleStateV3Core = z.infer<typeof TieredMoraleStateV3CoreSchema>;
export type TieredMoraleStateV3 = z.infer<typeof TieredMoraleStateV3Schema>;
export type TieredPressTopic = z.infer<typeof TieredPressTopicSchema>;
export type TieredPressAnswer = z.infer<typeof TieredPressAnswerSchema>;
export type TieredPressConference = z.infer<typeof TieredPressConferenceSchema>;
export type TieredPressRecordV1Core = z.infer<typeof TieredPressRecordV1CoreSchema>;
export type TieredPressRecordV1 = z.infer<typeof TieredPressRecordV1Schema>;
export type PersistentWorldStateV18Core = z.infer<typeof PersistentWorldStateV18CoreSchema>;
export type PersistentWorldStateV18 = z.infer<typeof PersistentWorldStateV18Schema>;
export type PersistentWorldStateV18MatchDayCore = z.infer<typeof PersistentWorldStateV18MatchDayCoreSchema>;
export type PersistentWorldStateV18MatchDayStored = z.infer<typeof PersistentWorldStateV18MatchDayStoredSchema>;
export type PersistentWorldStateV18MatchDay = z.infer<typeof PersistentWorldStateV18MatchDaySchema>;
export type TieredStoredOpeningV9 = z.infer<typeof TieredStoredOpeningV9Schema>;
export type PersistentWorldPortableV19Manifest = z.infer<typeof PersistentWorldPortableV19ManifestSchema>;
