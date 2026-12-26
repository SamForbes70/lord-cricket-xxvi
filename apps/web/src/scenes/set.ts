import { drawStand, fanSheet, makeStand, type FanSheet, type Stand } from "./crowd.js";
import { FONT } from "./director.js";
import { clamp, glow, lerp, mix, rgba, sheet, TAU, words, type Ctx, type P } from "./paint.js";
import type { Light } from "./people.js";

/** The ground seen from the middle, and the things people hold. All lengths are in the picture's units. */
export type Hour = "day" | "gold" | "dusk" | "night";
type Air = { sky: readonly [string, string, string]; roof: string; shade: string; dark: number; turf: readonly [string, string]; lamps: number; light: Light };
export const AIR: Record<Hour, Air> = {
  day: { sky: ["#2f83cc", "#7dbbe6", "#d8ecf4"], roof: "#3d4d66", shade: "#1a2a4e", dark: 0.34, turf: ["#5da243", "#4b8c36"], lamps: 0, light: { side: -1, key: "#fff6df", shade: "#20264a", rim: "#e6f3ff", depth: 0.42, rimAmount: 0.4 } },
  gold: { sky: ["#3c6fae", "#e2a874", "#ffdca0"], roof: "#4a3d50", shade: "#33224a", dark: 0.42, turf: ["#7a9a3c", "#5f8432"], lamps: 0.35, light: { side: -1, key: "#ffe0a4", shade: "#2a1840", rim: "#ffcf8a", depth: 0.48, rimAmount: 0.75 } },
  dusk: { sky: ["#141b45", "#54407a", "#d9775f"], roof: "#2a2748", shade: "#120f34", dark: 0.5, turf: ["#3f8a44", "#317338"], lamps: 0.9, light: { side: -1, key: "#fff0d2", shade: "#0d0d30", rim: "#ffb9a0", depth: 0.5, rimAmount: 0.75 } },
  night: { sky: ["#050a1e", "#0c1a40", "#1d3868"], roof: "#1a2547", shade: "#070c26", dark: 0.52, turf: ["#358c43", "#287536"], lamps: 1, light: { side: -1, key: "#fff0d2", shade: "#0b1030", rim: "#a9d4ff", depth: 0.5, rimAmount: 0.75 } },
};

export type Arena = { width: number; base: HTMLCanvasElement; front: HTMLCanvasElement; upper: Stand | null; lower: Stand; soft: HTMLCanvasElement; fans: FanSheet; hour: Hour; lamps: readonly P[]; tall: number };
export type ArenaInput = { club: readonly [string, string]; ink: string; hour: Hour; seed: string; big: boolean; words: readonly string[] };
const WIDE = 2400;
/** Sky painted above the picture, for when the camera looks up. */
const UP = 260;

/** Floodlight heads as a bank of lamps on a mast. */
function mast(g: Ctx, x: number, top: number, foot: number, on: number, s: number): void {
  g.fillStyle = "#1c2742"; g.beginPath(); g.moveTo(x - 9 * s, foot); g.lineTo(x - 5 * s, top); g.lineTo(x + 5 * s, top); g.lineTo(x + 9 * s, foot); g.fill();
  g.fillStyle = "#141d35"; g.fillRect(x - 62 * s, top - 46 * s, 124 * s, 62 * s);
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 6; c += 1) { const lx = x - 50 * s + c * 20 * s, ly = top - 35 * s + r * 20 * s; g.fillStyle = on > 0.2 ? "#fffbe9" : "#c9d3de"; g.beginPath(); g.arc(lx, ly, 7.4 * s, 0, TAU); g.fill(); }
  if (on > 0.2) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, x, top - 16 * s, 330 * s, "#dbe9ff", 0.6 * on); glow(g, x, top - 16 * s, 120 * s, "#ffffff", 0.75 * on); g.restore(); }
}

