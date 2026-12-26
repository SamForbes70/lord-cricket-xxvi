/**
 * Career fixture captain V3 (`LC_FIXTURE_CAPTAIN_V3`): the computer's captain for computer-run T20 career fixtures that
 * are set up for it. Task 6 of the playability brief, owner items 261 and 267
 * (docs/pavilion/step12/T20_CAREER_TEMPO.md).
 *
 * V2 (`fixtureAutopilotStepV2`, fixture-policy-v2.ts) is unchanged and still plays every season that began with it: it
 * chooses the bowlers and never sets a batting plan, so every batter bats at aggression 2, intent NORMAL, for 20 overs.
 * V2's bowler choice also spends the best bowlers first and leaves the weakest to bowl overs 16 to 20. V3 adds:
 *
 * - the tactical captain's bowler choice, which keeps the best bowlers' last overs back for the death;
 * - a batting tempo for each batter in, by phase, wickets in hand, the batter's own skill and, in a chase, the rate
 *   still required;
 * - one bowling plan an over in overs 16 to 20.
 *
 * Pure and deterministic. It reads only public match state (score, wickets, balls, target, the batters in, the bowler,
 * fatigue) and the two elevens' ratings: no seed, no random draw, no future delivery. It issues only existing
 * `LC_T20_MATCH_V1` commands through the accepted command pipeline.
 */
import type { BowlingPlan, Player, T20Command } from "@lcxxvi/contracts";
import { canCompleteFixtureBowling, fixtureAutopilotStepV2 } from "./fixture-policy-v2.js";
import type { T20Session } from "./t20-match.js";

export const FIXTURE_CAPTAIN_V3_POLICY_ID = "LC_FIXTURE_CAPTAIN_V3" as const;

export type T20FixtureAggression = 0 | 1 | 2 | 3 | 4;
export type T20FixtureBattingPlan = Readonly<{ aggression: T20FixtureAggression; intent: "NORMAL" | "ROTATE" | "PROTECT" }>;

/** The public innings state the batting rule reads. `strikerSkill` and `partnerSkill` are the four batting skills added up. */
export type T20FixtureBattingView = Readonly<{
  inningsLegalBalls: number;
  inningsRuns: number;
  wicketsLost: number;
  targetToWin: number | null;
  strikerSkill: number | null;
  partnerSkill: number | null;
}>;

/**
 * The chase rules measured for item 267 (candidates registered in docs/pavilion/step12/T20_CAREER_TEMPO.md before any
 * run). `K0` is the tactical captain's own chase rule.
 */
export type T20FixtureChaseRule = "K0" | "K1" | "K2" | "K3" | "K4";

/** The rule in force: most chases won of the five on the tuning seeds, and its paired interval against K0 is above zero. */
export const T20_FIXTURE_CHASE_RULE: T20FixtureChaseRule = "K4";

const T20_INNINGS_BALLS = 120;
const POWERPLAY_TO_BALL = 36;
const DEATH_FROM_BALL = 90;
/** Below this sum of batting skills a batter is a tail-ender (`TAIL_BELOW` in packages/ai/src/batting-policy.ts). */
export const T20_FIXTURE_TAIL_BELOW = 175;

/**
 * Runs an over a side scores when it holds aggression 1, 2 or 3 through a phase, on the career match model: the forced
 * aggression table of docs/pavilion/stage-c/C7_AGGRESSION_BALANCE.md section 3 (levels 0 to 3 are identical in
 * calibrated-t20-03). A chase needing more than level 3 brings bats at 4.
 */
const LEVEL_RUN_RATES = {
  POWERPLAY: [5.09, 6.4, 8.44],
  MIDDLE: [6.52, 7.64, 8.97],
  DEATH: [5.58, 6.69, 8.37],
} as const;

const clamp = (n: number): T20FixtureAggression => Math.max(0, Math.min(4, n)) as T20FixtureAggression;

