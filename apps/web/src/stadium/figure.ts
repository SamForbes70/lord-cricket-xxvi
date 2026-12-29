import { patternPaths, type Kit } from "../club-art/kit.js";

/**
 * Cricketers, drawn as jointed figures on a canvas: a skeleton of eleven points posed for each moment, dressed in the
 * club's own shirt. Display only. A pose is measured in body heights from the ground under the figure, x to the right.
 */
type P = readonly [number, number];
export type Pose = {
  hip: P; neck: P; head: P;
  /** Elbow, hand, knee and foot on the picture's left (a) and right (b). */
  ea: P; ha: P; eb: P; hb: P; ka: P; fa: P; kb: P; fb: P;
  /** Bat: the angle it points from the hands, in degrees anticlockwise from the right. */
  bat?: number;
};
const pose = (v: readonly number[], bat?: number): Pose => {
  const at = (i: number): P => [v[i * 2]!, v[i * 2 + 1]!];
  return { hip: at(0), neck: at(1), head: at(2), ea: at(3), ha: at(4), eb: at(5), hb: at(6), ka: at(7), fa: at(8), kb: at(9), fb: at(10), ...(bat === undefined ? {} : { bat }) };
};

/* hip, neck, head, elbow a, hand a, elbow b, hand b, knee a, foot a, knee b, foot b */
export const POSES = {
  stand: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.14, 0.66, -0.15, 0.5, 0.14, 0.66, 0.15, 0.5, -0.06, 0.27, -0.075, 0, 0.06, 0.27, 0.075, 0]),
  ready: pose([0, 0.42, 0.02, 0.69, 0.03, 0.8, -0.14, 0.54, -0.1, 0.4, 0.17, 0.54, 0.13, 0.4, -0.13, 0.23, -0.14, 0, 0.13, 0.23, 0.15, 0]),
  crouch: pose([0, 0.24, 0, 0.5, 0, 0.62, -0.17, 0.36, -0.08, 0.22, 0.17, 0.36, 0.08, 0.22, -0.19, 0.27, -0.13, 0, 0.19, 0.27, 0.13, 0]),
  take: pose([0, 0.45, 0, 0.74, 0, 0.85, -0.14, 0.62, -0.05, 0.6, 0.14, 0.62, 0.05, 0.6, -0.12, 0.24, -0.12, 0, 0.12, 0.24, 0.13, 0]),
  catchHigh: pose([0, 0.5, 0, 0.81, -0.03, 0.91, -0.12, 0.92, -0.04, 1.07, 0.12, 0.92, 0.04, 1.07, -0.08, 0.26, -0.11, 0, 0.09, 0.26, 0.12, 0]),
  pickUp: pose([-0.08, 0.42, 0.12, 0.6, 0.21, 0.65, 0.12, 0.4, 0.2, 0.16, 0.22, 0.42, 0.24, 0.16, -0.12, 0.2, -0.24, 0.02, 0.1, 0.22, 0.12, 0]),
  dive: pose([-0.12, 0.16, 0.16, 0.2, 0.27, 0.24, 0.3, 0.22, 0.44, 0.15, 0.28, 0.3, 0.46, 0.22, -0.32, 0.12, -0.5, 0.06, -0.3, 0.2, -0.47, 0.24]),
  runA: pose([0, 0.5, 0.05, 0.8, 0.08, 0.9, -0.1, 0.66, -0.19, 0.58, 0.16, 0.65, 0.23, 0.77, -0.11, 0.27, -0.27, 0.17, 0.14, 0.32, 0.14, 0.03]),
  runB: pose([0, 0.52, 0.05, 0.82, 0.08, 0.92, -0.05, 0.66, 0.08, 0.6, 0.13, 0.67, 0.02, 0.55, 0.01, 0.27, -0.09, 0.04, 0.07, 0.3, 0, 0.17]),
  bowlRunA: pose([0, 0.5, 0, 0.81, 0, 0.91, -0.15, 0.67, -0.09, 0.78, 0.15, 0.65, 0.14, 0.5, -0.07, 0.34, -0.06, 0.17, 0.06, 0.26, 0.06, 0]),
  bowlRunB: pose([0, 0.52, 0, 0.83, 0, 0.93, -0.15, 0.67, -0.14, 0.52, 0.15, 0.67, 0.09, 0.8, -0.06, 0.27, -0.06, 0, 0.07, 0.35, 0.06, 0.19]),
  gather: pose([0, 0.58, -0.02, 0.89, -0.04, 0.99, 0.08, 0.98, 0.12, 1.14, -0.13, 0.78, -0.02, 0.83, -0.07, 0.36, -0.03, 0.16, 0.08, 0.41, 0.1, 0.26]),
  stride: pose([0, 0.47, -0.02, 0.78, -0.06, 0.88, 0.11, 0.92, 0.2, 1.05, -0.2, 0.67, -0.32, 0.56, -0.09, 0.24, -0.16, 0, 0.12, 0.26, 0.17, 0.03]),
  release: pose([0, 0.5, 0.03, 0.81, 0.07, 0.9, 0.12, 0.66, 0.09, 0.53, -0.1, 0.98, -0.12, 1.17, -0.08, 0.25, -0.14, 0.04, 0.05, 0.25, 0.07, 0]),
  follow: pose([0, 0.46, 0.07, 0.69, 0.12, 0.77, 0.13, 0.55, 0.02, 0.5, 0.13, 0.55, 0.2, 0.36, -0.09, 0.26, -0.17, 0.12, 0.06, 0.22, 0.06, 0]),
  throwing: pose([0, 0.5, -0.02, 0.81, 0, 0.91, 0.12, 0.8, 0.25, 0.83, -0.15, 0.84, -0.17, 1, -0.11, 0.26, -0.18, 0, 0.13, 0.27, 0.19, 0.04]),
  joy: pose([0, 0.54, 0, 0.85, 0, 0.95, -0.17, 0.98, -0.2, 1.17, 0.17, 0.98, 0.21, 1.17, -0.09, 0.32, -0.11, 0.07, 0.09, 0.32, 0.09, 0.09]),
  appeal: pose([0, 0.44, 0.02, 0.74, 0.02, 0.84, -0.15, 0.85, -0.16, 1.03, 0.18, 0.85, 0.2, 1.03, -0.16, 0.22, -0.17, 0, 0.16, 0.22, 0.18, 0]),
  dejected: pose([0, 0.5, 0.03, 0.8, 0.06, 0.88, -0.1, 0.64, -0.12, 0.48, 0.14, 0.64, 0.14, 0.49, -0.05, 0.26, -0.07, 0, 0.06, 0.26, 0.09, 0], -78),
  walk: pose([0, 0.51, 0.02, 0.82, 0.02, 0.91, -0.12, 0.66, -0.17, 0.52, 0.13, 0.66, 0.17, 0.53, -0.05, 0.27, -0.12, 0.02, 0.08, 0.28, 0.12, 0], -70),
  /* The batter: a right-hander seen from behind the stumps, chest to the off side (the right). Left-handers are mirrored. */
  stance: pose([-0.03, 0.46, 0.04, 0.76, 0.1, 0.86, 0.09, 0.6, 0.18, 0.47, 0.13, 0.6, 0.19, 0.52, 0.03, 0.25, -0.05, 0, 0.09, 0.26, 0.09, 0.03], -98),
  lift: pose([-0.05, 0.47, 0.02, 0.78, 0.09, 0.87, 0.03, 0.62, 0.07, 0.65, 0.15, 0.65, 0.09, 0.71, 0.01, 0.25, -0.07, 0, 0.09, 0.27, 0.1, 0.04], 104),
  drive: pose([0.02, 0.44, 0.09, 0.73, 0.15, 0.81, 0.14, 0.6, 0.23, 0.55, 0.2, 0.62, 0.25, 0.61, -0.04, 0.22, -0.12, 0, 0.14, 0.25, 0.15, 0.06], -62),
  driveUp: pose([0.01, 0.46, 0.05, 0.77, 0.1, 0.87, 0.06, 0.83, 0.05, 0.97, 0.15, 0.82, 0.08, 1.02, -0.04, 0.23, -0.12, 0, 0.13, 0.26, 0.14, 0.06], 152),
  block: pose([0.03, 0.44, 0.1, 0.72, 0.16, 0.8, 0.13, 0.6, 0.21, 0.5, 0.2, 0.62, 0.22, 0.57, -0.03, 0.22, -0.11, 0, 0.14, 0.24, 0.15, 0.06], -84),
  cut: pose([-0.05, 0.45, 0.04, 0.74, 0.12, 0.83, 0.15, 0.68, 0.28, 0.68, 0.18, 0.7, 0.32, 0.72, -0.04, 0.24, -0.12, 0, 0.05, 0.24, 0.08, 0.03], 8),
  pull: pose([-0.02, 0.46, 0, 0.77, -0.02, 0.87, -0.11, 0.73, -0.2, 0.76, 0.02, 0.72, -0.16, 0.8, -0.06, 0.25, -0.13, 0, 0.08, 0.27, 0.12, 0.03], 168),
  glance: pose([-0.02, 0.46, 0.04, 0.75, 0.07, 0.84, 0.03, 0.62, 0.08, 0.53, 0.13, 0.62, 0.09, 0.59, 0, 0.25, -0.07, 0, 0.07, 0.26, 0.08, 0.04], -126),
  leave: pose([-0.02, 0.45, 0.05, 0.75, 0.11, 0.84, 0.05, 0.8, 0.09, 0.93, 0.16, 0.78, 0.11, 0.98, -0.02, 0.24, -0.1, 0, 0.12, 0.26, 0.13, 0.05], 100),
  batUp: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.14, 0.67, -0.13, 0.52, 0.16, 0.9, 0.2, 1.08, -0.06, 0.27, -0.08, 0, 0.06, 0.27, 0.09, 0], 82),
  umpSix: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.12, 0.96, -0.1, 1.17, 0.12, 0.96, 0.1, 1.17, -0.05, 0.27, -0.06, 0, 0.05, 0.27, 0.06, 0]),
  umpFourA: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.14, 0.66, -0.15, 0.5, 0.15, 0.74, 0.3, 0.74, -0.05, 0.27, -0.06, 0, 0.05, 0.27, 0.06, 0]),
  umpFourB: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.14, 0.66, -0.15, 0.5, 0.13, 0.68, -0.04, 0.72, -0.05, 0.27, -0.06, 0, 0.05, 0.27, 0.06, 0]),
  umpOut: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.14, 0.66, -0.15, 0.5, 0.13, 0.93, 0.12, 1.12, -0.05, 0.27, -0.06, 0, 0.05, 0.27, 0.06, 0]),
  umpWide: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.2, 0.78, -0.36, 0.79, 0.2, 0.78, 0.36, 0.79, -0.05, 0.27, -0.06, 0, 0.05, 0.27, 0.06, 0]),
  umpNoBall: pose([0, 0.51, 0, 0.82, 0, 0.92, -0.14, 0.66, -0.15, 0.5, 0.2, 0.78, 0.36, 0.79, -0.05, 0.27, -0.06, 0, 0.05, 0.27, 0.06, 0]),
} as const satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;

