import {
  DEFAULT_RELEASE_BUYOUT_PERCENT,
  MAX_CONTRACT_TERM_SEASONS,
  MAX_NEGOTIATION_ROUNDS_PER_WINDOW,
  MAX_PLAYER_ANNUAL_WAGE_K,
  MIN_CONTRACT_TERM_SEASONS,
  MIN_PLAYER_ANNUAL_WAGE_K,
  YOUTH_ROOKIE_ANNUAL_WAGE_K,
} from "@lcxxvi/contracts";
import { TieredSquadEconomyModelSchema, type TieredSquadEconomyModel } from "@lcxxvi/contracts/tiered";

/**
 * The tiered economy model constant (plan step 5, stage 2; design sections 13.5 and 13.9.5, owner decisions of
 * 2026-12-07). Pinned and unused: no game path reads it until stage 4. The wage, term, negotiation and buyout values are
 * the V1 model's. The free-agent pool bounds are the design's estimate for 24 clubs (48 to 120).
 */
export const TIERED_SQUAD_ECONOMY_MODEL_V1: TieredSquadEconomyModel = TieredSquadEconomyModelSchema.parse({
  modelVersion: "LC_SQUAD_ECONOMY_MODEL_TIERED_V1",
  calibrationStatus: "FICTIONAL_PLACEHOLDER",
  disclaimer:
    "Fictional tiered contract system: a wage budget per tier, a one-season relegation cushion, title bonuses, assisting fees and a capped cash top-up use deterministic gameplay parameters, not real club finance.",
  tierBudgetsK: [2500, 2100, 1750],
  relegationCushionPercent: 50,
  relegationCushionSeasons: 1,
  budgetFloorRule: "WAGES_OWED",
  minAnnualWageK: MIN_PLAYER_ANNUAL_WAGE_K,
  maxAnnualWageK: MAX_PLAYER_ANNUAL_WAGE_K,
  youthRookieAnnualWageK: YOUTH_ROOKIE_ANNUAL_WAGE_K,
  minContractTermSeasons: MIN_CONTRACT_TERM_SEASONS,
  maxContractTermSeasons: MAX_CONTRACT_TERM_SEASONS,
  maxNegotiationRounds: MAX_NEGOTIATION_ROUNDS_PER_WINDOW,
  releaseBuyoutPercent: DEFAULT_RELEASE_BUYOUT_PERCENT,
  minFreeAgentPoolSize: 48,
  maxFreeAgentPoolSize: 120,
  titleBonusK: 3000,
  assistingFeeK: 1500,
  cashTopUpLimitPercent: 25,
  cashTopUpRounding: "FLOOR_WHOLE_K",
  computerClubTopUpRule: "MAXIMUM_ALLOWED",
  wagesOwedAboveBudget: "CHARGE_CASH_THEN_HOLD",
});

const tierIndex = (tierNumber: number) => {
  if (!Number.isInteger(tierNumber) || tierNumber < 1 || tierNumber > 3) throw new Error(`LC_TIERED_ECONOMY_BAD_TIER: ${tierNumber}`);
  return tierNumber - 1;
};

/** The wage budget of a tier, in thousands (2,500 / 2,100 / 1,750). */
export function tierWageBudgetK(tierNumber: number, model: TieredSquadEconomyModel = TIERED_SQUAD_ECONOMY_MODEL_V1): number {
  return model.tierBudgetsK[tierIndex(tierNumber)]!;
}

/**
 * The budget of a club relegated into `tierNumber` for its first season there: the new tier's budget plus the cushion
 * percentage of the gap to the tier above (2,300 for tier 2, 1,925 for tier 3).
 */
export function relegationCushionBudgetK(tierNumber: number, model: TieredSquadEconomyModel = TIERED_SQUAD_ECONOMY_MODEL_V1): number {
  const index = tierIndex(tierNumber);
  if (index === 0) throw new Error("LC_TIERED_ECONOMY_NO_CUSHION_IN_TIER_1");
  const gap = model.tierBudgetsK[index - 1]! - model.tierBudgetsK[index]!;
  return model.tierBudgetsK[index]! + Math.floor((gap * model.relegationCushionPercent) / 100);
}

/** The most cash a club in `tierNumber` may add to its wage budget in a season, rounded down to whole thousands (625 / 525 / 437). */
export function cashTopUpLimitK(tierNumber: number, model: TieredSquadEconomyModel = TIERED_SQUAD_ECONOMY_MODEL_V1): number {
  return Math.floor((model.tierBudgetsK[tierIndex(tierNumber)]! * model.cashTopUpLimitPercent) / 100);
}
