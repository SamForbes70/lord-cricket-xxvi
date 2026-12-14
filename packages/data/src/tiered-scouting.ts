import { TieredScoutingConfigSchema, type TieredScoutingConfig } from "@lcxxvi/contracts/tiered";

/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md): the scouting rules a new three-tier career
 * is played under (owner items 58 to 60). The owner accepted these numbers as proposed under item 63 of 13 December
 * 2026 ("Accept as proposed").
 *
 * - BASIC costs nothing, so a club with no cash (every club in season 1) still has estimates.
 * - A range's width is the level's base width, narrowed by half a rating point for each match the club has seen of
 *   the player (counted to 24 matches, about two seasons in the same tier), never below the level's floor.
 * - A computer-run club buys the dearest level whose fee is at most 10% of its cash at the pre-season.
 */
export const TIERED_SCOUTING_CONFIG_V1: TieredScoutingConfig = TieredScoutingConfigSchema.parse({
  configVersion: "LC_TIERED_SCOUTING_CONFIG_V1",
  levels: [
    { level: "BASIC", feeK: 0, baseWidth: 20, floorWidth: 8 },
    { level: "GOOD", feeK: 300, baseWidth: 14, floorWidth: 6 },
    { level: "ELITE", feeK: 750, baseWidth: 8, floorWidth: 4 },
  ],
  narrowTenthsPerMatchSeen: 5,
  matchesSeenCap: 24,
  computerFeeShareOfCashPercent: 10,
});
