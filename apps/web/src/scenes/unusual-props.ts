import { numbers } from "./effects.js";
import { clamp, glow, lerp, mix, rgba, TAU, type Ctx, type P } from "./paint.js";
import { limb, type Light } from "./people.js";
import { drawBall } from "./set.js";

/**
 * The animals and machines of the unusual moments. Each stands on (x, y), faces right, and is worked out from the time
 * alone, like everything else in the scenes.
 */
export const spot = (g: Ctx, x: number, y: number, rx: number, ry: number, colour: string, turn = 0) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fill(); };
export const line = (g: Ctx, colour: string, wide: number, ...to: readonly P[]) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); to.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
export const standing = (g: Ctx, x: number, y: number, s: number, draw: () => void, flip = false) => { g.save(); g.translate(x, y); g.scale(flip ? -s : s, s); g.lineCap = "round"; g.lineJoin = "round"; draw(); g.restore(); };

/** One bee, about 100 long, with a face. */
export function drawBee(g: Ctx, x: number, y: number, s: number, t: number, flip = false, tilt = 0): void {
  standing(g, x, y, s, () => {
    g.rotate(tilt);
    const beat = Math.sin(t / 14);
    for (const [a, k] of [[-0.55, 0.62], [0.1, 0.9]] as const) { g.save(); g.translate(-2, -22); g.rotate(a + beat * 0.32); const c = g.createLinearGradient(0, 0, 0, -62); c.addColorStop(0, "rgba(236,246,255,0.85)"); c.addColorStop(1, "rgba(190,216,240,0.4)"); g.fillStyle = c; g.beginPath(); g.ellipse(0, -30, 17, 34 * k + 8, 0, 0, TAU); g.fill(); g.strokeStyle = "rgba(90,110,140,0.5)"; g.lineWidth = 1.6; g.stroke(); g.restore(); }
    g.fillStyle = "#3a2410"; g.beginPath(); g.moveTo(-48, -4); g.lineTo(-64, 2); g.lineTo(-48, 7); g.fill();
    g.save(); const body = new Path2D(); body.ellipse(-8, 0, 43, 27, 0, 0, TAU);
    const c = g.createLinearGradient(0, -27, 0, 27); c.addColorStop(0, "#ffe27a"); c.addColorStop(0.5, "#f6b528"); c.addColorStop(1, "#b56d10"); g.fillStyle = c; g.fill(body); g.clip(body);
    for (const bx of [-38, -18, 2]) { g.strokeStyle = "#33200f"; g.lineWidth = 9.5; g.beginPath(); g.moveTo(bx, -30); g.quadraticCurveTo(bx + 7, 0, bx, 30); g.stroke(); }
    g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.ellipse(-10, -15, 30, 6, 0, 0, TAU); g.fill(); g.restore();
    spot(g, 33, -3, 21, 20, "#4a2f16"); spot(g, 40, -8, 8.5, 10, "#ffffff"); spot(g, 43, -7, 4.6, 6, "#14100c"); spot(g, 45, -10, 1.7, 2, "#ffffff");
    g.strokeStyle = "#ffd58a"; g.lineWidth = 2.6; g.beginPath(); g.arc(41, 4, 8, 0.2, 1.7); g.stroke();
    line(g, "#33200f", 3, [36, -21], [44, -38], [52, -41]); line(g, "#33200f", 3, [28, -22], [31, -40], [38, -46]);
    for (const lx of [-20, -4, 12]) line(g, "#33200f", 3.4, [lx, 24], [lx - 5 + beat, 36]);
  }, flip);
}
/** A whole swarm round (x, y). `tight` 0 is spread wide, 1 a ball of bees. */
export function drawSwarm(g: Ctx, x: number, y: number, rx: number, ry: number, t: number, o: { n: number; size: number; tight?: number }): void {
  if (o.n < 1) return;
  const v = numbers("swarm", o.n * 5), squeeze = 1 - 0.8 * (o.tight ?? 0);
  // A soft shade behind makes one cloud of many bees.
  for (const [k, a] of [[1, 0.22], [0.62, 0.3]] as const) { g.save(); g.translate(x, y); g.scale(rx * k * squeeze * 1.15, ry * k * squeeze * 1.15); const c = g.createRadialGradient(0, 0, 0, 0, 0, 1); c.addColorStop(0, `rgba(44,28,8,${a})`); c.addColorStop(1, "rgba(44,28,8,0)"); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); }
  for (let i = 0; i < o.n; i += 1) {
    const [a, b, c, d, e] = [v[i * 5]!, v[i * 5 + 1]!, v[i * 5 + 2]!, v[i * 5 + 3]!, v[i * 5 + 4]!], r = Math.sqrt(b) * squeeze, w = a * TAU + (t / 1000) * (0.6 + c * 2.4) * (d > 0.5 ? 1 : -1);
    const bx = x + Math.cos(w) * rx * r + Math.sin(t / (90 + e * 160) + i) * 16 * o.size, by = y + Math.sin(w * 1.3 + d * 5) * ry * r + Math.cos(t / (80 + c * 140) + i * 2) * 13 * o.size, s = o.size * (0.6 + e * 0.8), blur = Math.sin(t / 16 + i);
    g.fillStyle = "rgba(226,238,250,0.55)"; g.beginPath(); g.ellipse(bx - 1.5 * s, by - 5 * s, 3 * s, (5 + blur * 2) * s, -0.5, 0, TAU); g.fill();
    g.fillStyle = "#e9a51f"; g.beginPath(); g.ellipse(bx, by, 6.4 * s, 4.2 * s, 0, 0, TAU); g.fill(); g.fillStyle = "#2b1a0b"; g.fillRect(bx - 2.6 * s, by - 4 * s, 2 * s, 8 * s); g.fillRect(bx + 1.4 * s, by - 3.8 * s, 1.9 * s, 7.6 * s);
  }
}
/** The beekeeper's box, its front hand-painted. `lid` 1 is open. */
export function drawHive(g: Ctx, x: number, y: number, s: number, lid: number): void {
  standing(g, x, y, s, () => {
    const c = g.createLinearGradient(-90, 0, 90, 0); c.addColorStop(0, "#fff7e2"); c.addColorStop(1, "#cdbd97"); g.fillStyle = c; g.fillRect(-90, -120, 180, 120);
    g.strokeStyle = "rgba(90,66,30,0.4)"; g.lineWidth = 3; g.strokeRect(-90, -120, 180, 120); line(g, "rgba(90,66,30,0.35)", 3, [-90, -62], [90, -62]);
    g.fillStyle = "#2b1a0b"; g.beginPath(); g.roundRect(-36, -20, 72, 11, 5); g.fill();
    spot(g, 0, -90, 15, 11, "#e9a51f"); g.fillStyle = "#2b1a0b"; g.fillRect(-6, -101, 5, 22); g.fillRect(4, -100, 5, 20);
    g.save(); g.translate(-94, -120); g.rotate(-lid * 1.15); g.fillStyle = "#8d6a40"; g.fillRect(-2, -20, 192, 21); g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(-2, -20, 192, 5); g.restore();
  });
}

