/**
 * Item 139 (owner decision 170): the "Create V3 contracts & economy copy" upgrade, and the Stage 2 to Stage 3 copy,
 * give the copy a new world id, and a season's id is the world id plus the season number. When the copy's current
 * season is rebuilt before its first match (by the upgrade itself for a Stage 2 source, or by a pre-season squad change
 * in the copy), the rebuilt season has a new id, while the rollover receipt carried over from the old save still named
 * the old one, so sealing threw LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_MISMATCH. The receipt is now re-bound to the
 * rebuilt season (same season number, same start date, no match played); what the rollover closed is unchanged. The
 * same rule heals copies already made: a copy loaded in a fresh session takes its pre-season squad changes.
 * Design: docs/pavilion/step8/ITEM139_LEGACY_RECEIPT.md. Kept in its own file because it plays two whole seasons.
 */
import { describe, expect, it } from "vitest";
import {
  PERSISTENT_WORLD_STATE_V2_VERSION,
  PERSISTENT_WORLD_STATE_V3_VERSION,
  PERSISTENT_WORLD_STATE_VERSION,
  type PersistentWorldRolloverReceipt,
} from "@lcxxvi/contracts";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { rolloverReceiptForRebuiltSeason } from "../../apps/web/src/career/world-state.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

async function playSeason(svc: CareerApplicationService) {
  for (let guard = 0; guard < 400 && svc.getState()!.phase !== "COMPLETE"; guard++) {
    const state = svc.getState()!;
    const next = svc.nextManagedFixture();
    if (next && state.careerState.currentDate >= next.matchDayDate) await svc.simulateManagedFixture();
    else await svc.advanceDay();
  }
}

type AnyWorld = NonNullable<ReturnType<CareerApplicationService["getPersistentState"]>>;

function expectReceiptBound(world: AnyWorld, original: PersistentWorldRolloverReceipt) {
  const receipt = world.lastRolloverReceipt!;
  expect(receipt.nextSeasonId).toBe(world.currentSeason.seasonId);
  expect(receipt.nextScheduleSha256).toBe(world.currentSeason.schedule.scheduleSha256);
  // What the rollover closed, and the season it opened, are unchanged.
  expect(receipt.receiptVersion).toBe(original.receiptVersion);
  expect(receipt.fromSeasonNumber).toBe(original.fromSeasonNumber);
  expect(receipt.toSeasonNumber).toBe(original.toSeasonNumber);
  expect(receipt.closedSeasonId).toBe(original.closedSeasonId);
  expect(receipt.closedSeasonStateSha256).toBe(original.closedSeasonStateSha256);
  expect(receipt.closedSeasonRecordSha256).toBe(original.closedSeasonRecordSha256);
  expect(receipt.nextStartDate).toBe(original.nextStartDate);
}

async function preSeasonSquadChanges(svc: CareerApplicationService, original: PersistentWorldRolloverReceipt) {
  const before = svc.getPersistentState()!;
  expect(before.currentSeason.completedMatches).toHaveLength(0);
  const freeAgent = svc.getEconomyState()!.freeAgents[0]!;
  await svc.submitContractOffer({
    playerId: freeAgent.playerId,
    offerKind: "FREE_AGENT",
    annualWageK: freeAgent.askingAnnualWageK + 20,
    termSeasons: 1,
  });
  const round = await svc.resolveNegotiationRound();
  expect(round.signedOffers.some((offer) => offer.playerId === freeAgent.playerId)).toBe(true);
  const afterSigning = svc.getPersistentState()!;
  expect(afterSigning.currentSeason.seasonId).not.toBe(original.nextSeasonId);
  expectReceiptBound(afterSigning, original);

  const prospect = svc.managedYouthAcademyProspects()[0]!;
  await svc.promoteYouthProspectNow(prospect.prospectId);
  expectReceiptBound(svc.getPersistentState()!, original);
}

async function playThreeThenReload(
  svc: CareerApplicationService,
  seasonRepo: InMemorySeasonRepo,
  repo: InMemoryPersistentWorldRepo,
  owner: string,
) {
  for (let i = 0; i < 3; i++) await svc.simulateManagedFixture();
  const played = svc.getPersistentState()!.currentSeason.completedMatches.length;
  expect(played).toBeGreaterThanOrEqual(3);
  const saveId = svc.getSaveId()!;
  await svc.releaseWriter();
  const reloaded = new CareerApplicationService(owner, seasonRepo, undefined, repo);
  await reloaded.boot();
  await reloaded.loadCareer(saveId);
  expect(reloaded.getPersistentState()!.currentSeason.completedMatches).toHaveLength(played);
  await reloaded.simulateManagedFixture();
  const final = reloaded.getPersistentState()!;
  expect(final.currentSeason.completedMatches.length).toBeGreaterThan(played);
  expect(final.lastRolloverReceipt!.nextSeasonId).toBe(final.currentSeason.seasonId);
  expect(final.lastRolloverReceipt!.nextScheduleSha256).toBe(final.currentSeason.schedule.scheduleSha256);
  await reloaded.releaseWriter();
}

