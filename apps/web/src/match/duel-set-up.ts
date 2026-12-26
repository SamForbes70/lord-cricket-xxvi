import type { DuelBall } from "./duel-view.js";

/**
 * The balls that led to this one. Only what the batter saw and only when it was different: up to three balls by the same
 * bowler to the same batter in the same spell, the latest three, wides left out. If they were all the same ball as this
 * one there was no set-up, and nothing is said. Pure.
 */
export const SET_UP_BALLS = 3;
/** A bowler's spell goes on while they bowl every second over. */
const SAME_SPELL_OVERS = 2;

/** This ball and those before it in the same spell to the same batter, oldest first. `balls` is one bowler's, in order. */
export function facedInSpell(balls: readonly DuelBall[], ball: DuelBall): DuelBall[] {
  const at = balls.findIndex((b) => b.sequence === ball.sequence), out: DuelBall[] = [];
  let over = ball.over;
  for (let i = at; i >= 0; i -= 1) {
    const b = balls[i]!;
    if (over - b.over > SAME_SPELL_OVERS || b.bowlerId !== ball.bowlerId || b.inningsIndex !== ball.inningsIndex) break;
    over = b.over;
    if (b.strikerId === ball.strikerId && (b.read !== null || i === at)) out.unshift(b);
  }
  return out;
}

export function setUpFor(balls: readonly DuelBall[], ball: DuelBall): DuelBall[] {
  const before = facedInSpell(balls, ball).slice(0, -1).slice(-SET_UP_BALLS);
  return before.some((b) => b.kind !== ball.kind) ? before : [];
}

/** How many balls straight before this one, to this batter in this spell, were alike: the same ball as each other and not as this one. */
export function alikeBefore(balls: readonly DuelBall[], ball: DuelBall): number {
  const before = facedInSpell(balls, ball).slice(0, -1).reverse(), first = before[0];
  if (!first || first.kind === ball.kind) return 0;
  const other = before.findIndex((b) => b.kind !== first.kind);
  return other < 0 ? before.length : other;
}
