import { patternPaths, type Kit } from "../club-art/kit.js";
import { clamp, lerp, mix, rgba, TAU, type Ctx, type P } from "./paint.js";

/**
 * People for the filmed scenes, from a close-up to a face in the stand. Everyone is invented: a look is a set of
 * numbers and colours, and no one here is drawn from a real person.
 *
 * A figure is measured from the hollow of the neck, x to the right and y down, in units where a head is 100 high and an
 * adult about 700. Hands and feet are given as points and the elbows and knees are worked out, so a gesture is only a
 * moving point.
 */
export type HairStyle = "crop" | "part" | "curls" | "fringe" | "bald" | "tied" | "afro" | "long" | "waves" | "pony" | "bob" | "bun" | "ringlets" | "braids" | "scarf";
export type Hat = "none" | "cap" | "sunhat" | "beanie" | "helmet" | "police";
export type Look = {
  skin: string; hair: string; style: HairStyle; woman: boolean;
  /** 0 none, 1 stubble, 2 short, 3 full. */
  beard: number; moustache?: boolean; eye: string; jaw: number; age: number; glasses?: boolean; shades?: boolean; lips?: string; earrings?: boolean;
  hat: Hat; hatColours: readonly [string, string]; paint?: readonly [string, string] | null; broad: number; tall: number;
};
export type Top = "kit" | "tee" | "hoodie" | "blazer" | "shirt" | "dress" | "polo" | "vest" | "whites";
export type Wear = {
  top: Top; main: string; second: string; accent?: string; kit?: Kit | null; number?: number | null; name?: string;
  long?: boolean; legs: string; skirt?: boolean; shoes: string; scarf?: readonly [string, string] | null; medal?: number; pads?: string | null; gloves?: string | null; crest?: HTMLCanvasElement | null;
};
export type Hand = "open" | "fist" | "grip" | "flat" | "point" | "none";
export type Arm = { to: P; bend?: 1 | -1; hand?: Hand; turn?: number; behind?: boolean; thumb?: 1 | -1 };
export type Face = { smile: number; open: number; eyes: number; brow: number; gaze?: P };
export type Pose = {
  l: Arm; r: Arm; face: Face;
  /** Which way the head looks (-1 left to 1 right), its tilt in radians and how far it is thrown back (-1 down to 1 up). */
  turn?: number; tilt?: number; nod?: number;
  /** Lean of the body in radians, and how far the shoulders are turned away from the picture (0 to 1). */
  lean?: number; twist?: number;
  /** Feet, or nothing for a figure cut off by the frame. */
  feet?: readonly [P, P]; knees?: readonly [1 | -1, 1 | -1];
  /** Walking towards the lens: how far each knee is brought forward, 0 to 1. The leg then shortens instead of bowing out. */
  step?: readonly [number, number];
  /** Nothing below the waist, for someone standing in or behind something. */
  cut?: boolean;
  back?: boolean;
};
export type Light = { side: 1 | -1; key: string; shade: string; rim: string; depth: number; rimAmount: number };
export const NIGHT: Light = { side: -1, key: "#fff0d2", shade: "#0b1030", rim: "#a9d4ff", depth: 0.5, rimAmount: 0.75 };

export const FACES = {
  calm: { smile: 0.25, open: 0, eyes: 0.9, brow: 0 },
  smile: { smile: 0.85, open: 0.16, eyes: 0.72, brow: 0.2 },
  beam: { smile: 1, open: 0.38, eyes: 0.55, brow: 0.35 },
  roar: { smile: 0.75, open: 1, eyes: 0.4, brow: 0.5 },
  shout: { smile: 0.35, open: 0.9, eyes: 0.8, brow: 0.7 },
  laugh: { smile: 1, open: 0.7, eyes: 0.08, brow: 0.45 },
  awe: { smile: 0.15, open: 0.62, eyes: 1.12, brow: 0.95 },
  talk: { smile: 0.55, open: 0.3, eyes: 0.88, brow: 0.2 },
  tight: { smile: -0.35, open: 0, eyes: 0.8, brow: -0.6 },
  gutted: { smile: -0.75, open: 0.1, eyes: 0.62, brow: 0.75 },
  effort: { smile: 0.05, open: 0.28, eyes: 0.55, brow: -0.75 },
} as const satisfies Record<string, Face>;
export type FaceName = keyof typeof FACES;
export const blendFace = (a: Face, b: Face, t: number): Face => ({ smile: lerp(a.smile, b.smile, t), open: lerp(a.open, b.open, t), eyes: lerp(a.eyes, b.eyes, t), brow: lerp(a.brow, b.brow, t), gaze: b.gaze ?? a.gaze ?? [0, 0] });

const paths = new Map<string, Path2D>();
/** A path kept after its first use. */
const path = (d: string): Path2D => { let p = paths.get(d); if (!p) { if (paths.size > 900) paths.clear(); paths.set(d, p = new Path2D(d)); } return p; };
const f1 = (v: number) => v.toFixed(1);

/** Fills the part of the current clip that lies outside a copy of `shape` slid by (dx, dy): a rim of light, or a core shadow. */
function edge(g: Ctx, shape: Path2D, dx: number, dy: number, fill: string, box: readonly [number, number, number, number]): void {
  const p = new Path2D();
  p.rect(...box);
  p.addPath(shape, { a: 1, b: 0, c: 0, d: 1, e: dx, f: dy });
  g.fillStyle = fill;
  g.fill(p, "evenodd");
}

