import type { DeliveryHighlightCue, LiveFieldPresentation } from "@lcxxvi/contracts";
import { CANVAS_TIMING, clamp01, easeInOutSine, easeOutCubic, planDelivery, sceneAt, type CanvasPlan } from "../match/match-canvas-geometry.js";
import { HALF_PITCH, ROPE, toWorld, type Camera, type ShotName } from "./camera.js";
import { POSES, blend, drawFigure, drawShadow, type Dress, type Pose, type PoseName } from "./figure.js";
import { planFlight, toSceneMs, type Flight, type FlightBall } from "./flight.js";
import { glow, type Plate } from "./plate.js";
import { drawFaint, drawNumber, drawTracer } from "./tracer.js";
import { STADIUM_LEAD_MS as LEAD_MS } from "./quality.js";

/**
 * One ball, drawn in the ground. Everything here is worked out from the committed ball record through the field map's own
 * planner (`planDelivery`, `sceneAt`), so the two pictures and the scorecard cannot disagree: who, where, in the air or
 * along the ground, how many runs, how the batter was out. What the record does not hold (the exact stroke, a ball's
 * height, how far a six went) is drawn plainly and never written down as fact. It sends nothing and saves nothing.
 */

const CUT_MS = 640;

export type Cast = {
  dress(playerId: string | null, as: "BATTER" | "FIELDER" | "KEEPER" | "BOWLER"): Dress;
  /** At the bowler's end, and at square leg. */
  umpires: readonly [Dress, Dress];
  ball: "white" | "red";
  leftArm: boolean;
  /** What the big screen says between moments. */
  screen: readonly [string, string];
  outcomeColour: string;
};

export type Ball = {
  cue: DeliveryHighlightCue; plan: CanvasPlan; shot: ShotName; stroke: PoseName;
  release: V; bounce: V; bat: V; end: V; endHeight: number; peak: number;
  /** The recorded ball's own path, for a match that records one (flight.ts). Without it the ball is drawn as it always was. */
  bowled?: { flight: Flight; name: string; speed: string; express: boolean };
};
/** A recorded ball and the words the big screen shows for it. */
export type RecordedBall = FlightBall & { name: string; speed: string; express: boolean };
type V = { x: number; z: number };
/** Where the keeper waits for a recorded ball, off the line of its path; the same for every ball, so it gives nothing away. */
const KEEPER_X = 1.3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => ({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) });

/** The latest ball in its own batter's frame, so a left-hander bats left-handed whoever is on strike next. */
export function ballFrame(p: LiveFieldPresentation): LiveFieldPresentation {
  const cue = p.latestHighlight;
  if (!cue || cue.inningsIndex !== p.activeInningsIndex || cue.strikerHand === p.strikerHand) return p;
  const flip = <T extends { x10: number }>(q: T): T => ({ ...q, x10: 2000 - q.x10 });
  return { ...p, strikerHand: cue.strikerHand, positions: p.positions.map((s) => ({ ...s, point: flip(s.point) })), keeperPoint: flip(p.keeperPoint) };
}

const spots = (p: LiveFieldPresentation) => p.positions.map((s) => ({ id: s.slotId, playerId: s.occupiedByPlayerId, point: { x: s.point.x10 / 10, y: s.point.y10 / 10 }, occupied: s.occupiedByPlayerId !== null }));

