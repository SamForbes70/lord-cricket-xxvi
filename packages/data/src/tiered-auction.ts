import { TieredAuctionConfigSchema, type TieredAuctionConfig } from "@lcxxvi/contracts/tiered";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md): the rules a new three-tier career's pre-season auction runs
 * under. The bid step is the owner's (item 73, 14 December 2026: "5%, minimum 25k (Recommended)"): each new bid beats
 * the current one by 5% of it, at least 25k, rounded to the nearest 5k. The squad target of 20 is owner decision 25.
 * The rest is PROPOSED, not yet owner-approved (owner questions in the stage report):
 *
 * - The first bid on a lot is 0k, so a club with no cash can still take a player no richer club wants.
 * - A computer-run club keeps back its tier's cash top-up limit (625k, 525k or 437k) for next season's wage budget.
 * - A computer-run club values a player it believes rated 40 or less at the opening bid only, and one rated 40 higher
 *   (80) at its full share of spendable cash for each open slot.
 */
export const TIERED_AUCTION_CONFIG_PROPOSED_V1: TieredAuctionConfig = TieredAuctionConfigSchema.parse({
  configVersion: "LC_TIERED_AUCTION_CONFIG_V1",
  bidStepPercent: 5,
  bidStepMinimumK: 25,
  bidRoundingK: 5,
  openingBidK: 0,
  computerSquadTarget: 20,
  computerReservePercentOfTopUpLimit: 100,
  computerValueFloorRating: 40,
  computerValueSpanRating: 40,
});
