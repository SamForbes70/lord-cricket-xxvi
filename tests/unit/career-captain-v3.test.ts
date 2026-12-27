/**
 * Owner item 283 (docs/pavilion/step12/T20_CAREER_TEMPO.md section 4): a new eight-team career is world state V23 with a
 * lifecycle season state V4, whose computer-run fixtures are off-screen fixtures V5 captained by LC_FIXTURE_CAPTAIN_V3.
 * It saves (save schema V9), stores its checkpoint by reference, exports as V24 and imports again. World states V7 and
 * V23 refuse each other's seasons and exports.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  canonicalJson,
  LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  LIFECYCLE_SEASON_STATE_V3_VERSION,
  LIFECYCLE_SEASON_STATE_V4_VERSION,
  PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION,
  PERSISTENT_WORLD_STATE_V7_VERSION,
  PERSISTENT_WORLD_STATE_V23_VERSION,
  PersistentWorldStateV23Schema,
  PersistentWorldStateV7Schema,
  seasonGameplayModel,
  usesFixtureCaptainV3,
  usesFixturePolicyV2,
  type LifecycleSeasonState,
} from "@lcxxvi/contracts";
import {
  peekPortableArchiveVersion,
  persistentWorldStateV23StoredForm,
  readPersistentWorldPortableArchiveV24,
  readPersistentWorldPortableArchiveV8,
  recoverPersistentWorldCheckpoint,
  seasonSha256Text,
  validateAnyPersistentWorldState,
} from "@lcxxvi/persistence";
import {
  advanceRosterCareerDay,
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  simulateRosterOffscreenFixtureV4,
  simulateRosterOffscreenFixtureV5,
  validateRosterOffscreenFixtureOutcomeV4,
  validateRosterOffscreenFixtureOutcomeV5,
} from "@lcxxvi/simulation";
import { careerWorld, lifecycleSeasonVersionFor, worldVersionAfterRollover } from "../../apps/web/src/career/service.js";
import { continuationRecord, service } from "../helpers/rollout-careers-fixture.js";

const MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
const career = { seed: "captain-v3-seed", worldId: "world-captain-v3", careerId: "career-captain-v3", startDate: "2027-04-03" };
type Service = ReturnType<typeof service>;

async function started(owner: string): Promise<Service> {
  const svc = service(owner);
  await svc.boot();
  await svc.createCareer(careerWorld.teams[3]!.teamId, null, career);
  return svc;
}

/** The next round's first computer fixture under each captain, worked out from the saved season, not by the service. */
function nextRoundFixture(svc: Service) {
  const season = svc.getState()! as LifecycleSeasonState;
  const pack = svc.getLifecycleState()!.activeRosterPack!;
  const target = svc.nextManagedFixture()!;
  const first = season.schedule.fixtures
    .filter((f) => f.roundNumber === target.roundNumber && f.fixtureId !== target.fixtureId)
    .sort((a, b) => (a.fixtureId < b.fixtureId ? -1 : 1))[0]!;
  let careerState = season.careerState;
  while (careerState.currentDate < first.matchDayDate) careerState = advanceRosterCareerDay(careerState, season.schedule, pack);
  return {
    fixtureId: first.fixtureId,
    v5: simulateRosterOffscreenFixtureV5(pack, season.schedule, careerState, first.fixtureId, MODEL),
    v4: simulateRosterOffscreenFixtureV4(pack, season.schedule, careerState, first.fixtureId, MODEL),
  };
}

