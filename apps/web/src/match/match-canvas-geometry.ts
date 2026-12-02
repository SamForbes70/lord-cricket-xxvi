import type { DeliveryHighlightCue, FieldPointX10, Hand } from "@lcxxvi/contracts";
import { cuePointsForDiagram } from "@lcxxvi/projections";

/**
 * P1 item 1: the 2D match canvas. Pure geometry and timing for one delivery's animation, kept apart from the canvas
 * drawing so it can be unit tested. Display only: everything here is computed from a committed highlight cue
 * (`buildDeliveryHighlightCues`, `packages/projections/src/field-presentation.ts`) and the field the worker already
 * projected. Nothing here reads or advances the match's random stream, and nothing is saved.
 *
 * Coordinates are the field diagram's: a 200 by 200 square, centre (100, 100), bowler at the top, keeper at the bottom.
 * Shots are drawn in the ADR-041 display convention through `cuePointsForDiagram`, so the canvas, the field diagram,
 * the wagon wheel and the commentary agree about the side of every recorded shot.
 */

export type Point = { readonly x: number; readonly y: number };

export type CanvasCue = Pick<
  DeliveryHighlightCue,
  | "sequence"
  | "overBallLabel"
  | "strikerName"
  | "strikerHand"
  | "bowlerName"
  | "momentKind"
  | "runsScored"
  | "batRuns"
  | "boundary"
  | "legality"
  | "dismissalKind"
  | "dismissedPlayerName"
  | "fieldOutcome"
  | "trajectory"
  | "recordedSector"
  | "sectorStatus"
  | "releasePoint"
  | "pitchBouncePoint"
  | "strikerCreasePoint"
  | "targetPoint"
>;

export type CanvasFielder = { readonly id: string; readonly point: Point; readonly occupied: boolean };

/** Phase lengths in milliseconds. The whole ball, with its outcome, takes under two seconds. */
export const CANVAS_TIMING = {
  /** Release to the batter's crease (bounce at `BOUNCE_SHARE` of it). */
  deliveryMs: 480,
  /** Bat to where the ball ends. */
  shotMs: 720,
  /** The outcome effect (boundary rope, stumps, runs) after the ball has stopped. */
  outcomeMs: 560,
  /** One run between the creases. */
  runMs: 420,
  /** Runs drawn at most: a long run of overthrows is shown as three. */
  maxRunsDrawn: 3,
} as const;

const BOUNCE_SHARE = 0.62;

/** The striker's and non-striker's crease lines in diagram units (the SVG draws them at y 116 and 76). */
export const STRIKER_END: Point = { x: 103.5, y: 117 };
export const NON_STRIKER_END: Point = { x: 96.5, y: 76.5 };
const STUMPS_STRIKER: Point = { x: 100, y: 118 };
const STUMPS_NON_STRIKER: Point = { x: 100, y: 74 };

export type OutcomeKind = "FOUR" | "SIX" | "WICKET" | "RUNS" | "DOT" | "EXTRA";

export type CanvasPlan = {
  readonly sequence: number;
  readonly release: Point;
  readonly bounce: Point;
  readonly crease: Point;
  /** Where the ball ends (reflected into the frame of the batter now on strike, ADR-041). */
  readonly end: Point;
  /** Peak height, in diagram units, of a lofted shot's arc (0 along the ground). */
  readonly loft: number;
  readonly hasShot: boolean;
  readonly outcome: OutcomeKind;
  /** Which stumps break, if any. */
  readonly stumps: "STRIKER" | "NON_STRIKER" | null;
  /** Runs the batters are drawn running (0 for a boundary). */
  readonly runsDrawn: number;
  /** The fielder drawn chasing the ball (the nearest occupied slot to where it ends; illustrative, see the note). */
  readonly chaser: { readonly id: string; readonly from: Point; readonly to: Point } | null;
  readonly startMs: { readonly shot: number; readonly outcome: number };
  readonly totalMs: number;
};