/** A wombat about 300 long: a barrel on short legs. `step` moves the feet, `sniff` lifts the nose. */
export function drawWombat(g: Ctx, x: number, y: number, s: number, step: number, sniff: number, L: Light, flip = false): void {
  const fur = "#8a705a", dark = "#4a382b", roll = Math.sin(step) * 0.025;
  standing(g, x, y - Math.abs(Math.sin(step)) * 5 * s, s, () => {
    const leg = (fx: number, i: number, far: boolean) => { const a = step + i * Math.PI, dx = Math.sin(a) * 17, up = Math.max(0, Math.cos(a)) * 11; limb(g, [fx, -52], [fx + dx, -13 - up], 27, 20, far ? dark : mix(fur, dark, 0.3), L, far ? 0.3 : 0); spot(g, fx + dx + 7, -8 - up, 23, 9, dark); for (const c of [-3, 7, 17]) line(g, "#d9c8ae", 3.4, [fx + dx + c + 6, -9 - up], [fx + dx + c + 12, -3 - up]); };
    leg(-78, 1, true); leg(64, 0, true);
    g.save(); g.rotate(roll);
    const c = g.createRadialGradient(-34, -138, 14, -16, -86, 160); c.addColorStop(0, mix(fur, L.key, 0.4)); c.addColorStop(0.55, fur); c.addColorStop(1, dark); g.fillStyle = c;
    g.beginPath(); g.moveTo(-140, -62); g.bezierCurveTo(-156, -140, -88, -176, -14, -174); g.bezierCurveTo(58, -174, 104, -150, 108, -92); g.bezierCurveTo(106, -40, 60, -26, -16, -25); g.bezierCurveTo(-90, -24, -132, -32, -140, -62); g.fill();
    // A coarse coat, one short stroke at a time.
    const v = numbers("wombat", 390);
    for (let i = 0; i < 130; i += 1) { const a = v[i]! * TAU, k = Math.sqrt(v[i + 130]!) * 0.9, bx = -18 + Math.cos(a) * 118 * k, by = -100 + Math.sin(a) * 66 * k; line(g, v[i + 260]! > 0.5 ? mix(fur, "#e8d3b4", 0.16) : mix(fur, dark, 0.2), 5, [bx, by], [bx - 9, by + 7]); }
    g.restore();
    leg(-94, 0, false); leg(50, 1, false);
    g.save(); g.translate(96, -98); g.rotate(-sniff * 0.2 + roll);
    for (const e of [-24, 20]) { spot(g, e, -46, 16, 20, mix(fur, dark, 0.35), e * 0.012); spot(g, e + 1, -43, 9, 12, "#c79a86", e * 0.012); }
    const f = g.createLinearGradient(0, -52, 0, 44); f.addColorStop(0, mix(fur, L.key, 0.35)); f.addColorStop(1, mix(fur, dark, 0.35)); g.fillStyle = f;
    g.beginPath(); g.moveTo(-46, -18); g.bezierCurveTo(-42, -58, 24, -62, 46, -34); g.bezierCurveTo(72, -26, 84, -8, 78, 12); g.bezierCurveTo(70, 42, 8, 50, -30, 36); g.bezierCurveTo(-52, 22, -50, 0, -46, -18); g.fill();
    spot(g, 58, 12, 27, 20, mix(fur, "#e8d3b4", 0.4)); spot(g, 66, -9, 20, 14.5, "#1f1613"); spot(g, 61, -14, 6, 3.6, "rgba(255,255,255,0.5)"); 
    spot(g, 22, -20, 9, 10, "#130d0a"); spot(g, 25, -24, 3.3, 3.8, "#ffffff"); g.strokeStyle = "#2a1c15"; g.lineWidth = 3.4; g.beginPath(); g.moveTo(72, 14); g.quadraticCurveTo(56, 29, 38, 21); g.stroke();
    for (const k of [-1, 0, 1]) line(g, "rgba(255,246,228,0.65)", 1.8, [46, 8 + k * 5], [22, 10 + k * 13]); g.restore();
  }, flip);
}