const JOINTS = ["hip", "neck", "head", "ea", "ha", "eb", "hb", "ka", "fa", "kb", "fb"] as const;
export function blend(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const s = t * t * (3 - 2 * t), out: Record<string, P> = {};
  for (const j of JOINTS) out[j] = [a[j][0] + (b[j][0] - a[j][0]) * s, a[j][1] + (b[j][1] - a[j][1]) * s];
  const bat = a.bat === undefined || b.bat === undefined ? (b.bat ?? a.bat) : a.bat + (b.bat - a.bat) * s;
  return { ...(out as Omit<Pose, "bat">), ...(bat === undefined ? {} : { bat }) };
}

export type Dress = {
  shirt: string; sleeve: string; trousers: string; cap: string; peak: string; ink: string; collar: string;
  skin: string; hair: string; hat: "cap" | "helmet" | "sunhat" | "none"; pads: string | null; gloves: string | null; long: boolean;
  /** The club's printed shirt, for figures big enough to show it. */
  kit: Kit | null; number: number | null;
  tall: number; broad: number;
  /** For the umpires: a wider brim, bigger hair, a jumper round the waist, bright boots. */
  brim?: number; puff?: number; waist?: string; boots?: string;
};

const shade = (hex: string, k: number): string => {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${n.map((c) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)).join(",")})`;
};

const prints = new WeakMap<Kit, [string, number, Path2D][]>();
const printOf = (kit: Kit) => {
  let p = prints.get(kit);
  if (!p) prints.set(kit, p = patternPaths(kit).map(([colour, alpha, path]) => [colour, alpha, new Path2D(path)]));
  return p;
};

/**
 * Draws one figure standing at (x, y) on the canvas, `s` pixels tall for a 1.0 body height. `flip` mirrors it.
 * `back` shows the back of the shirt (with its number).
 */
export function drawFigure(g: CanvasRenderingContext2D, x: number, y: number, s: number, p: Pose, d: Dress, o: { flip?: boolean; back?: boolean; light?: number } = {}): void {
  const f = o.flip ? -1 : 1, big = s > 46, tall = s * d.tall, w = tall * d.broad;
  const X = (q: P) => x + q[0] * tall * f, Y = (q: P) => y - q[1] * tall;
  const dim = (c: string, k = 0) => shade(c, k + ((o.light ?? 1) - 1));
  g.lineCap = "round"; g.lineJoin = "round";
  const limb = (a: P, b: P, c: P, wa: number, wb: number, colour: string, dark: string) => {
    for (const [colourNow, grow, off] of big ? [[dark, 0.012, 0], [colour, 0, 0.006]] as const : [[colour, 0, 0]] as const) {
      g.strokeStyle = colourNow;
      g.lineWidth = Math.max(1, w * (wa + grow)); g.beginPath(); g.moveTo(X(a) - off * tall, Y(a)); g.lineTo(X(b) - off * tall, Y(b)); g.stroke();
      g.lineWidth = Math.max(1, w * (wb + grow)); g.beginPath(); g.moveTo(X(b) - off * tall, Y(b)); g.lineTo(X(c) - off * tall, Y(c)); g.stroke();
    }
  };
  const dot = (q: P, r: number, colour: string) => { g.fillStyle = colour; g.beginPath(); g.arc(X(q), Y(q), Math.max(0.7, r * w), 0, 6.3); g.fill(); };
  const mid = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  const leg = (hipX: number, k: P, ft: P, far: boolean) => {
    const top: P = [p.hip[0] + hipX, p.hip[1]], t = far ? -0.22 : -0.04;
    limb(top, k, [ft[0], ft[1] + 0.045], 0.115, 0.082, dim(d.trousers, t), dim(d.trousers, -0.45));
    if (d.pads) {
      const a = mid(k, top, 0.18), b: P = [ft[0], ft[1] + 0.055];
      g.strokeStyle = dim("#40464e"); g.lineWidth = w * 0.125; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(k), Y(k)); g.lineTo(X(b), Y(b)); g.stroke();
      g.strokeStyle = dim(d.pads, far ? -0.14 : 0); g.lineWidth = w * 0.105; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(k), Y(k)); g.lineTo(X(b), Y(b)); g.stroke();
      if (big) for (const u of [0.12, 0.42, 0.7]) { const m = mid(k, b, u); g.strokeStyle = dim(d.pads, -0.3); g.lineWidth = tall * 0.008; g.beginPath(); g.moveTo(X(m) - w * 0.05, Y(m)); g.lineTo(X(m) + w * 0.05, Y(m)); g.stroke(); }
    }
    g.strokeStyle = dim(d.boots ?? "#f4f6f8", far ? -0.2 : 0); g.lineWidth = Math.max(1, tall * 0.042);
    g.beginPath(); g.moveTo(X([ft[0] - 0.018, ft[1] + 0.02]), Y([0, ft[1] + 0.02])); g.lineTo(X([ft[0] + 0.035, ft[1] + 0.02]), Y([0, ft[1] + 0.02])); g.stroke();
  };
  const arm = (side: number, e: P, h: P, far: boolean) => {
    const sh: P = [p.neck[0] + side * 0.082, p.neck[1] - 0.035], cuff = d.long ? h : mid(e, h, 0.1);
    limb(e, mid(e, h, 0.6), h, 0.052, 0.045, dim(d.skin, far ? -0.16 : 0), dim(d.skin, -0.45));
    limb(sh, e, cuff, 0.085, 0.068, dim(d.sleeve, far ? -0.2 : 0), dim(d.sleeve, -0.45));
    dot(h, d.gloves ? 0.045 : 0.03, dim(d.gloves ?? d.skin, far ? -0.12 : 0));
    if (d.gloves && big) dot([h[0] + 0.008, h[1] + 0.012], 0.022, dim(d.gloves, -0.22));
  };
  const bat = () => {
    if (p.bat === undefined) return;
    const a = (p.bat * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), hand = mid(p.ha, p.hb, 0.5);
    const along = (t: number, side: number): [number, number] => [X([hand[0] + c * t - n * side, 0]), Y([0, hand[1] + n * t + c * side])];
    const line = (from: number, to: number, wide: number, colour: string) => { const q = along(from, 0), r = along(to, 0); g.strokeStyle = colour; g.lineWidth = Math.max(1, wide * tall); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(r[0], r[1]); g.stroke(); };
    line(-0.07, 0.12, 0.024, dim(d.kit?.accent ?? "#c8102e"));
    const blade = (wide: number, colour: string, from = 0.13, to = 0.44) => {
      const q = [along(from, -wide * 0.55), along(from + 0.045, -wide), along(to - 0.02, -wide * 1.08), along(to, -wide * 0.7), along(to, wide * 0.7), along(to - 0.02, wide * 1.08), along(from + 0.045, wide), along(from, wide * 0.55)];
      g.fillStyle = colour; g.beginPath(); q.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); g.fill();
    };
    blade(0.036, dim("#7d5a2c")); blade(0.029, dim("#ecd3a0"));
    if (big) { line(0.17, 0.41, 0.006, dim("#cfae72")); line(0.21, 0.29, 0.03, dim(d.kit?.accent ?? "#c8102e")); line(0.225, 0.275, 0.012, "#ffffff"); }
  };

  // Limbs away from the camera, body, then those nearer.
  leg(0.03, p.kb, p.fb, true);
  leg(-0.03, p.ka, p.fa, false);
  const behind = Boolean(o.back && p.bat !== undefined && p.bat > 60);
  if (behind) bat();
  arm(1, p.eb, p.hb, true);

  const nx = X(p.neck), ny = Y(p.neck), hx = X(p.hip), hy = Y(p.hip), sw = w * 0.115, hw = w * 0.088;
  g.beginPath();
  g.moveTo(nx - w * 0.035, ny - tall * 0.012);
  g.lineTo(nx + w * 0.035, ny - tall * 0.012);
  g.quadraticCurveTo(nx + sw * 1.05, ny + tall * 0.005, nx + sw, ny + tall * 0.055);
  g.quadraticCurveTo(nx * 0.4 + hx * 0.6 + sw * 0.86, (ny + hy) / 2, hx + hw, hy + tall * 0.03);
  g.lineTo(hx - hw, hy + tall * 0.03);
  g.quadraticCurveTo(nx * 0.4 + hx * 0.6 - sw * 0.86, (ny + hy) / 2, nx - sw, ny + tall * 0.055);
  g.quadraticCurveTo(nx - sw * 1.05, ny + tall * 0.005, nx - w * 0.035, ny - tall * 0.012);
  g.closePath();
  g.fillStyle = dim(d.shirt);
  g.fill();
  if (big) {
    g.save();
    g.clip();
    if (d.kit) {
      // The shirt's own print, from the same paths the crests and kits use (a 240 by 250 box).
      const k = (sw * 2.1) / 136, lean = Math.atan2(nx - hx, hy - ny);
      g.save();
      g.translate(nx, ny); g.rotate(lean); g.scale(k, ((hy - ny) * 1.12) / 214); g.translate(-120, -16);
      for (const [colour, alpha, path] of printOf(d.kit)) { g.globalAlpha = alpha; g.fillStyle = colour; g.fill(path); }
      g.restore();
      g.globalAlpha = 1;
    }
    const lit = g.createLinearGradient(nx - sw, 0, nx + sw, 0);
    lit.addColorStop(0, "rgba(255,255,255,0.24)"); lit.addColorStop(0.45, "rgba(255,255,255,0)"); lit.addColorStop(1, "rgba(0,0,0,0.42)");
    g.fillStyle = lit; g.fillRect(nx - sw * 2, ny - tall * 0.05, sw * 4, tall);
    g.restore();
    if (o.back && d.number !== null) {
      g.save(); g.translate((nx * 0.6 + hx * 0.4), ny + (hy - ny) * 0.5); g.rotate(Math.atan2(nx - hx, hy - ny));
      g.font = `700 ${tall * 0.13}px "Barlow Condensed", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = tall * 0.022; g.strokeStyle = d.kit?.inkEdge ?? "#0b1018"; g.strokeText(String(d.number), 0, 0); g.fillStyle = d.ink; g.fillText(String(d.number), 0, 0); g.restore();
    } else if (!o.back) { g.strokeStyle = dim(d.collar); g.lineWidth = tall * 0.014; g.beginPath(); g.moveTo(nx - w * 0.035, ny - tall * 0.01); g.lineTo(nx, ny + tall * 0.035); g.lineTo(nx + w * 0.035, ny - tall * 0.01); g.stroke(); }
  }
  if (d.waist) { g.strokeStyle = dim(d.waist); g.lineWidth = tall * 0.05; g.beginPath(); g.moveTo(hx - hw, hy - tall * 0.02); g.lineTo(hx + hw, hy - tall * 0.02); g.stroke(); }
  // Head.
  const cx = X(p.head), cy = Y(p.head), r = tall * 0.056, puff = (d.puff ?? 1) * r, brim = d.brim ?? 1;
  if (d.puff) { g.fillStyle = dim(d.hair, -0.1); g.beginPath(); g.ellipse(cx, cy - puff * 0.18, puff * 1.12, puff * 1.12, 0, 0, 6.3); g.fill(); }
  g.strokeStyle = dim(d.skin, -0.18); g.lineWidth = tall * 0.05; g.beginPath(); g.moveTo(nx, ny - tall * 0.005); g.lineTo(cx, cy); g.stroke();
  g.fillStyle = dim(d.skin); g.beginPath(); g.ellipse(cx, cy, r * 0.9, r * 1.12, 0, 0, 6.3); g.fill();
  if (big) { g.fillStyle = "rgba(0,0,0,0.2)"; g.beginPath(); g.ellipse(cx + r * 0.35 * f, cy + r * 0.1, r * 0.56, r, 0, 0, 6.3); g.fill(); }
  g.fillStyle = dim(d.hair); if (o.back || !big) { g.beginPath(); g.ellipse(cx, cy - r * 0.1, r * 0.94, r * 0.92, 0, Math.PI, 0); g.fill(); if (o.back) { g.beginPath(); g.ellipse(cx, cy + r * 0.05, r * 0.9, r * 0.8, 0, 0, 6.3); g.fill(); } }
  const lid = dim(d.cap);
  if (d.hat === "sunhat") {
    g.fillStyle = lid; g.beginPath(); g.ellipse(cx, cy - r * 0.5, r * 1.75 * brim, r * 0.42 * brim, 0, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(cx, cy - r * 0.62, r * 0.98, r * 0.78, 0, Math.PI, 0); g.fill();
    g.strokeStyle = dim(d.peak); g.lineWidth = Math.max(0.8, r * 0.2); g.beginPath(); g.moveTo(cx - r * 0.96, cy - r * 0.68); g.lineTo(cx + r * 0.96, cy - r * 0.68); g.stroke();
  } else if (d.hat === "cap") {
    g.fillStyle = lid; g.beginPath(); g.ellipse(cx, cy - r * 0.28, r * 1.03, r * 0.98, 0, Math.PI, 0); g.fill();
    if (!o.back) { g.fillStyle = dim(d.peak); g.beginPath(); g.ellipse(cx + r * 0.2 * f, cy - r * 0.24, r * 1.02, r * 0.27, 0, 0, 6.3); g.fill(); }
  } else if (d.hat === "none") {
    g.fillStyle = dim(d.hair); g.beginPath(); g.ellipse(cx, cy - r * 0.16, puff * 1.04, puff * 1.04, 0, Math.PI * 1.04, -Math.PI * 0.04); g.quadraticCurveTo(cx, cy - r * 0.75, cx - r, cy - r * 0.3); g.fill();
  } else {
    g.fillStyle = lid; g.beginPath(); g.ellipse(cx, cy - r * 0.16, r * 1.18, r * 1.22, 0, Math.PI * 0.98, Math.PI * 0.02); g.fill();
    g.beginPath(); g.roundRect(cx - r * 1.18, cy - r * 0.26, r * (o.back ? 2.36 : 0.62), r * (o.back ? 0.86 : 0.9), r * 0.3); g.fill();
    g.fillStyle = dim(d.peak); g.beginPath(); g.ellipse(cx + r * 0.72 * f, cy - r * 0.24, r * 0.92, r * 0.2, 0, 0, 6.3); g.fill();
    if (big) {
      g.strokeStyle = "rgba(215,222,230,0.95)"; g.lineWidth = Math.max(0.7, r * 0.12);
      for (const k of [0.16, 0.5, 0.84]) { g.beginPath(); g.moveTo(cx + r * 0.35 * f, cy + r * k); g.lineTo(cx + r * 1.24 * f, cy + r * k); g.stroke(); }
      g.beginPath(); g.moveTo(cx + r * 1.24 * f, cy - r * 0.1); g.lineTo(cx + r * 1.18 * f, cy + r * 0.92); g.stroke();
      g.fillStyle = "rgba(255,255,255,0.28)"; g.beginPath(); g.ellipse(cx - r * 0.3, cy - r * 0.82, r * 0.4, r * 0.2, -0.5, 0, 6.3); g.fill();
    }
  }
  if (!behind) bat();
  arm(-1, p.ea, p.ha, false);
}

/** The soft shadow on the grass: under lights a player has several faint ones, by day one long one. */
export function drawShadow(g: CanvasRenderingContext2D, x: number, y: number, s: number, squash: number, strength: number, casts: readonly (readonly [number, number])[]): void {
  g.fillStyle = `rgba(4,14,8,${strength})`;
  g.beginPath(); g.ellipse(x, y, s * 0.17, Math.max(1, s * 0.17 * squash), 0, 0, 6.3); g.fill();
  g.fillStyle = `rgba(4,14,8,${strength * 0.42})`;
  for (const [dx, dy] of casts) {
    const lx = dx * s, ly = dy * s * squash, long = Math.hypot(lx, ly) / 2;
    g.beginPath(); g.ellipse(x + lx / 2, y + ly / 2, long + s * 0.05, Math.max(1, s * 0.07 * Math.max(0.35, squash)), Math.atan2(ly, lx), 0, 6.3); g.fill();
  }
}
