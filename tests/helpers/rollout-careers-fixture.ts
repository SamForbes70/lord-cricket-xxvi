/**
 * Shared by scripts/rollout/career-fixtures-from-main.ts (which wrote tests/fixtures/rollout-careers on main) and
 * tests/unit/rollout-careers-compat.test.ts (which repeats the same continuation on the current build).
 */
import { canonicalJson, PERSISTENT_WORLD_STATE_V5_VERSION } from "@lcxxvi/contracts";
import { seasonSha256Text } from "@lcxxvi/persistence";
import { CareerApplicationService } from "../../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "./career-memory-repos.js";

export const FIXTURE_CAREERS = [
  { name: "career-v6", options: { seed: "rollout3-v6-seed", worldId: "world-rollout3-v6", careerId: "career-rollout3-v6", startDate: "2027-04-03", saveId: "pworld:world-rollout3-v6" }, team: 2 },
  { name: "career-v5", options: { seed: "rollout3-v5-seed", worldId: "world-rollout3-v5", careerId: "career-rollout3-v5", startDate: "2027-04-03", saveId: "pworld:world-rollout3-v5", worldStateVersion: PERSISTENT_WORLD_STATE_V5_VERSION }, team: 5 },
] as const;

export function service(owner: string) {
  const seasonRepo = new InMemorySeasonRepo();
  return new CareerApplicationService(owner, seasonRepo, undefined, new InMemoryPersistentWorldRepo(seasonRepo));
}

/** What a continuation produced: enough to show two builds produced the same career, fixture by fixture. */
export async function continuationRecord(svc: CareerApplicationService, rounds: number) {
  for (let i = 0; i < rounds; i += 1) await svc.simulateManagedFixture();
  const world = svc.getPersistentState()!;
  const season = svc.getState()!;
  const launch = await svc.prepareUserMatch();
  const firstDone = season.completedMatches[0]!;
  const replay = await svc.replayFixtureArchive(firstDone.fixtureId);
  return {
    worldStateVersion: world.worldStateVersion,
    seasonStateVersion: season.seasonStateVersion,
    revision: world.revision,
    stateSha256: world.stateSha256,
    seasonStateSha256: season.stateSha256,
    completions: season.completedMatches.map((m) => ({ fixtureId: m.fixtureId, source: m.source, sourceCompletionSha256: m.sourceCompletionSha256, scorecardSha256: m.scorecardSha256 })),
    nextUserLaunch: { launchVersion: launch.launchVersion, fixtureId: launch.fixtureId, selectionsSha256: await seasonSha256Text(canonicalJson(launch.selections)) },
    replay: { fixtureId: firstDone.fixtureId, status: replay.status, scorecardSha256: replay.status === "READY" ? await seasonSha256Text(canonicalJson(replay.replay.scorecard)) : null, archiveVersion: replay.status === "READY" ? replay.archive.archiveVersion : null },
  };
}