export async function makeArena(o: ArenaInput, tick: () => Promise<void>): Promise<Arena> {
  const air = AIR[o.hour], fans = fanSheet(o.club, { ...air.light, rimAmount: 0 }, o.seed);
  await tick();
  const roofY = o.big ? 176 : 330, [base, g] = sheet(WIDE, 900 + UP), lamps: P[] = [];
  g.translate(0, UP);
  const sky = g.createLinearGradient(0, -UP, 0, 460); air.sky.forEach((c, i) => sky.addColorStop([0, 0.6, 1][i]!, c)); g.fillStyle = sky; g.fillRect(0, -UP, WIDE, 900 + UP);
  if (o.hour !== "day") { g.fillStyle = "rgba(255,255,255,0.7)"; const r = [0.11, 0.53, 0.29, 0.83, 0.67, 0.41, 0.95, 0.19]; for (let i = 0; i < 190 * air.lamps; i += 1) g.fillRect((i * 271 + r[i % 8]! * 300) % WIDE, ((i * 53 + r[(i * 3) % 8]! * 90) % (UP + 140)) - UP, 1.5, 1.5); }
  else for (let i = 0; i < 9; i += 1) glow(g, 140 + i * 280 + (i % 3) * 60, 60 + (i % 4) * 36, 190, "#ffffff", 0.55);
  // Beyond the roof: trees at a small ground, masts at both.
  if (!o.big) { for (let i = 0; i < 80; i += 1) { g.fillStyle = mix(air.turf[1], air.shade, 0.55 + (i % 4) * 0.08); g.beginPath(); g.ellipse(i * 31, roofY - 24 + (i % 5) * 7, 44, 48 + (i % 3) * 17, 0, 0, TAU); g.fill(); } }
  for (const [x, s] of [[250, 1], [820, 0.78], [1580, 0.78], [2150, 1]] as const) { const top = o.big ? 74 : 120; mast(g, x, top, roofY + 40, air.lamps, s); lamps.push([x - WIDE / 2, top - 16]); }
  const steel = mix(air.roof, "#0a1024", 0.35);
  const concrete = (top: number, bottom: number) => { const c = g.createLinearGradient(0, top, 0, bottom); c.addColorStop(0, mix(air.shade, "#000000", 0.35)); c.addColorStop(1, mix(air.shade, air.roof, 0.55)); g.fillStyle = c; g.fillRect(0, top, WIDE, bottom - top); };
  if (o.big) {
    concrete(roofY, 410);
    // The roof: a long lit edge on trusses.
    g.fillStyle = steel; g.beginPath(); g.moveTo(0, roofY - 22); g.quadraticCurveTo(WIDE / 2, roofY - 62, WIDE, roofY - 22); g.lineTo(WIDE, roofY + 18); g.quadraticCurveTo(WIDE / 2, roofY - 14, 0, roofY + 18); g.fill();
    g.strokeStyle = rgba(air.light.rim, 0.5); g.lineWidth = 3; g.beginPath(); g.moveTo(0, roofY + 18); g.quadraticCurveTo(WIDE / 2, roofY - 14, WIDE, roofY + 18); g.stroke();
    g.strokeStyle = rgba(air.light.rim, 0.13); g.lineWidth = 3; for (let x = 0; x < WIDE; x += 96) { g.beginPath(); g.moveTo(x, roofY - 26); g.lineTo(x + 48, roofY + 6); g.lineTo(x + 96, roofY - 26); g.stroke(); }
    if (air.lamps > 0.2) for (let x = 48; x < WIDE; x += 96) { const y = roofY + 14 - Math.sin((x / WIDE) * Math.PI) * 30; g.fillStyle = "#fffdf0"; g.fillRect(x - 15, y, 30, 5); glow(g, x, y + 4, 70, "#e6f0ff", 0.42 * air.lamps); }
  } else {
    // A small ground: a pavilion with a verandah in the middle of an open terrace.
    concrete(roofY + 60, 660);
    g.fillStyle = "#6d2f2b"; g.beginPath(); g.moveTo(760, roofY + 24); g.lineTo(870, roofY - 82); g.lineTo(1530, roofY - 82); g.lineTo(1640, roofY + 24); g.fill();
    g.fillStyle = "rgba(0,0,0,0.16)"; for (let y = roofY - 74; y < roofY + 20; y += 13) g.fillRect(740, y, 920, 4);
    g.fillStyle = "#efe6d2"; g.fillRect(780, roofY + 24, 840, 90); for (let x = 806; x < 1600; x += 62) { g.fillStyle = air.lamps > 0.2 ? "#ffdf9c" : "#7e96ab"; g.fillRect(x, roofY + 38, 40, 46); g.fillStyle = "#c9bca0"; g.fillRect(x + 18, roofY + 38, 4, 46); }
    g.fillStyle = "#fff8e8"; g.beginPath(); g.arc(1200, roofY - 42, 27, 0, TAU); g.fill(); g.strokeStyle = "#2a2430"; g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(1200, roofY - 60); g.lineTo(1200, roofY - 42); g.lineTo(1213, roofY - 36); g.stroke();
  }
  concrete(438, 700);
  await tick();
  const upper = o.big ? makeStand(fans, { width: WIDE, top: 236, bottom: 372, rows: 7, far: 0.105, near: 0.16, seed: `${o.seed}u`, shade: air.shade, dark: air.dark }) : null;
  await tick();
  const lower = makeStand(fans, { width: WIDE, top: o.big ? 474 : 452, bottom: 640, rows: o.big ? 6 : 5, far: 0.17, near: 0.29, seed: `${o.seed}l`, shade: air.shade, dark: air.dark * 0.9, density: o.big ? 1 : 0.8 });
  await tick();
  // What stands in front of the crowd: the screens on the balcony, the boards and the turf.
  const [front, f] = sheet(WIDE, 900), [main, accent] = o.club;
  const band = (y: number, h: number, size: number, step: number) => {
    for (let x = 0, i = 0; x < WIDE; x += step, i += 1) {
      const c = f.createLinearGradient(0, y, 0, y + h), k = i % 2 ? mix(main, "#050a18", 0.32) : main; c.addColorStop(0, mix(k, "#ffffff", 0.16)); c.addColorStop(1, mix(k, "#000000", 0.3));
      f.fillStyle = c; f.fillRect(x, y, step, h); f.fillStyle = o.ink; f.textAlign = "center"; f.textBaseline = "middle"; words(f, o.words[i % o.words.length]!, x + step / 2, y + h / 2 + 1, size, step - 40, FONT, 700);
    }
    f.fillStyle = accent; f.fillRect(0, y - 4, WIDE, 4); f.fillStyle = "rgba(0,0,0,0.45)"; f.fillRect(0, y + h, WIDE, 6);
  };
  if (o.big) { band(400, 38, 27, 400); if (air.lamps > 0.2) { f.save(); f.globalCompositeOperation = "lighter"; const c = f.createLinearGradient(0, 380, 0, 480); c.addColorStop(0, rgba(main, 0)); c.addColorStop(0.4, rgba(mix(main, "#ffffff", 0.3), 0.26)); c.addColorStop(1, rgba(main, 0)); f.fillStyle = c; f.fillRect(0, 380, WIDE, 100); f.restore(); } }
  band(664, 54, 38, 480);
  const turf = f.createLinearGradient(0, 724, 0, 900); turf.addColorStop(0, mix(air.turf[0], air.shade, 0.3)); turf.addColorStop(1, air.turf[0]); f.fillStyle = turf; f.fillRect(0, 724, WIDE, 176);
  f.fillStyle = rgba(air.turf[1], 0.85); for (let i = -13; i < 14; i += 2) { f.beginPath(); f.moveTo(WIDE / 2 + i * 100, 724); f.lineTo(WIDE / 2 + (i + 1) * 100, 724); f.lineTo(WIDE / 2 + (i + 1) * 210, 900); f.lineTo(WIDE / 2 + i * 210, 900); f.fill(); }
  // Out of focus, for behind a close-up. The crowd is in it, on its feet.
  const [all, a] = sheet(WIDE, 900); a.drawImage(base, 0, -UP);
  if (upper) drawStand(a, upper, WIDE / 2, 300, 1);
  drawStand(a, lower, WIDE / 2, 300, 1); a.drawImage(front, 0, 0);
  const [soft, s] = sheet(WIDE / 4, 225); s.filter = "blur(3.2px) brightness(1.35) saturate(1.25)"; s.drawImage(all, 0, 0, WIDE / 4, 225);
  return { width: WIDE, base, front, upper, lower, soft, fans, hour: o.hour, lamps, tall: roofY };
}

