/**
 * LC_PLAYER_SCORE_V1 (owner item 406; docs/pavilion/step13/PLAYER_SCORES_AND_SELECTION.md): one number from 1 to 100 that
 * says how good a player is at his job, the same scale on every screen. Display only: no engine, captain, selection rule,
 * wage or save reads it, and the table below is frozen, so a score never depends on who else is on the page.
 *
 * It reads a role and the four ratings the game already shows and scouts already estimate, and nothing else. Every step
 * rises with every rating, so the scores of a scouted range's ends hold the true score between them.
 */
export const PLAYER_SCORE_VERSION = "LC_PLAYER_SCORE_V1" as const;
export const SCORE_ROLES = ["BATTER", "BOWLER", "ALLROUNDER", "KEEPER"] as const;
export type ScoreRole = (typeof SCORE_ROLES)[number];
export type FourRatings = Readonly<{ batting: number; bowling: number; fielding: number; keeping: number }>;

/** How good a player is at his job, in hundredths: the weights the game has always used for wages and signings. */
export function jobRating(role: string, r: FourRatings): number {
  if (role === "BOWLER") return 80 * r.bowling + 20 * r.fielding;
  if (role === "ALLROUNDER") return 65 * Math.max(r.batting, r.bowling) + 25 * Math.min(r.batting, r.bowling) + 10 * r.fielding;
  if (role === "KEEPER") return 55 * r.batting + 35 * r.keeping + 10 * r.fielding;
  return 80 * r.batting + 20 * r.fielding;
}

/**
 * Where a job rating lands on the scale, [hundredths, score], one row a role: the same places in each role. Up to the
 * middle (52) they are the lowest, 5%, 10%, a quarter and half of the players of the shipped three-tier worlds; above it,
 * three quarters, 90% and 98% of a world five seasons on, because all-rounders and keepers grow a good deal in a career.
 * Then a straight line to 100 at a rating nobody has passed by much. Taken once by scripts/scores/fit-table.ts, then frozen.
 */
const SCORES = [1, 4, 13, 20, 35, 52, 78, 88, 94, 100] as const;
const PLACES: Readonly<Record<ScoreRole, readonly number[]>> = {
  BATTER: [3300, 4840, 5620, 5700, 5900, 6140, 6640, 6920, 7080, 9100],
  BOWLER: [3400, 4940, 5420, 5560, 5840, 6160, 6480, 6820, 7040, 9100],
  ALLROUNDER: [2800, 4355, 4730, 4855, 5060, 5285, 6195, 6345, 6470, 8800],
  KEEPER: [3400, 4955, 5030, 5170, 5365, 5595, 6395, 6565, 6830, 9100],
};

/** The score of a role and its four ratings, a whole number from 1 to 100. */
export function scoreOf(role: string, ratings: FourRatings): number {
  const at = jobRating(role, ratings), places = PLACES[role as ScoreRole] ?? PLACES.BATTER;
  if (at <= places[0]!) return 1;
  const i = places.findIndex((p) => at <= p);
  if (i < 0) return 100;
  const from = places[i - 1]!, low = SCORES[i - 1]!;
  return Math.round(low + ((SCORES[i]! - low) * (at - from)) / (places[i]! - from));
}

export type ScoreSkills = Readonly<Record<"defence" | "timing" | "power" | "rotation" | "vsPace" | "vsSpin" | "control" | "movement" | "variation" | "stamina" | "catching" | "groundFielding" | "throwing" | "keeping", number>>;
const mean = (...of: number[]) => Math.round(of.reduce((a, b) => a + b, 0) / of.length);
/** The four ratings of a format's skills, as `summarizeT20SkillAverages` gives them (a unit test holds the two together). */
export const fourRatings = (s: ScoreSkills): FourRatings => ({
  batting: mean(s.defence, s.timing, s.power, s.rotation, s.vsPace, s.vsSpin), bowling: mean(s.control, s.movement, s.variation, s.stamina),
  fielding: mean(s.catching, s.groundFielding, s.throwing), keeping: s.keeping,
});

