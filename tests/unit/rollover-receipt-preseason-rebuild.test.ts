/**
 * Player report (Windows build of 0e8541a, a new career): LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH after the first
 * season rollover. Before the first fixture of season 2, any squad change that rebuilds the season (a negotiation round
 * that signs a player, a pre-season youth promotion, a release or an accepted counter offer) gives the season a new
 * schedule, because the roster schedule hashes the roster pack. The rebuilt world carried the rollover receipt
 * unchanged, so its `nextScheduleSha256` no longer named the current season's schedule and sealing the world threw.
 * Season 1 never showed it: a first season has no receipt. Kept in its own file because it plays a whole season.
 */
import { describe, expect, it } from "vitest";
import { PERSISTENT_WORLD_STATE_V7_VERSION, PERSISTENT_WORLD_STATE_V23_VERSION } from "@lcxxvi/contracts";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

async function playSeason(svc: CareerApplicationService) {
  for (let guard = 0; guard < 400 && svc.getState()!.phase !== "COMPLETE"; guard++) {
    const state = svc.getState()!;
    const next = svc.nextManagedFixture();
    if (next && state.careerState.currentDate >= next.matchDayDate) await svc.simulateManagedFixture();
    else await svc.advanceDay();
  }
}

describe("pre-season squad changes after a season rollover", () => {
  it("keep the rollover receipt bound to the rebuilt season, then play and reload season 2", async () => {
    const seasonRepo = new InMemorySeasonRepo();
    const repo = new InMemoryPersistentWorldRepo(seasonRepo);
    const svc = new CareerApplicationService("receipt-preseason", seasonRepo, undefined, repo);
    await svc.boot();
    await svc.createCareer(careerWorld.teams[3]!.teamId, null, {
      seed: "receipt-preseason",
      worldId: "world-receipt-preseason",
      careerId: "career-receipt-preseason",
      worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION,
    });
    await playSeason(svc);
    await svc.closeSeasonAndAdvance();

    const opened = svc.getPersistentState()!;
    expect(opened.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(opened.currentSeasonNumber).toBe(2);
    expect(opened.currentSeason.completedMatches).toHaveLength(0);
    const rolloverReceipt = opened.lastRolloverReceipt!;
    expect(rolloverReceipt.nextScheduleSha256).toBe(opened.currentSeason.schedule.scheduleSha256);

    // Pre-season youth promotion rebuilds the season with a new roster pack.
    const prospect = svc.managedYouthAcademyProspects()[0]!;
    await svc.promoteYouthProspectNow(prospect.prospectId);
    const afterPromotion = svc.getPersistentState()!;
    expect(afterPromotion.currentSeason.schedule.scheduleSha256).not.toBe(rolloverReceipt.nextScheduleSha256);

    // A negotiation round that signs a free agent rebuilds it again.
    const freeAgent = svc.getEconomyState()!.freeAgents[0]!;
    await svc.submitContractOffer({
      playerId: freeAgent.playerId,
      offerKind: "FREE_AGENT",
      annualWageK: freeAgent.askingAnnualWageK + 20,
      termSeasons: 1,
    });
    const round = await svc.resolveNegotiationRound();
    expect(round.signedOffers.some((offer) => offer.playerId === freeAgent.playerId)).toBe(true);

    for (const world of [afterPromotion, svc.getPersistentState()!]) {
      const receipt = world.lastRolloverReceipt!;
      expect(receipt.nextScheduleSha256).toBe(world.currentSeason.schedule.scheduleSha256);
      expect(receipt.nextSeasonId).toBe(world.currentSeason.seasonId);
      // What the rollover closed is unchanged.
      expect(receipt.fromSeasonNumber).toBe(rolloverReceipt.fromSeasonNumber);
      expect(receipt.toSeasonNumber).toBe(rolloverReceipt.toSeasonNumber);
      expect(receipt.closedSeasonId).toBe(rolloverReceipt.closedSeasonId);
      expect(receipt.closedSeasonStateSha256).toBe(rolloverReceipt.closedSeasonStateSha256);
      expect(receipt.closedSeasonRecordSha256).toBe(rolloverReceipt.closedSeasonRecordSha256);
      expect(receipt.nextStartDate).toBe(rolloverReceipt.nextStartDate);
    }

    // Season 2 match play, then a fresh session loads the save and plays on.
    for (let i = 0; i < 3; i++) await svc.simulateManagedFixture();
    expect(svc.getState()!.completedMatches.length).toBeGreaterThanOrEqual(3);
    const playedBeforeReload = svc.getState()!.completedMatches.length;
    await svc.releaseWriter();

    const reloaded = new CareerApplicationService("receipt-preseason-reload", seasonRepo, undefined, repo);
    await reloaded.boot();
    expect(reloaded.getPersistentState()!.currentSeason.completedMatches).toHaveLength(playedBeforeReload);
    await reloaded.simulateManagedFixture();
    expect(reloaded.getState()!.completedMatches.length).toBeGreaterThan(playedBeforeReload);
    const final = reloaded.getPersistentState()!;
    expect(final.lastRolloverReceipt!.nextScheduleSha256).toBe(final.currentSeason.schedule.scheduleSha256);
  }, 600_000);
});
