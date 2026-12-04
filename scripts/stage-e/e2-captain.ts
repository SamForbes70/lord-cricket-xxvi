/**
 * Stage E research slice E2 (amendment of 4 December 2026): a research red-ball captain rule, versioned
 * `LC_E2_RESEARCH_RED5_CAPTAIN_V2`, and the red-ball form of D1's team-spread offset (A11).
 *
 * RESEARCH ONLY. Nothing here is reachable from the game; the game's captain (`adviseRed5Captain`,
 * LC_RED5_TACTICAL_CAPTAIN_V1) and `tacticalRed5Step` are not changed. Registered in
 * docs/pavilion/stage-e/E2_RED_BALL_ROUND_2.md, Amendment 1, before any arm that uses it was run.
 *
 * The V2 rule is V1 with profile BALANCED in every decision except two, which it replaces:
 *  - Declarations (`v2ShouldDeclare`), from the lead, the time left and the scoring rate:
 *    first innings (innings 1, fewer than 10 wickets down): declare at 650 runs or more, or at 450 or more when fewer
 *    than 270 overs of the match remain;
 *    third innings (innings 3, batting side ahead overall, fewer than 10 down): with R overs left and c the match's
 *    scoring rate so far plus 0.5, clamped to 3.0 to 4.5 runs an over, declare when R >= 60 and the lead is at least
 *    c x R, or when R >= 90 and the lead is 500 or more; never with fewer than 60 overs left;
 *    second and fourth innings: never.
 *  - The follow-on (`v2EnforceFollowOn`), from the match state: enforce when at most 230 overs remain, or when the lead
 *    is 300 or more and the side following on was bowled out in fewer than 75 overs; otherwise bat again.
 * R is V1's own estimate of the overs left in the match (`estimateRemainingMatchOvers` in packages/ai red5-captain.ts,
 * private there and copied here unchanged).
 */
import type { Red5Command } from "@lcxxvi/contracts";
import { adviseRed5Captain, type Red5TacticalPublicView } from "@lcxxvi/ai";
import { red5FixtureAutopilotStep, type Red5Session } from "@lcxxvi/simulation";
import { publicRed5CaptainView } from "../../apps/batch/src/tactical-match.js";
import { clubOffset } from "../stage-d/d1-odi-game.js";

export const RESEARCH_CAPTAIN_V2 = "LC_E2_RESEARCH_RED5_CAPTAIN_V2" as const;

/** V1's estimate of the overs left in the match (packages/ai red5-captain.ts, copied unchanged). */
export function remainingMatchOvers(v: Pick<Red5TacticalPublicView, "day" | "localSeconds" | "dayLegalBalls" | "finalHourActive" | "finalHourBallsRemaining">): number {
  if (v.finalHourActive) return Math.floor(v.finalHourBallsRemaining / 6) + Math.max(0, 5 - v.day) * 90;
  const byOvers = Math.max(0, 90 - Math.floor(v.dayLegalBalls / 6));
  const byClock = Math.max(0, Math.floor((18 * 3600 - v.localSeconds) / 240));
  return Math.min(byOvers, Math.max(15, byClock)) + Math.max(0, 5 - v.day) * 90;
}

/** Declaration rule V2. `matchRunsPerOver` is all runs of the match so far per over bowled. */
export function v2ShouldDeclare(v: Pick<Red5TacticalPublicView, "inningsIndex" | "inningsRuns" | "wicketsLost" | "leadRuns" | "day" | "localSeconds" | "dayLegalBalls" | "finalHourActive" | "finalHourBallsRemaining">, matchRunsPerOver: number): boolean {
  if (v.wicketsLost >= 10) return false;
  const R = remainingMatchOvers(v);
  if (v.inningsIndex === 0) return v.inningsRuns >= 650 || (v.inningsRuns >= 450 && R < 270);
  if (v.inningsIndex === 2 && v.leadRuns > 0) {
    if (R < 60) return false;
    const c = Math.min(4.5, Math.max(3.0, (Number.isFinite(matchRunsPerOver) ? matchRunsPerOver : 3.0) + 0.5));
    return v.leadRuns >= c * R || (R >= 90 && v.leadRuns >= 500);
  }
  return false;
}

/** Follow-on rule V2: `followingOnOvers` is the length in overs of the innings that left the side 200 or more behind. */
export function v2EnforceFollowOn(remainingOvers: number, leadRuns: number, followingOnOvers: number): boolean {
  return remainingOvers <= 230 || (leadRuns >= 300 && followingOnOvers < 75);
}

function slotsSignature(slots: readonly { slotId: string; playerId: string }[]): string {
  return [...slots].sort((a, b) => a.playerId.localeCompare(b.playerId)).map((s) => `${s.playerId}:${s.slotId}`).join("|");
}
function matchRunsPerOver(s: Readonly<Red5Session>): number {
  const runs = s.core.innings.reduce((a, l) => a + l.innings.runs, 0);
  const balls = s.core.innings.reduce((a, l) => a + l.innings.legalBalls, 0);
  return balls > 0 ? (6 * runs) / balls : NaN;
}