export function drawArena(g: Ctx, a: Arena, t: number, energy: number): void {
  const air = AIR[a.hour];
  g.fillStyle = air.sky[0]; g.fillRect(-WIDE / 2, -600, WIDE, 602 - UP);
  g.fillStyle = air.turf[0]; g.fillRect(-WIDE / 2, 898, WIDE, 300);
  g.drawImage(a.base, -WIDE / 2, -UP);
  if (a.upper) drawStand(g, a.upper, 0, t, energy);
  drawStand(g, a.lower, 0, t, energy);
  g.drawImage(a.front, -WIDE / 2, 0);
}
/** The same place out of focus: `zoom` brings it closer, x and y choose the part behind the person. */
export function drawSoft(g: Ctx, a: Arena, w: number, x: number, y: number, zoom: number, dark = 0.2): void {
  const sw = (w * 1.16) / zoom, sh = (900 * 1.16) / zoom;
  g.imageSmoothingQuality = "high";
  g.drawImage(a.soft, clamp((x + WIDE / 2 - sw / 2) / 4, 0, (WIDE - sw) / 4), clamp((y - sh / 2) / 4, 0, Math.max(0, (900 - sh) / 4)), sw / 4, Math.min(225, sh / 4), -w * 0.58, -72, w * 1.16, 1044);
  g.fillStyle = rgba("#050a1c", dark); g.fillRect(-w * 0.58, -72, w * 1.16, 1044);
  // The floodlights become large soft discs.
  if (a.hour === "day") return;
  g.save(); g.globalCompositeOperation = "lighter";
  for (const [lx, ly, r] of [[-0.41, 120, 62], [-0.33, 96, 50], [-0.26, 142, 40], [0.29, 104, 56], [0.38, 134, 66], [0.46, 92, 44], [0.05, 70, 34], [-0.1, 104, 28], [0.17, 128, 30]] as const) { const cx = lx * w - x * 0.12; g.fillStyle = "rgba(214,230,255,0.17)"; g.beginPath(); g.arc(cx, ly, r, 0, TAU); g.fill(); g.strokeStyle = "rgba(236,244,255,0.24)"; g.lineWidth = 2; g.stroke(); glow(g, cx, ly, r * 2.4, "#cfe2ff", 0.16); }
  g.restore();
}

