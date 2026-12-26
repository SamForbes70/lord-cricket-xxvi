import { seeded } from "../stadium/venue.js";
import { spectator, type Part } from "./casting.js";
import { clamp, lerp, mix, rgba, sheet, type Ctx } from "./paint.js";
import { drawPerson, FACES, type Face, type Light, type Pose } from "./people.js";

/** The people in the stand. Each is a separate person; a row is painted once in two halves so neighbours move apart. */
export type Mood = "calm" | "cheer";
const face = (f: keyof typeof FACES): Face => FACES[f];
/** Ways to enjoy a six, by number. `t` moves the arms, and each person has their own beat. */
export function fanPose(kind: number, t: number, energy = 1): Pose {
  const a = Math.sin(t / 118) * energy, b = Math.sin(t / 236) * energy, lift = energy * 26;
  switch (kind % 8) {
    case 0: return { face: face("roar"), l: { to: [-118 + b * 14, -186 - a * lift], hand: "fist" }, r: { to: [118 + b * 14, -190 - a * lift], hand: "fist" }, tilt: b * 0.07, nod: 0.3 };
    case 1: return { face: face("beam"), l: { to: [-150 + a * 20, -160], hand: "open" }, r: { to: [146 + a * 20, -168], hand: "open" }, tilt: b * 0.08 };
    case 2: { const c = Math.max(0, a) * 30; return { face: face("laugh"), l: { to: [-6 - c, 72], hand: "flat", turn: -0.5 }, r: { to: [10 + c, 66], hand: "flat", turn: 0.5 }, turn: 0.4, tilt: 0.06 }; }
    case 3: return { face: face("roar"), l: { to: [-60, 150], hand: "fist" }, r: { to: [104, -178 - a * lift * 1.6], hand: "point" }, turn: 0.3, tilt: b * 0.05 };
    case 4: return { face: face("awe"), l: { to: [-47, -104 + a * 4], hand: "flat", turn: 0.35 }, r: { to: [47, -104 + a * 4], hand: "flat", turn: -0.35 }, nod: 0.3 };
    case 5: return { face: face("shout"), l: { to: [-140, -120 - a * lift], hand: "fist" }, r: { to: [150, 30 + a * 16], hand: "open" }, turn: -0.4, tilt: -0.05 };
    case 6: return { face: face("beam"), l: { to: [-20, -196 + b * 10], hand: "flat", turn: 0.1 }, r: { to: [26, -200 + b * 10], hand: "flat", turn: -0.1 }, tilt: b * 0.12 };
    default: return { face: face("smile"), l: { to: [-106, -170 - a * lift], hand: "open" }, r: { to: [64, 96], hand: "fist" }, turn: -0.35, tilt: b * 0.06 };
  }
}
const calmPose = (i: number): Pose => ({ face: face(i % 3 ? "calm" : "smile"), l: { to: [-60 + (i % 3) * 14, 170], hand: "fist" }, r: { to: [56 - (i % 4) * 14, i % 5 === 0 ? 60 : 172], hand: "fist" }, turn: ((i % 5) - 2) * 0.24, tilt: ((i % 7) - 3) * 0.02 });

const S = 0.4, CELL_W = 176, CELL_H = 210, NECK_Y = 112;
export type FanSheet = { image: HTMLCanvasElement; n: number };
const PEOPLE = 44, COLS = 11;
/** One picture holding every spectator twice: at rest and cheering. */
export function fanSheet(club: readonly [string, string], L: Light, seed: string): FanSheet {
  const [image, g] = sheet(CELL_W * COLS, CELL_H * (PEOPLE / COLS) * 2);
  for (let i = 0; i < PEOPLE; i += 1) {
    const p = spectator(`${seed}|${i}`, club, 0.62), x = (i % COLS) * CELL_W + CELL_W / 2, y = Math.floor(i / COLS) * CELL_H + NECK_Y;
    for (const mood of [0, 1]) {
      g.save(); g.beginPath(); g.rect(x - CELL_W / 2, y - NECK_Y + mood * CELL_H * 4, CELL_W, CELL_H); g.clip();
      drawPerson(g, x, y + mood * CELL_H * 4, S * 0.82, p.look, p.wear, mood ? fanPose(i * 5 + (i >> 3), i * 97) : calmPose(i), L);
      g.restore();
    }
  }
  return { image, n: PEOPLE };
}

