import type { Part } from "./casting.js";
import type { View } from "./director.js";
import { mix, rgba, TAU, type Ctx } from "./paint.js";
import { drawPerson, FACES, type Face, type Pose } from "./people.js";
import { AIR, drawSoft, type Arena } from "./set.js";

/** What the scenes on the field share: turf that slides past, and people running, or stopped to watch. */
export function outfield(arena: Arena) {
  const air = AIR[arena.hour], L = air.light;
  const shadow = (g: Ctx, x: number, y: number, s: number) => { g.fillStyle = "rgba(2,6,20,0.36)"; g.beginPath(); g.ellipse(x, y, 128 * s, 17 * s, 0, 0, TAU); g.fill(); };
  const ground = (g: Ctx, y: number, slide: number) => { const c = g.createLinearGradient(0, y, 0, 1000); c.addColorStop(0, mix(air.turf[1], air.shade, 0.3)); c.addColorStop(1, air.turf[0]); g.fillStyle = c; g.fillRect(-1900, y, 3800, 700); g.fillStyle = rgba(mix(air.turf[0], "#ffffff", 0.3), 0.16); const off = ((slide % 480) + 480) % 480; for (let i = -6; i < 7; i += 1) { const x = i * 480 - off; g.beginPath(); g.moveTo(x * 0.8, y); g.lineTo((x + 240) * 0.8, y); g.lineTo((x + 240) * 1.35, 1100); g.lineTo(x * 1.35, 1100); g.fill(); } };
  /** Someone running to the right. */
  const runs = (g: Ctx, q: Part, x: number, foot: number, s: number, a: number, o2: { face?: Face; reach?: boolean } = {}) => {
    const c = Math.cos(a), n = Math.sin(a); shadow(g, x, foot, s * 0.8);
    drawPerson(g, x, foot - 556 * s + Math.abs(n) * 12 * s, s, q.look, q.wear, { face: o2.face ?? FACES.effort, turn: 0.55, lean: 0.17, twist: 0.35, l: { to: o2.reach ? [150, 34] : [-30 + n * 96, 118 - n * 40], hand: o2.reach ? "open" : "fist", behind: true }, r: { to: o2.reach ? [184, 74] : [40 - n * 96, 118 + n * 40], hand: o2.reach ? "open" : "fist" }, feet: [[-46 + c * 132, 558 - Math.max(0, n) * 120], [-46 - c * 132, 558 - Math.max(0, -n) * 120]], knees: [-1, -1] }, L);
  };
  /** A player who has stopped to watch. */
  const watching = (g: Ctx, q: Part, x: number, foot: number, s: number, t: number, i: number) => { const e = x < 0 ? 1 : -1; shadow(g, x, foot, s * 0.8); drawPerson(g, x, foot - 566 * s, s, q.look, q.wear, { face: i % 3 === 2 ? FACES.awe : FACES.laugh, turn: e * 0.6, tilt: Math.sin(t / 240 + i) * 0.05, ...(i % 2 ? { l: { to: [-74, 176], hand: "fist" }, r: { to: [e > 0 ? 130 : 74, e > 0 ? 40 : 176], hand: e > 0 ? "point" : "fist" } } : { l: { to: [-74, 176], hand: "fist" }, r: { to: [40, -66], hand: "open", turn: -0.6 } }), feet: [[-42, 566], [44, 566]] } as Pose, L); };
  const say = (text: string, from = 350) => ({ kind: "tag" as const, text: `"${text}"`, from });
  const soft = (v: View, x: number, y = 430, zoom = 1.4) => drawSoft(v.g, arena, v.w, x, y, zoom, 0.05);
  return { air, L, shadow, ground, runs, watching, say, soft };
}
