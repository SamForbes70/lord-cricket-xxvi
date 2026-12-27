import {
  RosterOffscreenFixtureOutcomeSchema, RosterOffscreenFixtureOutcomeV3Schema, type RosterOffscreenFixtureOutcomeV3,
  RosterOffscreenFixtureOutcomeV4Schema, type RosterOffscreenFixtureOutcomeV4, RosterOffscreenFixtureOutcomeV5Schema, type RosterOffscreenFixtureOutcomeV5, type RosterCareerDayState, type RosterOffscreenFixtureOutcome,
  type RosterSeasonSchedule, type StagedRosterPack, type T20Command, type T20TeamSelection,
} from "@lcxxvi/contracts";
import { isBowlingCapable, T20_OFFSCREEN_FIXTURE_POLICY } from "@lcxxvi/data";
import { createStateHasher } from "./determinism.js";
import { conditionDeltaFromCompletedT20Session, supportedSelectionScore } from "./offscreen-fixture.js";
import { applyRosterMatchCondition, validateRosterCareerDayState } from "./roster-career-condition.js";
import { validateRosterSeasonSchedule } from "./roster-season-schedule.js";
import { createRosterT20Session, executeRosterT20Command, type RosterGameplayModel, type RosterT20Session } from "./roster-t20-match.js";
import { eventChainManifest, fixtureAutopilotStep, projectT20Scorecard, type T20Session } from "./t20-match.js";
import { fixtureAutopilotStepV2, selectSeasonXIV2 } from "./fixture-policy-v2.js";
import { fixtureAutopilotStepV3 } from "./fixture-policy-v3.js";

