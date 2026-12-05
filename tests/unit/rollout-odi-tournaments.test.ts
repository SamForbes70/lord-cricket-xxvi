/**
 * One-day tournament rollout (docs/decisions/ADR-046-GAMEPLAY-MODEL-ONE-DAY-TOURNAMENTS.md): a new one-day tournament,
 * tour or auctioned tournament records the one-day gameplay model and the one-day autopilot V2 in its run
 * (LC_TOURNAMENT_RUN_V3) and plays every match on that model, simulated or played by the player; its computer-run
 * matches use the autopilot V2 for both sides. tests/unit/rollout-odi-tournaments-compat.test.ts shows that runs stored
 * before the change are unchanged.
 */
import { describe, expect, it } from "vitest";
import {
  AnyTournamentRunSchema,
  canonicalJson,
  ODI_TOURNAMENT_AUTOPILOT_POLICY_ID,
  TournamentRunSchema,
  TournamentRunV2Schema,
  TournamentRunV3Schema,
  tournamentRunGameplayModel,
  tournamentRunOdiAutopilot,
  type AnyTournamentRun,
  type Competition,
  type StagedRosterPack,
  type TournamentFixture,
  type TournamentResult,
} from "@lcxxvi/contracts";
import { viewTournament } from "@lcxxvi/projections";
import { createPortableArchive, readPortableArchive, sameTournamentRunModel, type SaveSummary } from "@lcxxvi/persistence";
import {
  executeODICommand,
  GAMEPLAY_ODI_MODEL_HASH,
  GAMEPLAY_ODI_MODEL_ID,
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  MODEL_REGISTRY,
  createRosterODISession,
  odiFixtureAutopilotStep,
  odiFixtureAutopilotStepV2,
  rehydrateODISession,
  rehydrateRosterODISession,
  replayODIEvents,
  resimulateODICommands,
  odiEventChainManifest,
  replayRosterODISession,
  type ODISession,
  type RosterODISession,
} from "@lcxxvi/simulation";
import { auctionSquads, createAuction, decideLot, awaitingPlayer } from "../../apps/web/src/tournament/auction.js";
import { generatedRunRoster, generatedSelections, playGeneratedFixture, tourCompetition } from "../../apps/web/src/tournament/generated-roster.js";
import { fixtureSeed, playTournamentFixture, tournamentMatchIdentity, tournamentResultFromSession, type TournamentModel } from "../../apps/web/src/tournament/runner.js";
import { checkedTournamentModel, simulateNextTournamentFixture } from "../../apps/web/src/tournament/simulate-next.js";
import { findTournamentBinding } from "../../apps/web/src/tournament/tournament-binding.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { ODI_ARCHIVE_PINS, ODI_GAMEPLAY_ARCHIVE_PINS, UI_VERSION, odiArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { ODI_FIXTURE_AUCTION_COMPETITION, ODI_FIXTURE_TOUR, odiFixtureTeamName, world, worldBytes, worldManifest } from "../helpers/odi-tournament-fixture.js";
import { FIXTURE_USER_ODI, FIXTURE_USER_T20 } from "../helpers/rollout-tournaments-fixture.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

