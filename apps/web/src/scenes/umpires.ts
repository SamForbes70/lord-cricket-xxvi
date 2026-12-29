import { HEIGHT, FONT, type View } from "./director.js";
import { clamp, glow, lerp, mix, ramp, rgba, smooth, TAU, type Ctx, type P } from "./paint.js";
import { drawHat, drawPerson, FACES, limb, type Arm, type Face, type Hand, type Light, type Look, type Pose, type Wear } from "./people.js";
import { drawStumps } from "./set.js";
import { FACTS, type UmpireFacts, type UmpireId } from "./umpire-list.js";

/**
 * The ten umpires, drawn. Each has a look, something they carry and their own way of giving a decision. A signal is a
 * function of `k` from 0 to 1, so any moment of it can be drawn by itself; `t` only keeps them breathing. Nothing here
 * decides anything: the caller says which signal the record holds.
 */
export { FACTS, farDress, panelFor, standing, UMPIRE_IDS, type Panel, type UmpireFacts, type UmpireId } from "./umpire-list.js";
/** THINK: waiting, with their quirk. REVOKE: both shoulders touched with opposite hands. UPSTAIRS: a screen drawn in the air. */
export type Signal = "THINK" | "OUT" | "NOT_OUT" | "REVOKE" | "UPSTAIRS";
/** A good length for each signal, in milliseconds. */
export const SIGNAL_MS: Record<Signal, number> = { THINK: 1400, OUT: 2300, NOT_OUT: 2100, REVOKE: 1500, UPSTAIRS: 1400 };
/** How far through OUT the finger is up, and through NOT_OUT the answer is plain: the time for the words. */
export const DECIDED = 0.8;
export type Umpire = UmpireFacts & { look: Look; wear: Wear };

const LOOKS: Record<UmpireId, Partial<Look>> = {
  bettina: { style: "bob", woman: true, glasses: true, eye: "#4f7f9c", lips: "#b4434f" },
  horace: { style: "part", moustache: true, eye: "#5a6f4a", jaw: 0.95 },
  nalini: { style: "ringlets", woman: true, lips: "#a83246", earrings: true },
  tavita: { style: "tied", beard: 3, jaw: 1.08 },
  osric: { eye: "#5b7f94", jaw: 1.12 },
  perpetua: { woman: true, eye: "#2e1c12", lips: "#8f3a44", earrings: true },
  magnus: { style: "tied", eye: "#4a86a8", jaw: 0.98, beard: 1 },
  hyacinth: { style: "bun", woman: true, eye: "#4a5a3a", lips: "#a34a50" },
  cornelius: { style: "afro", beard: 1 },
  dulcie: { style: "part", woman: true, lips: "#c25a5e" },
};
const cast = new Map<UmpireId, Umpire>();
export function umpire(id: UmpireId): Umpire {
  let u = cast.get(id);
  if (!u) {
    const f = FACTS[id];
    u = {
      ...f, look: { beard: 0, woman: false, jaw: 1, eye: "#3a2415", hat: "none", hatColours: ["#f7f4ea", "#1f2d4f"], style: "crop", age: clamp((f.age - 30) / 40), skin: f.skin, hair: f.hair, broad: f.broad, tall: f.tall, ...LOOKS[id] },
      wear: { top: "whites", main: id === "magnus" ? "#ffffff" : "#f4f2e9", second: "#ffffff", long: true, legs: "#1b222b", shoes: id === "nalini" ? "#f2c230" : "#141414" },
    };
    cast.set(id, u);
  }
  return u;
}

/** A point that visits places in turn: [when, x, y]. */
type Stop = readonly [k: number, x: number, y: number];
function visit(k: number, stops: readonly Stop[]): P {
  let a = stops[0]!;
  for (const b of stops) { if (k < b[0]) { const u = smooth((k - a[0]) / (b[0] - a[0] || 1)); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; } a = b; }
  return [a[1], a[2]];
}
const LX = -62, LY = 212, RX = 74, RY = 218;
const arm = (to: P, hand: Hand = "fist", more: Partial<Arm> = {}): Arm => ({ to, hand, ...more });
const calm: Face = { smile: 0.05, open: 0, eyes: 0.86, brow: 0.05 };
const face = (f: Partial<Face>): Face => ({ ...calm, ...f });
type Act = (k: number, t: number) => Partial<Pose>;
/** The right arm goes by its stops, and the finger comes out near the end. Every "out" ends high over the shoulder, so it can never be mistaken. */
const raise = (k: number, stops: readonly Stop[], from = 0.55, before: Hand = "fist"): Arm => arm(visit(k, [...stops, [DECIDED, 90, -190]]), k > from ? "point" : before);
const away = (k: number, a: number, b: number) => ramp(k, a, a + 0.12) * (1 - ramp(k, b - 0.12, b));
/** A shake of the head, over by the middle of the signal. */
const no = (k: number) => Math.sin(k * 15) * 0.42 * (1 - ramp(k, 0.32, 0.46));

