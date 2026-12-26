import { seeded } from "../stadium/venue.js";
import { clamp, easeOut, glow, lerp, mix, rgba, TAU, type Ctx, type P } from "./paint.js";

/** Things that fly, flash and shine. Each is worked out from the time alone, so any frame can be drawn on its own. */
const tables = new Map<string, Float32Array>();
/** `n` seeded numbers from 0 to 1, made once. */
export function numbers(seed: string, n: number): Float32Array {
  const key = `${seed}|${n}`;
  let t = tables.get(key);
  if (!t) { const r = seeded(key); tables.set(key, t = Float32Array.from({ length: n }, () => r())); }
  return t;
}

/** Paper falling from the roof. `near` pieces are large, soft and quick, as they are close to the lens. */
export function confetti(g: Ctx, w: number, h: number, t: number, o: { seed: string; n: number; colours: readonly string[]; size: number; from?: number; wind?: number; near?: boolean }): void {
  const v = numbers(o.seed, o.n * 6), since = t - (o.from ?? -1e5);
  if (since <= 0) return;
  for (let i = 0; i < o.n; i += 1) {
    const a = v[i * 6]!, b = v[i * 6 + 1]!, c = v[i * 6 + 2]!, d = v[i * 6 + 3]!, e = v[i * 6 + 4]!, f = v[i * 6 + 5]!;
    const speed = (0.1 + c * 0.11) * (o.near ? 2 : 1), fall = b * h * 1.3 + since * speed, y = o.from === undefined ? (fall % (h * 1.3)) - h * 0.15 : fall - b * h * 1.3 - b * h * 0.9 - 40;
    if (y < -60 || y > h + 60) continue;
    const x = ((a * w * 1.2 + Math.sin(t / (520 + d * 700) + e * TAU) * 34 * o.size + t * (o.wind ?? 0.012)) % (w * 1.2)) - w * 0.1, spin = t / (90 + d * 200) + f * TAU, wide = o.size * (7 + e * 6), tall = o.size * (11 + f * 8) * Math.cos(spin);
    const colour = o.colours[i % o.colours.length]!, lit = Math.cos(spin) > 0 ? mix(colour, "#ffffff", 0.22) : mix(colour, "#0a1030", 0.3);
    g.save(); g.translate(x, y); g.rotate(e * TAU + t / (700 + a * 900)); g.globalAlpha = o.near ? 0.55 : 1; g.fillStyle = lit;
    if (i % 5 === 0) { g.strokeStyle = lit; g.lineWidth = o.size * 3; g.beginPath(); g.moveTo(0, -22 * o.size); for (let k = 0; k < 5; k += 1) g.quadraticCurveTo((k % 2 ? -1 : 1) * 9 * o.size, (-16 + k * 9) * o.size, 0, (-12 + k * 9) * o.size); g.stroke(); }
    else g.fillRect(-wide / 2, -tall / 2, wide, tall);
    g.restore();
  }
}

/** A cannon of paper and streamers from the floor: up fast, then drifting. */
export function cannon(g: Ctx, at: P, dir: number, since: number, o: { seed: string; n: number; colours: readonly string[]; power: number; size: number }): void {
  if (since <= 0 || since > 5200) return;
  const v = numbers(o.seed, o.n * 4), s = since / 1000;
  for (let i = 0; i < o.n; i += 1) {
    const a = dir + (v[i * 4]! - 0.5) * 0.8, p = o.power * (0.35 + v[i * 4 + 1]! * 0.75), drag = 1.9, k = (1 - Math.exp(-drag * s)) / drag;
    const x = at[0] + Math.cos(a) * p * k + Math.sin(s * 3 + i) * 12 * Math.min(1, s), y = at[1] + Math.sin(a) * p * k + 165 * Math.max(0, s - 0.35) ** 1.35, spin = s * (5 + v[i * 4 + 2]! * 7) + i;
    const colour = o.colours[i % o.colours.length]!;
    g.save(); g.translate(x, y); g.rotate(spin * 0.5); g.globalAlpha = clamp((5.2 - s) * 1.4); g.fillStyle = Math.cos(spin) > 0 ? colour : mix(colour, "#0a1030", 0.32);
    g.fillRect(-5 * o.size, -8 * o.size * Math.cos(spin), 10 * o.size, 16 * o.size * Math.cos(spin)); g.restore();
  }
}

