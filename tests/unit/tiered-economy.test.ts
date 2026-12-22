/**
 * Plan step 5, stage 3 part B (docs/pavilion/step5/STAGE3B_ECONOMY_AND_LIFECYCLE.md): tier money, club cash, the
 * 24-club lifecycle and the nationality ledger, on rollovers between synthetic seasons (no match is played here; the
 * five-season run with played seasons is scripts/step5/tiered-career-run.ts).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, RetiredPlayerRecordSchema } from "@lcxxvi/contracts";
import {
  PlayerLifecycleStateV3Schema, RetiredPlayerRecordV2Schema, SquadEconomyStateV2Schema,
  type TieredLifecycleState,
} from "@lcxxvi/contracts/tiered";
import { cashTopUpLimitK, relegationCushionBudgetK, T20_TIERED_LEAGUE_COMPETITION, TIERED_SQUAD_ECONOMY_MODEL_V1, tierWageBudgetK } from "@lcxxvi/data/tiered";
import { createStateHasher } from "@lcxxvi/simulation";
import {
  advanceTieredCareerAtRollover, appendNationalityEntries, createInitialTieredEconomyState, createInitialTieredLifecycleState, ledgerNationality,
  planTieredRolloverMoney, setTieredCashTopUpSetting, tieredClubBudgetForSeason, tieredWorldIdentity, validateTieredEconomyState, validateTieredLifecycleState,
  verifyClubCashLedger, verifyTieredWorldBytes, type SeasonEndResult, type TieredTiers,
} from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const hash = createStateHasher().hash;
const SEED = "lcxxvi-step5-stage3b-unit-v1";
const identity = tieredWorldIdentity("world-stage3b-unit", SEED, world);
const INITIAL_TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const MODEL_SHA256 = "8c3dda70c5c5e8ada5d4cb76aa709729c707567557c737d493c74e1608afb94b";

/** A synthetic season end: each tier finishes in the given order (two up and two down at each boundary). */
function syntheticEnd(order: TieredTiers): SeasonEndResult {
  const [t1, t2, t3] = order as [string[], string[], string[]];
  const sort = (list: string[]) => [...list].sort();
  const move = (ids: string[], ranks: number[], from: number, to: number, direction: "PROMOTED" | "RELEGATED") =>
    ids.map((teamId, i) => ({ teamId, fromTierId: TIER_IDS[from]!, toTierId: TIER_IDS[to]!, direction, finalRank: ranks[i]! }));
  return {
    championTeamId: t1[0]!, tierWinners: [t1[0]!, t2[0]!, t3[0]!],
    movements: [move(t1.slice(6), [7, 8], 0, 1, "RELEGATED"), move(t2.slice(0, 2), [1, 2], 1, 0, "PROMOTED"), move(t2.slice(6), [7, 8], 1, 2, "RELEGATED"), move(t3.slice(0, 2), [1, 2], 2, 1, "PROMOTED")].flat(),
    nextTiers: [sort([...t1.slice(0, 6), ...t2.slice(0, 2)]), sort([...t1.slice(6), ...t2.slice(2, 6), ...t3.slice(0, 2)]), sort([...t2.slice(6), ...t3.slice(2)])],
  };
}
/** A deterministic finishing order for a season: each tier's clubs ordered by a hash of the season and the club. */
const orderFor = (tiers: TieredTiers, season: number): TieredTiers =>
  tiers.map((tier) => [...tier].sort((a, b) => (hash({ season, a }) < hash({ season, a: b }) ? -1 : 1))) as unknown as TieredTiers;

// Stage E2b: a rollover returns either three-tier lifecycle version (V3 or V4), so the career holds the union.
function newCareer(managedSetting?: Parameters<typeof setTieredCashTopUpSetting>[1]): { lifecycle: TieredLifecycleState; economy: ReturnType<typeof createInitialTieredEconomyState> } {
  const lifecycle = createInitialTieredLifecycleState({ worldIdentity: identity, baseWorld: world, calendarYear: 2027 });
  let economy = createInitialTieredEconomyState({ worldIdentity: identity, lifecycle, tiers: INITIAL_TIERS, calendarYear: 2027, currentDate: "2027-03-01" });
  if (managedSetting) economy = setTieredCashTopUpSetting(economy, managedSetting);
  return { lifecycle, economy };
}