const toPoint = (p: FieldPointX10): Point => ({ x: p.x10 / 10, y: p.y10 / 10 });
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerpPoint = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
export const clamp01 = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t);
export const easeOutCubic = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
export const easeInOutSine = (t: number): number => (1 - Math.cos(Math.PI * clamp01(t))) / 2;
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export function outcomeKind(cue: Pick<CanvasCue, "dismissalKind" | "boundary" | "legality" | "runsScored">): OutcomeKind {
  if (cue.dismissalKind) return "WICKET";
  if (cue.boundary === "SIX") return "SIX";
  if (cue.boundary === "FOUR") return "FOUR";
  if (cue.legality === "WIDE" || cue.legality === "NO_BALL") return "EXTRA";
  return cue.runsScored > 0 ? "RUNS" : "DOT";
}

/**
 * Runs the batters are drawn running. The cue carries the runs scored, extras included, but not the runs run, so this
 * is the runs scored less the one-run penalty of a wide or no ball, and none for a boundary; at most three are drawn.
 */
export function runsDrawn(cue: Pick<CanvasCue, "boundary" | "legality" | "runsScored" | "dismissalKind">): number {
  if (cue.boundary !== "NONE") return 0;
  const penalty = cue.legality === "WIDE" || cue.legality === "NO_BALL" ? 1 : 0;
  const ran = Math.max(0, cue.runsScored - penalty);
  // A run out is drawn as an attempted run that the stumps end.
  const attempt = cue.dismissalKind === "RUN_OUT" ? ran + 1 : ran;
  return Math.min(CANVAS_TIMING.maxRunsDrawn, attempt);
}

/** The occupied fielder nearest a point, or null. Ties go to the earlier fielder in the list, so it is stable. */
export function nearestFielder(fielders: readonly CanvasFielder[], to: Point): CanvasFielder | null {
  let best: CanvasFielder | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const fielder of fielders) {
    if (!fielder.occupied) continue;
    const d = distance(fielder.point, to);
    if (d < bestDistance) {
      best = fielder;
      bestDistance = d;
    }
  }
  return best;
}

/** Plans one ball's animation in the frame of the batter now on strike (`diagramHand`). */
export function planDelivery(cue: CanvasCue, diagramHand: Hand, fielders: readonly CanvasFielder[]): CanvasPlan {
  const framed = cuePointsForDiagram(cue, diagramHand);
  const release = toPoint(cue.releasePoint);
  const bounce = toPoint(framed.pitchBouncePoint);
  const crease = toPoint(cue.strikerCreasePoint);
  const end = toPoint(framed.targetPoint);
  const outcome = outcomeKind(cue);
  const hasShot = cue.sectorStatus === "RECORDED_SECTOR";
  const loft = !hasShot ? 0 : cue.boundary === "SIX" ? 30 : cue.trajectory === "AERIAL" ? 16 : cue.trajectory === "EDGE" ? 4 : 0;
  const stumps =
    cue.dismissalKind === "BOWLED" || cue.dismissalKind === "HIT_WICKET" || cue.dismissalKind === "STUMPED"
      ? "STRIKER"
      : cue.dismissalKind === "RUN_OUT"
        ? "NON_STRIKER"
        : null;
  const ran = runsDrawn(cue);
  const chase = hasShot && cue.boundary !== "SIX" ? nearestFielder(fielders, end) : null;
  // To a boundary the chaser gives up halfway; otherwise the chaser reaches the ball where it stops.
  const chaser = chase
    ? { id: chase.id, from: chase.point, to: cue.boundary === "FOUR" ? lerpPoint(chase.point, end, 0.5) : end }
    : null;
  const shot = CANVAS_TIMING.deliveryMs;
  const ballOutcome = shot + (hasShot ? CANVAS_TIMING.shotMs : Math.round(CANVAS_TIMING.shotMs * 0.45));
  const runsEnd = shot + ran * CANVAS_TIMING.runMs;
  const outcomeStart = Math.max(ballOutcome, runsEnd);
  return {
    sequence: cue.sequence,
    release,
    bounce,
    crease,
    end,
    loft,
    hasShot,
    outcome,
    stumps,
    runsDrawn: ran,
    chaser,
    startMs: { shot, outcome: outcomeStart },
    totalMs: outcomeStart + CANVAS_TIMING.outcomeMs,
  };
}