const hash = createStateHasher().hash;
export function validateRosterOffscreenFixtureOutcome(raw: unknown): RosterOffscreenFixtureOutcome {
  const outcome = RosterOffscreenFixtureOutcomeSchema.parse(raw);
  const { outcomeSha256, ...core } = outcome;
  if (hash(core) !== outcomeSha256 || hash(outcome.scorecard) !== outcome.scorecardSha256 || hash(outcome.conditionDelta) !== outcome.conditionDeltaSha256 ||
      outcome.engineManifest.engine !== "LC_T20_MATCH_ROSTER_V2" || outcome.scorecard.matchId !== outcome.matchId || outcome.conditionDelta.matchId !== outcome.matchId ||
      outcome.conditionDelta.matchDayDate !== outcome.matchDayDate || outcome.eventChain.executionManifestHash !== hash(outcome.engineManifest)) throw new Error("ROSTER_OFFSCREEN_OUTCOME_MISMATCH");
  return outcome;
}
export function selectRosterFixtureTeams(pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string): readonly [T20TeamSelection, T20TeamSelection] {
  const schedule = validateRosterSeasonSchedule(scheduleInput, pack);
  const state = validateRosterCareerDayState(stateInput, schedule, pack);
  const fixture = schedule.fixtures.find(item => item.fixtureId === fixtureId);
  if (!fixture || fixture.matchDayDate !== state.currentDate || state.appliedMatchConditions.some(item => item.matchId === fixture.matchId)) throw new Error("ROSTER_OFFSCREEN_FIXTURE_MISMATCH");
  const byId = new Map(pack.world.players.map(player => [player.playerId, player]));
  const condition = new Map(state.playerConditions.map(item => [item.playerId, item]));
  const readiness = new Map(state.playerReadiness.map(item => [item.playerId, item]));
  const select = (teamId: string): T20TeamSelection => {
    const team = pack.world.teams.find(item => item.teamId === teamId)!;
    const ranked = team.squadIds.map(id => {
      const player = byId.get(id)!;
      const c = condition.get(id)!;
      const r = readiness.get(id)!;
      return { player, fatigue: c.fatigueBp, score: supportedSelectionScore(player, { playerId: id, fatigueBp: c.fatigueBp, availability: "AVAILABLE", battingReadiness: r.batting, bowlingReadiness: r.bowling, fieldingReadiness: r.fielding }) };
    }).sort((a, b) => b.score - a.score || a.fatigue - b.fatigue || a.player.playerId.localeCompare(b.player.playerId));
    const keeper = ranked.find(item => item.player.role === "KEEPER");
    if (!keeper) throw new Error("ROSTER_OFFSCREEN_KEEPER_MISSING");
    const bowlers = ranked.filter(item => item.player.playerId !== keeper.player.playerId && isBowlingCapable(item.player)).slice(0, 5);
    if (bowlers.length !== 5) throw new Error("ROSTER_OFFSCREEN_BOWLERS_MISSING");
    const required = new Set([keeper.player.playerId, ...bowlers.map(item => item.player.playerId)]);
    const xi = ranked.filter(item => required.has(item.player.playerId));
    for (const item of ranked) if (xi.length < 11 && !required.has(item.player.playerId)) { xi.push(item); required.add(item.player.playerId); }
    xi.sort((a, b) => b.score - a.score || a.fatigue - b.fatigue || a.player.playerId.localeCompare(b.player.playerId));
    return { teamId, playerIds: xi.map(item => item.player.playerId), captainId: xi[0]!.player.playerId, keeperId: keeper.player.playerId };
  };
  return [select(fixture.homeTeamId), select(fixture.awayTeamId)];
}
/** The same fixture's teams under `LC_SEASON_XI_BASELINE_V2` (fixture-policy-v2.ts). Additive: V1 seasons keep `selectRosterFixtureTeams`. */
export function selectRosterFixtureTeamsV2(pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string): readonly [T20TeamSelection, T20TeamSelection] {
  const schedule = validateRosterSeasonSchedule(scheduleInput, pack);
  const state = validateRosterCareerDayState(stateInput, schedule, pack);
  const fixture = schedule.fixtures.find(item => item.fixtureId === fixtureId);
  if (!fixture || fixture.matchDayDate !== state.currentDate || state.appliedMatchConditions.some(item => item.matchId === fixture.matchId)) throw new Error("ROSTER_OFFSCREEN_FIXTURE_MISMATCH");
  const byId = new Map(pack.world.players.map(player => [player.playerId, player]));
  const condition = new Map(state.playerConditions.map(item => [item.playerId, item]));
  const readiness = new Map(state.playerReadiness.map(item => [item.playerId, item]));
  const select = (teamId: string): T20TeamSelection => {
    const team = pack.world.teams.find(item => item.teamId === teamId)!;
    return selectSeasonXIV2(teamId, team.squadIds.map(id => ({
      player: byId.get(id)!,
      condition: { fatigueBp: condition.get(id)!.fatigueBp, availability: "AVAILABLE" as const, battingReadiness: readiness.get(id)!.batting, bowlingReadiness: readiness.get(id)!.bowling },
    })));
  };
  return [select(fixture.homeTeamId), select(fixture.awayTeamId)];
}
export function simulateRosterOffscreenFixture(pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string): { outcome: RosterOffscreenFixtureOutcome; session: RosterT20Session; careerState: RosterCareerDayState } {
  const schedule = validateRosterSeasonSchedule(scheduleInput, pack);
  const before = validateRosterCareerDayState(stateInput, schedule, pack);
  const fixture = schedule.fixtures.find(item => item.fixtureId === fixtureId);
  if (!fixture) throw new Error("ROSTER_OFFSCREEN_UNKNOWN_FIXTURE");
  const selectedTeams = selectRosterFixtureTeams(pack, schedule, before, fixtureId);
  let session = createRosterT20Session(pack, { gameId: schedule.request.gameId, matchId: fixture.matchId, seed: fixture.matchSeed, format: "T20", selection: { groundId: fixture.groundId, teams: selectedTeams } });
  for (let steps = 0; session.core.phase !== "COMPLETE"; steps++) {
    if (steps >= 1400) throw new Error("ROSTER_OFFSCREEN_COMMAND_LIMIT");
    session = executeRosterT20Command(session, fixtureAutopilotStep(session as unknown as T20Session)).session;
  }
  const baseline = session as unknown as T20Session;
  const scorecard = projectT20Scorecard(baseline);
  const conditionDelta = conditionDeltaFromCompletedT20Session({ seasonId: schedule.request.seasonId, fixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, session: baseline });
  const careerState = applyRosterMatchCondition(before, conditionDelta, schedule, pack);
  const core = { executionVersion: "LC_T20_ROSTER_OFFSCREEN_FIXTURE_V2" as const, policyVersion: "LC_T20_ROSTER_OFFSCREEN_POLICY_V2" as const,
    fixtureId, matchId: fixture.matchId, roundNumber: fixture.roundNumber, roundFixtureIndex: fixture.roundFixtureIndex,
    matchDayDate: fixture.matchDayDate, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, groundId: fixture.groundId,
    scheduleSha256: schedule.scheduleSha256, matchSeedHash: hash({ matchSeed: fixture.matchSeed }), careerRevisionBefore: before.revision,
    careerRevisionAfter: careerState.revision, careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
    selectionPolicyId: T20_OFFSCREEN_FIXTURE_POLICY.selectionPolicyId, captainPolicyId: T20_OFFSCREEN_FIXTURE_POLICY.captainPolicyId,
    conditionDeltaPolicyId: T20_OFFSCREEN_FIXTURE_POLICY.conditionDeltaPolicyId, selectedTeams, eventChain: eventChainManifest(baseline),
    eventLogSha256: hash(session.events), commandLogSha256: hash(session.commands), scorecard, scorecardSha256: hash(scorecard),
    conditionDelta, conditionDeltaSha256: hash(conditionDelta), engineManifest: session.executionManifest };
  return { outcome: validateRosterOffscreenFixtureOutcome({ ...core, outcomeSha256: hash(core) }), session, careerState };
}

