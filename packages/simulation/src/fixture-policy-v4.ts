/**
 * Career fixture captain V4 (`LC_FIXTURE_CAPTAIN_V4`): the computer's captain for a match between computer clubs on
 * LC_T20_MATCH_ROSTER_V4, where bowlers have stamina, choose their own ball, and decisions can be reviewed. Owner item 392;
 * marks and result in docs/pavilion/step13/FIXTURE_CAPTAIN_V4.md.
 *
 * NOTHING USES IT. It failed its marks, and the owner chose V3 with the review captain's answers for careers (item 401). It is
 * kept so that the measurement can be run again.
 *
 * V3 (fixture-policy-v3.ts) is unchanged and still plays every career match. V4 keeps V3's batting plans and the order in which
 * V3 prefers its bowlers, and changes what V3 gets wrong on this engine:
 *
 * - tiredness runs to 10,000 here and to a few hundred on calibrated-t20-03, so it is weighed as captain V9 weighs it;
 * - effort is spent as V9 spends it (packages/ai/src/pace-captain.ts);
 * - no length is ordered: the bowler chooses the ball;
 * - a decision waiting for a review is answered.
 *
 * Pure and deterministic. It reads the match in the open: score, wickets, balls, target, who is in, both elevens' ratings, its own
 * bowlers' stamina, and the public note of a decision. No seed, no draw, no future ball, no hidden answer to an appeal.
 */
import type { BowlingPlan, Player, T20Command } from "@lcxxvi/contracts";
import type { T20CommandV6, T20ReviewNote } from "@lcxxvi/contracts/t20-review";
import { canCompleteFixtureBowling } from "./fixture-policy-v2.js";
import { fixtureAutopilotStepV3, T20_FIXTURE_TAIL_BELOW } from "./fixture-policy-v3.js";
import { rosterT20ReviewMatchAsV5, rosterT20ReviewNoteFor, type RosterT20SessionV4 } from "./roster-t20-review-match.js";
import { t20BowlerSummaries, type T20Session } from "./t20-match.js";

export const FIXTURE_CAPTAIN_V4_POLICY_ID = "LC_FIXTURE_CAPTAIN_V4" as const;

const INNINGS_BALLS = 120;
const DEATH_FROM_BALL = 90;
/**
 * V9's figures. A deliberate copy of packages/ai/src/pace-captain.ts, because scripts/check-boundaries.mjs does not let
 * simulation import @lcxxvi/ai; tests/unit/fixture-policy-v4.test.ts checks that the two agree.
 */
const REST_BELOW_BP = 3500;
const KEEP_FOR_DEATH_BP = 4500;
const NEW_BATTER_BALLS = 6;

type Effort = BowlingPlan["effort"];
type Bowler = NonNullable<ReturnType<typeof t20BowlerSummaries>>["own"];
export type FixtureEffortView = Readonly<{ bowler: Bowler; flatOutFloorBp: number; legalBalls: number; wicketsLost: number; strikerBallsFaced: number; strikerIsTail: boolean }>;

/** Rating points taken off a bowler for stamina spent: one for every 4.5%, and out of the running when a pace bowler needs rest. */
export const fixtureTirednessV4 = (b: Pick<Bowler, "pace" | "staminaBp">): number => (b.pace && b.staminaBp < REST_BELOW_BP ? 10000 : Math.floor((10000 - b.staminaBp) / 5)) / 90;

/** The effort for the balls left in this over. */
export function fixtureEffortV4(v: FixtureEffortView): Effort {
  const { bowler } = v, death = v.legalBalls >= DEATH_FROM_BALL, tired = 10000 - bowler.staminaBp;
  const planned: Effort = tired >= 7000 ? "CONSERVE" : death && tired < 4000 ? "MAXIMUM" : "NORMAL", held = planned === "MAXIMUM" ? "NORMAL" : planned;
  if (bowler.staminaBp < v.flatOutFloorBp) return held;
  if (!bowler.pace) return planned;
  const ballsLeft = 6 - (v.legalBalls % 6), leaves = bowler.staminaBp - bowler.flatOutCostBp;
  // An over at 160 costs the same for one ball as for six: once paid the rest is flat out, and it is not started late in an over.
  if (bowler.reaches160 && bowler.fearsomeNow) return "MAXIMUM";
  if (bowler.reaches160 && ballsLeft < 4) return held;
  if (death) return leaves >= REST_BELOW_BP || bowler.oversLeft < 1 || (bowler.oversLeft === 1 && ballsLeft === 6) ? "MAXIMUM" : "NORMAL";
  const newBatter = v.strikerBallsFaced < NEW_BATTER_BALLS && v.wicketsLost > 0;
  return (v.legalBalls < 6 || newBatter || v.strikerIsTail) && leaves >= KEEP_FOR_DEATH_BP ? "MAXIMUM" : planned;
}

const isPace = (style: string | null) => style === "FAST" || style === "MEDIUM";
/** V3's standing of a bowler, and for the death. */
export function fixtureBowlerSkill(p: Readonly<Player>): number {
  const k = p.skills.T20;
  return 2 * k.control + 2 * k.movement + k.variation + k.stamina / 2;
}
const deathSkill = (p: Readonly<Player>) => (isPace(p.bowlingStyle) ? (fixtureBowlerSkill(p) * 110) / 100 : fixtureBowlerSkill(p));
const summary = (s: T20Session, playerId: string) => {
  const known = t20BowlerSummaries(s, playerId);
  if (!known) throw new Error("LC_FIXTURE_CAPTAIN_V4_NEEDS_BALL_CHOICE_MATCH");
  return known;
};