function assertView(view: T20FixtureBattingView): void {
  for (const v of [view.inningsLegalBalls, view.inningsRuns, view.wicketsLost])
    if (!Number.isInteger(v) || v < 0) throw new Error("LC_FIXTURE_CAPTAIN_V3_INVALID_VIEW");
  if (view.inningsLegalBalls > T20_INNINGS_BALLS || view.wicketsLost > 10) throw new Error("LC_FIXTURE_CAPTAIN_V3_INVALID_VIEW");
}

/**
 * Setting a total, before the tail-end rules: attack the powerplay while at most one is out, build in the middle, go
 * from over 12 with seven in hand, and go hard in the last five overs.
 */
function settingAggression(balls: number, inHand: number): number {
  const ballsLeft = Math.max(1, T20_INNINGS_BALLS - balls);
  let aggression = balls < POWERPLAY_TO_BALL ? (inHand >= 9 ? 3 : 2)
    : balls < DEATH_FROM_BALL ? (inHand >= 7 && balls >= 66 ? 3 : 2)
      : inHand >= 4 ? 4 : 3;
  if (ballsLeft <= 12) aggression = 4;
  if (inHand <= 3 && ballsLeft > 18) aggression = Math.min(aggression, balls >= DEATH_FROM_BALL ? 3 : 2);
  return aggression;
}

/** Chasing, before the tail-end rules. */
function chasingAggression(balls: number, inHand: number, needed: number, rule: T20FixtureChaseRule): number {
  const ballsLeft = Math.max(1, T20_INNINGS_BALLS - balls);
  const rate = (needed * 6) / ballsLeft;
  let aggression: number;
  if (rule === "K0" || rule === "K1") aggression = rate < 6 ? 1 : rate < 8 ? 2 : rate < 10 ? 3 : 4;
  else {
    const rates = LEVEL_RUN_RATES[balls < POWERPLAY_TO_BALL ? "POWERPLAY" : balls < DEATH_FROM_BALL ? "MIDDLE" : "DEATH"];
    aggression = 1 + rates.filter((levelRate) => rate > levelRate).length;
  }
  if (inHand <= 3 && rate < 10) aggression -= 1;
  if (inHand >= 6 && ballsLeft <= 30 && rate >= 8) aggression += 1;
  // K4: never slower than a side setting a total would be, unless the rate is already under a run a ball.
  if (rule === "K4" && rate >= 6) aggression = Math.max(aggression, settingAggression(balls, inHand));
  // The all-out slog in the powerplay costs more wickets than it is worth on the career model (C7, section 4).
  if (rule !== "K0" && rule !== "K2" && balls < POWERPLAY_TO_BALL) aggression = Math.min(aggression, 3);
  if (ballsLeft <= 6 && needed > ballsLeft) aggression = 4;
  return aggression;
}

/**
 * The batting plan for one batter in the middle as if he were about to face. Setting a total it is
 * `LC_T20_BATTING_POLICY_V3` (packages/ai/src/batting-policy.ts), the rule of the tactical captain people play against;
 * a deliberate copy, because scripts/check-boundaries.mjs does not let simulation import @lcxxvi/ai.
 * tests/unit/fixture-policy-v3.test.ts checks the two agree, and that `K0` agrees in a chase.
 */
export function t20FixtureBattingPlan(view: T20FixtureBattingView, rule: T20FixtureChaseRule): T20FixtureBattingPlan {
  assertView(view);
  const { inningsLegalBalls: balls, targetToWin } = view;
  const ballsLeft = Math.max(1, T20_INNINGS_BALLS - balls);
  const inHand = 10 - view.wicketsLost;
  const tail = view.strikerSkill !== null && view.strikerSkill < T20_FIXTURE_TAIL_BELOW;
  const tailPartner = view.partnerSkill !== null && view.partnerSkill < T20_FIXTURE_TAIL_BELOW;
  const settingDeath = targetToWin === null && balls >= DEATH_FROM_BALL;
  let aggression = targetToWin === null
    ? settingAggression(balls, inHand)
    : chasingAggression(balls, inHand, Math.max(0, targetToWin - view.inningsRuns), rule);
  // A tail-ender with a recognised batter at the other end gives him the strike; two tail-enders do not slog all out
  // until the last over of a first innings.
  if (tail && !tailPartner && (settingDeath ? ballsLeft > 6 : ballsLeft > 12)) aggression = Math.min(aggression, 2);
  if (tail && tailPartner && settingDeath && ballsLeft > 6) aggression = Math.min(aggression, 3);
  const plan = clamp(Math.max(aggression, 1));
  const rotate = (tail && !tailPartner && ballsLeft > 6) || (plan <= 2 && balls >= POWERPLAY_TO_BALL && balls < DEATH_FROM_BALL);
  return { aggression: plan, intent: rotate ? "ROTATE" : "NORMAL" };
}

