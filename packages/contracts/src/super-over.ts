import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { CALIBRATED_ODI_01_MODEL_ID, CALIBRATED_T20_03_MODEL_ID, CALIBRATED_T20_04_MODEL_ID, CALIBRATED_T20_05_MODEL_ID, CALIBRATED_T20_MODEL_ID } from "./probability.js";

/**
 * Stage 14: super overs for tied T20 and one-day exhibitions (owner decision, 17 November 2026: ICC standard, exhibitions only).
 *
 * This is a new opt-in ruleset, `LC_T20_SUPER_OVER_01`. The tied match itself is unchanged and stays a tie under
 * `LC_T20_MATCH_V1`; the super overs decide a winner on top of it. Every super-over ball is produced by the frozen
 * delivery generator and scoring kernel. Attempt ordinals continue after the match's last delivery, so no match random
 * draw is reused.
 *
 * ICC standard as built: each side bats one over with up to three batters, so an innings ends at 6 legal balls,
 * 2 wickets or the target. The side that batted second in the match bats first in the first super over; afterwards the
 * side that batted second in the previous super over bats first. A batter dismissed in a super over, or a bowler who
 * bowled one, cannot take part in a later super over. Super overs repeat until there is a winner, or until a side can
 * no longer name two eligible batters or one eligible bowler, when the match stays tied.
 */
export const T20_SUPER_OVER_RULES_ID = "LC_T20_SUPER_OVER_01" as const;
export const T20_SUPER_OVER_RECORD_SCHEMA_ID = "LC_T20_SUPER_OVER_RECORD_V1" as const;
/** The same rules for tied one-day exhibitions, under their own ruleset and record identifiers. */
export const ODI_SUPER_OVER_RULES_ID = "LC_ODI_SUPER_OVER_01" as const;
export const ODI_SUPER_OVER_RECORD_SCHEMA_ID = "LC_ODI_SUPER_OVER_RECORD_V1" as const;

export const SuperOverCommandSchema = z.discriminatedUnion("kind", [
  /** The batting side names its batters in order: the first two open, the third comes in after a wicket. */
  z.strictObject({ kind: z.literal("SET_SUPER_OVER_BATTERS"), teamId: IDSchema, playerIds: z.array(IDSchema).min(2).max(3) }),
  z.strictObject({ kind: z.literal("SET_SUPER_OVER_BOWLER"), teamId: IDSchema, playerId: IDSchema }),
  /** Batting intent for a batter at the crease (0 defensive to 4 all-out attack). */
  z.strictObject({ kind: z.literal("SET_SUPER_OVER_AGGRESSION"), playerId: IDSchema, aggression: CounterSchema.max(4) }),
  z.strictObject({ kind: z.literal("BOWL_SUPER_OVER_BALL") }),
]);

/** The durable record of a super-over sequence: the commands, replayed against the completed tied match. */
export const T20SuperOverRecordSchema = z.strictObject({
  schemaId: z.literal(T20_SUPER_OVER_RECORD_SCHEMA_ID),
  rulesId: z.literal(T20_SUPER_OVER_RULES_ID),
  gameId: IDSchema,
  /** The tied match's final event hash: the record only replays against that exact match. */
  baseLastEventHash: HashSchema,
  commands: z.array(SuperOverCommandSchema).max(2000),
  /** Hash of the canonical super-over state after replaying `commands`. */
  stateSha256: HashSchema,
});

export const ODISuperOverRecordSchema = z.strictObject({
  schemaId: z.literal(ODI_SUPER_OVER_RECORD_SCHEMA_ID),
  rulesId: z.literal(ODI_SUPER_OVER_RULES_ID),
  gameId: IDSchema,
  baseLastEventHash: HashSchema,
  commands: z.array(SuperOverCommandSchema).max(2000),
  stateSha256: HashSchema,
});

/** Either format's record; the stored row is read with this. */
export const SuperOverRecordSchema = z.discriminatedUnion("schemaId", [T20SuperOverRecordSchema, ODISuperOverRecordSchema]);

/**
 * Rollout step 2 (docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md): the record of super overs after a tied T20
 * match played on a registered gameplay model other than synthetic-alpha-01. The same rules (`LC_T20_SUPER_OVER_01`) and
 * fields as V1, plus the model and hash every super-over ball is generated with, which are the parent match's own, so
 * a match never changes model. A V1 record means synthetic-alpha-01, as before, and is read and replayed unchanged.
 */
export const T20_SUPER_OVER_RECORD_V2_SCHEMA_ID = "LC_T20_SUPER_OVER_RECORD_V2" as const;
export const T20SuperOverRecordV2Schema = z.strictObject({
  schemaId: z.literal(T20_SUPER_OVER_RECORD_V2_SCHEMA_ID),
  rulesId: z.literal(T20_SUPER_OVER_RULES_ID),
  modelId: z.enum([CALIBRATED_T20_MODEL_ID, CALIBRATED_T20_03_MODEL_ID]),
  modelHash: HashSchema,
  gameId: IDSchema,
  baseLastEventHash: HashSchema,
  commands: z.array(SuperOverCommandSchema).max(2000),
  stateSha256: HashSchema,
});
/**
 * Calibrated one-day model release (ADR 045): the record of super overs after a tied one-day match played on the
 * one-day gameplay model (`calibrated-odi-01`). The same rules (`LC_ODI_SUPER_OVER_01`) and fields as the one-day V1
 * record, plus the model and hash every super-over ball is generated with, which are the parent match's own. A one-day
 * V1 record means synthetic-alpha-01, as before, and is read and replayed unchanged.
 */
