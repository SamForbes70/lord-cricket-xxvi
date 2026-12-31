import { bowlingKind } from "./player-facts.js";

/**
 * The numbers beside a player while a side is being picked, and a plain suggestion of the job each one suits (owner's
 * request 3). Advice for the page only: the match engine gives nobody a bonus for batting in a "right" place, and no
 * captain or save reads this.
 */
export type SquadSkills = Readonly<{ timing: number; power: number; defence: number; rotation: number; vsPace: number; vsSpin: number; control: number; movement: number; variation: number; stamina: number }>;
export type SquadMember = { playerId: string; role: string; bowlingStyle: string | null; skills: SquadSkills };
export type Format = "T20" | "ODI" | "RED_BALL";

/** The same sums as the ratings shown everywhere else (`playerStrengths`, `summarizeT20SkillAverages`). */
export const battingRating = (s: SquadSkills) => Math.round((s.timing + s.power + s.defence + s.rotation) / 4);
export const bowlingRating = (s: SquadSkills) => Math.round((s.control + s.movement + s.variation) / 3);
export const canBowl = (p: { role: string; bowlingStyle: string | null }) => p.bowlingStyle !== null && (p.role === "BOWLER" || p.role === "ALLROUNDER");

export type BatJob = "Opener" | "Middle order" | "Finisher" | "Lower order";
export type BowlJob = "Bowls new ball" | "Bowls middle overs" | "Bowls last overs" | "Bowls first change" | "Bowls old ball";
export type Jobs = { bat: BatJob; bowl: BowlJob | null };

/**
 * Who might open, bat in the middle, finish and bowl when, out of the players given (a squad, or the eleven picked).
 * The best seven batters share the first three jobs: two open, by skill against pace, defence and timing, since the new
 * ball is mostly pace; two finish, by power and timing; the rest bat in the middle. Spinners bowl the middle overs. The
 * two quick bowlers with the most movement take the new ball, and the other quick bowlers the last overs. In a five-day
 * match nobody finishes, the other quick bowlers are first change and spin is for the old ball.
 */
export function suggestJobs(pool: readonly SquadMember[], format: Format): Map<string, Jobs> {
  const by = (score: (s: SquadSkills) => number) => (a: SquadMember, b: SquadMember) => score(b.skills) - score(a.skills) || (a.playerId < b.playerId ? -1 : 1);
  const ids = (list: readonly SquadMember[]) => new Set(list.map((p) => p.playerId));
  // A squad needs cover for each job, an eleven only the players to do it.
  const cover = pool.length > 11 ? 1 : 0;
  const top = [...pool].sort(by(battingRating)).slice(0, 7 + 2 * cover);
  const openers = ids([...top].sort(by((s) => 2 * s.vsPace + s.defence + s.timing)).slice(0, 2 + cover));
  const finishers = format === "RED_BALL" ? new Set<string>() : ids(top.filter((p) => !openers.has(p.playerId)).sort(by((s) => 2 * s.power + s.timing)).slice(0, 2 + cover));
  const batters = ids(top);
  const quick = pool.filter((p) => canBowl(p) && bowlingKind(p.bowlingStyle!) === "pace");
  const newBall = ids([...quick].sort(by((s) => 2 * s.movement + s.control)).slice(0, 2 + cover));
  const red = format === "RED_BALL";
  return new Map(pool.map((p) => [p.playerId, {
    bat: openers.has(p.playerId) ? "Opener" : finishers.has(p.playerId) ? "Finisher" : batters.has(p.playerId) ? "Middle order" : "Lower order",
    bowl: !canBowl(p) ? null : bowlingKind(p.bowlingStyle!) === "spin" ? (red ? "Bowls old ball" : "Bowls middle overs") : newBall.has(p.playerId) ? "Bowls new ball" : red ? "Bowls first change" : "Bowls last overs",
  }]));
}

/** The tags beside a name. A batter in the lower order who bowls is there to bowl, so only that is said. */
export const jobTags = (j: Jobs | undefined): string[] => (!j ? [] : j.bowl ? (j.bat === "Lower order" ? [j.bowl] : [j.bat, j.bowl]) : [j.bat]);
/** The same in a sentence: "Finisher, bowls last overs". */
export const jobsText = (j: Jobs | undefined) => jobTags(j).join(", ").replace(", B", ", b");
export const JOBS_NOTE = "The tags suggest a job from the skill numbers: who might open, bat in the middle, finish and bowl when. You decide.";

export type Totals = { matches: number; runs: number; dismissals: number; ballsFaced: number; wickets: number; legalBalls: number; runsConceded: number };
export type Averages = { battingAverage: number | null; strikeRate: number | null; bowlingAverage: number | null; economy: number | null };
const per = (n: number, d: number, scale = 1) => (d === 0 ? null : (n * scale) / d);
export const averagesOf = (t: Totals): Averages => ({
  battingAverage: per(t.runs, t.dismissals), strikeRate: per(t.runs, t.ballsFaced, 100), bowlingAverage: per(t.runsConceded, t.wickets), economy: per(t.runsConceded, t.legalBalls, 6),
});
export const oneDecimal = (n: number | null) => (n === null ? "none" : n.toFixed(1));
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "123 runs, average 30.8, strike rate 134", or null when the player has not batted. */
export function battingFigures(t: Totals): string | null {
  if (t.ballsFaced === 0 && t.dismissals === 0) return null;
  const a = averagesOf(t);
  return `${count(t.runs, "run")}, ${a.battingAverage === null ? "no average yet, not out" : `average ${oneDecimal(a.battingAverage)}`}${a.strikeRate === null ? "" : `, strike rate ${Math.round(a.strikeRate)}`}`;
}
/** "9 wickets, average 21.3, economy 7.4", or null when the player has not bowled. */
export function bowlingFigures(t: Totals): string | null {
  if (t.legalBalls === 0) return null;
  const a = averagesOf(t);
  return `${count(t.wickets, "wicket")}${a.bowlingAverage === null ? "" : `, average ${oneDecimal(a.bowlingAverage)}`}, economy ${oneDecimal(a.economy)}`;
}

/** Best first; a player without the number (does not bowl, has no average) last; ties keep the list's own order. */
export function sortByNumber<T>(rows: readonly T[], value: (row: T) => number | null, lowFirst = false): T[] {
  return rows.map((row, at) => ({ row, at, n: value(row) }))
    .sort((a, b) => (a.n === null ? 1 : 0) - (b.n === null ? 1 : 0) || (a.n === null || b.n === null ? 0 : lowFirst ? a.n - b.n : b.n - a.n) || a.at - b.at).map((x) => x.row);
}
