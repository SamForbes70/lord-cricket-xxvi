/**
 * Did the ball do what it was meant to, and did the batter read it? Answers come from the match's own public facts by a
 * hash, as a ball's speed does, so no random draw is added. Nothing that chooses a ball or a plan may call `ballRolls`.
 * Pure and deterministic.
 */
import { speedHash, type ExecutedLength } from "../bowling-speed.js";
import type { BallKind, BallPack, IntendedLength } from "./pack.js";
import { onLine, stockBall, type BowlingStyle } from "./set.js";

export type ReadAnswer = "FOOLED" | "AS_IT_CAME" | "PICKED";
/** One earlier ball of this bowler in this innings, as everyone saw it. A ball that did nothing was seen as straight. */
export type SeenBall = Readonly<{ kind: BallKind; length: ExecutedLength }>;
export type BatterRatings = Readonly<{ timing: number; defence: number; /** Against pace or spin, whichever is bowling. */ against: number }>;

const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(high, n));
const div = (n: number, d: number): number => Math.floor((2 * n + d) / (2 * d));
/** A full toss is a full ball as far as expecting it goes. */
const asAimed = (length: ExecutedLength): IntendedLength => (length === "FULL_TOSS" ? "FULL" : length);

/** Percent of times the ball does what it is meant to. The stock pace ball always does. */
export function comesOutPercent(p: BallPack, kind: BallKind, grip: number, conditionPct: number): number {
  if (kind === "STRAIGHT") return 100;
  const c = p.comesOut, sideways = p.kinds[kind].shape === "MOVES";
  return clamp(div(100 * c.atSixty + 10 * c.perTenGrip * (grip - 60) + (sideways ? 10 * c.perTenCondition * (conditionPct - 100) : 0), 100), c.least, c.most);
}

/** How far the batter expects this kind and length, 0 to 10,000. `seen` is oldest first. */
export function expectationBp(p: BallPack, style: BowlingStyle, kind: BallKind, length: ExecutedLength, seen: readonly SeenBall[]): number {
  const r = p.read, aimed = asAimed(length);
  const priorKind = kind === stockBall(style) ? r.priorStock : r.priorOther;
  let total = r.priorWeight, sameKind = 0, sameLength = 0;
  for (let i = 0; i < Math.min(r.memory.length, seen.length); i += 1) {
    const ball = seen[seen.length - 1 - i]!, w = r.memory[i]!;
    total += w;
    if (ball.kind === kind) sameKind += w;
    if (asAimed(ball.length) === aimed) sameLength += w;
  }
  const share = (prior: number, same: number) => div(100 * prior * r.priorWeight + 10000 * same, total);
  let byLength = share(r.priorLength[aimed], sameLength);
  // The game already charges for a repeated yorker or short ball, so expecting the length again adds nothing more.
  if (aimed === "YORKER" || aimed === "SHORT") byLength = Math.min(byLength, 100 * r.priorLength[aimed]);
  return div(r.kindShare * share(priorKind, sameKind) + (100 - r.kindShare) * byLength, 100);
}

export type ReadInput = Readonly<{ style: BowlingStyle; kind: BallKind; length: ExecutedLength; seen: readonly SeenBall[]; variation: number; ballsFaced: number;
  /** Null for the bowler's own view: other sides' ratings may be hidden, so an average batter is assumed. */
  batter: BatterRatings | null }>;
/** How ready the batter is, in hundredths of a point. 5,000 is an even contest. */
export function readiness(p: BallPack, x: ReadInput): number {
  const r = p.read, a = r.ability;
  // Tenths of an ability point over the centre, times readiness points for ten of them.
  const ability = x.batter === null ? 0 : (a.timing * x.batter.timing + a.defence * x.batter.defence + a.against * x.batter.against - 10 * a.centre) * a.perTen;
  const expecting = div((expectationBp(p, x.style, x.kind, x.length, x.seen) - 100 * r.expectCentre) * r.expectPoints, 100);
  return 5000 + ability + 100 * onLine(r.settling, x.ballsFaced) + expecting - 10 * r.disguisePerTen * (x.variation - r.disguiseCentre) - 100 * p.kinds[x.kind].hides;
}
/** Chances in 10,000. */
export function readChances(p: BallPack, readinessHundredths: number): Readonly<{ fooled: number; picked: number }> {
  const r = p.read, move = div((readinessHundredths - 5000) * r.perPointHundredths, 100);
  return { fooled: clamp(100 * r.even - move, 100 * r.least, 100 * r.most), picked: clamp(100 * r.even + move, 100 * r.least, 100 * r.most) };
}
export const readFrom = (chances: Readonly<{ fooled: number; picked: number }>, roll: number): ReadAnswer =>
  (roll < chances.fooled ? "FOOLED" : roll >= 10000 - chances.picked ? "PICKED" : "AS_IT_CAME");

export type BallFacts = Readonly<{ matchId: string; /** The ball's place in the match, wides and no-balls counted. */ attemptOrdinal: number; bowlerId: string }>;
/** Two numbers from 0 to 9,999 that settle whether the ball did its job and whether it was read. */
export function ballRolls(f: BallFacts): Readonly<{ comesOut: number; read: number }> {
  const roll = (what: string) => speedHash(`LC_BALL_READ|${what}|${f.matchId}|${f.attemptOrdinal}|${f.bowlerId}`) % 10000;
  return { comesOut: roll("out"), read: roll("read") };
}