export type Burst = { at: number; x: number; y: number; size: number; colour: string; second?: string; kind?: "ring" | "willow" | "ball" };
/** One shell: a rising spark, then stars that slow, droop and fade. Brightness grows and dies gently, never as a flash. */
export function firework(g: Ctx, b: Burst, t: number, ground: number): void {
  const rise = 620, since = t - b.at;
  if (since < -rise || since > 2300) return;
  g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  if (since < 0) {
    const u = 1 + since / rise, y = lerp(ground, b.y, easeOut(u)), y2 = lerp(ground, b.y, easeOut(Math.max(0, u - 0.09)));
    const c = g.createLinearGradient(b.x, y2, b.x, y); c.addColorStop(0, rgba("#ffcf8a", 0)); c.addColorStop(1, rgba("#fff0cf", 0.85));
    g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(b.x + Math.sin(y2 / 18) * 1.5, y2); g.lineTo(b.x + Math.sin(y / 18) * 1.5, y); g.stroke();
  } else {
    const s = since / 1000, willow = b.kind === "willow", life = willow ? 2.3 : 1.7, fade = clamp((life - s) / (life * 0.55)), n = willow ? 70 : 84, v = numbers(`fw${b.at}${Math.round(b.x)}`, n * 2);
    glow(g, b.x, b.y, b.size * 1.9, b.colour, 0.42 * clamp(s * 9) * fade);
    const at = (a: number, p: number, q: number): P => { const k = (1 - Math.exp(-2.6 * q)) / 2.6; return [b.x + Math.cos(a) * p * k * 2.6, b.y + Math.sin(a) * p * k * 2.6 + (willow ? 95 : 48) * q * q]; };
    for (const [grow, alpha] of [[3.2, 0.3], [1, 0.85]] as const) for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + v[i * 2]! * 0.1, p = b.size * (b.kind === "ring" ? 0.96 + v[i * 2 + 1]! * 0.05 : Math.sqrt(0.12 + v[i * 2 + 1]! * 0.88)), q = at(a, p, s), z = at(a, p, Math.max(0, s - (willow ? 0.5 : 0.24)));
      const twinkle = s > life * 0.5 ? 0.55 + 0.45 * Math.sin(i * 7 + s * 14) : 1;
      g.strokeStyle = rgba(i % 3 && b.second ? b.second : b.colour, alpha * fade * twinkle); g.lineWidth = (b.size / 90) * 2 * grow;
      g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(q[0], q[1]); g.stroke();
      if (grow === 1 && s < life * 0.55) { g.fillStyle = `rgba(255,255,255,${0.75 * fade * twinkle})`; g.fillRect(q[0] - 1.1, q[1] - 1.1, 2.2, 2.2); }
    }
  }
  g.restore();
}

