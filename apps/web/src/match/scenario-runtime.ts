import { SCENARIO_CHALLENGE_V2_SCHEMA_ID, SCENARIO_CHALLENGE_V3_SCHEMA_ID, type ScenarioChallenge, type ScenarioCheckpoint } from "@lcxxvi/contracts";
import {
  executeODICommand,
  executeRed5Command,
  executeT20Command,
  fixtureAutopilotStep,
  GAMEPLAY_ODI_MODEL_ID,
  GAMEPLAY_T20_MODEL_ID,
  ODI_FIXTURE_CAPTAIN_V2_POLICY_ID,
  odiFixtureAutopilotStep,
  odiFixtureAutopilotStepV2,
  red5FixtureAutopilotStep,
  type ODISession,
  type Red5Session,
  type T20Session,
} from "@lcxxvi/simulation";
import { UI_VERSION, type Request, type Response, type Selection } from "./protocol.js";

/**
 * Stage 12 scenario start. Plays a fixed-seed match forward with the engine's own fixture autopilot (the same
 * deterministic step used for simulated career fixtures) until the challenge checkpoint, entirely in memory, then hands
 * the session back to the controller in one restore. The caller commits it once.
 */

type AnySession = T20Session | ODISession | Red5Session;
export type ScenarioController = {
  handle(request: Request): Response;
  snapshot(): AnySession | null;
  restore(raw: unknown): void;
  currentResponse(requestId: string, error?: string | null): Response;
};

/** Upper bound on autopilot commands before a checkpoint; a five-day match uses well under 1,000. */
export const SCENARIO_FAST_FORWARD_LIMIT = 4000;

type InningsView = { battingTeamId: string; legalBalls: number; runs: number; wickets: number; targetToWin: number | null };

function activeInnings(session: AnySession): InningsView | null {
  const ledger = session.core.innings[session.core.activeInningsIndex] as { innings: InningsView } | undefined;
  return ledger ? ledger.innings : null;
}

export function scenarioCheckpointReached(session: AnySession, checkpoint: Pick<ScenarioCheckpoint, "inningsIndex" | "legalBalls">): boolean {
  const innings = activeInnings(session);
  return (
    session.core.phase !== "COMPLETE" &&
    session.core.activeInningsIndex === checkpoint.inningsIndex &&
    innings !== null &&
    innings.legalBalls >= checkpoint.legalBalls
  );
}

/** The pinned description of a session at a checkpoint. */
export function describeScenarioCheckpoint(session: AnySession, inningsIndex: number, legalBalls: number): ScenarioCheckpoint {
  const innings = activeInnings(session);
  if (!innings) throw new Error("SCENARIO_CHECKPOINT_NO_INNINGS");
  return {
    inningsIndex,
    legalBalls,
    revision: session.revision,
    battingTeamId: innings.battingTeamId,
    runs: innings.runs,
    wickets: innings.wickets,
    targetToWin: innings.targetToWin ?? null,
  };
}

/**
 * The fixture autopilot that plays a challenge to its checkpoint. A one-day challenge on the one-day gameplay model
 * (`LC_SCENARIO_CHALLENGE_V3`, ADR 047) names the one-day autopilot V2, which goes with that model (ADR 046); every
 * other challenge uses the engines' fixture autopilot V1, exactly as before.
 */
export type ScenarioAutopilot = { odiAutopilotPolicyId?: typeof ODI_FIXTURE_CAPTAIN_V2_POLICY_ID };

function autopilotStep(session: AnySession, autopilot: ScenarioAutopilot): AnySession {
  if (session.setup.format === "T20") {
    const s = session as T20Session;
    return executeT20Command(s, fixtureAutopilotStep(s)).session;
  }
  if (session.setup.format === "ODI") {
    const s = session as ODISession;
    return executeODICommand(s, autopilot.odiAutopilotPolicyId === ODI_FIXTURE_CAPTAIN_V2_POLICY_ID ? odiFixtureAutopilotStepV2(s) : odiFixtureAutopilotStep(s)).session;
  }
  const s = session as Red5Session;
  return executeRed5Command(s, red5FixtureAutopilotStep(s)).session;
}

/** Plays a started session forward to the checkpoint. Throws if the match ends first or the limit is hit. */
export function playToScenarioCheckpoint(start: AnySession, checkpoint: Pick<ScenarioCheckpoint, "inningsIndex" | "legalBalls">, autopilot: ScenarioAutopilot = {}): AnySession {
  let session = start;
  for (let steps = 0; !scenarioCheckpointReached(session, checkpoint); steps += 1) {
    if (session.core.phase === "COMPLETE") throw new Error("SCENARIO_CHECKPOINT_UNREACHED");
    if (steps >= SCENARIO_FAST_FORWARD_LIMIT) throw new Error("SCENARIO_FAST_FORWARD_LIMIT");
    session = autopilotStep(session, autopilot);
  }
  return session;
}

/**
 * The eleven a curated scenario side fields. The scenario pack pins each challenge's checkpoint (score, batters at the
 * crease, overs left), and those were produced with the suggested eleven of the time: the keeper, the first six
 * bowling-capable players, then squad order. Pavilion P04 stage A changed the suggested eleven for new matches, so the
 * pack keeps its own rule here and its curated situations do not move. A new pack version may adopt the new eleven.
 */