type Strip = { image: HTMLCanvasElement; y: number; beat: number; size: number };
export type Stand = { width: number; calm: Strip[]; cheer: Strip[] };
/** Rows of people from the back (`top`) to the front (`bottom`), `far` and `near` pixels to a unit. */
export function makeStand(fans: FanSheet, o: { width: number; top: number; bottom: number; rows: number; far: number; near: number; seed: string; shade: string; dark: number; density?: number }): Stand {
  const out: Stand = { width: o.width, calm: [], cheer: [] }, r = seeded(`stand|${o.seed}`);
  for (let row = 0; row < o.rows; row += 1) {
    const u = o.rows === 1 ? 1 : row / (o.rows - 1), s = lerp(o.far, o.near, u), y = lerp(o.top, o.bottom, u ** 1.15), k = s / (S * 0.82), cw = CELL_W * k, ch = CELL_H * k, gap = (178 * s) / (o.density ?? 1), n = Math.ceil(o.width / gap) + 1;
    const who: number[] = [];
    for (let i = 0; i < n; i += 1) { let p = 0; do p = Math.floor(r() * fans.n); while (who.slice(-9).includes(p)); who.push(p); }
    const jig = who.map(() => [(r() - 0.5) * gap * 0.3, (r() - 0.5) * 26 * s, r() < 0.5] as const);
    for (const mood of ["calm", "cheer"] as const) for (const half of [0, 1]) {
      const [image, g] = sheet(o.width, ch + 30 * s);
      g.imageSmoothingQuality = "high";
      who.forEach((p, i) => {
        if (i % 2 !== half) return;
        const [dx, dy, flip] = jig[i]!;
        g.save(); g.translate(i * gap + dx, 15 * s + dy); if (flip) g.scale(-1, 1);
        g.drawImage(fans.image, (p % COLS) * CELL_W, (Math.floor(p / COLS) + (mood === "cheer" ? 4 : 0)) * CELL_H, CELL_W, CELL_H, -cw / 2, 0, cw, ch); g.restore();
      });
      g.globalCompositeOperation = "source-atop";
      const c = g.createLinearGradient(0, 0, 0, image.height), d = o.dark * (1 - u * 0.75);
      c.addColorStop(0, rgba(o.shade, d)); c.addColorStop(1, rgba(o.shade, Math.min(0.94, d + 0.34)));
      g.fillStyle = c; g.fillRect(0, 0, image.width, image.height);
      out[mood].push({ image, y: y - NECK_Y * k - 15 * s, beat: row * 1.7 + half * Math.PI * 0.9, size: s });
    }
  }
  return out;
}
/** `energy` 0 is a quiet crowd in its seats, 1 a crowd on its feet. `rise` is how much of the stand is up yet. */
export function drawStand(g: Ctx, stand: Stand, x: number, t: number, energy: number, from = 0): void {
  const list = energy > 0.35 ? stand.cheer : stand.calm, n = list.length / 2;
  list.forEach((s, i) => {
    if (i / 2 < from * n) return;
    const jump = Math.abs(Math.sin(t / 205 + s.beat)) * 46 * s.size * energy, sway = Math.sin(t / 620 + s.beat) * 14 * s.size * energy;
    g.drawImage(s.image, x - stand.width / 2 + sway, s.y - jump);
  });
}

/** A few people close to the lens, drawn fresh each frame so that faces and arms really move. */
export function frontRow(seed: string, club: readonly [string, string], n: number): Part[] {
  // Eight apart in the count keeps the same beard or hat from turning up twice in a row.
  const out: Part[] = [];
  for (let i = 0; out.length < n && i < n * 8; i += 1) {
    const p = spectator(`${seed}|front|${i}`, club, 0.75), last = out[out.length - 1], before = out[out.length - 2];
    if (last && (last.look.style === p.look.style || last.wear.top === p.wear.top && last.wear.main === p.wear.main || last.look.skin === p.look.skin)) continue;
    if (before && before.look.style === p.look.style) continue;
    if (last && last.look.woman && before?.look.woman && p.look.woman) continue;
    if (p.look.shades) continue;
    out.push(p);
  }
  return out;
}
export function drawFan(g: Ctx, p: Part, x: number, y: number, s: number, kind: number, t: number, energy: number, L: Light, before?: Pose): void {
  const beat = t + kind * 173, pose = fanPose(kind, beat, energy), up = clamp(energy);
  const from = before ?? calmPose(kind), at = (a: readonly [number, number], b: readonly [number, number]) => [lerp(a[0], b[0], up), lerp(a[1], b[1], up)] as const;
  drawPerson(g, x, y - Math.abs(Math.sin(beat / 210)) * 26 * s * energy, s, p.look, p.wear, { ...pose, face: up < 0.5 ? from.face : pose.face, l: { ...pose.l, to: at(from.l.to, pose.l.to) }, r: { ...pose.r, to: at(from.r.to, pose.r.to) } }, L);
}
export const crowdTint = (hex: string): string => mix(hex, "#0b1030", 0.3);
