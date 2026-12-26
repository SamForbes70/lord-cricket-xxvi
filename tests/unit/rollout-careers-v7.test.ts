/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a gameplay-model career is world state V7 with a
 * lifecycle season state V3 that names its model. Every computer-run fixture of the season is an off-screen fixture V4
 * on that model (career fixture policy V2), archived as a lifecycle archive V3 that replays on the same model; the career
 * saves, stores its checkpoint by reference, exports as V8 and imports again. Older world and archive versions refuse
 * the new records, and the new records refuse a synthetic-alpha-01 season, match or archive.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  canonicalJson,
  CALIBRATED_T20_03_MODEL_ID,
  LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  LIFECYCLE_SEASON_STATE_V2_VERSION,
  LIFECYCLE_SEASON_STATE_V3_VERSION,
  LifecycleSeasonStateV3Schema,
  PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION,
  PERSISTENT_WORLD_STATE_V6_VERSION,
  PERSISTENT_WORLD_STATE_V7_VERSION,
  PERSISTENT_WORLD_STATE_V23_VERSION,
  PersistentWorldStateV6Schema,
  PersistentWorldStateV7Schema,
  seasonGameplayModel,
  type LifecycleSeasonState,
} from "@lcxxvi/contracts";
import {
  COMPLETED_SEASON_RECORD_SCOPE,
  peekPortableArchiveVersion,
  persistentWorldStateV7StoredForm,
  readPersistentWorldPortableArchiveV7,
  readPersistentWorldPortableArchiveV8,
  recoverPersistentWorldCheckpoint,
  seasonSha256Text,
  validatePersistentWorldMatchEventArchiveSet,
} from "@lcxxvi/persistence";
import {
  advanceRosterCareerDay,
  createRosterT20Session,
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  rehydrateRosterT20Session,
  sealLifecycleSeasonState,
  simulateRosterOffscreenFixtureV2,
  simulateRosterOffscreenFixtureV4,
  validateRosterOffscreenFixtureOutcomeV4,
} from "@lcxxvi/simulation";
import { CareerApplicationService, careerWorld, worldVersionAfterRollover, lifecycleSeasonVersionFor } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

function service(owner: string) {
  const seasonRepo = new InMemorySeasonRepo();
  const repo = new InMemoryPersistentWorldRepo(seasonRepo);
  return { svc: new CareerApplicationService(owner, seasonRepo, undefined, repo), repo };
}
const MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };

/** The next round's first computer fixture, worked out from the saved season independently of the service. */
function nextRoundFixture(svc: CareerApplicationService) {
  const season = svc.getState()! as LifecycleSeasonState;
  const pack = svc.getLifecycleState()!.activeRosterPack!;
  const target = svc.nextManagedFixture()!;
  const done = new Set(season.completedMatches.map((m) => m.fixtureId));
  const first = season.schedule.fixtures
    .filter((f) => f.roundNumber === target.roundNumber && f.fixtureId !== target.fixtureId && !done.has(f.fixtureId))
    .sort((a, b) => (a.fixtureId < b.fixtureId ? -1 : 1))[0]!;
  let careerState = season.careerState;
  while (careerState.currentDate < first.matchDayDate) careerState = advanceRosterCareerDay(careerState, season.schedule, pack);
  return {
    fixtureId: first.fixtureId,
    v4: simulateRosterOffscreenFixtureV4(pack, season.schedule, careerState, first.fixtureId, MODEL),
    v2: simulateRosterOffscreenFixtureV2(pack, season.schedule, careerState, first.fixtureId),
  };
}