/** Checks a policy V2 roster off-screen outcome as `validateRosterOffscreenFixtureOutcome` checks a V1 one. */
export function validateRosterOffscreenFixtureOutcomeV3(raw: unknown): RosterOffscreenFixtureOutcomeV3 {
  const outcome = RosterOffscreenFixtureOutcomeV3Schema.parse(raw);
  const { outcomeSha256, ...core } = outcome;
  if (hash(core) !== outcomeSha256 || hash(outcome.scorecard) !== outcome.scorecardSha256 || hash(outcome.conditionDelta) !== outcome.conditionDeltaSha256 ||
      outcome.engineManifest.engine !== "LC_T20_MATCH_ROSTER_V2" || outcome.scorecard.matchId !== outcome.matchId || outcome.conditionDelta.matchId !== outcome.matchId ||
      outcome.conditionDelta.matchDayDate !== outcome.matchDayDate || outcome.eventChain.executionManifestHash !== hash(outcome.engineManifest)) throw new Error("ROSTER_OFFSCREEN_OUTCOME_MISMATCH");
  return outcome;
}

/**
 * One roster off-screen fixture under career fixture policy V2 (lifecycle season state V2 only):
 * `selectRosterFixtureTeamsV2` and `fixtureAutopilotStepV2` on the same roster engine, seed and condition rules.
 */