export function planBall(p: LiveFieldPresentation, cue: DeliveryHighlightCue, close: Camera, leftArm: boolean, recorded: RecordedBall | null = null): Ball {
  const plan = planDelivery(cue, p.strikerHand, spots(p)), f = cue.strikerHand === "L" ? -1 : 1;
  const bat = { x: 0.18 * f, z: -8.9 };
  let end = toWorld(plan.end);
  const r = Math.hypot(end.x, end.z) || 1;
  // A six carries over the rope into the first rows; a four stops at the boards.
  if (plan.outcome === "SIX") end = { x: (end.x / r) * (ROPE + 9), z: (end.z / r) * (ROPE + 9) };
  if (plan.outcome === "FOUR") end = { x: (end.x / r) * (ROPE + 3.5), z: (end.z / r) * (ROPE + 3.5) };
  if (!plan.hasShot) end = plan.stumps === "STRIKER" && cue.dismissalKind !== "STUMPED" ? { x: 0.05 * f, z: -HALF_PITCH - 0.4 } : cue.dismissalKind === "LBW" ? { x: 0.3 * f, z: -9 } : toWorld({ x: p.keeperPoint.x10 / 10, y: p.keeperPoint.y10 / 10 });
  // The stroke is the plainest one for where the ball was recorded going; the record does not name a stroke.
  const dx = (end.x - bat.x) * f, dz = end.z - bat.z, a = (Math.atan2(dx, dz) * 180) / Math.PI;
  const air = cue.boundary === "SIX" || cue.trajectory === "AERIAL";
  const stroke: PoseName = !plan.hasShot ? (cue.legality === "WIDE" ? "leave" : "block")
    : Math.abs(a) < 52 ? (air ? "driveUp" : plan.runsDrawn === 0 && plan.outcome === "DOT" ? "block" : "drive") : a >= 52 && a < 135 ? "cut" : a <= -52 && a > -128 ? "pull" : "glance";
  const seen = close.p(end.x, air ? 6 : 0, end.z), stay = !plan.hasShot || (end.z > -14 && seen[0] > close.w * 0.03 && seen[0] < close.w * 0.97 && seen[2] > 8 && seen[1] < close.h * 0.97);
  const release = { x: (leftArm ? -1 : 1) * 0.52, z: 8.6 };
  // A wide passes out of reach on the side it moved to, or outside off stump when it went straight. The side is not recorded.
  const reach = recorded && cue.legality === "WIDE" ? { x: (recorded.moved && recorded.path === "IN" ? -1.15 : 1.35) * f, z: bat.z } : bat;
  const flight = recorded && planFlight(recorded, cue.strikerHand, release, reach);
  // Past the bat a ball goes on along the line it already had: it must not seem to move again. The keeper goes to it.
  if (flight && !plan.hasShot && !plan.stumps && cue.dismissalKind === null) {
    const [ax, , az] = flight.at(0.98), [bx, , bz] = flight.at(1);
    end = { x: bx + ((bx - ax) / (bz - az)) * (-14.4 - bz), z: -14.4 };
  }
  return {
    ...(flight ? { bowled: { flight, name: recorded.name, speed: recorded.speed, express: recorded.express } } : {}),
    cue, plan, stroke, shot: stay ? "close" : "wide", bat: flight ? reach : bat, end,
    release, bounce: toWorld(plan.bounce),
    endHeight: plan.outcome === "SIX" ? 4.5 : cue.dismissalKind === "CAUGHT" ? 1.7 : plan.hasShot ? 0.08 : plan.stumps ? 0.45 : flight ? Math.min(1.7, Math.max(1, flight.at(1)[1] + 0.2)) : 0.75,
    peak: plan.outcome === "SIX" ? 27 : cue.trajectory === "AERIAL" ? 13 : cue.trajectory === "EDGE" ? 1.1 : 0,
  };
}

const shotMs = (b: Ball) => (b.plan.hasShot ? CANVAS_TIMING.shotMs : Math.round(CANVAS_TIMING.shotMs * 0.45));
function ballAt(b: Ball, t: number, smooth = false): [number, number, number] {
  const c = CANVAS_TIMING.deliveryMs, at = 0.62 * c, flight = b.bowled?.flight;
  if (flight && t < c) { const [x, y, z] = flight.at(clamp01(t / c)); return [x, y, z]; }
  if (t < at) { const v = clamp01(t / at), q = lerpV(b.release, b.bounce, v); return [q.x, 2.15 * (1 - v * v) + 0.06, q.z]; }
  if (t < c) { const v = (t - at) / (c - at), q = lerpV(b.bounce, b.bat, v); return [q.x, 0.06 + 0.66 * Math.sin((v * Math.PI) / 1.7), q.z]; }
  const v = easeOutCubic((t - c) / shotMs(b)), q = lerpV(b.bat, b.end, v);
  const hop = !smooth && b.peak === 0 && b.plan.hasShot ? Math.abs(Math.sin(v * 9)) * 0.5 * (1 - v) ** 2 : 0;
  return [q.x, lerp(flight ? flight.at(1)[1] : 0.6, b.endHeight, v) + 4 * b.peak * v * (1 - v) + hop, q.z];
}

/** A ball the bat did not send anywhere carries on to the stumps or the keeper: that stretch, as far as it has come. */
const beyond = (b: Ball, t: number): [number, number, number][] => {
  const from = CANVAS_TIMING.deliveryMs, to = Math.min(t, from + shotMs(b));
  return to <= from ? [] : Array.from({ length: 9 }, (_, i) => ballAt(b, lerp(from, to, i / 8), true));
};

type Actor = { x: number; z: number; pose: Pose; dress: Dress; flip?: boolean; back?: boolean; lift?: number };
const run = (t: number, a: PoseName = "runA", b: PoseName = "runB") => blend(POSES[a], POSES[b], 0.5 - 0.5 * Math.cos((t / 115) * Math.PI));