/* Things people hold. Measured in the same units as a person, so that a head is 100 high. */

const GOLD = ["#fffbe0", "#ffd968", "#d99a26", "#7e4a0c"] as const, SILVER = ["#ffffff", "#dfe7ee", "#94a3b1", "#46535f"] as const;
/** The cup. `size` 1 is the league cup with its cricket ball; the smaller division shield is another shape. The hands go at its handles, 78 either side. */
export function drawTrophy(g: Ctx, x: number, y: number, s: number, tilt: number, kind: "cup" | "shield", colours: readonly [string, string], t: number, crest: HTMLCanvasElement | null = null): void {
  const m = kind === "cup" ? GOLD : SILVER;
  const metal = (x0: number, x1: number) => { const c = g.createLinearGradient(x0, 0, x1, 0); c.addColorStop(0, m[2]); c.addColorStop(0.16, m[0]); c.addColorStop(0.34, m[1]); c.addColorStop(0.56, m[2]); c.addColorStop(0.74, m[3]); c.addColorStop(0.9, m[1]); c.addColorStop(1, m[2]); return c; };
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s); g.lineJoin = "round"; g.lineCap = "round";
  const ribbon = (side: number) => { g.strokeStyle = side < 0 ? colours[0] : colours[1]; g.lineWidth = 11; g.beginPath(); g.moveTo(side * 66, -28); g.bezierCurveTo(side * (84 + Math.sin(t / 260) * 8), 10, side * (56 + Math.sin(t / 300 + 1) * 10), 50, side * (80 + Math.sin(t / 240 + 2) * 16), 100); g.stroke(); };
  if (kind === "cup") {
    ribbon(-1); ribbon(1);
    for (const e of [-1, 1]) for (const [w, c] of [[15, m[3]], [10, m[1]], [3.4, m[0]]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(e * 60, -84); g.bezierCurveTo(e * 116, -96, e * 104, -8, e * 38, -2); g.stroke(); }
    g.fillStyle = metal(-72, 72); g.beginPath(); g.moveTo(-70, -112); g.bezierCurveTo(-68, -34, -44, 14, -13, 26); g.lineTo(-11, 58); g.bezierCurveTo(-12, 72, -34, 76, -42, 88); g.lineTo(42, 88); g.bezierCurveTo(34, 76, 12, 72, 11, 58); g.lineTo(13, 26); g.bezierCurveTo(44, 14, 68, -34, 70, -112); g.fill();
    g.fillStyle = m[3]; g.beginPath(); g.ellipse(0, -112, 70, 13, 0, 0, TAU); g.fill(); g.fillStyle = "#5b3106"; g.beginPath(); g.ellipse(0, -110, 61, 9, 0, 0, TAU); g.fill();
    g.strokeStyle = m[0]; g.lineWidth = 4; g.beginPath(); g.ellipse(0, -112, 70, 13, 0, 0, TAU); g.stroke();
    g.strokeStyle = rgba(m[3], 0.55); g.lineWidth = 2.4; for (let i = -4; i <= 4; i += 1) { g.beginPath(); g.moveTo(i * 6, 18); g.quadraticCurveTo(i * 13, -4, i * 14, -30); g.stroke(); }
    g.fillStyle = m[3]; g.beginPath(); g.ellipse(0, 34, 19, 8, 0, 0, TAU); g.fill(); g.fillStyle = metal(-17, 17); g.beginPath(); g.ellipse(0, 32, 17, 7, 0, 0, TAU); g.fill();
    g.fillStyle = "#171c2c"; g.beginPath(); g.moveTo(-46, 88); g.lineTo(46, 88); g.lineTo(54, 122); g.lineTo(-54, 122); g.fill(); g.fillStyle = metal(-34, 34); g.fillRect(-32, 97, 64, 15);
    if (crest) g.drawImage(crest, -29, -88, 58, 60);
    g.fillStyle = "rgba(255,255,255,0.6)"; g.beginPath(); g.moveTo(-54, -92); g.bezierCurveTo(-52, -44, -38, -10, -26, 2); g.bezierCurveTo(-38, -24, -44, -58, -44, -92); g.fill();
  } else {
    g.fillStyle = "#4a2a18"; g.beginPath(); g.moveTo(-74, -92); g.quadraticCurveTo(0, -122, 74, -92); g.bezierCurveTo(76, -10, 48, 54, 0, 88); g.bezierCurveTo(-48, 54, -76, -10, -74, -92); g.fill();
    g.strokeStyle = "#7d4c2c"; g.lineWidth = 6; g.stroke();
    g.fillStyle = metal(-58, 58); g.beginPath(); g.moveTo(-57, -78); g.quadraticCurveTo(0, -101, 57, -78); g.bezierCurveTo(58, -12, 36, 38, 0, 66); g.bezierCurveTo(-36, 38, -58, -12, -57, -78); g.fill(); g.strokeStyle = m[3]; g.lineWidth = 2; g.stroke();
    if (crest) g.drawImage(crest, -40, -70, 80, 83);
    g.fillStyle = "rgba(255,255,255,0.45)"; g.beginPath(); g.moveTo(-50, -76); g.quadraticCurveTo(-20, -92, 6, -90); g.lineTo(-34, 10); g.quadraticCurveTo(-50, -30, -50, -76); g.fill();
  }
  // A star of light that slides along the rim.
  const k = (t / 1300) % 1, a = Math.sin(k * Math.PI), gx = lerp(-60, 60, k), gy = kind === "cup" ? -116 : -88, r = 34 * a;
  g.globalCompositeOperation = "lighter"; glow(g, gx, gy, r * 1.6, "#fff6d8", 0.8 * a); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(gx - r, gy); g.lineTo(gx + r, gy); g.moveTo(gx, gy - r); g.lineTo(gx, gy + r); g.stroke();
  g.restore();
}

