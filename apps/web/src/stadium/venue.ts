import type { Vec } from "./camera.js";

/** A small generator for the drawings only. It is seeded from names, so it never touches the match's random stream. */
export function seeded(text: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  let s = h || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Light = "day" | "gold" | "dusk" | "night";
export type Backdrop = "hills" | "water" | "trees" | "city";
/** One block of the ring round the ground, in radians from straight behind the bowler. */
export type Block = { from: number; to: number; kind: "bowl" | "terrace" | "pavilion" | "bank" };
export type Venue = {
  name: string; seed: string; backdrop: Backdrop; blocks: Block[]; roof: string; brick: string; seat: string;
  mow: "stripes" | "checks" | "rings"; towers: Vec[]; fence: boolean;
};

const ROOFS = ["#dfe6ee", "#b8483a", "#3e6a58", "#c9d3dc", "#8b3a34", "#56708c", "#e9e2d0"];
const BRICKS = ["#a65f43", "#d8c7a3", "#8a4a3b", "#c9b48c", "#e4dccb"];
const SEATS = ["#1f4f7f", "#7f2f35", "#2f6a4d", "#4b4f73", "#b07a2c", "#2d6f7c"];
const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;

/** What a ground looks like, worked out from its name alone: the same ground always looks the same. */
export function venueFor(name: string): Venue {
  const seed = name.trim().toLowerCase() || "ground";
  const r = seeded(seed);
  const has = (words: RegExp) => words.test(seed);
  const backdrop: Backdrop = has(/quay|harbour|bay|point|headland|marsh|fen|isle|bend|cove/) ? "water"
    : has(/park|meadow|field|green|common|wood|hollow|larch|fern/) ? "trees"
      : has(/ridge|vale|moor|heath|downs|moonstone|ember|quarry/) ? "hills" : pick(r, ["city", "hills", "trees", "city"] as const);
  const grand = backdrop === "city" || has(/oval|stadium|ground/) || r() < 0.35;
  const blocks: Block[] = [];
  // The ring is cut into blocks with gaps; a big ground is mostly stand, a small one mostly grass bank.
  const edges = [-3.14, -2.35, -1.6, -1.02, -0.5, 0.02 + r() * 0.12, 0.56, 1.06, 1.62, 2.35, 3.14];
  const home = r() < 0.5 ? 4 : 6;
  for (let i = 0; i < edges.length - 1; i += 1) {
    const roll = r();
    const kind: Block["kind"] = i === home ? "pavilion" : grand ? (roll < 0.62 ? "bowl" : roll < 0.86 ? "terrace" : "bank") : roll < 0.22 ? "bowl" : roll < 0.5 ? "terrace" : "bank";
    blocks.push({ from: edges[i]! + 0.02, to: edges[i + 1]! - 0.02, kind });
  }
  // Something with height always stands behind the bowler, where the picture looks most of the time.
  if (!blocks.slice(3, 7).some((b) => b.kind === "bowl")) blocks[home === 4 ? 5 : 4]!.kind = "bowl";
  const towers: Vec[] = [-2.45, -0.74, 0.76, 2.4].map((a, i) => {
    const d = 108 + r() * 8;
    return [Math.sin(a) * d, 43 + (i % 2) * 3 + r() * 4, Math.cos(a) * d];
  });
  return { name, seed, backdrop, blocks, roof: pick(r, ROOFS), brick: pick(r, BRICKS), seat: pick(r, SEATS), mow: pick(r, ["stripes", "checks", "checks", "rings"] as const), towers, fence: !grand };
}

export type Weather = "CLEAR" | "UNSETTLED" | "WET" | null;

/**
 * The light. No format records a start time except five-day play, so a T20 is drawn under lights and a one-day match in
 * the afternoon, then under lights for the second innings. Five-day play follows the recorded clock.
 */
export function lightFor(format: "T20" | "ODI" | "RED_BALL", inningsIndex: number, localSeconds: number | null): Light {
  if (format === "T20") return inningsIndex % 2 === 0 ? "dusk" : "night";
  if (format === "ODI") return inningsIndex === 0 ? "gold" : "night";
  return localSeconds !== null && localSeconds >= 16.5 * 3600 ? "gold" : "day";
}

export type Mood = {
  sky: [number, string][]; far: string; near: string; haze: string; ambient: number; grass: [number, number, number];
  cloud: string; cloudAmount: number; lamps: number; shadow: number; sun: Vec; stars: number; crowdDim: number;
};

export function moodFor(light: Light, weather: Weather): Mood {
  const grey = weather === "WET" ? 1 : weather === "UNSETTLED" ? 0.5 : 0;
  const base: Record<Light, Mood> = {
    day: { sky: [[0, "#2f74b8"], [0.55, "#79b4de"], [0.9, "#cfe4ee"], [1, "#e9f1ee"]], far: "#7f9cae", near: "#4c6f58", haze: "233,242,240", ambient: 1.08, grass: [92, 148, 56], cloud: "255,255,255", cloudAmount: 0.55, lamps: 0, shadow: 0.42, sun: [0.55, 1, 0.25], stars: 0, crowdDim: 1 },
    gold: { sky: [[0, "#3b6ea6"], [0.5, "#92b3c4"], [0.82, "#f1cf97"], [1, "#fbd9a0"]], far: "#8f8a99", near: "#55663f", haze: "255,214,150", ambient: 1, grass: [112, 140, 48], cloud: "255,232,200", cloudAmount: 0.6, lamps: 0.25, shadow: 0.46, sun: [-1.9, 1, 0.5], stars: 0, crowdDim: 0.95 },
    dusk: { sky: [[0, "#101a45"], [0.42, "#3a2f6b"], [0.7, "#93426a"], [0.88, "#e57a52"], [1, "#ffbf72"]], far: "#3c2a55", near: "#1f2038", haze: "255,160,110", ambient: 0.86, grass: [66, 128, 50], cloud: "255,150,110", cloudAmount: 0.75, lamps: 0.85, shadow: 0.34, sun: [0.3, 1, 0.1], stars: 0.25, crowdDim: 0.78 },
    night: { sky: [[0, "#040713"], [0.5, "#0a1330"], [0.85, "#182652"], [1, "#2b3a66"]], far: "#141c38", near: "#0c1322", haze: "120,160,235", ambient: 0.84, grass: [58, 126, 54], cloud: "80,100,150", cloudAmount: 0.3, lamps: 1, shadow: 0.36, sun: [0.3, 1, 0.1], stars: 0.8, crowdDim: 0.68 },
  };
  const m = base[light];
  if (!grey) return m;
  const cover: [number, string][] = light === "night" || light === "dusk" ? m.sky : [[0, grey === 1 ? "#5d6a74" : "#5d86a6"], [0.7, grey === 1 ? "#8d979c" : "#a9c0cb"], [1, "#c9d1d0"]];
  return { ...m, sky: cover, cloud: grey === 1 ? "120,128,134" : "214,220,224", cloudAmount: 1, ambient: m.ambient * (1 - grey * 0.14), shadow: m.shadow * (1 - grey * 0.6) };
}