/**
 * The bowling plan for an over in overs 16 to 20: a pace bowler goes for the yorker, a spinner keeps a good length, at
 * maximum effort while fresh (fatigue under 4,000 bp) and saving himself when tired (7,000 bp or more), the tactical
 * captain's effort rule. Null before the death: the engine's own plan stands.
 */
export function t20FixtureDeathPlan(inningsLegalBalls: number, bowlingStyle: string | null, fatigueBp: number): Pick<BowlingPlan, "length" | "effort"> | null {
  if (inningsLegalBalls < DEATH_FROM_BALL) return null;
  return { length: isPace(bowlingStyle) ? "YORKER" : "GOOD", effort: fatigueBp >= 7000 ? "CONSERVE" : fatigueBp < 4000 ? "MAXIMUM" : "NORMAL" };
}

const isPace = (style: string | null) => style === "FAST" || style === "MEDIUM";
/** The tactical captain's standing of a bowler (`t20BowlerSkill`), and for the death (`t20DeathSuitabilityV5`: 10% more for pace). */
function bowlerSkill(p: Readonly<Player>): number {
  const k = p.skills.T20;
  return 2 * k.control + 2 * k.movement + k.variation + k.stamina / 2;
}
const deathSkill = (p: Readonly<Player>) => (isPace(p.bowlingStyle) ? (bowlerSkill(p) * 110) / 100 : bowlerSkill(p));

/**
 * The bowler for the next over: the tactical captain's choice (`captainCore` in packages/ai/src/t20-captain.ts, a
 * deliberate copy, tested against it over whole matches). Before over 16 the best death bowlers keep up to two overs
 * each back until five are covered, and the best bowler with an over to spare bowls; from over 16 the best death bowler
 * bowls. The first preference after whom the rest of the innings can still be bowled is chosen.
 */
export function fixtureCaptainV3BowlerChoice(s: T20Session): string {
  const ledger = s.core.innings[s.core.activeInningsIndex]!;
  const { legalBalls, previousOverBowlerId: previous, bowlingTeamId } = ledger.innings;
  const field = s.setup.teams.find((t) => t.teamId === bowlingTeamId)!;
  const able = field.xi.filter((p) => p.bowlingStyle !== null && p.playerId !== field.keeperId);
  const oversLeft = (p: Readonly<Player>) => Math.floor((24 - ledger.bowling[p.playerId]!.legalBalls) / 6);
  const tired = (p: Readonly<Player>) => (s.core.fatigueBp[p.playerId] ?? 0) / 90;
  const byId = (a: Readonly<Player>, b: Readonly<Player>) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0);
  const candidates = able.filter((p) => p.playerId !== previous && ledger.bowling[p.playerId]!.legalBalls < 24);
  if (candidates.length === 0) throw new Error("LC_FIXTURE_CAPTAIN_V3_NO_ELIGIBLE_BOWLER");
  let order: Readonly<Player>[];
  if (legalBalls >= DEATH_FROM_BALL) order = [...candidates].sort((a, b) => deathSkill(b) - tired(b) - (deathSkill(a) - tired(a)) || byId(a, b));
  else {
    const reserve = new Map<string, number>();
    let toCover = 5;
    for (const p of [...able].sort((a, b) => deathSkill(b) - deathSkill(a) || byId(a, b))) {
      const kept = Math.min(2, oversLeft(p), toCover);
      reserve.set(p.playerId, kept);
      toCover -= kept;
    }
    const spare = (p: Readonly<Player>) => oversLeft(p) > reserve.get(p.playerId)!;
    order = [
      ...candidates.filter(spare).sort((a, b) => bowlerSkill(b) - tired(b) - (bowlerSkill(a) - tired(a)) || byId(a, b)),
      ...candidates.filter((p) => !spare(p)).sort((a, b) => deathSkill(a) - deathSkill(b) || byId(a, b)),
    ];
  }
  const oversToBowl = Math.ceil((T20_INNINGS_BALLS - legalBalls) / 6);
  const feasible = order.find((p) => canCompleteFixtureBowling(
    oversToBowl - 1, able.map((b) => ({ playerId: b.playerId, oversLeft: b === p ? Math.max(0, oversLeft(b) - 1) : oversLeft(b) })), p.playerId,
  ));
  return (feasible ?? order[0]!).playerId;
}

