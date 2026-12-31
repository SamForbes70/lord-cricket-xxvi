import { z } from "zod";
import { MatchMomentSetupSchema } from "./match-moment.js";
import { CALIBRATED_T20_05_MODEL_ID, CALIBRATED_T20_06_MODEL_ID } from "./probability.js";
import { RosterMatchPreparationSchema } from "./roster-import.js";
import { StartingTirednessSchema } from "./starting-tiredness.js";
import { T20MatchExecutionManifestV6Schema } from "./t20-review.js";
/**
 * ADR 054: a roster T20 match on calibrated-t20-05 or calibrated-t20-06, with an unusual moment and umpires who can be wrong, for careers. The shapes
 * only: `@lcxxvi/simulation/roster-t20-review` plays it, and no career names it yet. An entry of its own,
 * `@lcxxvi/contracts/roster-t20-review`, so no page carries it. V2 and V3 roster matches and their schemas are unchanged.
 */
export const ROSTER_T20_MATCH_V4_VERSION = "LC_T20_MATCH_ROSTER_V4" as const;
export const ROSTER_T20_SETUP_V4_VERSION = "LC_T20_ROSTER_SETUP_V4" as const;
/**
 * What a caller asks for: a roster match, and the unusual moment its career gave it. The roster engine stores the moment as
 * given, because one match cannot know how many its career has played. The career checks it when the result comes back, and the
 * starting tiredness with it.
 * The umpires are not asked for: they come from the match's own name.
 */
export const RosterT20MatchRequestV4Schema = RosterMatchPreparationSchema.extend({
  setupVersion: z.literal(ROSTER_T20_SETUP_V4_VERSION), format: z.literal("T20"), moment: MatchMomentSetupSchema, startingTiredness: StartingTirednessSchema,
  /** The eight-club world's is calibrated-t20-05 and the three-tier world's calibrated-t20-06: the same numbers with each world's own named speeds. */
  modelId: z.enum([CALIBRATED_T20_05_MODEL_ID, CALIBRATED_T20_06_MODEL_ID]),
});
/** V6's manifest under the roster engine's name. */
export const RosterT20ExecutionManifestV4Schema = T20MatchExecutionManifestV6Schema.extend({ engine: z.literal(ROSTER_T20_MATCH_V4_VERSION) });
export type RosterT20MatchRequestV4 = z.infer<typeof RosterT20MatchRequestV4Schema>;
export type RosterT20ExecutionManifestV4 = z.infer<typeof RosterT20ExecutionManifestV4Schema>;