const ACTS: Record<UmpireId, { think: Act; out: Act; no: Act }> = {
  bettina: {
    think: (_, t) => ({ face: face({ gaze: [-0.4, 0.9], eyes: 0.8, brow: 0.2 }), nod: -0.35, turn: -0.12, l: arm([-30, 128], "grip"), r: arm([42 + Math.sin(t / 160) * 5, 112 + Math.sin(t / 105) * 3], "grip") }),
    out: (k) => { const up = ramp(k, 0.1, 0.38); return { face: face({ gaze: [lerp(-0.4, 0.2, up), lerp(0.9, -0.1, up)], brow: lerp(0.2, 0.75, ramp(k, 0.3, 0.6)), smile: 0.3 }), nod: lerp(-0.35, 0.12, up), tilt: 0.07 * ramp(k, 0.4, 0.8), l: arm([-30, 128], "grip"), r: raise(k, [[0, 42, 112], [0.3, 112, 60], [0.5, 104, -70]]) }; },
    no: (k, t) => { const q = ramp(k, 0.42, 0.6); return { face: face({ smile: 0.55, gaze: [-0.4 * q, 0.9 * q] }), turn: no(k), nod: -0.35 * q, l: arm([-30, 128], "grip"), r: arm([40 + Math.sin(t / 90) * 8 * q, 116], "grip") }; },
  },
  horace: {
    think: (_, t) => ({ face: face({ smile: 0.2, open: 0.08 + 0.08 * Math.max(0, Math.sin(t / 130)), brow: 0.35 }), l: arm([-104, 178]), r: arm([44, 44 + Math.sin(t / 900) * 8], "grip") }),
    out: (k) => { const q = away(k, 0.02, 0.5); return { face: face({ brow: lerp(0.7, 0.2, ramp(k, 0.5, 0.75)), gaze: [-0.7 * q, 0.7 * q], open: 0.12 * q }), turn: -0.35 * q, l: arm(visit(k, [[0, -104, 178], [0.25, -14, 110], [0.42, -14, 110], [0.7, -58, 118]]), k > 0.1 ? "grip" : "fist"), r: raise(k, [[0, 44, 44], [0.25, 18, 104], [0.4, 26, 108], [0.55, 104, 40]], 0.56, k < 0.42 ? "grip" : "open") }; },
    no: (k) => ({ face: face({ smile: 0.6, brow: 0.7 }), turn: no(k), l: arm([-104, 178]), r: arm(visit(k, [[0, 74, 200], [0.35, 58, 208], [0.65, 118, -34]]), "grip") }),
  },
  nalini: {
    think: (_, t) => ({ face: { smile: 0.55, open: 0.06, eyes: 0.1, brow: 0.45 }, tilt: Math.sin(t / 420) * 0.09, l: arm([-58, 190]), r: arm([70 + Math.sin(t / 420) * 24, 128 + Math.cos(t / 210) * 14], "point") }),
    out: (k) => ({ face: face({ smile: 0.4, eyes: lerp(0.1, 1, ramp(k, 0.4, 0.56)), brow: lerp(0.4, 0.7, k) }), tilt: Math.sin(k * 12) * 0.08 * (1 - ramp(k, 0.5, 0.7)), nod: 0.14 * ramp(k, 0.6, 0.8), l: arm(visit(k, [[0, -58, 190], [0.2, -120, 70], [0.36, -92, 120], [0.52, -140, 40], [0.8, -128, 76]]), "flat"), r: arm(visit(k, [[0, 60, 130], [0.14, 128, 40], [0.28, 58, 96], [0.42, 146, 30], [0.56, 62, 120], [0.72, 98, -204], [DECIDED, 90, -190]]), "point") }),
    no: (k, t) => ({ face: face({ smile: 0.8, open: 0.12, brow: 0.5 }), turn: no(k), tilt: Math.sin(t / 380) * 0.05, l: arm(visit(k, [[0, LX, LY], [0.5, -132, 60], [1, -120, 84]]), "flat"), r: arm(visit(k, [[0, RX, RY], [0.5, 132, 56], [0.7, 64, 96], [1, 124, 80]]), "flat") }),
  },
  tavita: {
    think: (_, t) => ({ face: face({ smile: -0.3, brow: 0.85, eyes: 0.95 }), tilt: 0.05, l: arm([-14, 146 + Math.sin(t / 260) * 5], "flat"), r: arm([16, 150 - Math.sin(t / 260) * 5], "flat") }),
    out: (k) => ({ face: face({ smile: lerp(-0.4, -0.75, k), brow: 1, eyes: 0.8, gaze: [-0.3, 0.3] }), tilt: 0.13 * ramp(k, 0.05, 0.4), nod: -0.2, l: arm(visit(k, [[0, LX, LY], [0.28, 16, 72]]), "flat"), r: raise(k, [[0, RX, RY], [0.42, 74, 210], [0.62, 104, 0]], 0.6) }),
    no: (k, t) => ({ face: { ...FACES.beam, eyes: 0.4 }, turn: no(k), nod: 0.14 * ramp(k, 0.4, 0.6), l: arm(visit(k, [[0, LX, LY], [0.45, -12, 78], [1, -12, 78 + Math.sin(t / 150) * 2]]), "flat"), r: arm(visit(k, [[0, RX, RY], [0.55, 22, 92]]), "flat") }),
  },
  osric: {
    think: (_, t) => ({ face: face({ smile: 0.25, gaze: [0.4, -1], open: 0.1, brow: 0.7 }), nod: 0.55, turn: 0.2, l: arm([-104, 120], "grip"), r: arm([160, 74 + Math.sin(t / 500) * 4], "flat", { bend: 1 }) }),
    out: (k) => { const q = ramp(k, 0.02, 0.28); return { face: face({ smile: 0.3, gaze: [0.4 * q, -q], open: 0.24 * ramp(k, 0.3, 0.6), brow: 0.85 }), nod: 0.7 * q, turn: 0.24 * q, l: arm([-104, 120], "grip"), r: raise(k, [[0, RX, RY], [0.42, 80, 206], [0.6, 110, 0]]) }; },
    no: (k, t) => { const q = ramp(k, 0.4, 0.6); return { face: face({ smile: 0.7, gaze: [0.5 * q, -0.7 * q], brow: 0.5 }), turn: no(k), nod: 0.45 * q, l: arm([-104, 120], "grip"), r: arm(visit(k, [[0, RX, RY], [0.6, 160, 74], [1, 160, 74 + Math.sin(t / 300) * 4]]), "flat", { bend: 1 }) }; },
  },
  perpetua: {
    think: (_, t) => ({ face: face({ eyes: 0.5 + 0.12 * Math.sin(t / 700), brow: -0.35, smile: 0 }), tilt: 0.1, l: arm([-58, 150], "grip"), r: arm([58, 150], "grip") }),
    out: (k) => { const q = ramp(k, 0.5, 0.66); return { face: face({ brow: lerp(0, 0.35, ramp(k, 0.7, 0.9)), smile: lerp(0, 0.45, ramp(k, 0.8, 0.95)), gaze: [0.95 * q, -0.8 * q] }), turn: 0.34 * q, l: arm(visit(k, [[0, LX, LY], [0.55, -58, 206], [DECIDED, 44, 66]]), k > 0.62 ? "grip" : "fist"), r: arm(visit(k, [[0, RX, RY], [0.2, 118, 90], [0.46, 84, -196]]), k > 0.34 ? "point" : "fist") }; },
    no: (k) => ({ face: face({ smile: 0.35, brow: 0.3, gaze: [0, 0.8 * ramp(k, 0.4, 0.6)] }), turn: no(k), l: arm(visit(k, [[0, LX, LY], [0.55, -84, 104]]), "grip"), r: arm(visit(k, [[0, RX, RY], [0.55, 84, 104]]), "grip") }),
  },
  magnus: {
    think: (_, t) => ({ face: { smile: 0.6, open: 0, eyes: 0.72, brow: 0.35, gaze: [0.8, -0.3] }, turn: 0.42, tilt: -0.05, nod: 0.12, l: arm([-92, 196]), r: arm([46, -78 + Math.sin(t / 300) * 6], "flat") }),
    out: (k) => ({ face: { smile: lerp(0.35, 0.8, ramp(k, 0.75, 0.9)), open: 0, eyes: 0.6, brow: 0.45 }, nod: 0.14 * ramp(k, 0.5, 0.8), turn: -0.16 * ramp(k, 0.5, 0.7), l: arm(visit(k, [[0, LX, LY], [0.5, -66, 200], [0.74, -92, 192]])), r: raise(k, [[0, RX, RY], [0.52, 74, 200], [0.62, 128, 90]], 0.56) }),
    no: (k, t) => { const y = Math.sin(t / 220) * 10; return { face: { smile: 0.95, open: 0.2, eyes: 0.6, brow: 0.5 }, turn: no(k), nod: 0.12, l: arm(visit(k, [[0, LX, LY], [0.55, -138, 20], [1, -138, 20 + y]]), "open"), r: arm(visit(k, [[0, RX, RY], [0.55, 138, 16], [1, 138, 16 + y]]), "open") }; },
  },
  hyacinth: {
    think: (_, t) => ({ face: face({ brow: -0.45, smile: -0.1, eyes: 0.74 }), nod: -0.12, turn: Math.sin(t / 900) * 0.2, l: arm([-20, 126], "grip"), r: arm([48 + Math.sin(t / 140) * 3, 118], "grip") }),
    out: (k) => { const q = away(k, 0.14, 0.66); return { face: face({ brow: -0.75, smile: -0.35, open: 0.2 * q, eyes: 0.95 }), turn: 0.55 * q, lean: 0.04 * q, l: arm(visit(k, [[0, -20, 126], [0.3, -92, 190]])), r: raise(k, [[0, RX, RY], [0.28, 250, 6], [0.54, 256, -2]], 0.12) }; },
    no: (k) => ({ face: face({ smile: 0.75 * ramp(k, 0.4, 0.6), brow: 0.35 }), turn: no(k), l: arm(visit(k, [[0, -20, 126], [0.6, -92, 34]]), "grip"), r: arm([64, 190]) }),
  },
  cornelius: {
    think: (_, t) => ({ face: face({ smile: 0.4, gaze: [0.2, 1], brow: 0.4 }), nod: -0.4, l: arm([-82, 206]), r: arm([18, 170 - Math.abs(Math.sin(t / 240)) * 16], "flat") }),
    out: (k) => { const q = ramp(k, 0.42, 0.6); return { face: face({ smile: lerp(0.2, -0.45, ramp(k, 0.3, 0.6)), brow: 0.6, gaze: [0.2, 1 - q] }), nod: -0.45 * (1 - q), l: arm([-82, 206]), r: raise(k, [[0, 74, 210], [0.12, 18, 172], [0.19, 18, 150], [0.26, 18, 172], [0.33, 18, 150], [0.4, 18, 172], [0.58, 108, 40]], 0.52, "flat") }; },
    no: (k, t) => { const q = ramp(k, 0.4, 0.6); return { face: face({ smile: 0.95, open: 0.14, gaze: [0.2, 0.9 * q], brow: 0.45, eyes: 0.65 }), turn: no(k), nod: -0.3 * q, l: arm([-82, 206]), r: arm(visit(k, [[0, 74, 210], [0.5, 18, 168], [1, 18, 168 - Math.abs(Math.sin(t / 200)) * 12]]), "flat") }; },
  },
  dulcie: {
    think: (_, t) => ({ face: face({ open: 0.05, brow: 0.5 }), tilt: 0.12, turn: 0.2 + Math.sin(t / 800) * 0.15, l: arm([24, 122], "flat"), r: arm([34, 8]) }),
    out: (k) => ({ face: face({ open: 0.3 * (1 - ramp(k, 0.2, 0.3)) + 0.26 * ramp(k, 0.7, 0.8), brow: lerp(0.2, 0.9, away(k, 0.2, 0.7)) }), tilt: 0.16 * away(k, 0.2, 0.66), turn: 0.6 * away(k, 0.24, 0.64), l: arm([LX, LY]), r: raise(k, [[0, RX, RY], [0.2, 116, 24], [0.4, 118, 40], [0.6, 114, 20]], 0.12) }),
    no: (k) => ({ face: face({ smile: 0.35, open: 0.26 * (1 - ramp(k, 0.7, 0.8)), brow: 0.8 }), turn: no(k), tilt: 0.12 * ramp(k, 0.5, 0.7), l: arm(visit(k, [[0, LX, LY], [0.6, -138, 92]]), "open"), r: arm(visit(k, [[0, RX, RY], [0.6, 138, 88]]), "open") }),
  },
};
const revoke: Act = (k, t) => ({ face: face({ smile: -0.15, brow: 0.5 }), nod: -0.12, l: arm(visit(k, [[0, LX, LY], [0.55, 62, 34], [1, 62, 36 + Math.sin(t / 300)]]), "flat"), r: arm(visit(k, [[0, RX, RY], [0.4, RX, RY], [0.95, -60, 40]]), "flat") });
const HALF = 108, TOP = 14, FOOT = 152;
const inAir: Act = (k) => {
  const [x, y] = visit(clamp(k / 0.9), [[0, 8, TOP], [0.3, HALF, TOP], [0.68, HALF, FOOT], [1, 8, FOOT]]);
  return { face: face({ brow: 0.35, smile: 0.1 }), l: arm([-x, y], "point"), r: arm([x, y], "point") };
};

