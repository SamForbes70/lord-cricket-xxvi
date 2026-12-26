import type { ClubRef, Kit } from "../club-art/kit.js";
import { crew, playerPart, type Member, type Part } from "./casting.js";
import { drawFan, frontRow } from "./crowd.js";
import type { Caption, Scene, SceneLook, Shot, View } from "./director.js";
import { bokeh, confetti } from "./effects.js";
import type { ReplayKind } from "./moments.js";
import { clamp, easeIn, easeOut, glow, lerp, mix, ramp, smooth, TAU, type Ctx, type P } from "./paint.js";
import { blendFace, drawHand, drawPerson, FACES, type Pose, type Wear } from "./people.js";
import { AIR, drawArena, drawBall, drawBat, drawDust, drawFlight, drawSoft, drawStumps, makeArena, type Hour } from "./set.js";

/** A replay of one recorded ball. Everything it states (who, how out, which way) comes from the record. */
export type ReplayInput = {
  kind: ReplayKind; over: string; hatTrick: boolean;
  batter: Member; batting: { club: ClubRef; kit: Kit }; bowler: Member; bowling: { club: ClubRef; kit: Kit; team: readonly Member[] };
  /** The fielder in the scorebook, when one is recorded. */
  fielder: Member | null; leftHanded: boolean; aerial: boolean;
  direction: { x: number; front: boolean }; hour: Hour; whites: boolean; seed: string;
};

const CALL: Record<ReplayKind, string> = { SIX: "SIX!", BOWLED: "BOWLED!", LBW: "LBW!", CAUGHT: "CAUGHT!", RUN_OUT: "RUN OUT!", STUMPED: "STUMPED!", HIT_WICKET: "HIT WICKET!", DROP: "DROPPED!" };
/** One plain sentence saying what the replay shows. */
export function replayWords(o: Pick<ReplayInput, "kind" | "batter" | "bowler" | "fielder" | "over" | "hatTrick">): string {
  const b = o.batter.name, by = o.bowler.name, f = o.fielder?.name, own = o.fielder?.playerId === o.bowler.playerId;
  const what: Record<ReplayKind, string> = {
    SIX: `${b} hits ${by} into the crowd for six`, BOWLED: `${b} is bowled by ${by}`, LBW: `${b} is out leg before wicket to ${by}`,
    CAUGHT: own ? `${b} is caught and bowled by ${by}` : f ? `${b} is caught by ${f} off ${by}` : `${b} is caught off ${by}`, RUN_OUT: f ? `${b} is run out by ${f}` : `${b} is run out`,
    STUMPED: f ? `${b} is stumped by ${f} off ${by}` : `${b} is stumped off ${by}`, HIT_WICKET: `${b} hits the wicket, bowled ${by}`, DROP: `${b} is dropped off ${by}`,
  };
  return `${what[o.kind]}, over ${o.over}${o.hatTrick ? ". That is a hat-trick" : ""}.`;
}

/** Hands and bat through a swing: up behind, down through the ball at one half, and over the shoulder. */
function swing(k: number, low: boolean): { hands: P; bat: number } {
  const down = clamp(k * 2), up = clamp(k * 2 - 1), a = low ? 455 : 472, deg = k < 0.5 ? lerp(296, a, easeIn(down) * 0.7 + down * 0.3) : lerp(a, low ? 540 : 668, easeOut(up));
  const hands: P = k < 0.5 ? [lerp(22, -46, smooth(down)), lerp(58, 168, smooth(down))] : [lerp(-46, low ? -96 : 26, smooth(up)), lerp(168, low ? 118 : -44, smooth(up))];
  return { hands, bat: (deg * Math.PI) / 180 };
}