/** Synthetic workloads: every squad player 10 matches, with runs and wickets by role. */
function syntheticStats(lifecycle: ReturnType<typeof newCareer>["lifecycle"]) {
  return lifecycle.activeWorld.players.map((p, i) => ({
    playerId: p.playerId, matches: 10, runs: p.role === "BOWLER" ? 40 : 150 + (i % 7) * 20, wickets: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 8 + (i % 5) : 0,
    ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0,
  }));
}

function runRollovers(seasons: number, managedTeamId: string | null = "team-17") {
  let { lifecycle, economy } = newCareer();
  let tiers = INITIAL_TIERS;
  const results = [];
  for (let s = 1; s <= seasons; s += 1) {
    const order = orderFor(tiers, s);
    const end = syntheticEnd(order);
    const rolled = advanceTieredCareerAtRollover({
      lifecycle, economy, worldIdentity: identity, fromSeasonNumber: s, toSeasonNumber: s + 1, closedCalendarYear: 2026 + s, nextCalendarYear: 2027 + s,
      rolloverDate: `${2027 + s}-03-01`, seasonTiers: tiers, end, finalTables: order, seasonPlayerStats: syntheticStats(lifecycle), managedTeamId,
    });
    results.push({ end, rolled, tiersBefore: tiers });
    lifecycle = rolled.lifecycle; economy = rolled.economy; tiers = end.nextTiers;
  }
  return results;
}

describe("the pinned tiered economy constant", () => {
  it("holds the owner's figures, unchanged", () => {
    expect(TIERED_SQUAD_ECONOMY_MODEL_V1.tierBudgetsK).toEqual([2500, 2100, 1750]);
    expect([1, 2, 3].map((n) => tierWageBudgetK(n))).toEqual([2500, 2100, 1750]);
    expect([2, 3].map((n) => relegationCushionBudgetK(n))).toEqual([2300, 1925]);
    expect([1, 2, 3].map((n) => cashTopUpLimitK(n))).toEqual([625, 525, 437]);
    expect([TIERED_SQUAD_ECONOMY_MODEL_V1.titleBonusK, TIERED_SQUAD_ECONOMY_MODEL_V1.assistingFeeK]).toEqual([3000, 1500]);
    expect([TIERED_SQUAD_ECONOMY_MODEL_V1.minFreeAgentPoolSize, TIERED_SQUAD_ECONOMY_MODEL_V1.maxFreeAgentPoolSize]).toEqual([48, 120]);
    // The constant's canonical hash, pinned: no figure changes in part B.
    expect(hash(TIERED_SQUAD_ECONOMY_MODEL_V1)).toBe(MODEL_SHA256);
  });
});

