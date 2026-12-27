import type { ClubRef, Kit } from "../club-art/kit.js";
import { crew, playerPart, type Member, type Part } from "./casting.js";
import { drawFan, frontRow } from "./crowd.js";
import { FONT, type Scene, type SceneLook, type Shot, type View } from "./director.js";
import { confetti } from "./effects.js";
import { hashOf } from "./moments.js";
import { clamp, lerp, mix, ramp, rgba, TAU, words, type Ctx, type P } from "./paint.js";
import { drawPerson, FACES, limb, type Face, type Light, type Look, type Pose, type Wear } from "./people.js";
import { AIR, drawArena, drawDust, drawSoft, drawStumps, makeArena, type Hour } from "./set.js";

/**
 * An uninvited runner stops play. It is a joke for the crowd: a grown man in a barrel, chased, caught and led off in a
 * borrowed coat. The barrel is part of drawing him and cannot be left out, and it always covers him from the chest to
 * the knees.
 */
export type StreakerInput = { batting: { club: ClubRef; kit: Kit }; bowling: { club: ClubRef; kit: Kit; team: readonly Member[] }; batter: Member | null; hour: Hour; whites: boolean; seed: string };
export const STREAKER_LABEL = "Play stops. Someone in a barrel has run onto the ground.";

/** Measured like a person, from the hollow of the neck down: the barrel's rim, its foot, and where the knee is behind it. */
export const BARREL = { top: 14, bottom: 408, wide: 104 } as const;
export const KNEE = 392;
/** Shoulders, arms and head; the chest is behind the barrel, and nothing below the waist is drawn but the shins. */
const RUNNER: { look: Look; wear: Wear } = {
  look: { skin: "#eab892", hair: "#8a4a26", style: "curls", woman: false, beard: 3, moustache: true, eye: "#4f7a55", jaw: 1.04, age: 0.75, hat: "none", hatColours: ["#ffffff", "#ffffff"], broad: 0.98, tall: 1 },
  wear: { top: "tee", main: "#eab892", second: "#eab892", legs: "#eab892", shoes: "#f4f6f8", long: false },
};
type Act = { at: P; s: number; run: number; stride?: number; lean?: number; face: Face; turn?: number; l: Pose["l"]; r: Pose["r"]; coat?: boolean };