const MODEL = { modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH };
const T20_MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
const V2_AUTOPILOT = ODI_TOURNAMENT_AUTOPILOT_POLICY_ID;
/** Lets the worker's event loop turn between whole simulated matches, so Vitest's RPC replies are read (its 60 s limit applies to one synchronous stretch). */
const yieldToVitest = () => new Promise((resolve) => setTimeout(resolve, 0));
const HASH = "a".repeat(64);
const v3Run = (over: Record<string, unknown> = {}) => ({
  schemaId: "LC_TOURNAMENT_RUN_V3", runId: "run-v3", competitionId: FIXTURE_USER_ODI.competitionId, competitionSha256: HASH, seed: "tour-v3", results: [],
  ...MODEL, odiAutopilotPolicyId: V2_AUTOPILOT, ...over,
});
const ROSTER_V2_POLICY = { engine: "LC_ODI_MATCH_ROSTER_V2", eventChain: ODI_ARCHIVE_PINS.eventChain, random: ODI_ARCHIVE_PINS.random, model: ODI_ARCHIVE_PINS.model, modelHash: ODI_ARCHIVE_PINS.modelHash, rules: ODI_ARCHIVE_PINS.rules, rulesHash: ODI_ARCHIVE_PINS.rulesHash };
/** What match.worker.ts accepts on import for one-day matches between clubs and on generated rosters. */
const IMPORT_PINS = [ODI_ARCHIVE_PINS, ...ODI_GAMEPLAY_ARCHIVE_PINS, ROSTER_V2_POLICY, ...ODI_GAMEPLAY_ARCHIVE_PINS.map((p) => ({ ...ROSTER_V2_POLICY, engine: "LC_ODI_MATCH_ROSTER_V3", model: p.model, modelHash: p.modelHash }))];

function summaryFor(s: ODISession): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Tournament match", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-12-03T00:00:00.000Z", completed: s.core.phase === "COMPLETE",
  };
}
const rosterPins = (s: ODISession) => {
  const v = s.setup.versions;
  return { engine: s.executionManifest.engine, eventChain: s.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
};

/**
 * Plays a fixture as match.worker.ts TOURNAMENT_START starts it (a one-day controller with the run's model; the
 * generated roster and its XIs for a tour or auction), both sides on `step`, stopping after `limit` commands, then a
 * save round trip (the save is rebuilt on its own recorded model).
 */
function playAsUser(competition: Competition, fixture: TournamentFixture, runId: string, runSeed: string, model: TournamentModel, roster: { pack: StagedRosterPack; squads: Parameters<typeof generatedSelections>[1] } | null, step = odiFixtureAutopilotStepV2, limit = Infinity): ODISession {
  const seed = fixtureSeed(runSeed, fixture.fixtureId);
  const identity = tournamentMatchIdentity(runId, fixture.matchNumber);
  const ctl = createODIMatchController(worldBytes, worldManifest, () => seed, () => identity, model ? { tournamentModel: model } : {});
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-0", expectedRevision: 0, type: "BOOT" });
  const selections = roster
    ? generatedSelections(world, roster.squads, fixture, "ODI")
    : [boot.catalog!.teams.find((t) => t.id === fixture.homeTeamId)!.suggested, boot.catalog!.teams.find((t) => t.id === fixture.awayTeamId)!.suggested];
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "ODI", selections, groundId: fixture.groundId, ...(roster ? { rosterPack: roster.pack } : {}) });
  expect(started.error).toBeNull();
  let s = ctl.snapshot() as ODISession;
  for (let i = 0; i < limit && s.core.phase !== "COMPLETE"; i += 1) s = executeODICommand(s, step(s)).session;
  const saved = JSON.parse(JSON.stringify(s));
  return roster ? (rehydrateRosterODISession(saved, roster.pack) as unknown as ODISession) : rehydrateODISession(saved, worldBytes, worldManifest);
}

/**
 * The simulated result and the player's match are the same match: the same deliveries and scores. A generated-roster
 * fixture's simulation confirms the teams with the autopilot's command id rather than the match screen's, so only its
 * final event hash differs (as for T20, rollout step 5).
 */
function expectSameMatch(played: ReturnType<typeof tournamentResultFromSession>, simulated: ReturnType<typeof tournamentResultFromSession>, session: ODISession) {
  const { lastEventHash: a, ...playedRest } = played;
  const { lastEventHash: b, ...simulatedRest } = simulated;
  expect(playedRest).toEqual(simulatedRest);
  expect(a).toBe(session.lastEventHash);
  expect(b).toMatch(/^[0-9a-f]{64}$/);
}