describe("a gameplay-model career (world state V7)", () => {
  const options = { seed: "rollout3-v7-seed", worldId: "world-rollout3-v7", careerId: "career-rollout3-v7", startDate: "2027-04-03", worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION };
  let svc: CareerApplicationService;
  let repo: InMemoryPersistentWorldRepo;
  let round1: ReturnType<typeof nextRoundFixture>;

  beforeAll(async () => {
    ({ svc, repo } = service("rollout3-v7"));
    await svc.boot();
    await svc.createCareer(careerWorld.teams[3]!.teamId, null, options);
    round1 = nextRoundFixture(svc);
    await svc.simulateManagedFixture();
    await svc.simulateManagedFixture();
  }, 240_000);

  it("starts on world state V7 with a lifecycle season state V3 naming calibrated-t20-03", () => {
    const world = svc.getPersistentState()!;
    expect(world.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V7_VERSION);
    const season = svc.getState()!;
    expect(season.seasonStateVersion).toBe(LIFECYCLE_SEASON_STATE_V3_VERSION);
    expect(seasonGameplayModel(season)).toEqual({ modelId: CALIBRATED_T20_03_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });
  });

  it("runs the computer fixtures on the season's model under fixture policy V2", () => {
    const done = svc.getState()!.completedMatches.find((m) => m.fixtureId === round1.fixtureId)!;
    const outcome = validateRosterOffscreenFixtureOutcomeV4(round1.v4.outcome);
    expect(outcome.modelId).toBe(CALIBRATED_T20_03_MODEL_ID);
    expect(outcome.engineManifest.engine).toBe("LC_T20_MATCH_ROSTER_V3");
    expect(outcome.captainPolicyId).toBe("LC_FIXTURE_CAPTAIN_V2");
    expect(round1.v4.session.setup.setupVersion).toBe("LC_T20_ROSTER_SETUP_V3");
    expect(done.sourceCompletionSha256).toBe(outcome.outcomeSha256);
    expect(done.scorecardSha256).toBe(outcome.scorecardSha256);
    // Same teams, seed and policy: only the model differs, and it changes the match.
    expect(outcome.selectedTeams).toEqual(round1.v2.outcome.selectedTeams);
    expect(outcome.eventLogSha256).not.toBe(round1.v2.outcome.eventLogSha256);
  });

  it("archives every fixture as a lifecycle archive V3 on that model, and replays it", async () => {
    const world = svc.getPersistentState()!;
    const { archives } = await repo.loadMatchEventArchives(svc.getSaveId()!);
    expect(archives.length).toBe(svc.getState()!.completedMatches.length);
    for (const archive of archives) {
      expect(archive.archiveVersion).toBe(LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION);
      if (archive.archiveVersion !== LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION) continue;
      expect([archive.modelId, archive.modelHash]).toEqual([MODEL.modelId, MODEL.modelHash]);
    }
    await expect(validatePersistentWorldMatchEventArchiveSet(archives, world)).resolves.toBeTruthy();
    const replay = await svc.replayFixtureArchive(round1.fixtureId);
    expect(replay.status).toBe("READY");
    if (replay.status === "READY") {
      expect(replay.replay.session.setup.versions.model).toBe(CALIBRATED_T20_03_MODEL_ID);
      expect(replay.replay.scorecardSha256).toBe(round1.v4.outcome.scorecardSha256);
    }
  });

  it("launches its own fixture on the match screen on the season's model (launch V5)", async () => {
    const launch = await svc.prepareUserMatch();
    expect(launch.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL");
    if (launch.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL") expect([launch.modelId, launch.modelHash]).toEqual([MODEL.modelId, MODEL.modelHash]);
  });

  it("stores its checkpoint by reference and recovers it", async () => {
    const world = svc.getPersistentState()!;
    if (world.worldStateVersion !== PERSISTENT_WORLD_STATE_V7_VERSION) throw new Error("expected V7");
    const payload = canonicalJson(persistentWorldStateV7StoredForm(world));
    const row = { saveId: "s", generation: 0, checkpointSerial: 0, revision: world.revision, payload, sha256: await seasonSha256Text(payload), createdAt: "2026-11-30T00:00:00.000Z" };
    const rows = await Promise.all(world.completedSeasons.map(async (record) => {
      const text = canonicalJson(record);
      return { saveId: "s", scope: COMPLETED_SEASON_RECORD_SCOPE, key: record.seasonId, payload: text, sha256: await seasonSha256Text(text) };
    }));
    const recovered = await recoverPersistentWorldCheckpoint([row], 0, rows);
    expect(canonicalJson(recovered.state)).toBe(canonicalJson(world));
  });

  it("exports as V8, which only the V8 reader accepts, and imports and exports again unchanged", async () => {
    const bytes = await svc.exportCareer();
    expect(peekPortableArchiveVersion(bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION);
    await expect(readPersistentWorldPortableArchiveV7(bytes)).rejects.toThrow();
    const read = await readPersistentWorldPortableArchiveV8(bytes);
    expect(read.state.stateSha256).toBe(svc.getPersistentState()!.stateSha256);
    expect(read.matchEventArchives.every((a) => a.archiveVersion === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION)).toBe(true);
    const imported = service("rollout3-v7-import");
    await imported.svc.boot();
    await imported.svc.importCareer(bytes);
    expect(imported.svc.getPersistentState()!.stateSha256).toBe(svc.getPersistentState()!.stateSha256);
    const again = await imported.svc.exportCareer();
    expect(peekPortableArchiveVersion(again)).toBe(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION);
    expect(canonicalJson((await readPersistentWorldPortableArchiveV8(again)).matchEventArchives)).toBe(canonicalJson(read.matchEventArchives));
    // The imported career carries on on the same model.
    await imported.svc.simulateManagedFixture();
    expect(seasonGameplayModel(imported.svc.getState()!)).toEqual(MODEL);
  }, 120_000);

  it("keeps each world version to its own season versions, and each world to its own archives", async () => {
    const v7 = svc.getPersistentState()!;
    // V7 refuses a season without a model; V6 refuses a season with one. Neither earlier schema was widened.
    const { modelId: _m, modelHash: _h, ...withoutModel } = structuredClone(v7.currentSeason) as Record<string, unknown>;
    void _m; void _h;
    expect(PersistentWorldStateV7Schema.safeParse({ ...structuredClone(v7), currentSeason: { ...withoutModel, seasonStateVersion: LIFECYCLE_SEASON_STATE_V2_VERSION } }).success).toBe(false);
    expect(PersistentWorldStateV6Schema.safeParse({ ...structuredClone(v7), worldStateVersion: PERSISTENT_WORLD_STATE_V6_VERSION }).success).toBe(false);
    expect(LifecycleSeasonStateV3Schema.safeParse({ ...structuredClone(v7.currentSeason), modelId: "synthetic-alpha-01" }).success).toBe(false);
    const { stateSha256: _s, ...core } = structuredClone(v7.currentSeason) as LifecycleSeasonState;
    void _s;
    expect(() => sealLifecycleSeasonState({ ...core, modelHash: "0".repeat(64) } as never)).toThrow(/SEASON_MODEL_NOT_GAMEPLAY/);
    // A V7 world holds only archives on its own model.
    const { archives } = await repo.loadMatchEventArchives(svc.getSaveId()!);
    const asV2 = archives.map((a) => {
      const { modelId: _a, modelHash: _b, ...rest } = a as Record<string, unknown>;
      void _a; void _b;
      return { ...rest, archiveVersion: "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V2_LIFECYCLE" };
    });
    await expect(validatePersistentWorldMatchEventArchiveSet(asV2.slice(0, 1), v7)).rejects.toThrow();
  });

  it("a gameplay-model career rolls over into V23 (owner item 283); V6 stays V6", () => {
    expect(worldVersionAfterRollover(PERSISTENT_WORLD_STATE_V7_VERSION)).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(lifecycleSeasonVersionFor(PERSISTENT_WORLD_STATE_V7_VERSION)).toBe(LIFECYCLE_SEASON_STATE_V3_VERSION);
    expect(worldVersionAfterRollover(PERSISTENT_WORLD_STATE_V6_VERSION)).toBe(PERSISTENT_WORLD_STATE_V6_VERSION);
    expect(lifecycleSeasonVersionFor(PERSISTENT_WORLD_STATE_V6_VERSION)).toBe(LIFECYCLE_SEASON_STATE_V2_VERSION);
  });
});

describe("roster match set-up V3", () => {
  it("names the model, rehydrates on it, and refuses synthetic-alpha-01 or an unregistered hash", async () => {
    const { svc } = service("rollout3-setup");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[0]!.teamId, null, { seed: "rollout3-setup", worldId: "world-rollout3-setup", careerId: "career-rollout3-setup", worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION });
    const pack = svc.getLifecycleState()!.activeRosterPack!;
    const season = svc.getState()! as LifecycleSeasonState;
    const fixture = season.schedule.fixtures[0]!;
    const teams = pack.world.teams.filter((t) => t.teamId === fixture.homeTeamId || t.teamId === fixture.awayTeamId);
    const selection = { groundId: fixture.groundId, teams: teams.map((t) => {
      const ids = t.squadIds.slice(0, 11);
      const keeper = ids.find((id) => pack.world.players.find((p) => p.playerId === id)?.role === "KEEPER") ?? ids[0]!;
      return { teamId: t.teamId, playerIds: ids, captainId: ids[0]!, keeperId: keeper };
    }) };
    const request = { gameId: "g-setup", matchId: "m-setup", seed: "s-setup", format: "T20", selection };
    const v2 = createRosterT20Session(pack, request);
    const v3 = createRosterT20Session(pack, request, MODEL);
    expect(v2.setup.setupVersion).toBe("LC_T20_ROSTER_SETUP_V2");
    expect(v2.setup.versions.model).toBe("synthetic-alpha-01");
    expect(v3.setup.setupVersion).toBe("LC_T20_ROSTER_SETUP_V3");
    expect([v3.setup.versions.model, v3.setup.versions.modelHash]).toEqual([MODEL.modelId, MODEL.modelHash]);
    expect(v3.executionManifest.engine).toBe("LC_T20_MATCH_ROSTER_V3");
    expect(rehydrateRosterT20Session(JSON.parse(JSON.stringify(v3)), pack).setup.versions.model).toBe(MODEL.modelId);
    expect(rehydrateRosterT20Session(JSON.parse(JSON.stringify(v2)), pack).setup.versions.model).toBe("synthetic-alpha-01");
    expect(() => createRosterT20Session(pack, request, { modelId: "synthetic-alpha-01", modelHash: v2.setup.versions.modelHash })).toThrow(/MODEL_NOT_GAMEPLAY/);
    expect(() => createRosterT20Session(pack, request, { modelId: MODEL.modelId, modelHash: "0".repeat(64) })).toThrow(/MODEL_NOT_GAMEPLAY/);
  }, 60_000);

  it("new careers start on world state V23 on the gameplay model", async () => {
    const { svc } = service("rollout3-default");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[1]!.teamId, null, { seed: "rollout3-default", worldId: "world-rollout3-default", careerId: "career-rollout3-default" });
    expect(svc.getPersistentState()!.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(seasonGameplayModel(svc.getState()!)).toEqual(MODEL);
  }, 60_000);
});

