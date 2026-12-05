/**
 * Stage E research slice E3 (the third registered red-ball round, owner approval of 5 December 2026): the research
 * red-ball captain rule `LC_E3_RESEARCH_RED5_CAPTAIN_V3`, its registered tuning grid and its tuning objective.
 *
 * RESEARCH ONLY. Nothing here is reachable from the game; the game's captain (`adviseRed5Captain`,
 * LC_RED5_TACTICAL_CAPTAIN_V1), `tacticalRed5Step` and E2's V2 (scripts/stage-e/e2-captain.ts) are not changed.
 * Registered in docs/pavilion/stage-e/E3_RED_BALL_ROUND_3.md, Part A, before any V3 arm was run.
 *
 * V3 is V1 with profile BALANCED in every decision except declarations and the follow-on, which it replaces (as V2 did):
 *  - First innings (innings 1, fewer than 10 down): declare at `firstCap` runs or more; or at `firstRuns` or more when
 *    at least `firstWickets` wickets are down or the innings has lasted at least `firstOvers` overs.
 *  - Third innings (innings 3, batting side ahead overall, fewer than 10 down), with R the overs left in the match
 *    (V1's own estimate, `remainingMatchOvers`): never when R < `thirdMinOvers`; declare when the lead is at least
 *    `thirdRate` x R, or when R >= `thirdBigMinOvers` and the lead is at least `thirdBigLead`.
 *  - Second and fourth innings: never.
 *  - Follow-on (lead of 200 or more): enforce when the lead is at least `followOnLead`; otherwise bat again.
 */
import type { Red5Command } from "@lcxxvi/contracts";
import { adviseRed5Captain, type Red5TacticalPublicView } from "@lcxxvi/ai";
import { red5FixtureAutopilotStep, type Red5Session } from "@lcxxvi/simulation";
import { publicRed5CaptainView } from "../../apps/batch/src/tactical-match.js";
import { remainingMatchOvers, v2EnforceFollowOn, v2ShouldDeclare } from "./e2-captain.js";
import {
  chaseOutcome, completed, computeMetrics, played, round, type Metrics, type RedMatchRecord,
} from "./red-ball-metrics.js";

export const RESEARCH_CAPTAIN_V3 = "LC_E3_RESEARCH_RED5_CAPTAIN_V3" as const;

export type V3Params = {
  /** First innings. */
  firstRuns: number; firstWickets: number; firstOvers: number; firstCap: number;
  /** Third innings. */
  thirdRate: number; thirdMinOvers: number; thirdBigLead: number; thirdBigMinOvers: number;
  /** Follow-on. */
  followOnLead: number;
};

/** Constants fixed at registration (Part A, A2), shared by every grid point. */
export const V3_FIXED = { firstWickets: 6, firstOvers: 150, firstCap: 600, thirdMinOvers: 60, thirdBigMinOvers: 90, followOnLead: 300 } as const;

/** The registered tuning grid (Part A, A3): 2 x 2 x 2 over firstRuns, thirdRate and thirdBigLead. */
export const V3_GRID: Readonly<Record<string, V3Params>> = Object.fromEntries(
  [450, 500].flatMap((firstRuns) => [2.5, 3.0].flatMap((thirdRate) => [400, 450].map((thirdBigLead) => ({ firstRuns, thirdRate, thirdBigLead })))).map((p, i) => [
    `g${i + 1}`, { ...V3_FIXED, ...p },
  ]),
);

type DeclareView = Pick<Red5TacticalPublicView, "inningsIndex" | "inningsRuns" | "inningsLegalBalls" | "wicketsLost" | "leadRuns" | "day" | "localSeconds" | "dayLegalBalls" | "finalHourActive" | "finalHourBallsRemaining">;

/** Declaration rule V3. */
export function v3ShouldDeclare(v: DeclareView, p: V3Params): boolean {
  if (v.wicketsLost >= 10) return false;
  if (v.inningsIndex === 0) {
    if (v.inningsRuns >= p.firstCap) return true;
    return v.inningsRuns >= p.firstRuns && (v.wicketsLost >= p.firstWickets || v.inningsLegalBalls >= 6 * p.firstOvers);
  }
  if (v.inningsIndex === 2 && v.leadRuns > 0) {
    const R = remainingMatchOvers(v);
    if (R < p.thirdMinOvers) return false;
    return v.leadRuns >= p.thirdRate * R || (R >= p.thirdBigMinOvers && v.leadRuns >= p.thirdBigLead);
  }
  return false;
}

/** Follow-on rule V3: from the lead only. */
export function v3EnforceFollowOn(leadRuns: number, p: V3Params): boolean {
  return leadRuns >= p.followOnLead;
}

/** The two decisions a research captain replaces; everything else is V1's advice. */
export type CaptainRules = {
  declare: (view: Red5TacticalPublicView, session: Readonly<Red5Session>) => boolean;
  enforceFollowOn: (view: Red5TacticalPublicView) => boolean;
};

function slotsSignature(slots: readonly { slotId: string; playerId: string }[]): string {
  return [...slots].sort((a, b) => a.playerId.localeCompare(b.playerId)).map((s) => `${s.playerId}:${s.slotId}`).join("|");
}
export function matchRunsPerOver(s: Readonly<Red5Session>): number {
  const runs = s.core.innings.reduce((a, l) => a + l.innings.runs, 0);
  const balls = s.core.innings.reduce((a, l) => a + l.innings.legalBalls, 0);
  return balls > 0 ? (6 * runs) / balls : NaN;
}

/**
 * One captain command: E2's `researchCaptainV2Step` step for step (itself `tacticalRed5Step`, profile BALANCED, with
 * the bowling plan sent with its own fields only), with the declaration and follow-on decisions taken from `rules`.
 * With `V2_RULES` it gives V2's commands (unit test).
 */