describe("LC_TOURNAMENT_RUN_V3", () => {
  it("names the one-day gameplay model and the one-day autopilot V2; V1 and V2 keep their meaning", () => {
    const run = AnyTournamentRunSchema.parse(v3Run());
    expect(TournamentRunV3Schema.parse(v3Run())).toEqual(run);
    expect(tournamentRunGameplayModel(run)).toEqual(MODEL);
    expect(tournamentRunOdiAutopilot(run)).toBe("LC_ODI_FIXTURE_CAPTAIN_V2");
    // Only the one-day model and the V2 autopilot, both present.
    expect(AnyTournamentRunSchema.safeParse(v3Run(T20_MODEL)).success).toBe(false);
    expect(AnyTournamentRunSchema.safeParse(v3Run({ modelId: "synthetic-alpha-01" })).success).toBe(false);
    expect(AnyTournamentRunSchema.safeParse(v3Run({ odiAutopilotPolicyId: "LC_FIXTURE_CAPTAIN_V1" })).success).toBe(false);
    const noAutopilot: Record<string, unknown> = v3Run();
    delete noAutopilot.odiAutopilotPolicyId;
    expect(AnyTournamentRunSchema.safeParse(noAutopilot).success).toBe(false);
    expect(AnyTournamentRunSchema.safeParse(v3Run({ extra: 1 })).success).toBe(false);
    // V2 still cannot carry the one-day model, and V1 and V2 refuse V3's fields.
    expect(TournamentRunV2Schema.safeParse({ ...v3Run(), schemaId: "LC_TOURNAMENT_RUN_V2" }).success).toBe(false);
    const v2Shape: Record<string, unknown> = v3Run({ schemaId: "LC_TOURNAMENT_RUN_V2" });
    delete v2Shape.odiAutopilotPolicyId;
    expect(AnyTournamentRunSchema.safeParse(v2Shape).success).toBe(false);
    expect(TournamentRunSchema.safeParse(v3Run()).success).toBe(false);
    const v1 = AnyTournamentRunSchema.parse({ schemaId: "LC_TOURNAMENT_RUN_V1", runId: "run-v1", competitionId: "c", competitionSha256: HASH, seed: "s", results: [] });
    const v2 = AnyTournamentRunSchema.parse({ schemaId: "LC_TOURNAMENT_RUN_V2", runId: "run-v2", competitionId: "c", competitionSha256: HASH, seed: "s", results: [], ...T20_MODEL });
    expect(tournamentRunOdiAutopilot(v1)).toBeNull();
    expect(tournamentRunOdiAutopilot(v2)).toBeNull();
    expect(tournamentRunGameplayModel(v2)).toEqual(T20_MODEL);
    // A stored run is never rewritten on another version, model or autopilot.
    expect(sameTournamentRunModel(run, run)).toBe(true);
    for (const other of [v1, v2]) {
      expect(sameTournamentRunModel(run, other)).toBe(false);
      expect(sameTournamentRunModel(other, run)).toBe(false);
    }
    expect(sameTournamentRunModel(run, { ...run, modelHash: HASH } as AnyTournamentRun)).toBe(false);
    expect(sameTournamentRunModel(run, { ...run, odiAutopilotPolicyId: "LC_FIXTURE_CAPTAIN_V1" } as unknown as AnyTournamentRun)).toBe(false);
  });

  it("only the one-day gameplay model, on a one-day run, with the V2 autopilot, reaches the engines", () => {
    expect(checkedTournamentModel(MODEL, "ODI")).toEqual(MODEL);
    expect(() => checkedTournamentModel(MODEL, "T20")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => checkedTournamentModel(T20_MODEL, "ODI")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => checkedTournamentModel({ ...MODEL, modelHash: HASH }, "ODI")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => checkedTournamentModel({ modelId: "synthetic-alpha-01", modelHash: MODEL_REGISTRY["synthetic-alpha-01"].modelHash }, "ODI")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    const next = viewTournament(FIXTURE_USER_ODI, []).next!;
    const base = { competition: FIXTURE_USER_ODI, fixture: next, runId: "r", runSeed: "s", worldBytes, worldManifest, teamName: (id: string) => id };
    // Model and autopilot come together: a one-day model without V2, or V2 without the model, is refused.
    expect(() => playTournamentFixture({ ...base, model: MODEL })).toThrow("TOURNAMENT_AUTOPILOT_UNSUPPORTED");
    expect(() => playTournamentFixture({ ...base, odiAutopilot: V2_AUTOPILOT })).toThrow("TOURNAMENT_AUTOPILOT_UNSUPPORTED");
    expect(() => simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: FIXTURE_USER_ODI, runId: "r", runSeed: "s", results: [], odiAutopilot: "LC_FIXTURE_CAPTAIN_V1" as never })).toThrow("TOURNAMENT_AUTOPILOT_UNSUPPORTED");
    // The one-day model never reaches a T20 match, and a T20 run never takes the one-day autopilot.
    expect(() => simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: FIXTURE_USER_T20, runId: "r", runSeed: "s", results: [], model: MODEL, odiAutopilot: V2_AUTOPILOT })).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: FIXTURE_USER_T20, runId: "r", runSeed: "s", results: [], model: T20_MODEL, odiAutopilot: V2_AUTOPILOT })).toThrow("TOURNAMENT_AUTOPILOT_UNSUPPORTED");
    // The one-day controller takes only the one-day model, and a tournament fixture names it through its run only.
    expect(() => createODIMatchController(worldBytes, worldManifest, () => "s", undefined, { tournamentModel: T20_MODEL })).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    const ctl = createODIMatchController(worldBytes, worldManifest, () => "s", undefined, { tournamentModel: MODEL });
    const teams = ctl.handle({ version: UI_VERSION, requestId: "ui-0", expectedRevision: 0, type: "BOOT" }).catalog!.teams;
    const refused = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "ODI", selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: "ground-01", model: GAMEPLAY_ODI_MODEL_ID });
    expect(refused.error).toBe("A tournament fixture names its model through its run only.");
    // A roster one-day match refuses any model other than the one-day gameplay model.
    const roster = generatedRunRoster(world, { tour: ODI_FIXTURE_TOUR });
    const request = { gameId: "g", matchId: "m", seed: "s", format: "ODI", selection: { groundId: "ground-06", teams: generatedSelections(world, roster.squads, { homeTeamId: roster.squads[0]!.teamId, awayTeamId: roster.squads[1]!.teamId }, "ODI") } };
    expect(() => createRosterODISession(roster.pack, request, T20_MODEL)).toThrow("LC_ROSTER_ODI_MODEL_NOT_ONE_DAY_GAMEPLAY");
    expect(() => createRosterODISession(roster.pack, request, { modelId: "synthetic-alpha-01", modelHash: MODEL_REGISTRY["synthetic-alpha-01"].modelHash })).toThrow("LC_ROSTER_ODI_MODEL_NOT_ONE_DAY_GAMEPLAY");
    expect(createRosterODISession(roster.pack, request).setup.setupVersion).toBe("LC_ODI_ROSTER_SETUP_V2");
  });
});