export type CanvasPhase = "DELIVERY" | "SHOT" | "OUTCOME" | "DONE";

export type CanvasScene = {
  readonly phase: CanvasPhase;
  /** The ball's position on the ground (its shadow). */
  readonly ball: Point;
  /** How high the ball is drawn above its shadow, in diagram units. */
  readonly ballHeight: number;
  /** The path drawn so far, as a polyline of ground points. */
  readonly trail: readonly Point[];
  readonly striker: Point;
  readonly nonStriker: Point;
  readonly chaser: { readonly id: string; readonly at: Point } | null;
  /** 0 to 1 through the outcome effect; 1 once it has finished. */
  readonly outcomeProgress: number;
  readonly stumpsBroken: boolean;
  /** Runs completed so far (for the running count). */
  readonly runsCompleted: number;
};

/** The ball on its path at `ms` after release. */
function ballAt(plan: CanvasPlan, ms: number): { ball: Point; height: number; trail: Point[] } {
  const { deliveryMs } = CANVAS_TIMING;
  if (ms < deliveryMs) {
    const u = clamp01(ms / deliveryMs);
    if (u < BOUNCE_SHARE) {
      const v = u / BOUNCE_SHARE;
      const ball = lerpPoint(plan.release, plan.bounce, v);
      return { ball, height: 2.2 * (1 - v), trail: [plan.release, ball] };
    }
    const v = (u - BOUNCE_SHARE) / (1 - BOUNCE_SHARE);
    const ball = lerpPoint(plan.bounce, plan.crease, v);
    return { ball, height: 1.4 * Math.sin(Math.PI * v), trail: [plan.release, plan.bounce, ball] };
  }
  const shotLength = (plan.hasShot ? CANVAS_TIMING.shotMs : Math.round(CANVAS_TIMING.shotMs * 0.45));
  const v = easeOutCubic((ms - deliveryMs) / shotLength);
  const ball = lerpPoint(plan.crease, plan.end, v);
  return { ball, height: plan.loft * Math.sin(Math.PI * v), trail: [plan.release, plan.bounce, plan.crease, ball] };
}

/**
 * Where the two batters are at `ms`: running `runsDrawn` lengths from the start of the shot. A run out's last attempted
 * run stops halfway, short of the crease.
 */
function battersAt(plan: CanvasPlan, ms: number): { striker: Point; nonStriker: Point; completed: number } {
  const since = ms - plan.startMs.shot;
  if (plan.runsDrawn === 0 || since <= 0) return { striker: STRIKER_END, nonStriker: NON_STRIKER_END, completed: 0 };
  const limit = plan.stumps === "NON_STRIKER" ? plan.runsDrawn - 0.5 : plan.runsDrawn;
  const lengths = Math.min(limit, since / CANVAS_TIMING.runMs);
  const whole = Math.floor(lengths);
  const part = easeInOutSine(lengths - whole);
  const fromStrikerEnd = whole % 2 === 0;
  const from = fromStrikerEnd ? STRIKER_END : NON_STRIKER_END;
  const to = fromStrikerEnd ? NON_STRIKER_END : STRIKER_END;
  return { striker: lerpPoint(from, to, part), nonStriker: lerpPoint(to, from, part), completed: whole };
}

/** The scene at `ms` after the animation started. Any time at or past `totalMs` (including Infinity) is the end state. */
export function sceneAt(plan: CanvasPlan, ms: number): CanvasScene {
  const t = Number.isFinite(ms) ? Math.max(0, ms) : plan.totalMs;
  const phase: CanvasPhase =
    t >= plan.totalMs ? "DONE" : t >= plan.startMs.outcome ? "OUTCOME" : t >= CANVAS_TIMING.deliveryMs ? "SHOT" : "DELIVERY";
  const { ball, height, trail } = ballAt(plan, Math.min(t, plan.totalMs));
  const batters = battersAt(plan, Math.min(t, plan.totalMs));
  const chaseProgress = easeOutCubic((t - plan.startMs.shot) / CANVAS_TIMING.shotMs);
  const chaser = plan.chaser
    ? { id: plan.chaser.id, at: t <= plan.startMs.shot ? plan.chaser.from : lerpPoint(plan.chaser.from, plan.chaser.to, chaseProgress) }
    : null;
  const outcomeProgress = clamp01((t - plan.startMs.outcome) / CANVAS_TIMING.outcomeMs);
  const stumpsBroken =
    plan.stumps === "STRIKER" ? t >= CANVAS_TIMING.deliveryMs : plan.stumps === "NON_STRIKER" ? t >= plan.startMs.outcome : false;
  return {
    phase,
    ball,
    ballHeight: height,
    trail,
    striker: batters.striker,
    nonStriker: batters.nonStriker,
    chaser,
    outcomeProgress,
    stumpsBroken,
    runsCompleted: batters.completed,
  };
}

