import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HighlightMotionMode, LiveFieldPresentation } from "@lcxxvi/contracts";
import { readReducedMotionSetting } from "../motion-setting.js";
import { ballCall } from "./ball-call.js";
import {
  CANVAS_TIMING,
  canvasTextEquivalent,
  planDelivery,
  sceneAt,
  stumpsPoint,
  summariseFrames,
  NON_STRIKER_END,
  STRIKER_END,
  type CanvasFielder,
  type CanvasPlan,
  type CanvasScene,
  type Point,
} from "./match-canvas-geometry.js";
import { takeReplyLatency } from "./match-canvas-metrics.js";
import "./match-canvas.css";

/**
 * P1 item 1: a 2D top-down animated view of the latest ball on the live match screen (design note:
 * docs/design/MATCH_CANVAS_2D.md). Canvas 2D and requestAnimationFrame, no new dependency.
 *
 * Display only. It draws the committed highlight cue the worker already projected (`view.fieldPresentation`) and
 * changes nothing: no command, no state outside this component, nothing saved. The canvas takes no pointer input and
 * no focus. A new ball's first frame is drawn when the reply is rendered and every later frame from a
 * requestAnimationFrame callback, each in a few milliseconds, so it never holds up a click or the next ball. Under
 * reduced motion (the system request, the match's Highlight motion setting or the game's Reduced motion setting), and
 * while a batched advance runs, it draws the ball's end state at once. The paragraph under it is the text equivalent.
 */

export function useSystemReducedMotion(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduce, setReduce] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return undefined;
    const media = matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setReduce(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return reduce;
}

type Palette = {
  sunken: string; outer: string; ground: string; line: string; pitch: string; crease: string; fielder: string;
  fielderInk: string; batter: string; batterInk: string; ball: string; text: string; muted: string; font: string;
  four: string; six: string; wicket: string; extra: string; runs: string;
};

function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    sunken: v("--surface-sunken", "#0b211a"),
    outer: v("--surface-field-outer", "#0e3024"),
    ground: v("--surface-field", "#134030"),
    line: "rgba(236, 244, 239, 0.55)",
    pitch: "#c9b383",
    crease: "#5b4a28",
    fielder: "#eef4ef",
    fielderInk: "#0b2a1f",
    batter: v("--accent", "#e3b341"),
    batterInk: v("--text-on-accent", "#1c1406"),
    ball: "#ffffff",
    text: v("--text-default", "#eef4ef"),
    muted: v("--text-muted", "#a9bdb3"),
    font: v("--font-display", "system-ui, sans-serif"),
    four: v("--colour-boundary", "#6cc5f0"),
    six: v("--colour-six", "#f5cf6a"),
    wicket: v("--colour-wicket", "#ff8f6b"),
    extra: v("--colour-extra", "#e6d27a"),
    runs: "#ffffff",
  };
}

function outcomeColour(palette: Palette, plan: CanvasPlan): string {
  return plan.outcome === "WICKET" ? palette.wicket : plan.outcome === "SIX" ? palette.six : plan.outcome === "FOUR"
    ? palette.four : plan.outcome === "EXTRA" ? palette.extra : palette.runs;
}

type FieldLayer = {
  presentation: LiveFieldPresentation;
  fielders: readonly CanvasFielder[];
};

function disc(ctx: CanvasRenderingContext2D, p: Point, r: number, fill: string, stroke?: string, width = 0.8) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/** The ground, pitch and the fielders who do not move: drawn once per ball into an offscreen canvas. */
function drawGround(ctx: CanvasRenderingContext2D, layer: FieldLayer, palette: Palette, skipFielder: string | null, unit: number, bowlerRunsIn: boolean) {
  const { presentation } = layer;
  ctx.fillStyle = palette.sunken;
  ctx.fillRect(0, 0, 200, 200);
  disc(ctx, { x: 100, y: 100 }, 92, palette.outer);
  disc(ctx, { x: 100, y: 100 }, presentation.boundaryRadiusX10 / 10, palette.ground, palette.line, 1.2);
  ctx.save();
  ctx.setLineDash([3, 2.5]);
  ctx.beginPath();
  ctx.arc(100, 100, presentation.circleRadiusX10 / 10, 0, Math.PI * 2);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "rgba(236, 244, 239, 0.45)";
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = palette.pitch;
  ctx.fillRect(95.5, 72, 9, 48);
  ctx.strokeStyle = palette.crease;
  ctx.lineWidth = 0.6;
  for (const y of [76, 116]) {
    ctx.beginPath();
    ctx.moveTo(93.5, y);
    ctx.lineTo(106.5, y);
    ctx.stroke();
  }
  // Side labels follow the batter now on strike, as on the field diagram.
  const sideSize = Math.max(6, 12 / unit);
  ctx.font = `700 ${sideSize}px ${palette.font}`;
  ctx.fillStyle = palette.muted;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(presentation.strikerHand === "L" ? "OFF" : "LEG", 4, 4);
  ctx.textAlign = "right";
  ctx.fillText(presentation.strikerHand === "L" ? "LEG" : "OFF", 196, 4);
  for (const fielder of layer.fielders) {
    if (!fielder.occupied || fielder.id === skipFielder) continue;
    disc(ctx, fielder.point, 3.2, palette.fielder, palette.fielderInk);
  }
  disc(ctx, { x: presentation.keeperPoint.x10 / 10, y: presentation.keeperPoint.y10 / 10 }, 3.2, palette.fielder, palette.fielderInk);
  if (!bowlerRunsIn) disc(ctx, { x: presentation.bowlerReleasePoint.x10 / 10, y: presentation.bowlerReleasePoint.y10 / 10 - 5 }, 3.2, palette.fielder, palette.fielderInk);
}