/**
 * One captain command under V2: `tacticalRed5Step` (apps/batch, profile BALANCED) step for step, with V1's declaration
 * and follow-on advice replaced by V2's, and the bowling plan sent with its own fields only (the harness's
 * `cleanBowlingPlan` workaround).
 */
export function researchCaptainV2Step(session: Readonly<Red5Session>): Red5Command {
  const fallback = red5FixtureAutopilotStep(session as Red5Session);
  const view = publicRed5CaptainView(session, "BALANCED");
  if (!view) return fallback;
  const v1 = adviseRed5Captain(view);
  const base = { expectedRevision: session.revision, commandId: `tactical-red5-${String(session.revision + 1).padStart(6, "0")}` };
  const c = session.core;
  if (c.phase === "AWAITING_FOLLOW_ON") {
    const enforcingTeamId = c.innings[0]!.innings.battingTeamId;
    const enforce = v2EnforceFollowOn(remainingMatchOvers(view), view.leadRuns, view.inningsLegalBalls / 6);
    return { ...base, actorId: `AI:${enforcingTeamId}`, kind: "CHOOSE_FOLLOW_ON", payload: { teamId: enforcingTeamId, enforce } } as Red5Command;
  }
  const i = c.innings[c.activeInningsIndex]!.innings;
  if (view.newBallAvailable && v1.takeNewBall) {
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "TAKE_NEW_BALL", payload: { teamId: i.bowlingTeamId } } as Red5Command;
  }
  if (c.phase === "AWAITING_BOWLER" && v1.preferredBowlerId) {
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLER", payload: { teamId: i.bowlingTeamId, bowlerId: v1.preferredBowlerId } } as Red5Command;
  }
  if (c.phase !== "READY") return fallback;
  if (v2ShouldDeclare(view, matchRunsPerOver(session))) {
    return { ...base, actorId: `AI:${i.battingTeamId}`, kind: "DECLARE", payload: { teamId: i.battingTeamId } } as Red5Command;
  }
  const striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
  const currentBat = striker ? c.battingPlans[striker] : undefined;
  if (striker && (currentBat?.aggression !== v1.aggression || currentBat?.intent !== v1.battingIntent)) {
    return { ...base, actorId: `AI:${i.battingTeamId}`, kind: "SET_BATTING_PLAN", payload: { playerId: striker, aggression: v1.aggression, intent: v1.battingIntent } } as Red5Command;
  }
  const b = c.bowlingPlan;
  if (b && (b.length !== v1.bowlingLength || b.effort !== v1.bowlingEffort)) {
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLING_PLAN",
      payload: { bowlerId: b.bowlerId, line: b.line, length: v1.bowlingLength, variationId: b.variationId, effort: v1.bowlingEffort } } as Red5Command;
  }
  if (i.bowlerId && i.legalBalls % 6 === 0 && slotsSignature(c.fieldSlots) !== slotsSignature(v1.fieldSlots)) {
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_FIELD", payload: { teamId: i.bowlingTeamId, fieldSlots: [...v1.fieldSlots] } } as Red5Command;
  }
  return fallback;
}

/**
 * A11 (red-ball form of D1's `withTeamSpread`, same rule, quantiles and club order): the batting club's offset
 * round(k x q) is added to the striker's batting ratings and the bowling club's to the bowler's control, movement and
 * variation, each clamped to 10 to 90, in the research generator's request only. The world and set-up are unchanged.
 */
export function withRedTeamSpread(input: { request: unknown; variationRating: number }, s: Readonly<Red5Session>, k: number): { request: unknown; variationRating: number } {
  if (k === 0) return input;
  const l = s.core.innings[s.core.activeInningsIndex]!.innings;
  const bat = clubOffset(l.battingTeamId, k), bowl = clubOffset(l.bowlingTeamId, k);
  const c = (v: number, d: number) => Math.max(10, Math.min(90, v + d));
  const r = input.request as { batting: Record<string, number>; bowling: Record<string, number> };
  const b = r.batting, w = r.bowling;
  return {
    request: {
      ...r,
      batting: { ...r.batting, defenceRating: c(b.defenceRating!, bat), timingRating: c(b.timingRating!, bat), powerRating: c(b.powerRating!, bat),
        rotationRating: c(b.rotationRating!, bat), vsPaceRating: c(b.vsPaceRating!, bat), vsSpinRating: c(b.vsSpinRating!, bat) },
      bowling: { ...r.bowling, controlRating: c(w.controlRating!, bowl), movementRating: c(w.movementRating!, bowl) },
    },
    variationRating: c(input.variationRating, bowl),
  };
}