/** A champagne bottle with its neck pointing along `angle`; (x, y) is where the hand holds it. Returns the mouth. */
export function drawBottle(g: Ctx, x: number, y: number, s: number, angle: number): P {
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(s, s);
  const c = g.createLinearGradient(0, -24, 0, 24); c.addColorStop(0, "#5f9460"); c.addColorStop(0.3, "#1f5a36"); c.addColorStop(1, "#08240f");
  g.fillStyle = c; g.beginPath(); g.moveTo(-70, -21); g.lineTo(20, -22); g.bezierCurveTo(50, -20, 54, -9, 74, -8); g.lineTo(112, -7); g.lineTo(112, 7); g.lineTo(74, 8); g.bezierCurveTo(54, 9, 50, 20, 20, 22); g.lineTo(-70, 21); g.quadraticCurveTo(-78, 0, -70, -21); g.fill();
  g.fillStyle = "#e3b34a"; g.beginPath(); g.moveTo(66, -10); g.lineTo(114, -8.5); g.lineTo(114, 8.5); g.lineTo(66, 10); g.fill();
  g.fillStyle = "#f7edd0"; g.fillRect(-48, -22, 50, 44); g.fillStyle = "#b9903a"; g.fillRect(-48, -5, 50, 9); g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(-66, -16, 84, 5);
  g.restore();
  return [x + Math.cos(angle) * 114 * s, y + Math.sin(angle) * 114 * s];
}

/** A microphone with a cube in the club's colours, held at its foot. */
export function drawMic(g: Ctx, x: number, y: number, s: number, angle: number, cube: readonly [string, string]): void {
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(s, s);
  g.fillStyle = "#15181f"; g.beginPath(); g.roundRect(-6, -14, 12, 78, 5); g.fill();
  g.fillStyle = cube[0]; g.beginPath(); g.roundRect(-16, -48, 32, 34, 4); g.fill(); g.fillStyle = cube[1]; g.fillRect(-16, -35, 32, 7);
  g.fillStyle = "#262a33"; g.beginPath(); g.ellipse(0, -64, 15, 19, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,0.2)"; g.beginPath(); g.ellipse(-5, -69, 4.4, 8, 0.3, 0, TAU); g.fill();
  g.restore();
}

