/**
 * When a moment may happen, for every engine and for the page. Called at the end of an over. It is not the end of a chase:
 * never in its last two overs, nor with 12 or fewer to win.
 */
export type OverEnd = Readonly<{
  legalBalls: number; /** Balls this innings has; null when it has no limit. */ ballLimit: number | null;
  runs: number; /** Runs that win the match, in a chase. */ target: number | null;
  /** The last ball took a wicket and somebody has to choose who bats, or play has stopped for something else. */ waiting: boolean;
}>;
export function safeOverForMoment(at: OverEnd): boolean {
  if (at.waiting || at.legalBalls === 0 || at.legalBalls % 6 !== 0) return false;
  const left = at.ballLimit === null ? Infinity : at.ballLimit - at.legalBalls;
  return at.target === null ? left > 0 : left > 12 && at.target - at.runs > 12;
}
