import type { ClubRef, Kit } from "../club-art/kit.js";
import { crew, playerPart, type Member, type Part } from "./casting.js";
import { drawFan, frontRow } from "./crowd.js";
import { FONT, type SceneLook, type Shot } from "./director.js";
import { outfield } from "./outfield.js";
import { clamp, lerp, mix, settle, TAU, words, type Ctx } from "./paint.js";
import { drawPerson, type Face, type Pose } from "./people.js";
import { makeArena, type Hour } from "./set.js";
import { umpire as umpireOf, type Panel } from "./umpires.js";
import { MOMENTS, type MomentId } from "./unusual-list.js";

/** What every unusual moment shares: the two clubs of this match, their players and ground, and the card at the end. */
export type UnusualInput = { batting: { club: ClubRef; kit: Kit }; bowling: { club: ClubRef; kit: Kit; team: readonly Member[] }; batter: Member | null; hour: Hour; whites: boolean; seed: string; umpires: Panel; /** What the moment did, in a match where it counts (ADR 052). */ after?: string };

export async function company(o: UnusualInput, crest: HTMLCanvasElement | null, tick: () => Promise<void>) {
  const home = o.batting, p = home.kit.palette, club = [p.main, p.trim] as const, look: SceneLook = { main: p.main, accent: p.trim, ink: home.kit.ink, crest };
  const arena = await makeArena({ club, ink: home.kit.ink, hour: o.hour, seed: o.seed, big: true, words: [home.club.name.toUpperCase(), o.bowling.club.name.toUpperCase()] }, tick), out = outfield(arena), { air, L, shadow } = out;
  const cap = { whites: o.whites, hat: "cap" as const }, field = o.bowling.team.slice(0, 6).map((m) => playerPart(m, o.bowling.club, o.bowling.kit, cap));
  while (field.length < 6) field.push(field[field.length - 1] ?? crew("steward", o.seed, club));
  const keeper: Part = { ...field[5]!, wear: { ...field[5]!.wear, gloves: o.whites ? "#d9a441" : o.bowling.kit.accent, pads: "#f4f7f8" } }, bat: Part = o.batter ? playerPart(o.batter, home.club, home.kit, { whites: o.whites, hat: "helmet" }) : field[4]!;
  const padded: Part = { ...bat, wear: { ...bat.wear, pads: "#f4f7f8", gloves: "#f4f7f8" } }, ump = umpireOf(o.umpires.ends[0]), umpire: Part = { name: ump.name, look: { ...ump.look, hat: "sunhat" }, wear: ump.wear }, staff = crew("steward", `${o.seed}s`, club), fans = frontRow(o.seed, club, 9);
  await tick();
  /** Someone standing still at `foot`, in any pose. */
  const stands = (g: Ctx, q: Part, x: number, foot: number, s: number, pose: Partial<Pose> & { face: Face }, between?: Parameters<typeof drawPerson>[8]) => { shadow(g, x, foot, s * 0.8); return drawPerson(g, x, foot - 566 * s, s, q.look, q.wear, { l: { to: [-74, 176], hand: "fist" }, r: { to: [74, 176], hand: "fist" }, feet: [[-42, 566], [44, 566]], ...pose }, L, between); };
  /** Walking to the right, or the left with `e` -1. */
  const strolls = (g: Ctx, q: Part, x: number, foot: number, s: number, a: number, e: 1 | -1, pose: Partial<Pose> & { face: Face }, between?: Parameters<typeof drawPerson>[8]) => { const c = Math.cos(a), n = Math.sin(a); return stands(g, q, x, foot, s, { turn: e * 0.55, twist: 0.2, l: { to: [-60 - c * 42, 172], hand: "fist" }, r: { to: [60 - c * 42, 172], hand: "fist" }, feet: [[c * 74 - 8, 562 - Math.max(0, n * e) * 44], [-c * 74 + 8, 562 - Math.max(0, -n * e) * 44]], knees: [e > 0 ? -1 : 1, e > 0 ? -1 : 1], ...pose }, between); };
  /** The pitch across the picture, as seen from the side. */
  const pitch = (g: Ctx, top: number, high: number) => { const c = g.createLinearGradient(0, top, 0, top + high); c.addColorStop(0, mix("#b99f6b", air.shade, 0.2)); c.addColorStop(1, "#d8c08c"); g.fillStyle = c; g.fillRect(-1900, top, 3800, high); };
  const crowd = (g: Ctx, t: number, joy: number) => { for (let i = 0; i < 8; i += 1) drawFan(g, fans[i % fans.length]!, (i - 3.5) * 232, 470 + (i % 2) * 18, 0.84, i * 3 + 1, t, joy, L); g.fillStyle = mix(p.main, "#050a18", 0.2); g.fillRect(-1900, 618, 3800, 74); g.fillStyle = home.kit.ink; g.textAlign = "center"; g.textBaseline = "alphabetic"; for (let i = -2; i < 3; i += 1) words(g, home.club.name.toUpperCase(), i * 480, 672, 46, 420, FONT, 700); };
  return { ...out, after: o.after, arena, look, field, bat, padded, keeper, umpire, staff, fans, club, stands, strolls, pitch, crowd, white: !o.whites };
}
export type Company = Awaited<ReturnType<typeof company>>;
export const STOPPED = { kind: "tag" as const, text: "PLAY STOPPED", to: 1100 };