function drawRunner(g: Ctx, o: Act, L: Light, sign: string): void {
  const { look, wear } = RUNNER, stride = o.stride ?? 1, wood = "#a9703a";
  g.save(); g.translate(o.at[0], o.at[1]); g.scale(o.s, o.s); g.translate(0, -566); g.rotate(o.lean ?? 0);
  // Shins, long football socks and shoes, from inside the foot of the barrel.
  for (const i of [1, 0]) {
    const a = o.run + i * Math.PI, e = i ? 1 : -1, knee: P = [e * 34 + Math.cos(a) * 24 * stride, KNEE], foot: P = [e * 30 + Math.cos(a) * 88 * stride, 566 - Math.max(0, Math.sin(a)) * 92 * stride], mid: P = [lerp(knee[0], foot[0], 0.34), lerp(knee[1], foot[1] - 14, 0.34)];
    limb(g, knee, [foot[0], foot[1] - 14], 23, 15, look.skin, L, i ? 0.2 : 0); limb(g, mid, [foot[0], foot[1] - 14], 22, 15.5, "#c8342f", L, i ? 0.2 : 0);
    g.save(); g.translate(foot[0], foot[1]); g.fillStyle = "#f4f6f8"; g.beginPath(); g.moveTo(-17, -24); g.quadraticCurveTo(-22, -4, -18, 0); g.lineTo(38, 0); g.quadraticCurveTo(38, -14, 14, -26); g.fill(); g.fillStyle = "#5a616d"; g.fillRect(-19, -2, 58, 6); g.restore();
  }
  const { top, bottom, wide } = BARREL;
  // The far rim, then the man, then the barrel over him.
  g.fillStyle = "#3a2212"; g.beginPath(); g.ellipse(0, top, wide, 19, 0, 0, TAU); g.fill();
  drawPerson(g, 0, 0, 1, look, wear, { face: o.face, turn: o.turn ?? 0, l: o.l, r: o.r, cut: true }, L, (gg) => {
    const side = (k: number, y: number) => { const v = (y - top) / (bottom - top); return k * (wide + Math.sin(v * Math.PI) * 25); };
    const body = new Path2D(); body.moveTo(-wide, top); for (let y = top; y <= bottom; y += 14) body.lineTo(side(-1, y), y); body.quadraticCurveTo(0, bottom + 30, side(1, bottom), bottom); for (let y = bottom; y >= top; y -= 14) body.lineTo(side(1, y), y); body.quadraticCurveTo(0, top + 38, -wide, top);
    const c = gg.createLinearGradient(L.side * 130, 0, -L.side * 130, 0); c.addColorStop(0, mix(wood, L.key, 0.4)); c.addColorStop(0.4, wood); c.addColorStop(1, mix(wood, L.shade, 0.62)); gg.fillStyle = c; gg.fill(body);
    gg.save(); gg.clip(body); gg.strokeStyle = "rgba(50,26,10,0.5)"; gg.lineWidth = 3; for (const k of [-0.78, -0.5, -0.18, 0.18, 0.5, 0.78]) { gg.beginPath(); for (let y = top; y <= bottom + 20; y += 16) gg.lineTo(side(k, Math.min(y, bottom)), y + 20 * (1 - k * k)); gg.stroke(); }
    for (const y of [48, 128, 300, 372]) { gg.strokeStyle = "#59626f"; gg.lineWidth = 19; gg.beginPath(); gg.moveTo(side(-1, y) - 4, y); gg.quadraticCurveTo(0, y + 38, side(1, y) + 4, y); gg.stroke(); gg.strokeStyle = "rgba(230,240,250,0.5)"; gg.lineWidth = 3; gg.beginPath(); gg.moveTo(side(-1, y) - 4, y - 5); gg.quadraticCurveTo(0, y + 33, side(1, y) + 4, y - 5); gg.stroke(); }
    gg.restore();
    // Two braces hold it up, and a painted sign says what he thinks.
    gg.strokeStyle = "#c8342f"; gg.lineWidth = 15; gg.lineCap = "round"; for (const e of [-1, 1]) { gg.beginPath(); gg.moveTo(e * 45, 0); gg.lineTo(e * 58, top + 30); gg.stroke(); gg.fillStyle = "#e9d28a"; gg.beginPath(); gg.arc(e * 58, top + 31, 7, 0, TAU); gg.fill(); }
    gg.save(); gg.translate(0, 226); gg.rotate(-0.05); gg.fillStyle = "#fbf6e6"; gg.fillRect(-88, -44, 176, 82); gg.strokeStyle = "rgba(60,30,10,0.5)"; gg.lineWidth = 2; gg.strokeRect(-88, -44, 176, 82); gg.fillStyle = "#20304f"; gg.textAlign = "center"; gg.textBaseline = "alphabetic"; words(gg, sign, 0, 14, 50, 160, FONT, 800); gg.restore();
    if (o.coat) for (const e of [-1, 1]) {
      const q = gg.createLinearGradient(e * 40, 0, e * 150, 0); q.addColorStop(0, "#d2b48a"); q.addColorStop(1, mix("#a98253", L.shade, e === L.side ? 0.1 : 0.45)); gg.fillStyle = q; gg.beginPath(); gg.moveTo(e * 16, -22); gg.quadraticCurveTo(e * 84, -10, e * 106, 26); gg.quadraticCurveTo(e * 152, 210, e * 146, 470); gg.quadraticCurveTo(e * 100, 486, e * 62, 474); gg.quadraticCurveTo(e * 84, 240, e * 16, -22); gg.fill();
      gg.strokeStyle = "rgba(70,44,20,0.45)"; gg.lineWidth = 4; gg.beginPath(); gg.moveTo(e * 100, 90); gg.quadraticCurveTo(e * 122, 250, e * 116, 440); gg.stroke(); gg.fillStyle = "#8d6a40"; gg.beginPath(); gg.moveTo(e * 14, -26); gg.lineTo(e * 60, 4); gg.lineTo(e * 44, 70); gg.fill();
    }
  });
  g.restore();
}