/** A tapered, rounded length of arm or leg, lit across its width. */
export function limb(g: Ctx, a: P, b: P, ra: number, rb: number, colour: string, L: Light, dim = 0): void {
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(an), ny = Math.cos(an), toLight = nx * L.side - ny * 0.8 > 0 ? 1 : -1;
  const c = g.createLinearGradient(a[0] + nx * ra * toLight, a[1] + ny * ra * toLight, a[0] - nx * ra * toLight, a[1] - ny * ra * toLight);
  const base = dim ? mix(colour, L.shade, dim) : colour;
  c.addColorStop(0, mix(base, L.key, 0.26)); c.addColorStop(0.42, base); c.addColorStop(1, mix(base, L.shade, L.depth));
  g.fillStyle = c;
  g.beginPath(); g.arc(a[0], a[1], ra, an + Math.PI / 2, an - Math.PI / 2); g.arc(b[0], b[1], rb, an - Math.PI / 2, an + Math.PI / 2); g.closePath(); g.fill();
}
const along = (a: P, b: P, t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** The middle joint of a two-part limb. A target out of reach is brought back along the same line. */
export function reach(from: P, to: P, upperIn: number, lowerIn: number, bend: number, flat = 0.84): { joint: P; end: P } {
  const dx = to[0] - from[0], dy = to[1] - from[1], raw = Math.hypot(dx, dy) || 0.001;
  // A limb bent towards the camera looks shorter: the closer the hand, the shorter both parts are drawn.
  const short = clamp(raw / ((upperIn + lowerIn) * flat), 0.62, 1), upper = upperIn * short, lower = lowerIn * short, far = Math.min(raw, (upper + lower) * 0.996), near = Math.max(far, Math.abs(upper - lower) + 2);
  const ux = dx / raw, uy = dy / raw, k = (upper * upper - lower * lower + near * near) / (2 * near), h = Math.sqrt(Math.max(0, upper * upper - k * k)) * bend;
  return { joint: [from[0] + ux * k - uy * h, from[1] + uy * k + ux * h], end: [from[0] + ux * near, from[1] + uy * near] };
}

export function drawHand(g: Ctx, at: P, angle: number, kind: Hand, thumb: 1 | -1, skin: string, L: Light, size = 1, glove: string | null = null): void {
  if (kind === "none") return;
  const base = glove ?? skin, dark = mix(base, glove ? L.shade : mix(skin, "#5a1a14", 0.6), glove ? 0.4 : 0.5), light = mix(base, L.key, 0.24);
  g.save();
  g.translate(at[0], at[1]); g.rotate(angle); g.scale(size, size * thumb);
  g.lineCap = "round"; g.lineJoin = "round";
  const finger = (x: number, y: number, a: number, long: number, wide: number) => {
    const ex = x + Math.cos(a) * long, ey = y + Math.sin(a) * long;
    for (const [w, c] of [[wide + 2.6, dark], [wide, base]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); }
    g.strokeStyle = rgba(light, 0.7); g.lineWidth = wide * 0.35; g.beginPath(); g.moveTo(x + 2, y - wide * 0.18); g.lineTo(ex, ey - wide * 0.18); g.stroke();
  };
  const palm = (long: number, wide: number) => { g.fillStyle = dark; g.beginPath(); g.roundRect(-9, -wide / 2 - 1.3, long + 10.3, wide + 2.6, 13); g.fill(); g.fillStyle = base; g.beginPath(); g.roundRect(-8, -wide / 2, long + 8, wide, 12); g.fill(); };
  if (kind === "open" || kind === "flat") {
    const spread = kind === "open" ? 0.17 : 0.03;
    [29, 35, 33, 25].forEach((long, i) => finger(27, -12.6 + i * 8.5, (i - 1.4) * spread, long, 8.6));
    palm(33, 35);
    finger(5, -12, kind === "open" ? -0.95 : -0.5, 27, 10);
    g.strokeStyle = rgba(dark, 0.5); g.lineWidth = 1.6; g.beginPath(); g.moveTo(10, -13); g.quadraticCurveTo(17, -2, 9, 12); g.moveTo(25, -13); g.quadraticCurveTo(20, 0, 25, 13); g.stroke();
  } else {
    if (kind === "point") finger(24, -10, 0, 38, 9.4);
    palm(27, 36);
    for (let i = kind === "point" ? 1 : 0; i < 4; i += 1) { g.fillStyle = dark; g.beginPath(); g.roundRect(10, -18.6 + i * 9.2, 21, 9.6, 4.6); g.fill(); g.fillStyle = i ? base : light; g.beginPath(); g.roundRect(10.6, -17.8 + i * 9.2, 19.4, 8, 4); g.fill(); }
    finger(3, -13, 0.62, 19, 9.6);
  }
  if (glove) { g.fillStyle = dark; g.beginPath(); g.roundRect(-20, -17, 13, 34, 5); g.fill(); }
  g.restore();
}

/* Hair: [behind the head, over the forehead]. Drawn about the middle of the head, chin at 50 and crown at -52. */
const HAIR: Record<HairStyle, readonly [string | null, string | null]> = {
  crop: [null, "M-34 -3C-38 -20 -37 -46 -20 -56C-8 -62 12 -62 22 -55C37 -45 38 -20 34 -3L30.5 -7C31 -20 28 -29 21 -33C8 -37 -9 -37 -21 -33C-28 -29 -31 -20 -30.5 -7Z"],
  part: [null, "M-34.5 -1C-40 -26 -36 -52 -14 -61C6 -68 34 -60 37 -36C38 -24 36 -10 34 -1L30.5 -7C31 -18 29 -26 23 -31C6 -26 -10 -31 -18 -42C-20 -32 -30 -28 -30.5 -7Z"],
  curls: [null, "M-34 0C-42 -6 -43 -17 -38 -24C-44 -34 -37 -46 -28 -47C-27 -59 -14 -64 -5 -58C2 -67 18 -65 22 -55C33 -57 42 -46 37 -35C44 -28 43 -15 36 -9C38 -5 37 0 34 1L30.5 -9C30 -18 25 -21 22 -28C15 -25 11 -32 5 -29C-1 -26 -6 -33 -12 -28C-19 -31 -23 -23 -27 -20C-30 -15 -30 -11 -30.5 -7Z"],
  fringe: [null, "M-35 3C-42 -26 -36 -60 -2 -62C32 -62 42 -28 35 3L30.5 -8C30 -16 28 -20 25 -25L17 -16L11 -26L2 -15L-5 -26L-14 -15L-19 -25C-26 -22 -29 -16 -30.5 -6Z"],
  bald: [null, null],
  tied: ["M-11 -66C-11 -82 12 -82 12 -66C12 -56 -11 -56 -11 -66Z", "M-34 -2C-39 -26 -34 -58 0 -61C34 -58 39 -26 34 -2L30.5 -7C31 -22 25 -34 0 -37C-25 -34 -31 -22 -30.5 -7Z"],
  afro: ["M0 -84C34 -86 60 -62 58 -30C58 -6 44 10 34 12H-34C-44 10 -58 -6 -58 -30C-60 -62 -34 -86 0 -84Z", "M-36 4C-52 -4 -56 -34 -44 -54C-30 -74 30 -74 44 -54C56 -34 52 -4 36 4L31 -8C32 -20 26 -30 18 -33C6 -36 -8 -36 -19 -33C-27 -30 -32 -20 -31 -8Z"],
  long: ["M0 -64C36 -64 46 -34 45 0C46 34 54 62 50 96C36 106 24 102 20 92H-20C-24 102 -36 106 -50 96C-54 62 -46 34 -45 0C-46 -34 -36 -64 0 -64Z", "M-2 -44C-10 -30 -26 -26 -31 -4C-33 10 -34 22 -38 34C-46 10 -46 -22 -36 -44C-26 -62 -10 -65 0 -64C12 -65 28 -60 37 -44C46 -22 46 10 38 34C34 22 33 10 31 -4C26 -26 8 -30 -2 -44Z"],
  waves: ["M4 -66C42 -66 50 -34 47 -6C58 12 46 30 56 50C62 72 48 98 34 94C26 98 18 90 20 80H-20C-18 92 -28 100 -36 94C-52 98 -60 70 -52 52C-60 30 -46 12 -48 -6C-50 -36 -36 -66 4 -66Z", "M14 -46C2 -30 -24 -30 -30.5 -6C-33 8 -31 22 -40 38C-52 20 -46 -8 -44 -22C-42 -50 -22 -68 6 -67C36 -66 48 -42 45 -16C44 0 52 18 42 36C34 24 34 8 31 -6C30 -22 24 -34 14 -46Z"],
  pony: ["M8 -60C40 -72 66 -46 58 -6C54 22 62 44 46 66C40 44 44 18 40 -4C38 -26 26 -42 8 -48Z", "M-34 -1C-40 -28 -32 -60 2 -62C34 -60 40 -28 34 -1L31 -8C31 -24 22 -36 4 -38C-18 -37 -30 -26 -31 -8Z"],
  bob: ["M0 -65C38 -65 48 -34 46 -2C47 16 47 28 42 40C30 44 -30 44 -42 40C-47 28 -47 16 -46 -2C-48 -34 -38 -65 0 -65Z", "M-10 -46C-14 -30 -28 -24 -30.5 -4C-31 12 -30 24 -34 40C-44 38 -47 16 -45 -8C-44 -42 -30 -66 2 -66C36 -65 46 -38 45 -8C46 16 44 38 34 40C30 24 31 12 30.5 -4C28 -26 8 -28 -10 -46Z"],
  bun: ["M-17 -70C-18 -92 18 -94 19 -70C19 -56 -17 -56 -17 -70Z", "M-34 0C-41 -28 -32 -60 0 -62C32 -60 41 -28 34 0L31 -8C32 -26 18 -36 0 -40C-18 -36 -32 -26 -31 -8Z"],
  ringlets: ["M0 -78C26 -84 46 -68 52 -48C66 -36 64 -14 58 -2C68 14 62 34 52 42C52 60 36 68 26 60H-26C-36 68 -52 60 -52 42C-62 34 -68 14 -58 -2C-64 -14 -66 -36 -52 -48C-46 -68 -26 -84 0 -78Z", "M-6 -44C-14 -36 -20 -34 -26 -24C-31 -12 -28 6 -38 20C-52 14 -50 -8 -48 -20C-54 -40 -38 -62 -22 -64C-8 -76 18 -74 26 -64C44 -58 54 -38 48 -20C52 -6 50 14 38 20C28 6 32 -10 26 -24C16 -28 6 -32 -6 -44Z"],
  braids: ["M0 -62C36 -62 44 -34 42 -4L52 70C50 92 38 92 37 72L30 20H-30L-37 72C-38 92 -50 92 -52 70L-42 -4C-44 -34 -36 -62 0 -62Z", "M0 -46C-6 -34 -28 -30 -31 -4C-32 4 -34 10 -37 16C-44 -6 -44 -30 -34 -46C-24 -62 -10 -63 0 -62C10 -63 24 -62 34 -46C44 -30 44 -6 37 16C34 10 32 4 31 -4C28 -30 6 -34 0 -46Z"],
  scarf: ["M0 -70C44 -70 56 -34 52 6C50 34 60 60 66 84H-66C-60 60 -50 34 -52 6C-56 -34 -44 -70 0 -70Z", "M0 -68C40 -68 50 -36 47 0C46 34 26 60 4 66H-4C-26 60 -46 34 -47 0C-50 -36 -40 -68 0 -68ZM0 -40C-22 -40 -30 -24 -30 -2C-30 24 -20 46 0 51C20 46 30 24 30 -2C30 -24 22 -40 0 -40Z"],
};
/** Where the light catches each kind of hair. */
const SHINE: Partial<Record<HairStyle, string>> = {
  part: "M-24 -50C-8 -60 14 -58 28 -44M-20 -46C-4 -40 14 -38 28 -36M-28 -40C-30 -30 -31 -22 -32 -14", crop: "M-24 -48C-10 -56 10 -56 24 -47M-27 -40C-12 -46 12 -46 27 -39",
  fringe: "M-24 -46C-10 -56 12 -56 26 -44M-18 -36C-12 -44 4 -46 12 -36M8 -38C16 -44 24 -38 28 -28", tied: "M-26 -40C-14 -54 12 -55 25 -41M-18 -40C-8 -48 8 -48 18 -40", pony: "M-26 -38C-14 -54 12 -56 28 -40M-14 -42C-4 -50 12 -50 22 -41",
  long: "M-8 -56C-26 -52 -38 -30 -39 0M8 -56C26 -52 38 -30 39 0M-14 -48C-28 -40 -34 -22 -35 -4M14 -48C28 -40 34 -22 35 -4", waves: "M10 -58C-16 -60 -38 -42 -41 -8M4 -48C-18 -48 -34 -32 -37 -8M22 -54C36 -46 42 -28 40 -6",
  bob: "M-6 -58C-26 -54 -38 -32 -39 6M4 -56C26 -54 38 -30 39 4M-12 -48C-28 -40 -34 -22 -35 0", bun: "M-26 -40C-16 -54 14 -55 27 -39M-10 -78C-4 -84 6 -84 11 -77", braids: "M-6 -54C-24 -50 -36 -30 -37 -4M6 -54C24 -50 36 -30 37 -4M-12 -48C-26 -40 -33 -24 -34 -8M12 -48C26 -40 33 -24 34 -8",
  ringlets: "M-40 -42q8 -12 16 -4q-2 12 8 6M-8 -62q12 -8 16 4q0 10 12 4M30 -48q14 -2 10 10q-8 8 4 12M-50 -22q-6 12 6 14q10 6 -2 14M44 -14q10 8 0 16q-10 6 2 14M-34 -30q10 -10 14 2M4 -50q10 -2 10 8M22 -34q12 0 8 12",
  curls: "M-32 -36q4 -12 14 -8M-14 -50q8 -10 16 0M8 -52q12 -6 16 6M28 -40q10 4 4 14M-24 -30q6 -8 12 0M0 -38q8 -6 12 2M20 -30q8 0 8 8",
  afro: "M-46 -38q4 -12 14 -10M-26 -66q8 -8 16 0M6 -72q12 -4 16 6M34 -56q12 4 8 14M-48 -14q-2 10 8 12M44 -18q8 6 0 16M-20 -48q8 -8 14 0M10 -50q10 -4 12 6",
  scarf: "M-10 -56C-30 -50 -40 -28 -40 0M-40 22C-34 44 -20 58 -4 62",
};

/** Hair that falls behind the shoulders, so it is painted before the body. */
const LONG = new Set<HairStyle>(["long", "waves", "ringlets", "braids", "scarf"]);

const outline = (k: number, jaw: number, woman: boolean): Path2D => {
  const c = k * 8, j = (woman ? 24.5 : 28) * jaw, chin = woman ? 6 : 9, low = woman ? 48.5 : 50.5, near = Math.max(0, k) * 6, far = Math.min(0, k) * 6;
  return path(`M-33.5 -16C-35 0 ${f1(-32.5 + near * 0.4)} 14 ${f1(-j + near)} 27C${f1(-j + 4 + near)} 36 ${f1(c - chin - 6)} ${f1(low - 3)} ${f1(c - chin)} ${f1(low - 1)}Q${f1(c)} ${f1(low + 1.6)} ${f1(c + chin)} ${f1(low - 1)}C${f1(c + chin + 6)} ${f1(low - 3)} ${f1(j - 4 + far)} 36 ${f1(j + far)} 27C${f1(32.5 + far * 0.4)} 14 35 0 33.5 -16C33.5 -42 19 -53 0 -53C-19 -53 -33.5 -42 -33.5 -16Z`);
};

function drawHead(g: Ctx, o: Look, face: Face, turnIn: number, L: Light, s: number, back: boolean): void {
  const turn = clamp(turnIn, -1, 1), yaw = turn * 0.72, k = Math.sin(yaw), fine = s > 0.34, close = s > 0.8;
  const { skin } = o, warm = mix(skin, "#6e1f16", 0.42), dark = mix(warm, L.shade, 0.42), light = mix(skin, L.key, 0.36), soft = mix(skin, warm, 0.5);
  const hair = o.hair, hairLight = mix(hair, L.key, 0.3), hairDark = mix(hair, L.shade, 0.55);
  /** Where a point on the front of the face goes as the head turns. */
  const X = (x0: number, r = 36) => r * Math.sin(Math.asin(clamp(x0 / r, -1, 1)) + yaw), W = (x0: number) => clamp(Math.cos(Math.asin(clamp(x0 / 36, -1, 1)) + yaw) / Math.cos(Math.asin(clamp(x0 / 36, -1, 1))), 0.25, 1.15);
  const style = HAIR[o.style], paintHair = (d: string, behind: boolean) => {
    const p = path(d), c = g.createLinearGradient(L.side * 46, -60, -L.side * 46, 30);
    c.addColorStop(0, behind ? hair : hairLight); c.addColorStop(0.4, behind ? mix(hair, hairDark, 0.4) : hair); c.addColorStop(1, hairDark);
    g.fillStyle = c; g.fill(p, "evenodd");
  };
  const hatted = o.hat !== "none" && o.style !== "scarf";
  g.save();
  g.translate(-k * 3, 0);
  if (style[0] && !(LONG.has(o.style) && !back) && !(hatted && (o.style === "bun" || o.style === "tied" || o.style === "afro"))) paintHair(style[0], true);
  g.restore();
  if (back) {
    // The back of a head: hair or a bare scalp all the way round.
    g.fillStyle = skin; g.beginPath(); g.ellipse(-34, 2, 6, 10, 0, 0, TAU); g.ellipse(34, 2, 6, 10, 0, 0, TAU); g.fill();
    paintHair("M-34 -8C-36 -46 -20 -61 0 -61C20 -61 36 -46 34 -8C34 14 26 32 16 38H-16C-26 32 -34 14 -34 -8Z", false);
    if (hatted) drawHat(g, o, L, 0, true, fine);
    return;
  }
  const ear = (side: 1 | -1) => {
    const a = side * 1.42 + yaw;
    if (o.style === "long" || o.style === "bob" || o.style === "ringlets" || o.style === "waves" || o.style === "scarf") return;
    const x = 36 * Math.sin(a), w = 5 + 5 * Math.abs(Math.cos(a));
    g.fillStyle = side === L.side ? soft : dark; g.beginPath(); g.ellipse(x, 1, w, 11, side * 0.12, 0, TAU); g.fill();
    if (fine) { g.fillStyle = rgba(dark, 0.7); g.beginPath(); g.ellipse(x + side * 0.6, 1, w * 0.45, 6, side * 0.12, 0, TAU); g.fill(); }
    if (o.earrings && fine) { g.fillStyle = "#f6dc8c"; g.beginPath(); g.arc(x, 13.5, 2.4, 0, TAU); g.fill(); }
  };
  const nearSide: 1 | -1 = turn >= 0 ? -1 : 1;
  ear(-nearSide as 1 | -1);
  if (Math.abs(turn) < 0.35) ear(nearSide);

  const shape = outline(Math.round(k * 12) / 12, o.jaw, o.woman), box = [-60, -80, 120, 150] as const;
  const skinFill = g.createRadialGradient(L.side * 14 + k * 8, -10, 6, L.side * 4, 0, 66);
  skinFill.addColorStop(0, light); skinFill.addColorStop(0.45, skin); skinFill.addColorStop(1, soft);
  g.fillStyle = skinFill; g.fill(shape);
  g.save();
  g.clip(shape);
  // The side of the face away from the light, in two soft steps, then the rim of a floodlight behind.
  edge(g, shape, L.side * 15, -5, rgba(warm, 0.24), box);
  edge(g, shape, L.side * 8, -4, rgba(dark, 0.3), box);
  if (fine) {
    g.fillStyle = rgba(dark, 0.18); g.beginPath(); g.ellipse(X(0), 41, 15, 5, 0, 0, TAU); g.fill();
    for (const e of [-1, 1]) { g.fillStyle = rgba(dark, 0.2); g.beginPath(); g.ellipse(X(e * 15), -5, 11 * W(e * 15), 7.5, 0, 0, TAU); g.fill(); }
    // Warmth in the cheeks, higher when smiling.
    for (const e of [-1, 1]) { const x = X(e * 20), y = 12 - face.smile * 2, c = g.createRadialGradient(x, y, 0, x, y, 12); c.addColorStop(0, rgba(mix(skin, "#d2352c", 0.55), 0.3 + (o.woman ? 0.1 : 0))); c.addColorStop(1, rgba(skin, 0)); g.fillStyle = c; g.fillRect(x - 12, y - 12, 24, 24); }
  }
  if (o.beard > 0) {
    const m = X(0), lip = 21 - face.open * 1, jaw = face.open * 5;
    // Fair hair over dark skin is dyed: the beard keeps its own dark colour, or it reads as a mask.
    const light = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0), fair = light(o.hair) > light(o.skin) && o.age < 0.6;
    g.fillStyle = rgba(fair ? mix("#23160f", o.skin, 0.12) : hair, o.beard === 1 ? 0.24 : o.beard === 2 ? 0.8 : 0.95);
    g.fill(path(`M-40 -4C-34 2 -30 16 ${f1(m - 19)} ${f1(lip - 3)}C${f1(m - 13)} ${f1(lip - 7)} ${f1(m - 5)} ${f1(lip - 4)} ${f1(m)} ${f1(lip - 3)}C${f1(m + 5)} ${f1(lip - 4)} ${f1(m + 13)} ${f1(lip - 7)} ${f1(m + 19)} ${f1(lip - 3)}C30 16 34 2 40 -4V${f1(62 + jaw)}H-40Z`));
  } else if (o.moustache) { const m = X(0); g.fillStyle = rgba(hair, 0.9); g.fill(path(`M${f1(m)} 18C${f1(m + 6)} 15 ${f1(m + 13)} 18 ${f1(m + 17)} 26C${f1(m + 9)} 24 ${f1(m + 4)} 23 ${f1(m)} 23C${f1(m - 4)} 23 ${f1(m - 9)} 24 ${f1(m - 17)} 26C${f1(m - 13)} 18 ${f1(m - 6)} 15 ${f1(m)} 18Z`)); }
  if (o.paint && fine) for (const e of [-1, 1]) { const x = X(e * 21), w = 8 * W(e * 21); o.paint.forEach((c, i) => { g.strokeStyle = rgba(c, 0.92); g.lineCap = "round"; g.lineWidth = 4.2; g.beginPath(); g.moveTo(x - w, 9 + i * 5.4); g.lineTo(x + w, 8 + i * 5.4 - 1.4); g.stroke(); }); }
  if (L.rimAmount > 0) edge(g, shape, L.side * 2.6, 1.5, rgba(L.rim, 0.5 * L.rimAmount), box);
  g.restore();

  // Eyes.
  const gaze = face.gaze ?? [0, 0], ink = mix(hairDark, "#120a08", 0.7);
  for (const e of [-1, 1] as const) {
    const x = X(e * 15.4), w = 7.6 * W(e * 15.4), y = -1.5, open = face.eyes;
    if (w < 1.8) continue;
    g.save(); g.translate(x, y); g.scale(w / 7.6, 1);
    if (!fine) {
      g.fillStyle = "#faf5ee"; g.beginPath(); g.ellipse(0, 0, 6.4, 4 * clamp(open, 0.25, 1), 0, 0, TAU); g.fill();
      g.fillStyle = "#1c120e"; g.beginPath(); g.arc(0, 0, 3.4 * clamp(open + 0.2, 0.5, 1), 0, TAU); g.fill();
    } else if (open < 0.2) {
      g.strokeStyle = ink; g.lineCap = "round"; g.lineWidth = o.woman ? 3 : 2.5;
      g.beginPath(); g.moveTo(-7.4, 2); g.quadraticCurveTo(0, face.smile > 0.3 ? -6 : 6, 7.4, 2); if (o.woman) g.lineTo(e * 9.6, e > 0 ? -0.6 : 2); g.stroke();
    } else {
      const top = 6.3 * open, low = (4.6 - 2.4 * clamp(face.smile)) * Math.min(1, open + 0.12);
      const eye = path(`M-7.6 ${e < 0 ? -0.4 : 0.8}C-4 ${f1(-top * 1.25)} 4 ${f1(-top * 1.25)} 7.6 ${e < 0 ? 0.8 : -0.4}C4 ${f1(low * 1.25)} -4 ${f1(low * 1.25)} -7.6 ${e < 0 ? -0.4 : 0.8}Z`);
      g.fillStyle = "#fbf7f1"; g.fill(eye);
      g.save(); g.clip(eye);
      const ix = clamp(gaze[0] + turn * 0.6, -1, 1) * 3, iy = clamp(gaze[1], -1, 1) * 2.4 - 0.4;
      g.fillStyle = mix(o.eye, "#0a0605", 0.45); g.beginPath(); g.arc(ix, iy, 4.7, 0, TAU); g.fill();
      g.fillStyle = o.eye; g.beginPath(); g.arc(ix, iy + 0.5, 3.7, 0, TAU); g.fill();
      g.fillStyle = "#0b0706"; g.beginPath(); g.arc(ix, iy, 2.1, 0, TAU); g.fill();
      g.fillStyle = "rgba(40,16,20,0.26)"; g.fillRect(-9, -top * 1.3, 18, top * 0.55);
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ix + L.side * 1.5, iy - 1.6, 1.25, 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = ink; g.lineCap = "round"; g.lineWidth = o.woman ? 2.7 : 1.9;
      g.beginPath(); g.moveTo(-7.8, e < 0 ? -0.6 : 0.8); g.bezierCurveTo(-4, -top * 1.3, 4, -top * 1.3, 7.8, e < 0 ? 0.8 : -0.6); g.stroke();
      if (o.woman) { g.lineWidth = 2; g.beginPath(); g.moveTo(e * 7, -1); g.lineTo(e * 10.4, -4.2); g.moveTo(e * 5.4, -top * 0.75); g.lineTo(e * 8.2, -top * 0.75 - 2.8); g.stroke(); }
      g.strokeStyle = rgba(dark, 0.55); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-7, -top * 0.9 - 2.4); g.quadraticCurveTo(0, -top * 1.1 - 4.2, 7, -top * 0.9 - 2.2); g.stroke();
      g.strokeStyle = rgba(dark, 0.4); g.beginPath(); g.moveTo(-6, low + 1.6); g.quadraticCurveTo(0, low + 3 - face.smile, 6, low + 1.4); g.stroke();
      if (close && o.age > 0.5) { g.lineWidth = 1; g.beginPath(); for (const d of [-2, 1, 4]) { g.moveTo(e * 10.5, d * 0.6); g.lineTo(e * 14, d * 1.3); } g.stroke(); }
    }
    g.restore();
    // Brow.
    const by = -13.5 - face.brow * 4.6 - (o.woman ? 1 : 0), inner = x - e * w * 1.05, outer = x + e * w * 1.28, dip = face.brow < 0 ? -face.brow * 4.5 : face.smile < -0.4 ? -4 : 0;
    g.strokeStyle = mix(hair === "#f2d9a0" ? "#a5803e" : hair, "#1a100c", 0.25); g.lineCap = "round"; g.lineWidth = fine ? (o.woman ? 2.8 : 4.3) : 4.4;
    g.beginPath(); g.moveTo(inner, by + dip + 1); g.quadraticCurveTo(lerp(inner, outer, 0.55), by - 4, outer, by + 2.4); g.stroke();
  }

  // Nose: a lit bridge, a shaded side and two nostrils.
  const nx = 42 * Math.sin(yaw), side = turn === 0 ? -L.side : turn > 0 ? 1 : -1;
  if (fine) {
    g.strokeStyle = rgba(dark, 0.42); g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(X(side * 5), -4); g.quadraticCurveTo(nx + side * 3.6, 6, nx + side * 7.2, 14); g.quadraticCurveTo(nx + side * 7.4, 18.4, nx + side * 3, 18); g.stroke();
    g.fillStyle = rgba(dark, 0.34); g.beginPath(); g.moveTo(nx - 7, 16.4); g.quadraticCurveTo(nx, 21.6, nx + 7, 16.4); g.quadraticCurveTo(nx, 18.6, nx - 7, 16.4); g.fill();
    g.fillStyle = rgba(mix(dark, "#200808", 0.5), 0.8); for (const e of [-1, 1]) { g.beginPath(); g.ellipse(nx + e * 3.5, 16.8, 1.9, 1.2, e * 0.4, 0, TAU); g.fill(); }
    g.strokeStyle = rgba(light, 0.75); g.lineWidth = 2.6; g.beginPath(); g.moveTo(X(0) * 0.75 - side * 0.8, -3); g.lineTo(nx - side * 1.2, 11); g.stroke();
    g.fillStyle = rgba("#ffffff", 0.35); g.beginPath(); g.ellipse(nx - side * 1.4, 12.4, 2, 1.6, 0, 0, TAU); g.fill();
  } else { g.fillStyle = rgba(dark, 0.5); g.beginPath(); g.ellipse(nx, 14.5, 4.6, 3, 0, 0, TAU); g.fill(); }

  // Mouth.
  const sm = face.smile, op = clamp(face.open), half = 10.5 + 6 * clamp(sm) - op * (sm > 0.5 ? 0 : 3), lx = X(-half), rx = X(half), mx = X(0, 38), my = 28.5;
  const cy = my - 4.4 * sm, up = my - 1 + sm * 2.4 - op * 2.6, dn = my + 3 + sm * 3 + op * 19, lipC = o.lips ?? (o.woman ? mix(skin, "#b0303c", 0.62) : mix(warm, "#8c2f2c", 0.25));
  if (op > 0.07) {
    const mouth = path(`M${f1(lx)} ${f1(cy)}Q${f1(mx)} ${f1(up * 2 - cy)} ${f1(rx)} ${f1(cy)}C${f1(rx - 1)} ${f1(lerp(cy, dn, 0.72))} ${f1(mx + half * 0.55)} ${f1(dn)} ${f1(mx)} ${f1(dn)}C${f1(mx - half * 0.55)} ${f1(dn)} ${f1(lx + 1)} ${f1(lerp(cy, dn, 0.72))} ${f1(lx)} ${f1(cy)}Z`);
    g.fillStyle = "#3b0b10"; g.fill(mouth);
    g.save(); g.clip(mouth);
    if (op > 0.4) { g.fillStyle = "#c4545a"; g.beginPath(); g.ellipse(mx, dn + 1, half * 0.62, 7 * op, 0, 0, TAU); g.fill(); }
    g.fillStyle = "#fffaf2"; g.beginPath(); g.moveTo(lx, cy - 3); g.quadraticCurveTo(mx, up * 2 - cy - 3, rx, cy - 3); g.lineTo(rx, cy + 1.5); g.quadraticCurveTo(mx, up * 2 - cy + 9 + op * 2, lx, cy + 1.5); g.fill();
    if (close) { g.strokeStyle = "rgba(120,90,80,0.22)"; g.lineWidth = 0.7; g.beginPath(); for (const e of [-0.6, -0.3, 0, 0.3, 0.6]) { g.moveTo(mx + e * half, my - 8); g.lineTo(mx + e * half, my + 6 + op * 2); } g.stroke(); }
    g.restore();
    if (fine) { g.strokeStyle = lipC; g.lineJoin = "round"; g.lineWidth = o.woman ? 3 : 1.9; g.stroke(mouth); if (o.woman) { g.lineWidth = 2; g.strokeStyle = rgba(mix(lipC, "#ffffff", 0.5), 0.7); g.beginPath(); g.moveTo(mx - 5, dn + 0.6); g.quadraticCurveTo(mx, dn + 1.6, mx + 5, dn + 0.6); g.stroke(); } }
  } else {
    if (fine) { g.fillStyle = rgba(lipC, o.woman ? 0.95 : 0.6); g.beginPath(); g.moveTo(lx + 1, cy); g.quadraticCurveTo(mx - 4, my - 4.6 + sm, mx, my - 3 + sm); g.quadraticCurveTo(mx + 4, my - 4.6 + sm, rx - 1, cy); g.quadraticCurveTo(mx, my + 8 + sm * 3, lx + 1, cy); g.fill(); }
    g.strokeStyle = mix(warm, "#1f0808", 0.55); g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); g.moveTo(lx, cy); g.quadraticCurveTo(mx, my * 2 - cy + sm * 1.6 - 1, rx, cy); g.stroke();
  }
  if (fine && sm > 0.3) { g.strokeStyle = rgba(dark, (o.woman ? 0.24 : 0.36) * sm + o.age * 0.12); g.lineWidth = 1.7; for (const e of [-1, 1]) { const cx = e < 0 ? lx : rx; g.beginPath(); g.moveTo(X(e * 9), 14); g.quadraticCurveTo(cx + e * 3.4, 18, cx + e * 3.6, cy + 4); g.stroke(); } }

  if (o.glasses && fine) { g.strokeStyle = "#1a1c22"; g.lineWidth = 2.2; for (const e of [-1, 1]) { g.beginPath(); g.roundRect(X(e * 15.4) - 10.5 * W(e * 15.4), -10, 21 * W(e * 15.4), 17, 6); g.fillStyle = "rgba(190,220,255,0.14)"; g.fill(); g.stroke(); } g.beginPath(); g.moveTo(X(-5), -4); g.lineTo(X(5), -4); g.stroke(); }
  if (o.shades) { g.fillStyle = "#10141c"; g.beginPath(); for (const e of [-1, 1]) g.roundRect(X(e * 15) - 12 * W(e * 15), -10, 24 * W(e * 15), 15, 6); g.rect(X(-6), -8, X(6) - X(-6), 3); g.fill(); g.strokeStyle = "rgba(170,210,255,0.7)"; g.lineWidth = 2; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(X(e * 15) - 6, -6); g.lineTo(X(e * 15) + 1, -6); } g.stroke(); }

  g.save();
  g.translate(-k * 3.4, 0);
  if (hatted && !["long", "waves", "bob", "ringlets", "braids"].includes(o.style)) {
    if (o.style !== "bald") { g.fillStyle = hairDark; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(e * 34.6, -26); g.lineTo(e * 34.6, 0); g.lineTo(e * 30, -5); g.lineTo(e * 29, -26); g.fill(); } }
  } else if (style[1]) {
    paintHair(style[1], false);
    const shine = SHINE[o.style];
    if (fine && shine) { g.strokeStyle = rgba(hairLight, 0.5); g.lineWidth = 2; g.lineCap = "round"; g.stroke(path(shine)); g.strokeStyle = rgba(hairDark, 0.45); g.lineWidth = 1.4; g.save(); g.translate(0, 4); g.stroke(path(shine)); g.restore(); }
  } else if (o.style === "bald" && fine) { g.fillStyle = "rgba(255,255,255,0.28)"; g.beginPath(); g.ellipse(L.side * 11, -40, 11, 5, L.side * 0.4, 0, TAU); g.fill(); }
  g.restore();
  if (hatted) drawHat(g, o, L, k, false, fine);
  if (Math.abs(turn) >= 0.35 && !hatted) ear(nearSide);
}

