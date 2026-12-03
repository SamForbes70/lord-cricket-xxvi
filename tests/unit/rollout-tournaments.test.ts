/**
 * Rollout step 5 (docs/decisions/ADR-038-GAMEPLAY-MODEL-TOURNAMENTS.md): a new T20 tournament, tour or auctioned
 * tournament records the gameplay model in its run (LC_TOURNAMENT_RUN_V2) and plays every match on it, simulated or
 * played by the player. A one-day run never takes a T20 model (from ADR 046 it is LC_TOURNAMENT_RUN_V3 on the one-day
 * model: tests/unit/rollout-odi-tournaments.test.ts). tests/unit/rollout-tournaments-compat.test.ts shows that existing
 * runs are unchanged.
 */
import { describe, expect, it } from "vitest";
import {
  AnyTournamentRunSchema,
  TournamentRunSchema,
  tournamentRunGameplayModel,
  type AnyTournamentRun,
  type Competition,
  type StagedRosterPack,
  type TournamentFixture,
} from "@lcxxvi/contracts";
import { viewTournament } from "@lcxxvi/projections";
import { createPortableArchive, readPortableArchive, sameTournamentRunModel, type SaveSummary } from "@lcxxvi/persistence";
import {
  createT20SuperOver,
  executeSuperOverCommand,
  executeT20Command,
  fixtureAutopilotStep,
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  MODEL_REGISTRY,
  rehydrateRosterT20Session,
  rehydrateT20Session,
  superOverAutopilotCommand,
  superOverRecord,
  type T20Session,
} from "@lcxxvi/simulation";
import type { SuperOverCommand } from "@lcxxvi/contracts";
import { auctionSquads, createAuction, decideLot, awaitingPlayer } from "../../apps/web/src/tournament/auction.js";
import { generatedRunRoster, generatedSelections, playGeneratedFixture, tourCompetition } from "../../apps/web/src/tournament/generated-roster.js";
import { fixtureSeed, playTournamentFixture, tournamentMatchIdentity, tournamentResultFromSession, type TournamentModel } from "../../apps/web/src/tournament/runner.js";
import { checkedTournamentModel, simulateNextTournamentFixture } from "../../apps/web/src/tournament/simulate-next.js";
import { findTournamentBinding } from "../../apps/web/src/tournament/tournament-binding.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, UI_VERSION, t20ArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { FIXTURE_AUCTION_T20, FIXTURE_TOUR, FIXTURE_USER_ODI, FIXTURE_USER_T20, TIE_SEARCH_COMPETITION, fixtureTeamName, tieSearchLeague, world, worldBytes, worldManifest } from "../helpers/rollout-tournaments-fixture.js";

const MODEL = { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH };
const HASH = "a".repeat(64);
const v2Run = (over: Record<string, unknown> = {}) => ({ schemaId: "LC_TOURNAMENT_RUN_V2", runId: "run-v2", competitionId: FIXTURE_USER_T20.competitionId, competitionSha256: HASH, seed: "tour-v2", results: [], ...MODEL, ...over });
const ROSTER_POLICY = { engine: "LC_T20_MATCH_ROSTER_V2", eventChain: ARCHIVE_PINS.eventChain, random: ARCHIVE_PINS.random, model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash, rules: ARCHIVE_PINS.rules, rulesHash: ARCHIVE_PINS.rulesHash };
/** What match.worker.ts accepts on import for T20 matches between clubs and on generated rosters. */
const IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ROSTER_POLICY, ...GAMEPLAY_ARCHIVE_PINS.map((p) => ({ ...ROSTER_POLICY, engine: "LC_T20_MATCH_ROSTER_V3", model: p.model, modelHash: p.modelHash }))];

function summaryFor(s: T20Session): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Tournament match", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-11-30T00:00:00.000Z", completed: s.core.phase === "COMPLETE",
  };
}

/**
 * Plays a fixture as match.worker.ts TOURNAMENT_START starts it (a controller with the run's model; the generated
 * roster and its XIs for a tour or auction), both sides on the fixture autopilot, then a save round trip.
 */