/** V3's choice of the next bowler, with tiredness weighed for this engine. */
export function fixtureCaptainV4BowlerChoice(s: T20Session): string {
  const ledger = s.core.innings[s.core.activeInningsIndex]!, { legalBalls, previousOverBowlerId: previous, bowlingTeamId } = ledger.innings;
  const field = s.setup.teams.find((t) => t.teamId === bowlingTeamId)!;
  const able = field.xi.filter((p) => p.bowlingStyle !== null && p.playerId !== field.keeperId);
  const oversLeft = (p: Readonly<Player>) => Math.floor((24 - ledger.bowling[p.playerId]!.legalBalls) / 6);
  const byId = (a: Readonly<Player>, b: Readonly<Player>) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0);
  const candidates = able.filter((p) => p.playerId !== previous && ledger.bowling[p.playerId]!.legalBalls < 24);
  if (candidates.length === 0) throw new Error("LC_FIXTURE_CAPTAIN_V4_NO_ELIGIBLE_BOWLER");
  const tired = new Map(candidates.map((p) => [p.playerId, fixtureTirednessV4(summary(s, p.playerId).own)]));
  const best = (skill: (p: Readonly<Player>) => number) => (a: Readonly<Player>, b: Readonly<Player>) =>
    skill(b) - tired.get(b.playerId)! - (skill(a) - tired.get(a.playerId)!) || byId(a, b);
  let order: Readonly<Player>[];
  if (legalBalls >= DEATH_FROM_BALL) order = [...candidates].sort(best(deathSkill));
  else {
    const reserve = new Map<string, number>();
    let toCover = 5;
    for (const p of [...able].sort((a, b) => deathSkill(b) - deathSkill(a) || byId(a, b))) {
      const kept = Math.min(2, oversLeft(p), toCover);
      reserve.set(p.playerId, kept);
      toCover -= kept;
    }
    const spare = (p: Readonly<Player>) => oversLeft(p) > reserve.get(p.playerId)!;
    order = [...candidates.filter(spare).sort(best(fixtureBowlerSkill)), ...candidates.filter((p) => !spare(p)).sort((a, b) => deathSkill(a) - deathSkill(b) || byId(a, b))];
  }
  const oversToBowl = Math.ceil((INNINGS_BALLS - legalBalls) / 6);
  const feasible = order.filter((p) => canCompleteFixtureBowling(
    oversToBowl - 1, able.map((b) => ({ playerId: b.playerId, oversLeft: b === p ? Math.max(0, oversLeft(b) - 1) : oversLeft(b) })), p.playerId,
  ));
  // A pace bowler who needs rest bowls only when nobody else can.
  const rested = feasible.find((p) => { const { own } = summary(s, p.playerId); return !own.pace || own.staminaBp >= REST_BELOW_BP; });
  return (rested ?? feasible[0] ?? order[0]!).playerId;
}

/** The change of effort the fielding side wants before the next ball, or null. The length and the kind of ball stay the bowler's. */
export function fixtureEffortCommandV4(s: T20Session): T20Command | null {
  const plan = s.core.bowlingPlan, ledger = s.core.innings[s.core.activeInningsIndex];
  if (s.core.phase !== "READY" || !plan || !ledger) return null;
  const { innings } = ledger, strikerId = innings.strikerEnd === "NORTH" ? innings.northBatterId : innings.southBatterId;
  const k = s.setup.teams.find((t) => t.teamId === innings.battingTeamId)!.xi.find((p) => p.playerId === strikerId)?.skills.T20;
  const { own, flatOutFloorBp } = summary(s, plan.bowlerId);
  const effort = fixtureEffortV4({
    bowler: own, flatOutFloorBp, legalBalls: innings.legalBalls, wicketsLost: innings.wickets, strikerBallsFaced: strikerId ? ledger.batting[strikerId]?.ballsFaced ?? 0 : 0,
    strikerIsTail: k ? k.timing + k.power + k.defence + k.rotation < T20_FIXTURE_TAIL_BELOW : false,
  });
  if (effort === plan.effort) return null;
  return { commandId: `fc4-${String(s.revision + 1).padStart(6, "0")}`, expectedRevision: s.revision, actorId: `AI:${innings.bowlingTeamId}`, kind: "SET_BOWLING_PLAN",
    payload: { bowlerId: plan.bowlerId, line: plan.line, length: plan.length, variationId: plan.variationId, effort } };
}

/**
 * One command of `LC_FIXTURE_CAPTAIN_V4`. `reviews` is the computer clubs' rule for a review, `captainReviews` of
 * @lcxxvi/ai/review-captain, handed in because simulation may not import it. It is given the public note and nothing else.
 */
export function fixtureAutopilotStepV4(session: RosterT20SessionV4, reviews: (note: T20ReviewNote) => boolean): T20CommandV6 {
  const base = { commandId: `fc4-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision }, waiting = session.core.reviews.pending;
  if (waiting) return { ...base, actorId: `AI:${waiting.reviewTeamId}`, kind: "REVIEW_DECISION", payload: { teamId: waiting.reviewTeamId, review: reviews(rosterT20ReviewNoteFor(session)!) } };
  const s = rosterT20ReviewMatchAsV5(session), v3 = fixtureAutopilotStepV3(s);
  if (v3.kind === "SET_BOWLER") return { ...v3, ...base, payload: { ...v3.payload, bowlerId: fixtureCaptainV4BowlerChoice(s) } };
  // V3 sets both batters' plans first. Its orders to the bowler are left out, and V4's effort takes their place.
  return { ...(v3.kind === "SET_BOWLING_PLAN" || v3.kind === "ADVANCE" ? fixtureEffortCommandV4(s) ?? { actorId: "SYSTEM", kind: "ADVANCE" as const, payload: { scope: "OVER" as const } } : v3), ...base };
}
