/**
 * Which balls a bowler has, and which way they go. Worked out from ratings and the player id every time and never saved.
 * Pure and deterministic; no draw from a match's random stream.
 */
import type { Player } from "@lcxxvi/contracts";
import { speedHash } from "../bowling-speed.js";
import type { BallKind, BallPack, IntendedLength, Line, Shape } from "./pack.js";

export type BowlingStyle = NonNullable<Player["bowlingStyle"]>;
export type Hand = "R" | "L";
export type BowlerRatings = Readonly<{ playerId: string; style: BowlingStyle; control: number; movement: number; variation: number }>;
/** The balls a bowler has, stock ball first, each with the rating for bowling it. */
export type BallSet = readonly Readonly<{ kind: BallKind; grip: number }>[];
/** One ball as chosen: what kind and what length. */
export type BallCall = Readonly<{ kind: BallKind; length: IntendedLength }>;

const POSSIBLE: Readonly<Record<BowlingStyle, readonly BallKind[]>> = Object.freeze({
  FAST: ["OUTSWINGER", "INSWINGER", "OUT_SEAMER", "IN_SEAMER", "SLOWER", "BOUNCER"],
  MEDIUM: ["OUTSWINGER", "INSWINGER", "OUT_CUTTER", "IN_CUTTER", "SLOWER"],
  OFF_SPIN: ["OVERSPINNER", "ARM_BALL", "QUICKER", "CARROM"],
  LEG_SPIN: ["OVERSPINNER", "WRONG_UN", "FLIPPER"],
  SLOW_LEFT_ARM: ["OVERSPINNER", "ARM_BALL", "QUICKER"],
  LEFT_ARM_WRIST: ["OVERSPINNER", "WRONG_UN", "FLIPPER"],
});
export const isPaceStyle = (style: BowlingStyle): boolean => style === "FAST" || style === "MEDIUM";
export const stockBall = (style: BowlingStyle): BallKind => (isPaceStyle(style) ? "STRAIGHT" : "BREAK");
export const possibleBalls = (style: BowlingStyle): readonly BallKind[] => [stockBall(style), ...POSSIBLE[style]];
/** The way a pace bowler's ball moves by nature, for a right-hander. */
export const naturalWay = (playerId: string): "AWAY" | "IN" => (speedHash(`LC_BALL_SET|way|${playerId}`) % 2 === 0 ? "AWAY" : "IN");

/** The rating for bowling one ball, 0 to 100. */
export function gripRating(p: BallPack, b: BowlerRatings, kind: BallKind): number {
  const k = p.kinds[kind], g = k.grip;
  const against = isPaceStyle(b.style) && k.moves !== null && k.moves !== naturalWay(b.playerId);
  const less = g.less + (against ? (k.condition === "NEW_BALL" ? p.set.againstSwing : p.set.againstSeam) : 0);
  return Math.max(0, Math.floor((g.movement * b.movement + g.control * b.control + g.variation * b.variation + 5) / 10) - less);
}

export function ballSet(p: BallPack, b: BowlerRatings): BallSet {
  const pace = isPaceStyle(b.style), stock = stockBall(b.style);
  const count = 1 + p.set.variationSteps.filter((step) => b.variation >= step).length + (pace ? p.set.paceExtra : 0);
  const ranked = POSSIBLE[b.style].map((kind, order) => ({ kind, order, grip: gripRating(p, b, kind) })).sort((x, y) => y.grip - x.grip || x.order - y.order);
  // Every pace bowler has the swing that comes naturally, whatever else they have.
  const natural = pace ? (naturalWay(b.playerId) === "AWAY" ? "OUTSWINGER" : "INSWINGER") : null;
  const extras = [...ranked.filter((x) => x.kind === natural), ...ranked.filter((x) => x.kind !== natural)].slice(0, count);
  return [{ kind: stock, grip: gripRating(p, b, stock) }, ...extras.map(({ kind, grip }) => ({ kind, grip }))];
}
/** A bowler's best ball after the stock one. It is a name only and gives no bonus. */
export function signatureBall(set: BallSet): BallKind {
  return [...set.slice(1)].sort((a, b) => b.grip - a.grip)[0]?.kind ?? set[0]!.kind;
}
/** Every kind and length a bowler may choose. */
export const callsOf = (p: BallPack, set: BallSet): readonly BallCall[] => set.flatMap((b) => p.kinds[b.kind].aims.map((length) => ({ kind: b.kind, length })));

/** Which way a ball goes for this batter, or null if it does not move sideways. Spin goes by bowling style, not by the hand on the record. */
export function moveFor(p: BallPack, style: BowlingStyle, kind: BallKind, batHand: Hand): "AWAY" | "IN" | null {
  const k = p.kinds[kind];
  if (k.shape !== "MOVES") return null;
  let forRightHander = k.moves;
  if (forRightHander === null) {
    const stockWay = style === "OFF_SPIN" || style === "LEFT_ARM_WRIST" ? "IN" : "AWAY";
    forRightHander = kind === "BREAK" ? stockWay : stockWay === "IN" ? "AWAY" : "IN";
  }
  return batHand === "R" ? forRightHander : forRightHander === "AWAY" ? "IN" : "AWAY";
}
export function shapeFor(p: BallPack, style: BowlingStyle, kind: BallKind, batHand: Hand): Shape {
  const shape = p.kinds[kind].shape;
  return shape === "MOVES" ? moveFor(p, style, kind, batHand)! : shape;
}

const div = (n: number, d: number): number => Math.floor((2 * n + d) / (2 * d));
/** A value on a straight line, whole numbers only. */
export function onLine(line: Line, x: number): number {
  if (x <= line.at) return line.from;
  if (x >= line.until) return line.to;
  return line.from + div((line.to - line.from) * (x - line.at), line.until - line.at);
}
export type BallConditions = Readonly<{ /** Legal balls bowled in the innings. */ legalBalls: number; seamBp: number; turnBp: number }>;
/** How much of its own effect a ball has here, in percent. Below nothing, it helps the batter. */
export function conditionPercent(p: BallPack, kind: BallKind, at: BallConditions, aggression: number): number {
  const c = p.kinds[kind].condition;
  if (c === "NONE") return 100;
  if (c === "ATTACK") return p.conditions.ATTACK[Math.max(0, Math.min(4, aggression))]!;
  return onLine(p.conditions[c], c === "SEAM" ? at.seamBp : c === "TURN" ? at.turnBp : at.legalBalls);
}
