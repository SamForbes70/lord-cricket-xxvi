import { BALL, ballPath, STUMPS, type BallPath, type Length, type Places, type Reading, type Tracking, type V3 } from "./ball-path.js";
import { pitchWord, READ } from "./review-words.js";
import { FONT, type Shot, type View } from "./director.js";
import { clamp, easeOut, glow, lerp, mix, ramp, rgba, settle, smooth, TAU, words, type Ctx } from "./paint.js";
import { drawBall } from "./set.js";

const TITLES = { pitching: "Pitching", impact: "Impact", wickets: "Wickets" } as const;
export const LIGHT: Record<Reading, string> = { IN: "#e8432f", UMPIRES_CALL: "#f0a92b", OUT: "#2fae66" };
export const HONEST = "Drawn to match the verdict. The exact spot is not recorded.";
export const RECORDED = "Simulated tracking, recorded with this match.";
export const NO_PATH = "Full toss: no path is drawn. These are the recorded words.";

/** When each light comes on, in milliseconds. The long wait before the last is the point of the whole scene. */
export const LIGHTS_AT = { pitching: 1750, impact: 2900, wickets: 5000 } as const;
export const TRACK_MS = 6500;
const LEAVES = 450, HITS = 2750, GOES = 4050, THERE = 4900;

/** A simple lens: where a place on the ground is in the picture, and how many units a metre covers there. */
function lens(eye: V3, to: V3, f: number, x0: number, y0: number) {
  const n = (v: V3): V3 => { const m = Math.hypot(...v); return [v[0] / m, v[1] / m, v[2] / m]; }, dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const a = n([to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]]), r = n([-a[2], 0, a[0]]), u: V3 = [r[1] * a[2] - r[2] * a[1], r[2] * a[0] - r[0] * a[2], r[0] * a[1] - r[1] * a[0]];
  return (p: V3): readonly [number, number, number] => { const d: V3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], k = f / Math.max(0.35, dot(d, a)); return [x0 + dot(d, r) * k, y0 - dot(d, u) * k, k]; };
}
type Lens = ReturnType<typeof lens>;

/** Where the ball has got to: its distance from the stumps. */
export function ballAt(t: number, path: BallPath): number {
  if (t < HITS) { const k = clamp((t - LEAVES) / (HITS - LEAVES)), zp = path.pitch?.[2]; return zp ? (k < 0.52 ? lerp(path.release[2], zp, k / 0.52) : lerp(zp, path.impact[2], (k - 0.52) / 0.48)) : lerp(path.release[2], path.impact[2], k); }
  return lerp(path.impact[2], 0, smooth((t - GOES) / (THERE - GOES)));
}
/**
 * The camera. It never leaves the line of the stumps, so a ball in the air is over the place on the ground that it looks
 * to be over, and the picture says what the lights say. It starts wide behind the bowler and comes in on a long lens
 * that holds the pitching point, the impact and the stumps together until the end. `zp` is where the ball pitched.
 */
export function trackLens(t: number, w: number, zp: number): Lens & { eye: V3 } {
  const k = smooth((t - 200) / 1900), m = smooth((t - 2900) / 2300), size = w < 1000 ? 0.86 : 1, near = lerp(420, 460, m) * size;
  const off = Math.max(14, 21 - zp), back = zp + off, high = Math.min(1.9, (380 * off) / (near * zp)), scale = lerp(235 * size, near, k), z = lerp(27, back, k), y = lerp(2.6, high, k), drop = (near * high * zp) / off;
  const eye: V3 = [0, y, z];
  return Object.assign(lens(eye, [0, 0, 0], scale * Math.hypot(y, z), w < 1000 ? -128 : -w * 0.1, lerp(660, (820 + 0.9 * near - drop) / 2, k)), { eye });
}

