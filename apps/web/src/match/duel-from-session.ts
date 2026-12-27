import { isCalledBall, isSpellPlan, type BallKind } from "@lcxxvi/contracts/ball-record";
import { t20BowlerOnNow, type T20Session } from "@lcxxvi/simulation";
import { buildDuelView, type BallOrder, type DuelView, type SpellPlanName } from "./duel-view.js";
import { isBallChoiceMatch } from "./side-view.js";

/**
 * `View.duel` for a match as the engine holds it, or undefined for any match that records no balls. For the match worker
 * only: it reads the session. `hidden` is the side the computer captains (`computerSideOf`), or null when there is none.
 */
export function duelViewOf(s: T20Session, hidden: string | null): DuelView | undefined {
  const innings = s.core.innings[s.core.activeInningsIndex]?.innings;
  if (!isBallChoiceMatch(s) || !innings) return undefined;
  const now = t20BowlerOnNow(s), length = s.core.bowlingPlan?.length;
  const standing = (id: string) => (isSpellPlan(id) ? { by: "SPELL_PLAN" as const, plan: id.slice("plan-".length).toUpperCase() as SpellPlanName } : { by: "BOWLER" as const });
  const order: BallOrder = now && length && isCalledBall(now.order) ? { by: "CALLED", ball: { kind: now.order as BallKind, length }, then: standing(now.then) } : standing(now?.order ?? "");
  return buildDuelView({
    events: s.events, inningsIndex: innings.index, strikerId: innings.strikerEnd === "NORTH" ? innings.northBatterId : innings.southBatterId,
    players: new Map(s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, { playerId: p.playerId, teamId: t.teamId, bowlingStyle: p.bowlingStyle ?? null, batHand: p.batHand }] as const))),
    controls: s.setup.teams.map((t) => t.teamId).filter((id) => id !== hidden),
    bowler: now && { playerId: now.playerId, set: now.set, signature: now.signature, staminaPercent: now.staminaBp / 100, usualTenths: now.usualTenths, topTenths: now.topTenths },
    order, calls: now?.calls ?? [],
  });
}