export function scenarioPackEleven(team: { id: string; players: readonly { id: string; role: string; canBowl: boolean }[] }): Selection {
  const keeper = team.players.find((p) => p.role === "KEEPER");
  if (!keeper) throw new Error("SCENARIO_TEAM_HAS_NO_KEEPER");
  const bowlers = team.players.filter((p) => p.id !== keeper.id && p.canBowl).slice(0, 6);
  const xi = [keeper, ...bowlers, ...team.players.filter((p) => p !== keeper && !bowlers.includes(p))].slice(0, 11);
  return { teamId: team.id, playerIds: xi.map((p) => p.id), captainId: keeper.id, keeperId: keeper.id };
}

/**
 * Starts `challenge` on a controller that has no session and was created with `() => challenge.seed`.
 * Returns the controller's response at the checkpoint; the controller then holds the checkpoint session.
 */
export function startScenarioOnController(controller: ScenarioController, challenge: ScenarioChallenge, requestId: string): Response {
  if (controller.snapshot()) throw new Error("SCENARIO_CONTROLLER_BUSY");
  const catalog = controller.currentResponse(requestId).catalog;
  if (!catalog) throw new Error("SCENARIO_CATALOGUE_UNAVAILABLE");
  const pick = (teamId: string): Selection => {
    const team = catalog.teams.find((candidate) => candidate.id === teamId);
    if (!team) throw new Error("SCENARIO_TEAM_UNKNOWN");
    return scenarioPackEleven(team);
  };
  const selections: [Selection, Selection] = [pick(challenge.teamIds[0]), pick(challenge.teamIds[1])];
  // Rollout step 2: a V2 challenge is played on the gameplay model its checkpoint was produced on; V1 on synthetic-alpha-01.
  // ADR 047: a V3 (one-day) challenge on the one-day gameplay model, played to its checkpoint by the one-day autopilot V2.
  if (challenge.schemaId === SCENARIO_CHALLENGE_V2_SCHEMA_ID && challenge.modelId !== GAMEPLAY_T20_MODEL_ID) throw new Error("SCENARIO_MODEL_UNSUPPORTED");
  if (challenge.schemaId === SCENARIO_CHALLENGE_V3_SCHEMA_ID && (challenge.modelId !== GAMEPLAY_ODI_MODEL_ID || challenge.odiAutopilotPolicyId !== ODI_FIXTURE_CAPTAIN_V2_POLICY_ID))
    throw new Error("SCENARIO_MODEL_UNSUPPORTED");
  const model = challenge.schemaId === SCENARIO_CHALLENGE_V2_SCHEMA_ID ? GAMEPLAY_T20_MODEL_ID : challenge.schemaId === SCENARIO_CHALLENGE_V3_SCHEMA_ID ? GAMEPLAY_ODI_MODEL_ID : null;
  const started = controller.handle({
    version: UI_VERSION,
    requestId,
    expectedRevision: 0,
    type: "START",
    format: challenge.format,
    selections,
    groundId: challenge.groundId,
    ...(model ? { model } : {}),
    ...(model === GAMEPLAY_ODI_MODEL_ID ? { scenario: true } : {}),
  });
  if (started.error) throw new Error(started.error);
  const session = controller.snapshot();
  if (!session) throw new Error("SCENARIO_START_FAILED");
  const reached = playToScenarioCheckpoint(session, challenge.checkpoint, scenarioAutopilot(challenge));
  const described = describeScenarioCheckpoint(reached, challenge.checkpoint.inningsIndex, challenge.checkpoint.legalBalls);
  if (JSON.stringify(described) !== JSON.stringify(challenge.checkpoint)) throw new Error("SCENARIO_CHECKPOINT_MISMATCH");
  controller.restore(reached);
  return controller.currentResponse(requestId);
}

/** The autopilot a challenge is played to its checkpoint with: the one-day autopilot V2 for a V3 challenge (ADR 047). */
export function scenarioAutopilot(challenge: ScenarioChallenge): ScenarioAutopilot {
  return challenge.schemaId === SCENARIO_CHALLENGE_V3_SCHEMA_ID ? { odiAutopilotPolicyId: challenge.odiAutopilotPolicyId } : {};
}

/** The match result as the engines record it, reduced to what a scenario objective needs. */
export type ScenarioMatchResult = {
  kind: "WIN" | "TIE" | "DRAW" | "NO_RESULT";
  winnerTeamId: string | null;
  marginType: "RUNS" | "WICKETS" | "INNINGS" | null;
  marginRuns: number | null;
  marginWickets: number | null;
};

export function scenarioResultOf(session: AnySession): ScenarioMatchResult | null {
  const result = session.core.result as ScenarioMatchResult | null;
  if (session.core.phase !== "COMPLETE" || !result) return null;
  return {
    kind: result.kind,
    winnerTeamId: result.winnerTeamId ?? null,
    marginType: result.marginType ?? null,
    marginRuns: result.marginRuns ?? null,
    marginWickets: result.marginWickets ?? null,
  };
}
