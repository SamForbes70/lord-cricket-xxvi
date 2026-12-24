/** The contract warnings' reading of the career, and "Renew my best XI at the asking wage". */
import { describe, expect, it, vi } from "vitest";
import type { RecentPlayerSeasonStatsSummary } from "@lcxxvi/simulation";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

async function career(seed: string, teamIndex = 0) {
  const seasonRepo = new InMemorySeasonRepo();
  const svc = new CareerApplicationService(`owner-${seed}`, seasonRepo, undefined, new InMemoryPersistentWorldRepo(seasonRepo));
  await svc.boot();
  await svc.createCareer(careerWorld.teams[teamIndex]!.teamId, null, { seed, worldId: `world-${seed}`, careerId: `career-${seed}` });
  return svc;
}
const ownContracts = (svc: CareerApplicationService) =>
  svc.getEconomyState()!.contracts.filter((contract) => contract.teamId === svc.getPersistentState()!.controlledTeamId);

describe("contract warnings", () => {
  it("lists exactly the club's contracts that end this season, the best eleven first, without changing the career", async () => {
    const svc = await career("warn-list");
    const before = svc.getPersistentState()!.stateSha256;
    const leavers = svc.contractLeavers();
    const ending = ownContracts(svc).filter((contract) => contract.expiresAfterSeasonNumber === 1).map((contract) => contract.playerId);
    expect(ending.length).toBeGreaterThan(0);
    expect(leavers.map((leaver) => leaver.player.playerId).sort()).toEqual([...ending].sort());
    const flags = leavers.map((leaver) => leaver.inBestEleven);
    expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
    expect(svc.getPersistentState()!.stateSha256).toBe(before);
  });

  it("renews the best eleven at the asking wage in one saved step, and gives the same result again", async () => {
    const run = async () => {
      const svc = await career("warn-renew");
      const wanted = svc.contractLeavers().filter((leaver) => leaver.inBestEleven);
      const revision = svc.getPersistentState()!.revision;
      const { renewedIds } = await svc.renewBestEleven();
      return { svc, wanted, renewedIds, steps: svc.getPersistentState()!.revision - revision };
    };
    const first = await run();
    expect(first.wanted.length).toBeGreaterThan(0);
    expect(first.steps).toBe(1);
    expect([...first.renewedIds].sort()).toEqual(first.wanted.map((leaver) => leaver.player.playerId).sort());
    for (const leaver of first.wanted) {
      const contract = first.svc.playerContract(leaver.player.playerId)!;
      expect(contract.annualWageK).toBe(leaver.askingWageK);
      expect(contract.expiresAfterSeasonNumber).toBe(1 + leaver.termSeasons);
    }
    expect(first.svc.contractLeavers().some((leaver) => leaver.inBestEleven)).toBe(false);
    const second = await run();
    expect(second.svc.getEconomyState()!.economySha256).toBe(first.svc.getEconomyState()!.economySha256);
  });

  it("replaces an offer that is too low, and marks an offer no round has settled", async () => {
    const svc = await career("warn-low");
    const target = svc.contractLeavers().find((leaver) => leaver.inBestEleven && leaver.askingWageK > 20)!;
    await svc.submitContractOffer({ playerId: target.player.playerId, offerKind: "RENEWAL", annualWageK: target.askingWageK - 1, termSeasons: target.termSeasons });
    expect(svc.contractLeavers().find((leaver) => leaver.player.playerId === target.player.playerId)!.offerWaiting).toBe(true);
    const { renewedIds } = await svc.renewBestEleven();
    expect(renewedIds).toContain(target.player.playerId);
    expect(svc.playerContract(target.player.playerId)!.annualWageK).toBe(target.askingWageK);
  });

  it("skips a player the wage budget cannot cover instead of failing the whole club", async () => {
    const svc = await career("warn-budget");
    // A good season raises the asking wage above the current one; playing one here would take a minute, so give two
    // players of the best eleven its figures.
    const stars = svc.contractLeavers().filter((leaver) => leaver.inBestEleven).slice(0, 2).map((leaver) => leaver.player.playerId);
    vi.spyOn(svc as unknown as { recentPlayerStatsForMarket(): RecentPlayerSeasonStatsSummary[] }, "recentPlayerStatsForMarket").mockReturnValue(
      stars.map((playerId) => ({ playerId, matches: 14, runs: 600, wickets: 25, ballsFaced: 400, bowlingLegalBalls: 300 })));
    const dearer = svc.contractLeavers().filter((leaver) => leaver.inBestEleven && leaver.askingWageK > leaver.currentWageK);
    expect(dearer.map((leaver) => leaver.player.playerId).sort()).toEqual([...stars].sort());
    // Spend all the wage space on generous renewals for everybody else whose contract is ending.
    const { maxAnnualWageK } = svc.getEconomyState()!.model;
    const dearerIds = new Set(dearer.map((leaver) => leaver.player.playerId));
    for (const other of svc.contractLeavers().filter((leaver) => !dearerIds.has(leaver.player.playerId))) {
      const annualWageK = Math.min(maxAnnualWageK, other.currentWageK + svc.managedClubBudget()!.availableWageSpaceK);
      if (annualWageK >= other.askingWageK) await svc.submitContractOffer({ playerId: other.player.playerId, offerKind: "RENEWAL", annualWageK, termSeasons: 1 });
    }
    expect(svc.managedClubBudget()!.availableWageSpaceK).toBeLessThan(Math.min(...dearer.map((leaver) => leaver.askingWageK - leaver.currentWageK)));
    const { renewedIds } = await svc.renewBestEleven();
    expect(renewedIds.length).toBeGreaterThan(0);
    expect(svc.contractLeavers().filter((leaver) => leaver.inBestEleven).map((leaver) => leaver.player.playerId).sort()).toEqual([...stars].sort());
    expect(svc.managedClubBudget()!.availableWageSpaceK).toBeGreaterThanOrEqual(0);
  });
});