function world(g: Ctx, at: ReturnType<typeof trackLens>, w: number, t: number): void {
  // Nothing is drawn from behind the camera, where a line would turn the wrong way.
  const last = at.eye[2] - 1;
  const sky = at([0, 0, -70])[1], q = g.createLinearGradient(0, -60, 0, sky); q.addColorStop(0, "#040a1c"); q.addColorStop(1, "#16407a");
  g.fillStyle = q; g.fillRect(-w, -100, w * 2, sky + 101);
  // The stand as a dark ring of small lights, four masts above it, and the ground itself.
  const ring = (a: number, y: number) => at([Math.sin(a) * 78, y, -Math.cos(a) * 62]);
  for (const [low, high, fill] of [[4.5, 12.5, "#0b1c3e"], [0, 3.6, "#0e2650"]] as const) { g.fillStyle = fill; g.beginPath(); for (let i = -14; i <= 14; i += 1) { const p = ring(i / 11, high); g.lineTo(p[0], p[1]); } for (let i = 14; i >= -14; i -= 1) { const p = ring(i / 11, low); g.lineTo(p[0], p[1]); } g.fill(); }
  for (let i = 0; i < 210; i += 1) { const p = ring(((i * 0.618) % 1 - 0.5) * 2, 1 + (i % 7) * 1.55 + (i % 7 > 1 ? 1 : 0)); g.fillStyle = `rgba(164,204,255,${0.3 + 0.24 * Math.sin(t / 600 + i * 2.1)})`; g.fillRect(p[0], p[1], 4, 4); }
  g.save(); g.globalCompositeOperation = "lighter"; for (const a of [-0.62, -0.24, 0.24, 0.62]) { const p = ring(a, 21); glow(g, p[0], p[1], 150, "#cfe2ff", 0.8); } g.restore();
  const c = g.createLinearGradient(0, sky, 0, 960); c.addColorStop(0, "#0d3550"); c.addColorStop(0.3, "#0b3b3d"); c.addColorStop(1, "#0a2c2e"); g.fillStyle = c; g.fillRect(-w, sky, w * 2, 1100);
  const quad = (x0: number, x1: number, z0: number, z1: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); for (const p of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) { const s = at([p[0], 0, p[1]]); g.lineTo(s[0], s[1]); } g.fill(); };
  const back = Math.min(24, last);
  for (let i = -6; i < 6; i += 1) if (i % 2) quad(i * 4, i * 4 + 4, -45, back, "rgba(120,220,190,0.05)");
  const far = at([0, 0, -1.4])[1], near = at([0, 0, last])[1], soil = g.createLinearGradient(0, far, 0, Math.max(far + 10, Math.min(near, 1200))); soil.addColorStop(0, "#a88c5c"); soil.addColorStop(1, "#c9ae78"); quad(-1.52, 1.52, -1.4, Math.min(21, last), soil);
  // The strip between one set of stumps and the other: in line, or not.
  quad(-STUMPS.half, STUMPS.half, 0, Math.min(20.1, last), "rgba(38,96,214,0.5)");
  for (const e of [-1, 1]) quad(e * STUMPS.half - 0.006, e * STUMPS.half + 0.006, 0, Math.min(20.1, last), "rgba(226,238,255,0.75)");
  quad(-1.83, 1.83, 1.19, 1.24, "#ffffff"); quad(-1.32, 1.32, -0.025, 0.025, "rgba(255,255,255,0.85)");
  for (const e of [-1, 1]) quad(e * 1.32 - 0.025, e * 1.32 + 0.025, -1.2, 1.22, "rgba(255,255,255,0.85)");
}
/** The stumps as they stand. They glow in the colour of the last light, and the bails go when the ball is hitting. */
function wickets(g: Ctx, at: Lens, lit: number, colour: string, hit: number): void {
  const foot = at([0, 0, 0]), k = foot[2], r = 0.018 * k;
  if (lit > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, foot[0], foot[1] - 0.4 * k, 0.75 * k, colour, 0.55 * lit); g.restore(); }
  for (const sx of [-1, 0, 1]) {
    const [x, y] = at([sx * (STUMPS.half - 0.018), 0, 0]), top = y - (STUMPS.high - 0.02) * k, c = g.createLinearGradient(x - r, 0, x + r, 0), wood = mix("#f4d79a", colour, lit * 0.72);
    c.addColorStop(0, mix(wood, "#ffffff", 0.5)); c.addColorStop(0.5, wood); c.addColorStop(1, mix(wood, "#2a1605", 0.55)); g.fillStyle = c; g.beginPath(); g.roundRect(x - r, top, r * 2, y - top, r); g.fill();
  }
  const q = Math.max(0, hit) / 1000;
  for (const e of [-1, 1]) { const [x, y] = at([e * STUMPS.half * 0.46, STUMPS.high - 0.01, 0]); g.save(); g.translate(x + e * q * 0.6 * k, y - (q * 1.25 - q * q * 1.5) * k); g.rotate(q * e * 7); g.fillStyle = mix("#ffe9b8", colour, lit * 0.6); g.beginPath(); g.roundRect(-0.052 * k, -0.011 * k, 0.104 * k, 0.022 * k, 0.01 * k); g.fill(); g.restore(); }
}

