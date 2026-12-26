import { z } from "zod";
import { CounterSchema, IDSchema } from "./core.js";
import {
  BALL_CHOOSERS, BALL_KINDS, BALL_LENGTHS, BALL_MOVES_FROM, BALL_PATHS, BALL_READS, BOWLED_LENGTHS, T20_BALL_RECORD_VERSION, type T20BallRecord,
} from "./ball-record.js";
/**
 * The payload of the `BALL_RECORDED` event that LC_T20_MATCH_V4 writes after every delivery (ball-record.ts explains each
 * field and who may see it). Strict: a later engine that needs another field takes a new version.
 */
export const T20BallRecordSchema = z.strictObject({
  version: z.literal(T20_BALL_RECORD_VERSION),
  attemptOrdinal: CounterSchema, inningsIndex: z.union([z.literal(0), z.literal(1)]), legalBallsBefore: CounterSchema.max(119),
  bowlerId: IDSchema, strikerId: IDSchema, chosenBy: z.enum(BALL_CHOOSERS),
  meant: z.strictObject({ kind: z.enum(BALL_KINDS), length: z.enum(BALL_LENGTHS) }),
  bowled: z.strictObject({ length: z.enum(BOWLED_LENGTHS), moved: z.boolean(), path: z.enum(BALL_PATHS), movesFrom: z.enum(BALL_MOVES_FROM) }),
  read: z.enum(BALL_READS).nullable(),
  speedTenths: CounterSchema.min(400).max(1700),
  effort: z.enum(["CONSERVE", "NORMAL", "MAXIMUM"]),
}) satisfies z.ZodType<T20BallRecord>;
