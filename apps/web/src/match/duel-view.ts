import {
  BALL_KINDS, T20_BALL_EVENT_TYPE, ballSeenBy, ballsShownSoFar, signatureBallSeenBy,
  type BallKind, type BallLength, type PublicBall, type T20BallRecord,
} from "@lcxxvi/contracts/ball-record";

/**
 * What the match screen is told about the contest between bat and ball in a calibrated-t20-05 match: `View.duel`. No other
 * match has one, and every screen does without it. Built inside the match worker by `buildDuelView`, the only way the facts
 * reach the page, so what a player may not know is left out before it is sent (docs/pavilion/step13/T20_05_BUILD.md):
 *
 *  - a ball is here only once it is bowled, as `ballSeenBy` allows, and there is no field for the next one;
 *  - the other side's bowler shows the balls seen so far, the fastest seen, and Fresh, Tiring or Nearly spent;
 *  - who chose a ball, the effort, the full set of balls, the exact stamina and the choices are for the player's own bowler.
 */
export type Style = Parameters<typeof ballSeenBy>[2]["bowlingStyle"];
export type Hand = "L" | "R";
/** One ball with the sequence of its delivery event, which the picture and the scorecard know it by. */
export type DuelBall = PublicBall & Readonly<{ sequence: number }>;
export type SpellPlanName = "SWING" | "YORKERS" | "SHORT" | "CHANGE";
export type CalledBall = Readonly<{ kind: BallKind; length: BallLength }>;
/** What the bowler has been told: nothing, a leaning for the spell, or one named ball and then back to `then`. */
export type BallOrder =
  | Readonly<{ by: "BOWLER" }>
  | Readonly<{ by: "SPELL_PLAN"; plan: SpellPlanName }>
  | Readonly<{ by: "CALLED"; ball: CalledBall; then: Readonly<{ by: "BOWLER" }> | Readonly<{ by: "SPELL_PLAN"; plan: SpellPlanName }> }>;
export type StaminaWord = "FRESH" | "TIRING" | "SPENT";
export type DuelBowler = Readonly<{
  playerId: string; own: boolean; style: Style;
  /** Own bowler: every ball they have. The other side's: those seen in this match, in the order they were seen. */
  balls: readonly BallKind[];
  signature: BallKind | null;
  /** Times each ball has been bowled in this match. */
  bowled: Readonly<Partial<Record<BallKind, number>>>;
  /** Tenths of a km/h. `usual` and `top` are only for the player's own bowler. */
  fastestSeen: number | null; usual: number | null; top: number | null;
  /** 0 to 100, only for the player's own bowler; the other side's is a word. */
  stamina: number | StaminaWord;
}>;
export type DuelView = Readonly<{
  /** The latest ball's bowler, this innings, oldest first; the latest ball of the innings is last. */
  balls: readonly DuelBall[];
  /** The bowler on now, or null between overs. */
  bowler: DuelBowler | null;
  strikerHand: Hand;
  /** Only while the player's side bowls: what the bowler has been told and every ball that could be called. */
  choice: Readonly<{ order: BallOrder; calls: readonly CalledBall[] }> | null;
}>;

type Player = Readonly<{ playerId: string; teamId: string; bowlingStyle: Style | null; batHand: Hand }>;
export type DuelFacts = Readonly<{
  events: readonly Readonly<{ sequence: number; type: string; payload: unknown }>[];
  players: ReadonlyMap<string, Player>;
  /** The teams the player controls. */
  controls: readonly string[];
  inningsIndex: number; strikerId: string | null;
  /** The bowler on now, with everything the engine knows of them. */
  bowler: Readonly<{ playerId: string; set: readonly BallKind[]; signature: BallKind | null; staminaPercent: number; usualTenths: number; topTenths: number }> | null;
  order: BallOrder; calls: readonly CalledBall[];
}>;

export const staminaWord = (percent: number): StaminaWord => (percent >= 65 ? "FRESH" : percent >= 35 ? "TIRING" : "SPENT");

export function buildDuelView(f: DuelFacts): DuelView {
  const seen: DuelBall[] = [];
  for (const e of f.events) {
    if (e.type !== T20_BALL_EVENT_TYPE) continue;
    const r = e.payload as T20BallRecord, bowler = f.players.get(r.bowlerId)!, striker = f.players.get(r.strikerId)!;
    // The record is written straight after its delivery.
    seen.push({ ...ballSeenBy(r, { controls: f.controls }, { bowlingTeamId: bowler.teamId, bowlingStyle: bowler.bowlingStyle!, batHand: striker.batHand }), sequence: e.sequence - 1 });
  }
  const innings = seen.filter((b) => b.inningsIndex === f.inningsIndex), last = innings.at(-1);
  const on = f.bowler, who = on ? f.players.get(on.playerId)! : null, own = Boolean(who && f.controls.includes(who.teamId));
  let bowler: DuelBowler | null = null;
  if (on && who?.bowlingStyle) {
    const theirs = seen.filter((b) => b.bowlerId === on.playerId), bowled: Partial<Record<BallKind, number>> = {};
    for (const b of theirs) bowled[b.kind] = (bowled[b.kind] ?? 0) + 1;
    bowler = {
      playerId: on.playerId, own, style: who.bowlingStyle,
      balls: own ? on.set : ballsShownSoFar(seen, on.playerId), signature: signatureBallSeenBy(on.signature, own, seen, on.playerId), bowled,
      fastestSeen: theirs.length ? Math.max(...theirs.map((b) => b.speedTenths)) : null, usual: own ? on.usualTenths : null, top: own ? on.topTenths : null,
      stamina: own ? Math.round(on.staminaPercent) : staminaWord(on.staminaPercent),
    };
  }
  return {
    balls: last ? innings.filter((b) => b.bowlerId === last.bowlerId) : [], bowler,
    strikerHand: (f.strikerId && f.players.get(f.strikerId)?.batHand) || "R",
    choice: own ? { order: f.order, calls: f.calls } : null,
  };
}

/** The recorded ball of a delivery, or null: no older match has one. */
export const ballOf = (duel: DuelView | null | undefined, sequence: number | undefined): DuelBall | null =>
  duel?.balls.find((b) => b.sequence === sequence) ?? null;
export const isBallKind = (v: string): v is BallKind => (BALL_KINDS as readonly string[]).includes(v);
