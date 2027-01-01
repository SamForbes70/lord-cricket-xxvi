import { z } from "zod";
import { HashSchema, IDSchema } from "./core.js";

/**
 * The third star pack's reference (owner request 20; docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md, section 15): the six
 * stars, the three guests and the thirteen named cricketers a career started with, and the place each took, in the
 * pack's order. Only world state V27 holds it. The second pack's reference is unchanged and still stops at nine.
 */
export const TIERED_FEATURED_PACK_V3_ID = "featured-tiers-24-03" as const;
export const TieredFeaturedPlayersRefV3Schema = z.strictObject({
  featuredPackId: z.literal(TIERED_FEATURED_PACK_V3_ID),
  featuredPackCanonicalSha256: HashSchema,
  players: z.array(z.strictObject({ featuredId: IDSchema, playerId: IDSchema })).min(1).max(22),
});
export type TieredFeaturedPlayersRefV3 = z.infer<typeof TieredFeaturedPlayersRefV3Schema>;
