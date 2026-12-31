import { MatchConditionDeltaSchema, type BowlingPlan, type DeliveryRecorded, type LimitedOversMomentEvent, type MatchConditionDelta, type MatchMomentSetup, type T20TeamSelection, type StagedRosterPack } from "@lcxxvi/contracts";
import type { T20ReviewNote } from "@lcxxvi/contracts/t20-review";
import { T20_CONDITION_POLICY } from "@lcxxvi/data";
import { careerMatchMoment } from "@lcxxvi/data/moments";
import { fixtureAutopilotStepV3 } from "./fixture-policy-v3.js";
import {
  createRosterT20ReviewSession, executeRosterT20ReviewCommand, rosterT20ReviewEventChainManifest, rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4,
} from "./roster-t20-review-match.js";
import type { RosterT20Session } from "./roster-t20-match.js";
import { matchStartingTiredness } from "./tiered-recent-work.js";
import { eventChainManifest, type T20Session } from "./t20-match.js";

/**
 * World state V27 (ADR 054): how a match of a new three-tier career is played, and what the career takes from it. Every match,
 * club or international, is `LC_T20_MATCH_ROSTER_V4` on `calibrated-t20-06`. Computer sides are captained by
 * `LC_FIXTURE_CAPTAIN_V3`, and a review is answered by the review captain given (`LC_T20_REVIEW_CAPTAIN_V1`, from
 * `@lcxxvi/ai/review-captain`, passed in because the simulation may not import that package, as the press officer is).
 */
export const TIERED_REVIEWS_MODEL_ID = "calibrated-t20-06" as const;
export const TIERED_REVIEW_CAPTAIN_POLICY_ID = "LC_T20_REVIEW_CAPTAIN_V1" as const;
/** Owner item 394: tiredness between matches counts the balls bowled, as `calibrated-t20-03` counted them. */
export const TIERED_BALLS_BOWLED_POLICY_ID = "LC_T20_TIREDNESS_BY_BALLS_BOWLED_V1" as const;
/** More than `MATCH_COMMAND_LIMIT`: each review is a command of its own. */
export const REVIEWS_MATCH_COMMAND_LIMIT = 2000;

/** Whether a computer side reviews, from the public note alone. */
export type TieredReviewCaptain = (note: T20ReviewNote) => boolean;
/** `tired` is how tired each player who is not fresh starts the day (`startingTirednessOn`), of any club or nation. */
export type TieredReviewPlay = Readonly<{ captain: TieredReviewCaptain; moment: MatchMomentSetup; tired: ReadonlyMap<string, number> }>;
export type TieredMatchSession = RosterT20Session | RosterT20SessionV4;