/** One of the three lights: dark, then waiting, then lit. Colour is never the only sign: each has a word and a shape. */
function lamp(g: Ctx, x: number, y: number, wide: number, high: number, title: string, word: string, reading: Reading | null, on: number, wait: boolean, t: number): void {
  const c = reading ? LIGHT[reading] : "#8f9fb0", k = clamp(on * 4), r = high * 0.29, cx = x + high * 0.5, cy = y + high / 2;
  g.save(); g.fillStyle = "rgba(7,14,32,0.9)"; g.beginPath(); g.roundRect(x, y, wide, high, 8); g.fill();
  if (k > 0) { const f = g.createLinearGradient(x, 0, x + wide, 0); f.addColorStop(0, rgba(c, 0.62 * k)); f.addColorStop(1, rgba(c, 0.14 * k)); g.fillStyle = f; g.fill(); g.strokeStyle = rgba(c, k); g.lineWidth = 3; g.stroke(); }
  else if (wait) { g.strokeStyle = `rgba(240,240,255,${0.45 + 0.4 * Math.sin(t / 190)})`; g.lineWidth = 3; g.stroke(); }
  g.fillStyle = "#1a2a4a"; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  if (k > 0) {
    g.save(); g.globalCompositeOperation = "lighter"; glow(g, cx, cy, r * (2.4 + 2.6 * clamp(1 - on * 1.3)), c, 0.85); g.restore();
    const s = settle(on * 1.6), f = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, 1, cx, cy, r), q = r * 0.42; f.addColorStop(0, mix(c, "#ffffff", 0.75)); f.addColorStop(0.5, c); f.addColorStop(1, mix(c, "#000000", 0.4)); g.fillStyle = f; g.beginPath(); g.arc(cx, cy, Math.max(0, r * s), 0, TAU); g.fill();
    g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.2; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
    if (reading === "IN") { g.moveTo(cx - q, cy); g.lineTo(cx - q * 0.2, cy + q * 0.8); g.lineTo(cx + q, cy - q * 0.7); } else if (reading === "OUT") { g.moveTo(cx - q, cy - q); g.lineTo(cx + q, cy + q); g.moveTo(cx + q, cy - q); g.lineTo(cx - q, cy + q); } else { g.moveTo(cx - q, cy); g.lineTo(cx + q, cy); }
    g.stroke();
  }
  g.textAlign = "left"; g.textBaseline = "alphabetic"; const left = x + high * 0.96, max = wide - high * 0.96 - 12;
  g.fillStyle = "#c9d6e8"; words(g, title, left, y + high * 0.41, high * 0.29, max, FONT, 600);
  g.fillStyle = "#ffffff"; if (k > 0) { g.globalAlpha = k; words(g, word, left, y + high * 0.8, high * 0.38, max, FONT, 700); } else if (wait) for (let i = 0; i < 3; i += 1) { g.globalAlpha = 0.35 + 0.6 * clamp(Math.sin(t / 170 - i * 0.9)); g.beginPath(); g.arc(left + 8 + i * 24, y + high * 0.67, 6, 0, TAU); g.fill(); }
  g.restore();
}

