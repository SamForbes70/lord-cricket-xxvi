import {
  compareCodePoints,
  MAX_ACTIVE_TEAM_SQUAD_SIZE,
  MAX_NEGOTIATION_ROUNDS_PER_WINDOW,
  MIN_ACTIVE_TEAM_SQUAD_SIZE,
  NegotiationWindowStateSchema,
  PlayerSchema,
  SeasonEconomyTransitionSummarySchema,
  type EconomyTransactionLedgerEntry,
  type FictionalSquadEconomyModel,
  type PersistentWorldIdentity,
  type Player,
  type SeasonEconomyTransitionSummary,
  type WorldPack,
} from "@lcxxvi/contracts";
import {
  CLUB_BUDGET_STATE_V2_VERSION,
  CLUB_CASH_LEDGER_ENTRY_VERSION,
  CLUB_CASH_STATE_VERSION,
  ClubBudgetStateV2Schema,
  ClubCashLedgerEntryCoreSchema,
  ClubCashLedgerEntrySchema,
  ClubCashStateSchema,
  FreeAgentRecordV2Schema,
  PlayerContractV2Schema,
  RetiredPlayerRecordV2Schema,
  SQUAD_ECONOMY_STATE_V2_VERSION,
  SquadEconomyStateV2CoreSchema,
  SquadEconomyStateV2Schema,
  type CashTopUpSetting,
  type ClubBudgetBasis,
  type ClubBudgetStateV2,
  type ClubCashLedgerEntry,
  type ClubCashState,
  type FreeAgentRecordV2,
  type PlayerContractV2,
  type PlayerLifecycleStateV3,
  type RetiredPlayerRecordV2,
  type SquadEconomyStateV2,
  type SquadEconomyStateV2Core,
  type TierId,
  type TieredSquadEconomyModel,
  CLUB_CASH_LEDGER_ENTRY_V2_VERSION,
  CLUB_CASH_STATE_V2_VERSION,
  ClubCashLedgerEntryV2CoreSchema,
  ClubCashLedgerEntryV2Schema,
  ClubCashStateV2Schema,
  SQUAD_ECONOMY_STATE_V3_VERSION,
  SquadEconomyStateV3CoreSchema,
  SquadEconomyStateV3Schema,
  type ClubCashLedgerEntryV2,
  type ClubCashStateV2,
  type ClubCashTransactionTypeV2,
  type ScoutingLevel,
  type SquadEconomyStateV3,
  type SquadEconomyStateV3Core,
  type TieredScoutingStateV1,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { cashTopUpLimitK, relegationCushionBudgetK, TIERED_SQUAD_ECONOMY_MODEL_V1 } from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import { advancePlayerLifecycleAtSeasonClose, playerAgeInSeason, sealPlayerLifecycleState } from "./player-lifecycle.js";
import {
  appendLedgerEntry,
  buildBalancedFreeAgentAdditions,
  buildPublicMarketPlayerView,
  estimatePlayerMarketWageK,
  FICTIONAL_SQUAD_ECONOMY_MODEL_V1,
  generateUnattachedFreeAgent,
  preferredContractTermSeasons,
  publicPlayerRoleRating,
  syncLifecycleWithWorldRosterMutation,
  verifyEconomyLedgerChain,
  type RecentPlayerSeasonStatsSummary,
} from "./squad-economy.js";
import { tieredLifecycleFromV2View, tieredLifecycleV2View, validateTieredLifecycleState } from "./tiered-lifecycle.js";
import type { SeasonEndResult } from "./tiered-tables.js";
import {
  computerScoutingLevel, createScoutingKnowledgeMaker, estimatedRoleRating, scoutedFromEntry, scoutingLevelRule, userScoutingLevel, type ClubScoutingPurchase,
  type ScoutingKnowledgeMaker,
} from "./tiered-scouting.js";

/**
 * Stage 7A: the three-tier economy in either version. V3 (`LC_SQUAD_ECONOMY_STATE_V3`) is V2 with cash state V2, whose
 * ledger keeps its V1 entries and adds V2 entries (which may be scouting fees). A V2 economy runs exactly as before.
 */
export type TieredEconomyState = SquadEconomyStateV2 | SquadEconomyStateV3;
type TieredEconomyCore = SquadEconomyStateV2Core | SquadEconomyStateV3Core;
type TieredCashState = ClubCashState | ClubCashStateV2;
type TieredCashEntry = ClubCashLedgerEntry | ClubCashLedgerEntryV2;
const isV3Economy = (economy: { economyVersion: string }) => economy.economyVersion === SQUAD_ECONOMY_STATE_V3_VERSION;

/**
 * Plan step 5, stage 3 part B: tier money and club cash (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, sections
 * 13.2 to 13.4 and 13.9; owner decisions M1 to M5 of 8 December and N1 to N6 of 9 December 2026). Headless and in
 * memory: nothing here is persisted (world state V8 is part C).
 *
 * At each rollover, in the design's order (section 13.9.2):
 *   1. the final tables and the tier moves (given: `SeasonEndResult`);
 *   2. payments credited to cash: 3,000k to each tier winner, 1,500k to each promoted or relegated club;
 *   3. for each club, in team id order: the base budget (the new tier's figure, plus the one-season cushion if it was
 *      relegated now); the cash top-up (the smallest of its balance, 25% of its tier figure and, for the user's club,
 *      its standing setting); then the wages it owes for the new season above that, charged to cash as far as the
 *      balance goes; the budget is the larger of that total and the wages owed ("held at wages owed");
 *   4. the existing season-close steps (lifecycle ageing, development, retirement and youth; renewals, expiries, youth
 *      contracts, free agents and the squad floor) on that budget, as the eight-team economy runs them on its one
 *      figure.
 *
 * The season-close economy steps are the eight-team function's (`advanceLifecycleAndEconomyAtSeasonClose`) with each
 * read of the single club budget replaced by the club's own budget, and V2 contracts and free agents (a player's clubs
 * up to 24). The eight-team function is not changed, so the eight-team world's bytes cannot move.
 */
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const tierNumber = (tierId: TierId) => TIER_IDS.indexOf(tierId) + 1;
const TIERED_CAREER_TEAM_LIMIT = 24;
/** The initial free-agent pool: the eight-team world's 18, three times (24 clubs); inside the 48 to 120 bounds. */
export const TIERED_INITIAL_FREE_AGENT_POOL_SIZE = 54;
const INITIAL_SQUAD_CAP_PERCENT = 86;
const RENEWAL_CEILING_PERCENT = 90;
/**
 * Owner decision 25, layer 1 (9 December 2026): in the 24-club world computer clubs sign free agents up to 20, the size
 * clubs start at. The eight-team world's season close keeps its 19.
 */
export const TIERED_FREE_AGENT_SIGNING_TARGET = 20;

/**
 * Owner decision 26 (9 December 2026): the order clubs take their turn at the rollover's squad steps (youth contracts,
 * free-agent signings, the squad floor), weakest first. The bottom club of tier 3 picks first and the tier 1 champion
 * picks last, by the final tables just finished: tier 3, then tier 2, then tier 1, each from the last place up.
 */
export function tieredFreeAgentPickOrder(finalTables: TieredTiers): string[] {
  assertTieredEconomy(finalTables.length === 3 && finalTables.every((t) => t.length === 8) && new Set(finalTables.flat()).size === 24, "PICK_ORDER_TABLES");
  return [...finalTables].reverse().flatMap((table) => [...table].reverse());
}

function assertTieredEconomy(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_ECONOMY_${code}`);
}

/**
 * The player market of the tiered model is the V1 model's (owner M3: one market, 35k to 450k), so asking wages and
 * generated players use the V1 rules unchanged. This checks that the tiered model's wage fields equal the V1 model's.
 */
function playerMarketModel(model: TieredSquadEconomyModel): FictionalSquadEconomyModel {
  const v1 = FICTIONAL_SQUAD_ECONOMY_MODEL_V1;
  assertTieredEconomy(
    model.minAnnualWageK === v1.minAnnualWageK && model.maxAnnualWageK === v1.maxAnnualWageK &&
      model.youthRookieAnnualWageK === v1.youthRookieAnnualWageK && model.releaseBuyoutPercent === v1.releaseBuyoutPercent,
    "PLAYER_MARKET_DIFFERS_FROM_V1",
  );
  return v1;
}

function uniqueCareerTeamsV2(existing: readonly string[], nextTeamId: string): string[] {
  return existing.includes(nextTeamId) ? [...existing] : [...existing, nextTeamId].slice(0, TIERED_CAREER_TEAM_LIMIT);
}

export type TieredTiers = readonly [readonly string[], readonly string[], readonly string[]];

export function tierIdOfTeam(tiers: TieredTiers, teamId: string): TierId {
  const index = tiers.findIndex((tier) => tier.includes(teamId));
  assertTieredEconomy(index >= 0, `TEAM_NOT_IN_A_TIER:${teamId}`);
  return TIER_IDS[index]!;
}

// ----- Club budgets --------------------------------------------------------------------------------------------------

/** One club's budget for a season, before the season-close steps: the amounts and the basis (stage 2 deviation 3). */
export type TieredClubBudgetPlan = Readonly<{
  teamId: string;
  tierId: TierId;
  tierBudgetK: number;
  cushionK: number;
  cashTopUpK: number;
  cashChargedK: number;
  /** Wages owed for the season when the budget was set: contracts running into it plus dead cap. */
  wagesOwedK: number;
  annualWageBudgetK: number;
  basis: ClubBudgetBasis;
}>;

/** The basis, by precedence: held at wages owed, then cash (a top-up or a charge), then the cushion, then the tier figure. */
export function clubBudgetBasis(plan: Pick<TieredClubBudgetPlan, "tierBudgetK" | "cushionK" | "cashTopUpK" | "cashChargedK" | "annualWageBudgetK">): ClubBudgetBasis {
  if (plan.annualWageBudgetK > plan.tierBudgetK + plan.cushionK + plan.cashTopUpK + plan.cashChargedK) return "HELD_AT_WAGES_OWED";
  if (plan.cashTopUpK + plan.cashChargedK > 0) return "TIER_WITH_CASH";
  if (plan.cushionK > 0) return "TIER_WITH_CUSHION";
  return "TIER";
}

/** The cushion of a club relegated into a tier: 50% of the gap to the tier above (200k into tier 2, 175k into tier 3). */
export function relegationCushionK(tierId: TierId, model: TieredSquadEconomyModel): number {
  const n = tierNumber(tierId);
  return n === 1 ? 0 : relegationCushionBudgetK(n, model) - model.tierBudgetsK[n - 1]!;
}

/** The club budgets (`LC_CLUB_BUDGET_STATE_V2`) for a season, from each club's plan and its contracts. Never overspent. */
export function computeTieredClubBudgets(input: {
  plans: readonly TieredClubBudgetPlan[];
  seasonNumber: number;
  contracts: readonly PlayerContractV2[];
  deadCapByTeam: ReadonlyMap<string, number>;
}): ClubBudgetStateV2[] {
  return [...input.plans].sort((a, b) => compareCodePoints(a.teamId, b.teamId)).map((plan) => {
    const committedWagesK = input.contracts.filter((c) => c.teamId === plan.teamId).reduce((sum, c) => sum + c.annualWageK, 0);
    const deadCapWagesK = input.deadCapByTeam.get(plan.teamId) ?? 0;
    assertTieredEconomy(committedWagesK + deadCapWagesK <= plan.annualWageBudgetK, `CLUB_OVERSPENT:${plan.teamId}:${committedWagesK + deadCapWagesK}>${plan.annualWageBudgetK}`);
    return ClubBudgetStateV2Schema.parse({
      budgetStateVersion: CLUB_BUDGET_STATE_V2_VERSION,
      teamId: plan.teamId,
      seasonNumber: input.seasonNumber,
      annualWageBudgetK: plan.annualWageBudgetK,
      committedWagesK,
      deadCapWagesK,
      pendingOfferReservedWagesK: 0,
      availableWageSpaceK: plan.annualWageBudgetK - committedWagesK - deadCapWagesK,
      tierId: plan.tierId,
      tierBudgetK: plan.tierBudgetK,
      cushionK: plan.cushionK,
      cashTopUpK: plan.cashTopUpK,
      cashChargedK: plan.cashChargedK,
      basis: plan.basis,
    });
  });
}

const planOfBudget = (b: ClubBudgetStateV2, wagesOwedK: number): TieredClubBudgetPlan => ({
  teamId: b.teamId, tierId: b.tierId, tierBudgetK: b.tierBudgetK, cushionK: b.cushionK, cashTopUpK: b.cashTopUpK,
  cashChargedK: b.cashChargedK, wagesOwedK, annualWageBudgetK: b.annualWageBudgetK, basis: b.basis,
});

/**
 * One club's budget for a season (design section 13.9.2): the base (tier figure plus the cushion if just relegated);
 * the top-up, the smallest of the balance, the tier's limit and the amount requested; then wages owed above base plus
 * top-up charged to the cash left, as far as it goes; the budget is the larger of that total and the wages owed.
 */
export function tieredClubBudgetForSeason(input: {
  teamId: string;
  tierId: TierId;
  relegatedIntoTier: boolean;
  balanceK: number;
  requestedTopUpK: number;
  wagesOwedK: number;
  model: TieredSquadEconomyModel;
}): TieredClubBudgetPlan {
  const n = tierNumber(input.tierId);
  const tierBudgetK = input.model.tierBudgetsK[n - 1]!;
  const cushionK = input.relegatedIntoTier ? relegationCushionK(input.tierId, input.model) : 0;
  const base = tierBudgetK + cushionK;
  const cashTopUpK = Math.max(0, Math.min(input.balanceK, cashTopUpLimitK(n, input.model), input.requestedTopUpK));
  const cashChargedK = Math.min(input.balanceK - cashTopUpK, Math.max(0, input.wagesOwedK - (base + cashTopUpK)));
  const parts = { tierBudgetK, cushionK, cashTopUpK, cashChargedK, annualWageBudgetK: Math.max(base + cashTopUpK + cashChargedK, input.wagesOwedK) };
  return { teamId: input.teamId, tierId: input.tierId, ...parts, wagesOwedK: input.wagesOwedK, basis: clubBudgetBasis(parts) };
}

// ----- Club cash -----------------------------------------------------------------------------------------------------

function appendCashEntry(
  ledger: TieredCashEntry[],
  balances: Map<string, number>,
  input: { seasonNumber: number; date: string; teamId: string; tierId: TierId; type: ClubCashTransactionTypeV2; creditK: number; debitK: number; summary: string; v2?: boolean },
): void {
  const before = balances.get(input.teamId) ?? 0;
  const after = before + input.creditK - input.debitK;
  assertTieredEconomy(after >= 0, `CASH_BELOW_ZERO:${input.teamId}:${after}`);
  assertTieredEconomy((input.creditK > 0) !== (input.debitK > 0), `CASH_ENTRY_AMOUNT:${input.type}`);
  const sequence = ledger.length + 1;
  // Stage 7A: a V3 economy writes V2 entries (the only ones that may be scouting fees); a V2 economy writes V1 as before.
  assertTieredEconomy(input.v2 === true || input.type !== "SCOUTING_FEE", "SCOUTING_FEE_NEEDS_ENTRY_V2");
  const core = (input.v2 ? ClubCashLedgerEntryV2CoreSchema : ClubCashLedgerEntryCoreSchema).parse({
    ledgerEntryVersion: input.v2 ? CLUB_CASH_LEDGER_ENTRY_V2_VERSION : CLUB_CASH_LEDGER_ENTRY_VERSION,
    sequence,
    entryId: `cash-s${String(input.seasonNumber).padStart(3, "0")}-${String(sequence).padStart(5, "0")}`,
    seasonNumber: input.seasonNumber,
    date: input.date,
    teamId: input.teamId,
    tierId: input.tierId,
    type: input.type,
    creditK: input.creditK,
    debitK: input.debitK,
    balanceAfterK: after,
    summary: input.summary.slice(0, 320),
    prevEntrySha256: ledger.length > 0 ? ledger[ledger.length - 1]!.entrySha256 : null,
  });
  ledger.push((input.v2 ? ClubCashLedgerEntryV2Schema : ClubCashLedgerEntrySchema).parse({ ...core, entrySha256: sha256Hex(canonicalStateBytes(core)) }));
  balances.set(input.teamId, after);
}

/**
 * Verifies the cash ledger's hash chain and rebuilds every balance from it: each entry's balance follows from the one
 * before, no balance is ever below 0, and the rebuilt balances equal the stored ones. Returns the rebuilt balances.
 */
export function verifyClubCashLedger(cash: TieredCashState): Map<string, number> {
  const v2 = cash.cashStateVersion === CLUB_CASH_STATE_V2_VERSION;
  const parsed: TieredCashState = v2 ? ClubCashStateV2Schema.parse(cash) : ClubCashStateSchema.parse(cash);
  const balances = new Map(parsed.balances.map((b) => [b.teamId, 0]));
  assertTieredEconomy(balances.size === parsed.balances.length, "CASH_DUPLICATE_BALANCE");
  let expectedPrev: string | null = null;
  parsed.ledger.forEach((entry, i) => {
    const { entrySha256, ...core } = entry;
    assertTieredEconomy(core.sequence === i + 1, `CASH_LEDGER_SEQUENCE:${core.sequence}`);
    assertTieredEconomy(core.prevEntrySha256 === expectedPrev, `CASH_LEDGER_CHAIN_BROKEN:${core.sequence}`);
    const entryV2 = core.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_V2_VERSION;
    assertTieredEconomy(v2 || !entryV2, `CASH_LEDGER_ENTRY_VERSION:${core.sequence}`);
    assertTieredEconomy(sha256Hex(canonicalStateBytes((entryV2 ? ClubCashLedgerEntryV2CoreSchema : ClubCashLedgerEntryCoreSchema).parse(core))) === entrySha256, `CASH_LEDGER_HASH:${core.sequence}`);
    assertTieredEconomy(balances.has(core.teamId), `CASH_LEDGER_UNKNOWN_TEAM:${core.teamId}`);
    const after = balances.get(core.teamId)! + core.creditK - core.debitK;
    assertTieredEconomy(after >= 0 && after === core.balanceAfterK, `CASH_LEDGER_BALANCE:${core.sequence}`);
    const isCredit = core.type === "TITLE_BONUS" || core.type === "ASSISTING_FEE";
    assertTieredEconomy(isCredit ? core.creditK > 0 && core.debitK === 0 : core.debitK > 0 && core.creditK === 0, `CASH_LEDGER_DIRECTION:${core.sequence}`);
    balances.set(core.teamId, after);
    expectedPrev = entrySha256;
  });
  for (const b of parsed.balances) assertTieredEconomy(balances.get(b.teamId) === b.balanceK, `CASH_BALANCE_MISMATCH:${b.teamId}`);
  return balances;
}

function cashState(balances: ReadonlyMap<string, number>, setting: CashTopUpSetting, ledger: readonly TieredCashEntry[], v2 = false): TieredCashState {
  return (v2 ? ClubCashStateV2Schema : ClubCashStateSchema).parse({
    cashStateVersion: v2 ? CLUB_CASH_STATE_V2_VERSION : CLUB_CASH_STATE_VERSION,
    balances: [...balances.entries()].sort(([a], [b]) => compareCodePoints(a, b)).map(([teamId, balanceK]) => ({ teamId, balanceK })),
    userTopUpSetting: setting,
    ledger,
  });
}

// ----- Seal and validate ---------------------------------------------------------------------------------------------

const verifiedTieredEconomies = new WeakSet<object>();

export function sealTieredEconomyState(coreInput: SquadEconomyStateV2Core): SquadEconomyStateV2;
export function sealTieredEconomyState(coreInput: SquadEconomyStateV3Core): SquadEconomyStateV3;
export function sealTieredEconomyState(coreInput: TieredEconomyCore): TieredEconomyState;
export function sealTieredEconomyState(coreInput: TieredEconomyCore): TieredEconomyState {
  if (isV3Economy(coreInput)) {
    const core = SquadEconomyStateV3CoreSchema.parse(coreInput);
    verifyEconomyLedgerChain(core.ledger);
    verifyClubCashLedger(core.cash);
    return SquadEconomyStateV3Schema.parse({ ...core, economySha256: sha256Hex(canonicalStateBytes(core)) });
  }
  const core = SquadEconomyStateV2CoreSchema.parse(coreInput);
  verifyEconomyLedgerChain(core.ledger);
  verifyClubCashLedger(core.cash);
  return SquadEconomyStateV2Schema.parse({ ...core, economySha256: sha256Hex(canonicalStateBytes(core)) });
}

/**
 * Validates an economy state V2: schema and hash; the economy ledger chain; the cash ledger chain with every balance
 * rebuilt; unique contracts and free agents; contracts matching the lifecycle's squads (when given); 8 clubs a tier; and
 * each club budget recomputed: committed wages and space, never overspent, the tier figure, cushion, top-up limit, the
 * basis, and the season's top-up and charge equal to the cash ledger's entries.
 */
export function validateTieredEconomyState(raw: SquadEconomyStateV2, lifecycle?: PlayerLifecycleStateV3, seasonNumber?: number): SquadEconomyStateV2;
export function validateTieredEconomyState(raw: SquadEconomyStateV3, lifecycle?: PlayerLifecycleStateV3, seasonNumber?: number): SquadEconomyStateV3;
export function validateTieredEconomyState(raw: unknown, lifecycle?: PlayerLifecycleStateV3, seasonNumber?: number): TieredEconomyState;
export function validateTieredEconomyState(raw: unknown, lifecycle?: PlayerLifecycleStateV3, seasonNumber?: number): TieredEconomyState {
  const fast = typeof raw === "object" && raw !== null && verifiedTieredEconomies.has(raw);
  const v3 = typeof raw === "object" && raw !== null && isV3Economy(raw as { economyVersion: string });
  const parsed: TieredEconomyState = fast ? (raw as TieredEconomyState) : v3 ? SquadEconomyStateV3Schema.parse(raw) : SquadEconomyStateV2Schema.parse(raw);
  if (!fast) {
    const { economySha256, ...coreRaw } = parsed;
    assertTieredEconomy(sha256Hex(canonicalStateBytes((v3 ? SquadEconomyStateV3CoreSchema : SquadEconomyStateV2CoreSchema).parse(coreRaw))) === economySha256, "HASH_MISMATCH");
    verifyEconomyLedgerChain(parsed.ledger);
  }
  verifyClubCashLedger(parsed.cash);
  const model = parsed.model;
  const contractIds = new Set<string>();
  for (const c of parsed.contracts) {
    assertTieredEconomy(!contractIds.has(c.playerId), `DUPLICATE_CONTRACT:${c.playerId}`);
    contractIds.add(c.playerId);
    if (seasonNumber !== undefined) assertTieredEconomy(c.expiresAfterSeasonNumber >= seasonNumber, `EXPIRED_ACTIVE_CONTRACT:${c.playerId}`);
  }
  const freeAgentIds = new Set<string>();
  for (const fa of parsed.freeAgents) {
    assertTieredEconomy(!freeAgentIds.has(fa.playerId) && !contractIds.has(fa.playerId), `FREE_AGENT_COLLISION:${fa.playerId}`);
    freeAgentIds.add(fa.playerId);
  }
  assertTieredEconomy(parsed.negotiationWindow.offers.length === 0, "NEGOTIATION_OFFERS_NOT_IN_PART_B");
  if (lifecycle) {
    const retired = new Set(lifecycle.retiredPlayers.map((r) => r.playerId));
    for (const id of freeAgentIds) assertTieredEconomy(!retired.has(id), `FREE_AGENT_IS_RETIRED:${id}`);
    const teamOf = new Map<string, string>();
    for (const team of lifecycle.activeWorld.teams) for (const id of team.squadIds) teamOf.set(id, team.teamId);
    assertTieredEconomy(teamOf.size === contractIds.size, `CONTRACT_COUNT_MISMATCH:${contractIds.size}!=${teamOf.size}`);
    for (const c of parsed.contracts) assertTieredEconomy(teamOf.get(c.playerId) === c.teamId, `CONTRACT_TEAM_MISMATCH:${c.playerId}`);
  }
  for (const tierId of TIER_IDS) assertTieredEconomy(parsed.clubBudgets.filter((b) => b.tierId === tierId).length === 8, `TIER_SIZE:${tierId}`);
  const budgetSeason = parsed.negotiationWindow.seasonNumber;
  const seasonCash = parsed.cash.ledger.filter((e) => e.seasonNumber === budgetSeason);
  const recomputed = computeTieredClubBudgets({
    plans: parsed.clubBudgets.map((b) => planOfBudget(b, 0)),
    seasonNumber: budgetSeason,
    contracts: parsed.contracts,
    deadCapByTeam: new Map(parsed.clubBudgets.map((b) => [b.teamId, b.deadCapWagesK])),
  });
  const byTeam = new Map(recomputed.map((b) => [b.teamId, b]));
  for (const stored of parsed.clubBudgets) {
    const expected = byTeam.get(stored.teamId)!;
    assertTieredEconomy(JSON.stringify(stored) === JSON.stringify(expected), `BUDGET_INVARIANT_MISMATCH:${stored.teamId}`);
    const n = tierNumber(stored.tierId);
    assertTieredEconomy(stored.seasonNumber === budgetSeason, `BUDGET_SEASON:${stored.teamId}`);
    assertTieredEconomy(stored.tierBudgetK === model.tierBudgetsK[n - 1], `TIER_FIGURE:${stored.teamId}`);
    assertTieredEconomy(stored.cushionK === 0 || stored.cushionK === relegationCushionK(stored.tierId, model), `CUSHION:${stored.teamId}`);
    assertTieredEconomy(stored.cashTopUpK <= cashTopUpLimitK(n, model), `TOP_UP_OVER_LIMIT:${stored.teamId}`);
    assertTieredEconomy(stored.annualWageBudgetK >= stored.tierBudgetK + stored.cushionK + stored.cashTopUpK + stored.cashChargedK, `BUDGET_BELOW_PARTS:${stored.teamId}`);
    assertTieredEconomy(stored.basis === clubBudgetBasis(stored), `BASIS:${stored.teamId}`);
    const spent = (type: ClubCashTransactionTypeV2) => seasonCash.filter((e) => e.teamId === stored.teamId && e.type === type).reduce((sum, e) => sum + e.debitK, 0);
    assertTieredEconomy(spent("WAGE_BUDGET_TOP_UP") === stored.cashTopUpK && spent("WAGES_OWED_CHARGE") === stored.cashChargedK, `CASH_SPEND_MISMATCH:${stored.teamId}`);
  }
  verifiedTieredEconomies.add(parsed);
  return parsed;
}

// ----- A new career ---------------------------------------------------------------------------------------------------

/**
 * A new career's economy: every club on its tier's budget (basis `TIER`), its squad's contracts registered as the
 * eight-team economy does (market wages, staggered terms) scaled to at most 86% of the club's tier figure, a free-agent
 * pool of 54, every cash balance 0 and the user's top-up setting (default "as much as allowed").
 */
export function createInitialTieredEconomyState(input: {
  worldIdentity: PersistentWorldIdentity;
  lifecycle: PlayerLifecycleStateV3;
  tiers: TieredTiers;
  calendarYear: number;
  currentDate: string;
  model?: TieredSquadEconomyModel;
  userTopUpSetting?: CashTopUpSetting;
  /** Stage 7A: a world state V11 career starts on economy V3 (cash state V2, no entry yet). */
  economyVersion?: typeof SQUAD_ECONOMY_STATE_V3_VERSION;
}): TieredEconomyState {
  const lifecycle = validateTieredLifecycleState(input.lifecycle);
  const model = input.model ?? TIERED_SQUAD_ECONOMY_MODEL_V1;
  const market = playerMarketModel(model);
  const seasonNumber = 1;
  const playerById = new Map(lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  const contracts: PlayerContractV2[] = [];
  const ledger: EconomyTransactionLedgerEntry[] = [];
  const plans: TieredClubBudgetPlan[] = [];
  const teams = [...lifecycle.activeWorld.teams].sort((a, b) => compareCodePoints(a.teamId, b.teamId));
  let contractSeq = 1;
  for (const team of teams) {
    const tierId = tierIdOfTeam(input.tiers, team.teamId);
    const tierBudgetK = model.tierBudgetsK[tierNumber(tierId) - 1]!;
    plans.push({ teamId: team.teamId, tierId, tierBudgetK, cushionK: 0, cashTopUpK: 0, cashChargedK: 0, wagesOwedK: 0, annualWageBudgetK: tierBudgetK, basis: "TIER" });
    const raw = [...team.squadIds].sort(compareCodePoints).map((id, idx) => {
      const player = playerById.get(id)!;
      const view = buildPublicMarketPlayerView(player, input.calendarYear);
      const span = view.ageYears >= 34 ? 0 : idx % 3 === 0 ? 0 : idx % 3 === 1 ? 1 : 2;
      return { player, rawWageK: estimatePlayerMarketWageK(view, market), expiresAfterSeasonNumber: seasonNumber + span };
    });
    const rawSum = raw.reduce((sum, item) => sum + item.rawWageK, 0);
    const cap = Math.floor((tierBudgetK * INITIAL_SQUAD_CAP_PERCENT) / 100);
    const scale = rawSum > cap ? cap / rawSum : 1;
    let committed = 0;
    for (const item of raw) {
      const annualWageK = Math.max(model.minAnnualWageK, Math.min(model.maxAnnualWageK, Math.floor(item.rawWageK * scale)));
      const contractId = `ct-s${String(seasonNumber).padStart(3, "0")}-${String(contractSeq++).padStart(4, "0")}`;
      const termSeasons = item.expiresAfterSeasonNumber - seasonNumber + 1;
      contracts.push(PlayerContractV2Schema.parse({
        contractId, playerId: item.player.playerId, teamId: team.teamId, signedSeasonNumber: seasonNumber, startsSeasonNumber: seasonNumber,
        expiresAfterSeasonNumber: item.expiresAfterSeasonNumber, annualWageK, origin: "INITIAL_SQUAD", careerTeamIds: [team.teamId],
      }));
      committed += annualWageK;
      appendLedgerEntry(ledger, {
        seasonNumber, calendarYear: input.calendarYear, date: input.currentDate, type: "INITIAL_CONTRACT_REGISTERED", teamId: team.teamId,
        playerId: item.player.playerId, contractId, offerId: null, annualWageK, deadCapDeltaK: 0, termSeasons,
        teamCommittedWagesAfterK: committed, teamDeadCapAfterK: 0, teamBudgetLimitK: tierBudgetK,
        summary: `Registered initial ${termSeasons}y domestic contract for ${item.player.name} at $${annualWageK}k/yr (${tierId} budget $${tierBudgetK}k)`,
      });
    }
  }
  const existingIds = new Set([
    ...lifecycle.activeWorld.players.map((p) => p.playerId),
    ...lifecycle.retiredPlayers.map((r) => r.playerId),
    ...lifecycle.youthAcademy.map((y) => y.player.playerId),
  ]);
  const freeAgents = buildBalancedFreeAgentAdditions(input.worldIdentity, seasonNumber, input.calendarYear, TIERED_INITIAL_FREE_AGENT_POOL_SIZE, 1, existingIds, market)
    .map((fa) => FreeAgentRecordV2Schema.parse(fa));
  const clubBudgets = computeTieredClubBudgets({ plans, seasonNumber, contracts, deadCapByTeam: new Map() });
  const balances = new Map(teams.map((t) => [t.teamId, 0]));
  const v3 = input.economyVersion === SQUAD_ECONOMY_STATE_V3_VERSION;
  return sealTieredEconomyState({
    economyVersion: v3 ? SQUAD_ECONOMY_STATE_V3_VERSION : SQUAD_ECONOMY_STATE_V2_VERSION,
    model,
    contracts: contracts.sort((a, b) => compareCodePoints(a.playerId, b.playerId)),
    freeAgents: freeAgents.sort((a, b) => compareCodePoints(a.playerId, b.playerId)),
    clubBudgets,
    cash: cashState(balances, input.userTopUpSetting ?? { mode: "AS_MUCH_AS_ALLOWED" }, [], v3),
    negotiationWindow: NegotiationWindowStateSchema.parse({ seasonNumber, windowPhase: "OPEN", currentRound: 1, maxRounds: MAX_NEGOTIATION_ROUNDS_PER_WINDOW, offers: [] }),
    ledger,
    appliedCommandIds: [],
    transitions: [],
  } as TieredEconomyCore);
}

/**
 * Closes the pre-season negotiation window when match play starts (as `closeNegotiationWindowForMatchPlay` does for
 * the eight-team economy). No negotiation round is resolved in part B, so the window holds no offers.
 */
export function closeTieredNegotiationWindow<E extends TieredEconomyState>(economy: E, lifecycle: PlayerLifecycleStateV3, seasonNumber: number): E {
  const validated = validateTieredEconomyState(economy as unknown, lifecycle, seasonNumber);
  if (validated.negotiationWindow.windowPhase === "CLOSED") return validated as E;
  const { economySha256: _hash, ...core } = validated;
  void _hash;
  return sealTieredEconomyState({ ...core, negotiationWindow: { ...core.negotiationWindow, windowPhase: "CLOSED" } } as TieredEconomyCore) as E;
}

// ----- The rollover's money -------------------------------------------------------------------------------------------

export type TieredClubMoney = Readonly<{
  teamId: string;
  fromTierId: TierId;
  tierId: TierId;
  movement: "PROMOTED" | "RELEGATED" | null;
  wonTier: boolean;
  balanceBeforeK: number;
  titleBonusK: number;
  assistingFeeK: number;
  balanceAfterK: number;
  plan: TieredClubBudgetPlan;
}>;

/**
 * The money of one rollover (steps 2 and 3 above): payments credited, then each club's budget set, with cash entries
 * appended. Pure: the same economy, season end and setting give the same result.
 */
export function planTieredRolloverMoney(input: {
  economy: TieredEconomyState;
  seasonTiers: TieredTiers;
  end: SeasonEndResult;
  toSeasonNumber: number;
  rolloverDate: string;
  managedTeamId: string | null;
}): { clubs: TieredClubMoney[]; cash: TieredCashState } {
  const model = input.economy.model;
  const balances = verifyClubCashLedger(input.economy.cash);
  const before = new Map(balances);
  const ledger: TieredCashEntry[] = [...input.economy.cash.ledger];
  const v2 = isV3Economy(input.economy);
  const teams = [...balances.keys()].sort(compareCodePoints);
  const nextTiers = input.end.nextTiers;
  const all = nextTiers.flat();
  assertTieredEconomy(all.length === 24 && new Set(all).size === 24 && teams.every((t) => all.includes(t)), "NEXT_TIERS");
  const moveOf = new Map(input.end.movements.map((m) => [m.teamId, m]));
  for (const m of input.end.movements) {
    assertTieredEconomy(tierIdOfTeam(input.seasonTiers, m.teamId) === m.fromTierId && tierIdOfTeam(nextTiers, m.teamId) === m.toTierId, `MOVEMENT:${m.teamId}`);
  }
  const winners = new Set(input.end.tierWinners);
  const paid = new Map<string, { bonus: number; fee: number }>();
  // Payments, in team id order: the title bonus, then the assisting fee.
  for (const teamId of teams) {
    const tierId = tierIdOfTeam(nextTiers, teamId);
    const fromTierId = tierIdOfTeam(input.seasonTiers, teamId);
    let bonus = 0, fee = 0;
    if (winners.has(teamId)) {
      bonus = model.titleBonusK;
      appendCashEntry(ledger, balances, { seasonNumber: input.toSeasonNumber, date: input.rolloverDate, teamId, tierId, type: "TITLE_BONUS", creditK: bonus, debitK: 0, v2,
        summary: `Title bonus: ${teamId} won ${fromTierId} in season ${input.toSeasonNumber - 1} ($${bonus}k)` });
    }
    const move = moveOf.get(teamId);
    if (move) {
      fee = model.assistingFeeK;
      appendCashEntry(ledger, balances, { seasonNumber: input.toSeasonNumber, date: input.rolloverDate, teamId, tierId, type: "ASSISTING_FEE", creditK: fee, debitK: 0, v2,
        summary: `Assisting fee: ${teamId} ${move.direction === "PROMOTED" ? "promoted" : "relegated"} from ${move.fromTierId} to ${move.toTierId} ($${fee}k)` });
    }
    paid.set(teamId, { bonus, fee });
  }
  // Budgets, in team id order: base, top-up, wages owed above charged to cash, then the floor.
  const setting = input.economy.cash.userTopUpSetting;
  const clubs: TieredClubMoney[] = [];
  for (const teamId of teams) {
    const tierId = tierIdOfTeam(nextTiers, teamId);
    const move = moveOf.get(teamId);
    const limit = cashTopUpLimitK(tierNumber(tierId), model);
    const requested = teamId !== input.managedTeamId || setting.mode === "AS_MUCH_AS_ALLOWED" ? limit : setting.mode === "FIXED_AMOUNT" ? setting.amountK : 0;
    const wagesOwedK = input.economy.contracts.filter((c) => c.teamId === teamId && c.expiresAfterSeasonNumber >= input.toSeasonNumber).reduce((sum, c) => sum + c.annualWageK, 0);
    const plan = tieredClubBudgetForSeason({ teamId, tierId, relegatedIntoTier: move?.direction === "RELEGATED", balanceK: balances.get(teamId)!, requestedTopUpK: requested, wagesOwedK, model });
    if (plan.cashTopUpK > 0) {
      appendCashEntry(ledger, balances, { seasonNumber: input.toSeasonNumber, date: input.rolloverDate, teamId, tierId, type: "WAGE_BUDGET_TOP_UP", creditK: 0, debitK: plan.cashTopUpK, v2,
        summary: `Cash into the ${tierId} wage budget for season ${input.toSeasonNumber} ($${plan.cashTopUpK}k of a $${limit}k limit)` });
    }
    if (plan.cashChargedK > 0) {
      appendCashEntry(ledger, balances, { seasonNumber: input.toSeasonNumber, date: input.rolloverDate, teamId, tierId, type: "WAGES_OWED_CHARGE", creditK: 0, debitK: plan.cashChargedK, v2,
        summary: `Wages owed for season ${input.toSeasonNumber} above the budget charged to cash ($${plan.cashChargedK}k)` });
    }
    const p = paid.get(teamId)!;
    clubs.push({
      teamId, fromTierId: tierIdOfTeam(input.seasonTiers, teamId), tierId, movement: move?.direction ?? null, wonTier: winners.has(teamId),
      balanceBeforeK: before.get(teamId)!, titleBonusK: p.bonus, assistingFeeK: p.fee, balanceAfterK: balances.get(teamId)!, plan,
    });
  }
  return { clubs, cash: cashState(balances, setting, ledger, v2) };
}

/**
 * Stage 7A: each club buys its scouting level for the new season, in team id order, from the cash it has after the
 * rollover's payments and budgets (owner item 58). The user's club follows the user's standing setting (or the dearest
 * level its cash covers below it); every other club follows the computer rule. A fee above 0 is a cash entry
 * (`SCOUTING_FEE`, entry V2) of the new season.
 */
export function buyTieredScoutingLevels(input: {
  cash: ClubCashStateV2;
  scouting: TieredScoutingStateV1;
  tierOf: (teamId: string) => TierId;
  toSeasonNumber: number;
  rolloverDate: string;
  managedTeamId: string | null;
}): { purchases: ClubScoutingPurchase[]; cash: ClubCashStateV2 } {
  const balances = verifyClubCashLedger(input.cash);
  const ledger: TieredCashEntry[] = [...input.cash.ledger];
  const config = input.scouting.config;
  const purchases: ClubScoutingPurchase[] = [];
  for (const teamId of [...balances.keys()].sort(compareCodePoints)) {
    const cashK = balances.get(teamId)!;
    const user = teamId === input.managedTeamId;
    const level: ScoutingLevel = user ? userScoutingLevel(config, input.scouting.userLevelSetting, cashK) : computerScoutingLevel(config, cashK);
    const feeK = scoutingLevelRule(config, level).feeK;
    if (feeK > 0) {
      appendCashEntry(ledger, balances, { seasonNumber: input.toSeasonNumber, date: input.rolloverDate, teamId, tierId: input.tierOf(teamId), type: "SCOUTING_FEE", creditK: 0, debitK: feeK, v2: true,
        summary: `Scouting for season ${input.toSeasonNumber}: ${level.toLowerCase()} ($${feeK}k)` });
    }
    purchases.push({ teamId, level, feeK, basis: user ? "USER_SETTING" : "COMPUTER_POLICY" });
  }
  return { purchases, cash: cashState(balances, input.cash.userTopUpSetting, ledger, true) as ClubCashStateV2 };
}

/** Changes the user's standing cash setting (N4), applied at the next rollover. */
export function setTieredCashTopUpSetting<E extends TieredEconomyState>(economy: E, setting: CashTopUpSetting): E {
  const { economySha256: _hash, ...core } = economy;
  void _hash;
  return sealTieredEconomyState({ ...core, cash: { ...core.cash, userTopUpSetting: setting } } as TieredEconomyCore) as E;
}

// ----- The rollover: money, lifecycle and the season-close steps ------------------------------------------------------

export type TieredSeasonPlayerStats = Readonly<{ playerId: string; matches: number; runs: number; wickets: number; ballsFaced: number; bowlingLegalBalls: number }>;

export type TieredRolloverResult = Readonly<{
  lifecycle: PlayerLifecycleStateV3;
  economy: TieredEconomyState;
  /** Stage 7A: the scouting level each club bought at this pre-season (a V3 economy only). */
  scoutingPurchases: readonly ClubScoutingPurchase[] | null;
  /** Stage 7A: each club's knowledge for the new season (a V3 economy only), the one its free-agent signings read. */
  scoutingKnowledge: ScoutingKnowledgeMaker | null;
  money: readonly TieredClubMoney[];
  transitionSummary: SeasonEconomyTransitionSummary;
  /** Players who joined the world at this rollover, for the nationality ledger: the source and the club, if any. */
  createdPlayers: readonly { playerId: string; source: "YOUTH_PROSPECT" | "EMERGENCY_YOUTH" | "GENERATED_FREE_AGENT" | "MINIMUM_TOP_UP"; teamId: string | null }[];
}>;

/**
 * The tiered rollover from season `fromSeasonNumber` to the next: the money (payments and budgets), then the existing
 * season-close steps on each club's budget. Every club is run by the computer rules here (the headless run has no
 * person managing a club); the managed club differs only in following the user's cash setting.
 */
export function advanceTieredCareerAtRollover(input: {
  lifecycle: PlayerLifecycleStateV3;
  economy: TieredEconomyState;
  worldIdentity: PersistentWorldIdentity;
  fromSeasonNumber: number;
  toSeasonNumber: number;
  closedCalendarYear: number;
  nextCalendarYear: number;
  rolloverDate: string;
  seasonTiers: TieredTiers;
  end: SeasonEndResult;
  /** The final tables just finished: each tier's clubs in table order (first place first), for the pick order. */
  finalTables: TieredTiers;
  seasonPlayerStats: readonly TieredSeasonPlayerStats[];
  managedTeamId: string | null;
  /**
   * Stage 7A, required with a V3 economy: the scouting state of the season just finished and the matches each club saw
   * of each player in it. Each club buys its level for the new season, then signs free agents on its own ranges for
   * them, placed for the new season (item 64).
   */
  scouting?: Readonly<{ state: TieredScoutingStateV1; seasonSeen: ReadonlyMap<string, ReadonlyMap<string, number>> }>;
}): TieredRolloverResult {
  const lifecycleIn = validateTieredLifecycleState(input.lifecycle);
  const economy = validateTieredEconomyState(input.economy, lifecycleIn, input.fromSeasonNumber);
  assertTieredEconomy(input.toSeasonNumber === input.fromSeasonNumber + 1, "NON_SEQUENTIAL_SEASON");
  assertTieredEconomy(!economy.transitions.some((t) => t.fromSeasonNumber === input.fromSeasonNumber), `DUPLICATE_TRANSITION:${input.fromSeasonNumber}`);
  for (const b of economy.clubBudgets) assertTieredEconomy(b.tierId === tierIdOfTeam(input.seasonTiers, b.teamId), `SEASON_TIER:${b.teamId}`);
  const model = economy.model;
  const market = playerMarketModel(model);
  input.finalTables.forEach((table, i) => assertTieredEconomy([...table].sort(compareCodePoints).join() === [...input.seasonTiers[i]!].sort(compareCodePoints).join(), `FINAL_TABLE_TIER_${i + 1}`));
  assertTieredEconomy(input.finalTables[0]![0] === input.end.championTeamId && input.finalTables.every((t, i) => t[0] === input.end.tierWinners[i]), "FINAL_TABLE_WINNERS");

  // Steps 1 to 3: the money.
  const money = planTieredRolloverMoney({ economy, seasonTiers: input.seasonTiers, end: input.end, toSeasonNumber: input.toSeasonNumber, rolloverDate: input.rolloverDate, managedTeamId: input.managedTeamId });
  // Stage 7A: with a V3 economy, each club then buys its scouting level from the cash it has left (owner item 58).
  const v3 = isV3Economy(economy);
  assertTieredEconomy(v3 === (input.scouting !== undefined), "SCOUTING_NEEDS_ECONOMY_V3");
  const scouting = input.scouting
    ? buyTieredScoutingLevels({
      cash: money.cash as ClubCashStateV2, scouting: input.scouting.state, tierOf: (teamId) => tierIdOfTeam(input.end.nextTiers, teamId), toSeasonNumber: input.toSeasonNumber,
      rolloverDate: input.rolloverDate, managedTeamId: input.managedTeamId,
    })
    : null;
  const cashAfter: TieredCashState = scouting ? scouting.cash : money.cash;
  const knowledge = scouting && input.scouting
    ? createScoutingKnowledgeMaker({
      scouting: input.scouting.state, baseSeed: input.worldIdentity.baseSeed, seasonNumber: input.toSeasonNumber,
      levels: new Map(scouting.purchases.map((p) => [p.teamId, p.level])), seasonSeen: input.scouting.seasonSeen,
    })
    : null;
  /** A club's belief about a free agent's role rating: the middle of its own ranges for the new season (stage 7A). */
  const believedRating = (teamId: string, fa: FreeAgentRecordV2): number => estimatedRoleRating(fa.player.role, scoutedFromEntry(knowledge!(teamId, fa.player)));
  const planOf = new Map(money.clubs.map((c) => [c.teamId, c.plan]));
  const budgetOf = (teamId: string) => planOf.get(teamId)!.annualWageBudgetK;

  // Step 4: the season-close steps. The lifecycle first (the existing function on the V2 view; every club computer-run).
  const priorContractsByPlayer = new Map(economy.contracts.map((c) => [c.playerId, c]));
  const statsMap = new Map(input.seasonPlayerStats.map((s) => [s.playerId, s as RecentPlayerSeasonStatsSummary]));
  const stage3 = advancePlayerLifecycleAtSeasonClose({
    lifecycle: tieredLifecycleV2View(lifecycleIn),
    worldIdentity: input.worldIdentity,
    fromSeasonNumber: input.fromSeasonNumber,
    toSeasonNumber: input.toSeasonNumber,
    closedCalendarYear: input.closedCalendarYear,
    nextCalendarYear: input.nextCalendarYear,
    seasonPlayerStats: input.seasonPlayerStats,
    controlledTeamId: null,
  });
  const stage3Transition = stage3.transitions[stage3.transitions.length - 1]!;
  const newlyRetiredIds = new Set(stage3Transition.retiredPlayerIds);
  const newlyPromotedYouthIds = new Set(stage3Transition.promotedYouthIds);

  // The full retired records: the earlier ones as kept, the new ones with every club from their contracts.
  const priorRetiredIds = new Set(lifecycleIn.retiredPlayers.map((r) => r.playerId));
  const retiredFull: RetiredPlayerRecordV2[] = [...lifecycleIn.retiredPlayers];
  for (const rec of stage3.retiredPlayers) {
    if (priorRetiredIds.has(rec.playerId)) continue;
    const prior = priorContractsByPlayer.get(rec.playerId);
    retiredFull.push(RetiredPlayerRecordV2Schema.parse({ ...rec, careerTeamIds: prior ? uniqueCareerTeamsV2(prior.careerTeamIds, rec.lastTeamId) : rec.careerTeamIds }));
  }

  const nextLedger = [...economy.ledger];
  const workingContracts = new Map<string, PlayerContractV2>();
  for (const c of economy.contracts) if (!newlyRetiredIds.has(c.playerId)) workingContracts.set(c.playerId, structuredClone(c));
  /** Every working contract of the club (the eight-team rule's measure for its renewal, youth and floor checks). */
  const teamCommittedOf = (teamId: string) => { let sum = 0; for (const c of workingContracts.values()) if (c.teamId === teamId) sum += c.annualWageK; return sum; };
  /** The club's wages for the new season (what each rollover ledger entry records against the new budget). */
  const teamNextSeasonWagesOf = (teamId: string) => {
    let sum = 0;
    for (const c of workingContracts.values()) if (c.teamId === teamId && c.expiresAfterSeasonNumber >= input.toSeasonNumber) sum += c.annualWageK;
    return sum;
  };
  const record = (entry: Omit<Parameters<typeof appendLedgerEntry>[1], "seasonNumber" | "calendarYear" | "date" | "teamCommittedWagesAfterK" | "teamDeadCapAfterK" | "teamBudgetLimitK">) =>
    appendLedgerEntry(nextLedger, {
      ...entry, seasonNumber: input.toSeasonNumber, calendarYear: input.nextCalendarYear, date: input.rolloverDate,
      teamCommittedWagesAfterK: teamNextSeasonWagesOf(entry.teamId), teamDeadCapAfterK: 0, teamBudgetLimitK: budgetOf(entry.teamId),
    });

  const retiredContractClosedIds: string[] = [];
  for (const retId of [...newlyRetiredIds].sort()) {
    const c = priorContractsByPlayer.get(retId);
    if (!c) continue;
    retiredContractClosedIds.push(retId);
    record({ type: "CONTRACT_ENDED_ON_RETIREMENT", teamId: c.teamId, playerId: retId, contractId: c.contractId, offerId: null, annualWageK: 0, deadCapDeltaK: 0, termSeasons: 0,
      summary: `Contract ${c.contractId} closed upon player retirement after Season ${input.fromSeasonNumber}` });
  }

  const developedPlayerById = new Map(stage3.activeWorld.players.map((p) => [p.playerId, p]));
  let contractSeq = nextLedger.length + 1;
  const sortedTeams = [...stage3.activeWorld.teams].sort((a, b) => compareCodePoints(a.teamId, b.teamId));

  // Renewals of expiring contracts, each club on its own budget (the eight-team rule: 90% ceiling, role needs, age).
  let aiRenewedCount = 0;
  for (const team of sortedTeams) {
    const activeTeamPlayers = team.squadIds.map((pid) => developedPlayerById.get(pid)).filter((p): p is Player => Boolean(p));
    const expiring = activeTeamPlayers
      .map((p) => ({ p, c: workingContracts.get(p.playerId) }))
      .filter((item): item is { p: Player; c: PlayerContractV2 } => item.c !== undefined && item.c.expiresAfterSeasonNumber <= input.fromSeasonNumber);
    const runsOn = (p: Player) => { const c = workingContracts.get(p.playerId); return (c && c.expiresAfterSeasonNumber > input.fromSeasonNumber) || newlyPromotedYouthIds.has(p.playerId); };
    const nonExpiringKeepers = activeTeamPlayers.filter((p) => p.role === "KEEPER" && runsOn(p)).length;
    const nonExpiringBowlers = activeTeamPlayers.filter((p) => isBowlingCapable(p) && runsOn(p)).length;
    const ranked = expiring
      .map(({ p, c }) => {
        const view = buildPublicMarketPlayerView(p, input.nextCalendarYear, statsMap.get(p.playerId));
        const rating = publicPlayerRoleRating(view);
        const ask = estimatePlayerMarketWageK(view, market);
        const rolePriority = p.role === "KEEPER" && nonExpiringKeepers < 2 ? 25 : isBowlingCapable(p) && nonExpiringBowlers < 6 ? 15 : 0;
        return { p, c, view, ask, priority: rating + rolePriority };
      })
      .sort((a, b) => b.priority - a.priority || compareCodePoints(a.p.playerId, b.p.playerId));
    const reservedYouthWages = team.squadIds.filter((id) => newlyPromotedYouthIds.has(id)).length * model.youthRookieAnnualWageK;
    let keptKeepers = nonExpiringKeepers;
    let keptBowlers = nonExpiringBowlers;
    let renewalsForThisClub = 0;
    const maxRenewalsForClub = Math.max(2, ranked.length - 2);
    for (const cand of ranked) {
      const essentialRole = (cand.p.role === "KEEPER" && keptKeepers < 1) || (isBowlingCapable(cand.p) && keptBowlers < 5);
      if (!essentialRole && (cand.view.ageYears >= 35 || renewalsForThisClub >= maxRenewalsForClub)) continue;
      const committedOther = teamCommittedOf(team.teamId) - cand.c.annualWageK;
      if (committedOther + reservedYouthWages + cand.ask > Math.floor((budgetOf(team.teamId) * RENEWAL_CEILING_PERCENT) / 100)) continue;
      const term = preferredContractTermSeasons(cand.view.ageYears);
      const newContractId = `ct-ren-s${String(input.toSeasonNumber).padStart(3, "0")}-${String(contractSeq++).padStart(4, "0")}`;
      workingContracts.set(cand.p.playerId, PlayerContractV2Schema.parse({
        ...cand.c, contractId: newContractId, signedSeasonNumber: input.toSeasonNumber, expiresAfterSeasonNumber: input.toSeasonNumber + term - 1, annualWageK: cand.ask, origin: "RENEWAL",
      }));
      aiRenewedCount += 1;
      renewalsForThisClub += 1;
      if (cand.p.role === "KEEPER") keptKeepers += 1;
      if (isBowlingCapable(cand.p)) keptBowlers += 1;
      record({ type: "CONTRACT_RENEWED", teamId: team.teamId, playerId: cand.p.playerId, contractId: newContractId, offerId: null, annualWageK: cand.ask, deadCapDeltaK: 0, termSeasons: term,
        summary: `AI club ${team.teamId} renewed ${cand.p.name} (${term}y at $${cand.ask}k/yr)` });
    }
  }

  // Unrenewed contracts expire into free agency.
  const expiredToFreeAgencyIds: string[] = [];
  const newlyExpired: FreeAgentRecordV2[] = [];
  for (const c of [...workingContracts.values()].sort((a, b) => compareCodePoints(a.playerId, b.playerId))) {
    if (c.expiresAfterSeasonNumber > input.fromSeasonNumber) continue;
    const player = developedPlayerById.get(c.playerId);
    workingContracts.delete(c.playerId);
    if (!player) continue;
    expiredToFreeAgencyIds.push(c.playerId);
    const view = buildPublicMarketPlayerView(player, input.nextCalendarYear, statsMap.get(c.playerId));
    newlyExpired.push(FreeAgentRecordV2Schema.parse({
      playerId: player.playerId, player: structuredClone(player), enteredMarketSeasonNumber: input.toSeasonNumber, enteredReason: "CONTRACT_EXPIRED",
      previousTeamId: c.teamId, careerTeamIds: [...c.careerTeamIds], restrictedFromSigningTeamId: null, restrictedSeasonNumber: null,
      askingAnnualWageK: estimatePlayerMarketWageK(view, market), preferredTermSeasons: preferredContractTermSeasons(view.ageYears),
    }));
    record({ type: "CONTRACT_EXPIRED_TO_FREE_AGENCY", teamId: c.teamId, playerId: player.playerId, contractId: c.contractId, offerId: null, annualWageK: 0, deadCapDeltaK: 0, termSeasons: 0,
      summary: `Contract expired: ${player.name} entered domestic Free Agency` });
  }

  // Unsold free agents age a year; those reaching 35 retire.
  const carried: FreeAgentRecordV2[] = [];
  for (const fa of economy.freeAgents) {
    const ageNext = playerAgeInSeason(fa.player.birthDate, input.nextCalendarYear);
    if (ageNext >= 35) {
      if (fa.careerTeamIds.length > 0 && !retiredFull.some((r) => r.playerId === fa.playerId)) {
        retiredFull.push(RetiredPlayerRecordV2Schema.parse({
          playerId: fa.playerId, player: fa.player, debutSeasonNumber: 1, retiredAfterSeasonNumber: input.fromSeasonNumber, retiredCalendarYear: input.closedCalendarYear,
          ageAtRetirement: ageNext, lastTeamId: fa.careerTeamIds[fa.careerTeamIds.length - 1]!, careerTeamIds: fa.careerTeamIds, retirementReason: "VETERAN_TRANSITION",
        }));
      }
      continue;
    }
    const view = buildPublicMarketPlayerView(fa.player, input.nextCalendarYear);
    carried.push(FreeAgentRecordV2Schema.parse({
      ...fa, restrictedFromSigningTeamId: null, restrictedSeasonNumber: null, askingAnnualWageK: estimatePlayerMarketWageK(view, market), preferredTermSeasons: preferredContractTermSeasons(ageNext),
    }));
  }
  let pool: FreeAgentRecordV2[] = [...newlyExpired, ...carried];

  // Each club's squad: retained players, youth graduates that fit, free agents to 20, then the squad floor. Clubs take
  // their turn weakest first (owner decision 26); the squads are then put back in team id order.
  const youthContractsSignedIds: string[] = [];
  const aiOffseasonFreeAgentSigningsIds: string[] = [];
  const minimumTopupSignedIds: string[] = [];
  const squadsFormed = new Map<string, { team: WorldPack["teams"][number]; players: Player[] }>();
  const teamById = new Map(sortedTeams.map((t) => [t.teamId, t]));
  const pickOrder = tieredFreeAgentPickOrder(input.finalTables);
  assertTieredEconomy(pickOrder.length === sortedTeams.length && pickOrder.every((id) => teamById.has(id)), "PICK_ORDER_TEAMS");
  for (const team of pickOrder.map((id) => teamById.get(id)!)) {
    const budget = budgetOf(team.teamId);
    const clubPlayers: Player[] = [];
    for (const pid of team.squadIds) {
      const p = developedPlayerById.get(pid);
      if (!p) continue;
      if (workingContracts.get(pid)?.teamId === team.teamId) {
        clubPlayers.push(p);
      } else if (newlyPromotedYouthIds.has(pid)) {
        const minReserveNeeded = Math.max(0, MIN_ACTIVE_TEAM_SQUAD_SIZE - (clubPlayers.length + 1)) * model.minAnnualWageK;
        if (clubPlayers.length < MAX_ACTIVE_TEAM_SQUAD_SIZE && teamCommittedOf(team.teamId) + model.youthRookieAnnualWageK + minReserveNeeded <= budget) {
          const cid = `ct-y-s${String(input.toSeasonNumber).padStart(3, "0")}-${String(contractSeq++).padStart(4, "0")}`;
          workingContracts.set(p.playerId, PlayerContractV2Schema.parse({
            contractId: cid, playerId: p.playerId, teamId: team.teamId, signedSeasonNumber: input.toSeasonNumber, startsSeasonNumber: input.toSeasonNumber,
            expiresAfterSeasonNumber: input.toSeasonNumber + 1, annualWageK: model.youthRookieAnnualWageK, origin: "YOUTH_GRADUATE", careerTeamIds: [team.teamId],
          }));
          clubPlayers.push(p);
          youthContractsSignedIds.push(p.playerId);
          record({ type: "YOUTH_ROOKIE_CONTRACT_SIGNED", teamId: team.teamId, playerId: p.playerId, contractId: cid, offerId: null, annualWageK: model.youthRookieAnnualWageK, deadCapDeltaK: 0, termSeasons: 2,
            summary: `Graduated ${p.name} from academy on 2y rookie deal ($${model.youthRookieAnnualWageK}k/yr)` });
        }
      }
    }

    while (clubPlayers.length < TIERED_FREE_AGENT_SIGNING_TARGET && pool.length > 0) {
      const needKeeper = clubPlayers.filter((p) => p.role === "KEEPER").length < 2;
      const needBowler = clubPlayers.filter(isBowlingCapable).length < 7;
      const remainingSlotsAfter = Math.max(0, MIN_ACTIVE_TEAM_SQUAD_SIZE - (clubPlayers.length + 1));
      const maxAffordable = budget - teamCommittedOf(team.teamId) - remainingSlotsAfter * model.minAnnualWageK;
      // Stage 7A: a club with scouting (economy V3) rates each free agent by its own estimate, never the true value.
      const score = (fa: FreeAgentRecordV2) =>
        (scouting ? believedRating(team.teamId, fa) : publicPlayerRoleRating(buildPublicMarketPlayerView(fa.player, input.nextCalendarYear, statsMap.get(fa.playerId)))) +
        (needKeeper && fa.player.role === "KEEPER" ? 20 : 0) + (needBowler && isBowlingCapable(fa.player) ? 12 : 0);
      const affordable = pool.filter((fa) => fa.askingAnnualWageK <= maxAffordable).sort((a, b) => score(b) - score(a) || compareCodePoints(a.playerId, b.playerId));
      if (affordable.length === 0) break;
      const chosen = affordable[0]!;
      pool = pool.filter((f) => f.playerId !== chosen.playerId);
      const cid = `ct-fa-s${String(input.toSeasonNumber).padStart(3, "0")}-${String(contractSeq++).padStart(4, "0")}`;
      workingContracts.set(chosen.playerId, PlayerContractV2Schema.parse({
        contractId: cid, playerId: chosen.playerId, teamId: team.teamId, signedSeasonNumber: input.toSeasonNumber, startsSeasonNumber: input.toSeasonNumber,
        expiresAfterSeasonNumber: input.toSeasonNumber + chosen.preferredTermSeasons - 1, annualWageK: chosen.askingAnnualWageK, origin: "FREE_AGENT_SIGNING",
        careerTeamIds: uniqueCareerTeamsV2(chosen.careerTeamIds, team.teamId),
      }));
      clubPlayers.push(structuredClone(chosen.player));
      aiOffseasonFreeAgentSigningsIds.push(chosen.playerId);
      record({ type: "FREE_AGENT_SIGNED", teamId: team.teamId, playerId: chosen.playerId, contractId: cid, offerId: null, annualWageK: chosen.askingAnnualWageK, deadCapDeltaK: 0, termSeasons: chosen.preferredTermSeasons,
        summary: `AI club ${team.teamId} signed free agent ${chosen.player.name} ($${chosen.askingAnnualWageK}k/yr, ${chosen.preferredTermSeasons}y)` });
    }

    let minTopupSlot = 1;
    while (clubPlayers.length < MIN_ACTIVE_TEAM_SQUAD_SIZE || clubPlayers.filter((p) => p.role === "KEEPER").length < 1 || clubPlayers.filter(isBowlingCapable).length < 6) {
      if (clubPlayers.length >= MAX_ACTIVE_TEAM_SQUAD_SIZE) {
        const removable = clubPlayers.find((p) => p.role === "BATTER" && !isBowlingCapable(p));
        if (!removable) break;
        clubPlayers.splice(clubPlayers.findIndex((p) => p.playerId === removable.playerId), 1);
        workingContracts.delete(removable.playerId);
      }
      if (teamCommittedOf(team.teamId) + model.minAnnualWageK > budget) {
        const releasable = [...clubPlayers]
          .filter((p) => !(p.role === "KEEPER" && clubPlayers.filter((x) => x.role === "KEEPER").length <= 1) && !(isBowlingCapable(p) && clubPlayers.filter(isBowlingCapable).length <= 6))
          .sort((a, b) => (workingContracts.get(b.playerId)?.annualWageK ?? 0) - (workingContracts.get(a.playerId)?.annualWageK ?? 0))[0];
        if (!releasable) break;
        const relContract = workingContracts.get(releasable.playerId)!;
        workingContracts.delete(releasable.playerId);
        clubPlayers.splice(clubPlayers.findIndex((p) => p.playerId === releasable.playerId), 1);
        const relView = buildPublicMarketPlayerView(releasable, input.nextCalendarYear);
        pool.push(FreeAgentRecordV2Schema.parse({
          playerId: releasable.playerId, player: structuredClone(releasable), enteredMarketSeasonNumber: input.toSeasonNumber, enteredReason: "CONTRACT_EXPIRED",
          previousTeamId: team.teamId, careerTeamIds: relContract.careerTeamIds, restrictedFromSigningTeamId: null, restrictedSeasonNumber: null,
          askingAnnualWageK: estimatePlayerMarketWageK(relView, market), preferredTermSeasons: preferredContractTermSeasons(relView.ageYears),
        }));
      }
      const neededRole: Player["role"] = clubPlayers.filter((p) => p.role === "KEEPER").length < 1 ? "KEEPER" : clubPlayers.filter(isBowlingCapable).length < 6 ? "BOWLER" : "BATTER";
      const rookieFa = generateUnattachedFreeAgent(
        { ...input.worldIdentity, baseSeed: `${input.worldIdentity.baseSeed}-min-${team.teamId}-${minTopupSlot}`.slice(0, 256) },
        input.toSeasonNumber, input.nextCalendarYear, minTopupSlot, neededRole, market,
      );
      const rookieId = `py-min-s${String(input.toSeasonNumber).padStart(3, "0")}-${team.teamId.replaceAll(/[^A-Za-z0-9]/g, "")}-${minTopupSlot}`;
      const rookiePlayer: Player = PlayerSchema.parse({ ...rookieFa.player, playerId: rookieId, birthDate: `${input.nextCalendarYear - 20}-04-15` });
      const cid = `ct-min-s${String(input.toSeasonNumber).padStart(3, "0")}-${String(contractSeq++).padStart(4, "0")}`;
      workingContracts.set(rookieId, PlayerContractV2Schema.parse({
        contractId: cid, playerId: rookieId, teamId: team.teamId, signedSeasonNumber: input.toSeasonNumber, startsSeasonNumber: input.toSeasonNumber,
        expiresAfterSeasonNumber: input.toSeasonNumber, annualWageK: model.minAnnualWageK, origin: "EMERGENCY_MINIMUM", careerTeamIds: [team.teamId],
      }));
      clubPlayers.push(rookiePlayer);
      minimumTopupSignedIds.push(rookieId);
      record({ type: "MINIMUM_SQUAD_TOPUP_SIGNED", teamId: team.teamId, playerId: rookieId, contractId: cid, offerId: null, annualWageK: model.minAnnualWageK, deadCapDeltaK: 0, termSeasons: 1,
        summary: `Registered minimum-wage domestic ${neededRole.toLowerCase()} ${rookiePlayer.name} ($${model.minAnnualWageK}k/1y) to meet squad floor` });
      minTopupSlot += 1;
    }
    squadsFormed.set(team.teamId, { team: { ...structuredClone(team), squadIds: clubPlayers.map((p) => p.playerId) }, players: clubPlayers });
  }
  const finalTeams: WorldPack["teams"] = sortedTeams.map((t) => squadsFormed.get(t.teamId)!.team);
  const finalActivePlayers: Player[] = sortedTeams.flatMap((t) => squadsFormed.get(t.teamId)!.players);

  // The free-agent pool, kept within the model's bounds for 24 clubs (48 to 120).
  const poolBefore = new Set(pool.map((f) => f.playerId));
  const usedIds = new Set<string>([
    ...finalActivePlayers.map((p) => p.playerId), ...retiredFull.map((r) => r.playerId), ...stage3.youthAcademy.map((y) => y.player.playerId), ...pool.map((f) => f.playerId),
  ]);
  if (pool.length < model.minFreeAgentPoolSize) {
    pool.push(...buildBalancedFreeAgentAdditions(input.worldIdentity, input.toSeasonNumber, input.nextCalendarYear, model.minFreeAgentPoolSize - pool.length, 50, usedIds, market)
      .map((fa) => FreeAgentRecordV2Schema.parse(fa)));
  }
  if (pool.length > model.maxFreeAgentPoolSize) {
    pool.sort((a, b) => {
      const expA = a.enteredReason === "CONTRACT_EXPIRED" ? 20 : 0;
      const expB = b.enteredReason === "CONTRACT_EXPIRED" ? 20 : 0;
      return b.askingAnnualWageK + expB - (a.askingAnnualWageK + expA) || compareCodePoints(a.playerId, b.playerId);
    });
    pool = pool.slice(0, model.maxFreeAgentPoolSize);
  }
  pool.sort((a, b) => compareCodePoints(a.playerId, b.playerId));
  const generatedFreeAgentIds = pool.map((f) => f.playerId).filter((id) => !poolBefore.has(id));

  // The lifecycle with the squads the economy formed (the existing sync, on the V2 view), back to V3.
  const signedYouth = new Set(youthContractsSignedIds);
  const reconciledAcademy = stage3.youthAcademy.map((prospect) =>
    newlyPromotedYouthIds.has(prospect.player.playerId) && !signedYouth.has(prospect.player.playerId) ? { ...prospect, promotedInSeasonNumber: null, queuedForPromotion: false } : prospect);
  const retiredView = retiredFull.map((r) => ({ ...r, careerTeamIds: r.careerTeamIds.slice(-8) })).sort((a, b) => compareCodePoints(a.playerId, b.playerId));
  const { lifecycleSha256: _stage3Hash, ...stage3Core } = stage3;
  void _stage3Hash;
  const withRetired = sealPlayerLifecycleState({ ...stage3Core, retiredPlayers: retiredView, youthAcademy: reconciledAcademy });
  const existingActive = new Set(stage3.activeWorld.players.map((p) => p.playerId));
  const synced = syncLifecycleWithWorldRosterMutation({
    lifecycle: withRetired, worldId: input.worldIdentity.worldId, seasonNumber: input.toSeasonNumber, nextTeams: finalTeams, nextPlayers: finalActivePlayers,
    addedPlayers: finalActivePlayers.filter((p) => !existingActive.has(p.playerId)),
  });
  const lifecycle = tieredLifecycleFromV2View(synced, retiredFull);

  const finalContracts = [...workingContracts.values()].sort((a, b) => compareCodePoints(a.playerId, b.playerId));
  const plans = [...planOf.values()];
  const transitionSummary = SeasonEconomyTransitionSummarySchema.parse({
    fromSeasonNumber: input.fromSeasonNumber, toSeasonNumber: input.toSeasonNumber, calendarYear: input.nextCalendarYear,
    humanRenewedCount: 0, aiRenewedCount, expiredToFreeAgencyIds: expiredToFreeAgencyIds.sort(), retiredContractClosedIds: retiredContractClosedIds.sort(),
    youthContractsSignedIds: youthContractsSignedIds.sort(), aiOffseasonFreeAgentSigningsIds: aiOffseasonFreeAgentSigningsIds.sort(), minimumTopupSignedIds: minimumTopupSignedIds.sort(),
  });
  const next = sealTieredEconomyState({
    economyVersion: v3 ? SQUAD_ECONOMY_STATE_V3_VERSION : SQUAD_ECONOMY_STATE_V2_VERSION,
    model,
    contracts: finalContracts,
    freeAgents: pool,
    clubBudgets: computeTieredClubBudgets({ plans, seasonNumber: input.toSeasonNumber, contracts: finalContracts, deadCapByTeam: new Map() }),
    cash: cashAfter,
    negotiationWindow: NegotiationWindowStateSchema.parse({ seasonNumber: input.toSeasonNumber, windowPhase: "OPEN", currentRound: 1, maxRounds: MAX_NEGOTIATION_ROUNDS_PER_WINDOW, offers: [] }),
    ledger: nextLedger,
    appliedCommandIds: [],
    transitions: [...economy.transitions, transitionSummary],
  } as TieredEconomyCore);

  const createdPlayers: TieredRolloverResult["createdPlayers"][number][] = [
    ...stage3Transition.generatedYouthIds.map((id) => ({ playerId: id, source: "YOUTH_PROSPECT" as const, teamId: stage3.youthAcademy.find((y) => y.player.playerId === id)!.teamId })),
    ...stage3Transition.promotedYouthIds.filter((id) => id.startsWith("py-emg-")).map((id) => ({ playerId: id, source: "EMERGENCY_YOUTH" as const, teamId: sortedTeams.find((t) => t.squadIds.includes(id))!.teamId })),
    ...generatedFreeAgentIds.map((id) => ({ playerId: id, source: "GENERATED_FREE_AGENT" as const, teamId: null })),
    ...minimumTopupSignedIds.map((id) => ({ playerId: id, source: "MINIMUM_TOP_UP" as const, teamId: finalTeams.find((t) => t.squadIds.includes(id))!.teamId })),
  ];
  return {
    lifecycle: validateTieredLifecycleState(lifecycle),
    economy: validateTieredEconomyState(next, lifecycle, input.toSeasonNumber),
    scoutingPurchases: scouting ? scouting.purchases : null,
    scoutingKnowledge: knowledge,
    money: money.clubs,
    transitionSummary,
    createdPlayers: createdPlayers.sort((a, b) => compareCodePoints(a.playerId, b.playerId)),
  };
}
