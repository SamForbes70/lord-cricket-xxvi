import type { Competition, TournamentFixture, TournamentResult } from "@lcxxvi/contracts";
import {
  createT20SuperOver,
  executeODICommand,
  executeSuperOverCommand,
  executeT20Command,
  fixtureAutopilotStep,
  isOneDayGameplayModel,
  odiFixtureAutopilotStep,
  odiFixtureAutopilotStepV2,
  registeredModel,
  ODI_FIXTURE_CAPTAIN_V2_POLICY_ID,
  superOverAutopilotCommand,
  type ODISession,
  type T20Session,
} from "@lcxxvi/simulation";
import { createMatchController } from "../match/controller.js";
import { createODIMatchController } from "../match/controller-odi.js";
import { UI_VERSION, type Selection } from "../match/protocol.js";

/**
 * Stage 15: plays one tournament fixture on the authoritative engine. Each side fields the world's suggested XI; both
 * captains use the engines' fixture autopilot. The seed and match id are fixed per run and fixture, so a run replays
 * exactly. A tied semi-final or final goes to super overs (Stage 14 rules, autopilot choices).
 */
export function fixtureSeed(runSeed: string, fixtureId: string): string {
  return `${runSeed}:${fixtureId}`;
}

function overs(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

/** The fixed identity of a tournament fixture's match: the save id is `auto:${gameId}`. */
export function tournamentMatchIdentity(runId: string, matchNumber: number): { gameId: string; matchId: string } {
  return { gameId: `tour-${runId}-m${matchNumber}`.slice(0, 128), matchId: `tour-m${matchNumber}` };
}

/**
 * Rollout step 5 (ADR 038): the gameplay model a tournament run records (`tournamentRunGameplayModel`), or null for a
 * synthetic-alpha-01 run (V1). A T20 run's model is a T20 gameplay model (V2); a one-day run's is the one-day gameplay
 * model (V3, ADR 046).
 */
export type TournamentModel = { modelId: string; modelHash: string } | null;
/**
 * ADR 046: the one-day autopilot a run's computer-run matches use (`tournamentRunOdiAutopilot`): the one-day autopilot
 * V2 for a V3 run, or null for every other run (the fixture autopilot V1, as before).
 */
export type TournamentOdiAutopilot = typeof ODI_FIXTURE_CAPTAIN_V2_POLICY_ID | null;

/** True when `model` may play a match of this format: null always; a T20 gameplay model for T20; the one-day one for ODI. */
export function tournamentModelFitsFormat(model: TournamentModel, format: "T20" | "ODI"): boolean {
  if (model === null) return true;
  const entry = registeredModel(model.modelId, model.modelHash);
  if (!entry || entry.modelId === "synthetic-alpha-01") return false;
  return format === "T20" ? entry.gameplay : isOneDayGameplayModel(entry);
}

/**
 * ADR 046: a one-day run on the one-day gameplay model plays its computer-run matches with the one-day autopilot V2,
 * and only such a run does: model and autopilot are recorded together, so neither comes without the other.
 */
export function checkedOdiAutopilot(format: "T20" | "ODI", model: TournamentModel, odiAutopilot: TournamentOdiAutopilot | undefined): TournamentOdiAutopilot {
  const autopilot = odiAutopilot ?? null;
  if (format === "ODI" && model !== null ? autopilot !== ODI_FIXTURE_CAPTAIN_V2_POLICY_ID : autopilot !== null) throw new Error("TOURNAMENT_AUTOPILOT_UNSUPPORTED");
  return autopilot;
}

/** One step of the computer's captain for a one-day match: V2 for a V3 run, V1 otherwise. */
export function tournamentOdiAutopilotStep(autopilot: TournamentOdiAutopilot): (s: ODISession) => ReturnType<typeof odiFixtureAutopilotStep> {
  return autopilot === ODI_FIXTURE_CAPTAIN_V2_POLICY_ID ? odiFixtureAutopilotStepV2 : odiFixtureAutopilotStep;
}

/** True when a session is on the run's model: null means synthetic-alpha-01. */
export function sessionOnTournamentModel(session: { setup: { versions: { model: string; modelHash: string } } }, model: TournamentModel): boolean {
  const v = session.setup.versions;
  return model === null ? v.model === "synthetic-alpha-01" : v.model === model.modelId && v.modelHash === model.modelHash;
}

/** True when a tied match at this stage must be settled by super overs. */
export function isKnockoutStage(stage: TournamentFixture["stage"]): boolean {
  return stage === "SEMI_FINAL" || stage === "FINAL";
}

/**
 * Checks that a completed session really is this fixture's match (seed, match and game id, teams, ground) and turns
 * it into a result. Used for simulated matches and for matches the player played on the match screen.
 */
export function tournamentResultFromSession(input: {
  competition: Competition;
  fixture: TournamentFixture;
  runId: string;
  runSeed: string;
  session: T20Session | ODISession;
  superOverWinnerTeamId: string | null;
  teamName: (teamId: string) => string;
  /** The run's model (absent or null: synthetic-alpha-01). A match on any other model is refused. */
  model?: TournamentModel;
}): TournamentResult {
  const { fixture, session } = input;
  const identity = tournamentMatchIdentity(input.runId, fixture.matchNumber);
  const teams = session.setup.teams.map((t) => t.teamId);
  if (
    session.setup.format !== input.competition.format ||
    session.setup.seed !== fixtureSeed(input.runSeed, fixture.fixtureId) ||
    session.setup.matchId !== identity.matchId ||
    session.setup.gameId !== identity.gameId ||
    teams[0] !== fixture.homeTeamId ||
    teams[1] !== fixture.awayTeamId ||
    session.setup.ground.groundId !== fixture.groundId
  )
    throw new Error("TOURNAMENT_MATCH_MISMATCH");
  if (!sessionOnTournamentModel(session, input.model ?? null)) throw new Error("TOURNAMENT_MATCH_MODEL_MISMATCH");
  if (session.core.phase !== "COMPLETE" || !session.core.result) throw new Error("TOURNAMENT_MATCH_NOT_COMPLETE");
  const result = session.core.result;
  if (result.kind !== "WIN" && result.kind !== "TIE") throw new Error("TOURNAMENT_RESULT_UNSUPPORTED");
  const inningsOf = (teamId: string) => session.core.innings.find((l) => l.innings.battingTeamId === teamId)!.innings;
  const home = inningsOf(fixture.homeTeamId);
  const away = inningsOf(fixture.awayTeamId);
  const superOverWinnerTeamId = result.kind === "TIE" && isKnockoutStage(fixture.stage) ? input.superOverWinnerTeamId : null;
  const score = (teamId: string, i: { runs: number; wickets: number; legalBalls: number }) =>
    `${input.teamName(teamId)} ${i.runs}/${i.wickets} (${overs(i.legalBalls)})`;
  const margin =
    result.kind === "WIN"
      ? result.marginType === "WICKETS"
        ? `by ${result.marginWickets} wicket${result.marginWickets === 1 ? "" : "s"}`
        : `by ${result.marginRuns} run${result.marginRuns === 1 ? "" : "s"}`
      : "";
  const headline =
    result.kind === "WIN"
      ? `${input.teamName(result.winnerTeamId)} won ${margin}`
      : superOverWinnerTeamId
        ? `Tied; ${input.teamName(superOverWinnerTeamId)} won the super over`
        : "Tied";
  return {
    fixtureId: fixture.fixtureId,
    homeTeamId: fixture.homeTeamId,
    awayTeamId: fixture.awayTeamId,
    resultKind: result.kind,
    winnerTeamId: result.kind === "WIN" ? result.winnerTeamId : null,
    superOverWinnerTeamId,
    homeRuns: home.runs,
    homeWickets: home.wickets,
    homeLegalBalls: home.legalBalls,
    awayRuns: away.runs,
    awayWickets: away.wickets,
    awayLegalBalls: away.legalBalls,
    resultText: `${headline}. ${score(fixture.homeTeamId, home)}; ${score(fixture.awayTeamId, away)}.`.slice(0, 160),
    lastEventHash: session.lastEventHash,
  };
}

/**
 * Simulates one fixture with both captains on the fixture autopilot (and super overs for a tied knockout match). A run
 * on a gameplay model (`model`) plays the match, and any super overs, on that model; a one-day run on the one-day model
 * (ADR 046) also plays both sides with the one-day autopilot V2 (`odiAutopilot`).
 */
export function playTournamentFixture(input: {
  competition: Competition;
  fixture: TournamentFixture;
  runId: string;
  runSeed: string;
  worldBytes: Uint8Array;
  worldManifest: unknown;
  teamName: (teamId: string) => string;
  model?: TournamentModel;
  odiAutopilot?: TournamentOdiAutopilot;
}): TournamentResult {
  const { competition, fixture } = input;
  const model = input.model ?? null;
  if (!tournamentModelFitsFormat(model, competition.format)) throw new Error("TOURNAMENT_MODEL_UNSUPPORTED");
  const odiStep = tournamentOdiAutopilotStep(checkedOdiAutopilot(competition.format, model, input.odiAutopilot));
  const seed = fixtureSeed(input.runSeed, fixture.fixtureId);
  const identity = () => tournamentMatchIdentity(input.runId, fixture.matchNumber);
  const ctl =
    competition.format === "T20"
      ? createMatchController(input.worldBytes, input.worldManifest, () => seed, identity, model ? { tournamentModel: model } : {})
      : createODIMatchController(input.worldBytes, input.worldManifest, () => seed, identity, model ? { tournamentModel: model } : {});
  const catalog = ctl.currentResponse("ui-0").catalog;
  if (!catalog) throw new Error("TOURNAMENT_CATALOGUE_UNAVAILABLE");
  const pick = (teamId: string): Selection => {
    const team = catalog.teams.find((t) => t.id === teamId);
    if (!team) throw new Error("TOURNAMENT_TEAM_UNKNOWN");
    return team.suggested;
  };
  const started = ctl.handle({
    version: UI_VERSION,
    requestId: "ui-1",
    expectedRevision: 0,
    type: "START",
    format: competition.format,
    selections: [pick(fixture.homeTeamId), pick(fixture.awayTeamId)],
    groundId: fixture.groundId,
  });
  if (started.error) throw new Error(started.error);
  let session = ctl.snapshot() as T20Session | ODISession;
  while (session.core.phase !== "COMPLETE") {
    session =
      session.setup.format === "T20"
        ? executeT20Command(session as T20Session, fixtureAutopilotStep(session as T20Session)).session
        : executeODICommand(session as ODISession, odiStep(session as ODISession)).session;
  }
  let superOverWinnerTeamId: string | null = null;
  if (session.core.result?.kind === "TIE" && isKnockoutStage(fixture.stage)) {
    let state = createT20SuperOver(session);
    while (state.phase !== "COMPLETE") state = executeSuperOverCommand(session, state, superOverAutopilotCommand(session, state)!);
    superOverWinnerTeamId = state.winnerTeamId;
  }
  return tournamentResultFromSession({ ...input, session, superOverWinnerTeamId, model });
}