describe("a new 24-club career's economy and lifecycle", () => {
  const { lifecycle, economy } = newCareer();

  it("starts every club on its tier's budget with no cash, contracts within 86% of the figure, and 54 free agents", () => {
    expect(economy.clubBudgets).toHaveLength(24);
    for (const b of economy.clubBudgets) {
      const tier = TIER_IDS.indexOf(b.tierId) + 1;
      expect(b.annualWageBudgetK).toBe(tierWageBudgetK(tier));
      expect(b.basis).toBe("TIER");
      expect(b.committedWagesK).toBeLessThanOrEqual(Math.floor(tierWageBudgetK(tier) * 0.86));
      expect([b.cushionK, b.cashTopUpK, b.cashChargedK]).toEqual([0, 0, 0]);
    }
    expect(economy.cash.balances.every((b) => b.balanceK === 0)).toBe(true);
    expect(economy.cash.userTopUpSetting).toEqual({ mode: "AS_MUCH_AS_ALLOWED" });
    expect(economy.freeAgents).toHaveLength(54);
    expect(economy.contracts).toHaveLength(480);
    expect(SquadEconomyStateV2Schema.safeParse(economy).success).toBe(true);
    expect(PlayerLifecycleStateV3Schema.safeParse(lifecycle).success).toBe(true);
    expect(lifecycle.lifecycleVersion).toBe("LC_PLAYER_LIFECYCLE_STATE_V3_TIERED");
    expect(lifecycle.youthAcademy).toHaveLength(72);
  });

  it("gives every created player a nationality: youth by the academy's club, free agents by the seeded stream", () => {
    const ledger = appendNationalityEntries([], [
      ...lifecycle.youthAcademy.map((y) => ({ playerId: y.player.playerId, source: "YOUTH_PROSPECT" as const, teamId: y.teamId })),
      ...economy.freeAgents.map((f) => ({ playerId: f.playerId, source: "GENERATED_FREE_AGENT" as const, teamId: null })),
    ], { nationPack, baseSeed: SEED, seasonNumber: 1 });
    expect(ledger).toHaveLength(126);
    for (const y of lifecycle.youthAcademy) expect(ledgerNationality(ledger)[y.player.playerId]).toBe(nationPack.clubHomeNation[y.teamId]);
    expect(new Set(ledger.filter((e) => e.reason === "GENERATED_FREE_AGENT").map((e) => e.nationId)).size).toBeGreaterThan(4);
    // Append-only and repeatable: appending the same players again adds nothing; pack players are never added.
    expect(appendNationalityEntries(ledger, [{ playerId: "p001", source: "GENERATED_FREE_AGENT", teamId: null }, { playerId: lifecycle.youthAcademy[0]!.player.playerId, source: "YOUTH_PROSPECT", teamId: "team-01" }], { nationPack, baseSeed: SEED, seasonNumber: 2 })).toEqual(ledger);
  });
});

