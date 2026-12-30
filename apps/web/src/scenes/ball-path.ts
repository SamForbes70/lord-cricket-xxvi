import { hashOf } from "./moments.js";
import { clamp, lerp } from "./paint.js";

/**
 * Where to draw the ball in the review pictures. A rain match records three readings and no places, so its path is drawn
 * to fit a verdict that has already been given. A match of ADR 053 records the places too, and its path goes through
 * them. Neither is ever used to decide a verdict.
 *
 * Metres, seen from behind the bowler: x to the right, y up, z from the batter's stumps towards the bowler.
 */
export type Reading = "IN" | "UMPIRES_CALL" | "OUT";
export type Tracking = { pitching: Reading; impact: Reading; wickets: Reading };
export type Length = "YORKER" | "FULL" | "GOOD" | "SHORT" | "FULL_TOSS";
export type V3 = readonly [x: number, y: number, z: number];
/** The recorded places of a ball, in millimetres: how far from the stumps, how far off the middle line (leg side positive) and how high. */
export type Places = { pitch: { distanceMm: number; lineMm: number } | null; impact: { distanceMm: number; lineMm: number; heightMm: number }; stumps: { lineMm: number; heightMm: number } };
export type BallPath = { release: V3; /** Null for a full toss. */ pitch: V3 | null; impact: V3; stumps: V3; at(z: number): V3 };
/** Half the width of the stumps, their height, and the radius of the ball. */
export const STUMPS = { half: 0.1143, high: 0.711 } as const, BALL = 0.036;

/** Places across the pitch that show each reading plainly, leg side positive. Nothing sits on the edge of a band. */
const ACROSS = { in: [-0.072, -0.045, -0.015, 0.02, 0.05, 0.072], clip: 0.134, clear: [0.175, 0.2, 0.23] } as const;
const LENGTHS = { YORKER: [2.1, 1.15, 0.13, 0.2], FULL: [4.2, 1.7, 0.3, 0.36], GOOD: [6.6, 2, 0.46, 0.54], SHORT: [9.2, 2.1, 0.58, 0.63], FULL_TOSS: [0, 1.7, 0.62, 0.5] } as const;

/**
 * The path for a set of readings, or null when none can be drawn: an old record can say that a full toss pitched
 * outside leg, and then the recorded words stand alone.
 */
export function ballPath(t: Tracking, length: Length | null, leftHanded: boolean, seed: string, places?: Places): BallPath | null {
  const leg = leftHanded ? -1 : 1;
  if (places) { const { pitch, impact, stumps } = places, x = (mm: number) => (leg * mm) / 1000; return through(leg, pitch && [x(pitch.lineMm), BALL, pitch.distanceMm / 1000], [x(impact.lineMm), impact.heightMm / 1000, impact.distanceMm / 1000], [x(stumps.lineMm), stumps.heightMm / 1000, 0]); }
  const toss = length === "FULL_TOSS";
  if (toss && t.pitching !== "IN") return null;
  const [zp, zi, yi, ys] = LENGTHS[length ?? "GOOD"], up = length !== "YORKER" && length !== "FULL";
  const pitch = t.pitching === "IN" ? ACROSS.in : t.pitching === "OUT" ? ACROSS.clear : [ACROSS.clip];
  const impact = t.impact === "IN" ? ACROSS.in : t.impact === "OUT" ? ACROSS.clear.map((v) => -v) : [-ACROSS.clip, ACROSS.clip];
  const at = (list: readonly number[], y: number) => list.map((x) => [x, y] as const);
  const wickets = t.wickets === "IN" ? at(ACROSS.in, ys)
    : t.wickets === "OUT" ? [...at([...ACROSS.clear, ...ACROSS.clear.map((v) => -v)], ys), ...(up ? at(ACROSS.in.slice(1, 5), 0.81) : [])]
      : [...at([ACROSS.clip, -ACROSS.clip], ys), ...(up ? at(ACROSS.in.slice(1, 5), STUMPS.high + 0.02) : [])];
  // Every trio is weighed by how far the ball would have to bend, and one of the straightest is taken.
  const all: { p: number; i: number; w: readonly [number, number]; bend: number }[] = [];
  for (const p of toss ? [0] : pitch) for (const i of impact) for (const w of wickets) all.push({ p, i, w, bend: toss ? Math.abs(i - w[0]) : Math.abs(i - lerp(w[0], p, zi / zp)) });
  const least = Math.min(...all.map((q) => q.bend)), good = all.filter((q) => q.bend < Math.max(0.022, least + 0.006)), q = good[hashOf(`path|${seed}`) % good.length]!;
  return through(leg, toss ? null : [leg * q.p, BALL, zp], [leg * q.i, q.w[1] > 0.7 ? lerp(yi, q.w[1], 0.5) : yi, zi], [leg * q.w[0], q.w[1], 0]);
}
/** The path from the bowler's hand through three places. */
function through(leg: number, b: V3 | null, hit: V3, end: V3): BallPath {
  const from: V3 = [leg * -0.42, 2.1, 18.6], zp = b?.[2] ?? 0, zi = hit[2];
  /** The curve through three places. */
  const curve = (a: V3, m: V3, c: V3, z: number, k: 0 | 1) => a[k] * ((z - m[2]) * (z - c[2])) / ((a[2] - m[2]) * (a[2] - c[2])) + m[k] * ((z - a[2]) * (z - c[2])) / ((m[2] - a[2]) * (m[2] - c[2])) + c[k] * ((z - a[2]) * (z - m[2])) / ((c[2] - a[2]) * (c[2] - m[2]));
  return {
    release: from, pitch: b, impact: hit, stumps: end,
    at(z) {
      if (!b) return [z > zi ? lerp(hit[0], from[0], (z - zi) / (from[2] - zi)) : lerp(end[0], hit[0], clamp(z / zi)), curve(from, hit, end, z, 1), z];
      if (z >= zp) { const k = (from[2] - z) / (from[2] - zp); return [lerp(from[0], b[0], k), from[1] - (from[1] - BALL) * (0.42 * k + 0.58 * k * k), z]; }
      return [curve(b, hit, end, z, 0), curve(b, hit, end, z, 1), z];
    },
  };
}

/** The sound line at a place from 0 to 1 across the picture. There are two shapes: flat, and flat with one spike at the bat. */
export const EDGE_AT = 0.56;
export const soundLine = (x: number, edge: boolean): number => {
  if (!edge) return 0;
  const d = (x - EDGE_AT) / 0.011;
  return Math.exp(-d * d * 0.5) - 0.34 * Math.exp(-((d - 2.3) ** 2) * 0.8) ;
};
