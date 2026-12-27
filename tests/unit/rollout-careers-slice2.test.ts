/**
 * Rollout step 3, slice 2 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): a new career starts on world state V23 (V7 until owner item 283) with
 * calibrated-t20-03, and the player's own fixture is played on the match screen on that model (launch V5, roster set-up
 * V3), stored as a lifecycle archive V3 and replayed on it. A match on another model is refused, in both directions.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CALIBRATED_T20_03_MODEL_ID,
  LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION,
  LIFECYCLE_SEASON_STATE_V4_VERSION,
  PERSISTENT_WORLD_STATE_V6_VERSION,
  PERSISTENT_WORLD_STATE_V23_VERSION,
  seasonGameplayModel,
} from "@lcxxvi/contracts";
import { GAMEPLAY_T20_MODEL_HASH } from "@lcxxvi/simulation";
import { createPortableArchive, readPortableArchive, ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION, type SaveSummary } from "@lcxxvi/persistence";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS } from "../../apps/web/src/match/protocol.js";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { regenerateManagedResult } from "../../apps/web/src/match/managed-result.js";
import { UI_VERSION, type Action } from "../../apps/web/src/match/protocol.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../helpers/career-memory-repos.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));

function service(owner: string) {
  const seasonRepo = new InMemorySeasonRepo();
  const repo = new InMemoryPersistentWorldRepo(seasonRepo);
  return { svc: new CareerApplicationService(owner, seasonRepo, undefined, repo), repo };
}

type Launch = Awaited<ReturnType<CareerApplicationService["prepareUserMatch"]>>;
/** Plays a career launch on the match controller as the match screen does, answering every decision simply. */
function playLive(launch: Launch) {
  const controller = createMatchController(worldBytes, manifest, () => "unused-live-seed");
  const rosterPack = "rosterPack" in launch ? launch.rosterPack : undefined;
  let serial = 0;
  let response = controller.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "BOOT", careerFixture: launch as never });
  const send = (body: object) => {
    response = controller.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: response.revision, ...body } as never);
    expect(response.error).toBeNull();
  };
  send({ type: "START", format: "T20", selections: launch.selections, groundId: launch.groundId, careerFixture: launch, ...(rosterPack ? { rosterPack } : {}) });
  const act = (action: Action) => {
    const view = response.view!;
    const innings = view.innings[view.activeIndex]?.innings;
    const teamId = "teamId" in action.payload ? action.payload.teamId : innings?.bowlingTeamId;
    send({ type: "COMMAND", origin: "HUMAN", command: { ...action, commandId: `ui-${serial + 1}`, expectedRevision: response.revision, actorId: action.kind === "ADVANCE" ? "SYSTEM" : `USER:${teamId}` } });
  };
  for (let steps = 0; response.view!.phase !== "COMPLETE"; steps++) {
    expect(steps).toBeLessThan(2000);
    const view = response.view!;
    if (view.phase === "TOSS") act({ kind: "CALL_TOSS", payload: { teamId: view.decisionTeamId!, call: "HEADS" } });
    else if (view.phase === "AWAITING_INNINGS") act({ kind: "CHOOSE_INNINGS", payload: { teamId: view.decisionTeamId!, choice: "BAT" } });
    else if (view.phase === "AWAITING_BATTER") act({ kind: "SET_BATTER", payload: { teamId: view.decisionTeamId!, playerId: view.candidates.find((p) => !p.reason)!.id } });
    else if (view.phase === "AWAITING_BOWLER") act({ kind: "SET_BOWLER", payload: { teamId: view.decisionTeamId!, bowlerId: view.candidates.find((p) => !p.reason)!.id } });
    else act({ kind: "ADVANCE", payload: { scope: "OVER" } });
  }
  return { response, view: response.view!, session: JSON.parse(JSON.stringify(controller.snapshot())) as { setup: { setupVersion: string; versions: { model: string } } } };
}

