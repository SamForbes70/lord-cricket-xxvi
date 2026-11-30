/**
 * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a gameplay-model career (world state V7) plays a
 * whole season on its model and starts the next season as V7 on the same model. Kept in its own file because it plays
 * 56 fixtures (about a minute locally), so it runs in parallel with the other career files.
 */
import { describe, expect, it } from "vitest";
import {
  LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  LIFECYCLE_SEASON_STATE_V3_VERSION,
  PERSISTENT_WORLD_STATE_V7_VERSION,
  seasonGameplayModel,
} from "@lcxxvi/contracts";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID } from "@lcxxvi/simulation";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

function service(owner: string) {
  const seasonRepo = new InMemorySeasonRepo();
  const repo = new InMemoryPersistentWorldRepo(seasonRepo);
  return { svc: new CareerApplicationService(owner, seasonRepo, undefined, repo), repo };
}
const MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };

describe("a gameplay-model career across a season rollover", () => {
  it("plays every fixture of the season on its model and starts the next season on the same model as V7", async () => {
    const { svc, repo } = service("rollout3-rollover");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[3]!.teamId, null, { seed: "rollout3-rollover", worldId: "world-rollout3-rollover", careerId: "career-rollout3-rollover", worldStateVersion: PERSISTENT_WORLD_STATE_V7_VERSION });
    for (let guard = 0; guard < 400 && svc.getState()!.phase !== "COMPLETE"; guard++) {
      const state = svc.getState()!;
      const next = svc.nextManagedFixture();
      if (next && state.careerState.currentDate >= next.matchDayDate) await svc.simulateManagedFixture();
      else await svc.advanceDay();
    }
    const closing = svc.getPersistentState()!;
    expect(closing.currentSeason.completedMatches).toHaveLength(56);
    const { archives } = await repo.loadMatchEventArchives(svc.getSaveId()!);
    expect(archives).toHaveLength(56);
    expect(archives.every((a) => a.archiveVersion === LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION && a.modelId === MODEL.modelId)).toBe(true);
    await svc.closeSeasonAndAdvance();
    const next = svc.getPersistentState()!;
    expect(next.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V7_VERSION);
    expect(next.currentSeason.seasonStateVersion).toBe(LIFECYCLE_SEASON_STATE_V3_VERSION);
    expect(seasonGameplayModel(next.currentSeason)).toEqual(MODEL);
    expect(next.completedSeasons.at(-1)!.finalSeasonStateSha256).toBe(closing.currentSeason.stateSha256);
    await svc.simulateManagedFixture();
    const replay = await svc.replayFixtureArchive(svc.getState()!.completedMatches[0]!.fixtureId);
    expect(replay.status === "READY" && replay.archive.archiveVersion).toBe(LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION);
    const finished = await svc.replayFixtureArchive(closing.currentSeason.completedMatches[0]!.fixtureId);
    expect(finished.status).toBe("READY");
  }, 600_000);
});
