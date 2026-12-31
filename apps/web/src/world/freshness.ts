/**
 * Workload and stamina on the selection screens, and why there is no freshness figure yet (owner items 403, 406 and 407).
 *
 * In every career that exists today tiredness carried between matches does nothing: every match starts every player at
 * none (docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md, 4.1). So no screen that picks a side shows a freshness
 * figure, warns of a tired player or suggests a rest. A career where it counts sets `SelectionRow.freshness`, one
 * optional value; without it nothing about freshness is shown.
 */

/** The bowler's stamina rating changes a ball only on the engine with bowling speeds (ADR 051). No career plays on it yet. */
export const staminaCounts = (modelId: string | null): boolean => modelId === "calibrated-t20-05";
/** The engine a career's T20 matches are played on, for `staminaCounts`. */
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
