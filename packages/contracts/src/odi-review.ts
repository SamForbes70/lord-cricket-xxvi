import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { ODICommandSchema, ODIMatchExecutionManifestV2Schema } from "./odi-match.js";
import { MatchUmpiresSetupSchema, T20_REVIEW_NOTE_VERSION, T20_REVIEW_RECORD_VERSION, T20AppealEventSchema, T20ReviewEventSchema, T20ReviewNoteSchema, T20ReviewStateSchema } from "./t20-review.js";
import { ODIMatchSetupRequestV3Schema } from "./world.js";
/**
 * ADR 053: one-day matches whose umpires can be wrong, with player reviews. The shapes only: `@lcxxvi/simulation/odi-review` plays
 * them, no screen does yet, and no older union, set-up, command list or manifest knows them. The umpires, the places, the
 * readings and the evidence are the T20 ones (t20-review.ts) and are not said again. This file is an entry of its own,
 * `@lcxxvi/contracts/odi-review`, so no page carries it before a match uses it.
 */
export const ODI_MATCH_V3_VERSION = "LC_ODI_MATCH_V3" as const;
export const ODI_SETUP_V4_VERSION = "LC_ODI_SETUP_V4" as const;
/** V3's set-up request with the match's three umpires. */
export const ODIMatchSetupRequestV4Schema = ODIMatchSetupRequestV3Schema.extend({ setupVersion: z.literal(ODI_SETUP_V4_VERSION), umpires: MatchUmpiresSetupSchema });

/** Everything about appeals and reviews that is the same for every umpire. The figures are in `@lcxxvi/data/odi-umpires`. */
export const ODI_REVIEW_POLICY_VERSION = "LC_ODI_REVIEW_POLICY_V1" as const;
export const ODIMatchExecutionManifestV3Schema = ODIMatchExecutionManifestV2Schema.extend({
  engine: z.literal(ODI_MATCH_V3_VERSION), reviewPolicy: z.literal(ODI_REVIEW_POLICY_VERSION), reviewPolicyHash: HashSchema,
});
/** V3's own command list: every older command, and the answer to a review. `ODICommandSchema` is unchanged, so an older match refuses the answer. */
export const ODICommandV3Schema = z.discriminatedUnion("kind", [
  ...ODICommandSchema.options,
  z.strictObject({ commandId: IDSchema, expectedRevision: CounterSchema, actorId: IDSchema, kind: z.literal("REVIEW_DECISION"), payload: z.strictObject({ teamId: IDSchema, review: z.boolean() }) }),
]);

/* ---- The two events, and what waits between them. T20's, with an innings of 300 balls. ---- */
export const ODI_REVIEW_RECORD_VERSION = "LC_ODI_REVIEW_RECORD_V1" as const;
export const ODIAppealEventSchema = T20AppealEventSchema.extend({ version: z.literal(ODI_REVIEW_RECORD_VERSION), legalBallsBefore: CounterSchema.max(299) });
/** The checks between the fields are T20's own, asked of the same fields, so the two can never drift apart. */
const asT20 = <T>(schema: z.ZodType, t20: (v: T) => unknown) => (v: T, ctx: z.RefinementCtx) => { for (const { message } of schema.safeParse(t20(v)).error?.issues ?? []) ctx.addIssue({ code: "custom", message }); };
/** The outcome must be the one the evidence gives. */
export const ODIReviewEventSchema = z.strictObject({ ...T20ReviewEventSchema.shape, version: z.literal(ODI_REVIEW_RECORD_VERSION) })
  .superRefine(asT20(T20ReviewEventSchema, (r) => ({ ...r, version: T20_REVIEW_RECORD_VERSION })));
export const ODIReviewStateSchema = T20ReviewStateSchema.extend({ pending: ODIAppealEventSchema.nullable() });

/* ---- What a computer captain is told ---- */
export const ODI_REVIEW_NOTE_VERSION = "LC_ODI_REVIEW_NOTE_V1" as const;
export const ODIReviewNoteSchema = z.strictObject({ ...T20ReviewNoteSchema.shape, version: z.literal(ODI_REVIEW_NOTE_VERSION), ballsLeft: PositiveCounterSchema.max(300) })
  .superRefine(asT20(T20ReviewNoteSchema, (n) => ({ ...n, version: T20_REVIEW_NOTE_VERSION, ballsLeft: 1 })));

export type ODIMatchSetupRequestV4 = z.infer<typeof ODIMatchSetupRequestV4Schema>;
export type ODIMatchExecutionManifestV3 = z.infer<typeof ODIMatchExecutionManifestV3Schema>;
export type ODICommandV3 = z.infer<typeof ODICommandV3Schema>;
export type ODIAppealEvent = z.infer<typeof ODIAppealEventSchema>;
export type ODIReviewEvent = z.infer<typeof ODIReviewEventSchema>;
export type ODIReviewState = z.infer<typeof ODIReviewStateSchema>;
export type ODIReviewNote = z.infer<typeof ODIReviewNoteSchema>;