describe("a new career plays on the gameplay model", () => {
  it("starts on world state V23 and plays its own fixture on calibrated-t20-03 through launch V5", async () => {
    const { svc, repo } = service("rollout3-slice2");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[2]!.teamId, null, { seed: "rollout3-slice2", worldId: "world-rollout3-slice2", careerId: "career-rollout3-slice2" });
    expect(svc.getPersistentState()!.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(svc.getState()!.seasonStateVersion).toBe(LIFECYCLE_SEASON_STATE_V4_VERSION);
    expect(seasonGameplayModel(svc.getState()!)).toEqual({ modelId: CALIBRATED_T20_03_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH });

    const launch = await svc.prepareUserMatch();
    expect(launch.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V5_LIFECYCLE_MODEL");
    const played = playLive(launch);
    expect(played.session.setup.setupVersion).toBe("LC_T20_ROSTER_SETUP_V3");
    expect(played.session.setup.versions.model).toBe(CALIBRATED_T20_03_MODEL_ID);
    // The match view names the engine, so the likely total, win chance and notes read calibrated-t20-03's tables.
    expect(played.view.modelId).toBe(CALIBRATED_T20_03_MODEL_ID);

    // The durable match rebuilds the same result; a launch that names another model does not bind it.
    const rebuilt = regenerateManagedResult({ session: played.session, rosterPack: (launch as unknown as { rosterPack: never }).rosterPack }, launch, worldBytes, manifest);
    if (!rebuilt.complete || !rebuilt.careerResult) throw new Error("expected a complete result");
    expect(rebuilt.careerResult).toEqual(played.response.careerResult);
    const asV4 = { ...launch, launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V4_LIFECYCLE" } as Record<string, unknown>;
    delete asV4.modelId; delete asV4.modelHash;
    expect(() => regenerateManagedResult({ session: played.session, rosterPack: (launch as unknown as { rosterPack: never }).rosterPack }, asV4, worldBytes, manifest)).toThrow(/different match engine/);

    // The single-match export of this fixture is LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL, read back with the model's pins.
    const live = played.session as unknown as { setup: { versions: Record<string, string>; gameId: string; matchId: string; teams: { name: string }[]; ground: { name: string } };
      executionManifest: { engine: string; eventChain: string }; core: { phase: "COMPLETE" }; revision: number; events: unknown[]; lastEventHash: string };
    const pins = { engine: live.executionManifest.engine, eventChain: live.executionManifest.eventChain, random: live.setup.versions.random!,
      model: live.setup.versions.model!, modelHash: live.setup.versions.modelHash!, rules: live.setup.versions.rules!, rulesHash: live.setup.versions.rulesHash!,
      worldHash: live.setup.versions.worldHash! };
    const summary: SaveSummary = { saveId: `auto:${live.setup.gameId}`, kind: "AUTO", title: "Career fixture", matchGameId: live.setup.gameId,
      matchId: live.setup.matchId, teams: [live.setup.teams[0]!.name, live.setup.teams[1]!.name], ground: live.setup.ground.name, phase: "COMPLETE",
      revision: live.revision, eventCount: live.events.length, lastEventHash: live.lastEventHash, updatedAt: "2026-11-30T00:00:00.000Z", completed: true };
    const pack = (launch as unknown as { rosterPack: unknown }).rosterPack;
    const bytes = await createPortableArchive(played.session, summary, pins, "2026-11-30T00:00:00.000Z", null, pack);
    const policies = GAMEPLAY_ARCHIVE_PINS.map((p) => ({ engine: "LC_T20_MATCH_ROSTER_V3", eventChain: ARCHIVE_PINS.eventChain, random: ARCHIVE_PINS.random,
      model: p.model, modelHash: p.modelHash, rules: ARCHIVE_PINS.rules, rulesHash: ARCHIVE_PINS.rulesHash }));
    const read = await readPortableArchive(bytes, policies);
    expect(read.manifest.archiveVersion).toBe(ROSTER_GAMEPLAY_MODEL_ARCHIVE_VERSION);
    expect(read.manifest.pins.model).toBe(CALIBRATED_T20_03_MODEL_ID);
    // Pins naming synthetic-alpha-01 do not export it, and a reader that only knows the synthetic-alpha-01 roster pins refuses it.
    await expect(createPortableArchive(played.session, summary, { ...pins, engine: "LC_T20_MATCH_ROSTER_V2", model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash },
      "2026-11-30T00:00:00.000Z", null, pack)).rejects.toThrow();
    await expect(readPortableArchive(bytes, [{ ...policies[0]!, engine: "LC_T20_MATCH_ROSTER_V2", model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash }])).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");

    await svc.completeUserMatch(rebuilt.careerResult);
    const done = svc.getState()!.completedMatches.find((m) => m.fixtureId === launch.fixtureId)!;
    expect(done.source).toBe("USER_MATCH");
    const { archives } = await repo.loadMatchEventArchives(svc.getSaveId()!);
    const archive = archives.find((a) => a.fixtureId === launch.fixtureId)!;
    expect(archive.archiveVersion).toBe(LIFECYCLE_MODEL_MATCH_EVENT_ARCHIVE_VERSION);
    const replay = await svc.replayFixtureArchive(launch.fixtureId);
    expect(replay.status).toBe("READY");
    if (replay.status === "READY") expect(replay.replay.session.setup.versions.model).toBe(CALIBRATED_T20_03_MODEL_ID);
  }, 240_000);

  it("refuses a synthetic-alpha-01 match for a gameplay-model season", async () => {
    const { svc } = service("rollout3-slice2-refuse");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[4]!.teamId, null, { seed: "rollout3-slice2-refuse", worldId: "world-rollout3-refuse", careerId: "career-rollout3-refuse" });
    const launch = await svc.prepareUserMatch();
    const asV4 = { ...launch, launchVersion: "LC_CAREER_USER_MATCH_LAUNCH_V4_LIFECYCLE" } as Record<string, unknown>;
    delete asV4.modelId; delete asV4.modelHash;
    const played = playLive(asV4 as unknown as Launch);
    expect(played.session.setup.setupVersion).toBe("LC_T20_ROSTER_SETUP_V2");
    await expect(svc.completeUserMatch(played.response.careerResult!)).rejects.toThrow(/match engine/);
  }, 240_000);

  it("an existing V6 career stays on synthetic-alpha-01 for its own fixtures", async () => {
    const { svc } = service("rollout3-slice2-v6");
    await svc.boot();
    await svc.createCareer(careerWorld.teams[1]!.teamId, null, { seed: "rollout3-slice2-v6", worldId: "world-rollout3-slice2-v6", careerId: "career-rollout3-slice2-v6", worldStateVersion: PERSISTENT_WORLD_STATE_V6_VERSION });
    expect(seasonGameplayModel(svc.getState()!)).toBeNull();
    const launch = await svc.prepareUserMatch();
    expect(launch.launchVersion).toBe("LC_CAREER_USER_MATCH_LAUNCH_V4_LIFECYCLE");
    expect(playLive(launch).session.setup.versions.model).toBe("synthetic-alpha-01");
  }, 240_000);
});
