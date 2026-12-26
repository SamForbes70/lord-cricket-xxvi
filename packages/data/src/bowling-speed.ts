import type { Player } from "@lcxxvi/contracts";

/**
 * LC_BOWLING_SPEED_V1 (owner items 290 to 293; docs/pavilion/step13/PACE_TRIAL_PASS_MARKS.md): how fast a bowler bowls.
 *
 * DESIGN CHOICES, NOT MEASURED. The project has no recorded ball speeds, so nothing here is fitted to or checked
 * against real bowling. The bands are the owner's: medium 122 to 135 km/h, fast 135 to 145, express 145 to 162, spin 80
 * to 100. About 1 FAST bowler in 8 is express and about 1 in 32 can pass 160.
 *
 * A bowler's range comes from the player id and the bowling style only, never from ratings: other clubs' true ratings
 * must not reach the page in a three-tier career, and a speed built from them would give them away. It is worked out,
 * never saved, so every existing player has one. It does not change with age.
 *
 * Pure and deterministic: no clock, no ambient randomness and no draw from a match's random stream. Every speed is an
 * integer number of tenths of a km/h.
 */
export const BOWLING_SPEED_VERSION = "LC_BOWLING_SPEED_V1" as const;

type BowlingStyle = NonNullable<Player["bowlingStyle"]>;
export type BowlingSpeedClass = "SPIN" | "MEDIUM" | "FAST" | "EXPRESS";
export type BowlingSpeedRange = Readonly<{
  speedClass: BowlingSpeedClass;
  /** The bowler's usual speed at Normal effort, in tenths of a km/h. */
  normal: number;
  /** The fastest the bowler can bowl, flat out and fresh, in tenths of a km/h. */
  best: number;
}>;

/** The owner's bands, in tenths of a km/h. Normal and flat-out balls stay inside them; a saving ball may fall below. */
export const BOWLING_SPEED_BANDS: Readonly<Record<BowlingSpeedClass, Readonly<{ min: number; max: number }>>> = Object.freeze({
  SPIN: Object.freeze({ min: 800, max: 1000 }),
  MEDIUM: Object.freeze({ min: 1220, max: 1350 }),
  FAST: Object.freeze({ min: 1350, max: 1450 }),
  EXPRESS: Object.freeze({ min: 1450, max: 1620 }),
});
/** From this speed (160.0 km/h) a ball frightens the batter in the trial model. */
export const FEARSOME_SPEED = 1600;
/** Of every 32 FAST bowlers: this many are express, and this many of those can pass 160 km/h. */
const EXPRESS_IN_32 = 4;
const FEARSOME_IN_32 = 1;

/**
 * Named speeds, which win over the function. Ids are reused between worlds (`p103` is another player in the eight-club
 * world, and in a three-tier world without the stars), so a named speed holds only where the caller says the pack of
 * star players that named the player is in use. The owner approves this list.
 */
export type NamedBowlingSpeed = Readonly<{ sourcePackId: string; playerId: string; range: BowlingSpeedRange }>;
export const NAMED_BOWLING_SPEEDS: readonly NamedBowlingSpeed[] = Object.freeze([
  // Lachlan Stuart, the express star of the three-tier career (owner item 292).
  Object.freeze({ sourcePackId: "featured-tiers-24-01", playerId: "p103", range: Object.freeze({ speedClass: "EXPRESS", normal: 1490, best: 1615 }) }),
]);