async function sourceBytes(repo: InMemoryPersistentWorldRepo, saveId: string): Promise<string> {
  const loaded = await repo.load(saveId);
  return JSON.stringify(loaded!.state);
}

describe("item 139: the rollover receipt after a legacy economy upgrade", () => {
  it("Stage 2 save: the upgrade, the two-step route and the Stage 3 copy re-bind the receipt", async () => {
    const seasonRepo = new InMemorySeasonRepo();
    const repo = new InMemoryPersistentWorldRepo(seasonRepo);
    const svc = new CareerApplicationService("item139-a", seasonRepo, undefined, repo);
    await svc.boot();
    await svc.createCareer(careerWorld.teams[2]!.teamId, null, {
      seed: "item139-a",
      worldId: "world-item139-a",
      careerId: "career-item139-a",
      worldStateVersion: PERSISTENT_WORLD_STATE_VERSION,
    });
    await playSeason(svc);
    await svc.closeSeasonAndAdvance();
    const source = svc.getPersistentState()!;
    expect(source.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_VERSION);
    expect(source.currentSeasonNumber).toBe(2);
    expect(source.currentSeason.completedMatches).toHaveLength(0);
    const original = source.lastRolloverReceipt!;
    expect(original.nextSeasonId).toBe("world-item139-a-s002");
    const sourceSaveId = svc.getSaveId()!;
    const sourceBefore = await sourceBytes(repo, sourceSaveId);

    // Path A: the upgrade rebuilds season 2 under the copy's new world id.
    const upgraded = await svc.upgradeToStage4EconomyV3("Item 139 path A");
    expect(upgraded.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V3_VERSION);
    expect(upgraded.currentSeason.seasonId).not.toBe(original.nextSeasonId);
    expect(upgraded.currentSeason.seasonId.endsWith("-s002")).toBe(true);
    expectReceiptBound(upgraded, original);
    await preSeasonSquadChanges(svc, original);
    await playThreeThenReload(svc, seasonRepo, repo, "item139-a-reload");
    expect(await sourceBytes(repo, sourceSaveId)).toBe(sourceBefore);

    // Two-step route: Stage 3 copy, then Stage 4 copy (the season keeps the old id), then pre-season changes.
    const twoStep = new CareerApplicationService("item139-a-two", seasonRepo, undefined, repo);
    await twoStep.boot();
    await twoStep.loadCareer(sourceSaveId);
    const stage3 = await twoStep.upgradeStage2V1ToStage3V2("Item 139 Stage 3 copy");
    expect(stage3.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V2_VERSION);
    expect(stage3.lastRolloverReceipt).toEqual(original);
    const stage3SaveId = twoStep.getSaveId()!;
    const stage3Before = await sourceBytes(repo, stage3SaveId);
    const stage4 = await twoStep.upgradeToStage4EconomyV3("Item 139 two-step copy");
    expect(stage4.currentSeason.seasonId).toBe(original.nextSeasonId);
    expect(stage4.lastRolloverReceipt).toEqual(original);
    // A copy already made, loaded in a fresh session, heals on its first pre-season change.
    const stage4SaveId = twoStep.getSaveId()!;
    await twoStep.releaseWriter();
    const healed = new CareerApplicationService("item139-a-heal", seasonRepo, undefined, repo);
    await healed.boot();
    await healed.loadCareer(stage4SaveId);
    await preSeasonSquadChanges(healed, original);
    await playThreeThenReload(healed, seasonRepo, repo, "item139-a-heal-reload");
    expect(await sourceBytes(repo, stage3SaveId)).toBe(stage3Before);

    // The Stage 3 copy on its own: its first pre-season youth promotion rebuilds the season under the new id.
    const stage3Only = new CareerApplicationService("item139-a-s3", seasonRepo, undefined, repo);
    await stage3Only.boot();
    await stage3Only.loadCareer(stage3SaveId);
    const prospect = stage3Only.managedYouthAcademyProspects()[0]!;
    await stage3Only.promoteYouthProspectNow(prospect.prospectId);
    const promoted = stage3Only.getPersistentState()!;
    expect(promoted.currentSeason.seasonId).not.toBe(original.nextSeasonId);
    expectReceiptBound(promoted, original);
    await playThreeThenReload(stage3Only, seasonRepo, repo, "item139-a-s3-reload");
    expect(await sourceBytes(repo, sourceSaveId)).toBe(sourceBefore);
  }, 900_000);

  it("Stage 3 save: the copy keeps the old season id, then pre-season changes re-bind the receipt", async () => {
    const seasonRepo = new InMemorySeasonRepo();
    const repo = new InMemoryPersistentWorldRepo(seasonRepo);
    const svc = new CareerApplicationService("item139-b", seasonRepo, undefined, repo);
    await svc.boot();
    await svc.createCareer(careerWorld.teams[5]!.teamId, null, {
      seed: "item139-b",
      worldId: "world-item139-b",
      careerId: "career-item139-b",
      worldStateVersion: PERSISTENT_WORLD_STATE_V2_VERSION,
    });
    await playSeason(svc);
    await svc.closeSeasonAndAdvance();
    const source = svc.getPersistentState()!;
    expect(source.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V2_VERSION);
    expect(source.currentSeason.completedMatches).toHaveLength(0);
    const original = source.lastRolloverReceipt!;
    const sourceSaveId = svc.getSaveId()!;
    const sourceBefore = await sourceBytes(repo, sourceSaveId);

    // Path B: the copy is made with the season and receipt unchanged.
    const copy = await svc.upgradeToStage4EconomyV3("Item 139 path B");
    expect(copy.currentSeason.seasonId).toBe(original.nextSeasonId);
    expect(copy.lastRolloverReceipt).toEqual(original);
    expect(svc.getEconomyState()!.negotiationWindow.windowPhase).toBe("OPEN");
    // A copy already made, loaded in a fresh session.
    const copySaveId = svc.getSaveId()!;
    await svc.releaseWriter();
    const healed = new CareerApplicationService("item139-b-heal", seasonRepo, undefined, repo);
    await healed.boot();
    await healed.loadCareer(copySaveId);
    await preSeasonSquadChanges(healed, original);
    await playThreeThenReload(healed, seasonRepo, repo, "item139-b-reload");
    expect(await sourceBytes(repo, sourceSaveId)).toBe(sourceBefore);
  }, 900_000);
});

