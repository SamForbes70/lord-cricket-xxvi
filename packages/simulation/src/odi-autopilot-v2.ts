/**
 * One-day fixture autopilot V2 (`LC_ODI_FIXTURE_CAPTAIN_V2`): the computer's captain for computer-run one-day matches
 * that are set up for it. Registered, fitted and measured in docs/pavilion/stage-d/D1_ODI_AUTOPILOT_V2.md.
 *
 * V1 (`odiFixtureAutopilotStep` in odi-match.ts, named `LC_FIXTURE_CAPTAIN_V1` by the one-day replay cases) is not
 * changed and still plays every match that used it: stored tournament runs, saved matches, scenarios, fixtures, and the
 * fallbacks of the tactical captain and the exhibition AI opponent. V1 bats at aggression 2, intent NORMAL, all
 * innings. V2 adds a batting tempo by phase, wickets in hand and chase state, and (when its parameters say so) a
 * bowler choice by skill; everything else is V1's.
 *
 * Pure and deterministic. It reads only public match state (score, wickets, balls, target, the batters in, the
 * bowling ledger, fatigue) and the sides' own known XI ratings: no seed, no random draw, no future delivery. It issues
 * only existing `LC_ODI_MATCH_V1` commands through the accepted command pipeline.
 */
import type { ODICommand, Player } from "@lcxxvi/contracts";
import { odiBallLimit, odiFixtureAutopilotStep, type ODISession } from "./odi-match.js";
import { canCompleteFixtureBowling } from "./fixture-policy-v2.js";

export const ODI_FIXTURE_CAPTAIN_V1_POLICY_ID = "LC_FIXTURE_CAPTAIN_V1" as const;
export const ODI_FIXTURE_CAPTAIN_V2_POLICY_ID = "LC_ODI_FIXTURE_CAPTAIN_V2" as const;
export type ODIFixtureCaptainPolicyId = typeof ODI_FIXTURE_CAPTAIN_V1_POLICY_ID | typeof ODI_FIXTURE_CAPTAIN_V2_POLICY_ID;

export type OdiAggression = 0 | 1 | 2 | 3 | 4;
export type OdiBattingIntent = "NORMAL" | "ROTATE" | "PROTECT";

/** The V2 family's parameters (registration A3 and A4). */
export type OdiAutopilotV2Params = Readonly<{
  /** First-innings and default aggression in overs 1 to 10. */
  powerplayAggression: OdiAggression;
  /** First-innings and default aggression in overs 11 to 40 (intent ROTATE). */
  middleAggression: OdiAggression;
  /** `V1`: fewest balls bowled; `BEST`: by skill, made feasible. */
  bowling: "V1" | "BEST";
}>;

/** The public innings state the batting rule reads. */
export type OdiBattingView = Readonly<{
  inningsLegalBalls: number;
  inningsRuns: number;
  wicketsLost: number;
  targetToWin: number | null;
  /** Legal balls the innings has: 300, unless a moment took overs from it (ADR 052). */
  ballLimit?: number;
}>;

const ODI_INNINGS_BALLS = 300;
const ODI_BOWLER_QUOTA_BALLS = 60;
const ODI_POWERPLAY_TO_BALL = 60;
/** The last ten overs: from ball 240 of a full innings. */
const ODI_DEATH_BALLS = 60;
/** A bowler with this many balls or fewer left before the death overs scores `DEATH_OVER_RESERVE` less. */
const DEATH_RESERVE_BALLS = 12;
const DEATH_OVER_RESERVE = 30;

const codePointOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The V2 batting plan for the batters in (registration A3, steps 1 to 4). With `powerplayAggression = 2` and
 * `middleAggression = 2` it is the batting half of `LC_ODI_TACTICAL_CAPTAIN_V2` (packages/ai/src/odi-captain.ts), of
 * which it is a deliberate copy: scripts/check-boundaries.mjs does not let simulation import @lcxxvi/ai, and
 * tests/unit/odi-autopilot-v2.test.ts checks the two agree.
 */
export function odiBattingPlanV2(view: OdiBattingView, params: OdiAutopilotV2Params): { aggression: OdiAggression; intent: OdiBattingIntent } {
  const { inningsLegalBalls: balls, inningsRuns: runs, wicketsLost, targetToWin } = view;
  for (const v of [balls, runs, wicketsLost]) if (!Number.isInteger(v) || v < 0) throw new Error("LC_ODI_FIXTURE_CAPTAIN_V2_INVALID_VIEW");
  if (balls > ODI_INNINGS_BALLS || wicketsLost > 10) throw new Error("LC_ODI_FIXTURE_CAPTAIN_V2_INVALID_VIEW");
  const limit = view.ballLimit ?? ODI_INNINGS_BALLS;
  const remaining = Math.max(1, limit - balls);
  const inHand = 10 - wicketsLost;
  const required = targetToWin === null ? null : (Math.max(0, targetToWin - runs) * 6) / remaining;
  const phase = balls < ODI_POWERPLAY_TO_BALL ? "POWERPLAY" : balls < limit - ODI_DEATH_BALLS ? "MIDDLE" : "DEATH";
  let aggression: OdiAggression = phase === "POWERPLAY" ? params.powerplayAggression : phase === "MIDDLE" ? params.middleAggression : 3;
  let intent: OdiBattingIntent = phase === "MIDDLE" ? "ROTATE" : "NORMAL";
  if (required !== null) {
    aggression = required > 10.5 ? 4 : required > 7.5 ? 3 : required < 4.2 ? 1 : 2;
    intent = required > 8 ? "NORMAL" : required < 4.5 ? "ROTATE" : intent;
  } else if (phase === "DEATH" && inHand >= 5) {
    aggression = 4;
    intent = "NORMAL";
  }
  if (inHand <= 5 && remaining > 90 && (required === null || required <= 7.5)) {
    aggression = Math.min(aggression, 1) as OdiAggression;
    intent = inHand <= 3 ? "PROTECT" : "ROTATE";
  }
  return { aggression, intent };
}

