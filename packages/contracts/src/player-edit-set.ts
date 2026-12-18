import { z } from "zod";
import {
  BowlingStyleSchema,
  CounterSchema,
  FormatSkillsSchema,
  HandSchema,
  HashSchema,
  IDSchema,
  NameSchema,
  PlayerSchema,
} from "./core.js";

/**
 * `LC_PLAYER_EDIT_SET_V1`: the Player Editor's override set (docs/pavilion/editor/PLAYER_EDITOR_E1_DESIGN.md section
 * 4.3; owner items 166, 174 and 175 of the 7 December decisions record). A new format: no existing schema changes.
 *
 * - The base world is never written. The effective world is `applyPlayerEditSet(base, set)` (packages/simulation),
 *   so restoring one field deletes its key, restoring one player deletes his entry, and an empty set is the base world.
 * - `mode` is the set's declared mode: NAME_CORRECTION (names and identity text only), REALISM (every rating 10 to 95,
 *   owner item 174, and the design's other Realism limits) or UNRESTRICTED (0 to 100, marked).
 * - Created players get ids `ed-` + 12 hex from `["LC_PLAYER_EDIT_ID_V1", editSetId, ordinal]`; `createdOrdinal` is the
 *   highest ordinal ever used, so an id is never reused after a deletion. Ids never depend on names or teams.
 * - `descriptive` is identity text only (owner item 175, Q10): first name, surname, nickname, height, weight, shirt
 *   number. Nothing reads it but the editor.
 * - `traits` is reserved for the five stage 8B traits of new three-tier careers (Q11); it is refused for the eight-team
 *   world and nothing sets it in stage E2a.
 * - `editSetSha256` seals the rest: SHA-256 of the canonical JSON of every other field.
 */
export const PLAYER_EDIT_SET_V1_VERSION = "LC_PLAYER_EDIT_SET_V1" as const;
export const PLAYER_EDIT_ID_VERSION = "LC_PLAYER_EDIT_ID_V1" as const;
export const PLAYER_EDIT_MAX_OVERRIDES = 2000;
export const PLAYER_EDIT_MAX_CREATED = 200;
export const PLAYER_EDIT_MAX_HISTORY = 5000;

export const PlayerEditModeSchema = z.enum(["NAME_CORRECTION", "REALISM", "UNRESTRICTED"]);

const EditSetIdSchema = z.string().regex(/^es-[a-f0-9]{16}$/);
const CreatedPlayerIdSchema = z.string().regex(/^ed-[a-f0-9]{12}$/);
const PartialSkillsSchema = FormatSkillsSchema.partial();
const IdentityTextSchema = z.string().regex(/^[\s\S]{1,40}$/u);
const HistoryValueSchema = z.union([z.string().max(80), z.number().int().min(0).max(1000), z.null()]);

const OverrideSchema = z.strictObject({
  playerId: IDSchema,
  name: NameSchema.optional(),
  birthDate: z.iso.date().optional(),
  batHand: HandSchema.optional(),
  bowlHand: HandSchema.optional(),
  bowlingStyle: BowlingStyleSchema.nullable().optional(),
  role: z.enum(["BATTER", "BOWLER", "ALLROUNDER", "KEEPER"]).optional(),
  skills: z.strictObject({ T20: PartialSkillsSchema.optional(), ODI: PartialSkillsSchema.optional(), RED_BALL: PartialSkillsSchema.optional() }).optional(),
  shotSectorWeights: z.array(CounterSchema.max(1000)).length(8).optional(),
  teamId: IDSchema.optional(),
});

const CreatedSchema = z.strictObject({
  player: PlayerSchema.extend({ playerId: CreatedPlayerIdSchema }),
  ordinal: CounterSchema.min(1),
  teamId: IDSchema,
  clonedFrom: IDSchema.nullable(),
  replacesPlayerId: IDSchema,
});

const DescriptiveSchema = z.strictObject({
  playerId: IDSchema,
  firstName: IdentityTextSchema.optional(),
  surname: IdentityTextSchema.optional(),
  nickname: IdentityTextSchema.optional(),
  heightCm: z.number().int().min(120).max(230).optional(),
  weightKg: z.number().int().min(35).max(180).optional(),
  shirtNumber: z.number().int().min(0).max(999).optional(),
});

const HistoryEntrySchema = z.strictObject({
  seq: CounterSchema.min(1),
  at: z.iso.datetime(),
  playerId: IDSchema,
  path: z.string().regex(/^[A-Za-z0-9_.]{1,64}$/),
  before: HistoryValueSchema,
  after: HistoryValueSchema,
});

export const PlayerEditSetV1CoreSchema = z.strictObject({
  editSetVersion: z.literal(PLAYER_EDIT_SET_V1_VERSION),
  editSetId: EditSetIdSchema,
  label: z.string().regex(/^[\s\S]{1,80}$/u),
  baseWorldPackId: z.enum(["fictional-eight-01", "fictional-tiers-24-01"]),
  baseWorldCanonicalSha256: HashSchema,
  mode: PlayerEditModeSchema,
  createdAt: z.iso.datetime(),
  modifiedAt: z.iso.datetime(),
  createdOrdinal: CounterSchema.max(1_000_000),
  overrides: z.array(OverrideSchema).max(PLAYER_EDIT_MAX_OVERRIDES),
  created: z.array(CreatedSchema).max(PLAYER_EDIT_MAX_CREATED),
  descriptive: z.array(DescriptiveSchema).max(PLAYER_EDIT_MAX_OVERRIDES),
  traits: z.array(z.strictObject({ playerId: IDSchema, traits: z.string().regex(/^[0-2]{5}$/) })).max(PLAYER_EDIT_MAX_OVERRIDES).optional(),
  history: z.array(HistoryEntrySchema).max(PLAYER_EDIT_MAX_HISTORY),
});

export const PlayerEditSetV1Schema = PlayerEditSetV1CoreSchema.extend({ editSetSha256: HashSchema });

export type PlayerEditMode = z.infer<typeof PlayerEditModeSchema>;
export type PlayerEditSetV1Core = z.infer<typeof PlayerEditSetV1CoreSchema>;
export type PlayerEditSetV1 = z.infer<typeof PlayerEditSetV1Schema>;
export type PlayerEditOverride = PlayerEditSetV1Core["overrides"][number];
export type PlayerEditCreated = PlayerEditSetV1Core["created"][number];
export type PlayerEditDescriptive = PlayerEditSetV1Core["descriptive"][number];
export type PlayerEditHistoryEntry = PlayerEditSetV1Core["history"][number];