export function simulateRosterOffscreenFixtureV2(pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string): { outcome: RosterOffscreenFixtureOutcomeV3; session: RosterT20Session; careerState: RosterCareerDayState } {
  const schedule = validateRosterSeasonSchedule(scheduleInput, pack);
  const before = validateRosterCareerDayState(stateInput, schedule, pack);
  const fixture = schedule.fixtures.find(item => item.fixtureId === fixtureId);
  if (!fixture) throw new Error("ROSTER_OFFSCREEN_UNKNOWN_FIXTURE");
  const selectedTeams = selectRosterFixtureTeamsV2(pack, schedule, before, fixtureId);
  let session = createRosterT20Session(pack, { gameId: schedule.request.gameId, matchId: fixture.matchId, seed: fixture.matchSeed, format: "T20", selection: { groundId: fixture.groundId, teams: selectedTeams } });
  for (let steps = 0; session.core.phase !== "COMPLETE"; steps++) {
    if (steps >= 1400) throw new Error("ROSTER_OFFSCREEN_COMMAND_LIMIT");
    session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as unknown as T20Session)).session;
  }
  const baseline = session as unknown as T20Session;
  const scorecard = projectT20Scorecard(baseline);
  const conditionDelta = conditionDeltaFromCompletedT20Session({ seasonId: schedule.request.seasonId, fixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, session: baseline });
  const careerState = applyRosterMatchCondition(before, conditionDelta, schedule, pack);
  const core = { executionVersion: "LC_T20_ROSTER_OFFSCREEN_FIXTURE_V3" as const, policyVersion: "LC_T20_ROSTER_OFFSCREEN_POLICY_V3" as const,
    fixtureId, matchId: fixture.matchId, roundNumber: fixture.roundNumber, roundFixtureIndex: fixture.roundFixtureIndex,
    matchDayDate: fixture.matchDayDate, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, groundId: fixture.groundId,
    scheduleSha256: schedule.scheduleSha256, matchSeedHash: hash({ matchSeed: fixture.matchSeed }), careerRevisionBefore: before.revision,
    careerRevisionAfter: careerState.revision, careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
    selectionPolicyId: "LC_SEASON_XI_BASELINE_V2" as const, captainPolicyId: "LC_FIXTURE_CAPTAIN_V2" as const,
    conditionDeltaPolicyId: T20_OFFSCREEN_FIXTURE_POLICY.conditionDeltaPolicyId, selectedTeams, eventChain: eventChainManifest(baseline),
    eventLogSha256: hash(session.events), commandLogSha256: hash(session.commands), scorecard, scorecardSha256: hash(scorecard),
    conditionDelta, conditionDeltaSha256: hash(conditionDelta), engineManifest: session.executionManifest };
  return { outcome: validateRosterOffscreenFixtureOutcomeV3({ ...core, outcomeSha256: hash(core) }), session, careerState };
}

function checkModelOutcome<O extends RosterOffscreenFixtureOutcomeV4 | RosterOffscreenFixtureOutcomeV5>(outcome: O): O {
  const { outcomeSha256, ...core } = outcome;
  if (hash(core) !== outcomeSha256 || hash(outcome.scorecard) !== outcome.scorecardSha256 || hash(outcome.conditionDelta) !== outcome.conditionDeltaSha256 ||
      outcome.engineManifest.engine !== "LC_T20_MATCH_ROSTER_V3" || outcome.engineManifest.modelHash !== outcome.modelHash ||
      outcome.scorecard.matchId !== outcome.matchId || outcome.conditionDelta.matchId !== outcome.matchId ||
      outcome.conditionDelta.matchDayDate !== outcome.matchDayDate || outcome.eventChain.executionManifestHash !== hash(outcome.engineManifest)) throw new Error("ROSTER_OFFSCREEN_OUTCOME_MISMATCH");
  return outcome;
}
/** Checks a gameplay-model roster off-screen outcome (lifecycle season state V3) as the V3 check does, plus its model. */
export function validateRosterOffscreenFixtureOutcomeV4(raw: unknown): RosterOffscreenFixtureOutcomeV4 {
  return checkModelOutcome(RosterOffscreenFixtureOutcomeV4Schema.parse(raw));
}
/** Checks a fixture captain V3 roster off-screen outcome (lifecycle season state V4) as the V4 check does. */
export function validateRosterOffscreenFixtureOutcomeV5(raw: unknown): RosterOffscreenFixtureOutcomeV5 {
  return checkModelOutcome(RosterOffscreenFixtureOutcomeV5Schema.parse(raw));
}