describe("the rollover's money (design section 13.9.2)", () => {
  const { economy } = newCareer();
  const end = syntheticEnd(INITIAL_TIERS);
  const plan = (e: Parameters<typeof planTieredRolloverMoney>[0]["economy"], managed: string | null = null) =>
    planTieredRolloverMoney({ economy: e, seasonTiers: INITIAL_TIERS, end, toSeasonNumber: 2, rolloverDate: "2028-03-01", managedTeamId: managed });

  it("pays 3,000k to each tier winner and 1,500k to each moved club: 21,000k a season", () => {
    const { clubs, cash } = plan(economy);
    expect(clubs.reduce((s, c) => s + c.titleBonusK, 0)).toBe(9000);
    expect(clubs.reduce((s, c) => s + c.assistingFeeK, 0)).toBe(12000);
    expect(clubs.filter((c) => c.titleBonusK === 3000).map((c) => c.teamId)).toEqual([...end.tierWinners].sort());
    expect(clubs.filter((c) => c.assistingFeeK === 1500)).toHaveLength(8);
    expect(cash.ledger.filter((e) => e.type === "TITLE_BONUS")).toHaveLength(3);
    expect(cash.ledger.filter((e) => e.type === "ASSISTING_FEE")).toHaveLength(8);
    verifyClubCashLedger(cash);
  });

  it("sets the design's budgets: cushion plus fee, promoted winners, and the per-season top-up limit", () => {
    const { clubs } = plan(economy);
    const by = new Map(clubs.map((c) => [c.teamId, c]));
    const [t1, t2, t3] = INITIAL_TIERS as [string[], string[], string[]];
    // Tier 1 champion: 2,500k + 625k top-up from 3,000k.
    expect(by.get(t1[0]!)!.plan).toMatchObject({ annualWageBudgetK: 3125, cashTopUpK: 625, basis: "TIER_WITH_CASH" });
    expect(by.get(t1[0]!)!.balanceAfterK).toBe(2375);
    // Relegated from tier 1: 2,100k + 200k cushion + 525k top-up = 2,825k.
    expect(by.get(t1[7]!)!.plan).toMatchObject({ tierId: "tier-2", annualWageBudgetK: 2825, cushionK: 200, cashTopUpK: 525 });
    // Tier 2 winner promoted: 2,500k + 625k = 3,125k; tier 2 runner-up the same from its 1,500k fee.
    expect(by.get(t2[0]!)!.plan).toMatchObject({ tierId: "tier-1", annualWageBudgetK: 3125 });
    expect(by.get(t2[0]!)!.balanceAfterK).toBe(3875);
    expect(by.get(t2[1]!)!.balanceAfterK).toBe(875);
    // Tier 3 winner promoted: 2,100k + 525k = 2,625k.
    expect(by.get(t3[0]!)!.plan).toMatchObject({ tierId: "tier-2", annualWageBudgetK: 2625 });
    // Relegated from tier 2: 1,750k + 175k + 437k = 2,362k.
    expect(by.get(t2[7]!)!.plan).toMatchObject({ tierId: "tier-3", annualWageBudgetK: 2362, cushionK: 175, cashTopUpK: 437 });
    // A club with no cash stays on its tier figure.
    expect(by.get(t1[3]!)!.plan).toMatchObject({ annualWageBudgetK: 2500, basis: "TIER", cashTopUpK: 0 });
  });

  it("applies the user's standing setting to the managed club only", () => {
    const t1 = INITIAL_TIERS[0]![0]!;
    const fixed = plan(setTieredCashTopUpSetting(economy, { mode: "FIXED_AMOUNT", amountK: 100 }), t1).clubs.find((c) => c.teamId === t1)!;
    expect(fixed.plan.cashTopUpK).toBe(100);
    expect(fixed.balanceAfterK).toBe(2900);
    const none = plan(setTieredCashTopUpSetting(economy, { mode: "NONE" }), t1).clubs.find((c) => c.teamId === t1)!;
    expect(none.plan.cashTopUpK).toBe(0);
    const other = INITIAL_TIERS[1]![0]!;
    expect(plan(setTieredCashTopUpSetting(economy, { mode: "NONE" }), t1).clubs.find((c) => c.teamId === other)!.plan.cashTopUpK).toBe(625);
    const tooMuch = plan(setTieredCashTopUpSetting(economy, { mode: "FIXED_AMOUNT", amountK: 5000 }), t1).clubs.find((c) => c.teamId === t1)!;
    expect(tooMuch.plan.cashTopUpK).toBe(625);
  });

  it("charges wages owed above the budget to cash first, then holds the budget at wages owed", () => {
    const club = (balanceK: number, wagesOwedK: number, relegatedIntoTier = false) =>
      tieredClubBudgetForSeason({ teamId: "team-20", tierId: "tier-3", relegatedIntoTier, balanceK, requestedTopUpK: 437, wagesOwedK, model: TIERED_SQUAD_ECONOMY_MODEL_V1 });
    // Owes 3,000k with 3,000k of cash: a 437k top-up, then 813k charged; the budget is 3,000k, on cash.
    expect(club(3000, 3000)).toMatchObject({ cashTopUpK: 437, cashChargedK: 813, annualWageBudgetK: 3000, basis: "TIER_WITH_CASH" });
    // Owes 3,000k with 1,000k: 437k top-up, the other 563k charged, the rest held at wages owed.
    expect(club(1000, 3000)).toMatchObject({ cashTopUpK: 437, cashChargedK: 563, annualWageBudgetK: 3000, basis: "HELD_AT_WAGES_OWED" });
    // No cash: held at wages owed.
    expect(club(0, 3000)).toMatchObject({ cashTopUpK: 0, cashChargedK: 0, annualWageBudgetK: 3000, basis: "HELD_AT_WAGES_OWED" });
    // Owes less than the base: nothing charged; the top-up only.
    expect(club(200, 1500)).toMatchObject({ cashTopUpK: 200, cashChargedK: 0, annualWageBudgetK: 1950, basis: "TIER_WITH_CASH" });
    // Relegated, no cash, owes little: tier figure plus cushion.
    expect(club(0, 1000, true)).toMatchObject({ cushionK: 175, annualWageBudgetK: 1925, basis: "TIER_WITH_CUSHION" });
    expect(club(0, 1000)).toMatchObject({ annualWageBudgetK: 1750, basis: "TIER" });
  });
});

