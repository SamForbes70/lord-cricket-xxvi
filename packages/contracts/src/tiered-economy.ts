import { z } from "zod";
import { CounterSchema, HashSchema, IDSchema, PlayerSchema, PositiveCounterSchema } from "./core.js";
import { MAX_PERSISTENT_SEASONS } from "./persistent-world.js";
import {
  ContractOriginSchema,
  EconomyTransactionLedgerEntrySchema,
  FreeAgentEntryReasonSchema,
  MAX_CONTRACT_TERM_SEASONS,
  MAX_NEGOTIATION_ROUNDS_PER_WINDOW,
  MIN_CONTRACT_TERM_SEASONS,
  NegotiationWindowStateSchema,
  SeasonEconomyTransitionSummarySchema,
} from "./squad-economy.js";
import { TierIdSchema, TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";

/**
 * Plan step 5, stage 2: tier money and club cash (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, sections 13.5
 * and 13.9.5; owner decisions M1 to M5 of 8 December and N1 to N6 of 9 December 2026). New versions only:
 * `LC_SQUAD_ECONOMY_MODEL_FICTIONAL_V1`, `LC_SQUAD_ECONOMY_STATE_V1` and the ledger entry V1 are unchanged, and the
 * eight-team world has no cash. No game path reads any of these yet.
 */
export const TIERED_SQUAD_ECONOMY_MODEL_VERSION = "LC_SQUAD_ECONOMY_MODEL_TIERED_V1" as const;
export const CLUB_BUDGET_STATE_V2_VERSION = "LC_CLUB_BUDGET_STATE_V2" as const;
export const CLUB_CASH_STATE_VERSION = "LC_CLUB_CASH_STATE_V1" as const;
export const CLUB_CASH_LEDGER_ENTRY_VERSION = "LC_CLUB_CASH_LEDGER_ENTRY_V1" as const;
export const SQUAD_ECONOMY_STATE_V2_VERSION = "LC_SQUAD_ECONOMY_STATE_V2" as const;

/**
 * `LC_SQUAD_ECONOMY_MODEL_TIERED_V1`: the V1 model's fields except the single `annualClubWageBudgetK`, plus one wage
 * budget per tier, the relegation cushion, the 24-club free-agent pool bounds, the budget floor rule, and the cash rules.
 */
export const TieredSquadEconomyModelSchema = z.strictObject({
  modelVersion: z.literal(TIERED_SQUAD_ECONOMY_MODEL_VERSION),
  calibrationStatus: z.literal("FICTIONAL_PLACEHOLDER"),
  disclaimer: z.string().min(1).max(400),
  tierBudgetsK: z.tuple([
    z.number().int().min(500).max(20000),
    z.number().int().min(500).max(20000),
    z.number().int().min(500).max(20000),
  ]),
  relegationCushionPercent: z.number().int().min(0).max(100),
  relegationCushionSeasons: z.literal(1),
  budgetFloorRule: z.literal("WAGES_OWED"),
  minAnnualWageK: z.number().int().min(20).max(100),
  maxAnnualWageK: z.number().int().min(200).max(1000),
  youthRookieAnnualWageK: z.number().int().min(25).max(100),
  minContractTermSeasons: z.literal(MIN_CONTRACT_TERM_SEASONS),
  maxContractTermSeasons: z.literal(MAX_CONTRACT_TERM_SEASONS),
  maxNegotiationRounds: z.literal(MAX_NEGOTIATION_ROUNDS_PER_WINDOW),
  releaseBuyoutPercent: z.number().int().min(0).max(100),
  minFreeAgentPoolSize: z.number().int().min(8).max(64),
  maxFreeAgentPoolSize: z.number().int().min(16).max(128),
  titleBonusK: z.number().int().min(0).max(20000),
  assistingFeeK: z.number().int().min(0).max(20000),
  cashTopUpLimitPercent: z.number().int().min(0).max(100),
  cashTopUpRounding: z.literal("FLOOR_WHOLE_K"),
  computerClubTopUpRule: z.literal("MAXIMUM_ALLOWED"),
  wagesOwedAboveBudget: z.literal("CHARGE_CASH_THEN_HOLD"),
});

/**
 * The basis of a club's budget for a season. When more than one applies, the first that holds in this order is
 * recorded (stage 2 deviation, docs/pavilion/step5/STAGE2_CONTRACTS_AND_DATA.md): held at wages owed; a cash top-up;
 * the relegation cushion; the tier figure. `cushionK`, `cashTopUpK` and `cashChargedK` always carry the amounts.
 */
export const ClubBudgetBasisSchema = z.enum(["TIER", "TIER_WITH_CUSHION", "TIER_WITH_CASH", "HELD_AT_WAGES_OWED"]);

/** `LC_CLUB_BUDGET_STATE_V2`: the V1 fields (`annualWageBudgetK` is the budget in force) plus tier, cushion, cash and basis. */
export const ClubBudgetStateV2Schema = z.strictObject({
  budgetStateVersion: z.literal(CLUB_BUDGET_STATE_V2_VERSION),
  teamId: IDSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  annualWageBudgetK: z.number().int().min(500).max(20000),
  committedWagesK: CounterSchema.max(20000),
  deadCapWagesK: CounterSchema.max(20000),
  pendingOfferReservedWagesK: CounterSchema.max(20000),
  availableWageSpaceK: CounterSchema.max(20000),
  tierId: TierIdSchema,
  tierBudgetK: z.number().int().min(500).max(20000),
  cushionK: CounterSchema.max(20000),
  cashTopUpK: CounterSchema.max(20000),
  cashChargedK: CounterSchema.max(20000),
  basis: ClubBudgetBasisSchema,
});

/** `PlayerContractV2`: the V1 contract with a player's clubs up to 24. */
export const PlayerContractV2Schema = z.strictObject({
  contractId: IDSchema,
  playerId: IDSchema,
  teamId: IDSchema,
  signedSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  startsSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS + 1),
  expiresAfterSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS + 5),
  annualWageK: z.number().int().min(20).max(1000),
  origin: ContractOriginSchema,
  careerTeamIds: z.array(IDSchema).min(1).max(TIERED_WORLD_TEAM_COUNT),
});