/** A television camera on its operator's shoulder or a tripod. `facing` 1 points right. */
export function drawTvCamera(g: Ctx, x: number, y: number, s: number, facing: 1 | -1, t: number): void {
  g.save(); g.translate(x, y); g.scale(s * facing, s);
  g.fillStyle = "#20242e"; g.beginPath(); g.roundRect(-96, -46, 150, 76, 9); g.fill(); g.fillStyle = "#363c4a"; g.beginPath(); g.roundRect(-90, -41, 138, 20, 6); g.fill();
  g.fillStyle = "#12151d"; g.beginPath(); g.moveTo(54, -30); g.lineTo(86, -28); g.lineTo(122, -42); g.lineTo(122, 32); g.lineTo(86, 18); g.lineTo(54, 20); g.fill();
  g.fillStyle = "#3f5f95"; g.beginPath(); g.ellipse(122, -5, 7, 35, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(200,225,255,0.75)"; g.beginPath(); g.ellipse(121, -17, 2.8, 11, 0, 0, TAU); g.fill();
  g.strokeStyle = "#20242e"; g.lineWidth = 9; g.beginPath(); g.moveTo(-60, -46); g.lineTo(-52, -70); g.lineTo(22, -70); g.lineTo(30, -46); g.stroke();
  g.fillStyle = Math.sin(t / 480) > -0.4 ? "#ff4a3d" : "#7a1c18"; g.beginPath(); g.arc(42, -33, 5.6, 0, TAU); g.fill();
  g.restore();
}

/** A helicopter seen from below and to the side, with its searchlight on `to`. */
export function drawHelicopter(g: Ctx, x: number, y: number, s: number, t: number, to: P | null): void {
  if (to) {
    const dx = to[0] - x, dy = to[1] - y, long = Math.hypot(dx, dy), a = Math.atan2(dy, dx), wide = 0.085 * long;
    g.save(); g.globalCompositeOperation = "lighter"; g.translate(x + 20 * s, y + 34 * s); g.rotate(a);
    const c = g.createLinearGradient(0, 0, long, 0); c.addColorStop(0, "rgba(235,244,255,0.62)"); c.addColorStop(0.5, "rgba(210,228,255,0.2)"); c.addColorStop(1, "rgba(200,220,255,0.05)");
    g.fillStyle = c; g.beginPath(); g.moveTo(0, -4 * s); g.lineTo(long, -wide); g.lineTo(long, wide); g.lineTo(0, 4 * s); g.fill(); glow(g, 0, 0, 60 * s, "#ffffff", 0.9);
    g.restore();
  }
  g.save(); g.translate(x, y); g.rotate(0.06); g.scale(s, s);
  const c = g.createLinearGradient(0, -40, 0, 36); c.addColorStop(0, "#5a6c8c"); c.addColorStop(0.5, "#24324f"); c.addColorStop(1, "#0f172b");
  g.fillStyle = c; g.beginPath(); g.moveTo(74, 6); g.bezierCurveTo(70, -26, 40, -38, 4, -38); g.lineTo(-46, -34); g.bezierCurveTo(-90, -20, -150, -20, -206, -26); g.lineTo(-226, -62); g.lineTo(-240, -62); g.lineTo(-232, -14); g.bezierCurveTo(-160, -4, -96, 8, -52, 28); g.bezierCurveTo(-10, 40, 66, 38, 74, 6); g.fill();
  g.fillStyle = "#9fd0ef"; g.beginPath(); g.moveTo(68, -2); g.bezierCurveTo(60, -24, 42, -31, 20, -31); g.lineTo(22, 0); g.fill(); g.fillStyle = "#6fa3c8"; g.beginPath(); g.roundRect(-20, -29, 34, 27, 4); g.fill(); g.fillStyle = "#e0b04a"; g.fillRect(-150, -8, 128, 5);
  g.strokeStyle = "#0f172b"; g.lineWidth = 5; g.beginPath(); g.moveTo(-48, 54); g.lineTo(62, 54); g.quadraticCurveTo(74, 54, 78, 44); g.moveTo(-22, 32); g.lineTo(-28, 54); g.moveTo(34, 32); g.lineTo(38, 54); g.stroke();
  g.fillStyle = "#0f172b"; g.fillRect(-4, -54, 10, 18);
  // Blades too quick to see: a soft disc with one bright streak.
  g.fillStyle = "rgba(190,210,240,0.2)"; g.beginPath(); g.ellipse(0, -55, 206, 15, 0, 0, TAU); g.fill(); const r = Math.cos(t / 60) * 200; g.strokeStyle = "rgba(220,232,255,0.5)"; g.lineWidth = 5; g.beginPath(); g.moveTo(-r, -55 - Math.sin(t / 60) * 9); g.lineTo(r, -55 + Math.sin(t / 60) * 9); g.stroke();
  g.fillStyle = "rgba(190,210,240,0.26)"; g.beginPath(); g.ellipse(-230, -40, 25, 27, 0, 0, TAU); g.fill();
  const lamp = clamp(Math.sin(t / 330) * 1.5); glow(g, -236, -64, 34, "#ff5040", lamp); glow(g, 74, 10, 26, "#5dff90", 0.6);
  g.restore();
}

/** The stage at the middle of the ground: a wide step in the club's colours with its lettering. */
export function drawStage(g: Ctx, o: { y: number; wide: number; high: number; main: string; accent: string; ink: string; text: string }): void {
  const { y, wide, high } = o, top = g.createLinearGradient(0, y - 52, 0, y); top.addColorStop(0, mix(o.main, "#0a1024", 0.62)); top.addColorStop(1, mix(o.main, "#ffffff", 0.1));
  g.fillStyle = top; g.beginPath(); g.moveTo(-wide * 0.47, y - 52); g.lineTo(wide * 0.47, y - 52); g.lineTo(wide * 0.5, y); g.lineTo(-wide * 0.5, y); g.fill();
  const c = g.createLinearGradient(0, y, 0, y + high); c.addColorStop(0, o.main); c.addColorStop(1, mix(o.main, "#050a18", 0.6)); g.fillStyle = c; g.fillRect(-wide * 0.5, y, wide, high);
  g.fillStyle = o.accent; g.fillRect(-wide * 0.5, y, wide, 7); g.fillStyle = "rgba(255,255,255,0.75)"; g.fillRect(-wide * 0.5, y, wide, 2);
  g.fillStyle = o.ink; g.textAlign = "center"; g.textBaseline = "middle"; words(g, o.text, 0, y + high * 0.55, high * 0.62, wide * 0.9, FONT, 800);
}

/** An arch of light behind the winners, with the crest at its top. */
export function drawArch(g: Ctx, x: number, y: number, wide: number, high: number, main: string, accent: string, crest: HTMLCanvasElement | null, t: number): void {
  const post = 46;
  g.save(); g.translate(x, y);
  const c = g.createLinearGradient(-wide / 2, 0, wide / 2, 0); c.addColorStop(0, mix(main, "#ffffff", 0.18)); c.addColorStop(0.5, main); c.addColorStop(1, mix(main, "#050a18", 0.4)); g.fillStyle = c;
  g.beginPath(); g.moveTo(-wide / 2, 0); g.lineTo(-wide / 2, -high * 0.7); g.quadraticCurveTo(0, -high * 1.18, wide / 2, -high * 0.7); g.lineTo(wide / 2, 0); g.lineTo(wide / 2 - post, 0); g.lineTo(wide / 2 - post, -high * 0.66); g.quadraticCurveTo(0, -high * 1.04, -wide / 2 + post, -high * 0.66); g.lineTo(-wide / 2 + post, 0); g.fill();
  g.strokeStyle = accent; g.lineWidth = 5; g.stroke();
  for (let i = 0; i <= 22; i += 1) { const u = i / 22, bx = lerp(-wide / 2 + post / 2, wide / 2 - post / 2, u), by = -high * (0.68 + 0.215 * Math.sin(u * Math.PI)), on = 0.62 + 0.38 * Math.sin(t / 380 - i * 0.7); g.fillStyle = `rgba(255,246,214,${on})`; g.beginPath(); g.arc(bx, by, 6, 0, TAU); g.fill(); if (i % 2) glow(g, bx, by, 34, "#ffe7a6", 0.5 * on); }
  if (crest) g.drawImage(crest, -84, -high * 0.955 - 92, 168, 173);
  g.restore();
}

/** A cricket ball. `spin` turns the seam. */
export function drawBall(g: Ctx, x: number, y: number, r: number, spin: number, white: boolean): void {
  const c = g.createRadialGradient(x - r * 0.36, y - r * 0.4, r * 0.1, x, y, r);
  c.addColorStop(0, white ? "#ffffff" : "#f0695c"); c.addColorStop(0.45, white ? "#f0ede4" : "#b51f22"); c.addColorStop(1, white ? "#8f93a2" : "#4c0810");
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (r < 7) return;
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.translate(x, y); g.rotate(spin); g.strokeStyle = white ? "#3e5c4c" : "#f2e3cf"; g.lineWidth = r * 0.06;
  for (const o of [-0.1, 0.1]) { g.beginPath(); g.ellipse(0, r * o, r * 1.02, r * 0.3, 0, 0, Math.PI); g.stroke(); }
  g.setLineDash([r * 0.07, r * 0.09]); g.lineWidth = r * 0.13; g.beginPath(); g.ellipse(0, r * 0.01, r * 1.02, r * 0.3, 0, 0, Math.PI); g.stroke(); g.restore();
}
/** A ball that has been moving: its last few places fade behind it. */
export function drawFlight(g: Ctx, path: (u: number) => readonly [number, number, number], u: number, spin: number, white: boolean, long = 0.16): void {
  const n = 22; let last = path(u);
  g.save(); g.lineCap = "round";
  for (let i = 1; i <= n; i += 1) { const v = u - (long * i) / n; if (v < 0) break; const q = path(v); g.strokeStyle = `rgba(255,${white ? 250 : 220},${white ? 235 : 200},${0.42 * (1 - i / n) ** 1.6})`; g.lineWidth = q[2] * 1.7 * (1 - i / n) + 1; g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(q[0], q[1]); g.stroke(); last = q; }
  g.restore(); const p = path(u); drawBall(g, p[0], p[1], p[2], spin, white);
}
/** A bat with its handle at (x, y) and the blade along `angle`. */
export function drawBat(g: Ctx, x: number, y: number, s: number, angle: number, trim: string): void {
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(s, s);
  const c = g.createLinearGradient(0, -26, 0, 26); c.addColorStop(0, "#fff0c9"); c.addColorStop(0.5, "#e6c383"); c.addColorStop(1, "#a97a3c");
  g.fillStyle = trim; g.beginPath(); g.roundRect(-34, -8, 92, 16, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = 2; g.beginPath(); for (let i = -26; i < 50; i += 9) { g.moveTo(i, -8); g.lineTo(i + 4, 8); } g.stroke();
  g.fillStyle = c; g.beginPath(); g.moveTo(52, -9); g.quadraticCurveTo(68, -26, 84, -26); g.lineTo(256, -27); g.quadraticCurveTo(276, -24, 276, 0); g.quadraticCurveTo(276, 24, 256, 27); g.lineTo(84, 26); g.quadraticCurveTo(68, 26, 52, 9); g.fill();
  g.strokeStyle = "rgba(120,80,30,0.35)"; g.lineWidth = 1.4; g.beginPath(); for (const v of [-15, -5, 6, 16]) { g.moveTo(92, v); g.lineTo(268, v); } g.stroke();
  g.fillStyle = trim; g.beginPath(); g.moveTo(96, -26); g.lineTo(156, -26); g.lineTo(176, 0); g.lineTo(156, 26); g.lineTo(96, 26); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,0.55)"; g.fillRect(90, -24, 180, 4);
  g.restore();
}
/** Three stumps and two bails, 200 high at size 1, standing on (x, y). `since` is milliseconds after they were hit, or less than 0. */
export function drawStumps(g: Ctx, x: number, y: number, s: number, since: number, e: number, hit = 1): void {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round";
  const q = Math.max(0, since) / 1000, wood = (long: number, r: number) => { const c = g.createLinearGradient(-r, 0, r, 0); c.addColorStop(0, "#fff0c8"); c.addColorStop(0.45, "#e9c47c"); c.addColorStop(1, "#8f6328"); g.fillStyle = c; g.beginPath(); g.roundRect(-r, -long, r * 2, long, r); g.fill(); };
  g.fillStyle = "rgba(4,10,20,0.35)"; g.beginPath(); g.ellipse(14, 0, 66, 9, 0, 0, TAU); g.fill();
  [-30, 0, 30].forEach((sx, i) => {
    const main = i === hit, k = easeOutQ(q * (main ? 2.4 : 1.5));
    g.save();
    if (main) { g.translate(sx + e * k * 92, -Math.sin(Math.min(1, q * 0.9) * Math.PI) * 84); g.rotate(e * k * 2.5); g.translate(0, k * 40); } else { g.translate(sx, 0); g.rotate(e * k * (i > hit === e > 0 ? 0.34 : 0.12)); }
    wood(200, 7.6); g.fillStyle = "rgba(160,30,40,0.85)"; g.fillRect(-7.6, -176, 15.2, 6); g.restore();
  });
  [-15, 15].forEach((bx, i) => { g.save(); g.translate(bx + e * q * (70 + i * 80) * 1.7, -204 - q * (430 - i * 90) + 330 * q * q); g.rotate(q * (i ? 9 : -12)); g.fillStyle = "#f6dca2"; g.beginPath(); g.roundRect(-15, -3.6, 30, 7.2, 3); g.fill(); g.fillStyle = "#a9793a"; g.fillRect(-3, -5, 6, 10); g.restore(); });
  g.restore();
}
const easeOutQ = (v: number): number => 1 - (1 - clamp(v)) ** 2;
/** Chips of turf and dust thrown up from a point. */
export function drawDust(g: Ctx, x: number, y: number, s: number, since: number, e: number, colour: string): void {
  if (since <= 0 || since > 1500) return; const q = since / 1000;
  for (let i = 0; i < 34; i += 1) { const a = -Math.PI / 2 + e * 0.5 + Math.sin(i * 12.9) * 1.1, p = (120 + ((i * 71) % 170)) * s, r = (3 + (i % 5)) * s, k = (1 - Math.exp(-2.4 * q)) / 2.4; g.fillStyle = i % 3 ? rgba(colour, clamp(1.4 - q)) : `rgba(226,205,160,${clamp(1.1 - q) * 0.7})`; g.beginPath(); g.arc(x + Math.cos(a) * p * k * 2.4, y + Math.sin(a) * p * k * 2.4 + 300 * s * q * q, r, 0, TAU); g.fill(); }
  glow(g, x, y - 20 * s, 170 * s * (0.5 + q), "#e2cda0", 0.28 * clamp(1 - q));
}
