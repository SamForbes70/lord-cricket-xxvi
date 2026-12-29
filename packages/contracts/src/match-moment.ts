import { z } from "zod";
import { CounterSchema, PositiveCounterSchema } from "./core.js";
/**
 * ADR 052: an unusual moment that counts. The match's set-up fixes the moment, its innings, its over and its consequence
 * before the first ball, and the match writes one event when it happens. The formats share these shapes; the numbers, the
 * draw and the words are in `@lcxxvi/data/moments`.
 */
export const MATCH_MOMENT_VERSION = "LC_MATCH_MOMENT_V1" as const;
/** Which match has which moment. V1 chose pictures only and is never named by a set-up. */
export const MOMENT_DRAW_V2_VERSION = "LC_UNUSUAL_MOMENT_DRAW_V2" as const;
/** V1 took three overs from a one-day match, and was never in a released build, so nothing reads it (ADR 052). */
export const MOMENT_CONSEQUENCES_VERSION = "LC_MOMENT_CONSEQUENCES_V2" as const;
export const MATCH_MOMENT_IDS = ["bees", "toast", "wombat", "dog", "sprinklers", "lights", "balloon", "kangaroo", "tent", "car", "proposal"] as const;
export const MatchMomentIdSchema = z.enum(MATCH_MOMENT_IDS);
export const MOMENT_CONSEQUENCE_KINDS = ["NONE", "REST", "DAMP_BALL", "OVERS_LOST", "SCUFFED_PITCH", "TIME_LOST"] as const;
const Points = CounterSchema.max(10_000);
/** Every figure is written out, so a replay never looks one up. `kind` is the main one, for the words; five-day moments can have two. */
export const MomentConsequenceSchema = z.strictObject({
  kind: z.enum(MOMENT_CONSEQUENCE_KINDS),
  /** Stamina every player gets back, in basis points. */
  restBp: Points,
  /** For this many overs of the same innings the pitch's help to seam and to spin is this much less. */
  dampOvers: CounterSchema.max(10), dampBp: Points,
  /** Overs a side loses: both sides in the first innings, the chasing side only in the second. */
  oversLost: CounterSchema.max(10),
  /** Added to the pitch's help to spin for the rest of the match. */
  scuffBp: Points,
  /** Minutes off the day's play (five-day matches only). */
  minutesLost: CounterSchema.max(30),
});
/** `innings` counts from 0. `over` is the completed over after which play stops, or the first safe one after it. */
export const PlannedMomentSchema = z.strictObject({
  id: MatchMomentIdSchema, innings: CounterSchema.max(3), over: PositiveCounterSchema.max(90), consequence: MomentConsequenceSchema,
});
/** Why a match has no moment whatever its name says. */
export const MOMENT_EXEMPTIONS = ["COMPUTER_CLUBS", "GUIDED_FIRST_MATCH"] as const;
/** The set-up's one new entry. Most matches have `planned: null`. */
export const MatchMomentSetupSchema = z.strictObject({
  version: z.literal(MATCH_MOMENT_VERSION), draw: z.literal(MOMENT_DRAW_V2_VERSION), consequences: z.literal(MOMENT_CONSEQUENCES_VERSION),
  exempt: z.enum(MOMENT_EXEMPTIONS).nullable(), planned: PlannedMomentSchema.nullable(),
});
/** The event's name in every match engine that has moments. */
export const MOMENT_EVENT_TYPE = "MOMENT_OCCURRED" as const;
/** What the event says in a limited-overs match: `over` is when it really happened, `ballLimits` are both innings from now on. */
export const LimitedOversMomentEventSchema = z.strictObject({
  type: z.literal(MOMENT_EVENT_TYPE), version: z.literal(MATCH_MOMENT_VERSION),
  id: MatchMomentIdSchema, innings: z.union([z.literal(0), z.literal(1)]), over: PositiveCounterSchema.max(50), consequence: MomentConsequenceSchema,
  ballLimits: z.tuple([PositiveCounterSchema, PositiveCounterSchema]),
  /** Set only when a chase lost overs. */
  target: z.strictObject({ before: PositiveCounterSchema, after: PositiveCounterSchema }).nullable(),
});
export type MatchMomentId = z.infer<typeof MatchMomentIdSchema>;
export type MomentConsequence = z.infer<typeof MomentConsequenceSchema>;
export type PlannedMoment = z.infer<typeof PlannedMomentSchema>;
export type MomentExemption = (typeof MOMENT_EXEMPTIONS)[number];
export type MatchMomentSetup = z.infer<typeof MatchMomentSetupSchema>;
export type LimitedOversMomentEvent = z.infer<typeof LimitedOversMomentEventSchema>;
