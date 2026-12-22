import { z } from "zod";
import { BasisPointsSchema, CounterSchema, HashSchema, IDSchema } from "./core.js";
import { PlayerEditModeSchema, PlayerEditSetV1Schema } from "./player-edit-set.js";
import { NationIdSchema } from "./tiered-world.js";

/**
 * `LC_WORLD_EDIT_SET_V1`: the world edit format of plan step 10, stage 10A (docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md
 * section 1; owner items 188 to 197). A new format: no existing schema changes.
 *
 * - A small sealed record over a pinned base world: club names and colours, ground names and four pitch values,
 *   same-nation tier swaps, nationalities for created players, and one `LC_PLAYER_EDIT_SET_V1` carried unchanged.
 * - Every id names the base world's thing. The effective world is `applyWorldEditSet(base, set)` (packages/simulation):
 *   player edits first, then clubs and grounds, then tier swaps last (owner item 197).
 * - Arrays keyed by an id are sorted by it in code-point order, one entry an id; the cross-field rules (sorting, the
 *   base match, ranges by mode) are checked in code (`checkWorldEditSet`), not in this schema.
 * - `worldEditSetSha256` seals every other field, the embedded player set with its own seal included.
 */
export const WORLD_EDIT_SET_V1_VERSION = "LC_WORLD_EDIT_SET_V1" as const;
/** The domain of a wrapped player set's id: `"ws-" + hash([WORLD_EDIT_WRAP_VERSION, players.editSetSha256]).slice(0, 16)`. */
export const WORLD_EDIT_WRAP_VERSION = "LC_WORLD_EDIT_WRAP_V1" as const;
export const WORLD_EDIT_MAX_BYTES = 2_000_000;
export const WORLD_EDIT_MAX_HISTORY = 2000;
export const WORLD_EDIT_MAX_CLUBS = 24;
export const WORLD_EDIT_MAX_TIER_SWAPS = 8;
export const WORLD_EDIT_MAX_CREATED_NATIONALITY = 200;

/** The shipped range of the 24 grounds of `fictional-tiers-24-01` (inclusive), which hold the eight-team grounds too. */
export const WORLD_EDIT_REALISM_PITCH_RANGE_V1 = {
  seamBp: [3592, 7483],
  turnBp: [3602, 7403],
  variabilityBp: [3729, 6441],
  moistureBp: [3545, 6346],
} as const;

export const WorldEditSetIdSchema = z.string().regex(/^ws-[a-f0-9]{16}$/);
export const WorldEditOriginSchema = z.enum(["EDITOR", "PLAYER_SET_WRAP", "SHIPPED_PRESET"]);
const EditNameSchema = z.string().regex(/^[\s\S]{1,80}$/u);
const UpperColourSchema = z.string().regex(/^#[0-9A-F]{6}$/);
const HistoryValueSchema = z.union([z.string().max(80), z.number().int().min(0).max(10000), z.null()]);

export const WorldEditClubSchema = z.strictObject({
  teamId: IDSchema,
  name: EditNameSchema.optional(),
  colours: z.tuple([UpperColourSchema, UpperColourSchema]).optional(),
});

export const WorldEditPitchSchema = z.strictObject({
  seamBp: BasisPointsSchema.optional(),
  turnBp: BasisPointsSchema.optional(),
  variabilityBp: BasisPointsSchema.optional(),
  moistureBp: BasisPointsSchema.optional(),
});

export const WorldEditGroundSchema = z.strictObject({
  groundId: IDSchema,
  name: EditNameSchema.optional(),
  pitchPrior: WorldEditPitchSchema.optional(),
});

export const WorldEditTierSwapSchema = z.strictObject({ teamIdA: IDSchema, teamIdB: IDSchema });

export const WorldEditCreatedNationalitySchema = z.strictObject({
  playerId: z.string().regex(/^ed-[a-f0-9]{12}$/),
  nationId: NationIdSchema,
});

export const WorldEditHistoryEntrySchema = z.strictObject({
  seq: CounterSchema.min(1),
  at: z.iso.datetime(),
  targetId: IDSchema,
  path: z.string().regex(/^[A-Za-z0-9_.]{1,64}$/),
  before: HistoryValueSchema,
  after: HistoryValueSchema,
});

export const WorldEditSetV1CoreSchema = z.strictObject({
  worldEditSetVersion: z.literal(WORLD_EDIT_SET_V1_VERSION),
  worldEditSetId: WorldEditSetIdSchema,
  origin: WorldEditOriginSchema,
  label: z.string().regex(/^[\s\S]{1,80}$/u),
  baseWorldPackId: z.enum(["fictional-eight-01", "fictional-tiers-24-01"]),
  baseWorldCanonicalSha256: HashSchema,
  mode: PlayerEditModeSchema,
  createdAt: z.iso.datetime(),
  modifiedAt: z.iso.datetime(),
  clubs: z.array(WorldEditClubSchema).max(WORLD_EDIT_MAX_CLUBS),
  grounds: z.array(WorldEditGroundSchema).max(WORLD_EDIT_MAX_CLUBS),
  tierSwaps: z.array(WorldEditTierSwapSchema).max(WORLD_EDIT_MAX_TIER_SWAPS),
  createdNationality: z.array(WorldEditCreatedNationalitySchema).max(WORLD_EDIT_MAX_CREATED_NATIONALITY),
  history: z.array(WorldEditHistoryEntrySchema).max(WORLD_EDIT_MAX_HISTORY),
  players: PlayerEditSetV1Schema,
});

export const WorldEditSetV1Schema = WorldEditSetV1CoreSchema.extend({ worldEditSetSha256: HashSchema });

export type WorldEditOrigin = z.infer<typeof WorldEditOriginSchema>;
export type WorldEditClub = z.infer<typeof WorldEditClubSchema>;
export type WorldEditGround = z.infer<typeof WorldEditGroundSchema>;
export type WorldEditTierSwap = z.infer<typeof WorldEditTierSwapSchema>;
export type WorldEditCreatedNationality = z.infer<typeof WorldEditCreatedNationalitySchema>;
export type WorldEditHistoryEntry = z.infer<typeof WorldEditHistoryEntrySchema>;
export type WorldEditSetV1Core = z.infer<typeof WorldEditSetV1CoreSchema>;
export type WorldEditSetV1 = z.infer<typeof WorldEditSetV1Schema>;