export function drawHat(g: Ctx, o: Look, L: Light, k: number, back: boolean, fine: boolean): void {
  const [a, b] = o.hatColours, lit = mix(a, L.key, 0.24), dark = mix(a, L.shade, 0.5);
  const c = g.createLinearGradient(L.side * 40, -60, -L.side * 40, -10);
  c.addColorStop(0, lit); c.addColorStop(0.45, a); c.addColorStop(1, dark);
  g.fillStyle = c;
  const shift = k * 8;
  if (o.hat === "beanie") {
    g.fill(path("M-37 -18C-40 -56 -22 -72 0 -72C22 -72 40 -56 37 -18Z"));
    g.fillStyle = b; g.beginPath(); g.roundRect(-39, -30, 78, 15, 6); g.fill();
    g.strokeStyle = rgba(L.shade, 0.25); g.lineWidth = 1.6; g.beginPath(); for (let x = -32; x < 36; x += 8) { g.moveTo(x, -29); g.lineTo(x, -16); } g.stroke();
    g.fillStyle = b; g.beginPath(); g.arc(0, -75, 10, 0, TAU); g.fill();
  } else if (o.hat === "cap" || o.hat === "police") {
    g.fill(path("M-36 -20C-38 -52 -22 -66 0 -66C22 -66 38 -52 36 -20C20 -27 -20 -27 -36 -20Z"));
    if (fine) { g.strokeStyle = rgba(L.shade, 0.3); g.lineWidth = 1.4; g.stroke(path("M0 -66V-26M-20 -60C-24 -48 -25 -36 -24 -26M20 -60C24 -48 25 -36 24 -26")); }
    if (back) return;
    g.fillStyle = "rgba(8,6,20,0.3)"; g.fill(path(`M-33 -20C-16 -27 16 -27 33 -20L${f1(31 + shift)} -9C14 -15 -14 -15 ${f1(-31 + shift)} -9Z`));
    g.fillStyle = b; g.fill(path(`M-34 -23C-16 -31 16 -31 34 -23C${f1(40 + shift * 1.4)} -18 ${f1(34 + shift * 2)} -13 ${f1(26 + shift * 2)} -14C${f1(12 + shift * 2)} -18 ${f1(-12 + shift * 2)} -18 ${f1(-26 + shift * 2)} -14C${f1(-34 + shift * 2)} -13 ${f1(-40 + shift * 1.4)} -18 -34 -23Z`));
    g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 1.4; g.stroke(path(`M-30 -24.5C-14 -30 14 -30 30 -24.5`));
    if (fine) { g.fillStyle = b; g.beginPath(); g.moveTo(shift - 7, -50); g.lineTo(shift + 7, -50); g.lineTo(shift + 6, -40); g.quadraticCurveTo(shift, -34, shift - 6, -40); g.closePath(); g.fill(); }
  } else if (o.hat === "sunhat") {
    g.fill(path("M-33 -24C-34 -56 -20 -66 0 -66C20 -66 34 -56 33 -24Z"));
    g.fillStyle = b; g.fill(path("M-34 -34C-14 -40 14 -40 34 -34V-25C14 -31 -14 -31 -34 -25Z"));
    if (!back) { g.fillStyle = "rgba(8,6,20,0.3)"; g.fill(path("M-33 -20C-14 -25 14 -25 33 -20L31 -6C14 -13 -14 -13 -31 -6Z")); }
    g.fillStyle = c; g.fill(path("M-60 -14C-56 -28 -24 -32 0 -32C24 -32 56 -28 60 -14C44 -23 20 -25 0 -25C-20 -25 -44 -23 -60 -14Z"));
    g.fillStyle = dark; g.fill(path("M-60 -14C-44 -23 -20 -25 0 -25C20 -25 44 -23 60 -14C42 -19 22 -21 0 -21C-22 -21 -42 -19 -60 -14Z"));
  } else if (o.hat === "helmet") {
    g.fill(path("M-40 -8C-44 -54 -24 -72 0 -72C24 -72 44 -54 40 -8L34 4H28L30 -20C14 -28 -14 -28 -30 -20L-28 4H-34Z"));
    if (fine) { g.strokeStyle = rgba(L.shade, 0.4); g.lineWidth = 2; g.stroke(path("M-14 -70C-18 -54 -18 -40 -17 -27M14 -70C18 -54 18 -40 17 -27M0 -72V-28")); g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.ellipse(L.side * 20, -54, 9, 5, L.side * 0.7, 0, TAU); g.fill(); }
    if (back) { g.fillStyle = c; g.fill(path("M-40 -12C-38 14 -28 24 0 26C28 24 38 14 40 -12Z")); return; }
    g.fillStyle = b; g.fill(path(`M-37 -21C-16 -31 16 -31 37 -21C${f1(42 + shift)} -14 ${f1(34 + shift * 2)} -10 ${f1(28 + shift * 2)} -12C12 -18 -12 -18 ${f1(-28 + shift * 2)} -12C${f1(-34 + shift * 2)} -10 ${f1(-42 + shift)} -14 -37 -21Z`));
    // The grille, open enough to see the face.
    for (const [w, colour] of [[3.4, "#4c5560"], [1.6, "#e8eef4"]] as const) { g.strokeStyle = colour; g.lineWidth = w; g.stroke(path(`M-36 14C-22 ${20} 22 ${20} 36 14M-35 26C-20 34 20 34 35 26M-31 38C-18 46 18 46 31 38M-37 2C-38 20 -36 32 -30 40M37 2C38 20 36 32 30 40`)); }
  }
}