function assertReviews(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_REVIEWS_${code}`);
}
export const isReviewsSession = (session: TieredMatchSession): session is RosterT20SessionV4 => session.setup.setupVersion === "LC_T20_ROSTER_SETUP_V4";

/** A finished session as everything that reads a career match reads it: without appeals and reviews. */
export function tieredMatchView(session: TieredMatchSession): Readonly<T20Session> {
  return isReviewsSession(session) ? rosterT20ReviewMatchAsV5(session) : session as unknown as T20Session;
}
export function tieredMatchEventChain(session: TieredMatchSession) {
  return isReviewsSession(session) ? rosterT20ReviewEventChainManifest(session) : eventChainManifest(session as unknown as T20Session);
}

/** One command of a match the computer plays alone. */
export function tieredReviewsAutopilotStep(s: RosterT20SessionV4, captain: TieredReviewCaptain): unknown {
  const waiting = s.core.reviews.pending;
  if (waiting === null) return fixtureAutopilotStepV3(rosterT20ReviewMatchAsV5(s) as T20Session);
  return {
    commandId: `auto-review-${s.revision}`, expectedRevision: s.revision, actorId: `AI:${waiting.reviewTeamId}`, kind: "REVIEW_DECISION",
    payload: { teamId: waiting.reviewTeamId, review: captain(rosterT20ReviewNoteFor(s)!) },
  };
}

export function playTieredReviewsMatch(pack: StagedRosterPack, request: Readonly<{ gameId: string; matchId: string; seed: string; groundId: string; teams: readonly [T20TeamSelection, T20TeamSelection] }>, play: TieredReviewPlay): RosterT20SessionV4 {
  let s = createRosterT20ReviewSession(pack, {
    setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: TIERED_REVIEWS_MODEL_ID, gameId: request.gameId, matchId: request.matchId, seed: request.seed, format: "T20",
    selection: { groundId: request.groundId, teams: request.teams }, moment: play.moment, startingTiredness: matchStartingTiredness(play.tired, request.teams),
  });
  for (let steps = 0; s.core.phase !== "COMPLETE"; steps += 1) {
    assertReviews(steps < REVIEWS_MATCH_COMMAND_LIMIT, "COMMAND_LIMIT");
    s = executeRosterT20ReviewCommand(s, tieredReviewsAutopilotStep(s, play.captain)).session;
  }
  return s;
}

/** Each innings' ball limit, first innings first, and the chase's target if its innings was shortened. */
export function tieredBallLimits(session: Readonly<Pick<T20Session, "core">>): { ballLimits: [number, number]; reworkedTarget: number | null } {
  const moment = (session.core as { moment?: LimitedOversMomentEvent | null }).moment ?? null;
  return moment ? { ballLimits: [moment.ballLimits[0], moment.ballLimits[1]], reworkedTarget: moment.target?.after ?? null } : { ballLimits: [120, 120], reworkedTarget: null };
}

/**
 * `LC_T20_TIREDNESS_BY_BALLS_BOWLED_V1`: the tiredness a career carries out of a match, from its events alone. A ball costs
 * its bowler 20, or 12 for a spinner, times the effort asked for; every other fielder gets 15 back at the end of an over.
 * These are the sums `calibrated-t20-03` keeps as it plays, so an older match gives exactly what it gave. The new model's
 * stamina is for one match only, and a career does not carry it.
 */
export function conditionDeltaByBallsBowled(input: Readonly<{ seasonId: string; fixtureId: string; matchId: string; matchDayDate: string; session: Readonly<T20Session> }>): MatchConditionDelta {
  const { session } = input;
  assertReviews(session.core.phase === "COMPLETE" && session.setup.matchId === input.matchId, "TIREDNESS_SESSION");
  const style = new Map(session.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.bowlingStyle] as const)));
  const tired = new Map<string, number>(session.setup.teams.flatMap((t) => t.playerIds.map((id) => [id, 0] as const)));
  let effort: BowlingPlan["effort"] = "NORMAL", fielders: readonly string[] = [];
  for (const e of session.events) {
    const payload = e.payload as Record<string, unknown>;
    if (e.type === "INNINGS_STARTED") fielders = session.setup.teams.find((t) => t.teamId !== payload.battingTeamId)!.playerIds;
    else if (e.type === "BOWLER_SELECTED") effort = "NORMAL";
    else if (e.type === "BOWLING_PLAN_CHANGED") effort = payload.effort as BowlingPlan["effort"];
    else if (e.type === "DELIVERY_RECORDED") {
      const id = (payload.event as DeliveryRecorded).bowlerId, kind = style.get(id);
      const base = T20_CONDITION_POLICY.fatigueBaseBp[kind === "FAST" || kind === "MEDIUM" ? "pace" : "spin"];
      const added = Math.floor((base * T20_CONDITION_POLICY.effortFactorBp[effort] + 5000) / 10000);
      tired.set(id, Math.min(T20_CONDITION_POLICY.maxBasisPoints, tired.get(id)! + added));
    } else if (e.type === "OVER_COMPLETED") {
      for (const id of fielders) if (id !== payload.bowlerId) tired.set(id, Math.max(0, tired.get(id)! - T20_CONDITION_POLICY.recoveryNonBowlerPerOverBp));
    }
  }
  return MatchConditionDeltaSchema.parse({
    deltaVersion: "LC_T20_MATCH_CONDITION_DELTA_V1", matchCompletionKey: `complete-${input.seasonId}-${input.fixtureId}`, matchId: input.matchId, matchDayDate: input.matchDayDate,
    playerFatigueDeltaBp: Object.fromEntries([...tired].filter(([, bp]) => bp > 0).sort(([a], [b]) => (a < b ? -1 : 1))),
  });
}

/** Owner item 370: a match between computer sides, internationals among them, has no moment. */
export const computerMatchMoment = (careerId: string, matchId: string): MatchMomentSetup =>
  careerMatchMoment({ careerId, n: 1, matchId, format: "T20", owedBlock: null, exempt: "COMPUTER_CLUBS" }).setup;

/** Where the career's one-moment-in-23 rule stands: the managed club's league matches played, and the block still owed its moment. */
export type TieredMomentCount = Readonly<{ matchesBefore: number; owedBlock: number | null }>;
/** The count after more of the managed club's matches, in the order they were played. Wash-outs are not given. */
export function tieredMomentsAfter(careerId: string, start: TieredMomentCount, matchIds: readonly string[]): TieredMomentCount {
  return matchIds.reduce<TieredMomentCount>((c, matchId) => ({
    matchesBefore: c.matchesBefore + 1, owedBlock: careerMatchMoment({ careerId, n: c.matchesBefore + 1, matchId, format: "T20", owedBlock: c.owedBlock }).owedBlock,
  }), { matchesBefore: start.matchesBefore, owedBlock: start.owedBlock });
}
/** The managed club's own next match's moment. */
export const tieredOwnMatchMoment = (careerId: string, count: TieredMomentCount, matchId: string): MatchMomentSetup =>
  careerMatchMoment({ careerId, n: count.matchesBefore + 1, matchId, format: "T20", owedBlock: count.owedBlock }).setup;