function drawStumps(ctx: CanvasRenderingContext2D, at: Point, broken: boolean, colour: string) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = broken ? colour : "#2e2210";
  if (!broken) {
    ctx.beginPath();
    ctx.moveTo(at.x - 1.6, at.y);
    ctx.lineTo(at.x + 1.6, at.y);
    ctx.stroke();
  } else {
    for (const [dx, dy, a] of [[-2.4, -1.2, -0.6], [0, -2.2, 0.2], [2.4, -1, 0.7]] as const) {
      ctx.beginPath();
      ctx.moveTo(at.x + dx - Math.cos(a), at.y + dy - Math.sin(a));
      ctx.lineTo(at.x + dx + Math.cos(a), at.y + dy + Math.sin(a));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  ground: HTMLCanvasElement,
  plan: CanvasPlan,
  scene: CanvasScene,
  palette: Palette,
  word: string,
  unit: number,
  bowler: Point | null,
  way: readonly Point[] | null = null,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(ground, 0, 0);
  ctx.setTransform(ground.width / 200, 0, 0, ground.height / 200, 0, 0);
  const colour = outcomeColour(palette, plan);

  // The outcome effect under everything else: the rope lights for a boundary, a ring where a wicket fell.
  const p = scene.outcomeProgress;
  if (p > 0 && (plan.outcome === "FOUR" || plan.outcome === "SIX")) {
    ctx.save();
    ctx.globalAlpha = 0.9 * (1 - p * 0.6);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(100, 100, 84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.8 * (1 - p);
    ctx.beginPath();
    ctx.arc(plan.end.x, plan.end.y, 3 + p * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (p > 0 && plan.outcome === "WICKET") {
    const at = plan.stumps ? stumpsPoint(plan.stumps) : plan.end;
    ctx.save();
    ctx.globalAlpha = 0.9 * (1 - p);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 3 + p * 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // The ball's path so far: the delivery dashed, the shot solid in the outcome's colour.
  const [release, ...rest] = scene.trail;
  if (release) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([2, 1.5]);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.beginPath();
    ctx.moveTo(release.x, release.y);
    const deliveryPoints = rest.slice(0, 2);
    for (const point of way ?? deliveryPoints) ctx.lineTo(point.x, point.y);
    ctx.stroke();
    if (rest.length >= 3) {
      ctx.setLineDash(plan.loft >= 16 ? [4, 2] : plan.loft > 0 ? [1.5, 1.5] : []);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      ctx.moveTo(rest[1]!.x, rest[1]!.y);
      ctx.lineTo(rest[2]!.x, rest[2]!.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawStumps(ctx, stumpsPoint("STRIKER"), scene.stumpsBroken && plan.stumps === "STRIKER", colour);
  drawStumps(ctx, stumpsPoint("NON_STRIKER"), scene.stumpsBroken && plan.stumps === "NON_STRIKER", colour);

  if (bowler) disc(ctx, bowler, 3.2, palette.fielder, palette.fielderInk);
  if (scene.chaser) disc(ctx, scene.chaser.at, 3.2, palette.fielder, colour, 1.2);
  disc(ctx, scene.nonStriker, 3.2, palette.batter, palette.fielderInk);
  disc(ctx, scene.striker, 3.4, palette.batter, palette.fielderInk);

  // The ball: a shadow on the ground and the ball raised above it by its height.
  disc(ctx, { x: scene.ball.x + scene.ballHeight * 0.25, y: scene.ball.y + 0.6 }, 1.5, "rgba(0, 0, 0, 0.35)");
  disc(ctx, { x: scene.ball.x, y: scene.ball.y - scene.ballHeight }, 1.6 + scene.ballHeight * 0.03, palette.ball, "#071c15", 0.6);

  // Runs as they are completed, beside the striker's end.
  if (plan.runsDrawn > 0 && scene.runsCompleted > 0) {
    ctx.font = `700 ${Math.max(6, 13 / unit)}px ${palette.font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = palette.text;
    ctx.fillText(String(scene.runsCompleted), 110, 96);
  }

  // The call, once the ball has stopped.
  if (p > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p * 3);
    const size = Math.max(9, 22 / unit);
    ctx.font = `800 ${size}px ${palette.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.lineWidth = Math.max(1.2, 3 / unit);
    ctx.strokeStyle = "rgba(4, 16, 12, 0.85)";
    ctx.strokeText(word.toUpperCase(), 100, 188 - (1 - Math.min(1, p * 3)) * 4, 184);
    ctx.fillStyle = colour;
    ctx.fillText(word.toUpperCase(), 100, 188 - (1 - Math.min(1, p * 3)) * 4, 184);
    ctx.restore();
  }
}

export function MatchCanvas({
  presentation,
  activeIndex,
  motionMode,
  quiet = false,
  leadInMs = 0,
  bowled = null,
}: {
  presentation: LiveFieldPresentation;
  activeIndex: number;
  motionMode: HighlightMotionMode;
  /** True while a batched advance runs: the end state is drawn at once, as the broadcast stage does. */
  quiet?: boolean;
  /** The run-up the ground view shows first: the ball here is released at the same moment as there. */
  leadInMs?: number;
  /** A recorded ball's own way to the bat (match/duel-parts.tsx): how long it takes, where it is and the words for it. */
  bowled?: { ms: number; note: string; at(u: number): Point } | null | undefined;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cssSize, setCssSize] = useState(0);
  const systemReduced = useSystemReducedMotion();
  const reduced = motionMode === "REDUCED" || systemReduced || readReducedMotionSetting();
  const cue = presentation.latestHighlight && presentation.latestHighlight.inningsIndex === activeIndex ? presentation.latestHighlight : null;

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const measure = () => {
      const width = Math.round(el.getBoundingClientRect().width);
      if (width > 0) setCssSize(width);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fielders = useMemo<CanvasFielder[]>(
    () => presentation.positions.map((pos) => ({ id: pos.slotId, point: { x: pos.point.x10 / 10, y: pos.point.y10 / 10 }, occupied: pos.occupiedByPlayerId !== null })),
    [presentation.positions],
  );
  const plan = useMemo(() => (cue ? planDelivery(cue, presentation.strikerHand, fielders) : null), [cue, presentation.strikerHand, fielders]);
  const text = cue ? canvasTextEquivalent(cue) + (bowled ? ` ${bowled.note}` : "") : "No ball bowled yet this innings.";
  const word = cue ? ballCall(cue).word : "";
  // The ball being animated. A re-render with the same ball (a field change, a resize, a reply with no new ball)
  // carries its animation on from where it was, or redraws its end state once it has finished; it never plays it again.
  const run = useRef<{ sequence: number; start: number | null; frames: number[]; maxDrawMs: number; done: boolean } | null>(null);

  // A layout effect, so a new ball's first frame is drawn in the same task as the reply's render and painted with it,
  // not one frame later (the 150 ms target runs from the reply to the animation starting).
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cssSize <= 0) return undefined;
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const px = Math.round(cssSize * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const unit = cssSize / 200;
    const palette = readPalette(canvas);
    const ground = document.createElement("canvas");
    ground.width = px;
    ground.height = px;
    const groundCtx = ground.getContext("2d");
    if (!groundCtx) return undefined;
    groundCtx.setTransform(px / 200, 0, 0, px / 200, 0, 0);
    drawGround(groundCtx, { presentation, fielders }, palette, plan?.chaser?.id ?? null, unit, plan !== null && leadInMs > 0);

    if (!plan) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(ground, 0, 0);
      ctx.setTransform(px / 200, 0, 0, px / 200, 0, 0);
      disc(ctx, NON_STRIKER_END, 3.2, palette.batter, palette.fielderInk);
      disc(ctx, STRIKER_END, 3.4, palette.batter, palette.fielderInk);
      canvas.dataset.animState = "idle";
      return undefined;
    }

    // With a run-up to show, the bowler comes in to the crease with the ball while the ground view plays the same run-up.
    const crease = { x: presentation.bowlerReleasePoint.x10 / 10, y: presentation.bowlerReleasePoint.y10 / 10 - 5 };
    const bowlerAt = (sinceMs: number): Point | null => (leadInMs > 0 ? { x: crease.x, y: crease.y - 34 * (1 - Math.min(1, sinceMs / leadInMs)) } : null);
    canvas.dataset.animSequence = String(plan.sequence);
    const current = run.current?.sequence === plan.sequence ? run.current : null;
    // A recorded ball takes its own time and its own way to the bat; from there on nothing differs.
    const wayTo = (u: number) => (bowled ? Array.from({ length: 21 }, (_, i) => bowled.at((u * i) / 20)) : null);
    if (reduced || quiet || current?.done) {
      run.current = { sequence: plan.sequence, start: null, frames: [], maxDrawMs: 0, done: true };
      drawScene(ctx, ground, plan, sceneAt(plan, Number.POSITIVE_INFINITY), palette, word, unit, bowlerAt(Infinity), wayTo(1));
      canvas.dataset.animState = "static";
      // A reply that did not start an animation is not counted against the latency target.
      takeReplyLatency(performance.now());
      return undefined;
    }

    const state = current ?? { sequence: plan.sequence, start: null, frames: [], maxDrawMs: 0, done: false };
    run.current = state;
    canvas.dataset.animState = "playing";
    const draw = (now: number) => {
      if (state.start === null) state.start = now;
      const since = now - state.start, real = Math.max(0, since - leadInMs), elapsed = !bowled ? real : real < bowled.ms ? (real * CANVAS_TIMING.deliveryMs) / bowled.ms : real - bowled.ms + CANVAS_TIMING.deliveryMs;
      const drawStart = performance.now();
      const plain = sceneAt(plan, elapsed), bowler = bowlerAt(since), u = Math.min(1, elapsed / CANVAS_TIMING.deliveryMs);
      const scene = bowled && u < 1 ? { ...plain, ball: bowled.at(u) } : plain;
      drawScene(ctx, ground, plan, bowler && since < leadInMs ? { ...scene, ball: bowler, trail: [] } : scene, palette, word, unit, bowler, wayTo(u));
      state.maxDrawMs = Math.max(state.maxDrawMs, performance.now() - drawStart);
      state.frames.push(now);
      return elapsed;
    };
    if (state.start === null) {
      // The first frame now, and the time from the reply to it. The next animation frame comes after the browser has
      // painted this one, so the time to that callback is recorded too, as an upper bound on the time to the screen.
      draw(performance.now());
      const latency = takeReplyLatency(performance.now());
      if (latency) {
        canvas.dataset.latencyMs = String(latency.fromHandlerMs);
        canvas.dataset.latencyEventMs = latency.fromEventMs === null ? "" : String(latency.fromEventMs);
        canvas.dataset.latencySequence = String(plan.sequence);
        canvas.dataset.latencyPaintedMs = "";
      }
    }
    let first = true;
    let handle = requestAnimationFrame(function frame(now) {
      if (first) {
        first = false;
        const latencyMs = Number(canvas.dataset.latencyMs);
        if (canvas.dataset.latencySequence === String(plan.sequence) && canvas.dataset.latencyPaintedMs === "" && Number.isFinite(latencyMs)) {
          canvas.dataset.latencyPaintedMs = String(Math.round((latencyMs + performance.now() - state.frames[0]!) * 10) / 10);
        }
      }
      const elapsed = draw(now);
      if (elapsed < plan.totalMs) {
        handle = requestAnimationFrame(frame);
        return;
      }
      state.done = true;
      // Frame rate from the animation-frame timestamps only: the first frame was drawn outside one.
      const summary = summariseFrames(state.frames.slice(1));
      canvas.dataset.animState = "done";
      canvas.dataset.fps = String(summary.fps);
      canvas.dataset.frames = String(summary.frames);
      canvas.dataset.maxFrameGapMs = String(summary.maxGapMs);
      canvas.dataset.p95FrameGapMs = String(summary.p95GapMs);
      canvas.dataset.maxDrawMs = String(Math.round(state.maxDrawMs * 100) / 100);
      canvas.dataset.doneSequence = String(plan.sequence);
    });
    return () => cancelAnimationFrame(handle);
  }, [plan, cssSize, reduced, quiet, presentation, fielders, word, leadInMs, bowled]);

  return (
    <figure className="match-canvas" data-testid="match-canvas" data-reduced-motion={reduced ? "true" : "false"} aria-labelledby="match-canvas-title">
      <figcaption id="match-canvas-title" className="match-canvas-title">Ball view</figcaption>
      <div className="match-canvas-box">
        <canvas
          ref={canvasRef}
          className="match-canvas-surface"
          data-testid="match-canvas-surface"
          role="img"
          aria-label={`Top-down view of the ground. ${text}`}
        />
      </div>
      <p className="match-canvas-text" data-testid="match-canvas-text">{text}</p>
    </figure>
  );
}
