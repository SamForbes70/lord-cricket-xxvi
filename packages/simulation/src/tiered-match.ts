import {
  CAREER_MATCH_DIGEST_VERSION, canonicalJson, type CareerMatchDigest, type ManualUnavailability, type SeasonFixture,
  type Player, type StagedRosterPack, type T20TeamSelection, type WorldPack,
} from "@lcxxvi/contracts";
import {
  INTERNATIONAL_MATCH_COMPLETION_VERSION, SEASON_XI_MORALE_V3_POLICY_ID, T20InternationalMatchCompletionSchema, TIER_USER_XI_V2_POLICY_ID, T20TierMatchCompletionSchema, T20TierMatchCompletionV2Schema,
  T20TierMatchCompletionV4Schema, TIER_MATCH_COMPLETION_V2_VERSION, TIER_MATCH_COMPLETION_V4_VERSION, TIER_MATCH_COMPLETION_VERSION,
  type InternationalCallUpEntry, type InternationalFixture, type InternationalFixtureV2, type AnyInternationalT20Calendar, type AnyNationPack,
  type T20InternationalMatchCompletion, type T20TierMatchCompletion, type TieredCareerDayState, type TierId, type TierSeasonSchedule,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable, RULE_MANIFESTS, SYNTHETIC_ALPHA_PACK, T20_OFFSCREEN_FIXTURE_POLICY } from "@lcxxvi/data";
import { createStateHasher } from "./determinism.js";
import { conditionDeltaFromCompletedT20Session } from "./offscreen-fixture.js";
import { fixtureAutopilotStepV2, selectSeasonXIV2 } from "./fixture-policy-v2.js";
import { fixtureAutopilotStepV3 } from "./fixture-policy-v3.js";
import { createStagedRosterPack } from "./roster-import.js";
import {
  createRosterT20Session, executeRosterT20Command, rehydrateRosterT20Session, rosterSetupGameplayModel, type RosterGameplayModel, type RosterT20Session,
} from "./roster-t20-match.js";
import { rehydrateRosterT20ReviewSession } from "./roster-t20-review-match.js";
import { projectT20Scorecard, type T20Session } from "./t20-match.js";
import { applyTieredMatchCondition } from "./tiered-career-condition.js";
import { unavailablePlayerIds } from "./tiered-call-ups.js";
import {
  conditionDeltaByBallsBowled, playTieredReviewsMatch, TIERED_BALLS_BOWLED_POLICY_ID, TIERED_REVIEW_CAPTAIN_POLICY_ID, tieredBallLimits, tieredMatchEventChain, tieredMatchView,
  type TieredMatchSession, type TieredReviewPlay,
} from "./tiered-reviews-match.js";
import { selectSeasonXIV3, type TieredSelectionMorale } from "./tiered-morale.js";
import { SEASON_XI_POSITIONS_V4_POLICY_ID, selectSeasonXIV4, type TieredSelectionPositions } from "./tiered-selection-v4.js";
import { matchStartingTiredness } from "./tiered-recent-work.js";

/**
 * Plan step 5, stage 3 part A: computer-run tier fixtures and internationals (design sections 5, 6.6 and 8.2).
 *
 * Both are played exactly as a computer-run career fixture of a lifecycle season state V3 is
 * (`simulateRosterOffscreenFixtureV4`): a roster T20 match on the season's gameplay model, elevens by career fixture
 * policy V2 (`selectSeasonXIV2`) and bowling by `LC_FIXTURE_CAPTAIN_V2` (`fixtureAutopilotStepV2`), the fixture's seed,
 * and the match's fatigue applied to the season's condition state. The differences:
 *
 * - A club eleven leaves out players unavailable on the match day under the combined list (manual entries and call-ups).
 * - An international is played on the window's national roster pack: the season roster pack's player records, unchanged,
 *   in eight national sides of the named squads (the roster engine needs each eleven to be a squad of the pack).
 *
 * The outcome records here are in-memory only (stage 3 part A persists nothing); their hash is the completion's
 * `sourceCompletionSha256`. The match digest (`LC_CAREER_MATCH_DIGEST_V1`) is written when the match is simulated, so
 * a match that will not keep its ball-by-ball archive (the archive keep rule, design section 8.2) keeps its fielding
 * credits and crease order.
 */
const hash = createStateHasher().hash;
const ALLOWED_RULES = RULE_MANIFESTS.map((rule) => rule.rulesId);
const ALLOWED_VARIATIONS = SYNTHETIC_ALPHA_PACK.manifest.variationIds;
export const TIER_OFFSCREEN_FIXTURE_EXECUTION_VERSION = "LC_T20_TIER_OFFSCREEN_FIXTURE_V1" as const;
export const INTERNATIONAL_OFFSCREEN_FIXTURE_EXECUTION_VERSION = "LC_T20_INTERNATIONAL_OFFSCREEN_FIXTURE_V1" as const;
export const MATCH_COMMAND_LIMIT = 1400;