function drawTorso(g: Ctx, o: Look, w: Wear, sw: number, long: number, L: Light, s: number, back: boolean, twist: number): void {
  const waist = (o.woman ? 47 : 60) * o.broad * (1 - twist * 0.2), hip = (o.woman ? 60 : 58) * o.broad * (1 - twist * 0.2), fine = s > 0.34;
  const d = `M-17 -14C-26 -4 -52 0 ${f1(-sw + 10)} 8C${f1(-sw - 3)} 14 ${f1(-sw - 2)} 40 ${f1(-sw + 12)} 72C${f1(-sw + 14)} 100 ${f1(-waist)} 124 ${f1(-waist)} ${f1(long * 0.72)}C${f1(-waist)} ${f1(long * 0.84)} ${f1(-hip)} ${f1(long * 0.9)} ${f1(-hip)} ${long + 8}H${f1(hip)}C${f1(hip)} ${f1(long * 0.9)} ${f1(waist)} ${f1(long * 0.84)} ${f1(waist)} ${f1(long * 0.72)}C${f1(waist)} 124 ${f1(sw - 14)} 100 ${f1(sw - 12)} 72C${f1(sw + 2)} 40 ${f1(sw + 3)} 14 ${f1(sw - 10)} 8C52 0 26 -4 17 -14C8 2 -8 2 -17 -14Z`;
  const body = path(d), box = [-160, -60, 320, long + 120] as const, main = w.main;
  const c = g.createLinearGradient(L.side * sw, 0, -L.side * sw, 0);
  c.addColorStop(0, mix(main, L.key, 0.22)); c.addColorStop(0.4, main); c.addColorStop(1, mix(main, L.shade, L.depth));
  g.fillStyle = c; g.fill(body);
  g.save(); g.clip(body);
  if (w.top === "kit" && w.kit) {
    g.save(); g.scale((sw * 2) / 140, (long + 12) / 212); g.translate(-120, -20);
    for (const [colour, alpha, p] of patternPaths(w.kit)) { g.globalAlpha = alpha; g.fillStyle = colour; g.fill(path(p)); }
    g.restore(); g.globalAlpha = 1;
    const over = g.createLinearGradient(L.side * sw, 0, -L.side * sw, 0);
    over.addColorStop(0, rgba(L.key, 0.2)); over.addColorStop(0.42, rgba(L.key, 0)); over.addColorStop(1, rgba(L.shade, L.depth + 0.06));
    g.fillStyle = over; g.fillRect(-sw - 20, -40, sw * 2 + 40, long + 80);
  }
  if (fine) {
    // Cloth: chest, armpit and waist folds.
    g.strokeStyle = rgba(L.shade, 0.09); g.lineWidth = 9; g.lineCap = "round";
    g.stroke(path(`M${f1(-sw + 16)} 74C${f1(-sw + 34)} 84 -30 96 -18 92M${f1(sw - 16)} 74C${f1(sw - 34)} 84 30 96 18 92M${f1(-waist + 2)} ${f1(long * 0.66)}C-30 ${f1(long * 0.72)} -20 ${f1(long * 0.74)} -8 ${f1(long * 0.73)}M${f1(waist - 2)} ${f1(long * 0.62)}C36 ${f1(long * 0.7)} 26 ${f1(long * 0.72)} 14 ${f1(long * 0.7)}`));
    if (o.woman && !back) { g.strokeStyle = rgba(L.shade, 0.08); g.lineWidth = 10; g.stroke(path("M-46 84C-34 98 -14 98 -5 88M46 84C34 98 14 98 5 88")); }
  }
  edge(g, body, L.side * 16, 0, rgba(L.shade, 0.2), box);
  if (L.rimAmount > 0) edge(g, body, L.side * 2.6, 3, rgba(L.rim, 0.42 * L.rimAmount), box);
  const second = w.second;
  if (back) {
    if (w.number) { g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.font = '700 104px "Barlow Condensed", sans-serif'; g.lineWidth = 9; g.strokeStyle = w.kit?.inkEdge ?? "#101418"; g.strokeText(String(w.number), 0, 116); g.fillStyle = w.kit?.ink ?? "#ffffff"; g.fillText(String(w.number), 0, 116); if (w.name) { g.font = '700 27px "Barlow Condensed", sans-serif'; g.lineWidth = 5; g.strokeText(w.name, 0, 50, sw * 1.06); g.fillText(w.name, 0, 50, sw * 1.06); } }
  } else if (w.top === "blazer") {
    g.fillStyle = second; g.fill(path("M-19 -16L0 118L19 -16Z"));
    if (w.accent && !o.woman) { g.fillStyle = w.accent; g.fill(path("M-6 0L6 0L4 12L9 92L0 106L-9 92L-4 12Z")); }
    const lapel = mix(main, "#ffffff", 0.1), under = mix(main, L.shade, 0.45);
    g.fillStyle = under; g.fill(path("M-24 -14L-40 26L-28 34L-32 42L2 124L1 100ZM24 -14L40 26L28 34L32 42L-2 124L-1 100Z"));
    g.fillStyle = lapel; g.fill(path("M-22 -16L-37 25L-26 32L-29 40L1 116L0 98L-15 -8ZM22 -16L37 25L26 32L29 40L-1 116L0 98L15 -8Z"));
    g.strokeStyle = rgba(L.shade, 0.5); g.lineWidth = 2; g.stroke(path(`M0 118L-3 ${long + 8}`));
    g.fillStyle = "#e9d9a8"; for (const y of [132, 162]) { g.beginPath(); g.arc(7, y, 3.6, 0, TAU); g.fill(); }
  } else if (w.top === "dress") {
    g.fillStyle = mix(o.skin, L.shade, 0.06); g.fill(path("M-20 -18C-26 20 -16 40 0 44C16 40 26 20 20 -18Z"));
    g.strokeStyle = rgba(mix(main, "#ffffff", 0.4), 0.8); g.lineWidth = 2.4; g.stroke(path("M-20 -16C-26 20 -16 40 0 44C16 40 26 20 20 -16"));
  } else if (w.top === "shirt" || w.top === "polo" || w.top === "whites") {
    g.fillStyle = mix(o.skin, L.shade, 0.12); g.fill(path("M-12 -16L0 34L12 -16Z"));
    g.fillStyle = w.top === "shirt" ? mix(main, "#ffffff", 0.18) : second; g.strokeStyle = rgba(L.shade, 0.3); g.lineWidth = 1.6;
    const collar = path("M-18 -18L-30 6L-12 26L0 32L-8 4ZM18 -18L30 6L12 26L0 32L8 4Z"); g.fill(collar); g.stroke(collar);
    g.stroke(path(w.top === "shirt" ? `M0 32V${long}` : "M0 32V74M6 32V74"));
  } else if (w.top === "hoodie") {
    g.fillStyle = mix(main, L.shade, 0.34); g.fill(path("M-34 -8C-44 24 -20 48 0 50C20 48 44 24 34 -8C22 26 -22 26 -34 -8Z"));
    g.strokeStyle = second; g.lineWidth = 3.4; g.stroke(path("M-12 40C-14 60 -12 76 -15 92M12 40C14 60 12 74 14 86"));
    g.strokeStyle = rgba(L.shade, 0.35); g.lineWidth = 3; g.stroke(path(`M-34 ${long * 0.86}L-22 ${long * 0.62}H22L34 ${long * 0.86}`));
  } else if (w.top === "vest") {
    g.fillStyle = second; g.fill(path("M-14 -14L-20 200H20L14 -14Z")); g.strokeStyle = "#e9f2a0"; g.lineWidth = 9; g.stroke(path("M-46 -4V200M46 -4V200"));
  } else {
    const collar = w.top === "kit" ? w.kit?.accent ?? second : second;
    g.fillStyle = mix(o.skin, L.shade, 0.14); g.fill(path("M-19 -18C-16 12 16 12 19 -18Z"));
    g.strokeStyle = collar; g.lineWidth = 6.4; g.lineCap = "butt"; g.stroke(path("M-21 -16C-17 15 17 15 21 -16"));
    g.strokeStyle = rgba(L.shade, 0.3); g.lineWidth = 1.4; g.stroke(path("M-24 -13C-19 20 19 20 24 -13"));
  }
  if (w.crest && fine && !back) g.drawImage(w.crest, 20, 40, 30, 31);
  g.restore();
  if (w.scarf) {
    const [a, b] = w.scarf;
    g.save(); g.lineCap = "butt"; g.lineJoin = "round";
    const band = (p: string, wide: number) => { g.strokeStyle = mix(a, L.shade, 0.4); g.lineWidth = wide + 3; g.stroke(path(p)); g.strokeStyle = a; g.lineWidth = wide; g.stroke(path(p)); g.setLineDash([13, 13]); g.strokeStyle = b; g.lineWidth = wide; g.stroke(path(p)); g.setLineDash([]); };
    band("M22 6C28 40 24 80 28 124", 24); band("M-32 -10C-24 18 24 18 32 -10", 25);
    g.restore();
  }
}

