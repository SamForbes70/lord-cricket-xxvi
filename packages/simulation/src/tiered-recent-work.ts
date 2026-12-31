import { MOST_STARTING_TIREDNESS_BP, type StartingTiredness, type T20Scorecard } from "@lcxxvi/contracts";

/**
 * `LC_T20_RECENT_WORK_V1` (owner item 407, docs/pavilion/step13/REST_TIRED_PLAYERS.md): how tired a bowler starts a match of a world
 * state V27 career, from the season's stored results alone. Nothing of it is saved. A season has no results as it opens, so it starts
 * with everyone fresh.
 *
 * Legal balls of the twelve days before, a spinner's at six tenths, each match counting less the older it is. The first 24 are free and
 * each one over is 250 of tiredness (2.5%), up to 8,000.
 */
export const TIERED_RECENT_WORK_POLICY_ID = "LC_T20_RECENT_WORK_V1" as const;
export const RECENT_WORK_RULE = Object.freeze({ days: 12, freeBalls: 24, tirednessPerBallBp: 250, spinTenths: 6, mostBp: MOST_STARTING_TIREDNESS_BP });

/** A match's part in it, from its result. */
export type RecentWorkMatch = Readonly<{ date: string; bowled: ReadonlyMap<string, number> }>;
type Bowler = Readonly<{ playerId: string; bowlingStyle: string | null }>;

const PACE: ReadonlySet<string> = new Set(["FAST", "MEDIUM"]);
const dayOf = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

export function recentWorkMatch(date: string, scorecard: Pick<T20Scorecard, "innings">): RecentWorkMatch {
  const bowled = new Map<string, number>();
  for (const innings of scorecard.innings) for (const [id, line] of Object.entries(innings.bowling)) if (line.legalBalls > 0) bowled.set(id, (bowled.get(id) ?? 0) + line.legalBalls);
  return { date, bowled };
}

/** The matches of a season so far, club and international. A washed-out match has no scorecard and no work. */
export function recentWorkOf(played: Readonly<{
  tierCompletions: readonly (readonly Readonly<{ matchDayDate: string; scorecard?: Pick<T20Scorecard, "innings"> }>[])[];
  internationalCompletions: readonly Readonly<{ matchDate: string; scorecard: Pick<T20Scorecard, "innings"> }>[];
}> | null, date: string): RecentWorkMatch[] {
  if (!played) return [];
  const today = dayOf(date), recent = (d: string) => today - dayOf(d) < RECENT_WORK_RULE.days;
  return [
    ...played.tierCompletions.flat().flatMap((c) => (c.scorecard && recent(c.matchDayDate) ? [recentWorkMatch(c.matchDayDate, c.scorecard)] : [])),
    ...played.internationalCompletions.flatMap((c) => (recent(c.matchDate) ? [recentWorkMatch(c.matchDate, c.scorecard)] : [])),
  ];
}

/** Each player who does not start fresh on `date`, in basis points of tiredness. Whole numbers all the way, so every machine agrees. */
export function startingTirednessOn(date: string, matches: readonly RecentWorkMatch[], players: readonly Bowler[]): ReadonlyMap<string, number> {
  const { days, freeBalls, tirednessPerBallBp, spinTenths, mostBp } = RECENT_WORK_RULE, today = dayOf(date);
  const balls = new Map<string, number>();
  for (const m of matches) {
    const ago = today - dayOf(m.date);
    if (ago > 0 && ago < days) for (const [id, n] of m.bowled) balls.set(id, (balls.get(id) ?? 0) + n * (days - ago));
  }
  const tired = new Map<string, number>();
  for (const p of players) {
    const n = balls.get(p.playerId);
    if (n === undefined || p.bowlingStyle === null) continue;
    // `whole` is one ball of pace on the day, in the units `n` is counted in.
    const whole = days * 10, over = n * (PACE.has(p.bowlingStyle) ? 10 : spinTenths) - freeBalls * whole;
    const bp = Math.min(mostBp, Math.floor((over * tirednessPerBallBp) / whole));
    if (bp > 0) tired.set(p.playerId, bp);
  }
  return tired;
}

/** A match's own field: the players of its two elevens who do not start fresh, by player id. */
export function matchStartingTiredness(tired: ReadonlyMap<string, number>, teams: readonly Readonly<{ playerIds: readonly string[] }>[]): StartingTiredness {
  return Object.fromEntries(teams.flatMap((t) => t.playerIds).filter((id) => tired.has(id)).sort().map((id) => [id, tired.get(id)!]));
}

/** What a screen may say of a player's stamina at the start of their next match. All of it comes from public scorecards, so it may be shown for any club. */
export type TieredFreshness = Readonly<{
  playerId: string;
  /** 0 to 80: how much of their stamina they start without. */
  tiredPercent: number;
  /** Legal balls bowled in the twelve days before that match, club and international. */
  recentBalls: number;
  level: "FRESH" | "NORMAL_WORK" | "HEAVY_WORK" | "NEEDS_REST";
  /** Short words for a list, and a sentence for a card. */
  label: string; text: string;
}>;

/** Plain words for it. A front-line quick on full overs every round starts about 30% short: that is their ordinary work and no warning. */
export function tieredFreshnessWords(tiredBp: number): Pick<TieredFreshness, "tiredPercent" | "level" | "label" | "text"> {
  const tiredPercent = Math.round(tiredBp / 100), starts = `Starts the next match with ${100 - tiredPercent}% stamina.`;
  if (tiredPercent === 0) return { tiredPercent, level: "FRESH", label: "Fresh", text: "Fresh. Starts the next match with full stamina." };
  if (tiredPercent < 40) return { tiredPercent, level: "NORMAL_WORK", label: "Match fit", text: `Match fit, with a normal amount of bowling lately. ${starts}` };
  if (tiredPercent < 60) return { tiredPercent, level: "HEAVY_WORK", label: "Heavy workload", text: `A lot of bowling lately. ${starts} A little less accurate than when fresh.` };
  return { tiredPercent, level: "NEEDS_REST", label: "Needs a rest", text: `Too much bowling lately. ${starts} Less accurate than when fresh, and slower late in a spell. Days off bring it back.` };
}