function actors(p: LiveFieldPresentation, ball: Ball | null, t: number, cast: Cast): Actor[] {
  const out: Actor[] = [], scene = ball ? sceneAt(ball.plan, Math.max(0, t)) : null, cue = ball?.cue;
  const f = p.strikerHand === "L" ? -1 : 1, hit = CANVAS_TIMING.deliveryMs, o = scene?.outcomeProgress ?? 0, wicket = ball?.plan.outcome === "WICKET" && o > 0;
  const arm = cast.leftArm ? -1 : 1, bob = (i: number) => Math.abs(Math.sin(o * 9 + i * 1.7)) * 0.16;

  // Fielders, by the field map's own slots.
  spots(p).forEach((s, i) => {
    if (!s.occupied) return;
    let q = toWorld(s.point), pose: Pose = t > -260 && t < hit + 500 ? blend(POSES.stand, POSES.ready, clamp01((t + 260) / 220)) : POSES.stand, lift = 0;
    let face = q.x > 0;
    if (ball && scene?.chaser?.id === s.id && t > hit) {
      const at = toWorld(scene.chaser.at), target = ball.plan.outcome === "FOUR" ? at : lerpV(q, ball.end, easeOutCubic((t - hit) / CANVAS_TIMING.shotMs)), there = t > hit + CANVAS_TIMING.shotMs * 0.86;
      face = target.x < q.x;
      const from = q;
      q = target;
      if (cue!.dismissalKind === "CAUGHT") { pose = there ? (o > 0.35 ? POSES.joy : POSES.catchHigh) : run(t); lift = o > 0.35 ? bob(i) : 0; }
      else if (ball.plan.outcome === "FOUR") pose = t < hit + 620 ? run(t) : POSES.stand;
      else pose = !there ? (Math.hypot(ball.end.x - from.x, ball.end.z - from.z) > 1.5 ? run(t) : POSES.ready) : o < 0.45 ? POSES.pickUp : POSES.throwing;
    } else if (wicket) {
      const near = Math.hypot(q.x, q.z) < 42;
      q = lerpV(q, { x: 0, z: 4 }, near ? easeInOutSine(o) * 0.3 : 0);
      pose = near ? (o < 0.5 && i % 2 ? POSES.appeal : POSES.joy) : POSES.joy;
      lift = bob(i);
    }
    out.push({ ...q, pose, lift, flip: face, dress: cast.dress(s.playerId, "FIELDER") });
  });

  // Keeper, behind the stumps with their back to the picture.
  const k = toWorld({ x: p.keeperPoint.x10 / 10, y: p.keeperPoint.y10 / 10 });
  const toKeeper = ball && !ball.plan.hasShot && !ball.plan.stumps, taken = t > hit + 200;
  out.push({ x: ball?.bowled ? lerp(KEEPER_X * f, ball.end.x + 0.12 * f, toKeeper ? easeInOutSine((t - hit) / 260) : 0) : k.x + (taken ? 0.75 : 0.95) * f, z: Math.max(k.z, -15.6), back: true, dress: cast.dress(p.keeperId, "KEEPER"), lift: wicket ? bob(3) : 0, pose: wicket ? POSES.joy : t > 260 ? blend(POSES.crouch, toKeeper || taken ? POSES.take : POSES.ready, clamp01((t - 260) / 260)) : POSES.crouch });

  // Bowler: run-up, gather, stride, release, follow-through.
  const b = { x: arm * 0.75, z: 9.2 };
  let bowl: Pose = POSES.stand;
  if (!ball || !Number.isFinite(t)) { b.z = 10.5; bowl = POSES.stand; b.x = arm * 1.5; }
  else if (t < -210) { b.z = lerp(9.9, 16.5, clamp01((-210 - t) / (LEAD_MS - 210))); bowl = run(t, "bowlRunA", "bowlRunB"); }
  else if (t < -90) { b.z = lerp(9.9, 9.5, (t + 210) / 120); bowl = blend(POSES.bowlRunB, POSES.gather, (t + 210) / 70); }
  else if (t < 0) bowl = t < -45 ? blend(POSES.gather, POSES.stride, (t + 90) / 45) : blend(POSES.stride, POSES.release, (t + 45) / 45);
  else if (t < 420) { bowl = t < 190 ? blend(POSES.release, POSES.follow, t / 190) : blend(POSES.follow, POSES.ready, (t - 190) / 230); b.z = lerp(9.2, 6.4, easeOutCubic(t / 420)); b.x = arm * lerp(0.75, 1.3, clamp01(t / 420)); }
  else { b.z = 6.4; b.x = arm * 1.3; bowl = wicket ? (o < 0.4 ? POSES.appeal : POSES.joy) : t < hit + 700 ? POSES.ready : POSES.stand; }
  out.push({ ...b, pose: bowl, flip: cast.leftArm, dress: cast.dress(cue?.bowlerId ?? p.bowlerId, "BOWLER"), lift: wicket && o >= 0.4 ? bob(1) : 0 });

  // Umpire at the bowler's end. Signals come only from the recorded result.
  let ump: Pose = POSES.stand;
  if (ball && o > 0) {
    const w = ball.plan.outcome;
    ump = w === "SIX" ? POSES.umpSix : w === "FOUR" ? blend(POSES.umpFourA, POSES.umpFourB, 0.5 - 0.5 * Math.cos(o * Math.PI * 4)) : w === "WICKET" && cue!.dismissalKind !== "BOWLED" ? POSES.umpOut : cue!.legality === "WIDE" ? POSES.umpWide : cue!.legality === "NO_BALL" ? POSES.umpNoBall : POSES.stand;
  }
  out.push({ x: -arm * 0.5, z: 13.2, pose: ump, dress: cast.umpires[0] });
  out.push({ x: -21 * f, z: -9.4, pose: POSES.stand, dress: cast.umpires[1], flip: false });

  // The batters.
  const alongZ = (y: number) => lerp(9.3, -9.3, (y - 76.5) / 40.5);
  const running = Boolean(ball && ball.plan.runsDrawn > 0 && t > hit + 60), moving = running && t < ball!.plan.startMs.outcome;
  const strikerOut = wicket && cue!.dismissalKind !== "RUN_OUT";
  let batting: Pose = POSES.stance;
  if (ball) {
    const s = POSES[ball.stroke];
    batting = t < 210 ? POSES.stance : t < 380 ? blend(POSES.stance, POSES.lift, (t - 210) / 150) : t < hit + 40 ? blend(POSES.lift, s, (t - 380) / (hit - 380)) : t < hit + 330 && ball.stroke === "drive" ? blend(s, POSES.driveUp, (t - hit - 60) / 240) : ball.stroke === "drive" ? POSES.driveUp : s;
    if (o > 0.45 && !running) batting = strikerOut ? POSES.dejected : ball.plan.outcome === "SIX" ? POSES.batUp : POSES.walk;
  }
  const sz = scene && running ? alongZ(scene.striker.y) : -9.35, nz = scene && running ? alongZ(scene.nonStriker.y) : 9.4;
  const runPose = { ...run(t), bat: -48 }, still = { ...POSES.walk };
  out.push({ x: running ? lerp(-0.42, -1.5, clamp01((t - hit - 60) / 200)) * f : -0.42 * f, z: sz, flip: running ? false : f < 0, back: !running || Math.floor((t - hit) / CANVAS_TIMING.runMs) % 2 === 0, pose: running ? (moving ? runPose : still) : batting, dress: cast.dress(cue?.strikerId ?? p.strikerId, "BATTER") });
  out.push({ x: (running ? 1.6 : 1.75) * -arm, z: nz, flip: true, pose: moving ? runPose : { ...POSES.walk, bat: -60 }, dress: cast.dress(cue && cue.strikerId !== p.strikerId ? p.strikerId : p.nonStrikerId, "BATTER") });
  return out;
}