/** The last shot of every moment: a card that lands on the picture and says where and when it really happened. */
export function card(c: Company, id: MomentId, art: (g: Ctx, t: number) => void): Shot {
  const m = MOMENTS[id], where = `${m.place}, ${m.year}`, was = "was" in m ? m.was : null, then = was && `Back then it was a ${was}.`;
  // One line, or two when there is more to say.
  const after = c.after ?? "No overs lost.", cut = after.length > 30 ? after.indexOf(" ", after.length / 2 - 4) : -1, lines = then ? (c.after ? [then, after] : [then]) : c.after ? (cut > 0 ? [after.slice(0, cut), after.slice(cut + 1)] : [after]) : [`And here? ${after}`];
  return {
    id: "fact", ms: 2700, enter: "cut", cam: [[0, 0, 1], [0, 0, 1.05]], shake: 0.7, words: `${was ? `A true story with a local cast. It was a ${was}` : "This really happened"}: ${where}. ${c.after ?? "And here, no overs are lost."}`,
    draw(v) {
      const { g, t } = v, land = settle((t - 60) / 560), s = lerp(1.7, 1, land);
      v.layer(0.35, () => { c.soft(v, 120); g.fillStyle = "rgba(4,8,20,0.45)"; g.fillRect(-1900, -100, 3800, 1200); });
      v.layer(1, () => {
        g.save(); g.globalAlpha = clamp(t / 160); g.translate(0, 456); g.rotate(lerp(-0.2, -0.035, land)); g.scale(s, s);
        g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(-318 + 20 * s, -372 + 24 * s, 640, 760); g.fillStyle = "#fbf5e4"; g.fillRect(-322, -378, 644, 756);
        g.save(); g.beginPath(); g.rect(-292, -348, 584, 392); g.clip();
        const sky = g.createLinearGradient(0, -348, 0, -60); sky.addColorStop(0, "#3f93d6"); sky.addColorStop(1, "#d3ecf5"); g.fillStyle = sky; g.fillRect(-292, -348, 584, 392); g.fillStyle = "#3e6f3a"; for (let i = 0; i < 15; i += 1) { g.beginPath(); g.ellipse(-290 + i * 42, -74, 40, 34 + (i % 4) * 9, 0, 0, TAU); g.fill(); } const turf = g.createLinearGradient(0, -70, 0, 44); turf.addColorStop(0, "#5da243"); turf.addColorStop(1, "#7cbb55"); g.fillStyle = turf; g.fillRect(-292, -70, 584, 120);
        art(g, t); g.restore(); g.strokeStyle = "rgba(40,30,10,0.35)"; g.lineWidth = 3; g.strokeRect(-292, -348, 584, 392);
        g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#16233f"; words(g, was ? "TRUE STORY, LOCAL CAST" : "THIS REALLY HAPPENED", 0, 132, 84, 580, FONT, 800); g.fillStyle = "#b3261e"; words(g, where, 0, 218, 76, 570, FONT, 800); g.fillStyle = "#c9b98c"; g.fillRect(-150, 248, 300, 4); g.fillStyle = "#4a5266"; lines.forEach((line, i) => words(g, line, 0, (lines.length > 1 ? 298 : 312) + i * 48, lines.length > 1 ? 38 : 44, 560, FONT, 600));
        g.restore();
      });
    },
  };
}