function playAsUser(competition: Competition, fixture: TournamentFixture, runId: string, runSeed: string, model: TournamentModel, roster: { pack: StagedRosterPack; squads: ReturnType<typeof generatedRunRoster>["squads"] } | null): T20Session {
  const identity = tournamentMatchIdentity(runId, fixture.matchNumber);
  const seed = fixtureSeed(runSeed, fixture.fixtureId);
  const ctl = createMatchController(worldBytes, worldManifest, () => seed, () => identity, model ? { tournamentModel: model } : {});
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-0", expectedRevision: 0, type: "BOOT" });
  const pick = (id: string) => boot.catalog!.teams.find((t) => t.id === id)!.suggested;
  const selections = roster ? generatedSelections(world, roster.squads, fixture, "T20") : [pick(fixture.homeTeamId), pick(fixture.awayTeamId)];
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20", selections, groundId: fixture.groundId, ...(roster ? { rosterPack: JSON.parse(JSON.stringify(roster.pack)) } : {}) });
  expect(started.error).toBeNull();
  // Projections read the model the match records (C8): the view reports it.
  expect(started.view?.modelId).toBe(model ? model.modelId : "synthetic-alpha-01");
  let s = ctl.snapshot()!;
  while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  const saved = JSON.parse(JSON.stringify(s));
  return roster ? (rehydrateRosterT20Session(saved, roster.pack) as unknown as T20Session) : rehydrateT20Session(saved, worldBytes, worldManifest);
}

/**
 * A generated-roster match played on the match screen confirms the teams with the screen's own command id, while the
 * simulator's autopilot uses another, so the two event chains (and `lastEventHash`) differ while every delivery and
 * the result are the same. That is how main behaves for synthetic-alpha-01 too; the result records the played chain.
 */
function expectSameMatch(played: ReturnType<typeof tournamentResultFromSession>, simulated: ReturnType<typeof tournamentResultFromSession>, session: T20Session) {
  const { lastEventHash: a, ...playedRest } = played;
  const { lastEventHash: b, ...simulatedRest } = simulated;
  expect(playedRest).toEqual(simulatedRest);
  expect(a).toBe(session.lastEventHash);
  expect(b).toMatch(/^[0-9a-f]{64}$/);
}

describe("rollout step 5: the tournament run records its model", () => {
  it("LC_TOURNAMENT_RUN_V2 names a gameplay model; V1 stays exactly as it was", () => {
    const run = AnyTournamentRunSchema.parse(v2Run());
    expect(tournamentRunGameplayModel(run)).toEqual(MODEL);
    expect(MODEL_REGISTRY[GAMEPLAY_T20_MODEL_ID].gameplay).toBe(true);
    // Not synthetic-alpha-01, not the research-only calibrated-t20-02, not a bad hash; V1 keeps no model field.
    expect(AnyTournamentRunSchema.safeParse(v2Run({ modelId: "synthetic-alpha-01" })).success).toBe(false);
    expect(AnyTournamentRunSchema.safeParse(v2Run({ modelId: "calibrated-t20-02" })).success).toBe(false);
    expect(AnyTournamentRunSchema.safeParse(v2Run({ modelHash: "nope" })).success).toBe(false);
    expect(AnyTournamentRunSchema.safeParse(v2Run({ schemaId: "LC_TOURNAMENT_RUN_V1" })).success).toBe(false);
    expect(TournamentRunSchema.safeParse(v2Run()).success).toBe(false);
    const v1 = AnyTournamentRunSchema.parse({ schemaId: "LC_TOURNAMENT_RUN_V1", runId: "run-v1", competitionId: "c", competitionSha256: HASH, seed: "s", results: [] });
    expect(tournamentRunGameplayModel(v1)).toBeNull();
    // A stored run is never rewritten on another version or model.
    expect(sameTournamentRunModel(v1, v1)).toBe(true);
    expect(sameTournamentRunModel(run, run)).toBe(true);
    expect(sameTournamentRunModel(v1, run)).toBe(false);
    expect(sameTournamentRunModel(run, v1)).toBe(false);
    expect(sameTournamentRunModel(run, AnyTournamentRunSchema.parse(v2Run({ modelId: "calibrated-t20-01", modelHash: MODEL_REGISTRY["calibrated-t20-01"].modelHash })))).toBe(false);
  });

  it("only a registered gameplay model, on T20, reaches the engines", () => {
    expect(checkedTournamentModel(undefined, "T20")).toBeNull();
    expect(checkedTournamentModel(null, "ODI")).toBeNull();
    expect(checkedTournamentModel(MODEL, "T20")).toEqual(MODEL);
    expect(() => checkedTournamentModel(MODEL, "ODI")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => checkedTournamentModel({ modelId: "synthetic-alpha-01", modelHash: MODEL_REGISTRY["synthetic-alpha-01"].modelHash }, "T20")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => checkedTournamentModel({ modelId: "calibrated-t20-02", modelHash: MODEL_REGISTRY["calibrated-t20-02"].modelHash }, "T20")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => checkedTournamentModel({ ...MODEL, modelHash: HASH }, "T20")).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => createMatchController(worldBytes, worldManifest, () => "s", undefined, { tournamentModel: { modelId: "calibrated-t20-02", modelHash: MODEL_REGISTRY["calibrated-t20-02"].modelHash } })).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    // A tournament controller names its model through the run only.
    const ctl = createMatchController(worldBytes, worldManifest, () => "s", undefined, { tournamentModel: MODEL });
    const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-0", expectedRevision: 0, type: "BOOT" });
    const teams = boot.catalog!.teams;
    const refused = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20", selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: "ground-01", model: GAMEPLAY_T20_MODEL_ID });
    expect(refused.error).toBe("A tournament fixture names its model through its run only.");
    // A one-day run with a T20 model is refused by the simulator.
    const odiNext = viewTournament(FIXTURE_USER_ODI, []).next!;
    expect(() => simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: FIXTURE_USER_ODI, runId: "r", runSeed: "s", results: [], model: MODEL })).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
    expect(() => playTournamentFixture({ competition: FIXTURE_USER_ODI, fixture: odiNext, runId: "r", runSeed: "s", worldBytes, worldManifest, teamName: (id) => id, model: MODEL })).toThrow("TOURNAMENT_MODEL_UNSUPPORTED");
  });
});