function stumps(g: CanvasRenderingContext2D, cam: Camera, z: number, broken: number, night: boolean): void {
  const q = cam.p(0, 0, z), k = cam.f / q[2];
  if (q[2] < 2) return;
  g.lineCap = "round";
  for (const i of [-1, 0, 1]) {
    const lean = broken ? i * 0.3 + 0.12 : 0, x = q[0] + i * 0.115 * k, topX = x + lean * 0.7 * k, topY = q[1] - 0.72 * k * (broken ? 0.9 - 0.12 * Math.abs(i) : 1);
    for (const [colour, wide] of [["rgba(20,14,6,0.7)", 0.062], [broken && night ? "#ff5a4a" : "#f2dfae", 0.042]] as const) { g.strokeStyle = colour; g.lineWidth = Math.max(1, wide * k); g.beginPath(); g.moveTo(x, q[1]); g.lineTo(topX, topY); g.stroke(); }
  }
  g.strokeStyle = broken && night ? "#ff3a2e" : "#fff3cf"; g.lineWidth = Math.max(1, 0.034 * k);
  for (const i of [-1, 1]) {
    const fly = Math.min(1, broken) * (1.1 + i * 0.25), bx = q[0] + i * (0.06 + fly * 0.45) * k, by = q[1] - (0.735 + fly * 0.75) * k, a = fly * 4 * i;
    if (broken && night) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, bx, by, 0.5 * k, "255,80,60", 0.7); g.restore(); }
    g.beginPath(); g.moveTo(bx - Math.cos(a) * 0.055 * k, by - Math.sin(a) * 0.055 * k); g.lineTo(bx + Math.cos(a) * 0.055 * k, by + Math.sin(a) * 0.055 * k); g.stroke();
  }
}