export type DogPose = { run?: number; sit?: boolean; ball?: "white" | "red" | null; wag: number; open?: boolean };
/** A scruffy dog about 280 long, with one brown ear and a red collar. */
export function drawDog(g: Ctx, x: number, y: number, s: number, o: DogPose, L: Light, flip = false): void {
  const coat = "#f3ead8", brown = "#a8642c", run = o.run, up = run === undefined ? 0 : Math.max(0, Math.sin(run)) * 26, pitch = o.sit ? -0.62 : run === undefined ? 0 : Math.sin(run + 0.7) * 0.13;
  standing(g, x, y - up * s, s, () => {
    const hip: P = o.sit ? [-52, -44] : [-78, -104 - pitch * 60], chest: P = o.sit ? [36, -122] : [58, -108 + pitch * 60];
    const leg = (from: P, front: boolean, far: boolean) => {
      const dim = far ? 0.34 : 0, colour = far ? mix(coat, "#8d7a60", 0.35) : coat;
      let knee: P, foot: P;
      if (o.sit) { knee = front ? [from[0] + 6, -64] : [from[0] + 48, -34]; foot = front ? [from[0] + 8, -8] : [from[0] + 62, -8]; }
      else if (run === undefined) { knee = [from[0] + (front ? 4 : -12), -54]; foot = [from[0] + (front ? 2 : 2), -8]; }
      else { const a = run + (front ? 0 : 2.7) + (far ? 0.45 : 0), swing = Math.cos(a), lift = Math.max(0, Math.sin(a)); knee = [from[0] + swing * 34 + (front ? 10 : -8), -58 - lift * 12]; foot = [from[0] + swing * 84, -8 + up - lift * 40]; }
      limb(g, from, knee, front ? 19 : 26, 13, colour, L, dim); limb(g, knee, foot, 12, 8.5, colour, L, dim); g.save(); g.translate(foot[0] + 6, foot[1]); spot(g, 0, 0, 15, 8.5, far ? mix(coat, "#6b5a44", 0.4) : "#fffaf0"); g.restore();
    };
    // Tail first: it never stops.
    const wag = Math.sin(o.wag) * 0.5, tail: P = [hip[0] - 26, hip[1] - 8]; g.strokeStyle = coat; g.lineWidth = 17; g.beginPath(); g.moveTo(tail[0] + 14, tail[1] + 4); g.quadraticCurveTo(tail[0] - 34, tail[1] - 6 - wag * 30, tail[0] - 46 + wag * 32, tail[1] - 62 + Math.abs(wag) * 22); g.stroke(); g.strokeStyle = brown; g.lineWidth = 15; g.beginPath(); g.moveTo(tail[0] - 43 + wag * 26, tail[1] - 48 + Math.abs(wag) * 16); g.lineTo(tail[0] - 46 + wag * 32, tail[1] - 62 + Math.abs(wag) * 22); g.stroke();
    leg([hip[0] + 8, hip[1] + 14], false, true); leg([chest[0] + 6, chest[1] + 22], true, true);
    limb(g, hip, chest, 43, 51, coat, L); 
    g.save(); g.translate(lerp(hip[0], chest[0], 0.36), lerp(hip[1], chest[1], 0.36) - 16); g.rotate(Math.atan2(chest[1] - hip[1], chest[0] - hip[0])); spot(g, 0, 0, 46, 25, brown); g.restore();
    leg(hip, false, false); leg([chest[0] - 10, chest[1] + 24], true, false);
    const head: P = [chest[0] + 66, chest[1] - 70 + (run === undefined ? 0 : Math.sin(run - 0.6) * 9)]; limb(g, [chest[0] + 14, chest[1] - 18], head, 39, 31, coat, L);
    line(g, "#c8342f", 15, [head[0] - 48, head[1] + 14], [head[0] - 12, head[1] + 46]); spot(g, head[0] - 20, head[1] + 56, 9, 9, "#ffd45e");
    g.save(); g.translate(head[0], head[1]); g.rotate(o.sit ? -0.08 : 0.06 + pitch * 0.5);
    const flap = run === undefined ? Math.sin(o.wag / 4) * 0.08 : 0.75 + Math.sin(run) * 0.5;
    const ear = (dx: number, colour: string) => { g.save(); g.translate(-20 + dx, -30); g.rotate(flap); g.fillStyle = colour; g.beginPath(); g.moveTo(-10, -4); g.bezierCurveTo(-46, 4, -44, 62, -20, 66); g.bezierCurveTo(-2, 62, 6, 22, 12, 2); g.fill(); g.restore(); };
    ear(16, mix(brown, "#2a1608", 0.45));
    // Lower jaw, then ball, then the face over both, so the ball is held and not stuck on.
    const mouth = o.ball ? 0.42 : o.open ? 0.32 : 0.06; g.save(); g.translate(18, 16); g.rotate(mouth); g.fillStyle = "#e6d8bf"; g.beginPath(); g.roundRect(-8, -4, 66, 20, 10); g.fill(); g.fillStyle = "#e0637a"; g.beginPath(); g.roundRect(6, -8, 50, 11, 6); g.fill(); g.restore();
    if (o.open && !o.ball) { g.fillStyle = "#e0637a"; g.beginPath(); g.moveTo(42, 22); g.quadraticCurveTo(74, 40, 62, 66 + Math.sin(o.wag) * 4); g.quadraticCurveTo(44, 66, 34, 28); g.fill(); }
    if (o.ball) drawBall(g, 62, 19, 23, 0.7, o.ball === "white");
    const c = g.createLinearGradient(0, -46, 0, 36); c.addColorStop(0, mix(coat, L.key, 0.4)); c.addColorStop(1, mix(coat, L.shade, 0.22)); g.fillStyle = c;
    g.beginPath(); g.moveTo(-34, 8); g.bezierCurveTo(-44, -40, -12, -52, 14, -44); g.quadraticCurveTo(30, -36, 38, -20); g.lineTo(78, -13); g.quadraticCurveTo(92, -8, 88, 6); g.quadraticCurveTo(82, 16, 62, 13); g.lineTo(20, 24); g.quadraticCurveTo(-20, 38, -34, 8); g.fill();
    g.fillStyle = brown; g.beginPath(); g.moveTo(-32, -14); g.bezierCurveTo(-32, -48, 4, -52, 20, -40); g.quadraticCurveTo(28, -14, 6, -4); g.quadraticCurveTo(-20, 4, -32, -14); g.fill();
    spot(g, 84, -10, 12, 9.5, "#1d1512"); spot(g, 81, -14, 3.6, 2.4, "rgba(255,255,255,0.7)"); spot(g, 21, -17, 8, 9.5, "#1a110b"); spot(g, 24, -20, 3, 3.4, "#ffffff"); line(g, "#5a3214", 4, [10, -34], [24, -35]);
    ear(0, brown); g.restore();
  }, flip);
}