/** A medal on its ribbon. `metal` is 1 for gold, 2 for silver. */
export function drawMedal(g: Ctx, x: number, y: number, wide: number, drop: number, ribbon: readonly [string, string], L: Light, metal = 1, swing = 0): void {
  g.save(); g.translate(x, y); g.lineJoin = "round"; g.lineCap = "butt";
  const bx = Math.sin(swing) * drop, by = drop;
  for (const [c, w] of [[ribbon[0], 11], [ribbon[1], 3.6]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-wide, -6); g.quadraticCurveTo(-wide * 0.7, drop * 0.5, bx, by - 8); g.quadraticCurveTo(wide * 0.7, drop * 0.5, wide, -6); g.stroke(); }
  const [hi, mid, lo] = metal === 1 ? ["#fff6c9", "#f0bd3f", "#8f5a10"] : ["#ffffff", "#c9d3dc", "#66737e"];
  g.fillStyle = lo; g.beginPath(); g.arc(bx, by + 13, 22, 0, TAU); g.fill();
  const c = g.createLinearGradient(bx + L.side * 18, by - 6, bx - L.side * 18, by + 32);
  c.addColorStop(0, hi); c.addColorStop(0.45, mid); c.addColorStop(1, lo);
  g.fillStyle = c; g.beginPath(); g.arc(bx, by + 13, 20, 0, TAU); g.fill();
  g.strokeStyle = rgba(lo, 0.8); g.lineWidth = 2; g.beginPath(); g.arc(bx, by + 13, 14.5, 0, TAU); g.stroke();
  g.fillStyle = hi; g.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 4.4 : 10; g.lineTo(bx + Math.cos(a) * r, by + 13 + Math.sin(a) * r); } g.closePath(); g.fill();
  g.restore();
}

