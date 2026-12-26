import { ROPE, HALF_PITCH, type Camera, type Screen } from "./camera.js";
import { moodFor, seeded, type Light, type Mood, type Venue, type Weather } from "./venue.js";

/**
 * The still part of the picture: sky, country, stands, crowd, turf, pitch, boards and lights. It is painted once for a
 * ground, a light and a camera, kept, and copied under every frame. Display only.
 */
export type PlateInput = {
  venue: Venue; light: Light; weather: Weather;
  /** Main colours of the two sides, for the crowd's shirts and the boards. */
  colours: readonly [string, string, string, string];
  /** Wear on the live pitch, 0 to 1, and how green it is, 0 to 1. Both are the match's own numbers, only drawn. */
  wear: number; green: number;
  detail: number;
};
type Ctx = CanvasRenderingContext2D;

const mix = (a: string, b: string, t: number): string => {
  const n = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t)).join(",")})`;
};
export function poly(g: Ctx, q: readonly Screen[], fill: string | CanvasGradient): void {
  if (q.some((p) => p[2] < 1.5)) return;
  g.beginPath();
  g.moveTo(q[0]![0], q[0]![1]);
  for (let i = 1; i < q.length; i += 1) g.lineTo(q[i]![0], q[i]![1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}
/** A point `out` metres beyond the rope at an angle from straight behind the bowler. */
const ring = (cam: Camera, a: number, out: number, y: number): Screen => cam.p(Math.sin(a) * (ROPE + out), y, Math.cos(a) * (ROPE + out));

/** Smooth tileable noise, 256 square, one table for all the turf. */
let noiseTable: Float32Array | null = null;
function noise(): Float32Array {
  if (noiseTable) return noiseTable;
  const out = new Float32Array(65536), r = seeded("turf");
  for (const [cells, weight] of [[8, 0.4], [32, 0.3], [128, 0.3]] as const) {
    const lattice = Float32Array.from({ length: cells * cells }, () => r());
    const at = (x: number, y: number) => lattice[(y % cells) * cells + (x % cells)]!;
    for (let j = 0; j < 256; j += 1) for (let i = 0; i < 256; i += 1) {
      const u = (i * cells) / 256, v = (j * cells) / 256, x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y;
      const sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b);
      out[j * 256 + i]! += weight * ((at(x, y) * (1 - sa) + at(x + 1, y) * sa) * (1 - sb) + (at(x, y + 1) * (1 - sa) + at(x + 1, y + 1) * sa) * sb);
    }
  }
  noiseTable = out;
  return out;
}

function sky(g: Ctx, cam: Camera, m: Mood, r: () => number): void {
  const { w, h } = cam, y = cam.horizon;
  const grad = g.createLinearGradient(0, Math.min(0, y - h * 0.55), 0, y);
  for (const [stop, colour] of m.sky) grad.addColorStop(stop, colour);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160 * m.stars; i += 1) {
    g.fillStyle = `rgba(255,255,255,${(0.2 + r() * 0.6).toFixed(2)})`;
    const s = h / 700 * (0.7 + r());
    g.fillRect(r() * w, r() * y * 0.8, s, s);
  }
  // Clouds: long banks of soft ellipses, thinner towards the horizon.
  for (let i = 0; i < 16 * m.cloudAmount; i += 1) {
    const cx = r() * w, up = r(), cy = y - h * (0.03 + up * 0.42), size = w * (0.07 + r() * 0.13) * (0.5 + up);
    for (let k = 0; k < 7; k += 1) {
      const x = cx + (r() - 0.5) * size * 2.4, yy = cy + (r() - 0.5) * size * 0.1, rad = size * (0.35 + r() * 0.5);
      g.save();
      g.translate(x, yy);
      g.scale(1, 0.16 + up * 0.1);
      const c = g.createRadialGradient(0, 0, 0, 0, 0, rad);
      c.addColorStop(0, `rgba(${m.cloud},0.2)`);
      c.addColorStop(1, `rgba(${m.cloud},0)`);
      g.fillStyle = c;
      g.fillRect(-rad, -rad, rad * 2, rad * 2);
      g.restore();
    }
  }
}

function country(g: Ctx, cam: Camera, v: Venue, m: Mood, r: () => number): void {
  const { w, h } = cam, y = cam.horizon, lit = m.lamps > 0.5;
  const ridge = (base: number, amp: number, colour: string, rough: number) => {
    const p = Array.from({ length: 6 }, () => [r() * 6.3, 1 + r() * 2] as const);
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w + 4; x += 4) {
      const u = (x / w) * 5;
      const n = p.reduce((s, [o, k], i) => s + Math.sin(u * k * (1 + i * rough) + o) / (1 + i * 1.3), 0) / 2.4;
      g.lineTo(x, y - h * (base + amp * (0.5 + 0.5 * n)));
    }
    g.lineTo(w, h);
    g.closePath();
    g.fillStyle = colour;
    g.fill();
  };
  if (v.backdrop === "hills") { ridge(0.05, 0.13, m.far, 0.8); ridge(0.03, 0.06, m.near, 1.6); }
  if (v.backdrop === "trees") ridge(0.03, 0.05, m.far, 0.7);
  if (v.backdrop === "water") {
    ridge(0.02, 0.05, m.far, 0.6);
    const top = y - h * 0.018;
    g.fillStyle = m.sky[Math.min(2, m.sky.length - 1)]![1];
    g.fillRect(0, top, w, h * 0.03);
    for (let i = 0; i < 90; i += 1) { g.fillStyle = `rgba(255,255,255,${(0.08 + r() * 0.3).toFixed(2)})`; g.fillRect(r() * w, top + r() * h * 0.025, w * 0.004 + r() * w * 0.02, 1); }
  }
  if (v.backdrop === "city") {
    ridge(0.02, 0.03, m.far, 0.9);
    for (let x = -10; x < w;) {
      const bw = w * (0.014 + r() * 0.03), bh = h * (0.03 + r() * r() * 0.15);
      g.fillStyle = mix(m.far, m.near, r() * 0.8);
      g.fillRect(x, y - bh, bw, bh + h * 0.02);
      const s = Math.max(1, h / 420);
      for (let yy = y - bh + 3 * s; yy < y; yy += 3.4 * s) for (let xx = x + 2 * s; xx < x + bw - 2 * s; xx += 3 * s) if (r() < (lit ? 0.34 : 0.12)) {
        g.fillStyle = lit ? `rgba(255,${200 + r() * 40},${130 + r() * 70},${(0.35 + r() * 0.5).toFixed(2)})` : "rgba(255,255,255,0.28)";
        g.fillRect(xx, yy, 1.4 * s, 1.7 * s);
      }
      x += bw + w * r() * 0.012;
    }
  }
}

function tree(g: Ctx, cam: Camera, a: number, out: number, tall: number, m: Mood, r: () => number): void {
  const base = ring(cam, a, out, 0), k = cam.f / base[2];
  if (base[2] < 12) return;
  g.strokeStyle = mix("#3a2c22", "#000000", 0.35 * (1 - m.ambient + 0.4));
  g.lineWidth = 0.5 * k;
  g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(base[0] + (r() - 0.5) * 2 * k, base[1] - tall * 0.7 * k); g.stroke();
  const shade = m.lamps > 0.5 ? 0.62 : 0.12;
  for (let i = 0; i < 26; i += 1) {
    const u = r() * 6.28, d = Math.sqrt(r()) * tall * 0.34, high = tall * (0.68 + Math.sin(u) * 0.24 * Math.sqrt(r()));
    g.fillStyle = mix(i < 13 ? "#23402b" : "#4f7a3e", "#0b1418", shade + r() * 0.16);
    g.beginPath();
    g.ellipse(base[0] + Math.cos(u) * d * k, base[1] - high * k, tall * 0.13 * k, tall * 0.095 * k, 0, 0, 6.3);
    g.fill();
  }
}

const SKIN = ["#f0c6a0", "#dba377", "#b67a4e", "#8a5636", "#5d3a26"];
/** Rows of people. Each is a shirt and a head; colours lean to the two sides on the field. */
function crowd(g: Ctx, cam: Camera, o: { from: number; to: number; out: number; y: number; rows: number; rise: number; run: number; fill: number }, input: PlateInput, m: Mood, r: () => number, seats: Seat[]): void {
  const plain = ["#e9e6dd", "#d7c49a", "#31496b", "#8d2f34", "#f2f2ee", "#3d6f5a", "#d98a3d", "#23262c", "#6f8fb8", "#c9c9cf"];
  for (let row = o.rows - 1; row >= 0; row -= 1) {
    const out = o.out + row * o.run, y = o.y + row * o.rise, step = (0.62 / input.detail) / (ROPE + out);
    for (let a = o.from + r() * step; a < o.to; a += step * (0.86 + r() * 0.28)) {
      if (r() > o.fill) continue;
      const q = ring(cam, a, out, y);
      if (q[2] < 14 || q[0] < -4 || q[0] > cam.w + 4) continue;
      const k = cam.f / q[2], lean = r(), size = 0.9 + r() * 0.2;
      const shirt = lean < 0.3 ? input.colours[0] : lean < 0.42 ? input.colours[1] : lean < 0.58 ? input.colours[2] : lean < 0.64 ? input.colours[3] : plain[Math.floor(r() * plain.length)]!;
      const dim = 1 - m.crowdDim * (0.78 + r() * 0.3), bw = Math.max(0.9, 0.5 * k), bh = 0.62 * k * size;
      g.fillStyle = mix(shirt, "#0a1020", Math.max(0, dim));
      g.fillRect(q[0] - bw / 2, q[1] - bh, bw, bh);
      g.fillStyle = mix(SKIN[Math.floor(r() * 5)]!, "#0a1020", Math.max(0, dim));
      const hs = Math.max(0.8, 0.25 * k);
      g.fillRect(q[0] - hs / 2, q[1] - bh - hs * 1.05, hs, hs * 1.05);
      if (r() < 0.07) seats.push([q[0], q[1], k, mix(shirt, "#0a1020", Math.max(0, dim - 0.1))]);
      if (r() < 0.12) { g.fillStyle = mix(shirt, "#ffffff", 0.35); g.fillRect(q[0] - hs * 0.8, q[1] - bh - hs * 1.25, hs * 1.6, hs * 0.4); }
    }
  }
}

function strip(g: Ctx, cam: Camera, from: number, to: number, a: readonly [number, number], b: readonly [number, number], fill: (t: number) => string): void {
  const n = Math.max(2, Math.ceil((to - from) / 0.03));
  for (let i = 0; i < n; i += 1) {
    const p = from + ((to - from) * i) / n, q = from + ((to - from) * (i + 1)) / n + 0.0012;
    poly(g, [ring(cam, p, a[0], a[1]), ring(cam, q, a[0], a[1]), ring(cam, q, b[0], b[1]), ring(cam, p, b[0], b[1])], fill(p));
  }
}

function block(g: Ctx, cam: Camera, b: Venue["blocks"][number], input: PlateInput, m: Mood, r: () => number, seats: Seat[]): void {
  const { venue: v } = input, night = m.lamps > 0.5, dark = 1 - m.crowdDim;
  const concrete = mix("#aab2b8", "#0d1424", 0.25 + dark * 1.1), shade = mix("#4a525c", "#070b16", 0.35 + dark);
  const lines = (from: readonly [number, number], to: readonly [number, number], every: number, colour: string, wide: number) => {
    for (let a = b.from; a <= b.to + 1e-6; a += every) {
      const p = ring(cam, a, from[0], from[1]), q = ring(cam, a, to[0], to[1]);
      if (p[2] < 12 || q[2] < 12) continue;
      g.strokeStyle = colour; g.lineWidth = Math.max(0.6, (wide * cam.f) / p[2]);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
  };
  if (b.kind === "bank") {
    strip(g, cam, b.from, b.to, [6, 0.3], [24, 6.4], (a) => mix("#3f7a35", "#0a1420", 0.08 + dark * 0.9 + 0.07 * Math.sin(a * 60)));
    for (let a = b.from + 0.03; a < b.to; a += 0.07 + r() * 0.08) tree(g, cam, a, 28 + r() * 8, 11 + r() * 7, m, r);
    crowd(g, cam, { from: b.from, to: b.to, out: 8, y: 1.1, rows: 13, rise: 0.42, run: 1.2, fill: 0.3 }, input, m, r, seats);
    return;
  }
  if (b.kind === "pavilion") {
    // Members' pavilion: brick, two verandahs, white posts, a pitched roof with gables and a clock.
    strip(g, cam, b.from, b.to, [15, 0], [15, 12], () => mix(v.brick, "#0b1020", dark * 1.15));
    strip(g, cam, b.from, b.to, [14.8, 3.6], [14.8, 6.6], () => night ? "rgb(255,214,140)" : mix("#54616b", "#10151c", 0.35));
    strip(g, cam, b.from, b.to, [14.8, 8.4], [14.8, 11], () => night ? "rgb(246,193,112)" : mix("#54616b", "#10151c", 0.3));
    strip(g, cam, b.from, b.to, [6, 0.8], [13, 3.4], () => mix(v.seat, "#0a1020", 0.1 + dark));
    crowd(g, cam, { from: b.from, to: b.to, out: 6.4, y: 1, rows: 7, rise: 0.38, run: 0.95, fill: 0.9 }, input, m, r, seats);
    crowd(g, cam, { from: b.from, to: b.to, out: 13.4, y: 7.4, rows: 2, rise: 0.4, run: 0.8, fill: 0.8 }, input, m, r, seats);
    for (const y of [3.4, 7.3]) strip(g, cam, b.from, b.to, [13, y], [13, y + 0.45], () => mix("#fbf7ea", "#0a1020", dark * 0.7));
    lines([13, 3.4], [13, 11.6], (b.to - b.from) / 14, mix("#fdfaf0", "#0a1020", dark * 0.6), 0.28);
    const roof = mix(v.roof, "#0a1020", 0.06 + dark * 0.8), roofDark = mix(v.roof, "#0a1020", 0.3 + dark * 0.7);
    strip(g, cam, b.from - 0.01, b.to + 0.01, [12.2, 11.6], [21, 17.6], (a) => Math.round(a * 90) % 2 ? roof : roofDark);
    strip(g, cam, b.from - 0.01, b.to + 0.01, [12.2, 11.2], [12.2, 11.7], () => mix("#fffdf4", "#0a1020", dark * 0.5));
    const mid = (b.from + b.to) / 2, half = (b.to - b.from) / 2;
    for (const [c, s, tall] of [[mid, 0.075, 22], [mid - half * 0.68, 0.05, 18.5], [mid + half * 0.68, 0.05, 18.5]] as const) {
      poly(g, [ring(cam, c - s, 12, 11.4), ring(cam, c + s, 12, 11.4), ring(cam, c, 12, tall)], roofDark);
      poly(g, [ring(cam, c - s * 0.72, 11.9, 11.7), ring(cam, c + s * 0.72, 11.9, 11.7), ring(cam, c, 11.9, tall - 1.7)], mix("#fbf4e2", "#0a1020", dark * 0.8));
      const f = ring(cam, c, 12, tall), k = cam.f / f[2];
      g.strokeStyle = mix("#f4f4f4", "#0a1020", dark * 0.6); g.lineWidth = Math.max(0.7, 0.12 * k);
      g.beginPath(); g.moveTo(f[0], f[1]); g.lineTo(f[0], f[1] - 5 * k); g.stroke();
      g.fillStyle = mix(input.colours[c === mid ? 0 : 2], "#0a1020", dark * 0.4);
      g.beginPath(); g.moveTo(f[0], f[1] - 5 * k); g.quadraticCurveTo(f[0] + 1.6 * k, f[1] - 5.5 * k, f[0] + 3.2 * k, f[1] - 4.7 * k); g.lineTo(f[0] + 3.1 * k, f[1] - 3.1 * k); g.quadraticCurveTo(f[0] + 1.5 * k, f[1] - 3.7 * k, f[0], f[1] - 3.2 * k); g.fill();
    }
    const clock = ring(cam, mid, 11.8, 15), k = cam.f / clock[2];
    g.fillStyle = night ? "#fff3cf" : "#ffffff"; g.beginPath(); g.arc(clock[0], clock[1], 1.35 * k, 0, 6.3); g.fill();
    g.strokeStyle = "#222"; g.lineWidth = Math.max(0.6, 0.16 * k); g.beginPath(); g.moveTo(clock[0], clock[1] - 0.9 * k); g.lineTo(clock[0], clock[1]); g.lineTo(clock[0] + 0.6 * k, clock[1] + 0.2 * k); g.stroke();
    return;
  }
  const two = b.kind === "bowl", rows = two ? 17 : 22;
  // Lower deck.
  strip(g, cam, b.from, b.to, [6, 0], [6, 1.5], () => concrete);
  strip(g, cam, b.from, b.to, [6.4, 1.5], [6.4 + rows * 0.85, 1.5 + rows * 0.45], () => mix(v.seat, "#070b16", 0.18 + dark));
  crowd(g, cam, { from: b.from, to: b.to, out: 6.5, y: 1.5, rows, rise: 0.45, run: 0.85, fill: 0.93 }, input, m, r, seats);
  lines([6.4, 1.6], [6.4 + rows * 0.85, 1.6 + rows * 0.45], 0.085, mix("#c3c9cf", "#0a1020", 0.2 + dark), 0.55);
  if (two) {
    strip(g, cam, b.from, b.to, [21, 8.6], [21, 12.4], () => shade);
    // Boxes: a lit glass band between the decks.
    strip(g, cam, b.from, b.to, [20.6, 9.6], [20.6, 12.2], (a) => night ? (Math.round(a * 70) % 3 ? "rgb(255,226,170)" : "rgb(196,168,120)") : (Math.round(a * 70) % 3 ? "rgb(150,186,206)" : "rgb(92,120,142)"));
    lines([20.5, 9.6], [20.5, 12.2], 0.0285, shade, 0.22);
    strip(g, cam, b.from, b.to, [16.5, 12.4], [16.5, 14.2], (a) => mix(Math.round(a * 14) % 2 ? input.colours[0] : input.colours[2], "#05080f", 0.12 + dark * 0.5));
    strip(g, cam, b.from, b.to, [16.8, 14.2], [30.6, 22.8], () => mix(v.seat, "#070b16", 0.2 + dark));
    crowd(g, cam, { from: b.from, to: b.to, out: 16.9, y: 14.2, rows: 17, rise: 0.52, run: 0.82, fill: 0.9 }, input, m, r, seats);
    lines([16.8, 14.3], [30.6, 22.9], 0.085, mix("#c3c9cf", "#0a1020", 0.2 + dark), 0.55);
  }
  const top = two ? 23 : 1.5 + rows * 0.45, back = two ? 31 : 6.4 + rows * 0.85, lip = two ? 13.5 : 12, high = two ? 29.5 : 19;
  strip(g, cam, b.from, b.to, [back, top], [back, high - 1], () => shade);
  lines([back, top], [back, high], 0.12, mix("#d5dbe0", "#0a1020", 0.2 + dark * 0.9), 0.4);
  // Roof: underside, a bright front edge and the trusses that carry it.
  strip(g, cam, b.from - 0.012, b.to + 0.012, [back + 2, high - 0.5], [lip, high + 1.6], (a) => mix(v.roof, "#0a1226", 0.36 + dark * 0.75 + 0.05 * Math.sin(a * 80)));
  strip(g, cam, b.from - 0.012, b.to + 0.012, [lip, high + 1.5], [lip, high + 2.5], () => mix("#ffffff", "#0a1226", dark * 0.42));
  lines([back, high - 0.4], [lip, high + 1.5], 0.06, mix("#eef2f5", "#0a1226", 0.3 + dark * 0.6), 0.22);
  if (night) {
    g.save(); g.globalCompositeOperation = "lighter";
    for (let a = b.from + 0.02; a < b.to; a += 0.04) { const q = ring(cam, a, lip, high + 1.4); if (q[2] < 14) continue; glow(g, q[0], q[1], (2.6 * cam.f) / q[2], "255,244,214", 0.8); }
    g.restore();
  }
}

export function glow(g: Ctx, x: number, y: number, radius: number, rgb: string, alpha: number): void {
  const c = g.createRadialGradient(x, y, 0, x, y, radius);
  c.addColorStop(0, `rgba(${rgb},${alpha})`);
  c.addColorStop(0.22, `rgba(${rgb},${alpha * 0.36})`);
  c.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = c;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** The turf and the pitch, worked out for every pixel: mowing, wear, rough, light and grain. */
function turf(g: Ctx, cam: Camera, input: PlateInput, m: Mood): void {
  const { w, h } = cam, top = Math.max(0, Math.floor(cam.horizon) + 1), img = g.getImageData(0, top, w, h - top), d = img.data, n = noise();
  const at = (x: number, z: number) => n[((Math.floor(z) & 255) << 8) | (Math.floor(x) & 255)]!;
  const { mow } = input.venue, [gr, gg, gb] = m.grass, { wear, green } = input;
  const smooth = (e0: number, e1: number, v: number) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // The country outside the ground, only seen from the high camera.
  const land = m.lamps > 0.5 ? [16, 34, 32] : [1, 3, 5].map((i) => parseInt(m.near.slice(i, i + 2), 16) * 0.35 + [62, 96, 44][(i - 1) / 2]! * 0.65 * m.ambient), coarseAt = at;
  for (let j = 0; j < h - top; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const q = cam.ground(i + 0.5, j + top + 0.5);
      if (!q) continue;
      const [x, z, dist] = q;
      const r = Math.hypot(x, z);
      if (r > 132) { if (cam.at[1] > 20) { const o = (j * w + i) * 4, away = smooth(500, 3000, dist), t = 0.75 + coarseAt(x * 0.12, z * 0.12) * 0.5; d[o] = land[0]! * t + (d[o]! - land[0]! * t) * away; d[o + 1] = land[1]! * t + (d[o + 1]! - land[1]! * t) * away; d[o + 2] = land[2]! * t + (d[o + 2]! - land[2]! * t) * away; } continue; }
      const px = Math.max(0.02, dist / cam.f * 1.6), soft = Math.min(1, 0.16 / px + 0.25);
      const wave = (v: number, size: number) => { const t = ((v / size) % 2 + 2) % 2, e = Math.min(t % 1, 1 - (t % 1)) * size; return (t < 1 ? 1 : -1) * Math.min(1, e / Math.max(0.15, px * 1.4)); };
      const cut = mow === "rings" ? wave(r, 6) * 0.075 : mow === "checks" ? wave(x + 2.75, 5.5) * 0.055 + wave(z, 5.5) * 0.045 : wave(x + 3, 6) * 0.08;
      const coarse = at(x * 2.2 + 90, z * 2.2) - 0.5, fine = at(x * 19, z * 11) - 0.5, blade = at(x * 60, z * 34) - 0.5;
      const k = 1 + (r < ROPE ? cut : 0) + coarse * 0.2 + (fine * 0.16 + blade * 0.22) * soft;
      let R = gr * k + coarse * 16, G = gg * k, B = gb * k;
      // The square: a paler, closer cut block of old pitches either side of the one in use.
      const sq = smooth(17.5, 16.5, Math.abs(x)) * smooth(14.6, 13.6, Math.abs(z));
      if (sq > 0) { const s = sq * (0.24 + 0.14 * wave(x + 1.5, 3)); R += (168 * k - R) * s; G += (166 * k - G) * s; B += (92 * k - B) * s; }
      const strip = smooth(1.62, 1.46, Math.abs(x) + fine * 0.12) * smooth(12.3, 12, Math.abs(z) + fine * 0.2);
      if (strip > 0) {
        const roll = Math.sin(x * 9) * 0.012, scuff = smooth(8.8 - wear * 4, 10.4, Math.abs(z)) * smooth(1.35, 0.3, Math.abs(Math.abs(x) - 0.42));
        let P = 214, Q = 190, S = 140;
        const grassy = Math.max(0, green * 0.42 + coarse * 0.35 - wear * 0.3);
        P += (132 - P) * grassy; Q += (152 - Q) * grassy; S += (84 - S) * grassy;
        const worn = Math.min(0.75, scuff * (0.24 + wear * 0.8) + wear * 0.18 * Math.max(0, fine + 0.3));
        P += (142 - P) * worn; Q += (104 - Q) * worn; S += (68 - S) * worn;
        // Cracks open as the match's own wear figure climbs.
        const crack = wear > 0.18 ? (smooth(0.05, 0.012, Math.abs(((x * 1.1 + Math.sin(z * 2.3) * 0.22 + Math.sin(z * 6.1 + 1) * 0.08 + 40) % 0.62) - 0.31)) * (coarse > -0.02 ? 1 : 0) + smooth(0.06, 0.015, Math.abs(((z * 0.6 + Math.sin(x * 5.1) * 0.16 + 40) % 1.1) - 0.55)) * (coarse < 0.05 ? 0.8 : 0)) * soft * wear : 0;
        const kk = (1 + roll + fine * 0.1 * soft + blade * 0.08 * soft) * (1 - crack * 0.55) * (m.lamps > 0.5 ? 0.92 : 1);
        R += (P * kk - R) * strip; G += (Q * kk - G) * strip; B += (S * kk - B) * strip;
      }
      // Light: floodlights pool towards the middle and the far field lifts into haze.
      const pool = m.lamps > 0.5 ? 1.2 - 0.3 * smooth(20, 80, r) : 1;
      const lit = m.ambient * pool * (r > ROPE ? 0.82 : 1), far = smooth(60, 230, dist) * 0.2;
      const o = (j * w + i) * 4;
      d[o] = R * lit * (1 - far) + 200 * m.crowdDim * far; d[o + 1] = G * lit * (1 - far) + 210 * m.crowdDim * far; d[o + 2] = B * lit * (1 - far) + 200 * m.crowdDim * far; d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, top);
}

function markings(g: Ctx, cam: Camera, m: Mood): void {
  const white = m.lamps > 0.5 ? "rgba(250,252,255,0.94)" : "rgba(255,255,255,0.9)";
  const bar = (x0: number, z0: number, x1: number, z1: number) => poly(g, [cam.p(x0, 0.01, z0), cam.p(x1, 0.01, z0), cam.p(x1, 0.01, z1), cam.p(x0, 0.01, z1)], white);
  const t = Math.max(0.05, (1.2 * cam.p(0, 0, 0)[2]) / cam.f / 2);
  for (const s of [-1, 1]) {
    const stumps = s * HALF_PITCH, pop = s * (HALF_PITCH - 1.22);
    bar(-1.32, stumps - t, 1.32, stumps + t);
    bar(-1.83, pop - t, 1.83, pop + t);
    for (const x of [-1.32, 1.32]) bar(x - t, Math.min(pop, s * (HALF_PITCH + 1.22)), x + t, Math.max(pop, s * (HALF_PITCH + 1.22)));
    for (const x of [-0.89, 0.89]) bar(x - t * 0.8, Math.min(pop, pop - s * 1.2), x + t * 0.8, Math.max(pop, pop - s * 1.2));
  }
  // The inner circle, as the field map draws it: small white discs.
  const inner = HALF_PITCH + ((48 - 20) / (84 - 20)) * (ROPE - HALF_PITCH);
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2, q = cam.p(Math.sin(a) * inner, 0.03, Math.cos(a) * inner);
    if (q[2] < 3) continue;
    g.fillStyle = "rgba(255,255,255,0.82)"; g.beginPath(); g.ellipse(q[0], q[1], (0.36 * cam.f) / q[2], (0.15 * cam.f) / q[2], 0, 0, 6.3); g.fill();
  }
}

/** The boards. `words` run round the ring in perspective, a letter at a time. */
export function boards(g: Ctx, cam: Camera, words: string, paint: (panel: number) => string, ink: string, font: string): void {
  const high = 1.15, out = 4.6;
  const n = 220;
  for (let i = 0; i < n; i += 1) {
    const a = -Math.PI + (i / n) * Math.PI * 2, b = -Math.PI + ((i + 1.04) / n) * Math.PI * 2;
    const q = [ring(cam, a, out, 0), ring(cam, b, out, 0), ring(cam, b, out, high), ring(cam, a, out, high)];
    if (q.some((p) => p[2] < 8)) continue;
    // Seen from outside the ring the near boards show their backs.
    poly(g, q, (cam.at[0] - Math.sin(a) * (ROPE + out)) * Math.sin(a) + (cam.at[2] - Math.cos(a) * (ROPE + out)) * Math.cos(a) > 0 ? "#1a2028" : paint(Math.floor(i / 11)));
  }
  const text = `${words}   \u2022   `;
  g.save();
  g.fillStyle = ink; g.textBaseline = "alphabetic"; g.textAlign = "left";
  let a = -2.05, i = 0;
  while (a < 2.05) {
    const ch = text[i++ % text.length]!, q = ring(cam, a, out - 0.05, 0.27), q2 = ring(cam, a + 0.01, out - 0.05, 0.27), k = cam.f / q[2];
    g.font = `700 100px ${font}`;
    const width = g.measureText(ch).width / 100;
    if (q[2] > 12 && q[0] > -40 && q[0] < cam.w + 40) {
      g.save();
      g.translate(q[0], q[1]);
      // Squeeze the letters as the boards turn away from the camera.
      g.transform((q2[0] - q[0]) / 0.01 / (ROPE + out), (q2[1] - q[1]) / 0.01 / (ROPE + out), 0, k, 0, 0);
      g.font = `700 1px ${font}`;
      g.scale(0.92, 0.92);
      g.fillText(ch, 0, 0);
      g.restore();
    }
    a += (0.92 * width + 0.05) / (ROPE + out);
  }
  g.restore();
}

function rope(g: Ctx, cam: Camera): void {
  for (let i = 0; i < 360; i += 1) {
    const a = (i / 360) * Math.PI * 2, b = ((i + 1) / 360) * Math.PI * 2;
    const p = cam.p(Math.sin(a) * ROPE, 0.12, Math.cos(a) * ROPE), q = cam.p(Math.sin(b) * ROPE, 0.12, Math.cos(b) * ROPE);
    if (p[2] < 3 || q[2] < 3) continue;
    const wide = Math.max(1.4, (0.24 * cam.f) / p[2]);
    for (const [dy, colour] of [[wide * 0.7, "rgba(0,0,0,0.35)"], [0, i % 8 < 6 ? "#ffffff" : "#c8102e"]] as const) {
      g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); g.moveTo(p[0], p[1] + dy); g.lineTo(q[0], q[1] + dy); g.stroke();
    }
  }
}

/** Where the big screen's picture goes, for the live layer to write on. */
export type Plate = { canvas: HTMLCanvasElement; cam: Camera; screen: readonly [x: number, y: number, w: number, h: number] | null; mood: Mood; seats: Seat[] };
/** A sample of the crowd, kept so the live layer can get them to their feet: x, y, size, shirt. */
export type Seat = readonly [x: number, y: number, size: number, shirt: string];

export function paintPlate(cam: Camera, input: PlateInput, boardWords: string, font: string): Plate {
  const canvas = document.createElement("canvas");
  canvas.width = cam.w; canvas.height = cam.h;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  const { venue: v } = input, m = moodFor(input.light, input.weather), r = seeded(`${v.seed}|${cam.at.join()}`), seats: Seat[] = [];
  sky(g, cam, m, r);
  country(g, cam, v, m, r);
  turf(g, cam, input, m);
  for (const [x, high, z] of v.towers) {
    const a = cam.p(x, 0, z), b = cam.p(x, high, z);
    if (a[2] < 20) continue;
    const k = cam.f / a[2], wide = 9.5 * k, tall = 6 * k;
    g.strokeStyle = m.lamps > 0.5 ? "#1a2238" : "#8b949c"; g.lineWidth = 1.1 * k;
    g.beginPath(); g.moveTo(a[0] - 1.1 * k, a[1]); g.lineTo(b[0], b[1]); g.lineTo(a[0] + 1.1 * k, a[1]); g.stroke();
    g.fillStyle = m.lamps > 0.5 ? "#1a2138" : "#717b85"; g.fillRect(b[0] - wide / 2, b[1] - tall / 2, wide, tall);
    for (let i = 0; i < 7; i += 1) for (let j = 0; j < 4; j += 1) {
      g.fillStyle = m.lamps > 0.2 ? "#fffdf0" : "#dfe6ea";
      g.beginPath(); g.arc(b[0] - wide / 2 + (wide * (i + 0.5)) / 7, b[1] - tall / 2 + (tall * (j + 0.5)) / 4, 0.52 * k, 0, 6.3); g.fill();
    }
  }
  if (v.backdrop === "trees" || v.fence) for (let a = -2.4; a < 2.4; a += 0.05 + r() * 0.05) tree(g, cam, a, 40 + r() * 14, 13 + r() * 9, m, r);
  // The far side first, so nearer blocks cover it.
  for (const b of [...v.blocks].sort((p, q) => Math.cos((q.from + q.to) / 2) - Math.cos((p.from + p.to) / 2))) if (Math.abs((b.from + b.to) / 2) < 2.4) block(g, cam, b, input, m, r, seats);
  // Sight screen and big screen.
  const dark = m.lamps > 0.5;
  poly(g, [cam.p(-7, 0, ROPE + 5.4), cam.p(7, 0, ROPE + 5.4), cam.p(7, 6.4, ROPE + 5.4), cam.p(-7, 6.4, ROPE + 5.4)], dark ? "#0c1220" : "#f3f3ee");
  for (let i = 1; i < 7; i += 1) poly(g, [cam.p(-7 + i * 2 - 0.05, 0, ROPE + 5.3), cam.p(-7 + i * 2 + 0.05, 0, ROPE + 5.3), cam.p(-7 + i * 2 + 0.05, 6.4, ROPE + 5.3), cam.p(-7 + i * 2 - 0.05, 6.4, ROPE + 5.3)], dark ? "#1d2740" : "#d8d8d0");
  const s = ring(cam, -0.34, 33, 10.5), k = cam.f / s[2], sw = 20 * k, sh = 10 * k;
  g.fillStyle = "#0a0f1a"; g.fillRect(s[0] - sw / 2 - 0.7 * k, s[1] - sh - 0.7 * k, sw + 1.4 * k, sh + 1.4 * k);
  g.fillStyle = "#0d1a2c"; g.fillRect(s[0] - sw / 2, s[1] - sh, sw, sh);
  for (const x of [-0.36, 0.36]) { g.fillStyle = "#0a0f1a"; g.fillRect(s[0] + sw * x - 0.5 * k, s[1], k, 3 * k); }
  boards(g, cam, boardWords, (i) => (i % 2 ? mix(input.colours[0], "#05080f", 0.3) : mix(input.colours[2], "#05080f", 0.3)), "#ffffff", font);
  markings(g, cam, m);
  rope(g, cam);
  // Seats the two screens stand in front of never rise through them.
  const left = cam.p(-7, 6.4, ROPE + 5.4), right = cam.p(7, 6.4, ROPE + 5.4);
  g.save();
  g.globalCompositeOperation = dark ? "lighter" : "source-over";
  // Haze where the far stand meets the grass.
  const base = cam.p(0, 0, ROPE)[1], hz = g.createLinearGradient(0, base - cam.h * 0.3, 0, base + cam.h * 0.1);
  hz.addColorStop(0, `rgba(${m.haze},0)`); hz.addColorStop(0.72, `rgba(${m.haze},${dark ? 0.1 : 0.13})`); hz.addColorStop(1, `rgba(${m.haze},0)`);
  g.fillStyle = hz; g.fillRect(0, base - cam.h * 0.3, cam.w, cam.h * 0.4);
  if (m.lamps > 0.2) for (const [x, high, z] of v.towers) {
    const b = cam.p(x, high, z);
    if (b[2] < 20) continue;
    g.globalCompositeOperation = "lighter";
    glow(g, b[0], b[1], (20 * cam.f) / b[2], "226,238,255", 0.9 * m.lamps);
    glow(g, b[0], b[1], cam.h * 0.55, "150,185,255", 0.2 * m.lamps);
  }
  g.restore();
  const vg = g.createRadialGradient(cam.w / 2, cam.h * 0.5, cam.h * 0.5, cam.w / 2, cam.h * 0.5, Math.max(cam.w, cam.h) * 0.75);
  vg.addColorStop(0, "rgba(4,8,18,0)"); vg.addColorStop(1, `rgba(4,8,18,${dark ? 0.55 : 0.32})`);
  g.fillStyle = vg; g.fillRect(0, 0, cam.w, cam.h);
  return { canvas, cam, screen: [s[0] - sw / 2, s[1] - sh, sw, sh], mood: m, seats: seats.filter(([x, y]) => !(Math.abs(x - s[0]) < sw / 2 + k && y < s[1] + 3 * k) && !(x > left[0] - 3 && x < right[0] + 3 && y > left[1] - 3)) };
}