describe("rollovers between synthetic seasons", () => {
  const first = runRollovers(5);

  it("keeps every balance at 0 or above, every club within budget, and both ledgers verifying, for five rollovers", () => {
    for (const { rolled } of first) {
      const e = rolled.economy;
      validateTieredEconomyState(e, rolled.lifecycle);
      validateTieredLifecycleState(rolled.lifecycle);
      const balances = verifyClubCashLedger(e.cash);
      expect([...balances.values()].every((v) => v >= 0)).toBe(true);
      for (const b of e.clubBudgets) expect(b.committedWagesK + b.deadCapWagesK).toBeLessThanOrEqual(b.annualWageBudgetK);
      for (const team of rolled.lifecycle.activeWorld.teams) expect(team.squadIds.length).toBeGreaterThanOrEqual(18);
      expect(e.freeAgents.length).toBeGreaterThanOrEqual(48);
      expect(e.freeAgents.length).toBeLessThanOrEqual(120);
      expect(canonicalJson(e.model)).toBe(canonicalJson(TIERED_SQUAD_ECONOMY_MODEL_V1));
    }
    // Each rollover credits 21,000k; spends never exceed the balance.
    const ledger = first.at(-1)!.rolled.economy.cash.ledger;
    expect(ledger.filter((e) => e.type === "TITLE_BONUS" || e.type === "ASSISTING_FEE").reduce((s, e) => s + e.creditK, 0)).toBe(5 * 21000);
  }, 300_000);

  it("ages, develops and retires players, and adds youth and free agents, across 24 clubs", () => {
    const last = first.at(-1)!.rolled;
    expect(last.lifecycle.transitions).toHaveLength(5);
    expect(last.lifecycle.retiredPlayers.length).toBeGreaterThan(0);
    expect(last.economy.transitions).toHaveLength(5);
    expect(first.some(({ rolled }) => rolled.createdPlayers.some((p) => p.source === "YOUTH_PROSPECT"))).toBe(true);
    for (const r of last.lifecycle.retiredPlayers) expect(RetiredPlayerRecordV2Schema.safeParse(r).success).toBe(true);
    for (const { rolled } of first) for (const report of rolled.lifecycle.transitions.at(-1)!.developedPlayers) expect(report.matchesPlayed).toBeLessThanOrEqual(20);
  }, 300_000);

  it("is repeatable: the same inputs give the same five rollovers, byte for byte", () => {
    const second = runRollovers(5);
    expect(second.map(({ rolled }) => [rolled.economy.economySha256, rolled.lifecycle.lifecycleSha256, hash(rolled.money)]))
      .toEqual(first.map(({ rolled }) => [rolled.economy.economySha256, rolled.lifecycle.lifecycleSha256, hash(rolled.money)]));
  }, 300_000);

  it("refuses a tampered cash ledger or balance", () => {
    const cash = first.at(-1)!.rolled.economy.cash;
    const badBalance = { ...cash, balances: cash.balances.map((b, i) => (i === 0 ? { ...b, balanceK: b.balanceK + 1 } : b)) } as typeof cash;
    expect(() => verifyClubCashLedger(badBalance)).toThrow(/CASH_BALANCE_MISMATCH/);
    const badEntry = { ...cash, ledger: cash.ledger.map((e, i) => (i === 2 ? { ...e, creditK: e.creditK + 1 } : e)) } as typeof cash;
    expect(() => verifyClubCashLedger(badEntry)).toThrow(/CASH_LEDGER/);
  });
});

describe("the new lifecycle versions", () => {
  it("keeps up to 24 clubs on a retired record, where the V1 record keeps 8", () => {
    const record = { ...runRollovers(1)[0]!.rolled.lifecycle.retiredPlayers[0]!, careerTeamIds: Array.from({ length: 12 }, (_, i) => `team-${String(i + 1).padStart(2, "0")}`) };
    expect(RetiredPlayerRecordV2Schema.safeParse(record).success).toBe(true);
    expect(RetiredPlayerRecordSchema.safeParse(record).success).toBe(false);
    expect(RetiredPlayerRecordV2Schema.safeParse({ ...record, careerTeamIds: Array.from({ length: 25 }, (_, i) => `team-${i}`) }).success).toBe(false);
  }, 300_000);
});
