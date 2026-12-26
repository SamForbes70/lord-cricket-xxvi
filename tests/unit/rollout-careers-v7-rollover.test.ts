/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md) and owner item 283
 * (docs/pavilion/step12/T20_CAREER_TEMPO.md): a world state V7 career plays its whole season on its model under fixture
 * captain V2, and starts the next season as V23 on the same model under fixture captain V3. Kept in its own file because it plays
 * 56 fixtures (about a minute locally), so it runs in parallel with the other career files.
 */
import { describe, expect, it } from "vitest";
import {
  LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  LIFECYCLE_SEASON_STATE_V3_VERSION,
  LIFECYCLE_SEASON_STATE_V4_VERSION,
  PERSISTENT_WORLD_STATE_V7_VERSION,
  PERSISTENT_WORLD_STATE_V23_VERSION,
  seasonGameplayModel,
  type LifecycleSeasonState,
} from "@lcxxvi/contracts";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, simulateRosterOffscreenFixtureV4, simulateRosterOffscreenFixtureV5 } from "@lcxxvi/simulation";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

function service(owner: string) {
  const seasonRepo = new InMemorySeasonRepo();
  const repo = new InMemoryPersistentWorldRepo(seasonRepo);
  return { svc: new CareerApplicationService(owner, seasonRepo, undefined, repo), repo };
}
const MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };

/** The outcome hash the service must record for a fixture it is about to simulate, worked out independently of it. */
async function firstFixtureUnder(svc: CareerApplicationService, fixtureId: string, simulate: typeof simulateRosterOffscreenFixtureV4 | typeof simulateRosterOffscreenFixtureV5) {
  const season = svc.getState()! as LifecycleSeasonState;
  // Fixtures of the round played before this one change the season's condition state, so they are applied first.
  let careerState = season.careerState;
  const pack = svc.getLifecycleState()!.activeRosterPack!;
  const round = season.schedule.fixtures.find((f) => f.fixtureId === fixtureId)!.roundNumber;
  const done = new Set(season.completedMatches.map((m) => m.fixtureId));
  const others = season.schedule.fixtures.filter((f) => f.roundNumber === round && f.fixtureId !== fixtureId && !done.has(f.fixtureId))
    .sort((a, b) => (a.fixtureId < b.fixtureId ? -1 : 1));
  for (const other of others) careerState = simulate(pack, season.schedule, careerState, other.fixtureId, MODEL).careerState;
  return simulate(pack, season.schedule, careerState, fixtureId, MODEL).outcome.outcomeSha256;
}

describe("a gameplay-model career across a season rollover", () => {
  it("plays every fixture of the season on its model and starts the next season on the same model as V23, under the new captain", async () => {
    const { svc, repo } = service("rollout3-rollover");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[3]!.teamId, null, { seed: "rollout3-rollover", worldId: "world-rollout3-rollover", careerId: "career-rollout3-rollover", worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION });
    let lastRoundChecked = false;
    for (let guard = 0; guard < 400 && svc.getState()!.phase !== "COMPLETE"; guard++) {
      const state = svc.getState()!;
      const next = svc.nextManagedFixture();
      if (next && state.careerState.currentDate >= next.matchDayDate) {
        // The last round of the season, months after the new captain was available, is still captained by V2.
        const last = next.roundNumber === 14 ? await firstFixtureUnder(svc, next.fixtureId, simulateRosterOffscreenFixtureV4) : null;
        await svc.simulateManagedFixture();
        if (last) {
          lastRoundChecked = true;
          expect(svc.getState()!.completedMatches.find((m) => m.fixtureId === next.fixtureId)!.sourceCompletionSha256).toBe(last);
        }
      } else await svc.advanceDay();
    }
    expect(lastRoundChecked).toBe(true);
    expect(svc.getState()!.seasonStateVersion).toBe(LIFECYCLE_SEASON_STATE_V3_VERSION);
    const closing = svc.getPersistentState()!;
    expect(closing.currentSeason.completedMatches).toHaveLength(56);
    const { archives } = await repo.loadMatchEventArchives(svc.getSaveId()!);
    expect(archives).toHaveLength(56);
    expect(archives.every((a) => a.archiveVersion === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION && a.modelId === MODEL.modelId)).toBe(true);
    await svc.closeSeasonAndAdvance();
    const next = svc.getPersistentState()!;
    expect(next.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(next.currentSeason.seasonStateVersion).toBe(LIFECYCLE_SEASON_STATE_V4_VERSION);
    expect(seasonGameplayModel(next.currentSeason)).toEqual(MODEL);
    expect(next.completedSeasons.at(-1)!.finalSeasonStateSha256).toBe(closing.currentSeason.stateSha256);
    while (svc.getState()!.careerState.currentDate < svc.nextManagedFixture()!.matchDayDate) await svc.advanceDay();
    const own = svc.nextManagedFixture()!.fixtureId;
    const underV3 = await firstFixtureUnder(svc, own, simulateRosterOffscreenFixtureV5);
    await svc.simulateManagedFixture();
    expect(svc.getState()!.completedMatches.find((m) => m.fixtureId === own)!.sourceCompletionSha256).toBe(underV3);
    const replay = await svc.replayFixtureArchive(svc.getState()!.completedMatches[0]!.fixtureId);
    expect(replay.status === "READY" && replay.archive.archiveVersion).toBe(LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION);
    const finished = await svc.replayFixtureArchive(closing.currentSeason.completedMatches[0]!.fixtureId);
    expect(finished.status).toBe("READY");
  }, 600_000);
});