describe("rolloverReceiptForRebuiltSeason", () => {
  const H = (c: string) => c.repeat(64);
  const receipt: PersistentWorldRolloverReceipt = {
    receiptVersion: "LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_V1",
    fromSeasonNumber: 1,
    toSeasonNumber: 2,
    closedSeasonId: "world-old-s001",
    closedSeasonStateSha256: H("a"),
    closedSeasonRecordSha256: H("b"),
    nextSeasonId: "world-old-s002",
    nextStartDate: "2027-04-03",
    nextScheduleSha256: H("c"),
  } as PersistentWorldRolloverReceipt;
  // Only the fields the helper reads; a fixed-world (non-lifecycle) season shape.
  const season = (seasonId: string, scheduleSha256: string, startDate = "2027-04-03", played = 0) =>
    ({
      seasonId,
      schedule: { scheduleSha256, startDate },
      completedMatches: Array.from({ length: played }, () => ({})),
    }) as never;

  it("re-binds a changed id and schedule for the same season number and start date", () => {
    const rebound = rolloverReceiptForRebuiltSeason(
      receipt,
      season("world-old-s002", H("c")),
      season("world-new-s002", H("d")),
      2,
    );
    expect(rebound).toEqual({ ...receipt, nextSeasonId: "world-new-s002", nextScheduleSha256: H("d") });
  });

  it("keeps item 138's rule: same id, new schedule", () => {
    const rebound = rolloverReceiptForRebuiltSeason(
      receipt,
      season("world-old-s002", H("c")),
      season("world-old-s002", H("e")),
      2,
    );
    expect(rebound).toEqual({ ...receipt, nextScheduleSha256: H("e") });
  });

  it("returns any other receipt as it is (the same object)", () => {
    const cases: Array<[unknown, unknown, number]> = [
      // already bound
      [season("world-old-s002", H("c")), season("world-old-s002", H("c")), 2],
      // receipt does not name the season being replaced
      [season("world-other-s002", H("f")), season("world-new-s002", H("d")), 2],
      // a different season number
      [season("world-old-s002", H("c")), season("world-new-s003", H("d")), 3],
      // a different start date
      [season("world-old-s002", H("c")), season("world-new-s002", H("d"), "2027-04-10"), 2],
      // a match already played in the rebuilt season
      [season("world-old-s002", H("c")), season("world-new-s002", H("d"), "2027-04-03", 1), 2],
      // a match already played in the replaced season
      [season("world-old-s002", H("c"), "2027-04-03", 1), season("world-new-s002", H("d")), 2],
    ];
    for (const [before, after, seasonNumber] of cases) {
      expect(rolloverReceiptForRebuiltSeason(receipt, before as never, after as never, seasonNumber)).toBe(receipt);
    }
    expect(rolloverReceiptForRebuiltSeason(null, season("a-s002", H("c")), season("b-s002", H("d")), 2)).toBeNull();
  });
});