/** The fire engine, 640 long. `roll` turns the wheels and `beacon` 0 to 1 is how bright the lamp on the roof is. */
export function drawFireEngine(g: Ctx, x: number, y: number, s: number, roll: number, beacon: number, L: Light): void {
  standing(g, x, y, s, () => {
    const bounce = Math.sin(roll * 2.1) * 2.5; g.fillStyle = "rgba(2,6,20,0.4)"; g.beginPath(); g.ellipse(0, 0, 340, 20, 0, 0, TAU); g.fill();
    g.save(); g.translate(0, bounce);
    const c = g.createLinearGradient(0, -230, 0, -30); c.addColorStop(0, "#ff6a55"); c.addColorStop(0.35, "#d8261f"); c.addColorStop(1, mix("#8c1213", L.shade, 0.2)); g.fillStyle = c;
    g.beginPath(); g.moveTo(-312, -218); g.lineTo(138, -218); g.lineTo(146, -246); g.lineTo(262, -246); g.quadraticCurveTo(286, -242, 298, -180); g.lineTo(320, -118); g.lineTo(320, -34); g.lineTo(-312, -34); g.fill();
    g.fillStyle = "#f7f1df"; g.fillRect(-312, -112, 632, 23); g.fillStyle = "#ffd23f"; g.fillRect(-312, -86, 632, 8);
    // The crew's windows, with a face in the front one.
    g.fillStyle = "#17273d"; g.beginPath(); g.moveTo(216, -226); g.lineTo(258, -226); g.quadraticCurveTo(272, -222, 284, -152); g.lineTo(216, -152); g.fill(); g.beginPath(); g.roundRect(152, -226, 52, 74, 6); g.fill();
    spot(g, 240, -172, 17, 21, "#c98f63"); g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(240, -184, 20, Math.PI, 0); g.fill(); g.fillRect(216, -186, 52, 5); spot(g, 247, -173, 2.6, 3.4, "#1c130c"); g.strokeStyle = "#5a2a18"; g.lineWidth = 2.6; g.beginPath(); g.arc(247, -165, 6, 0.3, 2); g.stroke();
    g.fillStyle = "rgba(220,238,255,0.28)"; g.beginPath(); g.moveTo(156, -222); g.lineTo(176, -222); g.lineTo(162, -156); g.lineTo(156, -156); g.fill();
    for (const px of [-296, -196, -96]) { g.fillStyle = "#b9c2cc"; g.beginPath(); g.roundRect(px, -204, 90, 80, 5); g.fill(); g.strokeStyle = "rgba(30,40,56,0.45)"; g.lineWidth = 3; for (let i = 1; i < 6; i += 1) { g.beginPath(); g.moveTo(px + 5, -204 + i * 13.4); g.lineTo(px + 85, -204 + i * 13.4); g.stroke(); } }
    g.fillStyle = "#b9c2cc"; g.beginPath(); g.arc(52, -164, 34, 0, TAU); g.fill(); g.strokeStyle = "#7d3b2a"; g.lineWidth = 8; for (const r of [28, 17]) { g.beginPath(); g.arc(52, -164, r, 0, TAU); g.stroke(); }
    // The ladder along the roof.
    g.strokeStyle = "#dfe6ec"; g.lineWidth = 7; g.beginPath(); g.moveTo(-336, -238); g.lineTo(176, -266); g.moveTo(-336, -258); g.lineTo(176, -286); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 17; i += 1) { const lx = -326 + i * 30, ly = -238 - i * 1.64; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, ly - 20); g.stroke(); }
    g.fillStyle = "#28324a"; g.fillRect(196, -258, 44, 13); g.fillStyle = mix("#3a6fd0", "#bfe0ff", beacon); g.beginPath(); g.roundRect(202, -276, 32, 20, 8); g.fill();
    g.fillStyle = "#fff6cf"; g.beginPath(); g.roundRect(296, -84, 22, 27, 6); g.fill(); glow(g, 316, -70, 120, "#fff2c0", 0.55); g.restore();
    glow(g, 218, -266, 190, "#6db4ff", 0.12 + 0.55 * beacon);
    for (const wx of [-212, -118, 218]) { spot(g, wx, -40, 45, 45, "#14171f"); spot(g, wx, -40, 25, 25, "#aab4bf"); g.save(); g.translate(wx, -40); g.rotate(roll); for (let i = 0; i < 5; i += 1) { g.rotate(TAU / 5); spot(g, 15, 0, 4, 4, "#4d5866"); } g.restore(); }
  });
}
/** Smoke from (x, y), rising and leaning. `amount` 0 to 1. */
export function drawSmoke(g: Ctx, x: number, y: number, s: number, t: number, amount: number, shade = "#5c626d"): void {
  if (amount <= 0) return; const v = numbers("smoke", 72);
  for (let i = 0; i < 24; i += 1) { const q = (t / 2600 + v[i * 3]!) % 1, r = (24 + q * 130) * s * (0.7 + v[i * 3 + 1]! * 0.6), a = Math.sin(Math.min(1, q * 4) * Math.PI / 2) * (1 - q) * 0.4 * amount, px = x + (Math.sin(q * 5 + i) * 26 + q * 90) * s, py = y - q * 420 * s; const c = g.createRadialGradient(px, py, 0, px, py, r); c.addColorStop(0, rgba(shade, a)); c.addColorStop(0.55, rgba(shade, a * 0.7)); c.addColorStop(1, rgba(shade, 0)); g.fillStyle = c; g.fillRect(px - r, py - r, r * 2, r * 2); }
}
/** A slice of toast, well past done, still smoking. */
export function drawToast(g: Ctx, x: number, y: number, s: number, turn: number, t: number): void {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s);
  const slice = new Path2D("M-50 58V-14C-72 -30 -58 -62 -28 -60H28C58 -62 72 -30 50 -14V58Q50 64 44 64H-44Q-50 64 -50 58Z");
  g.fillStyle = "#6b4322"; g.save(); g.translate(7, 6); g.fill(slice); g.restore(); const c = g.createRadialGradient(-8, -4, 6, 0, 0, 80); c.addColorStop(0, "#3a2a20"); c.addColorStop(0.7, "#16100c"); c.addColorStop(1, "#0a0705"); g.fillStyle = c; g.fill(slice); g.strokeStyle = "#7c4d26"; g.lineWidth = 6; g.stroke(slice);
  const v = numbers("crumbs", 60); for (let i = 0; i < 26; i += 1) { g.fillStyle = i % 4 ? "rgba(120,90,66,0.5)" : `rgba(255,${120 + i * 3},50,${0.35 + 0.35 * Math.sin(t / 300 + i)})`; g.beginPath(); g.arc(-40 + v[i * 2]! * 80, -44 + v[i * 2 + 1]! * 98, 2 + (i % 3), 0, TAU); g.fill(); }
  g.restore(); drawSmoke(g, x, y - 50 * s, s * 0.6, t, 1, "#8c929c");
}