describe("rollout step 5: a calibrated run plays every match on its model", () => {
  it("between the world's clubs: simulated and played matches agree, are on calibrated-t20-03 and export as V6", async () => {
    const competition = FIXTURE_USER_T20;
    const fixture = viewTournament(competition, []).next!;
    const simulated = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition, runId: "run-v2", runSeed: "tour-v2", results: [], model: MODEL });
    const synthetic = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition, runId: "run-v2", runSeed: "tour-v2", results: [] });
    expect(simulated.lastEventHash).not.toBe(synthetic.lastEventHash);
    const session = playAsUser(competition, fixture, "run-v2", "tour-v2", MODEL, null);
    expect(session.setup.versions.model).toBe(GAMEPLAY_T20_MODEL_ID);
    expect(session.setup.versions.modelHash).toBe(GAMEPLAY_T20_MODEL_HASH);
    const played = tournamentResultFromSession({ competition, fixture, runId: "run-v2", runSeed: "tour-v2", session, superOverWinnerTeamId: null, teamName: fixtureTeamName, model: MODEL });
    expect(played).toEqual(simulated);
    // A V1 run refuses the calibrated match, and a V2 run a synthetic-alpha-01 one.
    expect(() => tournamentResultFromSession({ competition, fixture, runId: "run-v2", runSeed: "tour-v2", session, superOverWinnerTeamId: null, teamName: fixtureTeamName })).toThrow("TOURNAMENT_MATCH_MODEL_MISMATCH");
    const syntheticSession = playAsUser(competition, fixture, "run-v2", "tour-v2", null, null);
    expect(() => tournamentResultFromSession({ competition, fixture, runId: "run-v2", runSeed: "tour-v2", session: syntheticSession, superOverWinnerTeamId: null, teamName: fixtureTeamName, model: MODEL })).toThrow("TOURNAMENT_MATCH_MODEL_MISMATCH");
    // The worker binds the match to the V2 run only on the run's model.
    const run = AnyTournamentRunSchema.parse(v2Run()) as AnyTournamentRun;
    const setup = { format: "T20", gameId: String(session.setup.gameId), matchId: String(session.setup.matchId), seed: String(session.setup.seed), teamIds: session.setup.teams.map((t) => t.teamId), groundId: session.setup.ground.groundId };
    const lookup = () => competition;
    expect(findTournamentBinding({ ...setup, modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH }, [run], lookup, () => null)?.fixtureId).toBe(fixture.fixtureId);
    expect(findTournamentBinding({ ...setup, modelId: "synthetic-alpha-01", modelHash: ARCHIVE_PINS.modelHash }, [run], lookup, () => null)).toBeNull();
    expect(findTournamentBinding(setup, [run], lookup, () => null)).toBeNull();
    // Its single-match export is the existing gameplay-model archive (V6), and reads back on its model.
    const archive = await createPortableArchive(session, summaryFor(session), t20ArchivePinsFor(session.setup.versions), "2026-11-30T00:00:00.000Z", null, null, null, null);
    const read = await readPortableArchive(archive, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
    expect(read.manifest.pins.model).toBe(GAMEPLAY_T20_MODEL_ID);
  }, 60_000);

  it("on a tour's generated roster: roster set-up V3 on calibrated-t20-03, exported as V7", async () => {
    const competition = tourCompetition(FIXTURE_TOUR);
    const fixture = viewTournament(competition, []).next!;
    const roster = generatedRunRoster(world, { tour: FIXTURE_TOUR });
    const simulated = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition, tour: FIXTURE_TOUR, runId: "run-tour-v2", runSeed: "tour-v2", results: [], model: MODEL });
    const synthetic = playGeneratedFixture({ world, pack: roster.pack, squads: roster.squads, competition, fixture, runId: "run-tour-v2", runSeed: "tour-v2", teamName: fixtureTeamName });
    expect(simulated.lastEventHash).not.toBe(synthetic.lastEventHash);
    const session = playAsUser(competition, fixture, "run-tour-v2", "tour-v2", MODEL, roster);
    expect((session.setup as unknown as { setupVersion: string }).setupVersion).toBe("LC_T20_ROSTER_SETUP_V3");
    expect(session.setup.versions.model).toBe(GAMEPLAY_T20_MODEL_ID);
    expect(session.executionManifest.engine).toBe("LC_T20_MATCH_ROSTER_V3");
    expectSameMatch(tournamentResultFromSession({ competition, fixture, runId: "run-tour-v2", runSeed: "tour-v2", session, superOverWinnerTeamId: null, teamName: fixtureTeamName, model: MODEL }), simulated, session);
    const v = session.setup.versions;
    const pins = { engine: session.executionManifest.engine, eventChain: session.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
    const archive = await createPortableArchive(session, summaryFor(session), pins, "2026-11-30T00:00:00.000Z", null, roster.pack, null, null);
    const read = await readPortableArchive(archive, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL");
  }, 60_000);

  it("on an auction's squads: the simulated fixture is on calibrated-t20-03", () => {
    let state = createAuction(world, FIXTURE_AUCTION_T20, "auction-v2", null);
    while (awaitingPlayer(world, state)) state = decideLot(world, state, { kind: "AUTO" });
    const squads = auctionSquads(world, state);
    const roster = generatedRunRoster(world, { runId: "run-auction-v2", squads });
    const fixture = viewTournament(FIXTURE_AUCTION_T20, []).next!;
    const simulated = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: FIXTURE_AUCTION_T20, squads, runId: "run-auction-v2", runSeed: "tour-v2", results: [], model: MODEL });
    const session = playAsUser(FIXTURE_AUCTION_T20, fixture, "run-auction-v2", "tour-v2", MODEL, roster);
    expect(session.setup.versions.model).toBe(GAMEPLAY_T20_MODEL_ID);
    expectSameMatch(tournamentResultFromSession({ competition: FIXTURE_AUCTION_T20, fixture, runId: "run-auction-v2", runSeed: "tour-v2", session, superOverWinnerTeamId: null, teamName: fixtureTeamName, model: MODEL }), simulated, session);
  }, 60_000);

  it("a tied knockout match between the world's clubs goes to super overs on calibrated-t20-03 (record V2)", () => {
    // Seed found by scripts/rollout/tournament-tie-seed-search.ts: the final of this run ties on calibrated-t20-03.
    const league = tieSearchLeague();
    const final = viewTournament(TIE_SEARCH_COMPETITION, league).next!;
    expect(final.stage).toBe("FINAL");
    const result = simulateNextTournamentFixture(world, worldBytes, worldManifest, { competition: TIE_SEARCH_COMPETITION, runId: "run-rollout5-tie", runSeed: "tour-tie-c03-62", results: league, model: MODEL });
    expect(result.resultKind).toBe("TIE");
    expect(result.superOverWinnerTeamId).not.toBeNull();
    const session = playAsUser(TIE_SEARCH_COMPETITION, final, "run-rollout5-tie", "tour-tie-c03-62", MODEL, null);
    let state = createT20SuperOver(session);
    expect(state.gameplayModel).toEqual(MODEL);
    const commands: SuperOverCommand[] = [];
    while (state.phase !== "COMPLETE") {
      const command = superOverAutopilotCommand(session, state)!;
      commands.push(command);
      state = executeSuperOverCommand(session, state, command);
    }
    expect(superOverRecord(state, commands).schemaId).toBe("LC_T20_SUPER_OVER_RECORD_V2");
    expect(state.winnerTeamId).toBe(result.superOverWinnerTeamId);
    expect(viewTournament(TIE_SEARCH_COMPETITION, [...league, result]).outcome).toMatchObject({ status: "CHAMPION", teamId: result.superOverWinnerTeamId });
  }, 60_000);
});