const SHORT = 0.72;
/**
 * Draws one person with the hollow of the neck at (x, y), `s` pixels to a unit. `between` is called after the body and
 * the far arm and before the near hands, for something held against the chest. Returns where the hands ended up.
 */
export function drawPerson(g: Ctx, x: number, y: number, s: number, o: Look, w: Wear, p: Pose, L: Light = NIGHT, between?: (g: Ctx, hands: { l: P; r: P }) => void): { l: P; r: P } {
  const back = p.back ?? false, lean = p.lean ?? 0, twist = p.twist ?? 0, sw = (o.woman ? 74 : 86) * o.broad * (1 - twist * 0.42), long = 212;
  const cos = Math.cos(lean), sin = Math.sin(lean), body = (q: P): P => [q[0] * cos - q[1] * sin, q[0] * sin + q[1] * cos];
  g.save();
  g.translate(x, y); g.scale(s, s * o.tall);
  g.lineJoin = "round";
  if (p.feet) {
    // The body swings about the neck, so the hips follow the lean and the feet stay where they were put.
    p.feet.forEach((foot, i) => {
      const e = i ? 1 : -1, hip = body([e * 27 * o.broad, long - 2]), knee = p.knees?.[i] ?? (e as 1 | -1), lift = p.step?.[i], near = 1 + (lift ?? 0) * 0.16;
      const leg = lift === undefined ? reach(hip, [foot[0], foot[1] - 16], 178, 176, -knee, 0.99) : { joint: [lerp(hip[0], foot[0], 0.46) + e * 3, hip[1] + 178 * (1 - lift * 0.24)] as P, end: [foot[0], foot[1] - 16] as P };
      const dim = lift === undefined ? (i ? 0.18 : 0) : 0.2 * (1 - lift);
      if (w.skirt) { limb(g, leg.joint, leg.end, 19, 12, o.skin, L, dim); limb(g, hip, leg.joint, 33, 24, o.skin, L, dim); }
      else {
        limb(g, leg.joint, leg.end, 25 * near, 17, w.legs, L, lift === undefined ? dim : dim + lift * 0.3); limb(g, hip, leg.joint, 38, 26 * near, w.legs, L, dim);
        if (w.pads) { limb(g, along(hip, leg.joint, 0.72), along(leg.joint, leg.end, 0.94), 33, 26, w.pads, L, dim); g.strokeStyle = rgba(L.shade, 0.35); g.lineWidth = 3; for (const t of [0.1, 0.34, 0.58, 0.82]) { const q = along(along(hip, leg.joint, 0.8), leg.end, t); g.beginPath(); g.moveTo(q[0] - 27, q[1]); g.lineTo(q[0] + 27, q[1]); g.stroke(); } }
      }
      g.save(); g.translate(foot[0], foot[1]); g.scale(e, 1);
      if (lift !== undefined) {
        // A shoe seen from the front, its sole showing as the foot comes through.
        g.fillStyle = mix(w.shoes, L.shade, 0.55); g.beginPath(); g.roundRect(-17, -12, 36, 16 + lift * 9, 9); g.fill();
        g.fillStyle = mix(w.shoes, L.shade, dim + 0.06); g.fill(path("M-13 -28C-19 -16 -19 -6 -16 0C-8 4 10 4 18 0C21 -6 20 -16 13 -28Z"));
        g.strokeStyle = rgba(L.shade, 0.35); g.lineWidth = 2; g.stroke(path("M-8 -20H9M-9 -14H11")); g.restore(); return;
      }
      g.fillStyle = mix(w.shoes, L.shade, dim + 0.08); g.fill(path("M-15 -24C-19 -12 -20 -4 -17 0H32C38 -8 30 -16 18 -20C15 -22 14 -26 13 -27Z"));
      g.fillStyle = mix(w.shoes, L.shade, 0.55); g.fill(path("M-18 -3H34C36 2 34 4 30 4H-15C-19 4 -19 0 -18 -3Z"));
      g.restore();
    });
    if (w.skirt) { g.save(); g.rotate(lean); g.fillStyle = mix(w.legs, L.shade, 0.12); g.fill(path(`M-58 ${long - 14}H58L70 ${long + 132}C40 ${long + 142} -40 ${long + 142} -70 ${long + 132}Z`)); g.restore(); }
  }
  // Someone cut off by the frame still has hips and legs, in case the camera drops a little.
  if (!p.feet && !p.cut && s > 0.34) for (const e of [-1, 1]) { const hip = body([e * 27 * o.broad, long - 2]); limb(g, hip, [hip[0] + e * 6, hip[1] + 420], 37, 24, w.legs, L, e > 0 ? 0.18 : 0); }
  const sleeve = w.top === "kit" && w.kit ? (w.kit.pattern === "sleeves" || w.kit.second !== w.main ? w.kit.second : w.main) : w.top === "vest" ? w.second : w.main;
  const bare = w.top === "dress", longSleeve = w.long ?? (w.top === "blazer" || w.top === "hoodie" || w.top === "shirt");
  const joints = (side: -1 | 1, a: Arm) => {
    const from = body([side * (sw - 25), 33]), best = (bend: number) => { const { joint } = reach(from, a.to, 122, 112, bend); return side * (joint[0] - from[0]) + joint[1] * 0.7; };
    // Left alone, an elbow hangs low and away from the body.
    const r = reach(from, a.to, 122, 112, a.bend ?? (best(1) > best(-1) ? 1 : -1));
    return { from, ...r, angle: Math.atan2(r.end[1] - r.joint[1], r.end[0] - r.joint[0]) + (a.turn ?? 0) };
  };
  const armL = joints(-1, p.l), armR = joints(1, p.r);
  const arm = (a: Arm, j: ReturnType<typeof joints>, side: -1 | 1) => {
    const dim = a.behind ? 0.22 : 0, cloth = sleeve;
    if (!a.behind && s > 0.34) { g.strokeStyle = rgba(L.shade, 0.3); g.lineWidth = bare ? 40 : 52; g.lineCap = "round"; g.beginPath(); g.moveTo(j.from[0] - L.side * 3, j.from[1] + 6); g.lineTo(j.joint[0] - L.side * 3, j.joint[1] + 4); g.lineWidth = 45; g.lineTo(j.end[0] - L.side * 3, j.end[1] + 3); g.lineWidth = 38; g.stroke(); }
    if (longSleeve) {
      limb(g, along(j.joint, j.end, 0.02), along(j.joint, j.end, 0.93), 19, 14, cloth, L, dim); limb(g, j.from, j.joint, 26, 19.5, cloth, L, dim);
      if (s > 0.34) { const c = along(j.joint, j.end, 0.96); g.save(); g.translate(c[0], c[1]); g.rotate(Math.atan2(j.end[1] - j.joint[1], j.end[0] - j.joint[0])); g.fillStyle = mix(w.top === "blazer" ? w.second : cloth, L.shade, 0.15 + dim); g.beginPath(); g.roundRect(-4, -13.5, 8, 27, 3); g.fill(); g.restore(); }
    } else {
      // Forearm, fuller near the elbow, then the upper arm and the sleeve.
      limb(g, j.joint, along(j.joint, j.end, 0.42), 16.5, 16, o.skin, L, dim); limb(g, along(j.joint, j.end, 0.36), j.end, 16.5, 10.5, o.skin, L, dim);
      limb(g, j.from, j.joint, bare ? 21 : 22, 16.5, o.skin, L, dim);
      if (!bare) {
        const cuff = along(j.from, j.joint, SHORT), end = along(j.from, j.joint, SHORT + 0.12);
        limb(g, j.from, cuff, 26, 25, cloth, L, dim);
        const an = Math.atan2(j.joint[1] - j.from[1], j.joint[0] - j.from[0]);
        g.save(); g.translate(end[0], end[1]); g.rotate(an);
        const c = g.createLinearGradient(0, -25, 0, 25), top = -Math.cos(an) * 0.8 + Math.sin(an) * L.side * -1 < 0;
        c.addColorStop(top ? 0 : 1, mix(cloth, L.key, 0.22)); c.addColorStop(0.5, mix(cloth, L.shade, dim)); c.addColorStop(top ? 1 : 0, mix(cloth, L.shade, L.depth));
        g.fillStyle = c; g.beginPath(); g.moveTo(-26, -25.6); g.lineTo(9, -25); g.quadraticCurveTo(14, 0, 9, 25); g.lineTo(-26, 25.6); g.closePath(); g.fill();
        if (s > 0.34) { g.strokeStyle = w.kit?.accent ?? w.second; g.lineWidth = 5; g.beginPath(); g.moveTo(6, -24.6); g.quadraticCurveTo(11, 0, 6, 24.6); g.stroke(); }
        g.restore();
      }
    }
    void side;
  };
  const hand = (a: Arm, j: ReturnType<typeof joints>, side: -1 | 1) => drawHand(g, along(j.joint, j.end, 1.06), j.angle, a.hand ?? "fist", a.thumb ?? (side === 1 ? 1 : -1), o.skin, L, (o.woman ? 0.8 : 0.92) * (w.gloves ? 1.22 : 1), w.gloves ?? null);
  const sides = [["l", -1, p.l, armL], ["r", 1, p.r, armR]] as const;
  for (const [, side, a, j] of sides) if (a.behind) { arm(a, j, side); hand(a, j, side); }

  // Neck, with the shadow of the jaw on it, then the body over it.
  const tilt = p.tilt ?? 0, nod = p.nod ?? 0, headAt: P = [Math.sin(tilt + lean * 0.35) * 58, -62 - nod * 3];
  const neck = (o.woman ? 15 : 20) * o.broad;
  const drawNeck = () => {
    g.fillStyle = mix(o.skin, mix(mix(o.skin, "#6e1f16", 0.42), L.shade, 0.42), 0.36);
    g.beginPath(); g.moveTo(headAt[0] * 0.75 - neck * 0.92, headAt[1] + 26); g.lineTo(headAt[0] * 0.75 + neck * 0.92, headAt[1] + 26); g.quadraticCurveTo(neck, -14, neck + 9, 4); g.lineTo(0, 24); g.lineTo(-neck - 9, 4); g.quadraticCurveTo(-neck, -14, headAt[0] * 0.75 - neck * 0.92, headAt[1] + 26); g.fill();
    g.strokeStyle = rgba(mix(o.skin, L.key, 0.4), 0.55); g.lineWidth = 6; g.beginPath(); g.moveTo(headAt[0] * 0.7 + L.side * neck * 0.6, headAt[1] + 50); g.lineTo(L.side * (neck - 3), -4); g.stroke();
  };
  const longHair = LONG.has(o.style) && !back;
  if (longHair) {
    g.save(); g.translate(...headAt); g.rotate(tilt); const b = HAIR[o.style][0]!; g.fillStyle = mix(o.hair, L.shade, 0.38); g.fill(path(b)); g.restore();
  }
  drawNeck();
  g.save(); g.rotate(lean); drawTorso(g, o, w, sw, long, L, s, back, twist); g.restore();
  if (w.medal && !back) drawMedal(g, 0, 0, 24, 118, [w.second, w.main], L, w.medal, -lean * 0.8);

  const head = () => {
    g.save();
    g.translate(headAt[0], headAt[1]); g.rotate(tilt + lean * 0.35);
    if (nod) g.scale(1, 1 - Math.abs(nod) * 0.08);
    if (nod > 0.15 && !back) { g.translate(0, -nod * 4); }
    drawHead(g, o, p.face, p.turn ?? 0, L, s, back);
    g.restore();
  };
  // Raised arms pass in front of nothing: the head goes on after them when the hands are above it.
  const up = (j: ReturnType<typeof joints>) => j.joint[1] < 10;
  for (const [, side, a, j] of sides) if (!a.behind && up(j)) arm(a, j, side);
  head();
  for (const [, side, a, j] of sides) if (!a.behind && !up(j)) arm(a, j, side);
  between?.(g, { l: armL.end, r: armR.end });
  for (const [, side, a, j] of sides) if (!a.behind) hand(a, j, side);
  g.restore();
  const out = (q: P): P => [x + q[0] * s, y + q[1] * s * o.tall];
  return { l: out(armL.end), r: out(armR.end) };
}