/** `FreeAgentRecordV2`: the V1 free agent with a player's clubs up to 24. */
export const FreeAgentRecordV2Schema = z.strictObject({
  playerId: IDSchema,
  player: PlayerSchema,
  enteredMarketSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  enteredReason: FreeAgentEntryReasonSchema,
  previousTeamId: IDSchema.nullable(),
  careerTeamIds: z.array(IDSchema).max(TIERED_WORLD_TEAM_COUNT),
  restrictedFromSigningTeamId: IDSchema.nullable(),
  restrictedSeasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS).nullable(),
  askingAnnualWageK: z.number().int().min(20).max(1000),
  preferredTermSeasons: z.number().int().min(1).max(MAX_CONTRACT_TERM_SEASONS),
});

export const ClubCashTransactionTypeSchema = z.enum(["TITLE_BONUS", "ASSISTING_FEE", "WAGE_BUDGET_TOP_UP", "WAGES_OWED_CHARGE"]);

export const ClubCashLedgerEntryCoreSchema = z.strictObject({
  ledgerEntryVersion: z.literal(CLUB_CASH_LEDGER_ENTRY_VERSION),
  sequence: PositiveCounterSchema,
  entryId: IDSchema,
  seasonNumber: PositiveCounterSchema.max(MAX_PERSISTENT_SEASONS),
  date: z.iso.date(),
  teamId: IDSchema,
  tierId: TierIdSchema,
  type: ClubCashTransactionTypeSchema,
  creditK: CounterSchema,
  debitK: CounterSchema,
  balanceAfterK: CounterSchema,
  summary: z.string().min(1).max(320),
  prevEntrySha256: HashSchema.nullable(),
});