/** The point the stumps break at, for drawing. */
export function stumpsPoint(which: "STRIKER" | "NON_STRIKER"): Point {
  return which === "STRIKER" ? STUMPS_STRIKER : STUMPS_NON_STRIKER;
}

/** Commentary words for a recorded sector (ADR 013 / ADR-041), the same words `SECTOR_NAMES` gives. */
const SECTOR_WORDS = ["third man", "point", "cover", "mid-off", "mid-on", "midwicket", "square leg", "fine leg"] as const;

const DISMISSAL_WORDS: Record<NonNullable<CanvasCue["dismissalKind"]>, string> = {
  BOWLED: "bowled",
  LBW: "leg before wicket",
  CAUGHT: "caught",
  RUN_OUT: "run out",
  STUMPED: "stumped",
  HIT_WICKET: "hit wicket",
};

/**
 * The text equivalent of what the canvas draws for a ball: who bowled to whom, where the ball went and what came of
 * it. Plain words, no dashes, Australian spelling.
 */
export function canvasTextEquivalent(cue: CanvasCue): string {
  const parts = [`Ball ${cue.overBallLabel}: ${cue.bowlerName} to ${cue.strikerName}.`];
  if (cue.recordedSector !== null && cue.sectorStatus === "RECORDED_SECTOR") {
    const how =
      cue.boundary === "SIX" || cue.trajectory === "AERIAL" ? "Hit in the air" : cue.trajectory === "EDGE" ? "Edged" : "Played along the ground";
    parts.push(`${how} towards ${SECTOR_WORDS[cue.recordedSector]}.`);
  } else if (cue.legality === "WIDE") {
    parts.push("Wide, through to the keeper.");
  } else if (!cue.dismissalKind || cue.dismissalKind === "CAUGHT") {
    parts.push("Through to the keeper.");
  }
  const outcome = outcomeKind(cue);
  if (outcome === "WICKET" && cue.dismissalKind) {
    parts.push(`Wicket: ${cue.dismissedPlayerName ?? cue.strikerName} ${DISMISSAL_WORDS[cue.dismissalKind]}.`);
  } else if (outcome === "SIX") parts.push("Six runs.");
  else if (outcome === "FOUR") parts.push("Four runs.");
  else if (cue.runsScored === 0) parts.push("No run.");
  else parts.push(cue.runsScored === 1 ? "One run." : `${cue.runsScored} runs.`);
  return parts.join(" ");
}

/**
 * Frame timing summary for an animation: the mean frame rate over its frames and the longest gap between two frames.
 * `frameTimes` are rAF timestamps in milliseconds, in order.
 */
export function summariseFrames(frameTimes: readonly number[]): { frames: number; fps: number; maxGapMs: number; p95GapMs: number } {
  if (frameTimes.length < 2) return { frames: frameTimes.length, fps: 0, maxGapMs: 0, p95GapMs: 0 };
  const gaps: number[] = [];
  for (let i = 1; i < frameTimes.length; i++) gaps.push(frameTimes[i]! - frameTimes[i - 1]!);
  const span = frameTimes[frameTimes.length - 1]! - frameTimes[0]!;
  const sorted = [...gaps].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]!;
  return {
    frames: frameTimes.length,
    fps: span > 0 ? Math.round(((frameTimes.length - 1) * 1000 * 10) / span) / 10 : 0,
    maxGapMs: Math.round(Math.max(...gaps) * 10) / 10,
    p95GapMs: Math.round(p95 * 10) / 10,
  };
}
