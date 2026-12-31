import { bowlingKind, bowlingTypeText, type BowlingKind } from "./player-facts.js";

/**
 * What a player card in a match says about one player (owner's request 3): their skills, where they score and which
 * bowling they handle better. Display only: nothing here is read by an engine, a captain or a save.
 *
 * Every word stands on something the engine uses. A shot's direction is drawn from the batter's eight sector weights
 * (`sectorCategories` in packages/simulation/src/generator.ts), and a bowling line makes the sectors on its own side a
 * quarter more likely. The rating against pace or spin counts by the bowler's type. The engine has no liking for short
 * or full bowling in any one player, so none is ever named.
 */
export type StudySkills = Readonly<{
  timing: number; power: number; defence: number; rotation: number; vsPace: number; vsSpin: number;
  control: number; movement: number; variation: number; stamina: number; fielding: number; keeping: number;
}>;
/** From the recorded balls of this match: runs and balls against each type, and the shots and runs in each sector. */
export type SeenBalls = { pace: { runs: number; balls: number }; spin: { runs: number; balls: number }; shots: number[]; runs: number[] };
export type PlayerStudy = {
  role: string; batHand: "L" | "R"; bowlHand: "L" | "R"; bowlingStyle: string | null; seen: SeenBalls;
  /** Absent for another club's player in a three-tier career (`scoutMatchReply`). */
  style?: string | null; ratings?: StudySkills; sectors?: readonly number[];
  /** A bowling speed in words, once the game has one. The card shows it beside the bowling type when it is here. */
  speed?: string;
  /** Owner request 20: a habit in words, for any club's player. It names no rating. */
  quirk?: string;
  /** The rating the player is a freak at, in words. It gives a true rating away, so it goes wherever `ratings` goes. */
  freak?: string;
};

export type Area = "off" | "leg" | "straight" | "behind";
export const AREA_WORDS: Record<Area, string> = { off: "the off side", leg: "the leg side", straight: "straight", behind: "behind the wicket" };
const IN_AREA: Record<Area, readonly [number, number]> = { off: [1, 2], leg: [5, 6], straight: [3, 4], behind: [0, 7] };
const AREAS = Object.keys(IN_AREA) as Area[];

/** Two sectors to each area, so the shares can be compared. They are rounded for the page and may add to 99 or 101. */
export function areaShares(sectors: readonly number[]): Record<Area, number> {
  const total = sectors.reduce((a, b) => a + b, 0);
  return Object.fromEntries(AREAS.map((a) => [a, total === 0 ? 0 : (100 * (sectors[IN_AREA[a][0]]! + sectors[IN_AREA[a][1]]!)) / total])) as Record<Area, number>;
}

/** Closer than this, in shots out of 100, and the player has no favourite side worth bowling to. */
const EVEN_SPREAD = 6;
export type Liking = { shares: Record<Area, number>; most: Area; least: Area; even: boolean };
export function likingOf(sectors: readonly number[]): Liking {
  const shares = areaShares(sectors);
  const order = [...AREAS].sort((a, b) => shares[b] - shares[a]);
  return { shares, most: order[0]!, least: order[3]!, even: shares[order[0]!] - shares[order[3]!] < EVEN_SPREAD };
}

/** Fewer shots than this say little about where a batter likes to hit. */
export const SHOTS_TO_JUDGE = 12;
/** Where the batter scores: known, judged from this match's shots, or too early to say. */
export type Reading = { basis: "KNOWN" | "SEEN"; sectors: readonly number[]; liking: Liking } | { basis: "TOO_FEW"; shots: number };
export function readBatter(s: PlayerStudy): Reading {
  if (s.sectors) return { basis: "KNOWN", sectors: s.sectors, liking: likingOf(s.sectors) };
  const shots = s.seen.shots.reduce((a, b) => a + b, 0);
  return shots < SHOTS_TO_JUDGE ? { basis: "TOO_FEW", shots } : { basis: "SEEN", sectors: s.seen.shots, liking: likingOf(s.seen.shots) };
}

const EVEN_WITHIN = 3;
/** The bowling the batter handles worse, or null when the two are close or not known. */
export function weakerAgainst(s: PlayerStudy): BowlingKind | null {
  if (!s.ratings || Math.abs(s.ratings.vsPace - s.ratings.vsSpin) < EVEN_WITHIN) return null;
  return s.ratings.vsPace < s.ratings.vsSpin ? "pace" : "spin";
}