/** The body at a moment of a signal. */
export function umpirePose(id: UmpireId, signal: Signal, k: number, t: number): Pose {
  const a = ACTS[id], act = signal === "REVOKE" ? revoke : signal === "UPSTAIRS" ? inAir : signal === "OUT" ? a.out : signal === "NOT_OUT" ? a.no : a.think;
  return { l: arm([LX, LY]), r: arm([RX, RY]), face: calm, turn: -0.06, tilt: Math.sin(t / 700) * 0.015, ...act(clamp(k), t) };
}

/** Draws in the place of the head: (0, 0) is its middle, and `X` moves a point of the face round as the head turns. */
function onHead(g: Ctx, p: Pose, draw: (X: (x: number) => number) => void): void {
  const tilt = p.tilt ?? 0, lean = p.lean ?? 0, nod = p.nod ?? 0, yaw = clamp(p.turn ?? 0, -1, 1) * 0.72;
  g.save(); g.translate(Math.sin(tilt + lean * 0.35) * 58, -62 - nod * 3); g.rotate(tilt + lean * 0.35);
  if (nod) g.scale(1, 1 - Math.abs(nod) * 0.08);
  if (nod > 0.15) g.translate(0, -nod * 4);
  draw((x) => 36 * Math.sin(Math.asin(clamp(x / 36, -1, 1)) + yaw)); g.restore();
}
const line = (g: Ctx, colour: string, wide: number, d: string) => { g.strokeStyle = colour; g.lineWidth = wide; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(new Path2D(d)); };
const fill = (g: Ctx, colour: string, d: string) => { g.fillStyle = colour; g.fill(new Path2D(d)); };
const dot = (g: Ctx, colour: string, x: number, y: number, r: number) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const say = (g: Ctx, text: string, x: number, y: number, size: number, colour: string) => { g.font = `700 ${size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = colour; g.fillText(text, x, y); };
const TIES: Record<UmpireId, string> = { bettina: "#a3243b", horace: "#39613f", nalini: "#6a3b86", tavita: "#1c5d78", osric: "#7a5528", perpetua: "#1f2d4f", magnus: "#b88a2c", hyacinth: "#23543f", cornelius: "#c22f39", dulcie: "#b4602f" };

/** The coat, and what each of them wears over it. */
function coat(g: Ctx, id: UmpireId): void {
  const tie = TIES[id];
  if (id === "cornelius") fill(g, tie, "M0 22L-25 9V38ZM0 22L25 9V38ZM-6 16H6V29H-6Z");
  else { fill(g, tie, "M-7 24H7L11 96L0 112L-11 96Z"); g.fillStyle = "rgba(255,240,200,0.6)"; g.fillRect(-9, 58, 18, 5); g.fillRect(-10, 74, 20, 5); }
  line(g, "rgba(40,50,80,0.4)", 2.4, "M-26 4L0 124L26 4M0 124V236M24 76H58V112H24Z");
  g.fillStyle = "#b51f22"; g.fillRect(32, 62, 6, 20); g.fillStyle = "#1b222b"; g.fillRect(43, 66, 5, 16);
  for (const y of [146, 178]) dot(g, "#1b222b", 6, y, 3.4);
  const knit = (c: string, wide: number, d: string) => { line(g, mix(c, "#0b1030", 0.35), wide + 4, d); line(g, c, wide, d); };
  if (id === "horace") {
    // Four jumpers, one for each bowler who asked nicely.
    ["#c23b3b", "#e8d9a8", "#2f6a9c", "#4f8a55"].forEach((c, i) => knit(c, 17, `M-66 ${158 + i * 17}q66 15 132 0`));
    for (const [c, x, long] of [["#4f8a55", -10, 66], ["#c23b3b", 8, 76], ["#2f6a9c", 24, 58]] as const) knit(c, 14, `M0 188Q${x} 214 ${x * 1.5} ${188 + long}`);
    fill(g, "#e8d9a8", "M-13 178H15V199H-13Z");
  } else if (id === "perpetua") {
    fill(g, "#2a2f3a", "M-54 184H54V200H-54Z");
    for (let i = 0; i < 6; i += 1) { const x = -44 + i * 17.6; fill(g, i % 2 ? "#e7bb5f" : "#d9dee6", `M${x - 6.5} 180h13v26h-13Z`); dot(g, "#c22f39", x, 186, 3); g.fillStyle = "#10141c"; g.fillRect(x - 4, 193, 8, 7); }
  } else if (id === "hyacinth") { line(g, "#23543f", 4, "M-22 -8Q-20 70 -30 92M22 -8Q14 70 -30 92"); fill(g, "#d9a92e", "M-42 92H-20V99H-28A10 10 0 1 1 -42 100Z"); line(g, "#7a5510", 2.4, "M-42 92H-20"); dot(g, "#7a5510", -32, 108, 3); }
  else if (id === "magnus") line(g, "#b88a2c", 4, "M-58 14Q-46 40 -28 6M58 14Q46 40 28 6");
  else if (id === "bettina") line(g, "#c8202f", 3.6, "M-32 -14Q-40 20 -14 54Q0 66 14 54Q40 20 32 -14");
}
/** Things about the head that a plain look does not have. */
function trim(g: Ctx, u: Umpire, p: Pose, L: Light): void {
  const { id } = u, yaw = (p.turn ?? 0) * 0.72, wide = id === "nalini";
  onHead(g, p, (X) => {
    if (id === "bettina") for (const e of [-1, 1]) line(g, "#c8202f", 3, `M${X(e * 27)} -3Q${e * 41} 14 ${e * 33} 46`);
    if (id === "osric") { glow(g, 42 * Math.sin(yaw), 13, 15, "#e0402c", 0.75); for (const e of [-1, 1]) glow(g, X(e * 20), 12, 13, "#e0503c", 0.4); }
    if (id === "osric" || wide) {
      g.save(); g.translate(0, wide ? 1 : 6); g.scale(wide ? 1.5 : 1.26, wide ? 1.22 : 1.3);
      drawHat(g, { ...u.look, hat: "sunhat", hatColours: wide ? ["#fbf3dc", "#6a3b86"] : ["#e9d8ad", "#6b4a2a"] }, L, Math.sin(yaw), false, true); g.restore();
      if (wide) for (const [x, c] of [[25, "#f2c230"], [36, "#e0607a"]] as const) { for (let i = 0; i < 5; i += 1) dot(g, c, x + Math.cos(i * 1.26) * 5, -38 + Math.sin(i * 1.26) * 5, 4); dot(g, "#7a4a1c", x, -38, 3); }
    }
    if (id === "dulcie") {
      for (const x of [-24, -18, -20, -13, 24, 18, 20, 13, -4, 5]) dot(g, "rgba(168,84,40,0.6)", X(x), 9 + ((x * x) % 9), 1.5);
      // Sunglasses the size of saucers, with the ground in them.
      for (const e of [-1, 1]) {
        const x = X(e * 16.5), w = 17.5 * clamp(Math.cos(e * 0.45 + yaw) + 0.12, 0.4, 1), c = g.createLinearGradient(0, -22, 0, 12); c.addColorStop(0, "#1c2440"); c.addColorStop(0.55, "#8a4a5c"); c.addColorStop(1, "#f0a860");
        g.fillStyle = c; g.strokeStyle = "#e9dcc4"; g.lineWidth = 4; g.beginPath(); g.ellipse(x, -4, w, 16.5, 0, 0, TAU); g.fill(); g.stroke(); line(g, "rgba(255,255,255,0.75)", 3, `M${x - w * 0.5} -10L${x - w * 0.1} -15`);
      }
      line(g, "#e9dcc4", 4, `M${X(-4)} -6H${X(4)}`);
    }
  });
  if (id === "dulcie") {
    // The plait, over one shoulder and most of the way to the belt.
    for (let i = 0; i < 12; i += 1) { const y = -40 + i * 15.6, x = -36 - Math.sin(i / 3.4) * 9 + i * 1.1, r = 17 - i * 0.6; for (const e of [1, -1]) { g.fillStyle = mix(u.hair, e > 0 ? L.shade : L.key, e > 0 ? 0.34 : 0.14); g.beginPath(); g.ellipse(x + e * 6, y, r * 0.82, r, e * 0.62, 0, TAU); g.fill(); } }
    fill(g, "#e0607a", "M-38 146h18v10h-18Z"); fill(g, u.hair, "M-37 156l8 32l8 -32Z");
  }
}
const note = (g: Ctx, x: number, y: number, a: number, c: string) => { g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.fillStyle = c; g.beginPath(); g.ellipse(-8, 14, 8, 6, -0.4, 0, TAU); g.ellipse(14, 9, 8, 6, -0.4, 0, TAU); g.fill(); line(g, c, 4, "M-1 13V-18L21 -23V8M-1 -10L21 -15"); g.restore(); };
const paper = (g: Ctx, x: number, y: number, a: number, w: number, h: number) => { g.translate(x, y); g.rotate(a); g.fillStyle = "rgba(8,14,34,0.28)"; g.fillRect(-w / 2 + 4, -h / 2 + 6, w, h); g.fillStyle = "#fbf6e6"; g.fillRect(-w / 2, -h / 2, w, h); };
const pencil = (g: Ctx, [x, y]: P, c: string) => { g.save(); g.translate(x, y); g.rotate(2.2); fill(g, c, "M-26 -4H22V4H-26Z"); fill(g, "#2a1c12", "M22 -4L34 0L22 4Z"); g.restore(); };

/** What is in their hands. The near hands are drawn after it, so they hold it. */
type Carry = (g: Ctx, s: Signal, k: number, t: number, h: { l: P; r: P }, full: boolean) => void;
const HOLDS: Partial<Record<UmpireId, Carry>> = {
  bettina(g, s, k, _, h) {
    g.save(); paper(g, h.l[0] + 26, h.l[1] + 8, -0.1, 84, 70);
    g.fillStyle = "#1b222b"; for (const n of [0, 6, 3, 11, 14, 15, 18]) g.fillRect(-34 + (n % 5) * 11, -22 + Math.floor(n / 5) * 11, 11, 11);
    line(g, "rgba(30,40,70,0.55)", 1.4, "M-34 -22H21V22H-34ZM-23 -22V22M-12 -22V22M-1 -22V22M10 -22V22M-34 -11H21M-34 0H21M-34 11H21M27 -20H38M27 -10H38M27 0H36M27 10H38"); g.restore();
    if (s !== "OUT" || k < 0.3) pencil(g, h.r, "#e7a92e");
  },
  horace(g, s, k, _, h) {
    if (s === "NOT_OUT") {
      if (k < 0.35) return;
      g.translate(h.r[0], h.r[1] - 20); g.rotate(-0.2); fill(g, "#e8eef4", "M-22 34V-6Q-22 -16 -16 -16V-42Q-16 -50 -9 -50Q-3 -50 -3 -42V-48Q-3 -56 5 -56Q12 -56 12 -48V-42Q12 -48 19 -48Q25 -48 25 -40V34ZM-22 6L-40 -10Q-46 -18 -38 -22Q-32 -24 -22 -12Z"); fill(g, "#2f6a9c", "M-24 26H27V42H-24Z"); line(g, "rgba(40,60,90,0.5)", 2, "M-16 -26H-4M-2 -30H11M13 -26H24M-20 -6H24M-3 -40V-16M12 -44V-16");
    } else {
      const u = s === "OUT" ? ramp(k, 0.26, 0.4) : 0; g.translate(lerp(h.r[0], h.l[0], u) - 4, lerp(h.r[1], h.l[1], u) - 16);
      fill(g, "#c98f4a", "M-30 12L4 -24L32 12Z"); fill(g, "#fbe9c4", "M-26 3L4 -20L28 3ZM-30 13H32V21H-30Z"); fill(g, "#5f9a45", "M-30 5q10 -6 18 0t18 0t26 0V10H-30Z"); fill(g, "#e2574a", "M-26 9H28V13H-26Z");
      if (s === "THINK") dot(g, "#f4f2e9", 4, -27, 9);
    }
  },
  nalini(g, s, k, t, h) {
    if (s === "OUT") note(g, h.r[0] + 58, -196 - ramp(k, 0.7, 1) * 30, ramp(k, 0.7, 0.82), "#ffe08a");
    else for (let i = 0; i < 3; i += 1) { const q = (t / 2600 + i / 3) % 1; note(g, -112 - i * 16 + Math.sin(q * 7 + i) * 14, -q * 150, Math.sin(q * Math.PI), ["#ffe08a", "#ff9db0", "#bfe3ff"][i]!); }
  },
  osric(g, s, k, t, h) {
    // An umbrella, rolled, on the sunniest day of the year.
    const [x, y] = h.l; g.save(); g.translate(x, y); line(g, "#5b3a1c", 9, "M0 14V-16q0 -16 -15 -16q-13 0 -13 12"); fill(g, "#23467a", "M-15 16H15L4 236H-4Z"); line(g, "rgba(255,255,255,0.3)", 2.4, "M-6 20L-1 226"); line(g, "#c9a24a", 4, "M-13 60H12"); line(g, "#c8ced8", 4, "M0 236V256"); g.restore();
    if (s === "OUT") for (let i = 0; i < 7; i += 1) { const q = (t / 3000 + i / 7) % 1; line(g, `rgba(255,255,255,${ramp(k, 0.8, 1) * Math.sin(q * Math.PI)})`, 2.6, `M${(i % 2 ? 96 : -214) + i * 17 + Math.sin(q * 6 + i) * 12} ${q * 330 - 220}h14m-3.5 -6l-7 12m0 -12l7 12`); }
  },
  perpetua(g, s, k, _, h) {
    if (s === "OUT") {
      if (k < 0.6) return;
      // The spirit level says yes.
      g.save(); g.globalAlpha = ramp(k, 0.6, 0.68); g.translate(h.l[0] + 8, h.l[1] - 18); fill(g, "#e7bb2f", "M-52 -11H52V11H-52Z"); fill(g, "#c8f08a", "M-20 -7H20V7H-20Z"); line(g, "#3a5a1a", 1.6, "M-9 -7V7M9 -7V7"); dot(g, "#f8ffe8", Math.sin(k * 40) * 9 * (1 - ramp(k, 0.7, 0.9)), 0, 5.5); g.restore();
      const x = h.r[0] + 34; g.globalAlpha = ramp(k, 0.8, 0.9); line(g, "#ffe08a", 4, `M${x} -236V-120h78M${x} -138h18v18`); say(g, "90\u00b0", x + 48, -164, 38, "#ffe08a"); return;
    }
    const y = (h.l[1] + h.r[1]) / 2 - 8; if (s === "NOT_OUT") g.globalAlpha = ramp(k, 0.4, 0.55);
    line(g, "#e7bb2f", 15, `M${h.l[0]} ${y}H${h.r[0]}`); let d = ""; for (let i = 1; h.l[0] + i * 8 < h.r[0]; i += 1) d += `M${h.l[0] + i * 8} ${y - 7}v${i % 3 ? 6 : 11}`; line(g, "#4a3a10", 1.8, d);
    if (s === "NOT_OUT") { dot(g, "#c98f4a", 0, y - 30, 22); for (const [x, q] of [[-9, -4], [7, -8], [2, 7], [-5, 9], [12, 4]] as const) dot(g, "#8a5a28", x, y - 30 + q, 2.6); }
  },
  hyacinth(g, s, k, _, h) {
    if (s === "OUT") return;
    const n = s === "NOT_OUT"; g.save(); paper(g, h.l[0] + (n ? 0 : 22), h.l[1] - (n ? 34 : -4), n ? -0.08 : 0.06, 86, 74);
    if (n && k > 0.4) { say(g, "7/10", 0, -8, 40, "#c8202f"); line(g, "#c8202f", 5, "M-16 22L-6 30L18 12"); } else line(g, "rgba(30,40,70,0.4)", 2, "M-32 -22H30M-32 -8H24M-32 6H30M-32 20H12"); g.restore();
    if (!n) pencil(g, h.r, "#c8202f");
  },
  cornelius(g, s, k, _, __, full) {
    const y = full ? 214 : 192, size = full ? 1.36 : 1; drawStumps(g, 18, y + 204 * size, size, -1, 1);
    // Gerald and Maureen.
    for (const e of [-1, 1]) for (const q of [-4, 4]) { const x = 18 + e * 15 * size + q; dot(g, "#ffffff", x, y - 3, 3.4); dot(g, "#1b120c", x, y - (s === "OUT" && k > 0.45 ? 2 : 4), 1.7); }
  },
  magnus(g, s, k, _, h) {
    const a = s === "OUT" ? ramp(k, 0.78, 0.86) * (1 - ramp(k, 0.94, 1) * 0.5) : 0, r = 34 * a, x = h.r[0] + 4, y = h.r[1] - 46; if (!a) return;
    g.save(); g.globalCompositeOperation = "lighter"; glow(g, x, y, 90, "#fff0c0", 0.8 * a); g.restore(); line(g, `rgba(255,255,255,${a})`, 4, `M${x - r} ${y}h${r * 2}M${x} ${y - r}v${r * 2}`);
  },
};
/** The screen in the air, as far round as the fingers have got. */
function inAirBox(g: Ctx, k: number): void {
  const e = clamp(k / 0.9), top = clamp(e / 0.3) * HALF, side = clamp((e - 0.3) / 0.38) * (FOOT - TOP), low = clamp((e - 0.68) / 0.32) * HALF; let d = "";
  for (const q of [-1, 1]) d += `M0 ${TOP}H${q * top}${side ? `V${TOP + side}` : ""}${low ? `H${q * (HALF - low)}` : ""}`;
  g.globalCompositeOperation = "lighter"; line(g, "rgba(120,190,255,0.35)", 14, d); line(g, "#eaf5ff", 4, d);
}

/** One umpire in any pose, dressed, with nothing in the hands but what `hold` draws. `full` shows them to the boots, 560 units below the neck. */
export function drawPosed(g: Ctx, x: number, y: number, s: number, id: UmpireId, pose: Pose, L: Light, full = false, hold?: (g: Ctx, hands: { l: P; r: P }) => void): { l: P; r: P } {
  const u = umpire(id), p: Pose = full ? { ...pose, feet: [[-44, 556], [44, 556]] } : pose;
  if (full) { g.fillStyle = "rgba(2,6,20,0.4)"; g.beginPath(); g.ellipse(x, y + 560 * s * u.tall, 120 * s, 16 * s, 0, 0, TAU); g.fill(); }
  return drawPerson(g, x, y, s, u.look, u.wear, p, L, (gg, h) => {
    if (full && id === "nalini") for (const e of [-1, 1]) limb(gg, [e * 40, 452], [e * 43, 534], 24, 21, "#f2c230", L);
    if (p.back) return;
    coat(gg, id); trim(gg, u, p, L);
    if (hold) { gg.save(); hold(gg, h); gg.restore(); }
  });
}
/** One umpire, `k` of the way through a signal, with the hollow of the neck at (x, y) and `s` pixels to a unit. Returns where the hands ended up. */
export function drawUmpire(g: Ctx, x: number, y: number, s: number, id: UmpireId, signal: Signal, k: number, t: number, L: Light, full = false): { l: P; r: P } {
  const pose = umpirePose(id, signal, k, t), round = id === "magnus" && signal === "OUT" ? Math.cos(smooth((k - 0.04) / 0.42) * TAU) : 1;
  if (round < 0) pose.back = true;
  g.save(); g.translate(x, 0); g.scale(Math.max(0.16, Math.abs(round)), 1);
  const [l, r] = Object.values(drawPosed(g, 0, y, s, id, pose, L, full, (gg, h) => { if (signal === "UPSTAIRS") inAirBox(gg, k); else if (signal !== "REVOKE") HOLDS[id]?.(gg, signal, clamp(k), t, h, full); })) as [P, P];
  g.restore();
  return { l: [l[0] + x, l[1]], r: [r[0] + x, r[1]] };
}

/** What is painted on each mug upstairs. */
const MUGS: Record<UmpireId, string> = { bettina: "7 ACROSS", horace: "SPARE", nalini: "ENCORE", tavita: "SORRY", osric: "SUNNY", perpetua: "248 ML", magnus: "ME", hyacinth: "10/10", cornelius: "G + M", dulcie: "BEST U..." };
export type Booth = {
  /** The lamp on the desk. Red is out, green is not out, as the recorded decision has it. */
  light: "none" | "red" | "green";
  /** Fills the big screen: drawn about its middle, `w` by `h`, already clipped. */
  picture?: (g: Ctx, w: number, h: number) => void;
  /** Words along the foot of the screen, and whether the umpire is speaking. */
  strip?: string; talk?: boolean; hour?: { sky: string };
};
const LAMP: Light = { side: 1, key: "#dcecff", shade: "#070b1e", rim: "#8fc4ff", depth: 0.56, rimAmount: 0.7 };
/** The third umpire's room: a dark wall of screens, one big one, a desk, a lamp and a mug. Fits a wide picture and a phone. */
export function drawBooth(v: View, id: UmpireId, o: Booth): void {
  const { g, w, t } = v, tall = w < 1050, on = o.light === "red" ? "#ff3b30" : o.light === "green" ? "#3ddc6a" : null;
  const sw = tall ? 620 : 720, sh = sw * 0.56, sx = tall ? 0 : Math.min(300, w / 2 - sw / 2 - 40), sy = tall ? 292 : 318, px = tall ? -120 : sx - sw / 2 - 210, py = tall ? 650 : 520, ps = tall ? 1.12 : 1.36, desk = tall ? 792 : 760, low = tall ? 104 : 146;
  v.layer(0.5, () => {
    const c = g.createLinearGradient(0, 0, 0, HEIGHT); c.addColorStop(0, "#0b1226"); c.addColorStop(1, "#17213f"); g.fillStyle = c; g.fillRect(-1200, -200, 2400, 1400);
    // The small screens behind: the ground from other sides.
    for (let i = 0; i < 24; i += 1) {
      const x = -1080 + (i % 8) * 280, y = 40 + Math.floor(i / 8) * 180, k = ((i * 37) % 7) * 5, box = (colour: string, top: number, high: number, in1 = 7) => { g.fillStyle = colour; g.fillRect(x + in1, y + top, 250 - in1 * 2, high); };
      box("#050914", 0, 150, 0); box(mix(o.hour?.sky ?? "#2f5f9c", "#0b1226", 0.45), 7, 60); box("#2c6a3c", 60, 83);
      fill(g, "rgba(214,190,130,0.75)", `M${x + 105 + k} ${y + 62}h20L${x + 160 - k} ${y + 143}h-78Z`); box("rgba(9,16,38,0.42)", 0, 150, 0);
    }
  });
  v.layer(0.9, () => {
    glow(g, sx, sy, sw * 0.86, "#6fb1ff", 0.32);
    g.fillStyle = "#04070f"; g.beginPath(); g.roundRect(sx - sw / 2 - 16, sy - sh / 2 - 16, sw + 32, sh + 32, 14); g.fill(); g.strokeStyle = on ?? "#3a4a70"; g.lineWidth = on ? 8 : 3; g.stroke();
    g.save(); g.beginPath(); g.rect(sx - sw / 2, sy - sh / 2, sw, sh); g.clip(); g.translate(sx, sy); g.fillStyle = "#12203c"; g.fillRect(-sw / 2, -sh / 2, sw, sh);
    g.save(); o.picture?.(g, sw, sh); g.restore();
    if (o.strip) { g.fillStyle = "rgba(5,10,24,0.86)"; g.fillRect(-sw / 2, sh / 2 - 50, sw, 50); say(g, o.strip, 0, sh / 2 - 24, 32, "#ffffff"); }
    fill(g, "rgba(255,255,255,0.06)", `M${-sw / 2} ${-sh / 2}H${-sw * 0.1}L${-sw * 0.36} ${sh / 2}H${-sw / 2}Z`); g.restore();
  });
  v.layer(1, () => {
    const calls = on !== null, busy = calls || o.talk, q = (t % 5200) / 5200, sip = busy ? 0 : ramp(q, 0.55, 0.65) * (1 - ramp(q, 0.8, 0.9));
    const pose: Pose = { cut: true, turn: busy ? 0.12 : 0.55, tilt: Math.sin(t / 800) * 0.02, nod: sip * 0.12, face: busy ? { smile: 0.15, open: 0.1 + 0.26 * Math.abs(Math.sin(t / 95)), eyes: 0.9, brow: 0.2 } : { smile: 0, open: 0, eyes: 0.74, brow: -0.2, gaze: [0.8, -0.2] }, l: arm([lerp(-104, -26, sip), lerp(low, 0, sip)], "grip"), r: arm([calls ? 112 : 96, low + 12 + Math.sin(t / 210) * 3], calls ? "point" : "flat") };
    glow(g, px, py - 60, 330, "#4f86d0", 0.3);
    drawPosed(g, px, py, ps, id, pose, LAMP, false, (gg, h) => {
      onHead(gg, pose, () => { const top = id === "nalini" || id === "osric" ? -66 : id === "cornelius" ? -94 : -76, ink = "#0d1220"; line(gg, ink, 9, `M-38 -4C-46 ${top} 46 ${top} 38 -4`); fill(gg, ink, "M-46 -16H-31V16H-46ZM31 -16H46V16H31Z"); line(gg, ink, 4, "M-38 14Q-34 40 -10 36"); dot(gg, "#2a3450", -9, 36, 5); });
      gg.translate(...h.l); line(gg, "#e9e4d6", 8, "M-34 -26q-24 0 -24 20t24 20"); fill(gg, "#f6f1e2", "M-36 -40H36V18Q34 26 26 26H-26Q-34 26 -36 18Z"); say(gg, MUGS[id], 0, -24, 19, TIES[id]);
      if (sip < 0.1) for (const e of [-1, 1]) line(gg, "rgba(255,255,255,0.22)", 5, `M${e * 12} -48q${Math.sin(t / 300 + e) * 12} -18 0 -34t0 -30`);
    });
    // The desk, its buttons and the lamp.
    const top = g.createLinearGradient(0, desk, 0, desk + 60); top.addColorStop(0, "#3a4a70"); top.addColorStop(1, "#141c36"); g.fillStyle = top; g.fillRect(-1400, desk, 2800, 500); g.fillStyle = "rgba(160,205,255,0.4)"; g.fillRect(-1400, desk, 2800, 4);
    for (let i = 0; i < 14; i += 1) { g.fillStyle = i % 5 ? "#25304f" : "#8a6a24"; g.beginPath(); g.roundRect(px + (tall ? 250 : 210) + (i % 7) * 34, desk + 24 + Math.floor(i / 7) * 34, 26, 24, 5); g.fill(); }
    const lx = tall ? 236 : sx + sw / 2 - 70, ly = desk - 4;
    for (const [x, c, name] of [[lx - 46, "#ff3b30", "red"], [lx + 46, "#3ddc6a", "green"]] as const) {
      const lit = o.light === name; g.fillStyle = "#0a0f1e"; g.fillRect(x - 34, ly - 22, 68, 26); if (lit) glow(g, x, ly - 48, 240 + Math.sin(t / 180) * 10, c, 0.75);
      g.fillStyle = lit ? mix(c, "#ffffff", 0.3) : mix(c, "#0b1020", 0.76); g.beginPath(); g.arc(x, ly - 46, 29, Math.PI, 0); g.lineTo(x + 29, ly - 20); g.lineTo(x - 29, ly - 20); g.fill(); g.fillStyle = rgba("#ffffff", lit ? 0.8 : 0.2); g.beginPath(); g.ellipse(x - 10, ly - 58, 6, 10, 0.5, 0, TAU); g.fill();
    }
  });
  if (on) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = rgba(on, 0.1); g.fillRect(-w / 2 - 20, -20, w + 40, HEIGHT + 40); g.restore(); }
}