/** `LC_CLUB_CASH_LEDGER_ENTRY_V1`: one payment or spend, hash-chained to the entry before it, as the economy ledger is. */
export const ClubCashLedgerEntrySchema = z.strictObject({ ...ClubCashLedgerEntryCoreSchema.shape, entrySha256: HashSchema });

export const ClubCashBalanceSchema = z.strictObject({
  teamId: IDSchema,
  balanceK: CounterSchema,
});

/** The user's standing setting (N4): "as much as allowed" (the default), a fixed amount each season, or none. */
export const CashTopUpSettingSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("AS_MUCH_AS_ALLOWED") }),
  z.strictObject({ mode: z.literal("FIXED_AMOUNT"), amountK: PositiveCounterSchema.max(20000) }),
  z.strictObject({ mode: z.literal("NONE") }),
]);

/** `LC_CLUB_CASH_STATE_V1`: one balance a club (whole thousands, never below 0), the user's top-up setting and the cash ledger. */
export const ClubCashStateSchema = z.strictObject({
  cashStateVersion: z.literal(CLUB_CASH_STATE_VERSION),
  balances: z.array(ClubCashBalanceSchema).length(TIERED_WORLD_TEAM_COUNT),
  userTopUpSetting: CashTopUpSettingSchema,
  ledger: z.array(ClubCashLedgerEntrySchema).max(50000),
});

export const SquadEconomyStateV2CoreSchema = z.strictObject({
  economyVersion: z.literal(SQUAD_ECONOMY_STATE_V2_VERSION),
  model: TieredSquadEconomyModelSchema,
  contracts: z.array(PlayerContractV2Schema).min(22).max(10000),
  freeAgents: z.array(FreeAgentRecordV2Schema).max(2000),
  clubBudgets: z.array(ClubBudgetStateV2Schema).length(TIERED_WORLD_TEAM_COUNT),
  cash: ClubCashStateSchema,
  negotiationWindow: NegotiationWindowStateSchema,
  ledger: z.array(EconomyTransactionLedgerEntrySchema).min(1).max(50000),
  appliedCommandIds: z.array(IDSchema).max(10000),
  transitions: z.array(SeasonEconomyTransitionSummarySchema).max(MAX_PERSISTENT_SEASONS),
});

/** `LC_SQUAD_ECONOMY_STATE_V2`: the tiered model, V2 contracts and free agents, 24 club budgets and the club cash state. */
export const SquadEconomyStateV2Schema = z.strictObject({ ...SquadEconomyStateV2CoreSchema.shape, economySha256: HashSchema });

export type TieredSquadEconomyModel = z.infer<typeof TieredSquadEconomyModelSchema>;
export type ClubBudgetBasis = z.infer<typeof ClubBudgetBasisSchema>;
export type ClubBudgetStateV2 = z.infer<typeof ClubBudgetStateV2Schema>;
export type PlayerContractV2 = z.infer<typeof PlayerContractV2Schema>;
export type FreeAgentRecordV2 = z.infer<typeof FreeAgentRecordV2Schema>;
export type ClubCashTransactionType = z.infer<typeof ClubCashTransactionTypeSchema>;
export type ClubCashLedgerEntryCore = z.infer<typeof ClubCashLedgerEntryCoreSchema>;
export type ClubCashLedgerEntry = z.infer<typeof ClubCashLedgerEntrySchema>;
export type ClubCashBalance = z.infer<typeof ClubCashBalanceSchema>;
export type CashTopUpSetting = z.infer<typeof CashTopUpSettingSchema>;
export type ClubCashState = z.infer<typeof ClubCashStateSchema>;
export type SquadEconomyStateV2Core = z.infer<typeof SquadEconomyStateV2CoreSchema>;
export type SquadEconomyStateV2 = z.infer<typeof SquadEconomyStateV2Schema>;