/** Ball tracking for a leg before. It is handed the recorded readings and draws a path that fits them, or the recorded places and draws a path through them. */
export function trackingShot(o: { tracking: Tracking; length: Length | null; leftHanded: boolean; seed: string; places?: Places | undefined }): Shot {
  const path = ballPath(o.tracking, o.length, o.leftHanded, o.seed, o.places), toss = o.length === "FULL_TOSS" && path !== null, names = ["pitching", "impact", "wickets"] as const;
  const end = LIGHT[o.tracking.wickets];
  return {
    id: "tracking", ms: TRACK_MS, enter: "wipe", words: "Ball tracking.",
    draw(v: View) {
      const { g, w, t } = v, narrow = w < 1000, at = trackLens(t, w, path?.pitch?.[2] ?? 5), hush = ramp(t, LIGHTS_AT.impact + 250, LIGHTS_AT.impact + 800) * (1 - ramp(t, LIGHTS_AT.wickets, LIGHTS_AT.wickets + 260)), since = t - THERE;
      world(g, at, w, t);
      if (path) {
        const now = ballAt(t, path), n = 48, from = Math.min(path.release[2], at.eye[2] - 1);
        const ribbon = (z0: number, z1: number, inner: string, outer: string, flat = false) => {
          if (z0 <= z1) return;
          const pts = Array.from({ length: n + 1 }, (_, i) => { const p = path.at(lerp(z0, z1, i / n)); return at(flat ? [p[0], 0, p[2]] : p); });
          for (const [colour, k] of [[outer, 1], [inner, 0.5]] as const) { g.fillStyle = colour; g.beginPath(); pts.forEach((p) => g.lineTo(p[0] - BALL * p[2] * k, p[1])); [...pts].reverse().forEach((p) => g.lineTo(p[0] + BALL * p[2] * k, p[1])); g.fill(); }
        };
        // The shadow on the pitch, then the stumps, then the path in front of them.
        ribbon(from, now, "rgba(20,10,0,0.14)", "rgba(20,10,0,0.2)", true);
        wickets(g, at, o.tracking.wickets === "OUT" ? 0 : ramp(t, LIGHTS_AT.wickets, LIGHTS_AT.wickets + 200), end, o.tracking.wickets === "IN" ? since : -1);
        ribbon(path.impact[2], now, "rgba(214,240,255,0.9)", "rgba(72,160,255,0.72)");
        // Two pieces that meet where the ball pitched, so the turn is sharp and touches the ground.
        const turn = path.pitch?.[2] ?? path.impact[2];
        for (const [z0, z1] of [[from, turn], [turn, path.impact[2]]] as const) ribbon(z0, Math.max(now, z1), "rgba(255,196,180,0.95)", "rgba(226,44,44,0.82)");
        const ring = (p: V3, light: number, colour: string, flat: number) => {
          const q = clamp((t - light) / 500); if (q <= 0) return; const s = at(p), r = (0.056 + 0.12 * (1 - easeOut(q))) * s[2];
          // A ball in the air is tied to the ground: a thin line down to a mark on the pitch below it.
          if (p[1] > BALL) { const f = at([p[0], 0, p[2]]); g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.beginPath(); g.moveTo(s[0], s[1] + r); g.lineTo(f[0], f[1]); g.stroke(); g.fillStyle = colour; g.beginPath(); g.ellipse(f[0], f[1], BALL * f[2], BALL * f[2] * 0.36, 0, 0, TAU); g.fill(); g.lineWidth = 2; g.stroke(); }
          g.strokeStyle = rgba(colour, 0.95); g.lineWidth = Math.max(4, 0.012 * s[2]); g.beginPath(); g.ellipse(s[0], s[1], r, r * flat, 0, 0, TAU); g.stroke();
        };
        if (path.pitch) ring([path.pitch[0], 0, path.pitch[2]], LIGHTS_AT.pitching - 120, LIGHT[o.tracking.pitching], 0.36);
        ring(path.impact, LIGHTS_AT.impact - 120, LIGHT[o.tracking.impact], 1);
        const p = at(path.at(now));
        g.save(); g.globalCompositeOperation = "lighter"; glow(g, p[0], p[1], BALL * p[2] * 5, "#fff2cf", 0.6); g.restore();
        drawBall(g, p[0], p[1], BALL * p[2], t / 150, true);
      } else wickets(g, at, 0, end, -1);
      // The ground goes quiet: everything but the path and the last light falls away.
      if (hush > 0) { const beat = Math.max(0, Math.sin(t / 165)) ** 6, c = g.createRadialGradient(0, 430, 170, 0, 430, Math.max(w, 900) * 0.62); c.addColorStop(0, "rgba(2,5,16,0)"); c.addColorStop(1, `rgba(2,5,16,${(0.74 + beat * 0.14) * hush})`); g.fillStyle = c; g.fillRect(-w, -100, w * 2, 1200); }
      const wide = narrow ? 292 : 350, high = narrow ? 100 : 112, x = w / 2 - wide - (narrow ? 22 : 64), y = narrow ? 200 : 236;
      names.forEach((k, i) => lamp(g, x, y + i * (high + 14), wide, high, TITLES[k], k === "pitching" && toss ? "Full toss" : k === "pitching" ? pitchWord(o.tracking, o.places) : READ[k][o.tracking[k]], k === "pitching" && toss ? null : o.tracking[k], Math.max(0, (t - LIGHTS_AT[k]) / 1000), t > (i ? LIGHTS_AT[names[i - 1]!] + 200 : 300), t));
      // The label stays on for the whole of the shot.
      g.fillStyle = "rgba(4,9,22,0.86)"; g.fillRect(-w / 2, 846, w, 54); g.fillStyle = "#e6edf6"; g.textAlign = "center"; g.textBaseline = "alphabetic"; words(g, o.places ? RECORDED : path ? HONEST : NO_PATH, 0, 882, narrow ? 31 : 28, w - 40, FONT, 500);
    },
  };
}