/** A fountain of golden sparks from the front of the stage. */
export function fountain(g: Ctx, x: number, y: number, high: number, t: number, amount: number, colour = "#ffd27a"): void {
  if (amount <= 0) return;
  const n = Math.round(46 * amount), v = numbers(`fountain${Math.round(x)}`, 46 * 3);
  g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  glow(g, x, y - high * 0.2, high * 0.75, colour, 0.34 * amount);
  for (let i = 0; i < n; i += 1) {
    const life = 0.55 + v[i * 3]! * 0.5, s = ((t / 1000 + v[i * 3 + 1]! * life) % life), a = -Math.PI / 2 + (v[i * 3 + 2]! - 0.5) * 0.42, p = high * (2.4 + v[i * 3]!) * 0.86, at = (q: number): P => [x + Math.cos(a) * p * q, y + Math.sin(a) * p * q + high * 1.75 * q * q];
    const q = at(s), z = at(Math.max(0, s - 0.05)), fade = clamp(1.25 - s / life);
    g.strokeStyle = rgba(i % 3 ? colour : "#fff6df", fade); g.lineWidth = 3.4 * fade + 0.6; g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
  g.restore();
}

/** Champagne: a hard white jet that breaks into drops and mist as it slows. */
export function spray(g: Ctx, from: P, dir: number, t: number, o: { seed: string; power: number; amount: number; size?: number }): void {
  if (o.amount <= 0) return;
  const n = 420, v = numbers(o.seed, n * 4), size = o.size ?? 1;
  g.save(); g.lineCap = "round";
  const at = (i: number, q: number): P => {
    const a = dir + (v[i * 4]! - 0.5) * 0.36 + Math.sin(t / 130 + v[i * 4 + 3]! * 2) * 0.05, p = o.power * (0.55 + v[i * 4 + 1]! * 0.6), k = (1 - Math.exp(-1.3 * q)) / 1.3;
    return [from[0] + Math.cos(a) * p * k, from[1] + Math.sin(a) * p * k + 620 * q * q];
  };
  // The mist first, then ropes of foam, then the drops.
  for (let i = 0; i < 34; i += 1) {
    const q = ((t / 1000) * 1.1 + v[i * 4 + 2]!) % 1, p = at(i, q * 0.9), r = (26 + 120 * q) * size;
    glow(g, p[0], p[1], r, "#fff4d6", 0.34 * (1 - q) * o.amount);
  }
  for (const [grow, colour] of [[1.45, "rgba(255,224,156,0.42)"], [1, "rgba(255,254,247,0.8)"]] as const) {
    g.fillStyle = colour; g.beginPath();
    for (let i = 0; i < 420; i += 1) {
      const j = (i * 7) % n, q = ((t / 1000 + v[j * 4 + 2]!) % 0.62) ** 1.15, p = at(j, q), near = 1 - q / 0.62, r = (3 + v[j * 4 + 3]! * 13 * near) * size * grow * o.amount * (0.5 + near * 0.5), k = 1 - 0.72 * near, mid = at(0, q);
      // Close to the mouth the foam is one rope; further out it opens into froth.
      const x = lerp(mid[0], p[0], k), y = lerp(mid[1], p[1], k); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  }
  for (let i = 0; i < n * o.amount; i += 1) {
    const life = 0.95, q = (t / 1000 + v[i * 4 + 2]! * life) % life, p = at(i, q), z = at(i, Math.max(0, q - 0.009)), w = (2 + v[i * 4 + 3]! ** 2 * 10) * size * (0.7 + q * 0.6);
    g.strokeStyle = i % 4 === 0 ? `rgba(255,220,140,${0.9 * (1 - q * 0.7)})` : `rgba(255,254,247,${0.95 * (1 - q * 0.7)})`; g.lineWidth = w;
    g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(p[0], p[1]); g.stroke();
  }
  const c = g.createLinearGradient(from[0], from[1], from[0] + Math.cos(dir) * 120 * size, from[1] + Math.sin(dir) * 120 * size);
  c.addColorStop(0, `rgba(255,255,250,${0.95 * o.amount})`); c.addColorStop(1, "rgba(255,250,232,0)");
  g.strokeStyle = c; g.lineWidth = 20 * size; g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(from[0] + Math.cos(dir) * 120 * size, from[1] + Math.sin(dir) * 120 * size); g.stroke();
  g.restore();
}

/** Light beams from above, swinging slowly. */
export function beams(g: Ctx, list: readonly { x: number; y: number; angle: number; swing: number; phase: number; colour: string; long: number; wide: number }[], t: number, alpha: number): void {
  g.save(); g.globalCompositeOperation = "lighter";
  for (const b of list) {
    const a = b.angle + Math.sin(t / 1500 + b.phase) * b.swing, ex = b.x + Math.cos(a) * b.long, ey = b.y + Math.sin(a) * b.long, nx = -Math.sin(a) * b.wide, ny = Math.cos(a) * b.wide;
    const c = g.createLinearGradient(b.x, b.y, ex, ey); c.addColorStop(0, rgba(b.colour, 0.6 * alpha)); c.addColorStop(0.35, rgba(b.colour, 0.2 * alpha)); c.addColorStop(1, rgba(b.colour, 0));
    g.fillStyle = c; g.beginPath(); g.moveTo(b.x - nx * 0.05, b.y - ny * 0.05); g.lineTo(ex - nx, ey - ny); g.lineTo(ex + nx, ey + ny); g.lineTo(b.x + nx * 0.05, b.y + ny * 0.05); g.fill();
    glow(g, b.x, b.y, 46, "#ffffff", 0.75 * alpha);
  }
  g.restore();
}

/** Lights far out of focus. */
export function bokeh(g: Ctx, w: number, h: number, t: number, seed: string, n: number, colours: readonly string[], alpha: number): void {
  const v = numbers(seed, n * 4);
  g.save(); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i += 1) {
    const r = 9 + v[i * 4 + 2]! * 30, x = v[i * 4]! * w * 1.1 - w * 0.05 + Math.sin(t / 2600 + i) * 7, y = v[i * 4 + 1]! * h, a = alpha * (0.5 + 0.5 * Math.sin(t / (900 + v[i * 4 + 3]! * 900) + i));
    g.fillStyle = rgba(colours[i % colours.length]!, a * 0.4); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = rgba(colours[i % colours.length]!, a * 0.6); g.lineWidth = 1.6; g.stroke();
  }
  g.restore();
}

/**
 * When cameras go off. Never closer together than `gap`, so no picture flickers more than twice a second whatever the
 * shot asks for.
 */
export const FLASH_GAP_MS = 500;
export function flashTimes(seed: string, ms: number, gap = FLASH_GAP_MS): number[] {
  const v = numbers(`flash${seed}`, 64), out: number[] = [];
  let at = 180 + v[0]! * 300;
  for (let i = 1; at < ms && i < 64; i += 1) { out.push(at); at += Math.max(FLASH_GAP_MS, gap) * (1 + v[i]! * 0.7); }
  return out;
}
/** 0 to 1: how bright the latest flash still is. */
export const flashAt = (times: readonly number[], t: number): number => { let last = -1e9; for (const at of times) if (at <= t) last = at; return clamp(1 - (t - last) / 260) ** 2; };