/** Draws the whole picture at `t` milliseconds from the ball's release (negative during the run-up, Infinity when over). */
export function drawStadium(g: CanvasRenderingContext2D, plates: Record<ShotName, Plate>, p: LiveFieldPresentation, ball: Ball | null, time: number, cast: Cast, font: string, lively: boolean): void {
  const bowled = ball?.bowled, t = ball ? Math.min(toSceneMs(time, bowled?.flight ?? null, CANVAS_TIMING.deliveryMs), ball.plan.totalMs) : -1e6;
  // A recorded ball's path is worth a moment more before the cut to the high camera.
  const cut = bowled ? CUT_MS + 140 : CUT_MS, shot: ShotName = ball && ball.shot === "wide" && t >= cut ? "wide" : "close";
  const plate = plates[shot], { cam, mood } = plate, night = mood.lamps > 0.5, w = cam.w, h = cam.h;
  const o = ball ? clamp01((t - ball.plan.startMs.outcome) / CANVAS_TIMING.outcomeMs) : 0;
  const pos = ball && t >= 0 ? ballAt(ball, t) : null;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const unit = h / 464;
  if (bowled && shot === "close" && t > 0) {
    // With a path to show, the camera moves in on the pitch as the ball comes down, and shakes once for a very fast one.
    const z = 1 + (h < 420 ? 0.42 : 0.24) * easeInOutSine(clamp01(t / (CANVAS_TIMING.deliveryMs * 1.5))), px = cam.p(0, 0, -5.5)[0], py = h * (h < 420 ? 0.52 : 0.32), since = (t - CANVAS_TIMING.deliveryMs) / 320;
    const shake = bowled.express && lively && since > 0 && since < 1 ? Math.sin(since * 26) * (1 - since) * 5 * unit : 0;
    g.setTransform(z, 0, 0, z, px * (1 - z), py * (1 - z) + shake);
  }
  // The camera follows the ball a little by moving in on it.
  else if (ball && pos && t > CANVAS_TIMING.deliveryMs) {
    const v = easeInOutSine((t - (shot === "wide" ? cut : CANVAS_TIMING.deliveryMs)) / 800), z = 1 + v * (shot === "wide" ? 0.5 : 0.1), q = cam.p(...pos);
    const fx = Math.max(0, Math.min(w, q[0])), fy = Math.max(0, Math.min(h, lerp(q[1], h * 0.45, 0.4)));
    const tx = Math.max(w - w * z, Math.min(0, w / 2 - fx * z)) * 0.8 + fx * (1 - z) * 0.2, ty = Math.max(h - h * z, Math.min(0, h / 2 - fy * z)) * 0.8 + fy * (1 - z) * 0.2;
    g.setTransform(z, 0, 0, z, Math.max(w - w * z, Math.min(0, tx * v)), Math.max(h - h * z, Math.min(0, ty * v)));
  }
  g.drawImage(plate.canvas, 0, 0);

  const big = ball && o > 0 && ["FOUR", "SIX", "WICKET"].includes(ball.plan.outcome) ? ball.plan.outcome : null;
  // Big screen.
  if (plate.screen) {
    const [x, y, sw, sh] = plate.screen;
    g.save(); g.beginPath(); g.rect(x, y, sw, sh); g.clip();
    g.textAlign = "center"; g.textBaseline = "middle";
    if (big) { g.fillStyle = cast.outcomeColour; g.fillRect(x, y, sw, sh); g.fillStyle = "#0a0f1a"; g.font = `700 ${sh * 0.72}px ${font}`; g.fillText(big, x + sw / 2, y + sh * 0.54, sw * 0.92); }
    else if (bowled && t >= CANVAS_TIMING.deliveryMs) { g.fillStyle = bowled.express ? "#ffcf5c" : "#cfe0f4"; g.font = `600 ${sh * 0.22}px ${font}`; g.fillText("KM/H", x + sw / 2, y + sh * 0.24, sw * 0.9); g.fillStyle = "#ffffff"; g.font = `700 ${sh * 0.54}px ${font}`; g.fillText(bowled.speed, x + sw / 2, y + sh * 0.67, sw * 0.9); }
    else { g.fillStyle = "#cfe0f4"; g.font = `600 ${sh * 0.22}px ${font}`; g.fillText(cast.screen[0].toUpperCase(), x + sw / 2, y + sh * 0.24, sw * 0.9); g.fillStyle = "#ffffff"; g.font = `700 ${sh * 0.54}px ${font}`; g.fillText(ball && o === 0 && t < ball.plan.totalMs ? ball.cue.overBallLabel : cast.screen[1], x + sw / 2, y + sh * 0.67, sw * 0.9); }
    g.restore();
  }
  if (big && lively) {
    // The crowd gets up, and at night a few cameras go off.
    const jump = Math.sin(Math.min(1, o * 1.15) * Math.PI);
    plate.seats.forEach(([x, y, k, shirt], i) => {
      const up = Math.abs(Math.sin(o * 11 + i * 2.3)) * 0.5 * k * jump, s = Math.max(1, 0.5 * k);
      g.fillStyle = shirt; g.fillRect(x - s / 2, y - 0.95 * k - up, s, 0.95 * k);
      g.fillRect(x - s * 0.75, y - 1.55 * k - up, s * 0.28, 0.75 * k); g.fillRect(x + s * 0.47, y - 1.55 * k - up, s * 0.28, 0.75 * k);
      g.fillStyle = "#e2b48c"; g.fillRect(x - s * 0.25, y - 1.28 * k - up, s * 0.5, s * 0.55);
    });
    if (night) { g.save(); g.globalCompositeOperation = "lighter"; plate.seats.forEach(([x, y, k], i) => { if (i % 23 === Math.floor(o * 14) % 23) glow(g, x, y - k, 1.7 * k, "255,255,255", 0.95 * (1 - o)); }); g.restore(); }
  }

  // Players, far to near, with the ball at its own depth.
  const people = actors(p, ball, ball ? t : -1e6, cast).sort((a, b) => b.z - a.z), scale = shot === "wide" ? 2.3 : 1.22;
  const casts: [number, number][] = night ? [[0.42, -0.5], [-0.42, -0.5], [0.34, 0.4]] : [[-mood.sun[0] * 0.55, -mood.sun[2] * 1.4]];
  const flat = (z: number) => { const a = cam.p(0, 0, z), b = cam.p(0, 0, z + 1); return Math.max(0.08, Math.min(0.9, ((a[1] - b[1]) * a[2]) / cam.f)); };
  for (const a of people) { const q = cam.p(a.x, 0, a.z); if (q[2] < 3) continue; const s = (1.86 * scale * cam.f) / q[2]; drawShadow(g, q[0], q[1], s * a.dress.tall, flat(a.z), mood.shadow, casts); }
  if (pos) { const q = cam.p(pos[0], 0, pos[2]), k = cam.f / q[2]; if (q[2] > 2 && Math.hypot(pos[0], pos[2]) < ROPE + 4) { g.fillStyle = "rgba(0,0,0,0.42)"; g.beginPath(); g.ellipse(q[0], q[1], Math.max(1.6, 0.1 * k * scale), Math.max(0.8, 0.045 * k * scale), 0, 0, 6.3); g.fill(); } }

  // The ball's path since the bat.
  const drawPath = () => {
    if (bowled && shot === "close") drawTracer(g, cam, bowled.flight, t / CANVAS_TIMING.deliveryMs, { hot: bowled.express, unit, on: ball!.plan.hasShot ? [] : beyond(ball!, t) });
    if (!ball || !ball.plan.hasShot || t <= CANVAS_TIMING.deliveryMs) return;
    const n = 26, from = CANVAS_TIMING.deliveryMs, pts = Array.from({ length: n + 1 }, (_, i) => cam.p(...ballAt(ball, lerp(from, Math.min(t, from + shotMs(ball)), i / n), true))).filter((q) => q[2] > 2);
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    for (const [wide, alpha] of [[5, 0.2], [2, 0.95]] as const) {
      g.strokeStyle = cast.outcomeColour; g.globalAlpha = alpha; g.lineWidth = (wide * h) / 560;
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
    }
    g.restore();
  };
  const drawBall = () => {
    if (!pos) return;
    const q = cam.p(...pos), r = Math.max(h / 230, (0.062 * cam.f * scale) / q[2]);
    if (q[2] < 1.5) return;
    if (!bowled && t < CANVAS_TIMING.deliveryMs && t > 20) {
      g.strokeStyle = cast.ball === "white" ? "rgba(255,255,255,0.45)" : "rgba(190,30,30,0.45)"; g.lineCap = "round"; g.lineWidth = r * 1.5;
      const a = cam.p(...ballAt(ball!, Math.max(0, t - 46))); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
    const c = g.createRadialGradient(q[0] - r * 0.35, q[1] - r * 0.4, r * 0.1, q[0], q[1], r);
    const [hi, mid, lo] = cast.ball === "white" ? ["#ffffff", "#f3f1ea", "#a7a79f"] : ["#ff8a78", "#a81c1c", "#4c0a0c"];
    c.addColorStop(0, hi!); c.addColorStop(0.55, mid!); c.addColorStop(1, lo!);
    g.fillStyle = "rgba(6,12,20,0.55)"; g.beginPath(); g.arc(q[0], q[1], r + h / 900, 0, 6.3); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(q[0], q[1], r, 0, 6.3); g.fill();
    if (r > 3) { g.strokeStyle = cast.ball === "white" ? "#3f5a46" : "#f0ddc0"; g.lineWidth = r * 0.16; g.beginPath(); g.ellipse(q[0], q[1], r * 0.35, r * 0.92, t / 60, 0, 6.3); g.stroke(); }
  };
  const ends = [HALF_PITCH, -HALF_PITCH];
  const broken = (z: number) => ball?.plan.stumps && (ball.plan.stumps === "STRIKER") === (z < 0) && t >= (z < 0 ? CANVAS_TIMING.deliveryMs + 40 : ball.plan.startMs.outcome) ? clamp01((t - (z < 0 ? CANVAS_TIMING.deliveryMs : ball.plan.startMs.outcome)) / 420) + 0.01 : 0;
  let path = false, done = false;
  const depthBall = pos ? pos[2] : null;
  for (const a of [...people, null]) {
    const z = a ? a.z : -Infinity;
    while (ends.length && ends[0]! > z) { const e = ends.shift()!; stumps(g, cam, e, broken(e), night); }
    if (!path && z < -6) { path = true; drawPath(); }
    if (!done && depthBall !== null && depthBall > z) { done = true; drawBall(); }
    if (!a) break;
    const q = cam.p(a.x, a.lift ?? 0, a.z);
    if (q[2] < 3 || q[0] < -w * 0.2 || q[0] > w * 1.2) continue;
    drawFigure(g, q[0], q[1], (1.86 * scale * cam.f) / q[2], a.pose, a.dress, { flip: a.flip ?? false, back: a.back ?? false, light: night ? 0.97 : 1 });
  }
  if (bowled?.express && lively && t >= CANVAS_TIMING.deliveryMs && t < CANVAS_TIMING.deliveryMs + 260 && shot === "close") {
    const q = cam.p(...bowled.flight.at(1)); g.save(); g.globalCompositeOperation = "lighter"; glow(g, q[0], q[1], h * 0.9, "255,190,90", 0.6 * (1 - (t - CANVAS_TIMING.deliveryMs) / 260)); g.restore();
  }
  if (bowled && shot === "wide") drawInset(g, plates.close, bowled, unit);
  if (ball?.shot === "wide" && t >= cut && t < cut + 90 && lively) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(6,12,20,${0.5 * (1 - (t - cut) / 90)})`; g.fillRect(0, 0, w, h); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** The finished path in the corner of the high picture, which the ball itself has left. It never changes, so it is painted once. */
const insets = new WeakMap<object, { plate: Plate; canvas: HTMLCanvasElement }>();
function drawInset(out: CanvasRenderingContext2D, plate: Plate, bowled: NonNullable<Ball["bowled"]>, unit: number): void {
  const left = 8 * unit, high = plate.cam.h * 0.42 + 4 * unit, top = plate.cam.h - high - 8 * unit;
  let made = insets.get(bowled);
  if (made?.plate !== plate) {
    const canvas = document.createElement("canvas"); canvas.width = Math.ceil(left + plate.cam.h * 0.42 * 0.86 + 4 * unit); canvas.height = plate.cam.h;
    paintInset(canvas.getContext("2d")!, plate, bowled, unit);
    insets.set(bowled, (made = { plate, canvas }));
  }
  const { canvas } = made, y = Math.floor(top);
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.drawImage(canvas, 0, y, canvas.width, canvas.height - y, 0, y, canvas.width, canvas.height - y);
}
function paintInset(g: CanvasRenderingContext2D, plate: Plate, bowled: NonNullable<Ball["bowled"]>, unit: number): void {
  const { cam } = plate, tall = cam.h * 0.42, wide = tall * 0.86, x = 10 * unit, y = cam.h - tall - 10 * unit;
  const middle = cam.p(0.1, 0.75, -4.5), high = cam.h * 0.54, z = tall / high;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath(); g.roundRect(x, y, wide, tall, 5 * unit); g.save(); g.clip();
  g.setTransform(z, 0, 0, z, x + wide / 2 - middle[0] * z, y + tall / 2 - middle[1] * z);
  g.drawImage(plate.canvas, 0, 0);
  g.fillStyle = "rgba(6,14,28,0.35)"; g.fillRect(0, 0, cam.w, cam.h);
  stumps(g, cam, HALF_PITCH, 0, false);
  drawTracer(g, cam, bowled.flight, 1, { hot: bowled.express, unit: unit * 1.5 });
  stumps(g, cam, -HALF_PITCH, 0, false);
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 1.2 * unit; g.stroke();
  g.restore();
}

/** The wicket shown again: the balls that led to it, one after another and faint, then the ball itself, slowed, over them. */
export type SetUp = { before: Flight[]; last: Flight; ball: Ball; /** The darkened ground, painted once. */ ground?: { plate: Plate; canvas: HTMLCanvasElement } };
const FAINT_MS = 420, SLOW = 2.6, REST_MS = 1500;
export const replayMs = (s: SetUp): number => s.before.length * FAINT_MS + s.last.ms * SLOW + REST_MS;
/** From here to the end the picture no longer changes, so it need not be drawn again. */
export const replayStillMs = (s: SetUp): number => replayMs(s) - REST_MS + 420;

/** In the replay a ball that moved ends further over, so balls that went different ways are seen to. The line is not recorded. */
export function planSetUp(ball: Ball, before: readonly FlightBall[], last: FlightBall): SetUp {
  const hand = ball.cue.strikerHand, path = (b: FlightBall) => { const f = planFlight(b, hand, ball.release, ball.bat), side = Math.sign(f.at(1)[0] - f.unmoved(1)[0]); return planFlight(b, hand, ball.release, { x: ball.bat.x + side * 0.5, z: ball.bat.z }); };
  const end = ball.plan.stumps === "STRIKER" ? { x: 0.03, z: -HALF_PITCH + 0.05 } : ball.bat;
  return { before: before.map(path), last: planFlight(last, hand, ball.release, end), ball };
}

export function drawReplay(g: CanvasRenderingContext2D, plate: Plate, s: SetUp, time: number, cast: Cast, font: string): void {
  const { cam, mood } = plate, w = cam.w, h = cam.h, unit = h / 464, f = s.ball.cue.strikerHand === "L" ? -1 : 1;
  const start = s.before.length * FAINT_MS, u = clamp01((time - start) / (s.last.ms * SLOW)), after = clamp01((time - start - s.last.ms * SLOW) / 420);
  const near = h < 420 ? 2.05 : 1.95, zoom = near + 0.12 * easeInOutSine(clamp01(time / (start + s.last.ms * SLOW))), c = cam.p(0.1 * f, 0.95, -5);
  // Left of centre, clear of the list of balls on the right.
  const middle = h < 420 ? 0.3 : 0.42;
  if (s.ground?.plate !== plate) {
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const d = canvas.getContext("2d")!;
    d.setTransform(near, 0, 0, near, w * middle - c[0] * near, h * 0.5 - c[1] * near);
    d.drawImage(plate.canvas, 0, 0);
    d.setTransform(1, 0, 0, 1, 0, 0);
    const dim = d.createRadialGradient(w * middle, h * 0.52, h * 0.15, w * middle, h * 0.52, Math.max(w, h) * 0.6);
    dim.addColorStop(0, "rgba(6,14,28,0.42)"); dim.addColorStop(1, "rgba(6,14,28,0.88)");
    d.fillStyle = dim; d.fillRect(0, 0, w, h);
    s.ground = { plate, canvas };
  }
  const push = zoom / near;
  g.setTransform(push, 0, 0, push, w * middle * (1 - push), h * 0.5 * (1 - push));
  g.drawImage(s.ground.canvas, 0, 0);
  g.setTransform(zoom, 0, 0, zoom, w * middle - c[0] * zoom, h * 0.5 - c[1] * zoom);
  stumps(g, cam, HALF_PITCH, 0, false);
  const lines = unit / Math.sqrt(zoom);
  const since = (i: number) => (time - i * FAINT_MS) / (FAINT_MS * 0.8);
  s.before.forEach((b, i) => drawFaint(g, cam, b, since(i), lines));
  s.before.forEach((b, i) => drawNumber(g, cam, b, since(i), i + 1, lines, font));
  drawTracer(g, cam, s.last, u, { unit: lines });
  // The batter, a shade back so the paths stay in front of the eye.
  const q = cam.p(-0.5 * f, 0, -9.35), stroke = POSES[s.ball.stroke], pose = u < 0.55 ? POSES.stance : u < 1 ? blend(POSES.stance, POSES.lift, (u - 0.55) / 0.45) : blend(POSES.lift, stroke, after);
  g.globalAlpha = 0.72; drawFigure(g, q[0], q[1], (1.86 * 1.22 * cam.f) / q[2], pose, cast.dress(s.ball.cue.strikerId, "BATTER"), { flip: f < 0, back: true, light: 0.8 }); g.globalAlpha = 1;
  stumps(g, cam, -HALF_PITCH, s.ball.plan.stumps === "STRIKER" && u >= 1 ? Math.max(0.01, after) : 0, mood.lamps > 0.5);
  if (u > 0 && u < 1) {
    const b = cam.p(...s.last.at(u)), r = Math.max(4 * lines, (0.075 * cam.f) / b[2]);
    g.fillStyle = "rgba(6,12,20,0.6)"; g.beginPath(); g.arc(b[0], b[1], r * 1.25, 0, 6.3); g.fill();
    g.fillStyle = cast.ball === "white" ? "#ffffff" : "#c8322e"; g.beginPath(); g.arc(b[0], b[1], r, 0, 6.3); g.fill();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
