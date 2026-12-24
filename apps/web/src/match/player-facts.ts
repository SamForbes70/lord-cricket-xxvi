/**
 * The cricket facts shown wherever a player is chosen (owner's playability brief, task 3): the match picks, captain's
 * highlights, the three-tier selection room, super overs, rain matches and the exhibition elevens. Words only: nothing
 * here is read by the engine, the captain or a save.
 *
 * "How they suit" compares two ratings the engine really uses. In the contact step of every ball
 * (conditionedContactCategories in packages/simulation/src/generator.ts) the batter's rating against pace counts when the
 * bowler is FAST or MEDIUM, and the rating against spin for every other type: a higher one means fewer misses and edges.
 */
export type FactSkills = Readonly<{ power: number; defence: number; vsPace: number; vsSpin: number; control: number; movement: number }>;

/** What a batter or bowler choice carries for its card. `ratings` and `style` are absent for a player the page may not know. */
export type PlayerCard = {
  role: string;
  bowlingStyle: string | null;
  bowlHand: "L" | "R";
  /** A named batting style (BATTING_STYLE_TABLE), or null when none is earned. */
  style?: string | null;
  ratings?: FactSkills;
};

/** Who the choice will face: the bowler of the over for a batter, the batter on strike for a bowler. */
export type Matchup = {
  playerId: string;
  /** The bowler's type (a batter choice). */
  bowlingStyle?: string | null;
  bowlHand?: "L" | "R";
  /** The batter's ratings (a bowler choice); absent when the page may not know them. */
  ratings?: { vsPace: number; vsSpin: number };
  /** What the batter has made in this innings, from the recorded balls: runs and balls faced against each type. */
  faced?: { pace: { runs: number; balls: number }; spin: { runs: number; balls: number } };
};

export type BowlingKind = "pace" | "spin";
export const bowlingKind = (style: string): BowlingKind => (style === "FAST" || style === "MEDIUM" ? "pace" : "spin");

export const pickSkills = ({ power, defence, vsPace, vsSpin, control, movement }: FactSkills): FactSkills => ({ power, defence, vsPace, vsSpin, control, movement });

/** One word for the corner of a card: pace or spin, by type. */
export const kindWord = (style: string) => (bowlingKind(style) === "pace" ? "Pace" : "Spin");

export const handText = (hand: "L" | "R" | undefined) => (hand === "L" ? "Left-hand bat" : "Right-hand bat");

/** "Pace: right-arm fast", "Spin: leg spin": the word that matters first. */
export function bowlingTypeText(style: string, hand: "L" | "R" | undefined): string {
  const arm = hand === "L" ? "left-arm" : "right-arm";
  switch (style) {
    case "FAST": return `Pace: ${arm} fast`;
    case "MEDIUM": return `Pace: ${arm} medium`;
    case "OFF_SPIN": return "Spin: off spin";
    case "LEG_SPIN": return "Spin: leg spin";
    case "SLOW_LEFT_ARM": return "Spin: slow left-arm";
    case "LEFT_ARM_WRIST": return "Spin: left-arm wrist";
    default: return style.toLowerCase().replaceAll("_", " ");
  }
}

/** A batting style in words that cannot be read as a bowling one ("Spin specialist" could be either). */
const BATTING_WORDS: Record<string, string> = {
  FINISHER: "finisher", PACE_ENFORCER: "hits pace hard", BOUNDARY_HITTER: "big hitter", ANCHOR: "anchor", SPIN_PLAYER: "bats well v spin", ACCUMULATOR: "works singles",
};
const ROLE_WORDS: Record<string, string> = { BATTER: "batter", BOWLER: "bowler first", ALLROUNDER: "all-rounder", KEEPER: "keeper" };
export const battingWords = (card: Pick<PlayerCard, "style" | "role">) => (card.style && BATTING_WORDS[card.style]) || ROLE_WORDS[card.role] || "batter";

/** Ratings this close are called even. */
const EVEN_WITHIN = 3;
const compare = (a: number, b: number) => (a - b >= EVEN_WITHIN ? 1 : b - a >= EVEN_WITHIN ? -1 : 0);

/** A batter against the bowling now on, or against both types when nobody is bowling. */
export function batterSuits(ratings: { vsPace: number; vsSpin: number }, facing: string | null | undefined): string {
  const pace = `pace ${Math.round(ratings.vsPace)}`, spin = `spin ${Math.round(ratings.vsSpin)}`;
  const side = compare(ratings.vsPace, ratings.vsSpin);
  if (!facing) return side === 0 ? `Even: v ${pace}, ${spin}` : side > 0 ? `Better v ${pace}, ${spin}` : `Better v ${spin}, ${pace}`;
  const [now, other, better] = bowlingKind(facing) === "pace" ? [pace, spin, side] : [spin, pace, -side];
  return better === 0 ? `Even: v ${now}, ${other}` : better > 0 ? `Better v ${now}, ${other}` : `Weaker v ${now}, ${other}`;
}

/** A bowler against the batter on strike: a good match when the batter's rating against this type is the lower one. */
export function bowlerSuits(style: string, striker: { vsPace: number; vsSpin: number } | undefined): string | null {
  if (!striker) return null;
  const kind = bowlingKind(style);
  const side = kind === "pace" ? compare(striker.vsPace, striker.vsSpin) : compare(striker.vsSpin, striker.vsPace);
  return side === 0 ? "Batter even v both" : `Batter ${side < 0 ? "weaker" : "stronger"} v ${kind}`;
}

const overs = (balls: number) => `${Math.floor(balls / 6)}${balls % 6 ? `.${balls % 6}` : ""}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "3 overs left · 1/14 today", or, with no limit on overs, "12 overs, 2/40 this innings". */
export function bowlerDay(line: { legalBalls: number; wickets: number; runsConceded: number } | undefined, quotaBalls: number | null): string {
  const balls = line?.legalBalls ?? 0;
  const bowled = balls > 0 || (line?.runsConceded ?? 0) > 0;
  const figures = `${line?.wickets ?? 0}/${line?.runsConceded ?? 0}`;
  if (quotaBalls === null) return bowled ? `${figures} from ${overs(balls)} · no limit` : "Yet to bowl · no limit";
  return `${plural(Math.floor((quotaBalls - balls) / 6), "over")} left · ${bowled ? `${figures} today` : "yet to bowl"}`;
}

export const facedText = (f: { runs: number; balls: number }) => `${f.runs} off ${f.balls}`;

/** One line of facts where there is no room for a card (a list option, a rain match, an exhibition eleven). */
export function factsLine(p: { batHand: "L" | "R"; bowlHand: "L" | "R"; bowlingStyle: string | null; skills: FactSkills }, as: "BAT" | "BOWL"): string {
  const s = p.skills;
  return as === "BOWL" && p.bowlingStyle
    ? `${bowlingTypeText(p.bowlingStyle, p.bowlHand)}, control ${s.control}, movement ${s.movement}`
    : `${handText(p.batHand)}, power ${s.power}, defence ${s.defence}, v pace ${s.vsPace}, v spin ${s.vsSpin}`;
}

/** Latest scores or figures, or the plain words when there are none. */
export const recentText = (list: readonly string[] | undefined, none: string) => (list && list.length > 0 ? `Last: ${list.join(", ")}` : none);
