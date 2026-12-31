/**
 * Workload and stamina on the selection screens, and where a freshness figure is shown (owner items 403, 406, 407 and 422).
 *
 * Tiredness carried between matches counts only in three-tier careers on world state V27 and later: there the career sets
 * `SelectionRow.freshness`. In every other career a match starts every player at none, so nothing about freshness is
 * shown. Being tired is a fact for the user to weigh; no screen says a player must be rested.
 */

/** The bowler's stamina rating changes a ball only on the engine with bowling speeds (ADR 051, ADR 054). */
export const staminaCounts = (modelId: string | null): boolean => modelId === "calibrated-t20-05" || modelId === "calibrated-t20-06";
/** The engine the eight-team career's T20 matches are played on, for `staminaCounts`. A three-tier career names its own. */
export const CAREER_MODEL_ID = "calibrated-t20-03";

export const WORKLOAD_DAYS = 7;
type Played = { matchDayDate: string; scorecard: { innings: readonly { bowling: Readonly<Record<string, { legalBalls: number } | undefined>> }[] } };
/** Balls bowled in the club's matches in the seven days before a match: a record of work done, with no effect claimed. */
export function ballsLately(matches: readonly Played[], playerId: string, matchDate: string | null): number | null {
  if (matchDate === null) return null;
  const to = Date.parse(matchDate), from = to - WORKLOAD_DAYS * 86_400_000;
  return matches.filter((m) => { const at = Date.parse(m.matchDayDate); return at >= from && at < to; })
    .reduce((sum, m) => sum + m.scorecard.innings.reduce((n, i) => n + (i.bowling[playerId]?.legalBalls ?? 0), 0), 0);
}
export const oversText = (balls: number): string => `${Math.floor(balls / 6)}${balls % 6 ? `.${balls % 6}` : ""} ${balls === 6 ? "over" : "overs"}`;