describe("a V3 run plays every match on calibrated-odi-01, the computer's with autopilot V2", () => {
  it("between the world's clubs: deterministic, the player's match is the simulated match, saves rebuild and export as V9", async () => {
    const competition = FIXTURE_USER_ODI;
    const fixture = viewTournament(competition, []).next!;
    const request = { competition, runId: "run-v3", runSeed: "tour-v3", results: [] as TournamentResult[], model: MODEL, odiAutopilot: V2_AUTOPILOT };
    const simulated = simulateNextTournamentFixture(world, worldBytes, worldManifest, request);
    // A new run replays exactly: the same request gives the same match.
    expect(simulateNextTournamentFixture(world, worldBytes, worldManifest, request)).toEqual(simulated);
    const synthetic = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition, runId: "run-v3", runSeed: "tour-v3", results: [] });
    expect(simulated.lastEventHash).not.toBe(synthetic.lastEventHash);
    // The computer-run match is the match screen's match on the model with autopilot V2 for both sides, not V1.
    const session = playAsUser(competition, fixture, "run-v3", "tour-v3", MODEL, null);
    expect(session.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    expect(session.setup.versions.modelHash).toBe(GAMEPLAY_ODI_MODEL_HASH);
    expect(session.commands.some((c) => c.kind === "SET_BATTING_PLAN")).toBe(true);
    // Between the world's clubs both paths start through the same controller, so even the final event is the same.
    expect(tournamentResultFromSession({ competition, fixture, runId: "run-v3", runSeed: "tour-v3", session, superOverWinnerTeamId: null, teamName: odiFixtureTeamName, model: MODEL })).toEqual(simulated);
    const withV1 = playAsUser(competition, fixture, "run-v3", "tour-v3", MODEL, null, odiFixtureAutopilotStep);
    expect(withV1.commands.some((c) => c.kind === "SET_BATTING_PLAN")).toBe(false);
    expect(withV1.lastEventHash).not.toBe(simulated.lastEventHash);
    // The match replays from its events to the same state.
    expect(replayODIEvents(session.setup, session.events, odiEventChainManifest(session)).lastEventHash).toBe(session.lastEventHash);
    expect(() => resimulateODICommands(session)).not.toThrow();
    // A V1 run refuses the calibrated match, and a V3 run a synthetic-alpha-01 one.
    expect(() => tournamentResultFromSession({ competition, fixture, runId: "run-v3", runSeed: "tour-v3", session, superOverWinnerTeamId: null, teamName: odiFixtureTeamName })).toThrow("TOURNAMENT_MATCH_MODEL_MISMATCH");
    const syntheticSession = playAsUser(competition, fixture, "run-v3", "tour-v3", null, null, odiFixtureAutopilotStep);
    expect(() => tournamentResultFromSession({ competition, fixture, runId: "run-v3", runSeed: "tour-v3", session: syntheticSession, superOverWinnerTeamId: null, teamName: odiFixtureTeamName, model: MODEL })).toThrow("TOURNAMENT_MATCH_MODEL_MISMATCH");
    // The worker binds the match to the V3 run only on the run's model.
    const run = AnyTournamentRunSchema.parse(v3Run());
    const setup = { format: "ODI", gameId: String(session.setup.gameId), matchId: String(session.setup.matchId), seed: String(session.setup.seed), teamIds: session.setup.teams.map((t) => t.teamId), groundId: session.setup.ground.groundId };
    expect(findTournamentBinding({ ...setup, modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH }, [run], () => competition, () => null)?.fixtureId).toBe(fixture.fixtureId);
    expect(findTournamentBinding({ ...setup, modelId: "synthetic-alpha-01", modelHash: ODI_ARCHIVE_PINS.modelHash }, [run], () => competition, () => null)).toBeNull();
    // Its single-match export (part-way, as a player would export it) is the existing one-day gameplay archive (V9):
    // it reads back on its model, re-exports to the same bytes and finishes as the simulated match did.
    const mid = playAsUser(competition, fixture, "run-v3", "tour-v3", MODEL, null, odiFixtureAutopilotStepV2, 70);
    const archive = await createPortableArchive(mid, summaryFor(mid), odiArchivePinsFor(mid.setup.versions), "2026-12-03T00:00:00.000Z", null, null, null, null);
    const read = await readPortableArchive(archive, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL");
    expect(read.manifest.pins.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    const again = await createPortableArchive(read.session, read.summary, read.manifest.pins, read.manifest.exportedAt, null, null, null, null);
    expect(Buffer.from(again).equals(Buffer.from(archive))).toBe(true);
    const ctl = createODIMatchController(worldBytes, worldManifest, () => "unused");
    ctl.restore(read.session, null);
    let resumed = ctl.snapshot() as ODISession;
    expect(resumed.lastEventHash).toBe(mid.lastEventHash);
    while (resumed.core.phase !== "COMPLETE") resumed = executeODICommand(resumed, odiFixtureAutopilotStepV2(resumed)).session;
    expect(resumed.lastEventHash).toBe(simulated.lastEventHash);
  }, 120_000);

  it("on a tour's generated roster: roster set-up V3 on calibrated-odi-01, saved and exported as V10", async () => {
    const competition = tourCompetition(ODI_FIXTURE_TOUR);
    const fixture = viewTournament(competition, []).next!;
    const roster = generatedRunRoster(world, { tour: ODI_FIXTURE_TOUR });
    const request = { competition, tour: ODI_FIXTURE_TOUR, runId: "run-tour-v3", runSeed: "tour-v3", results: [] as TournamentResult[], model: MODEL, odiAutopilot: V2_AUTOPILOT };
    const simulated = simulateNextTournamentFixture(world, worldBytes, worldManifest, request);
    await yieldToVitest();
    expect(simulateNextTournamentFixture(world, worldBytes, worldManifest, request)).toEqual(simulated);
    await yieldToVitest();
    const synthetic = playGeneratedFixture({ world, pack: roster.pack, squads: roster.squads, competition, fixture, runId: "run-tour-v3", runSeed: "tour-v3", teamName: odiFixtureTeamName });
    expect(simulated.lastEventHash).not.toBe(synthetic.lastEventHash);
    await yieldToVitest();
    const session = playAsUser(competition, fixture, "run-tour-v3", "tour-v3", MODEL, roster);
    const rosterSession = session as unknown as RosterODISession;
    expect(rosterSession.setup.setupVersion).toBe("LC_ODI_ROSTER_SETUP_V3");
    expect(rosterSession.setup.versions.engine).toBe("LC_ODI_ROSTER_SETUP_V3");
    expect(session.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    expect(session.setup.versions.modelHash).toBe(GAMEPLAY_ODI_MODEL_HASH);
    expect(session.executionManifest.engine).toBe("LC_ODI_MATCH_ROSTER_V3");
    expectSameMatch(tournamentResultFromSession({ competition, fixture, runId: "run-tour-v3", runSeed: "tour-v3", session, superOverWinnerTeamId: null, teamName: odiFixtureTeamName, model: MODEL }), simulated, session);
    await yieldToVitest();
    expect(replayRosterODISession(rosterSession, roster.pack).lastEventHash).toBe(session.lastEventHash);
    await yieldToVitest();
    // Part-way export: V10, read back with the model's roster policy, re-exported to the same bytes, finished as simulated.
    const mid = playAsUser(competition, fixture, "run-tour-v3", "tour-v3", MODEL, roster, odiFixtureAutopilotStepV2, 70);
    const archive = await createPortableArchive(mid, summaryFor(mid), rosterPins(mid), "2026-12-03T00:00:00.000Z", null, roster.pack, null, null);
    const read = await readPortableArchive(archive, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL");
    expect(read.manifest.pins).toMatchObject({ engine: "LC_ODI_MATCH_ROSTER_V3", model: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH });
    const again = await createPortableArchive(read.session, read.summary, read.manifest.pins, read.manifest.exportedAt, null, read.rosterPack, null, null);
    expect(Buffer.from(again).equals(Buffer.from(archive))).toBe(true);
    const ctl = createODIMatchController(worldBytes, worldManifest, () => "unused");
    ctl.restore(read.session, read.rosterPack);
    let resumed = ctl.snapshot() as ODISession;
    expect(resumed.lastEventHash).toBe(mid.lastEventHash);
    while (resumed.core.phase !== "COMPLETE") resumed = executeODICommand(resumed, odiFixtureAutopilotStepV2(resumed)).session;
    expect(resumed.lastEventHash).toBe(session.lastEventHash);
    // A build that knows only the synthetic roster policy refuses it.
    await expect(readPortableArchive(archive, [ODI_ARCHIVE_PINS, ROSTER_V2_POLICY])).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
  }, 120_000);

  it("on an auction's squads: the simulated fixture is on calibrated-odi-01 with autopilot V2", () => {
    let state = createAuction(world, ODI_FIXTURE_AUCTION_COMPETITION, "auction-v3", null);
    while (awaitingPlayer(world, state)) state = decideLot(world, state, { kind: "AUTO" });
    const squads = auctionSquads(world, state);
    const roster = generatedRunRoster(world, { runId: "run-auction-v3", squads });
    const fixture = viewTournament(ODI_FIXTURE_AUCTION_COMPETITION, []).next!;
    const simulated = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: ODI_FIXTURE_AUCTION_COMPETITION, squads, runId: "run-auction-v3", runSeed: "tour-v3", results: [], model: MODEL, odiAutopilot: V2_AUTOPILOT });
    const session = playAsUser(ODI_FIXTURE_AUCTION_COMPETITION, fixture, "run-auction-v3", "tour-v3", MODEL, roster);
    expect((session as unknown as RosterODISession).setup.setupVersion).toBe("LC_ODI_ROSTER_SETUP_V3");
    expectSameMatch(tournamentResultFromSession({ competition: ODI_FIXTURE_AUCTION_COMPETITION, fixture, runId: "run-auction-v3", runSeed: "tour-v3", session, superOverWinnerTeamId: null, teamName: odiFixtureTeamName, model: MODEL }), simulated, session);
  }, 120_000);
});

describe("archive V10 holds only one-day roster set-up V3 matches", () => {
  it("is refused under any other version, and a synthetic roster match is never written as V10", async () => {
    const competition = tourCompetition(ODI_FIXTURE_TOUR);
    const fixture = viewTournament(competition, []).next!;
    const roster = generatedRunRoster(world, { tour: ODI_FIXTURE_TOUR });
    const mid = playAsUser(competition, fixture, "run-tour-v3", "tour-v3", MODEL, roster, odiFixtureAutopilotStepV2, 10);
    const archive = await createPortableArchive(mid, summaryFor(mid), rosterPins(mid), "2026-12-03T00:00:00.000Z", null, roster.pack, null, null);
    const relabel = (from: string, to: string) => rewriteZipEntryText(archive, "manifest.json", from, to);
    const v10 = '"LC_ARCHIVE_V10_ODI_ROSTER_GAMEPLAY_MODEL"';
    for (const other of ["LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL", "LC_ARCHIVE_V3_ROSTER"]) {
      const bytes = relabel(v10, `"${other}"${" ".repeat(v10.length - other.length - 2)}`);
      await expect(readPortableArchive(bytes, IMPORT_PINS)).rejects.toThrow(/ARCHIVE_MODEL_VERSION_MISMATCH|ARCHIVE_VERSION_UNSUPPORTED|ARCHIVE_ROSTER/);
    }
    const synthetic = playAsUser(competition, fixture, "run-tour-v3", "tour-v3", null, roster, odiFixtureAutopilotStep, 10);
    const v3 = await createPortableArchive(synthetic, summaryFor(synthetic), rosterPins(synthetic), "2026-12-03T00:00:00.000Z", null, roster.pack, null, null);
    const read = await readPortableArchive(v3, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V3_ROSTER");
    expect(canonicalJson(read.manifest.pins)).toBe(canonicalJson({ ...ROSTER_V2_POLICY, worldHash: synthetic.setup.versions.worldHash }));
  }, 60_000);
});