/** FNV-1a with a final mix, so that ids that differ only in their last digit do not give similar values. */
export function speedHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) h = Math.imul(h ^ input.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
/** An integer from `low` to `high`, both included, from a hash of public text. */
const between = (low: number, high: number, text: string): number => low + (speedHash(`${BOWLING_SPEED_VERSION}|${text}`) % (high - low + 1));

/**
 * The speed range of a bowler, or null for a player who does not bowl. `starPackId` is the id of the star-player pack
 * whose players are in this world, or null.
 */
export function bowlingSpeedRange(playerId: string, bowlingStyle: BowlingStyle | null, starPackId: string | null = null): BowlingSpeedRange | null {
  if (bowlingStyle === null) return null;
  const draw = (what: string, low: number, high: number) => between(low, high, `${what}|${playerId}`);
  if (bowlingStyle === "FAST") {
    const named = starPackId === null ? undefined : NAMED_BOWLING_SPEEDS.find((n) => n.sourcePackId === starPackId && n.playerId === playerId);
    if (named) return named.range;
    const place = draw("class", 0, 31);
    if (place < FEARSOME_IN_32) return { speedClass: "EXPRESS", normal: draw("normal", 1480, 1500), best: draw("best", 1605, 1620) };
    // The lower of two values, so that most express bowlers top out in the low 150s.
    if (place < EXPRESS_IN_32) return { speedClass: "EXPRESS", normal: draw("normal", 1450, 1490), best: Math.min(draw("best", 1500, 1590), draw("best-2", 1500, 1590)) };
    return ordinary("FAST", draw("normal", 1350, 1410), draw("best", 1390, 1450), 30);
  }
  if (bowlingStyle === "MEDIUM") return ordinary("MEDIUM", draw("normal", 1220, 1300), draw("best", 1280, 1350), 40);
  return ordinary("SPIN", draw("normal", 820, 920), draw("best", 900, 1000), 40);
}
function ordinary(speedClass: BowlingSpeedClass, normal: number, best: number, gap: number): BowlingSpeedRange {
  return { speedClass, normal, best: Math.max(best, normal + gap) };
}

export type BowlingEffortLevel = "CONSERVE" | "NORMAL" | "MAXIMUM";
export type ExecutedLength = "YORKER" | "FULL" | "GOOD" | "SHORT" | "FULL_TOSS";
/** How the length that was bowled moves the speed, in tenths of a km/h. */
const LENGTH_TENTHS: Readonly<Record<ExecutedLength, number>> = Object.freeze({ YORKER: 3, FULL: -3, GOOD: 0, SHORT: 6, FULL_TOSS: -8 });
/** A saving ball is about this much slower than Normal. */
const CONSERVE_TENTHS = 80;
/** Below this stamina the bowler's best falls by 1 km/h for every 4% lost. */
export const SPEED_LOSS_BELOW_STAMINA_BP = 4000;

export type BallSpeedInput = Readonly<{
  range: BowlingSpeedRange;
  effort: BowlingEffortLevel;
  /** The length bowled, from the match record; null when none was recorded. */
  executedLength: ExecutedLength | null;
  matchId: string;
  /** The ball's place in the match, wides and no-balls counted. */
  attemptOrdinal: number;
  bowlerId: string;
  /** Stamina left, 0 to 10,000. Leave out where stamina does not count: the bowler is then always fresh. */
  staminaBp?: number;
}>;

/** The most this bowler can bowl now, in tenths of a km/h. */
export function currentBest(range: BowlingSpeedRange, staminaBp = 10000): number {
  const short = Math.max(0, SPEED_LOSS_BELOW_STAMINA_BP - staminaBp);
  return range.best - Math.floor(short / 40);
}

/**
 * The speed of one ball, in tenths of a km/h: Conserve about 8 km/h under Normal, Normal within 3 of the bowler's usual
 * speed, flat out within 5 of the bowler's best and more often near it. The spread is a hash of the match id, the ball's
 * place in the match and the bowler, all public.
 */
export function ballSpeed(input: BallSpeedInput): number {
  const { range, effort } = input;
  const spread = (salt: string, low: number, high: number) => between(low, high, `ball|${salt}|${input.matchId}|${input.attemptOrdinal}|${input.bowlerId}`);
  const length = input.executedLength === null ? 0 : LENGTH_TENTHS[input.executedLength];
  const best = currentBest(range, input.staminaBp);
  if (effort === "CONSERVE") return Math.min(best, range.normal - CONSERVE_TENTHS + spread("a", -20, 20) + length);
  const band = BOWLING_SPEED_BANDS[range.speedClass];
  if (effort === "NORMAL") return Math.min(best, Math.max(band.min, range.normal + spread("a", -24, 24) + length));
  const below = Math.min(spread("a", 0, 44), spread("b", 0, 44));
  return Math.max(Math.min(best, range.normal), best - Math.max(0, below - length));
}