export async function makeReplay(o: ReplayInput, crests: { batting: HTMLCanvasElement | null; bowling: HTMLCanvasElement | null }, tick: () => Promise<void>): Promise<Scene> {
  const bat = o.batting, fld = o.bowling, air = AIR[o.hour], L = air.light, good = o.kind === "SIX" || o.kind === "DROP" ? bat : fld, crest = good === bat ? crests.batting : crests.bowling;
  const colours = [good.kit.palette.main, good.kit.palette.trim] as const, white = !o.whites, words1 = replayWords(o);
  const look: SceneLook = { main: colours[0], accent: colours[1], ink: good.kit.ink, crest };
  const arena = await makeArena({ club: colours, ink: good.kit.ink, hour: o.hour, seed: o.seed, big: true, words: [bat.club.name.toUpperCase(), fld.club.name.toUpperCase()] }, tick);
  const batter = playerPart(o.batter, bat.club, bat.kit, { whites: o.whites, hat: "helmet" }), wearBat: Wear = { ...batter.wear, crest: crests.batting, pads: "#f1f4f6", gloves: "#f1f4f6" };
  const cap = o.whites ? { whites: true, hat: "cap" as const } : { whites: o.whites }, bowler = playerPart(o.bowler, fld.club, fld.kit, cap), catcher = playerPart(o.fielder ?? o.bowler, fld.club, fld.kit, cap);
  const others = fld.team.filter((m) => m.playerId !== o.bowler.playerId && m.playerId !== o.fielder?.playerId).slice(0, 6).map((m) => playerPart(m, fld.club, fld.kit, cap));
  const dress = (q: Part): Wear => ({ ...q.wear, crest: crests.bowling }), flip = o.leftHanded ? -1 : 1;
  const fans = frontRow(o.seed, colours, 11), paper = [colours[0], colours[1], "#ffffff"];
  const tag: Caption = { kind: "tag", text: "REPLAY", from: 100 }, name = (part: string, sub: string, from = 350): Caption => ({ kind: "lower", text: part, sub, from });
  const overs = `Over ${o.over}`;
  await tick();

  const lens = (v: View, x: number, y: number, zoom: number, dark = 0.06) => { drawSoft(v.g, arena, v.w, x, y, zoom, dark); if (air.lamps > 0.3) bokeh(v.g, v.w, 380, v.t, o.seed, 8, ["#ffe2a0", "#bcd8ff"], 0.3); };
  const turf = (g: Ctx, y: number, pitch: boolean) => {
    const c = g.createLinearGradient(0, y, 0, 1000); c.addColorStop(0, mix(air.turf[1], air.shade, 0.3)); c.addColorStop(1, air.turf[0]); g.fillStyle = c; g.fillRect(-1800, y, 3600, 600);
    g.fillStyle = mix(air.turf[0], "#ffffff", 0.07); g.globalAlpha = 0.5; for (let i = -9; i < 9; i += 2) { g.beginPath(); g.moveTo(i * 190, y); g.lineTo((i + 1) * 190, y); g.lineTo((i + 1) * 330, 1050); g.lineTo(i * 330, 1050); g.fill(); } g.globalAlpha = 1;
    const haze = g.createLinearGradient(0, y - 26, 0, y + 60); haze.addColorStop(0, "rgba(10,20,30,0)"); haze.addColorStop(0.3, "rgba(10,20,30,0.42)"); haze.addColorStop(1, "rgba(10,20,30,0)"); g.fillStyle = haze; g.fillRect(-1800, y - 26, 3600, 86);
    if (!pitch) return;
    const q = g.createLinearGradient(0, y, 0, 1000); q.addColorStop(0, mix("#c9b07c", air.shade, 0.34)); q.addColorStop(1, mix("#d8c08c", air.shade, 0.08)); g.fillStyle = q; g.beginPath(); g.moveTo(-330, y); g.lineTo(330, y); g.lineTo(700, 1050); g.lineTo(-700, 1050); g.fill();
    for (let i = 0; i < 90; i += 1) { const d = ((i * 37) % 97) / 97, py = y + 14 + d * d * (1000 - y), half = lerp(300, 640, (py - y) / (1050 - y)); g.fillStyle = i % 3 ? "rgba(110,80,40,0.2)" : "rgba(255,240,200,0.2)"; g.beginPath(); g.ellipse((((i * 61) % 100) / 50 - 1) * half, py, 8 + d * 34, 1.6 + d * 4.5, 0, 0, TAU); g.fill(); }
  };
  const crease = (g: Ctx, y: number, half: number) => { g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 9; g.beginPath(); g.moveTo(-half, y); g.lineTo(half, y); g.stroke(); };

  /** The batter from the bowler's end. `k` is how far through the swing. */
  const batting = (g: Ctx, x: number, foot: number, s: number, k: number, low: boolean, face: Pose["face"], t: number) => {
    const { hands, bat: a } = swing(k, low), lean = lerp(0.03, k > 0.5 ? -0.05 : 0.12, smooth(Math.abs(k - 0.5) * 2)) * (low ? 1.5 : 1);
    g.save(); g.translate(x, 0); g.scale(flip, 1);
    g.fillStyle = "rgba(2,6,20,0.4)"; g.beginPath(); g.ellipse(20 * s, foot, 170 * s, 24 * s, 0, 0, TAU); g.fill();
    drawPerson(g, 0, foot - 556 * s, s, batter.look, wearBat, { face, turn: -0.38, tilt: -0.05, twist: 0.3, lean, l: { to: [hands[0] - 8, hands[1] + 12], hand: "grip" }, r: { to: [hands[0] + 10, hands[1] - 16], hand: "grip" }, feet: [[lerp(-60, -112, smooth(k * 2)), 556], [84, 552]] }, L, (gg) => drawBat(gg, hands[0], hands[1], 0.92, a + Math.sin(t / 90) * 0.012, bat.kit.palette.main));
    g.restore();
  };
  const shots: Shot[] = [];

  /** The delivery and the stroke, slowed right down. The ball comes from the lens and leaves the way it is recorded. */
  const stroke = (id: string, ms: number, how: "six" | "edge" | "up" | "pad", words: string, caption: Caption): Shot => {
    const hit = 0.5, side = -o.direction.x, over = o.direction.front;
    return {
      id, ms, enter: "wipe", cam: [[0, 24, 1.06], [side * 34, -14, 1.2]], shake: 0.7, words, captions: [tag, caption],
      draw(v) {
        const { g, u, t } = v, k = u < hit ? clamp(0.5 - (hit - u) * 1.5) : 0.5 + (u - hit) * 1.05, contact: P = [flip * -96, how === "pad" ? 640 : 566];
        v.layer(0.3, () => lens(v, side * 160, 440, 1.5));
        v.layer(0.9, () => { turf(g, 600, true); crease(g, 716, 470); drawStumps(g, flip * 40, 700, 0.86, -1, 1); });
        v.layer(1, () => {
          batting(g, flip * 30, 838, 1.06, how === "pad" ? Math.min(k, 0.46) : k, how !== "six" && how !== "up", u < hit ? FACES.effort : how === "six" ? FACES.smile : FACES.awe, t);
          if (u <= hit) drawFlight(g, (q) => { const m = clamp(q / hit); return [lerp(flip * -210, contact[0], m), lerp(1010, contact[1], easeOut(m) * 0.8 + m * 0.2) - Math.sin(m * Math.PI) * 60, lerp(62, 12, easeOut(m))]; }, u, t / 160, white, 0.14);
          else {
            const m = (u - hit) / (1 - hit), far = how === "six" || how === "up", dx = far ? side * 980 : how === "edge" ? flip * 520 : flip * 190;
            const out = (q: number): readonly [number, number, number] => { const z = clamp((q - hit) / (1 - hit)); return [contact[0] + dx * z + (far && over ? side * 200 * z * z : 0), contact[1] - (far ? 860 : how === "edge" ? 170 : -120) * z + (far ? 90 * z * z : 0), far && over ? 13 + 46 * z * z : Math.max(5, 13 - 6 * z)]; };
            drawFlight(g, out, u, t / 110, white, 0.12);
            g.save(); g.globalCompositeOperation = "lighter"; glow(g, contact[0], contact[1], 170 * (0.6 + m), "#fff1c4", 0.75 * clamp(1 - m * 3.4)); g.restore();
            if (how === "pad") { g.strokeStyle = `rgba(255,255,255,${clamp(1 - m * 2.4)})`; g.lineWidth = 5; for (let i = 0; i < 9; i += 1) { const a = i * 0.7, r = 26 + m * 150; g.beginPath(); g.moveTo(contact[0] + Math.cos(a) * r, contact[1] + Math.sin(a) * r); g.lineTo(contact[0] + Math.cos(a) * (r + 24), contact[1] + Math.sin(a) * (r + 24)); g.stroke(); } }
          }
        });
      },
    };
  };

  /** The fielding side runs together. */
  const joy = (who: Part, title: string, sub: string, ms: number): Shot => ({
    id: "joy", ms, enter: "cut", cam: [[-30, 0, 1.02], [24, 0, 1.12]], shake: 1.7, words: `${who.name} celebrates and the team runs in.`, captions: [{ kind: "title", text: title, sub, from: 260 }],
    draw(v) {
      const { g, t, w } = v, come = easeOut(t / 900);
      v.layer(0.35, () => lens(v, 120, 440, 1.4));
      v.layer(0.86, () => { others.slice(0, 4).forEach((q, i) => { const e = i % 2 ? 1 : -1, x = e * lerp(620 + i * 90, 210 + (i >> 1) * 190, come), b = Math.sin(t / 130 + i * 2); drawPerson(g, x, 432 + (i >> 1) * 24 - Math.abs(Math.sin(t / 170 + i)) * 20, 1.1, q.look, dress(q), { face: FACES[(["roar", "beam", "laugh", "roar"] as const)[i]!], turn: -e * 0.5, tilt: b * 0.05, l: { to: [-124, i % 2 ? -150 - b * 12 : 30], hand: "open" }, r: { to: [124, i % 2 ? 40 : -160 + b * 12], hand: i > 1 ? "fist" : "open" } }, L); }); });
      v.layer(1.08, () => { const b = Math.sin(t / 120); drawPerson(g, 0, 470 - Math.abs(Math.sin(t / 190)) * 34, 1.55, who.look, dress(who), { face: { ...FACES.roar, open: 0.8 + b * 0.16 }, tilt: b * 0.03, nod: 0.35, l: { to: [-134, -128 - b * 10], hand: "fist" }, r: { to: [128, -168 + b * 10], hand: "point" } }, L); });
      void w;
    },
  });
  /** The batter who is out, close up. */
  const rueful = (ms: number): Shot => ({
    id: "batter", ms, enter: "cut", cam: [[0, 0, 1.05], [-20, 10, 1.14]], shake: 0.5, words: `${o.batter.name} has to go.`, captions: [name(o.batter.name, "Out", 200)],
    draw(v) { const { g, t } = v, sag = ramp(t, 100, 900); v.layer(0.35, () => lens(v, -260, 460, 1.7, 0.2)); v.layer(1.06, () => drawPerson(g, 40, 480 + sag * 14, 1.75, batter.look, wearBat, { face: blendFace(FACES.awe, FACES.gutted, sag), turn: lerp(0.4, -0.3, ramp(t, 200, 1200)), nod: -0.6 * sag, tilt: 0.07 * sag, l: { to: [-86, 240], hand: "fist" }, r: { to: [70, 226], hand: "grip" } }, L, (gg) => drawBat(gg, 70, 226, 0.95, 1.9, bat.kit.palette.main))); },
  });
  /** Low behind the bowler's end, the stumps filling the frame as they go. */
  const timber = (ms: number, how: "ball" | "bat" | "keeper" | "throw", words: string, caption: Caption): Shot => ({
    id: "stumps", ms, enter: "wipe", cam: [[-24, 10, 1.03], [30, -4, 1.18]], shake: 0.9, words, captions: [tag, caption],
    draw(v) {
      const { g, t, u } = v, hit = ms * 0.44, since = t - hit, e = how === "throw" ? (o.direction.x < 0 ? 1 : -1) : flip, slow = since > 0 ? since * 0.62 : -1;
      v.layer(0.3, () => lens(v, 0, 500, 1.7, 0.1));
      v.layer(1, () => {
        turf(g, 560, true); crease(g, 850, 900);
        if (how === "ball" || how === "bat") {
          const k = how === "bat" ? lerp(0.02, 0.3, easeIn(u / 0.44)) + (since > 0 ? Math.min(0.05, since / 9000) : 0) : clamp(u * 1.15);
          batting(g, flip * (how === "bat" ? -215 : 250), 930, 1.3, k, false, since > 0 ? FACES.awe : FACES.effort, t);
        } else if (how === "keeper") {
          const kp = catcher; drawPerson(g, -flip * 40, 430, 1.35, { ...kp.look, hat: "cap" }, { ...dress(kp), pads: "#f1f4f6", gloves: mix(fld.kit.palette.trim, "#ffffff", 0.2) }, { face: since > 0 ? FACES.roar : FACES.effort, turn: flip * 0.2, lean: flip * 0.06, l: { to: [lerp(-40, -6 + flip * 24, clamp(t / hit)), lerp(70, 128, clamp(t / hit))], hand: "open" }, r: { to: [lerp(40, 30 + flip * 24, clamp(t / hit)), lerp(74, 126, clamp(t / hit))], hand: "open" }, feet: [[-70, 420], [70, 420]] }, L);
        }
        const hx = how === "keeper" ? flip * 6 : 0, foot = 812; drawStumps(g, hx, foot, 1.72, slow, e, how === "keeper" ? 1 : e > 0 ? 0 : 2);
        const at: P = how === "keeper" ? [hx, 480] : how === "throw" ? [hx - e * 50, 610] : [hx - e * 52, 600];
        if (how === "ball" || how === "throw") {
          const path = (q: number): readonly [number, number, number] => { const m = clamp(q / 0.44); if (q <= 0.44) return how === "throw" ? [lerp(-e * 980, at[0], m), lerp(520, at[1], m) - Math.sin(m * Math.PI) * 40, 25] : [lerp(-e * 190, at[0], m), lerp(1040, at[1], easeOut(m)), lerp(70, 27, easeOut(m))]; const z = (q - 0.44) / 0.56; return [at[0] + e * 330 * z, at[1] - 40 * Math.sin(z * Math.PI) + 190 * z * z, 26 - 7 * z]; };
          drawFlight(g, path, u, t / 130, white, 0.13);
        }
        if (how === "throw") {
          // The bat reaching for the line, short of it.
          const s = easeOut(u); g.save(); g.translate(lerp(e * 760, e * 300, s), 846); drawBat(g, 0, 0, 1.35, e > 0 ? Math.PI - 0.06 : 0.06, bat.kit.palette.main); drawHand(g, [0, 0], e > 0 ? Math.PI : 0, "grip", 1, batter.look.skin, L, 1.6, "#f1f4f6"); g.restore(); drawDust(g, lerp(e * 700, e * 250, s), 870, 1, (t % 900) + 60, -e, "#b99a62");
        }
        if (since > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, at[0], at[1], 230 + since * 0.1, "#fff0c0", 0.7 * clamp(1 - since / 420)); g.restore(); drawDust(g, hx, foot, 1.5, slow, e, "#8d6d3c"); }
      });
    },
  });
  /** Under a high ball, or low to an edge. */
  const hands = (ms: number, held: boolean, words: string, caption: Caption): Shot => ({
    id: "hands", ms, enter: "cut", cam: [[0, -46, 1.02], [0, 0, 1.12]], shake: 0.8, words, captions: [tag, caption],
    draw(v) {
      const { g, t, u } = v, at = 0.52, after = clamp((u - at) / 0.3), high = o.aerial, e = o.direction.x < 0 ? -1 : 1, s = 1.5;
      const hx = high ? 0 : e * 96, hy = high ? -150 : 150, drop = held ? after : 0, cup: P = [lerp(hx, 0, drop) + (high ? Math.sin(drop * Math.PI) * 120 : 0), lerp(hy, 66, drop)], y = 520 + (high ? 60 : 0), part = catcher, spread = held ? lerp(26, 15, clamp(after * 4)) : lerp(26, 46, after);
      v.layer(0.35, () => lens(v, e * 220, high ? 250 : 470, 1.45));
      v.layer(1.06, () => {
        const px = high ? 0 : -e * 60, m: P = [px + cup[0] * s, y + cup[1] * s];
        const ball = (q: number): readonly [number, number, number] => { const z = clamp(q / at); if (q > at && !held) { const f = (q - at) / (1 - at); return [m[0] + e * 210 * f, m[1] - 230 * Math.sin(Math.min(1, f * 1.5) * Math.PI) * 0.5 + 780 * f * f, 21]; } return high ? [lerp(-e * 330, m[0], z), lerp(-260, m[1] - 34, z ** 1.15), lerp(9, 21, z)] : [lerp(e * 900, m[0] + e * 8, z), lerp(500, m[1] - 24, z), lerp(12, 21, z)]; };
        const face = u < at ? { ...FACES.effort, eyes: 1.05, brow: 0.4, gaze: [0, high ? -1 : 0.6] as P } : held ? blendFace(FACES.effort, FACES.roar, after) : blendFace(FACES.awe, FACES.gutted, after);
        const pose: Pose = { face, nod: high ? 0.8 * (1 - after) : -0.2, turn: high ? 0 : e * 0.45 * (1 - after), lean: high ? 0 : e * 0.26 * (1 - after), tilt: held ? 0 : after * 0.12, l: { to: [cup[0] - spread, cup[1]], hand: "open", turn: high ? 0.25 : 0.2 }, r: { to: [cup[0] + spread, cup[1]], hand: "open", turn: high ? -0.25 : -0.2 } };
        drawPerson(g, px, y, s, part.look, dress(part), pose, L, held && u >= at ? (gg) => drawBall(gg, cup[0], cup[1] - 34, 17, 0.6, white) : undefined);
        if (u < at || !held) drawFlight(g, ball, u, t / 120, white, 0.16);
        if (u > at) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, m[0], m[1], 190, "#fff0c0", 0.6 * clamp(1 - (u - at) * 7)); g.restore(); }
      });
    },
  });

  if (o.kind === "SIX") {
    const to = o.direction.front ? o.direction.x : -o.direction.x, land = clamp(to, -0.8, 0.8) * 560;
    shots.push(stroke("shot", 2300, "six", `${o.batter.name} swings and meets it cleanly.`, name(o.batter.name, `Six off ${o.bowler.name}, ${overs.toLowerCase()}`)));
    shots.push({
      id: "flight", ms: 1900, enter: "cut", cam: [[land * 0.1, -60, 1.0], [land * 0.62, -20, 1.42]], shake: 0.8, words: "The ball climbs through the lights and drops into the stand.", captions: [tag],
      draw(v) {
        const { g, t, u } = v;
        v.layer(1, () => { drawArena(g, arena, t, lerp(0.4, 1, ramp(u, 0.3, 0.75))); drawFlight(g, (q) => { const z = clamp(q * 1.04); return [lerp(land * -0.25, land, z), 760 - 1420 * z + 1010 * z * z, lerp(30, 8, easeOut(z))]; }, u, t / 90, white, 0.42); });
      },
    });
    shots.push({
      id: "stand", ms: 3300, enter: "cut", cam: [[-26, -34, 1.04], [22, 0, 1.14]], shake: 1.5, words: "Hands go up in the stand and the crowd cheers, all smiles.", captions: [{ kind: "title", text: "SIX!", from: 1150, low: true }],
      draw(v) {
        const { g, t, w } = v, at = 900, up = ramp(t, 60, 520), won = ramp(t, at, at + 260), e = land < 0 ? -1 : 1, target: P = [0, 208];
        v.layer(0.4, () => drawSoft(g, arena, w, land, 400, 1.2, 0));
        const reach = (i: number, x: number): Pose => { const lean = clamp(-x / 520, -1, 1); return { face: { ...FACES.awe, open: 0.75, smile: 0.7, gaze: [lean, -1] }, turn: lean * 0.6, nod: 0.6, l: { to: [-58 + lean * 60, -196 + (i % 3) * 16], hand: "open" }, r: { to: [58 + lean * 60, -200 + (i % 2) * 18], hand: "open" } }; };
        const fan = (g2: Ctx, q: Part, x: number, y: number, s: number, i: number, kind: number) => { if (won < 0.5) { const p2 = reach(i, x), rise = (v2: P, dn: P): P => [lerp(dn[0], v2[0], up), lerp(dn[1], v2[1], up)]; drawPerson(g2, x, y - up * 22, s, q.look, q.wear, { ...p2, l: { ...p2.l, to: rise(p2.l.to, [-60, 150]) }, r: { ...p2.r, to: rise(p2.r.to, [60, 150]) } }, L); } else drawFan(g2, q, x, y, s, kind, t, won, L, reach(i, x)); };
        v.layer(0.8, () => { for (let i = 0; i < 6; i += 1) fan(g, fans[5 + i % 6]!, (i - 2.5) * 262, 590 + (i % 2) * 20, 1.02, i, i * 3 + 1); g.fillStyle = "rgba(5,10,28,0.16)"; g.fillRect(-w, 0, w * 2, 900); });
        v.layer(1.1, () => {
          [0, 1, 3, 4].forEach((i) => fan(g, fans[i]!, (i - 2) * 312, 724 + (i % 2) * 46, 1.45, i, [1, 3, 0, 0, 6][i]!));
          const q = fans[2]!, b = Math.sin(t / 130), hold: P = won > 0.1 ? [30, -190 + b * 12] : [6, -196];
          if (won < 0.1) fan(g, q, 0, 716, 1.5, 2, 1);
          else drawPerson(g, 0, 716 - Math.abs(Math.sin(t / 200)) * 34, 1.5, q.look, q.wear, { face: FACES.roar, nod: 0.3, tilt: b * 0.05, l: { to: [-120, -150 - b * 14], hand: "open" }, r: { to: hold, hand: "grip" } }, L, (gg) => drawBall(gg, hold[0] + 2, hold[1] - 24, 17, 0.5, white));
          if (t < at + 40) drawFlight(g, (z) => [lerp(-e * 560, target[0], z) + 20, lerp(-330, target[1] + 190, z ** 1.2), lerp(9, 23, z)], clamp(t / at), t / 110, white, 0.3);
        });
        v.layer(1.5, () => confetti(g, w * 1.2, 900, t, { seed: "six", n: 54, colours: paper, size: 1.3, from: at }));
      },
    });
  } else if (o.kind === "BOWLED") shots.push(timber(2700, "ball", `The ball beats ${o.batter.name} and the stumps go flying.`, name(o.bowler.name, `Bowled ${o.batter.name}, ${overs.toLowerCase()}`)), joy(bowler, CALL.BOWLED, `${o.batter.name} b ${o.bowler.name}`, 2300), rueful(1700));
  else if (o.kind === "HIT_WICKET") shots.push(timber(2700, "bat", `${o.batter.name} knocks the stumps over with the bat.`, name(o.batter.name, `Hit wicket, ${overs.toLowerCase()}`)), joy(bowler, CALL.HIT_WICKET, `${o.batter.name}, bowler ${o.bowler.name}`, 2300), rueful(1700));
  else if (o.kind === "STUMPED") shots.push(timber(2700, "keeper", "The keeper whips off the bails.", name(o.fielder?.name ?? o.bowler.name, `Stumping, ${overs.toLowerCase()}`)), joy(catcher, CALL.STUMPED, `${o.batter.name}, bowler ${o.bowler.name}`, 2300), rueful(1700));
  else if (o.kind === "RUN_OUT") shots.push(timber(2800, "throw", `The throw hits with ${o.batter.name} short of the line.`, name(o.fielder?.name ?? fld.club.name, `Run out, ${overs.toLowerCase()}`)), joy(o.fielder ? catcher : others[0] ?? bowler, CALL.RUN_OUT, o.batter.name, 2300), rueful(1700));
  else if (o.kind === "LBW") {
    const ump = crew("umpire", o.seed, colours);
    shots.push(stroke("shot", 2200, "pad", `The ball strikes ${o.batter.name} on the pad.`, name(o.bowler.name, `To ${o.batter.name}, ${overs.toLowerCase()}`)), {
      id: "umpire", ms: 2000, enter: "cut", cam: [[0, 0, 1.02], [0, -12, 1.14]], shake: 0.5, words: "The umpire raises a finger.", captions: [{ kind: "title", text: CALL.LBW, sub: `${o.batter.name} lbw b ${o.bowler.name}`, from: 800 }],
      draw(v) { const { g, t } = v, k = ramp(t, 350, 850); v.layer(0.35, () => lens(v, 0, 440, 1.5)); v.layer(1.06, () => drawPerson(g, 0, 530, 1.6, ump.look, ump.wear, { face: { ...FACES.calm, smile: 0 }, turn: 0.1, l: { to: [-84, 250], hand: "fist" }, r: { to: [lerp(84, 92, k), lerp(250, -186, k)], hand: k > 0.5 ? "point" : "fist" } }, L)); },
    }, joy(bowler, "OUT!", o.bowler.name, 2000));
  } else {
    const held = o.kind === "CAUGHT", who = held ? catcher.name : "In the field";
    shots.push(stroke("shot", 1700, o.aerial ? "up" : "edge", `${o.batter.name} ${o.aerial ? "hits it in the air" : "gets an edge"}.`, name(o.batter.name, `Off ${o.bowler.name}, ${overs.toLowerCase()}`)));
    if (held) shots.push(hands(2300, true, o.fielder ? `${catcher.name} holds the catch.` : "The catch is held.", name(o.fielder ? who : fld.club.name, "Takes the catch")), joy(catcher, CALL.CAUGHT, o.fielder?.playerId === o.bowler.playerId ? `${o.batter.name} c and b ${o.bowler.name}` : o.fielder ? `${o.batter.name} c ${o.fielder.name} b ${o.bowler.name}` : `${o.batter.name} b ${o.bowler.name}`, 2400));
    else shots.push(hands(3000, false, "The chance goes down.", { kind: "title", text: CALL.DROP, sub: `${o.batter.name} gets away with it`, from: 1750 }));
  }
  if (o.hatTrick) shots.push({ ...joy(bowler, "HAT-TRICK!", o.bowler.name, 2600), id: "hat-trick", enter: "wipe" });
  const still = o.kind === "SIX" ? { shot: "stand", at: 1900 } : o.kind === "DROP" ? { shot: "hands", at: 2000 } : { shot: "joy", at: 1300 };
  return { id: `replay-${o.kind.toLowerCase()}`, label: words1, look, shots, still };
}