/** One roster off-screen fixture on a season's gameplay model, captained by `step`; the caller names the policy versions. */
function playModelFixture<Ids extends { executionVersion: string; policyVersion: string; captainPolicyId: string }>(
  pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string, model: RosterGameplayModel,
  step: (session: T20Session) => T20Command, ids: Ids,
) {
  const schedule = validateRosterSeasonSchedule(scheduleInput, pack);
  const before = validateRosterCareerDayState(stateInput, schedule, pack);
  const fixture = schedule.fixtures.find(item => item.fixtureId === fixtureId);
  if (!fixture) throw new Error("ROSTER_OFFSCREEN_UNKNOWN_FIXTURE");
  const selectedTeams = selectRosterFixtureTeamsV2(pack, schedule, before, fixtureId);
  let session = createRosterT20Session(pack, { gameId: schedule.request.gameId, matchId: fixture.matchId, seed: fixture.matchSeed, format: "T20", selection: { groundId: fixture.groundId, teams: selectedTeams } }, model);
  for (let steps = 0; session.core.phase !== "COMPLETE"; steps++) {
    if (steps >= 1400) throw new Error("ROSTER_OFFSCREEN_COMMAND_LIMIT");
    session = executeRosterT20Command(session, step(session as unknown as T20Session)).session;
  }
  const baseline = session as unknown as T20Session;
  const scorecard = projectT20Scorecard(baseline);
  const conditionDelta = conditionDeltaFromCompletedT20Session({ seasonId: schedule.request.seasonId, fixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, session: baseline });
  const careerState = applyRosterMatchCondition(before, conditionDelta, schedule, pack);
  const core = { ...ids,
    fixtureId, matchId: fixture.matchId, roundNumber: fixture.roundNumber, roundFixtureIndex: fixture.roundFixtureIndex,
    matchDayDate: fixture.matchDayDate, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, groundId: fixture.groundId,
    scheduleSha256: schedule.scheduleSha256, matchSeedHash: hash({ matchSeed: fixture.matchSeed }), careerRevisionBefore: before.revision,
    careerRevisionAfter: careerState.revision, careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
    selectionPolicyId: "LC_SEASON_XI_BASELINE_V2" as const,
    conditionDeltaPolicyId: T20_OFFSCREEN_FIXTURE_POLICY.conditionDeltaPolicyId, selectedTeams, eventChain: eventChainManifest(baseline),
    eventLogSha256: hash(session.events), commandLogSha256: hash(session.commands), scorecard, scorecardSha256: hash(scorecard),
    conditionDelta, conditionDeltaSha256: hash(conditionDelta), modelId: session.setup.versions.model, modelHash: session.setup.versions.modelHash,
    engineManifest: session.executionManifest };
  return { outcome: { ...core, outcomeSha256: hash(core) }, session, careerState };
}

/**
 * One roster off-screen fixture in a lifecycle season state V3 (rollout step 3,
 * docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): career fixture policy V2 (`selectRosterFixtureTeamsV2`,
 * `fixtureAutopilotStepV2`) exactly as `simulateRosterOffscreenFixtureV2`, but the match is an
 * `LC_T20_ROSTER_SETUP_V3` match on the season's gameplay model. Same seed, rules and condition rules.
 */
export function simulateRosterOffscreenFixtureV4(pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string, model: RosterGameplayModel): { outcome: RosterOffscreenFixtureOutcomeV4; session: RosterT20Session; careerState: RosterCareerDayState } {
  const { outcome, session, careerState } = playModelFixture(pack, scheduleInput, stateInput, fixtureId, model, fixtureAutopilotStepV2, {
    executionVersion: "LC_T20_ROSTER_OFFSCREEN_FIXTURE_V4", policyVersion: "LC_T20_ROSTER_OFFSCREEN_POLICY_V4", captainPolicyId: "LC_FIXTURE_CAPTAIN_V2" });
  return { outcome: validateRosterOffscreenFixtureOutcomeV4(outcome), session, careerState };
}

/**
 * One roster off-screen fixture in a lifecycle season state V4 (owner item 283,
 * docs/pavilion/step12/T20_CAREER_TEMPO.md): the V4 simulation with the same elevens, seed and model, captained by
 * `fixtureAutopilotStepV3`.
 */
export function simulateRosterOffscreenFixtureV5(pack: StagedRosterPack, scheduleInput: RosterSeasonSchedule, stateInput: RosterCareerDayState, fixtureId: string, model: RosterGameplayModel): { outcome: RosterOffscreenFixtureOutcomeV5; session: RosterT20Session; careerState: RosterCareerDayState } {
  const { outcome, session, careerState } = playModelFixture(pack, scheduleInput, stateInput, fixtureId, model, fixtureAutopilotStepV3, {
    executionVersion: "LC_T20_ROSTER_OFFSCREEN_FIXTURE_V5", policyVersion: "LC_T20_ROSTER_OFFSCREEN_POLICY_V5", captainPolicyId: "LC_FIXTURE_CAPTAIN_V3" });
  return { outcome: validateRosterOffscreenFixtureOutcomeV5(outcome), session, careerState };
}
