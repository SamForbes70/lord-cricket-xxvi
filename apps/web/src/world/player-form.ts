/**
 * What a player has done lately, from saved scorecards only (docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md, section 4).
 * It is a record to pick from. No engine, captain or save reads it, and nobody plays better for being in form.
 */
export type Day = { /** "41*" or "2/31". */ text: string; /** A good day, a fair one or a poor one. */ mark: 1 | 0 | -1 };
export type RecentDays = { batting: Day[]; bowling: Day[] };
export type FormWord = "In form" | "Steady" | "Out of form" | "Too early";
export const FORM_MATCHES = 5;
const NEEDED = 3;

type BatLine = { runs: number; ballsFaced: number; dismissed: boolean };
type BowlLine = { wickets: number; runsConceded: number; legalBalls: number };
type Card = { innings: readonly { batting: Readonly<Record<string, BatLine>>; bowling: Readonly<Record<string, BowlLine>> }[] };

/** 30 or more is a good day with the bat, and so is a quick 20. Out for under 10 is a poor one. */
export const battingDay = (l: BatLine): Day => ({
  text: `${l.runs}${l.dismissed ? "" : "*"}`,
  mark: l.runs >= 30 || (l.runs >= 20 && l.runs >= 1.5 * l.ballsFaced) ? 1 : l.dismissed && l.runs < 10 ? -1 : 0,
});
/** Two wickets is a good day with the ball, and so is a tight spell of two overs or more. No wicket at 9 an over is a poor one. */
export const bowlingDay = (l: BowlLine): Day => ({
  text: `${l.wickets}/${l.runsConceded}`,
  mark: l.wickets >= 2 || (l.legalBalls >= 12 && 6 * l.runsConceded < 6.5 * l.legalBalls) ? 1 : l.wickets === 0 && 6 * l.runsConceded >= 9 * l.legalBalls ? -1 : 0,
});

/** The latest innings and spells in the scorecards given, oldest first in and out. */
export function recentDays(cards: readonly Card[], playerId: string): RecentDays {
  const innings = cards.flatMap((c) => c.innings);
  const bat = innings.map((i) => i.batting[playerId]).filter((l): l is BatLine => !!l && (l.ballsFaced > 0 || l.dismissed || l.runs > 0));
  const bowl = innings.map((i) => i.bowling[playerId]).filter((l): l is BowlLine => !!l && l.legalBalls > 0);
  return { batting: bat.slice(-FORM_MATCHES).map(battingDay), bowling: bowl.slice(-FORM_MATCHES).map(bowlingDay) };
}

/** The days that count for a role: batting for a batter or keeper, bowling for a bowler, both for an all-rounder. */
export const formDays = (role: string, days: RecentDays): Day[] => (role === "BOWLER" ? days.bowling : role === "ALLROUNDER" ? [...days.batting, ...days.bowling] : days.batting);
/** At least two more good days than poor ones is in form, two more poor than good is out of form. */
export function formWord(role: string, days: RecentDays): FormWord {
  const used = formDays(role, days);
  if (used.length < NEEDED) return "Too early";
  const net = used.reduce((sum, d) => sum + d.mark, 0);
  return net >= 2 ? "In form" : net <= -2 ? "Out of form" : "Steady";
}
export const FORM_ORDER: Readonly<Record<FormWord, number>> = { "In form": 3, Steady: 2, "Too early": 1, "Out of form": 0 };