/** Water thrown from (x, y): a rope of white that breaks into drops. `power` is how far, `amount` 0 to 1. */
export function drawJet(g: Ctx, x: number, y: number, dir: number, power: number, t: number, amount: number, size = 1, fall = 0.95): void {
  if (amount <= 0.02) return;
  const n = 90, v = numbers("jet", n * 3), at = (i: number, q: number): P => { const a = dir + (v[i * 3]! - 0.5) * 0.2, p = power * (0.86 + v[i * 3 + 1]! * 0.22) * amount; return [x + Math.cos(a) * p * q, y + Math.sin(a) * p * q + power * fall * q * q]; };
  g.save(); g.lineCap = "round";
  for (let i = 0; i < 9; i += 1) { const q = (t / 1100 + i / 9) % 1, p = at(i, q); glow(g, p[0], p[1], (22 + q * 70) * size, "#dcefff", 0.26 * (1 - q) * amount); }
  for (let i = 0; i < n; i += 1) { const q = (t / 1000 * (0.9 + v[i * 3 + 1]! * 0.3) + v[i * 3 + 2]!) % 1, p = at(i, q), z = at(i, Math.max(0, q - 0.035)); g.strokeStyle = `rgba(${i % 3 ? "240,249,255" : "150,205,245"},${(1 - q * 0.65) * 0.9 * clamp(amount * 1.5)})`; g.lineWidth = (6.5 - q * 3.6 + (i % 3)) * size; g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(p[0], p[1]); g.stroke(); }
  g.restore();
}
/** A pop-up sprinkler head. `up` 0 is hidden in the turf. */
export function drawSprinkler(g: Ctx, x: number, y: number, s: number, up: number): void {
  standing(g, x, y, s, () => {
    spot(g, 0, 0, 40, 11, "#1d2a1a"); if (up <= 0) return; const h = 74 * up;
    const c = g.createLinearGradient(-16, 0, 16, 0); c.addColorStop(0, "#59626f"); c.addColorStop(0.4, "#dfe6ec"); c.addColorStop(1, "#38404c"); g.fillStyle = c; g.fillRect(-11, -h, 22, h);
    g.fillStyle = "#23282f"; g.beginPath(); g.roundRect(-21, -h - 26, 42, 30, 7); g.fill(); g.fillStyle = "#e0a832"; g.beginPath(); g.roundRect(4, -h - 20, 27, 13, 5); g.fill(); spot(g, 0, 1, 24, 6, "rgba(10,20,10,0.55)");
  });
}