describe("a new eight-team career under fixture captain V3", () => {
  let svc: Service;
  let round1: ReturnType<typeof nextRoundFixture>;

  beforeAll(async () => {
    svc = await started("captain-v3");
    round1 = nextRoundFixture(svc);
    await svc.simulateManagedFixture();
  }, 240_000);

  it("starts on world state V23 with a lifecycle season state V4 on the same model", () => {
    expect(svc.getPersistentState()!.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    const season = svc.getState()!;
    expect(season.seasonStateVersion).toBe(LIFECYCLE_SEASON_STATE_V4_VERSION);
    expect(seasonGameplayModel(season)).toEqual(MODEL);
    expect([usesFixturePolicyV2(season), usesFixtureCaptainV3(season)]).toEqual([true, true]);
  });

  it("plays the computer's fixtures under the new captain, with the same elevens as before", () => {
    const outcome = validateRosterOffscreenFixtureOutcomeV5(round1.v5.outcome);
    expect(outcome.captainPolicyId).toBe("LC_FIXTURE_CAPTAIN_V3");
    expect(round1.v4.outcome.captainPolicyId).toBe("LC_FIXTURE_CAPTAIN_V2");
    const done = svc.getState()!.completedMatches.find((m) => m.fixtureId === round1.fixtureId)!;
    expect(done.sourceCompletionSha256).toBe(outcome.outcomeSha256);
    expect(done.scorecardSha256).toBe(outcome.scorecardSha256);
    expect(outcome.selectedTeams).toEqual(round1.v4.outcome.selectedTeams);
    expect(outcome.eventLogSha256).not.toBe(round1.v4.outcome.eventLogSha256);
    expect(round1.v5.session.commands.some((c) => c.kind === "SET_BATTING_PLAN")).toBe(true);
    // Neither outcome passes for the other.
    expect(() => validateRosterOffscreenFixtureOutcomeV4(round1.v5.outcome)).toThrow();
    expect(() => validateRosterOffscreenFixtureOutcomeV5(round1.v4.outcome)).toThrow();
  });

  it("gives the same season again from the same seed and choices", async () => {
    const twin = await started("captain-v3-twin");
    await twin.simulateManagedFixture();
    expect(twin.getState()!.stateSha256).toBe(svc.getState()!.stateSha256);
  }, 120_000);

  it("stores its checkpoint by reference and recovers it", async () => {
    const world = svc.getPersistentState()!;
    if (world.worldStateVersion !== PERSISTENT_WORLD_STATE_V23_VERSION) throw new Error("expected V23");
    const payload = canonicalJson(persistentWorldStateV23StoredForm(world));
    const row = { saveId: "s", generation: 0, checkpointSerial: 0, revision: world.revision, payload, sha256: await seasonSha256Text(payload), createdAt: "2026-12-26T00:00:00.000Z" };
    expect(canonicalJson((await recoverPersistentWorldCheckpoint([row], 0, [])).state)).toBe(canonicalJson(world));
    await expect(validateAnyPersistentWorldState({ ...structuredClone(world), revision: world.revision + 1 })).rejects.toThrow(/STATE_V23_HASH_MISMATCH/);
  });

  it("exports as V24, which only the V24 reader accepts, and an imported copy carries on the same", async () => {
    const bytes = await svc.exportCareer();
    expect(peekPortableArchiveVersion(bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION);
    await expect(readPersistentWorldPortableArchiveV8(bytes)).rejects.toThrow();
    const read = await readPersistentWorldPortableArchiveV24(bytes);
    expect(read.manifest.saveSchema).toBe("LC_PERSISTENT_WORLD_SAVE_V9");
    expect(read.matchEventArchives.every((a) => a.archiveVersion === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION)).toBe(true);
    const copy = service("captain-v3-import");
    await copy.boot();
    await copy.importCareer(bytes);
    expect(copy.getPersistentState()!.stateSha256).toBe(svc.getPersistentState()!.stateSha256);
    const again = await readPersistentWorldPortableArchiveV24(await copy.exportCareer());
    expect(canonicalJson(again.matchEventArchives)).toBe(canonicalJson(read.matchEventArchives));
    const [original, imported] = [await continuationRecord(svc, 1), await continuationRecord(copy, 1)];
    expect(imported).toEqual(original);
    expect(original.replay.status).toBe("READY");
  }, 120_000);

  it("keeps each world version to its own season version", () => {
    const world = structuredClone(svc.getPersistentState()!);
    const asV3 = { ...world.currentSeason, seasonStateVersion: LIFECYCLE_SEASON_STATE_V3_VERSION };
    expect(PersistentWorldStateV23Schema.safeParse(world).success).toBe(true);
    expect(PersistentWorldStateV23Schema.safeParse({ ...world, currentSeason: asV3 }).success).toBe(false);
    expect(PersistentWorldStateV7Schema.safeParse({ ...world, worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION }).success).toBe(false);
    expect(PersistentWorldStateV7Schema.safeParse({ ...world, worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION, currentSeason: asV3 }).success).toBe(true);
    expect(worldVersionAfterRollover(PERSISTENT_WORLD_STATE_V23_VERSION)).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(lifecycleSeasonVersionFor(PERSISTENT_WORLD_STATE_V23_VERSION)).toBe(LIFECYCLE_SEASON_STATE_V4_VERSION);
  });
});