export type ScoreFormat = "T20" | "ODI" | "RED_BALL";
/** A player whose skills the page may know: the exact score for a format. */
export const playerScore = (p: { role: string; skills: Readonly<Record<ScoreFormat, ScoreSkills>> }, format: ScoreFormat = "T20"): number => scoreOf(p.role, fourRatings(p.skills[format]));

/** What a scouted player's score could be: the lowest and highest, and the best guess between them (owner item 414). */
export type ScoutedScore = Readonly<{ guess: number; low: number; high: number }>;
/** What a screen may show: the score, what scouts make of it, or nothing known. */
export type ShownScore = number | ScoutedScore | null;
const LINE = /^Batting (\d+)(?: to (\d+))?, bowling (\d+)(?: to (\d+))?, fielding (\d+)(?: to (\d+))?, keeping (\d+)(?: to (\d+))?$/;
/**
 * The score a club may see in a three-tier career, worked out from the ratings line the page already shows (`ratingsText`:
 * "Batting 45, bowling 22, ..." for its own player, "Batting 40 to 60, ..." for a scouted one) and the public role. It is
 * given nothing else, so it cannot say more than the line does. The best guess is halfway between the two scores shown,
 * so it adds nothing they do not say; it came closest of the ways measured (scripts/scores/scouted-guess.ts). Any other
 * line ("Not known to your club") is not scouted.
 */
export function scoreOfLine(role: string, line: string | null | undefined): ShownScore {
  const m = LINE.exec(line ?? "")?.slice(1);
  if (!m) return null;
  const end = (hi: 0 | 1) => { const at = (i: number) => Number((hi && m[2 * i + 1]) || m[2 * i]); return scoreOf(roleOfLabel(role), { batting: at(0), bowling: at(1), fielding: at(2), keeping: at(3) }); };
  if (m[1] === undefined) return end(0);
  const low = end(0), high = end(1);
  return { guess: Math.round((low + high) / 2), low, high };
}
const ROLES: Readonly<Record<string, ScoreRole>> = { Batter: "BATTER", Bowler: "BOWLER", "All-rounder": "ALLROUNDER", Wicketkeeper: "KEEPER", Keeper: "KEEPER" };
/** A role as the pages name it, or already as the game stores it. */
export const roleOfLabel = (role: string): string => ROLES[role] ?? role;

export type ScoreBand = "gun" | "very-good" | "good" | "handy" | "raw";
export const scoreBand = (score: number): ScoreBand => (score >= 85 ? "gun" : score >= 70 ? "very-good" : score >= 50 ? "good" : score >= 30 ? "handy" : "raw");
export const BAND_WORD: Readonly<Record<ScoreBand, string>> = { gun: "Gun", "very-good": "Very good", good: "Good", handy: "Handy", raw: "Raw" };
export const FORMAT_WORD: Readonly<Record<ScoreFormat, string>> = { T20: "T20", ODI: "One-day", RED_BALL: "Five-day" };
/** A scouted score's two parts, the same words on the badge and for a screen reader: "about 62", "could be 20 to 96". */
export const guessText = (s: ScoutedScore): string => `about ${s.guess}`;
export const couldBeText = (s: ScoutedScore): string => `could be ${s.low} to ${s.high}`;
/** The score in words, for a screen reader, a sort or a sentence. */
export const scoreText = (score: ShownScore): string =>
  score === null ? "Not scouted" : typeof score === "number" ? `Score ${score} out of 100, ${BAND_WORD[scoreBand(score)].toLowerCase()}`
    : `Scouted score out of 100, ${guessText(score)}, ${couldBeText(score)}`;
/** A number to sort by: a scouted player goes by the best guess, and an unknown player last. */
export const scoreOrder = (score: ShownScore): number => (score === null ? -1 : typeof score === "number" ? score : score.guess);