/** One command of the V3 family: V2's command with V3's bowler, and the plans above set first wherever they differ from the ones in force. */
export function fixtureAutopilotStepV3With(s: T20Session, rule: T20FixtureChaseRule): T20Command {
  const v2 = fixtureAutopilotStepV2(s);
  if (v2.kind === "SET_BOWLER") return { ...v2, payload: { ...v2.payload, bowlerId: fixtureCaptainV3BowlerChoice(s) } };
  if (s.core.phase !== "READY") return v2;
  const innings = s.core.innings[s.core.activeInningsIndex]!.innings;
  const base = { commandId: `fc3-${String(s.revision + 1).padStart(6, "0")}`, expectedRevision: s.revision };
  const side = (teamId: string) => s.setup.teams.find((t) => t.teamId === teamId)!.xi;
  const batting = side(innings.battingTeamId);
  const skillOf = (id: string | null) => {
    const k = batting.find((p) => p.playerId === id)?.skills.T20;
    return k ? k.timing + k.power + k.defence + k.rotation : null;
  };
  const ends = innings.strikerEnd === "NORTH" ? [innings.northBatterId, innings.southBatterId] : [innings.southBatterId, innings.northBatterId];
  // The whole over is bowled on one command, so both batters are given their plan before it.
  for (const [index, playerId] of ends.entries()) {
    if (playerId === null) continue;
    const plan = t20FixtureBattingPlan({
      inningsLegalBalls: innings.legalBalls, inningsRuns: innings.runs, wicketsLost: innings.wickets, targetToWin: innings.targetToWin ?? null,
      strikerSkill: skillOf(playerId), partnerSkill: skillOf(ends[1 - index]!),
    }, rule);
    const current = s.core.battingPlans[playerId] ?? { aggression: 2, intent: "NORMAL" as const };
    if (current.aggression === plan.aggression && current.intent === plan.intent) continue;
    return { ...base, actorId: `AI:${innings.battingTeamId}`, kind: "SET_BATTING_PLAN", payload: { playerId, aggression: plan.aggression, intent: plan.intent } };
  }
  const bowling = s.core.bowlingPlan;
  if (bowling) {
    const bowler = side(innings.bowlingTeamId).find((p) => p.playerId === bowling.bowlerId);
    const plan = t20FixtureDeathPlan(innings.legalBalls, bowler?.bowlingStyle ?? null, s.core.fatigueBp[bowling.bowlerId] ?? 0);
    if (plan && (plan.length !== bowling.length || plan.effort !== bowling.effort)) {
      return { ...base, actorId: `AI:${innings.bowlingTeamId}`, kind: "SET_BOWLING_PLAN",
        payload: { bowlerId: bowling.bowlerId, line: bowling.line, length: plan.length, variationId: bowling.variationId, effort: plan.effort } };
    }
  }
  return v2;
}

/** `LC_FIXTURE_CAPTAIN_V3`: the V3 family with the chosen chase rule. */
export function fixtureAutopilotStepV3(s: T20Session): T20Command {
  return fixtureAutopilotStepV3With(s, T20_FIXTURE_CHASE_RULE);
}
