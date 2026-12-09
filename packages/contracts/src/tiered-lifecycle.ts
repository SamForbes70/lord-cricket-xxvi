import { z } from "zod";
import { HashSchema, IDSchema, PlayerSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import { PlayerLifecycleStateV2CoreSchema } from "./player-lifecycle.js";
import { TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";

/**
 * Plan step 5, stage 3 part B (docs/pavilion/step5/STAGE3B_ECONOMY_AND_LIFECYCLE.md): the player lifecycle of the
 * 24-club world. Lifecycle V2 (`LC_PLAYER_LIFECYCLE_STATE_V2_BOUNDED_PACKS`) keeps a retired player's clubs to at most
 * 8 (`RetiredPlayerRecordSchema`), which a 24-club career can exceed; these are new versions, and every V1 and V2
 * schema is unchanged. Nothing persists them yet (world state V8 is wired to them in stage 3 part C).
 *
 * The development report (`PlayerSeasonDevelopmentReportSchema`, `matchesPlayed` at most 56) is not versioned: a player
 * plays at most 14 club fixtures and 6 internationals a season, so it fits.
 */
export const PLAYER_LIFECYCLE_STATE_V3_VERSION = "LC_PLAYER_LIFECYCLE_STATE_V3_TIERED" as const;

/** `RetiredPlayerRecordV2`: the V1 retired record with a player's clubs up to 24. */
export const RetiredPlayerRecordV2Schema = z.strictObject({
  playerId: IDSchema,
  player: PlayerSchema,
  debutSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  retiredAfterSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  retiredCalendarYear: z.number().int().min(1900).max(9999),
  ageAtRetirement: z.number().int().min(18).max(65),
  lastTeamId: IDSchema,
  careerTeamIds: z.array(IDSchema).min(1).max(TIERED_WORLD_TEAM_COUNT),
  retirementReason: z.enum(["AGE_AND_WORKLOAD", "VETERAN_TRANSITION", "MANDATORY_AGE_LIMIT"]),
});

/** `LC_PLAYER_LIFECYCLE_STATE_V3_TIERED`: lifecycle V2 (two embedded roster packs) with V2 retired records. */
export const PlayerLifecycleStateV3CoreSchema = PlayerLifecycleStateV2CoreSchema.extend({
  lifecycleVersion: z.literal(PLAYER_LIFECYCLE_STATE_V3_VERSION),
  retiredPlayers: z.array(RetiredPlayerRecordV2Schema).max(10000),
});

export const PlayerLifecycleStateV3Schema = z.strictObject({
  ...PlayerLifecycleStateV3CoreSchema.shape,
  lifecycleSha256: HashSchema,
});

export type RetiredPlayerRecordV2 = z.infer<typeof RetiredPlayerRecordV2Schema>;
export type PlayerLifecycleStateV3Core = z.infer<typeof PlayerLifecycleStateV3CoreSchema>;
export type PlayerLifecycleStateV3 = z.infer<typeof PlayerLifecycleStateV3Schema>;
