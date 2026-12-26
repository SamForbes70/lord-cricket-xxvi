import type { Camera, Screen } from "./camera.js";
import type { Flight } from "./flight.js";
import { glow } from "./plate.js";

/**
 * The drawn path of a recorded ball: a ribbon that thickens where the ball leaves its first line, a dot for every
 * twentieth of a second (so a slower ball leaves more of them, closer together), a ring where it pitched, and a dotted
 * line where it would have gone. The shapes are flight.ts's; nothing here decides anything.
 */
type G = CanvasRenderingContext2D;
export const TRACER = "#ff3d6e", TRACER_HOT = "#ffb03a", SET_UP = "#cfe6ff";
const STEPS = 34, BEAT_MS = 50;

const shift = (cam: Camera, p: readonly [number, number, number]): Screen => cam.p(p[0], p[1], p[2]);
const wide = (cam: Camera, q: Screen, metres: number, least: number) => Math.max(least, (metres * cam.f) / q[2]);

/** The path from the hand to `u` of the way. `hot` is the 160 km/h ribbon. */
export function drawTracer(g: G, cam: Camera, flight: Flight, u: number, o: { hot?: boolean; unit: number; /** Where it went after passing the bat. */ on?: readonly (readonly [number, number, number])[] }): void {
  if (u <= 0) return;
  const to = Math.min(1, u), n = Math.max(2, Math.ceil(STEPS * to)), pts = Array.from({ length: n + 1 }, (_, i) => shift(cam, flight.at((to * i) / n)));
  const line = (metres: number, least: number, alpha: number, colour: string) => {
    g.strokeStyle = colour;
    const past = o.on ?? [];
    for (let i = 1; i < past.length; i += 1) {
      const a = shift(cam, past[i - 1]!), b = shift(cam, past[i]!);
      g.globalAlpha = alpha * 0.8; g.lineWidth = wide(cam, b, metres, least * o.unit);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    // Three steps to a stroke: enough for the ribbon to swell and brighten, and a third of the work.
    for (let i = Math.min(3, n), was = 0; was < n; was = i, i = Math.min(n, i + 3)) {
      const v = (to * i) / n;
      // It fades in from the hand, so the eye goes to what the ball did.
      g.globalAlpha = alpha * (0.25 + 0.75 * v);
      g.lineWidth = wide(cam, pts[i]!, metres * (flight.bendsAt !== null && v > flight.bendsAt ? 1.35 : 1), least * o.unit);
      g.beginPath(); g.moveTo(pts[was]![0], pts[was]![1]); for (let k = was + 1; k <= i; k += 1) g.lineTo(pts[k]![0], pts[k]![1]); g.stroke();
    }
  };
  g.save(); g.lineCap = "round"; g.lineJoin = "round";
  // Where it would have gone, once it has begun to go elsewhere.
  if (flight.bendsAt !== null && to > flight.bendsAt) {
    const from = flight.bendsAt * 0.8, d = 11;
    for (let i = 0; i <= d; i += 1) {
      const v = from + ((1 - from) * i) / d;
      if (v > to) break;
      const q = shift(cam, flight.unmoved(v));
      g.globalAlpha = 0.85; g.fillStyle = "#0a1524"; g.beginPath(); g.arc(q[0], q[1], wide(cam, q, 0.052, 1.7 * o.unit), 0, 6.3); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(q[0], q[1], wide(cam, q, 0.032, 1.1 * o.unit), 0, 6.3); g.fill();
    }
  }
  if (flight.pitchAt !== null && to >= flight.pitchAt) drawPitched(g, cam, flight, (to - flight.pitchAt) / Math.max(0.02, 1 - flight.pitchAt), o.unit, "#ffffff");
  const colour = o.hot ? TRACER_HOT : TRACER;
  line(0.3, 5, o.hot ? 0.3 : 0.2, colour);
  line(0.15, 3, 0.9, colour);
  line(0.05, 1.1, 1, "#ffffff");
  g.globalAlpha = 1;
  for (let ms = BEAT_MS; ms < flight.ms * to; ms += BEAT_MS) {
    const q = shift(cam, flight.at(ms / flight.ms));
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(q[0], q[1], wide(cam, q, 0.062, 1.5 * o.unit), 0, 6.3); g.fill();
  }
  if (o.hot && to < 1) { const q = pts[n]!; g.globalCompositeOperation = "lighter"; glow(g, q[0], q[1], wide(cam, q, 1.1, 14 * o.unit), "255,170,60", 0.8); }
  g.restore();
}

/** The mark on the pitch: it opens as the ball lands and stays. */
function drawPitched(g: G, cam: Camera, flight: Flight, since: number, unit: number, colour: string): void {
  const [x, , z] = flight.at(flight.pitchAt!), q = cam.p(x, 0.01, z), r = wide(cam, q, 0.24, 5 * unit), flat = 0.4, open = Math.min(1, 0.4 + since * 1.6);
  g.globalAlpha = 0.95; g.strokeStyle = "rgba(10,21,36,0.8)"; g.lineWidth = 3.4 * unit;
  g.beginPath(); g.ellipse(q[0], q[1], r * open, r * open * flat, 0, 0, 6.3); g.stroke();
  g.strokeStyle = colour; g.lineWidth = 1.7 * unit; g.stroke();
  if (since < 1) {
    g.globalAlpha = 0.5 * (1 - since); g.fillStyle = "#e8d5a6";
    for (let i = -2; i <= 2; i += 1) { g.beginPath(); g.arc(q[0] + i * r * 0.5 * (0.5 + since), q[1] - (3 - Math.abs(i)) * r * 0.28 * since, r * (0.16 + 0.16 * since), 0, 6.3); g.fill(); }
  }
}

/** An earlier ball of the spell, faint, with a small ring where it pitched. */
export function drawFaint(g: G, cam: Camera, flight: Flight, u: number, unit: number): void {
  if (u <= 0) return;
  const to = Math.min(1, u), n = Math.max(2, Math.ceil(26 * to));
  g.save(); g.lineCap = "round"; g.lineJoin = "round";
  for (const [metres, least, alpha, colour] of [[0.13, 3.2, 0.4, "#0a1524"], [0.07, 1.8, 0.62, SET_UP]] as const) {
    g.strokeStyle = colour; g.globalAlpha = alpha;
    g.lineWidth = wide(cam, shift(cam, flight.at(to)), metres, least * unit);
    g.beginPath();
    for (let i = 0; i <= n; i += 1) { const q = shift(cam, flight.at((to * i) / n)); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }
    g.stroke();
  }
  if (flight.pitchAt !== null && to >= flight.pitchAt) {
    const q = shift(cam, flight.at(flight.pitchAt)), r = wide(cam, q, 0.16, 3.5 * unit);
    g.globalAlpha = 0.8; g.strokeStyle = SET_UP; g.lineWidth = 1.3 * unit; g.beginPath(); g.ellipse(q[0], q[1], r, r * 0.4, 0, 0, 6.3); g.stroke();
  }
  g.restore();
}
/** Its number, over every faint path, each at its own height so none hides another. */
export function drawNumber(g: G, cam: Camera, flight: Flight, u: number, number: number, unit: number, font: string): void {
  const to = Math.min(1, u);
  g.save();
  const mark = (flight.pitchAt ?? 0.67) * (0.98 - number * 0.23);
  if (to >= mark) {
    const q = shift(cam, flight.at(mark)), r = 9 * unit;
    g.globalAlpha = 1; g.fillStyle = "#0a1524"; g.strokeStyle = SET_UP; g.lineWidth = 1.5 * unit;
    g.beginPath(); g.arc(q[0], q[1], r, 0, 6.3); g.fill(); g.stroke();
    g.fillStyle = "#ffffff"; g.font = `700 ${12.5 * unit}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(number), q[0], q[1] + 0.6 * unit);
  }
  g.restore();
}