/**
 * The bowler `BEST` picks (registration A3): V1's eligibility; preference by ODI control + movement + variation, less
 * fatigue / 90, less 30 for a bowler with 12 balls or fewer left before the death overs; ties by player id code point;
 * the first preference after whom the innings can still be bowled, else the first preference.
 */
export function odiBestBowlerChoice(s: ODISession): string {
  const l = s.core.innings[s.core.activeInningsIndex];
  if (!l) throw new Error("LC_ODI_FIXTURE_CAPTAIN_V2_NO_ACTIVE_INNINGS");
  const field = s.setup.teams.find((t) => t.teamId === l.innings.bowlingTeamId);
  if (!field) throw new Error("LC_ODI_FIXTURE_CAPTAIN_V2_UNKNOWN_TEAM");
  const legalBalls = l.innings.legalBalls;
  const limit = odiBallLimit(s, l.innings.index);
  const previous = l.innings.previousOverBowlerId;
  const able = field.xi.filter((p) => p.bowlingStyle !== null && p.playerId !== field.keeperId);
  const ballsLeft = (id: string) => ODI_BOWLER_QUOTA_BALLS - (l.bowling[id]?.legalBalls ?? 0);
  const candidates = able.filter((p) => p.playerId !== previous && ballsLeft(p.playerId) > 0);
  if (candidates.length === 0) throw new Error("LC_ODI_FIXTURE_CAPTAIN_V2_NO_ELIGIBLE_BOWLER");
  const death = legalBalls >= limit - ODI_DEATH_BALLS;
  const score = (p: Readonly<Player>) => {
    const k = p.skills.ODI;
    return k.control + k.movement + k.variation - (s.core.fatigueBp[p.playerId] ?? 0) / 90
      - (!death && ballsLeft(p.playerId) <= DEATH_RESERVE_BALLS ? DEATH_OVER_RESERVE : 0);
  };
  const preference = [...candidates]
    .sort((a, b) => score(b) - score(a) || codePointOrder(a.playerId, b.playerId))
    .map((p) => p.playerId);
  const oversRemaining = Math.ceil((limit - legalBalls) / 6);
  const bowlers = able
    .map((p) => ({ playerId: p.playerId, oversLeft: Math.floor(ballsLeft(p.playerId) / 6) }))
    .filter((b) => b.oversLeft > 0);
  for (const id of preference) {
    const after = bowlers.map((b) => (b.playerId === id ? { playerId: id, oversLeft: b.oversLeft - 1 } : b));
    if (canCompleteFixtureBowling(oversRemaining - 1, after, id)) return id;
  }
  return preference[0]!;
}

/**
 * One V2-family autopilot command. V1's command in every phase except: `AWAITING_BOWLER` with `bowling = BEST` (the
 * bowler is `odiBestBowlerChoice`), and `READY`, where the striker's and then the non-striker's batting plan is set
 * first if it differs from `odiBattingPlanV2` (a batter with no plan bats at V1's aggression 2, intent NORMAL).
 */
export function odiFixtureAutopilotStepWith(s: ODISession, params: OdiAutopilotV2Params): ODICommand {
  const v1 = odiFixtureAutopilotStep(s);
  if (v1.kind === "SET_BOWLER" && params.bowling === "BEST")
    return { ...v1, payload: { ...v1.payload, bowlerId: odiBestBowlerChoice(s) } };
  if (s.core.phase !== "READY") return v1;
  const l = s.core.innings[s.core.activeInningsIndex]!.innings;
  const plan = odiBattingPlanV2({ inningsLegalBalls: l.legalBalls, inningsRuns: l.runs, wicketsLost: l.wickets, targetToWin: l.targetToWin ?? null, ballLimit: odiBallLimit(s, l.index) }, params);
  const striker = l.strikerEnd === "NORTH" ? l.northBatterId : l.southBatterId;
  const nonStriker = l.strikerEnd === "NORTH" ? l.southBatterId : l.northBatterId;
  for (const playerId of [striker, nonStriker]) {
    if (playerId === null) continue;
    const current = s.core.battingPlans[playerId] ?? { aggression: 2, intent: "NORMAL" as const };
    if (current.aggression === plan.aggression && current.intent === plan.intent) continue;
    return {
      commandId: `ap2-${String(s.revision + 1).padStart(6, "0")}`,
      expectedRevision: s.revision,
      actorId: `AI:${l.battingTeamId}`,
      kind: "SET_BATTING_PLAN",
      payload: { playerId, aggression: plan.aggression, intent: plan.intent },
    };
  }
  return v1;
}

/**
 * `LC_ODI_FIXTURE_CAPTAIN_V2`: the registered choice, candidate ap2-k6 (docs/pavilion/stage-d/fit/ap2-choice.json,
 * D1_ODI_AUTOPILOT_V2.md A6). Frozen: a different tempo or bowler choice is a new policy version.
 */
export const ODI_FIXTURE_CAPTAIN_V2_PARAMS: OdiAutopilotV2Params = Object.freeze({ powerplayAggression: 1, middleAggression: 2, bowling: "BEST" });

/** One `LC_ODI_FIXTURE_CAPTAIN_V2` command. For new matches set up for V2 only; every V1 match keeps V1. */
export function odiFixtureAutopilotStepV2(s: ODISession): ODICommand {
  return odiFixtureAutopilotStepWith(s, ODI_FIXTURE_CAPTAIN_V2_PARAMS);
}