export const ODI_SUPER_OVER_RECORD_V2_SCHEMA_ID = "LC_ODI_SUPER_OVER_RECORD_V2" as const;
export const ODISuperOverRecordV2Schema = z.strictObject({
  schemaId: z.literal(ODI_SUPER_OVER_RECORD_V2_SCHEMA_ID),
  rulesId: z.literal(ODI_SUPER_OVER_RULES_ID),
  modelId: z.literal(CALIBRATED_ODI_01_MODEL_ID),
  modelHash: HashSchema,
  gameId: IDSchema,
  baseLastEventHash: HashSchema,
  commands: z.array(SuperOverCommandSchema).max(2000),
  stateSha256: HashSchema,
});
/**
 * ADR 048: the record of super overs after a tied T20 match played on the T20 exhibition model (`calibrated-t20-04`).
 * The same rules (`LC_T20_SUPER_OVER_01`) and fields as V2, with the model fixed to calibrated-t20-04, so the V2 record's
 * model list is not widened. The model and hash are the parent match's own.
 */
export const T20_SUPER_OVER_RECORD_V3_SCHEMA_ID = "LC_T20_SUPER_OVER_RECORD_V3" as const;
export const T20SuperOverRecordV3Schema = z.strictObject({
  schemaId: z.literal(T20_SUPER_OVER_RECORD_V3_SCHEMA_ID),
  rulesId: z.literal(T20_SUPER_OVER_RULES_ID),
  modelId: z.literal(CALIBRATED_T20_04_MODEL_ID),
  modelHash: HashSchema,
  gameId: IDSchema,
  baseLastEventHash: HashSchema,
  commands: z.array(SuperOverCommandSchema).max(2000),
  stateSha256: HashSchema,
});
/**
 * ADR 051: the record of super overs after a tied T20 match played on calibrated-t20-05. The same rules and fields as V3
 * with the model fixed to calibrated-t20-05, so no older record's model is widened. The bowler chooses each ball, as in the
 * match, so the replayed state also holds what each ball was.
 */
export const T20_SUPER_OVER_RECORD_V4_SCHEMA_ID = "LC_T20_SUPER_OVER_RECORD_V4" as const;
export const T20SuperOverRecordV4Schema = T20SuperOverRecordV3Schema.extend({
  schemaId: z.literal(T20_SUPER_OVER_RECORD_V4_SCHEMA_ID),
  modelId: z.literal(CALIBRATED_T20_05_MODEL_ID),
});
/**
 * Every record version: the V1 records above, the V2 gameplay-model records (T20 and, since ADR 045, one-day) and the T20
 * V3 (ADR 048) and V4 (ADR 051) records. Stored rows and archives are read with this.
 */
export const AnySuperOverRecordSchema = z.discriminatedUnion("schemaId", [T20SuperOverRecordSchema, ODISuperOverRecordSchema, T20SuperOverRecordV2Schema, ODISuperOverRecordV2Schema, T20SuperOverRecordV3Schema, T20SuperOverRecordV4Schema]);

export const SuperOverInningsSummarySchema = z.strictObject({
  battingTeamId: IDSchema,
  runs: CounterSchema,
  wickets: CounterSchema.max(2),
  legalBalls: CounterSchema.max(6),
});

export const SuperOverRoundSummarySchema = z.strictObject({
  roundNumber: PositiveCounterSchema,
  innings: z.array(SuperOverInningsSummarySchema).max(2),
});

export type SuperOverCommand = z.infer<typeof SuperOverCommandSchema>;
export type T20SuperOverRecord = z.infer<typeof T20SuperOverRecordSchema>;
export type ODISuperOverRecord = z.infer<typeof ODISuperOverRecordSchema>;
export type SuperOverRecord = z.infer<typeof SuperOverRecordSchema>;
export type T20SuperOverRecordV2 = z.infer<typeof T20SuperOverRecordV2Schema>;
export type ODISuperOverRecordV2 = z.infer<typeof ODISuperOverRecordV2Schema>;
export type T20SuperOverRecordV3 = z.infer<typeof T20SuperOverRecordV3Schema>;
export type T20SuperOverRecordV4 = z.infer<typeof T20SuperOverRecordV4Schema>;
export type AnySuperOverRecord = z.infer<typeof AnySuperOverRecordSchema>;
export type SuperOverInningsSummary = z.infer<typeof SuperOverInningsSummarySchema>;
export type SuperOverRoundSummary = z.infer<typeof SuperOverRoundSummarySchema>;