export async function makeStreaker(o: StreakerInput, crest: HTMLCanvasElement | null, tick: () => Promise<void>): Promise<Scene> {
  const home = o.batting, p = home.kit.palette, club = [p.main, p.trim] as const, air = AIR[o.hour], L = air.light, look: SceneLook = { main: p.main, accent: p.trim, ink: home.kit.ink, crest };
  const arena = await makeArena({ club, ink: home.kit.ink, hour: o.hour, seed: o.seed, big: true, words: [home.club.name.toUpperCase(), o.bowling.club.name.toUpperCase()] }, tick);
  const cap = o.whites ? { whites: true, hat: "cap" as const } : { whites: false }, field = o.bowling.team.slice(0, 4).map((m) => playerPart(m, o.bowling.club, o.bowling.kit, cap)), bat = o.batter && playerPart(o.batter, home.club, home.kit, { whites: o.whites, hat: "helmet" });
  const chase = [crew("steward", `${o.seed}a`, club), crew("police", `${o.seed}b`, club), crew("steward", `${o.seed}c`, club)] as const, fans = frontRow(o.seed, club, 9), sign = (["OOPS", "HI MUM", "HOWZAT?", "SORRY"] as const)[hashOf(o.seed) % 4]!;
  await tick();
  const shadow = (g: Ctx, x: number, y: number, s: number) => { g.fillStyle = "rgba(2,6,20,0.36)"; g.beginPath(); g.ellipse(x, y, 128 * s, 17 * s, 0, 0, TAU); g.fill(); };
  const ground = (g: Ctx, y: number, slide: number) => { const c = g.createLinearGradient(0, y, 0, 1000); c.addColorStop(0, mix(air.turf[1], air.shade, 0.3)); c.addColorStop(1, air.turf[0]); g.fillStyle = c; g.fillRect(-1900, y, 3800, 700); g.fillStyle = rgba(mix(air.turf[0], "#ffffff", 0.3), 0.16); const off = ((slide % 480) + 480) % 480; for (let i = -6; i < 7; i += 1) { const x = i * 480 - off; g.beginPath(); g.moveTo(x * 0.8, y); g.lineTo((x + 240) * 0.8, y); g.lineTo((x + 240) * 1.35, 1100); g.lineTo(x * 1.35, 1100); g.fill(); } };
  /** Someone running to the right. */
  const runs = (g: Ctx, q: Part, x: number, foot: number, s: number, a: number, o2: { face?: Face; reach?: boolean } = {}) => {
    const c = Math.cos(a), n = Math.sin(a); shadow(g, x, foot, s * 0.8);
    drawPerson(g, x, foot - 556 * s + Math.abs(n) * 12 * s, s, q.look, q.wear, { face: o2.face ?? FACES.effort, turn: 0.55, lean: 0.17, twist: 0.35, l: { to: o2.reach ? [150, 34] : [-30 + n * 96, 118 - n * 40], hand: o2.reach ? "open" : "fist", behind: true }, r: { to: o2.reach ? [184, 74] : [40 - n * 96, 118 + n * 40], hand: o2.reach ? "open" : "fist" }, feet: [[-46 + c * 132, 558 - Math.max(0, n) * 120], [-46 - c * 132, 558 - Math.max(0, -n) * 120]], knees: [-1, -1] }, L);
  };
  /** A player who has stopped to watch. */
  const watching = (g: Ctx, q: Part, x: number, foot: number, s: number, t: number, i: number) => { const e = x < 0 ? 1 : -1; shadow(g, x, foot, s * 0.8); drawPerson(g, x, foot - 566 * s, s, q.look, q.wear, { face: i % 3 === 2 ? FACES.awe : FACES.laugh, turn: e * 0.6, tilt: Math.sin(t / 240 + i) * 0.05, ...(i % 2 ? { l: { to: [-74, 176], hand: "fist" }, r: { to: [e > 0 ? 130 : 74, e > 0 ? 40 : 176], hand: e > 0 ? "point" : "fist" } } : { l: { to: [-74, 176], hand: "fist" }, r: { to: [40, -66], hand: "open", turn: -0.6 } }), feet: [[-42, 566], [44, 566]] } as Pose, L); };
  const up = (t: number, i = 0): Pose["l"] => ({ to: [(i ? 1 : -1) * (134 + Math.sin(t / 120 + i) * 12), -146 + Math.sin(t / 105 + i * 2) * 26], hand: "open" });
  const say = (text: string, from = 350) => ({ kind: "tag" as const, text: `"${text}"`, from });
  const soft = (v: View, x: number, y = 430, zoom = 1.4) => drawSoft(v.g, arena, v.w, x, y, zoom, 0.05);

  const shots: Shot[] = [
    { id: "on", ms: 2700, enter: "wipe", cam: [[-90, -30, 1.12], [70, 30, 1.34]], shake: 0.9, words: "Play stops. Someone in a barrel runs onto the ground, the players stop and the crowd roars. The commentator has lost the thread.", captions: [{ kind: "tag", text: "PLAY STOPPED", to: 1150 }, say("And the next ball is... who is that?", 1200)],
      draw(v) {
        const { g, t, u, w } = v;
        v.layer(1, () => {
          drawArena(g, arena, t, 1); const far = Math.min(w * 0.5, 720);
          field.slice(0, 3).forEach((q, i) => watching(g, q, [0.34, 0.66, -0.16][i]! * far, [752, 790, 740][i]!, 0.2 + i * 0.015, t, i));
          const x = lerp(-far * 0.95, far * 0.34, u);
          [0, 1].forEach((i) => runs(g, chase[i]!, x - 190 - i * 110, 818 + i * 8, 0.25, t / 78 + i * 1.7));
          shadow(g, x, 820, 0.3); drawRunner(g, { at: [x, 820 - Math.abs(Math.sin(t / 82)) * 9], s: 0.31, run: t / 82, lean: 0.09, face: FACES.laugh, turn: 0.4, l: up(t), r: up(t, 1) }, L, sign);
        });
      } },
    { id: "chase", ms: 3000, enter: "cut", cam: [[-40, 0, 1.0], [30, 0, 1.08]], shake: 2, words: "Stewards and a police officer give chase.", captions: [say("I have completely lost my place, folks", 250)],
      draw(v) {
        const { g, t, u, w } = v, near = clamp(w / 1500, 0.6, 1), x = lerp(120, 250, u) * near, gap = lerp(1, 0.8, u);
        v.layer(0.4, () => soft(v, -700 + t * 0.5));
        v.layer(1, () => {
          ground(g, 610, t * 1.5);
          runs(g, chase[2], x - 1010 * gap * near, 790, 0.86, t / 74 + 2, {}); runs(g, chase[1], x - 700 * gap * near, 800, 0.92, t / 72 + 1, { face: FACES.shout }); runs(g, chase[0], x - 390 * gap * near, 826, 0.98, t / 70, { reach: true, face: FACES.effort });
          for (let i = 0; i < 3; i += 1) drawDust(g, x - 40 - i * 300 * near, 830, 0.8, ((t + i * 230) % 700) + 40, -1, "#6d8f45");
          shadow(g, x, 832, 1); drawRunner(g, { at: [x, 830 - Math.abs(Math.sin(t / 76)) * 26], s: 1.02, run: t / 76, lean: 0.1 + Math.sin(t / 76) * 0.03, face: { ...FACES.laugh, open: 0.7 + Math.sin(t / 90) * 0.25 }, turn: -0.35 + Math.sin(t / 420) * 0.6, l: up(t), r: up(t, 1) }, L, sign);
        });
      } },
    { id: "leap", ms: 2500, enter: "cut", cam: [[-30, 10, 1.0], [30, -10, 1.1]], shake: 0.8, words: "He leaps clean over the stumps while the players laugh.", captions: [say("Over the stumps! Not a bail moved", 800)],
      draw(v) {
        const { g, t, u, w } = v, near = clamp(w / 1500, 0.62, 1), k = clamp((u - 0.08) / 0.84), slow = k < 0.5 ? 0.5 - 0.5 * (1 - 2 * k) ** 1.5 : 0.5 + 0.5 * (2 * k - 1) ** 1.5, air2 = clamp((slow - 0.2) / 0.6), high = Math.sin(air2 * Math.PI) * 196, x = lerp(-820, 820, slow) * near;
        v.layer(0.35, () => soft(v, 200));
        v.layer(1, () => {
          ground(g, 590, 0); g.fillStyle = mix("#d0b883", air.shade, 0.16); g.fillRect(-1900, 690, 3800, 150); g.fillStyle = "rgba(255,255,255,0.9)"; g.fillRect(110, 690, 11, 150);
          if (bat) watching(g, bat, 430 * near, 716, 0.72, t, 0); field.slice(0, 2).forEach((q, i) => watching(g, q, (i ? 660 : -470) * near, 690, 0.66, t, i + 1));
          drawStumps(g, 0, 806, 0.92, -1, 1); shadow(g, x, 822, 0.9 - high / 600);
          drawRunner(g, { at: [x, 820 - high - (air2 <= 0 || air2 >= 1 ? Math.abs(Math.sin(t / 80)) * 20 : 0)], s: 0.74, run: air2 > 0 && air2 < 1 ? 0.35 : t / 80, stride: air2 > 0 && air2 < 1 ? 1.25 : 1, lean: lerp(-0.14, 0.2, air2), face: FACES.roar, turn: 0.35, l: { to: [-140, -118], hand: "open" }, r: { to: [142, -128], hand: "open" } }, L, sign);
        });
      } },
    { id: "caught", ms: 2300, enter: "cut", cam: [[0, 0, 1.04], [0, 12, 1.16]], shake: 1.6, words: "Security catch him, barrel and all.", captions: [say("Got him. Well held, that steward", 500)],
      draw(v) {
        const { g, t } = v, hit = ramp(t, 260, 560), rock = Math.sin(t / 130) * 0.13 * Math.exp(-Math.max(0, t - 420) / 800) * hit, from = lerp(380, 0, hit);
        v.layer(0.35, () => soft(v, -300));
        v.layer(1, () => {
          ground(g, 600, 0); field.slice(1, 3).forEach((q, i) => watching(g, q, (i ? 1 : -1) * 620, 720, 0.74, t, i));
          const hold = (q: Part, e: 1 | -1, i: number) => drawPerson(g, e * (212 + from), 338 + i * 10, 0.96, q.look, q.wear, { face: hit > 0.9 ? FACES.effort : FACES.shout, turn: -e * 0.6, lean: -e * 0.2, l: { to: e > 0 ? [-170, 110] : [30, 160], hand: "open" }, r: { to: e > 0 ? [-30, 160] : [170, 110], hand: "open" }, feet: [[-70 + e * 60, 520], [70 + e * 60, 524]] }, L);
          hold(chase[1], 1, 1); drawRunner(g, { at: [0, 852], s: 1, run: 0.4, stride: 0.5, lean: rock, face: hit < 0.6 ? FACES.awe : FACES.laugh, turn: Math.sin(t / 260) * 0.4, l: up(t), r: up(t, 1) }, L, sign); hold(chase[0], -1, 0);
          for (const e of [-1, 1]) drawDust(g, e * 110, 852, 1.6, t - 300, e, "#7f9a55");
        });
      } },
    { id: "coat", ms: 3200, enter: "cut", cam: [[0, 0, 1.0], [0, 0, 1.1]], shake: 1.1, words: "Someone puts a coat round him and he is led away, waving, to a huge cheer.", captions: [{ kind: "title", text: "BACK TO THE CRICKET", sub: "The match carries on from the next ball", from: 1050 }],
      draw(v) {
        const { g, t, w } = v, step = t / 190, wave = Math.sin(t / 120);
        v.layer(0.35, () => soft(v, 260));
        v.layer(0.7, () => { for (let i = 0; i < 8; i += 1) drawFan(g, fans[i % fans.length]!, (i - 3.5) * 232, 470 + (i % 2) * 18, 0.84, i * 3 + 1, t, 1, L); g.fillStyle = mix(p.main, "#050a18", 0.2); g.fillRect(-1900, 618, 3800, 74); g.fillStyle = home.kit.ink; g.textAlign = "center"; g.textBaseline = "alphabetic"; for (let i = -2; i < 3; i += 1) words(g, home.club.name.toUpperCase(), i * 480, 672, 46, 420, FONT, 700); });
        v.layer(1, () => {
          ground(g, 690, 0);
          const side = (q: Part, e: 1 | -1) => { shadow(g, e * 268, 868, 0.9); drawPerson(g, e * 268, 336 - Math.abs(Math.sin(step)) * 8, 0.94, q.look, q.wear, { face: e > 0 ? FACES.calm : FACES.smile, turn: -e * 0.35, l: { to: e > 0 ? [-140, 92] : [-74, 236], hand: e > 0 ? "flat" : "fist" }, r: { to: e > 0 ? [74, 236] : [140, 92], hand: e > 0 ? "fist" : "flat" }, feet: [[-28, 560 - Math.max(0, Math.sin(step)) * 60], [28, 560 - Math.max(0, -Math.sin(step)) * 60]], step: [Math.max(0, Math.sin(step)), Math.max(0, -Math.sin(step))] }, L); };
          shadow(g, 0, 880, 1); drawRunner(g, { at: [0, 876 - Math.abs(Math.sin(step)) * 8], s: 0.98, run: step, stride: 0.28, lean: Math.sin(step) * 0.03, face: FACES.beam, turn: Math.sin(t / 500) * 0.4, l: { to: [-96, 150], hand: "fist" }, r: { to: [128 + wave * 22, -160], hand: "open", turn: wave * 0.2 }, coat: true }, L, sign);
          side(chase[0], -1); side(chase[1], 1);
        });
        v.layer(1.5, () => confetti(g, w * 1.2, 900, t + 1500, { seed: "coat", n: 34, colours: [p.main, p.trim, "#ffffff"], size: 1.1 }));
      } },
  ];
  return { id: "streaker", label: STREAKER_LABEL, look, shots, still: { shot: "coat", at: 1400 } };
}