function assertMatch(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_MATCH_${code}`);
}

/** The captain of a world state V24 career's internationals; absent, `LC_FIXTURE_CAPTAIN_V2`. */
export type TieredInternationalCaptain = "LC_FIXTURE_CAPTAIN_V3";
/** The captain of a world state V26 career's club fixtures; absent, `LC_FIXTURE_CAPTAIN_V2`. */
export type TieredFixtureCaptain = TieredInternationalCaptain;

/** Plays a prepared roster session to the end under policy V2's autopilot, or the captain's given. */
function playToEnd(session: RosterT20Session, step: typeof fixtureAutopilotStepV2 = fixtureAutopilotStepV2): RosterT20Session {
  let s = session;
  for (let steps = 0; s.core.phase !== "COMPLETE"; steps += 1) {
    assertMatch(steps < MATCH_COMMAND_LIMIT, "COMMAND_LIMIT");
    s = executeRosterT20Command(s, step(s as unknown as T20Session)).session;
  }
  return s;
}

/** Plays one computer-run match: as every career before world state V27 does, or as a V27 career does where `reviews` is given. */
function playComputerMatch(pack: StagedRosterPack, request: Readonly<{ gameId: string; matchId: string; seed: string; groundId: string; teams: readonly [T20TeamSelection, T20TeamSelection] }>,
  model: RosterGameplayModel, captain: TieredFixtureCaptain | undefined, reviews: TieredReviewPlay | undefined): TieredMatchSession {
  if (reviews) {
    assertMatch(captain === "LC_FIXTURE_CAPTAIN_V3", "REVIEWS_NEED_CAPTAIN_V3");
    const session = playTieredReviewsMatch(pack, request, reviews);
    assertMatch(session.setup.versions.model === model.modelId && session.setup.versions.modelHash === model.modelHash, "REVIEWS_MODEL");
    return session;
  }
  return playToEnd(createRosterT20Session(pack, {
    gameId: request.gameId, matchId: request.matchId, seed: request.seed, format: "T20", selection: { groundId: request.groundId, teams: request.teams },
  }, model), captain ? fixtureAutopilotStepV3 : fixtureAutopilotStepV2);
}
/** What a match costs its players: the model's own tiredness, or by balls bowled in a world state V27 career (owner item 394). */
const conditionDeltaOf = (reviews: boolean) => (reviews ? conditionDeltaByBallsBowled : conditionDeltaFromCompletedT20Session);
/** What a V27 match's hashed outcome holds beside an older one's. */
const reviewsOutcome = (session: TieredMatchSession, moment: TieredReviewPlay["moment"]) =>
  ({ reviewCaptainPolicyId: TIERED_REVIEW_CAPTAIN_POLICY_ID, moment, ...tieredBallLimits(tieredMatchView(session)) });

/**
 * The match digest of a completed session, by exactly the rule `deriveCareerMatchDigest` (projections) applies to an
 * archive: crease order per innings from each delivery's striker and non-striker, and catches, stumpings and run outs
 * credited to the fielder's selected team. Tests check the two agree.
 */
export function matchDigestFromSession(fixtureId: string, session: Pick<TieredMatchSession, "events" | "setup">, selectedTeams: readonly T20TeamSelection[]): CareerMatchDigest {
  const order: [string[], string[]] = [[], []];
  const seen = [new Set<string>(), new Set<string>()];
  const teamOf = new Map<string, string>();
  for (const team of selectedTeams) for (const id of team.playerIds) teamOf.set(id, team.teamId);
  const fielding = new Map<string, { teamId: string; catches: number; stumpings: number; runOuts: number }>();
  for (const envelope of session.events) {
    if (envelope.type !== "DELIVERY_RECORDED") continue;
    const ev = (envelope.payload as { event: { inningsIndex: 0 | 1; strikerId: string; nonStrikerId: string; bowlingTeamId: string; dismissal: { kind: string; fielderId: string | null } | null } }).event;
    for (const id of [ev.strikerId, ev.nonStrikerId]) if (!seen[ev.inningsIndex]!.has(id)) { seen[ev.inningsIndex]!.add(id); order[ev.inningsIndex].push(id); }
    const d = ev.dismissal;
    if (d && d.fielderId) {
      const cur = fielding.get(d.fielderId) ?? { teamId: teamOf.get(d.fielderId) ?? ev.bowlingTeamId, catches: 0, stumpings: 0, runOuts: 0 };
      if (d.kind === "CAUGHT") cur.catches += 1;
      else if (d.kind === "STUMPED") cur.stumpings += 1;
      else if (d.kind === "RUN_OUT") cur.runOuts += 1;
      fielding.set(d.fielderId, cur);
    }
  }
  return {
    digestVersion: CAREER_MATCH_DIGEST_VERSION, fixtureId, groundId: session.setup.ground.groundId, creaseOrder: order,
    fielding: [...fielding.entries()].map(([playerId, f]) => ({ playerId, teamId: f.teamId, catches: f.catches, stumpings: f.stumpings, runOuts: f.runOuts }))
      .sort((a, b) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0)),
  };
}

/**
 * Policy V2's eleven for a side on a match day, leaving out unavailable players; throws below 11 available. Stage 8A:
 * with `morale` (a world state V15 career) it is `LC_SEASON_XI_MORALE_V3` (item 134) instead. With `positions` (a world
 * state V25 career with an abilities list) it is `LC_SEASON_XI_POSITIONS_V4`.
 * Who is tired never counts here (owner item 422).
 */
export function selectTieredEleven(input: Readonly<{
  teamId: string; squadIds: readonly string[]; pack: StagedRosterPack; careerState: TieredCareerDayState; unavailable: ReadonlySet<string>;
  morale?: TieredSelectionMorale | undefined; positions?: TieredSelectionPositions | undefined;
}>): { selection: T20TeamSelection; availableCount: number } {
  const byId = new Map(input.pack.world.players.map((p) => [p.playerId, p]));
  const fatigue = new Map(input.careerState.playerConditions.map((c) => [c.playerId, c.fatigueBp]));
  const readiness = new Map(input.careerState.playerReadiness.map((r) => [r.playerId, r]));
  const candidates = input.squadIds.map((id) => ({
    player: byId.get(id)!,
    condition: { fatigueBp: fatigue.get(id) ?? 0, availability: input.unavailable.has(id) ? "UNAVAILABLE" as const : "AVAILABLE" as const,
      battingReadiness: readiness.get(id)?.batting ?? 0, bowlingReadiness: readiness.get(id)?.bowling ?? 0 },
  }));
  const availableCount = candidates.filter((c) => c.condition.availability === "AVAILABLE").length;
  assertMatch(availableCount >= 11, `FEWER_THAN_ELEVEN_AVAILABLE:${input.teamId}`);
  if (input.positions) return { selection: selectSeasonXIV4(input.teamId, candidates, input.positions, input.morale), availableCount };
  return { selection: input.morale ? selectSeasonXIV3(input.teamId, candidates, input.morale) : selectSeasonXIV2(input.teamId, candidates), availableCount };
}

/**
 * Stage 4C: the eleven the user picked for a tier fixture. The user chooses which 11 available squad players play;
 * policy V2 (`selectSeasonXIV2`) run on exactly those 11 sets the batting order, the keeper and the captain, and
 * refuses an eleven without a keeper or with fewer than five bowling-capable players besides the keeper. A player
 * unavailable on the match day (international duty or a manual entry) cannot be picked.
 *
 * Items 230 to 234 (docs/pavilion/step5/TIER_BATTING_ORDER_STAGE1.md): with `order` the user set the batting order too.
 * `playerIds` is then that order, and `order` names a specialist keeper and a captain among the 11.
 */
export type TieredUserOrder = Pick<T20TeamSelection, "captainId" | "keeperId">;
export function tieredUserEleven(input: Readonly<{
  teamId: string; squadIds: readonly string[]; pack: StagedRosterPack; careerState: TieredCareerDayState; unavailable: ReadonlySet<string>; playerIds: readonly string[];
  morale?: TieredSelectionMorale | undefined; positions?: TieredSelectionPositions | undefined; order?: TieredUserOrder | undefined;
}>): T20TeamSelection {
  const picked = new Set(input.playerIds);
  assertMatch(picked.size === 11 && input.playerIds.length === 11, "USER_XI_NOT_ELEVEN");
  for (const id of picked) {
    assertMatch(input.squadIds.includes(id), `USER_XI_NOT_IN_SQUAD:${id}`);
    assertMatch(!input.unavailable.has(id), `USER_XI_PLAYER_UNAVAILABLE:${id}`);
  }
  const unpicked = new Set(input.squadIds.filter((id) => !picked.has(id)));
  let policy: T20TeamSelection;
  try {
    policy = selectTieredEleven({ ...input, unavailable: unpicked }).selection;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    throw new Error(message.includes("KEEPER") ? "TIERED_MATCH_USER_XI_NO_KEEPER" : message.includes("BOWLERS") ? "TIERED_MATCH_USER_XI_TOO_FEW_BOWLERS" : `TIERED_MATCH_USER_XI_INVALID:${message}`);
  }
  if (!input.order) return policy;
  const { captainId, keeperId } = input.order;
  assertMatch(picked.has(keeperId) && input.pack.world.players.some((p) => p.playerId === keeperId && p.role === "KEEPER"), "USER_XI_ORDER_KEEPER");
  assertMatch(picked.has(captainId), "USER_XI_ORDER_CAPTAIN");
  return { ...policy, playerIds: [...input.playerIds], captainId, keeperId };
}

/** Stage 4C: the setup of a user-played tier fixture: the policy eleven of the other side and the ids the match is played under. */
export function tierUserFixtureSetup(input: Readonly<{
  pack: StagedRosterPack; fixture: SeasonFixture; careerState: TieredCareerDayState; manualEntries: readonly ManualUnavailability[];
  callUpEntries: readonly InternationalCallUpEntry[]; managedTeamId: string; morale?: TieredSelectionMorale | undefined; positions?: TieredSelectionPositions | undefined;
}>): { unavailable: ReadonlySet<string>; squadIds: readonly string[]; opponent: T20TeamSelection; userIsHome: boolean } {
  const { pack, fixture } = input;
  const userIsHome = fixture.homeTeamId === input.managedTeamId;
  assertMatch(userIsHome || fixture.awayTeamId === input.managedTeamId, "USER_FIXTURE_NOT_MANAGED_CLUB");
  const unavailable = unavailablePlayerIds(fixture.matchDayDate, input.manualEntries, input.callUpEntries);
  const squad = (teamId: string) => pack.world.teams.find((t) => t.teamId === teamId)!.squadIds;
  const opponentId = userIsHome ? fixture.awayTeamId : fixture.homeTeamId;
  const opponent = selectTieredEleven({ teamId: opponentId, squadIds: squad(opponentId), pack, careerState: input.careerState, unavailable, morale: input.morale, positions: input.positions }).selection;
  return { unavailable, squadIds: squad(input.managedTeamId), opponent, userIsHome };
}

export const TIER_USER_FIXTURE_EXECUTION_VERSION = "LC_T20_TIER_USER_FIXTURE_V1" as const;
export const TIER_USER_XI_POLICY_ID = "LC_TIER_USER_XI_V1" as const;
export const TIER_USER_ORDER_POLICY_ID = "LC_TIER_USER_ORDER_V1" as const;

/** The policy label of the user's eleven in the hashed outcome: today's for the suggested order, its own for the user's. */
export function tierUserXiPolicyId(suggested: boolean, morale: boolean): string {
  return !suggested ? TIER_USER_ORDER_POLICY_ID : morale ? TIER_USER_XI_V2_POLICY_ID : TIER_USER_XI_POLICY_ID;
}

/** The policy label of a computer-picked club eleven in the hashed outcome. */
const clubXiPolicyId = (input: Readonly<{ morale?: TieredSelectionMorale | undefined; positions?: TieredSelectionPositions | undefined }>) =>
  input.positions ? SEASON_XI_POSITIONS_V4_POLICY_ID : input.morale ? SEASON_XI_MORALE_V3_POLICY_ID : "LC_SEASON_XI_BASELINE_V2";

export type TierFixtureResult = Readonly<{
  completion: T20TierMatchCompletion;
  careerState: TieredCareerDayState;
  digest: CareerMatchDigest;
  availableCounts: readonly [number, number];
  session: TieredMatchSession;
}>;

/** Seals a completion: V1 (computer) or V2 (user) as it says, or V4 with the innings' limits in a V27 career. */
function tierCompletion(reviews: boolean, session: TieredMatchSession, core: Readonly<Record<string, unknown>>): T20TierMatchCompletion {
  if (reviews) return T20TierMatchCompletionV4Schema.parse({ ...core, completionVersion: TIER_MATCH_COMPLETION_V4_VERSION, ...tieredBallLimits(tieredMatchView(session)) });
  return core.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION ? T20TierMatchCompletionV2Schema.parse(core) : T20TierMatchCompletionSchema.parse(core);
}

/** One computer-run tier fixture (club match). Stage 8A: with `morale`, the elevens are `LC_SEASON_XI_MORALE_V3`'s. */
export function simulateTierFixture(input: Readonly<{
  pack: StagedRosterPack; model: RosterGameplayModel; schedule: TierSeasonSchedule; tierId: TierId; fixture: SeasonFixture;
  careerState: TieredCareerDayState; manualEntries: readonly ManualUnavailability[]; callUpEntries: readonly InternationalCallUpEntry[];
  morale?: TieredSelectionMorale | undefined; positions?: TieredSelectionPositions | undefined; captain?: TieredFixtureCaptain | undefined;
  /** World state V27 only: the match's moment and who answers its reviews. */
  reviews?: TieredReviewPlay | undefined;
}>): TierFixtureResult {
  const { pack, schedule, fixture } = input;
  const before = input.careerState;
  assertMatch(fixture.matchDayDate === before.currentDate, "FIXTURE_NOT_TODAY");
  const unavailable = unavailablePlayerIds(fixture.matchDayDate, input.manualEntries, input.callUpEntries);
  const squad = (teamId: string) => pack.world.teams.find((t) => t.teamId === teamId)!.squadIds;
  const home = selectTieredEleven({ teamId: fixture.homeTeamId, squadIds: squad(fixture.homeTeamId), pack, careerState: before, unavailable, morale: input.morale, positions: input.positions });
  const away = selectTieredEleven({ teamId: fixture.awayTeamId, squadIds: squad(fixture.awayTeamId), pack, careerState: before, unavailable, morale: input.morale, positions: input.positions });
  const selectedTeams = [home.selection, away.selection] as const;
  const session = playComputerMatch(pack, { gameId: schedule.gameId, matchId: fixture.matchId, seed: fixture.matchSeed, groundId: fixture.groundId, teams: selectedTeams }, input.model, input.captain, input.reviews);
  const baseline = tieredMatchView(session);
  const scorecard = projectT20Scorecard(baseline);
  const conditionDelta = conditionDeltaOf(input.reviews !== undefined)({ seasonId: schedule.seasonId, fixtureId: fixture.fixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, session: baseline });
  const allowed = new Set([...squad(fixture.homeTeamId), ...squad(fixture.awayTeamId)]);
  const careerState = applyTieredMatchCondition(before, conditionDelta, { matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, allowedPlayerIds: allowed });
  const outcomeCore = {
    executionVersion: TIER_OFFSCREEN_FIXTURE_EXECUTION_VERSION, tierId: input.tierId, fixtureId: fixture.fixtureId, matchId: fixture.matchId,
    roundNumber: fixture.roundNumber, roundFixtureIndex: fixture.roundFixtureIndex, matchDayDate: fixture.matchDayDate,
    homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, groundId: fixture.groundId, scheduleSha256: schedule.scheduleSha256,
    matchSeedHash: hash({ matchSeed: fixture.matchSeed }), careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
    unavailablePlayerIds: [...unavailable].filter((id) => allowed.has(id)).sort(),
    selectionPolicyId: clubXiPolicyId(input), captainPolicyId: input.captain ?? "LC_FIXTURE_CAPTAIN_V2", conditionDeltaPolicyId: input.reviews ? TIERED_BALLS_BOWLED_POLICY_ID : T20_OFFSCREEN_FIXTURE_POLICY.conditionDeltaPolicyId,
    selectedTeams, eventChain: tieredMatchEventChain(session), eventLogSha256: hash(session.events), commandLogSha256: hash(session.commands),
    scorecardSha256: hash(scorecard), conditionDeltaSha256: hash(conditionDelta), modelId: session.setup.versions.model, modelHash: session.setup.versions.modelHash,
    engineManifestSha256: hash(session.executionManifest), ...(input.reviews ? reviewsOutcome(session, input.reviews.moment) : {}),
  };
  const completion = tierCompletion(input.reviews !== undefined, session, {
    completionVersion: TIER_MATCH_COMPLETION_VERSION, seasonId: schedule.seasonId, scheduleSha256: schedule.scheduleSha256,
    fixtureId: fixture.fixtureId, matchId: fixture.matchId, fixtureOrdinal: fixture.ordinal, roundNumber: fixture.roundNumber,
    matchDayDate: fixture.matchDayDate, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, source: "OFFSCREEN",
    sourceCompletionSha256: hash(outcomeCore), selectedTeams, scorecard, scorecardSha256: hash(scorecard), tierId: input.tierId,
  });
  return { completion, careerState, digest: matchDigestFromSession(fixture.fixtureId, session, selectedTeams), availableCounts: [home.availableCount, away.availableCount], session };
}

/**
 * Stage 4C: one tier fixture the user played on the match screen, applied as the computer-run fixture would be at the
 * same point of the day. The completed session is replayed from its commands against the season pack and checked: the
 * fixture's match, seed, ground and model, the expected game id, the other side's policy eleven and an eleven the user
 * could pick (`tieredUserEleven`), in the suggested order or one the user could set. Its fatigue is applied to the season's condition state as a computer-run match's
 * is. The completion is `LC_T20_TIER_MATCH_COMPLETION_V2` with source `USER_MATCH`. `used` is the user's side as played and
 * `computer` the computer's order, keeper and captain for the same eleven (the remembered order is worked out from them).
 */
export function playUserTierFixture(input: Readonly<{
  pack: StagedRosterPack; model: RosterGameplayModel; schedule: TierSeasonSchedule; tierId: TierId; fixture: SeasonFixture;
  careerState: TieredCareerDayState; manualEntries: readonly ManualUnavailability[]; callUpEntries: readonly InternationalCallUpEntry[];
  managedTeamId: string; gameId: string; session: unknown; morale?: TieredSelectionMorale | undefined; positions?: TieredSelectionPositions | undefined;
  /** World state V27 only: the moment this career gave the match and how tired its players start. The match played must hold exactly these. */
  reviews?: Pick<TieredReviewPlay, "moment" | "tired"> | undefined;
}>): TierFixtureResult & Readonly<{ used: T20TeamSelection; computer: T20TeamSelection }> {
  const { pack, schedule, fixture } = input;
  const before = input.careerState;
  assertMatch(fixture.matchDayDate === before.currentDate, "FIXTURE_NOT_TODAY");
  const setup = tierUserFixtureSetup({ ...input });
  const played = input.reviews ? rehydrateRosterT20ReviewSession(input.session, pack) : null;
  assertMatch(played === null || canonicalJson(played.setup.moment) === canonicalJson(input.reviews!.moment), "USER_MATCH_MOMENT");
  const session: TieredMatchSession = played ?? rehydrateRosterT20Session(input.session, pack);
  assertMatch(session.core.phase === "COMPLETE", "USER_MATCH_NOT_COMPLETE");
  const s = session.setup;
  const model = played ? { modelId: played.setup.versions.model, modelHash: played.setup.versions.modelHash } : rosterSetupGameplayModel(session.setup as RosterT20Session["setup"]);
  assertMatch(s.gameId === input.gameId && s.matchId === fixture.matchId && s.seed === fixture.matchSeed && s.ground.groundId === fixture.groundId, "USER_MATCH_IDENTITY");
  assertMatch(model !== null && model.modelId === input.model.modelId && model.modelHash === input.model.modelHash, "USER_MATCH_MODEL");
  const teams = s.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds], captainId: t.captainId, keeperId: t.keeperId }));
  assertMatch(teams[0]!.teamId === fixture.homeTeamId && teams[1]!.teamId === fixture.awayTeamId, "USER_MATCH_TEAMS");
  const userTeam = teams[setup.userIsHome ? 0 : 1]!;
  const userXi = (order?: TieredUserOrder) => tieredUserEleven({
    teamId: input.managedTeamId, squadIds: setup.squadIds, pack, careerState: before, unavailable: setup.unavailable, playerIds: userTeam.playerIds, morale: input.morale, positions: input.positions, order,
  });
  const isUserXi = (xi: T20TeamSelection) => canonicalJson(xi) === canonicalJson(userTeam);
  const computer = userXi();
  const suggested = isUserXi(computer);
  assertMatch(suggested || isUserXi(userXi(userTeam)), "USER_MATCH_USER_XI");
  assertMatch(played === null || canonicalJson(played.setup.startingTiredness) === canonicalJson(matchStartingTiredness(input.reviews!.tired, teams)), "USER_MATCH_TIREDNESS");
  assertMatch(canonicalJson(setup.opponent) === canonicalJson(teams[setup.userIsHome ? 1 : 0]), "USER_MATCH_OPPONENT_XI");
  const selectedTeams = [teams[0]!, teams[1]!] as const;
  const baseline = tieredMatchView(session);
  const scorecard = projectT20Scorecard(baseline);
  const conditionDelta = conditionDeltaOf(input.reviews !== undefined)({ seasonId: schedule.seasonId, fixtureId: fixture.fixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, session: baseline });
  const squad = (teamId: string) => pack.world.teams.find((t) => t.teamId === teamId)!.squadIds;
  const allowed = new Set([...squad(fixture.homeTeamId), ...squad(fixture.awayTeamId)]);
  const careerState = applyTieredMatchCondition(before, conditionDelta, { matchId: fixture.matchId, matchDayDate: fixture.matchDayDate, allowedPlayerIds: allowed });
  const outcomeCore = {
    executionVersion: TIER_USER_FIXTURE_EXECUTION_VERSION, tierId: input.tierId, fixtureId: fixture.fixtureId, matchId: fixture.matchId,
    roundNumber: fixture.roundNumber, roundFixtureIndex: fixture.roundFixtureIndex, matchDayDate: fixture.matchDayDate,
    homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, groundId: fixture.groundId, scheduleSha256: schedule.scheduleSha256,
    matchSeedHash: hash({ matchSeed: fixture.matchSeed }), careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
    unavailablePlayerIds: [...setup.unavailable].filter((id) => allowed.has(id)).sort(), userTeamId: input.managedTeamId, gameId: input.gameId,
    selectionPolicyId: tierUserXiPolicyId(suggested, input.morale !== undefined), opponentSelectionPolicyId: clubXiPolicyId(input), conditionDeltaPolicyId: input.reviews ? TIERED_BALLS_BOWLED_POLICY_ID : T20_OFFSCREEN_FIXTURE_POLICY.conditionDeltaPolicyId,
    selectedTeams, eventChain: tieredMatchEventChain(session), eventLogSha256: hash(session.events), commandLogSha256: hash(session.commands),
    scorecardSha256: hash(scorecard), conditionDeltaSha256: hash(conditionDelta), modelId: s.versions.model, modelHash: s.versions.modelHash,
    engineManifestSha256: hash(session.executionManifest), ...(input.reviews ? reviewsOutcome(session, input.reviews.moment) : {}),
  };
  const completion = tierCompletion(input.reviews !== undefined, session, {
    completionVersion: TIER_MATCH_COMPLETION_V2_VERSION, seasonId: schedule.seasonId, scheduleSha256: schedule.scheduleSha256,
    fixtureId: fixture.fixtureId, matchId: fixture.matchId, fixtureOrdinal: fixture.ordinal, roundNumber: fixture.roundNumber,
    matchDayDate: fixture.matchDayDate, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId, source: "USER_MATCH",
    sourceCompletionSha256: hash(outcomeCore), selectedTeams, scorecard, scorecardSha256: hash(scorecard), tierId: input.tierId,
  });
  const counts = (teamId: string) => squad(teamId).filter((id) => !setup.unavailable.has(id)).length;
  return {
    completion, careerState, digest: matchDigestFromSession(fixture.fixtureId, session, selectedTeams),
    availableCounts: [counts(fixture.homeTeamId), counts(fixture.awayTeamId)], session, used: userTeam, computer,
  };
}

/**
 * The window's national roster pack: eight national sides (team id = nation id, the nation's name and colours) of the
 * named squads, the season pack's player records copied field for field as `buildLifecycleRosterPack` copies them, and
 * every ground of the season pack.
 */
export function buildInternationalRosterPack(input: Readonly<{
  seasonPack: StagedRosterPack; nationPack: AnyNationPack; squads: readonly { nationId: string; playerIds: readonly string[] }[]; gameId: string; windowIndex: 1 | 2;
  /** World state V28: the named players who belong to no club, and the grounds that are no club's. */
  home?: readonly Player[]; venues?: WorldPack["grounds"];
}>): StagedRosterPack {
  const world: WorldPack = input.seasonPack.world;
  const byId = new Map([...world.players, ...(input.home ?? [])].map((p) => [p.playerId, p]));
  const nations = new Map(input.nationPack.nations.map((n) => [n.nationId, n]));
  const squadIds = input.squads.flatMap((s) => s.playerIds);
  assertMatch(new Set(squadIds).size === squadIds.length, "PLAYER_IN_TWO_SQUADS");
  const players = [...squadIds].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((id) => byId.get(id)!);
  const payload = {
    version: "LC_ROSTER_IMPORT_V1" as const,
    sourceId: `international-${input.gameId}-w${input.windowIndex}`.slice(0, 120),
    world: {
      packId: world.packId, schemaVersion: world.schemaVersion, provenance: world.provenance, rulesIds: [...world.rulesIds],
      grounds: [...world.grounds, ...(input.venues ?? [])].map((g) => structuredClone(g)),
      teams: input.squads.map((s) => ({ teamId: s.nationId, name: nations.get(s.nationId as never)!.name, squadIds: [...s.playerIds], colours: [...nations.get(s.nationId as never)!.colours] })),
      players: players.map((p) => ({
        playerId: p.playerId, name: p.name, birthDate: p.birthDate, batHand: p.batHand, bowlHand: p.bowlHand, bowlingStyle: p.bowlingStyle,
        role: p.role, skills: structuredClone(p.skills), variations: [...p.variations], shotSectorWeights: [...p.shotSectorWeights],
        exposureBalls: structuredClone(p.exposureBalls),
      })),
    },
  };
  return createStagedRosterPack(canonicalJson(payload), ALLOWED_RULES, ALLOWED_VARIATIONS);
}

export type InternationalResult = Readonly<{
  completion: T20InternationalMatchCompletion;
  careerState: TieredCareerDayState;
  digest: CareerMatchDigest;
  session: TieredMatchSession;
}>;

/**
 * World state V28 (owner decision 275): a nation's eleven with its junior in for the lowest-rated player of the same kind (keeper, bowler
 * or batter), so the side stays legal. The eleven policy, run on exactly those players, sets the order. With nobody of the kind, the eleven stands.
 */
function elevenWithJunior(side: Omit<Parameters<typeof selectTieredEleven>[0], "unavailable">, chosen: ReturnType<typeof selectTieredEleven>, junior: string): ReturnType<typeof selectTieredEleven> {
  const player = (id: string) => side.pack.world.players.find((p) => p.playerId === id)!;
  const kind = (id: string) => { const p = player(id); return p.role === "KEEPER" ? "KEEPER" : isBowlingCapable(p) ? "BOWLER" : "BATTER"; };
  const rating = (id: string) => { const s = player(id).skills.T20; return kind(id) === "BOWLER" ? s.control + s.movement + s.variation : s.timing + s.power + s.defence + s.rotation; };
  const out = chosen.selection.playerIds.filter((id) => kind(id) === kind(junior)).sort((a, b) => rating(a) - rating(b) || (a < b ? -1 : 1))[0];
  if (out === undefined) return chosen;
  const eleven = new Set([...chosen.selection.playerIds.filter((id) => id !== out), junior]);
  return { ...chosen, selection: selectTieredEleven({ ...side, unavailable: new Set(side.squadIds.filter((id) => !eleven.has(id))) }).selection };
}

/** One international, played on the window's national roster pack by policy V2 and captain V2, or V3 where `captain` says so (world state V24). With `reviews`, as a world state V27 career plays it. */
export function simulateInternational(input: Readonly<{
  internationalPack: StagedRosterPack; model: RosterGameplayModel; calendar: AnyInternationalT20Calendar; fixture: InternationalFixture | InternationalFixtureV2;
  careerState: TieredCareerDayState; manualEntries: readonly ManualUnavailability[]; gameId: string; captain?: TieredInternationalCaptain | undefined;
  positions?: TieredSelectionPositions | undefined; reviews?: TieredReviewPlay | undefined;
  /** World state V28: the juniors who play this match by right of their place (`juniorPlays`). */
  juniors?: readonly string[] | undefined;
}>): InternationalResult {
  const { internationalPack: pack, calendar, fixture } = input;
  const before = input.careerState;
  assertMatch(fixture.matchDate === before.currentDate, "INTERNATIONAL_NOT_TODAY");
  const unavailable = unavailablePlayerIds(fixture.matchDate, input.manualEntries);
  const squad = (nationId: string) => pack.world.teams.find((t) => t.teamId === nationId)!.squadIds;
  // Only a club always plays a player; a nation picks on merit.
  const positions = input.positions && { ...input.positions, alwaysPlays: () => false };
  const pick = (teamId: string) => {
    const side = { teamId, squadIds: squad(teamId), pack, careerState: before, positions }, chosen = selectTieredEleven({ ...side, unavailable });
    const junior = input.juniors?.find((id) => side.squadIds.includes(id) && !unavailable.has(id) && !chosen.selection.playerIds.includes(id));
    return junior === undefined ? chosen : elevenWithJunior(side, chosen, junior);
  };
  const host = pick(fixture.hostNationId), away = pick(fixture.awayNationId);
  const selectedTeams = [host.selection, away.selection] as const;
  const session = playComputerMatch(pack, { gameId: input.gameId, matchId: fixture.matchId, seed: fixture.matchSeed, groundId: fixture.groundId, teams: selectedTeams }, input.model, input.captain, input.reviews);
  const baseline = tieredMatchView(session);
  const scorecard = projectT20Scorecard(baseline);
  const conditionDelta = conditionDeltaOf(input.reviews !== undefined)({ seasonId: calendar.seasonId, fixtureId: fixture.internationalFixtureId, matchId: fixture.matchId, matchDayDate: fixture.matchDate, session: baseline });
  const allowed = new Set([...squad(fixture.hostNationId), ...squad(fixture.awayNationId)]);
  const careerState = applyTieredMatchCondition(before, conditionDelta, { matchId: fixture.matchId, matchDayDate: fixture.matchDate, allowedPlayerIds: allowed });
  const outcomeCore = {
    executionVersion: INTERNATIONAL_OFFSCREEN_FIXTURE_EXECUTION_VERSION, internationalFixtureId: fixture.internationalFixtureId, matchId: fixture.matchId,
    windowIndex: fixture.windowIndex, seriesIndex: fixture.seriesIndex, matchNumber: fixture.matchNumber, matchDate: fixture.matchDate,
    hostNationId: fixture.hostNationId, awayNationId: fixture.awayNationId, groundId: fixture.groundId, calendarSha256: calendar.calendarSha256,
    rosterPackSha256: hash(pack), squads: [squad(fixture.hostNationId), squad(fixture.awayNationId)],
    matchSeedHash: hash({ matchSeed: fixture.matchSeed }), careerStateSha256Before: before.stateSha256, careerStateSha256After: careerState.stateSha256,
    selectionPolicyId: clubXiPolicyId({ positions }), captainPolicyId: input.captain ?? "LC_FIXTURE_CAPTAIN_V2", conditionDeltaPolicyId: input.reviews ? TIERED_BALLS_BOWLED_POLICY_ID : T20_OFFSCREEN_FIXTURE_POLICY.conditionDeltaPolicyId,
    selectedTeams, eventChain: tieredMatchEventChain(session), eventLogSha256: hash(session.events), commandLogSha256: hash(session.commands),
    scorecardSha256: hash(scorecard), conditionDeltaSha256: hash(conditionDelta), modelId: session.setup.versions.model, modelHash: session.setup.versions.modelHash,
    engineManifestSha256: hash(session.executionManifest), ...(input.reviews ? reviewsOutcome(session, input.reviews.moment) : {}),
  };
  const completion = T20InternationalMatchCompletionSchema.parse({
    completionVersion: INTERNATIONAL_MATCH_COMPLETION_VERSION, seasonId: calendar.seasonId, calendarSha256: calendar.calendarSha256,
    internationalFixtureId: fixture.internationalFixtureId, matchId: fixture.matchId, ordinal: fixture.ordinal, windowIndex: fixture.windowIndex,
    seriesIndex: fixture.seriesIndex, matchNumber: fixture.matchNumber, matchDate: fixture.matchDate, hostNationId: fixture.hostNationId,
    awayNationId: fixture.awayNationId, groundId: fixture.groundId, source: "OFFSCREEN", sourceCompletionSha256: hash(outcomeCore),
    selectedTeams, scorecard, scorecardSha256: hash(scorecard),
  });
  return { completion, careerState, digest: matchDigestFromSession(fixture.internationalFixtureId, session, selectedTeams), session };
}

/**
 * The archive keep rule (design section 8.2, owner Q7 option B), classification only (storing is part C): a club fixture
 * keeps its full archive when it is in the managed club's tier for the season; an international when either nation
 * called up a player of the managed club for that window. Both are decided from facts fixed before the match. With no
 * managed club nothing keeps a full archive.
 */
export function keepsTierFixtureArchive(tierId: TierId, managedTierId: TierId | null): boolean {
  return managedTierId !== null && tierId === managedTierId;
}

export function keepsInternationalArchive(fixture: Pick<InternationalFixture, "windowIndex" | "hostNationId" | "awayNationId">, callUpEntries: readonly InternationalCallUpEntry[], managedTeamId: string | null): boolean {
  if (managedTeamId === null) return false;
  return callUpEntries.some((e) => e.windowIndex === fixture.windowIndex && e.clubTeamId === managedTeamId &&
    (e.nationId === fixture.hostNationId || e.nationId === fixture.awayNationId));
}