export function paceSpinText(s: PlayerStudy): string {
  if (s.ratings) {
    const pace = `pace ${s.ratings.vsPace}`, spin = `spin ${s.ratings.vsSpin}`, weak = weakerAgainst(s);
    return weak === null ? `No real difference: ${pace}, ${spin}.` : weak === "spin" ? `Prefers ${pace} to ${spin}.` : `Prefers ${spin} to ${pace}.`;
  }
  const row = (kind: BowlingKind) => (s.seen[kind].balls === 0 ? `none of ${kind}` : `${s.seen[kind].runs} off ${s.seen[kind].balls} balls of ${kind}`);
  return s.seen.pace.balls + s.seen.spin.balls === 0 ? "Not known. No ball faced yet." : `Seen this match: ${row("pace")}, ${row("spin")}.`;
}

export function likesText(r: Reading): { likes: string; dislikes: string } {
  if (r.basis === "TOO_FEW") return { likes: `Too early to say: ${r.shots} ${r.shots === 1 ? "shot" : "shots"} seen.`, dislikes: "Too early to say." };
  const { shares, most, least, even } = r.liking;
  if (even) return { likes: "Hits all round the ground, with no favourite side.", dislikes: "No weak side stands out." };
  const line = (a: Area) => `${AREA_WORDS[a].replace(/^./, (c) => c.toUpperCase())}: ${Math.round(shares[a])} shots in 100`;
  return r.basis === "KNOWN" ? { likes: `${line(most)}.`, dislikes: `${line(least)}.` } : { likes: `${line(most)}, so far.`, dislikes: `${line(least)}, so far.` };
}

/** The share of shots an area would get with a line, as `sectorCategories` weighs it. */
function shareWithLine(sectors: readonly number[], area: Area, line: "OFF" | "STUMPS"): number {
  const on = line === "OFF" ? [0, 1, 2] : [3, 4];
  return areaShares(sectors.map((w, i) => (on.includes(i) ? w * 1.25 : w)))[area];
}

/** Power at which a batter is called a big hitter elsewhere in the game (PLAYING_STYLE_RULES.power). */
const BIG_HITTER = 68;

/**
 * One plain suggestion for the bowling side, made only of plans and fields the game already has. The line is the one
 * that sends the fewest shots to the batter's favourite area. The field is chosen by how hard the batter hits, never by
 * side: the engine's fielders cover the opposite side from the one the ball is drawn on (ADR 041), so telling the user
 * to put a fielder where the batter hits would be untrue until a later engine corrects it.
 */
export function bowlingSuggestion(s: PlayerStudy, bowlingNow: string | null): string {
  const out: string[] = [];
  const r = readBatter(s);
  if (r.basis === "TOO_FEW") out.push("Start with the Channel plan and watch where this batter hits.");
  else if (r.liking.even) out.push("No side to bowl away from, so pick the plan that suits the stage of the match.");
  else {
    const plan = shareWithLine(r.sectors, r.liking.most, "OFF") <= shareWithLine(r.sectors, r.liking.most, "STUMPS") ? "Channel" : "Stumps";
    out.push(`Use the ${plan} plan: it draws fewer shots to ${r.liking.most === "straight" ? "the straight boundary" : AREA_WORDS[r.liking.most]}.`);
  }
  const weak = weakerAgainst(s);
  if (weak) out.push(bowlingNow && bowlingKind(bowlingNow) === weak ? `Keep ${weak} on: it is the weaker match for them.` : `Bring on ${weak} when you can: it is the weaker match for them.`);
  if (s.ratings) out.push(s.ratings.power >= BIG_HITTER ? "Set the Boundary rider defence field: this is a big hitter." : "The Balanced slip & ring field is enough: this is not a big hitter.");
  return out.join(" ");
}

/** The same for the batting side, from how the batter on strike handles this bowler's type. */
export function battingSuggestion(bowlingStyle: string | null, striker: PlayerStudy | null, name: string): string | null {
  if (!bowlingStyle || !striker?.ratings) return null;
  const kind = bowlingKind(bowlingStyle), weak = weakerAgainst(striker);
  if (weak === null) return `${name} plays pace and spin equally well, so let the score decide how hard to go.`;
  return weak === kind ? `${name} is weaker against ${kind}. Cautious is the safer plan until the strike changes.` : `${name} is stronger against ${kind}. This is a good time for Positive.`;
}

export const typeWithSpeed = (s: PlayerStudy) => (s.bowlingStyle ? `${bowlingTypeText(s.bowlingStyle, s.bowlHand)}${s.speed ? `, ${s.speed}` : ""}` : "Does not bowl");