export function researchCaptainStep(session: Readonly<Red5Session>, rules: CaptainRules): Red5Command {
  const fallback = red5FixtureAutopilotStep(session as Red5Session);
  const view = publicRed5CaptainView(session, "BALANCED");
  if (!view) return fallback;
  const v1 = adviseRed5Captain(view);
  const base = { expectedRevision: session.revision, commandId: `tactical-red5-${String(session.revision + 1).padStart(6, "0")}` };
  const c = session.core;
  if (c.phase === "AWAITING_FOLLOW_ON") {
    const enforcingTeamId = c.innings[0]!.innings.battingTeamId;
    return { ...base, actorId: `AI:${enforcingTeamId}`, kind: "CHOOSE_FOLLOW_ON", payload: { teamId: enforcingTeamId, enforce: rules.enforceFollowOn(view) } } as Red5Command;
  }
  const i = c.innings[c.activeInningsIndex]!.innings;
  if (view.newBallAvailable && v1.takeNewBall) {
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "TAKE_NEW_BALL", payload: { teamId: i.bowlingTeamId } } as Red5Command;
  }
  if (c.phase === "AWAITING_BOWLER" && v1.preferredBowlerId) {
    return { ...base, actorId: `AI:${i.bowlingTeamId}`, kind: "SET_BOWLER", payload: { teamId: i.bowlingTeamId, bowlerId: v1.preferredBowlerId } } as Red5Command;
  }
  if (c.phase !== "READY") return fallback;
  if (rules.declare(view, session)) {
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

/** E2's V2 decisions in the generic step (used only to prove the step matches `researchCaptainV2Step`). */
export const V2_RULES: CaptainRules = {
  declare: (view, s) => v2ShouldDeclare(view, matchRunsPerOver(s)),
  enforceFollowOn: (view) => v2EnforceFollowOn(remainingMatchOvers(view), view.leadRuns, view.inningsLegalBalls / 6),
};
export function v3Rules(p: V3Params): CaptainRules {
  return { declare: (view) => v3ShouldDeclare(view, p), enforceFollowOn: (view) => v3EnforceFollowOn(view.leadRuns, p) };
}
export function researchCaptainV3Step(p: V3Params): (s: Red5Session) => Red5Command {
  const rules = v3Rules(p);
  return (s) => researchCaptainStep(s, rules);
}
/**
 * The registered choice (Part A, A5), committed before any measurement arm: g4, the smallest J_cap on the tuning seeds.
 * `LC_E3_RESEARCH_RED5_CAPTAIN_V3` means V3 at these values.
 */
export const V3_CHOSEN_POINT = "g4" as const;
/** A grid point by id (g1 to g8). */
export function v3GridPoint(id: string): V3Params {
  const p = V3_GRID[id];
  if (!p) throw new Error(`UNKNOWN_V3_GRID_POINT ${id}`);
  return p;
}

/**
 * The captain objective (Part A, A4), train figures only: J_cap = sum ((game - real) / scale)^2 over `V3_OBJECTIVE_TERMS`,
 * each scale the half-width of the real train split's match-bootstrap 95% interval (E2's bootstrap, 200 replicates,
 * seed 20261204), and for first innings of 600 or more the half-width of its Wilson 95% interval.
 */
export const V3_OBJECTIVE_TERMS: readonly (readonly [string, number])[] = [
  ["result.draw.rate", 0.0305],
  ["followOn.enforcedGivenAvailable", 0.0912],
  ["inn1.declared.rate", 0.0357],
  ["inn3.declared.rate", 0.0452],
  ["inn1.600plus.rate", 0.0152],
  ["chase.target.mean", 17.14],
  ["chase.win.rate", 0.0553],
  ["chase.draw.rate", 0.0329],
  ["result.inningsWin.rate", 0.0349],
  ["chase.under150.share", 0.0457],
  ["chase.150to249.share", 0.0391],
  ["chase.250to349.share", 0.0386],
  ["chase.350plus.share", 0.0541],
];

/** computeMetrics plus the captain measures E3 reports that it lacks. */
export function captainMetrics(records: readonly RedMatchRecord[]): Metrics {
  const m = computeMetrics(records);
  const p = played(records);
  const firsts = p.map((x) => x.innings[0]).filter((x) => !!x && completed(x));
  m["inn1.600plus.rate"] = firsts.length ? firsts.filter((x) => x!.runs >= 600).length / firsts.length : NaN;
  m["inn1.declared.runs.mean"] = mean(firsts.filter((x) => x!.end === "DECLARED").map((x) => x!.runs));
  m["chase350.perMatch.rate"] = p.length ? p.filter((x) => x.innings.length === 4 && (x.innings[3]!.target ?? 0) >= 350 && chaseOutcome(x) === 1).length / p.length : NaN;
  m["target350.perMatch.rate"] = p.length ? p.filter((x) => x.innings.length === 4 && (x.innings[3]!.target ?? 0) >= 350).length / p.length : NaN;
  return m;
}
function mean(xs: readonly number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
}

export function captainObjective(real: Metrics, game: Metrics): { J: number; terms: Record<string, { real: number; game: number; contribution: number }> } {
  let J = 0;
  const terms: Record<string, { real: number; game: number; contribution: number }> = {};
  for (const [id, scale] of V3_OBJECTIVE_TERMS) {
    const r = real[id]!, g = game[id]!;
    const c = Number.isFinite(g) && Number.isFinite(r) ? ((g - r) / scale) ** 2 : 1e6;
    J += c;
    terms[id] = { real: round(r, 4), game: round(g, 4), contribution: round(c, 3) };
  }
  return { J: round(J, 3), terms };
}
