import { clubKit, type ClubRef } from "../club-art/kit.js";
import { seeded } from "../stadium/venue.js";
import { crew, playerPart, type Member, type Part } from "./casting.js";
import { drawFan, frontRow } from "./crowd.js";
import type { Caption, Scene, SceneLook, Shot, View } from "./director.js";
import { FONT } from "./director.js";
import { beams, bokeh, cannon, confetti, firework, flashAt, flashTimes, fountain, spray, type Burst } from "./effects.js";
import { clamp, easeOut, glow, lerp, mix, ramp, settle, TAU, words, type Ctx, type P } from "./paint.js";
import { blendFace, drawMedal, drawPerson, FACES, type Pose } from "./people.js";
import { AIR, drawArch, drawArena, drawBottle, drawHelicopter, drawMic, drawSoft, drawStage, drawTrophy, drawTvCamera, makeArena } from "./set.js";

/**
 * The winners' party at the end of a season. TOP is the top division or the league itself: the full broadcast with a
 * helicopter, television and the press. WON is a lower division won, PROMOTED is a club that went up without winning it,
 * so it is never called the champion.
 */
export type PartyKind = "TOP" | "WON" | "PROMOTED";
export type PartyInput = { kind: PartyKind; club: ClubRef; competition: string; season: string; squad: readonly Member[]; captainId?: string | null };
export type Crest = HTMLCanvasElement | null;

/** The words of the party, kept apart from the drawing so that they can be checked and read out. */
export function partyWords(o: Pick<PartyInput, "kind" | "club" | "competition" | "season">): { shout: string; line: string; label: string } {
  const { name } = o.club;
  if (o.kind === "PROMOTED") return { shout: "PROMOTED!", line: `${name} are going up`, label: `${name} celebrate promotion from ${o.competition}, ${o.season}` };
  return { shout: "CHAMPIONS!", line: `${name}, ${o.competition} champions`, label: `${name} celebrate as ${o.competition} champions, ${o.season}` };
}
/** The captain when one is recorded, or else the first name in the squad list. */
export function leaderOf(squad: readonly Member[], captainId: string | null | undefined): Member | null {
  return squad.find((m) => m.playerId === captainId) ?? squad[0] ?? null;
}

const walk = (t: number, i: number, joy: number): Pose => {
  const s = Math.sin(t / 178 + i * 1.9), up = i % 3 === 1 ? joy : 0, l = Math.max(0, s), r = Math.max(0, -s);
  return {
    face: FACES[(["beam", "smile", "laugh", "roar"] as const)[i % 4]!], turn: ((i % 5) - 2) * 0.16 + Math.sin(t / 900 + i) * 0.12, tilt: s * 0.025, lean: s * 0.022,
    // Each arm comes forward with the other leg.
    l: { to: [-84 + r * 26, 252 - r * 84], hand: "fist" }, r: up ? { to: [120 + s * 12, -176 + s * 12], hand: i % 2 ? "fist" : "open" } : { to: [84 - l * 26, 252 - l * 84], hand: "fist" },
    feet: [[-25 - l * 5, 566 - l * 74], [25 + r * 5, 566 - r * 74]], step: [l, r],
  };
};

/** Bursts over the ground, never two within a third of a second of each other. */
function show(seed: string, from: number, to: number, w: number, every: number, colours: readonly string[]): Burst[] {
  const r = seeded(`show|${seed}`), out: Burst[] = [], kinds = ["ball", "ring", "willow", "ball"] as const;
  for (let at = from, i = 0; at < to; at += Math.max(340, every * (0.75 + r() * 0.6)), i += 1) {
    const side = i % 3 === 2 ? 0 : i % 2 ? 1 : -1;
    out.push({ at, x: side * w * (0.2 + r() * 0.24) + (r() - 0.5) * w * 0.1, y: 80 + r() * 150, size: 105 + r() * 75, colour: colours[i % colours.length]!, second: colours[(i + 2) % colours.length]!, kind: kinds[Math.floor(r() * 4)]! });
  }
  return out;
}

export async function makeParty(o: PartyInput, crest: Crest, tick: () => Promise<void>): Promise<Scene> {
  const kit = clubKit(o.club.teamId, o.club.name, o.club.colours), p = kit.palette, top = o.kind === "TOP", cup = o.kind === "PROMOTED" ? "shield" as const : "cup" as const;
  const club = [p.main, p.trim] as const, say = partyWords(o), L = AIR.night.light, seed = `${o.club.teamId}|${o.season}`;
  const look: SceneLook = { main: p.main, accent: p.trim, ink: kit.ink, crest };
  const arena = await makeArena({ club, ink: kit.ink, hour: "night", seed, big: top, words: [o.club.name.toUpperCase(), o.kind === "PROMOTED" ? "PROMOTED" : "CHAMPIONS"] }, tick);
  const leader = leaderOf(o.squad, o.captainId), rest = o.squad.filter((m) => m !== leader), team = [leader, ...rest].filter((m): m is Member => m !== null).slice(0, 11).map((m) => playerPart(m, o.club, kit));
  const at = (i: number): Part => team[i % team.length]!, hero = at(0), host = crew("presenter", seed, club), official = crew("official", seed, club);
  const wearing = (q: Part, medal: boolean): Part["wear"] => ({ ...q.wear, crest, ...(medal ? { medal: o.kind === "PROMOTED" ? 2 : 1 } : {}) });
  const fans = [frontRow(`${seed}a`, club, 9), frontRow(`${seed}b`, club, 7)] as const;
  const paper = [p.main, p.trim, p.bright, "#ffffff", "#f3c74e"], sky = ["#ffc246", "#ff4f78", "#41b6ff", p.bright, "#b06bff"];
  await tick();

  const carpet = (g: Ctx, y: number) => {
    const c = g.createLinearGradient(0, y, 0, 960); c.addColorStop(0, mix(p.main, "#050a18", 0.5)); c.addColorStop(1, p.main);
    g.fillStyle = c; g.beginPath(); g.moveTo(-150, y); g.lineTo(150, y); g.lineTo(620, 980); g.lineTo(-620, 980); g.fill(); g.strokeStyle = p.trim; g.lineWidth = 6; g.beginPath(); g.moveTo(-138, y); g.lineTo(-572, 980); g.moveTo(138, y); g.lineTo(572, 980); g.stroke();
  };
  const shadow = (g: Ctx, x: number, y: number, s: number) => { g.fillStyle = "rgba(2,6,20,0.42)"; g.beginPath(); g.ellipse(x + 14 * s, y, 92 * s, 19 * s, 0, 0, TAU); g.fill(); };
  const stand = (g: Ctx, q: Part, x: number, foot: number, s: number, pose: Pose, medal = true, between?: (g: Ctx) => void) => { shadow(g, x, foot, s); drawPerson(g, x, foot - 570 * s * q.look.tall, s, q.look, wearing(q, medal), pose, L, between); };
  const lamps = (v: View, amount: number, y = 90) => beams(v.g, [-0.42, -0.24, 0.24, 0.42].map((k, i) => ({ x: k * v.w, y, angle: Math.PI / 2 - k * 1.4, swing: 0.24, phase: i * 1.7, colour: i % 2 ? mix(p.trim, "#ffffff", 0.4) : mix(p.bright, "#ffffff", 0.4), long: 900, wide: 78 })), v.t, amount);
  /** Someone holding the prize up: `k` 0 at the waist, 1 above the head. */
  const lifting = (t: number, k: number): { pose: Pose; prize: (g: Ctx) => void } => {
    const y = lerp(196, -190, k), x = lerp(58, 40, k), jog = k > 0.9 ? Math.sin(t / 150) * 7 : 0, size = top ? 0.92 : 0.74;
    return {
      pose: { face: blendFace(FACES.smile, FACES.roar, ramp(k, 0.4, 0.9)), l: { to: [-x, y + jog], hand: "grip", ...(k > 0.35 ? {} : { bend: 1 as const }) }, r: { to: [x, y + jog], hand: "grip", ...(k > 0.35 ? {} : { bend: -1 as const }) }, nod: k * 0.5, tilt: Math.sin(t / 420) * 0.04 * k, feet: [[-44, 566], [44, 566]] },
      prize: (g) => drawTrophy(g, 0, y + jog - 52 * size, size, Math.sin(t / 300) * 0.05 * k, cup, club, t, crest),
    };
  };

  const shots: Shot[] = [];
  const add = (s: Shot) => shots.push(s);
  const heading: Caption = { kind: "tag", text: top ? `LIVE  ${o.competition}` : o.competition };

  {
    const bursts = show(`${seed}1`, 500, 4300, 1300, top ? 520 : 900, sky);
    add({
      id: "arrive", ms: top ? 5000 : 3600, enter: "wipe", cam: [[-90, -120, 1.16], [30, -30, 1]], words: `Night at the ground. The stands are full for ${o.club.name}.`,
      captions: [heading, { kind: "lower", text: o.club.name, sub: o.kind === "PROMOTED" ? `Going up from ${o.competition}, ${o.season}` : `${o.competition} champions, ${o.season}`, from: 900 }],
      draw(v) {
        const { g, t, w } = v;
        v.layer(0.86, () => { drawArena(g, arena, t, 1); for (const b of bursts) firework(g, b, t, arena.tall); });
        v.layer(1, () => { drawArch(g, 0, 742, 640, 330, p.main, p.trim, crest, t); drawStage(g, { y: 744, wide: 820, high: 56, main: p.main, accent: p.trim, ink: kit.ink, text: say.shout.replace("!", "") }); drawTrophy(g, 0, 674, 0.52, 0, cup, club, t, crest); lamps(v, 0.55, 40); });
        if (top) v.layer(0.5, () => { const k = t / 5000, x = lerp(-w * 0.62, w * 0.36, easeOut(k)), y = 112 - Math.sin(k * 3) * 40 + Math.sin(t / 700) * 8; drawHelicopter(g, x, y, 1.02, t, [lerp(-260, 0, ramp(k, 0.1, 0.6)), 716]); });
        v.layer(1.6, () => { confetti(g, w * 1.2, 900, t, { seed: "n1", n: 26, colours: paper, size: 1.5, near: true }); });
        crowdBacks(v, 0);
      },
    });
  }
  /** Heads and raised arms of people just in front of the lens, dark against the light. */
  function crowdBacks(v: View, off: number): void {
    v.layer(1.9, () => { for (let i = 0; i < 7; i += 1) { const q = fans[0][(i + off) % fans[0].length]!; drawPerson(v.g, (i - 3) * 300 + (i % 2) * 40, 896 + (i % 3) * 30 - Math.abs(Math.sin(v.t / 210 + i)) * 14, 0.92, q.look, q.wear, { face: FACES.calm, back: true, l: { to: [-124, i % 3 === 0 ? -178 : 180], hand: "fist" }, r: { to: [128, i % 3 === 1 ? -186 + Math.sin(v.t / 130 + i) * 14 : 180], hand: i % 2 ? "open" : "fist" } }, { ...L, key: "#33456e", shade: "#020614", depth: 0.94, rimAmount: 1.3 }); } });
  }

  add({
    id: "walk", ms: top ? 4600 : 3800, cam: [[0, 46, 1.02], [0, 0, 1.12]], shake: 1.2, words: `${hero.name} leads the team out along the carpet to the stage.`,
    captions: [{ kind: "lower", text: hero.name, sub: `Leading out ${o.club.name}`, from: 700 }],
    draw(v) {
      const { g, t, u, w } = v;
      v.layer(0.5, () => { g.save(); g.translate(0, -60); drawArena(g, arena, t, 1); g.restore(); lamps(v, 0.5, 10); });
      v.layer(1, () => {
        carpet(g, 650);
        for (const e of [-1, 1]) for (let i = 0; i < 3; i += 1) fountain(g, e * (250 + i * 150), 716 + i * 74, 150 + i * 60, t + i * 300, 0.85, mix(p.trim, "#ffffff", 0.3));
        const order = [9, 10, 7, 8, 5, 6, 3, 4, 1, 2, 0];
        for (const i of order) { const row = Math.ceil(i / 2), e = i === 0 ? 0 : i % 2 ? -1 : 1, near = 1 - row * 0.13 + u * 0.2, s = 0.88 * near, foot = 712 + (near - 0.42) * 250; stand(g, at(i), e * (74 + row * 96) * near * (0.75 + row * 0.1), foot - Math.abs(Math.sin(t / 178 + i * 1.9)) * 9, s, walk(t, i, 1), false); }
      });
      v.layer(1.5, () => { if (top) { const c = crew("steward", "cam", club); drawPerson(g, -w * 0.5 + 60, 760, 1.05, c.look, { ...c.wear, top: "hoodie", main: "#1b2130", second: "#2c3548" }, { face: FACES.calm, back: true, twist: 0.4, l: { to: [-60, 40] }, r: { to: [96, 6], hand: "grip" } }, { ...L, depth: 0.9 }); drawTvCamera(g, -w * 0.5 + 170, 720, 1.05, 1, t); } confetti(g, w * 1.2, 900, t, { seed: "n2", n: 22, colours: paper, size: 1.4, near: true }); });
    },
  });

  {
    const list = [at(1), at(2)] as const, half = 2100;
    add({
      id: "medals", ms: half * 2, cam: [[-16, 0, 1.02], [16, 6, 1.1]], shake: 0.7, words: `Medals for ${list[0].name} and ${list[1].name}.`,
      captions: [{ kind: "lower", text: list[0].name, sub: o.kind === "PROMOTED" ? "Promotion medal" : "Winner's medal", to: half - 40 }, { kind: "lower", text: list[1].name, sub: o.kind === "PROMOTED" ? "Promotion medal" : "Winner's medal", from: half + 200 }],
      draw(v) {
        const { g, w } = v, n = v.t < half ? 0 : 1, t = v.t - n * half, q = list[n]!, down = ramp(t, 350, 1050), free = ramp(t, 1050, 1500), slide = (1 - easeOut(t / 420)) * 240;
        v.layer(0.35, () => { drawSoft(g, arena, w, -260 + n * 90, 470, 1.55, 0.1); bokeh(g, w, 560, v.t, "b1", 14, ["#ffe2a0", mix(p.bright, "#ffffff", 0.3), "#bcd8ff"], 0.4); });
        v.layer(0.8, () => { for (let i = 0; i < 4; i += 1) { const m = at(3 + i + n), x = 210 + i * 190; drawPerson(g, x + 60, 560 + (i % 2) * 14, 0.92, m.look, wearing(m, n === 1 && i < 1), { ...walkStill(v.t, i), turn: -0.5 }, L); } g.fillStyle = "rgba(5,10,28,0.2)"; g.fillRect(-w, 0, w * 2, 900); });
        v.layer(1.05, () => {
          const px = 130 + slide, py = 474, s = 1.52, bow = down * (1 - free);
          drawPerson(g, px, py + bow * 26, s, q.look, { ...q.wear, crest }, { face: blendFace(FACES.smile, FACES.beam, free), turn: -0.52 + free * 0.4, nod: -bow * 0.7, tilt: -bow * 0.12, l: { to: [-64, lerp(248, 156, free)], hand: free > 0.5 ? "open" : "fist" }, r: { to: [80, 250], hand: "fist" } }, L, (gg) => { if (down > 0.96) drawMedal(gg, 0, 0, 24, 118, [p.trim, p.main], L, o.kind === "PROMOTED" ? 2 : 1, Math.sin(t / 130) * 0.16 * (1 - free)); });
          const hx = lerp(150, 206, down) - free * 90, hy = lerp(-120, -58, down) + free * 130;
          drawPerson(g, -232, 520, 1.42, official.look, official.wear, { face: FACES.smile, turn: 0.62, tilt: 0.05, twist: 0.35, l: { to: [hx - 44, hy + 34], hand: "grip", behind: true }, r: { to: [hx, hy], hand: "grip" } }, L);
          if (down <= 0.96) { const X = -232 + hx * 1.42, Y = 520 + hy * 1.42; g.save(); g.translate(X + 26, Y); g.scale(1.5, 1.5); drawMedal(g, 0, 0, 26, 104, [p.trim, p.main], L, o.kind === "PROMOTED" ? 2 : 1, Math.sin(t / 160) * 0.1); g.restore(); }
        });
      },
    });
  }
  function walkStill(t: number, i: number): Pose { const clap = Math.max(0, Math.sin(t / 105 + i * 2)) * 26; return { face: FACES[i % 2 ? "beam" : "smile"], tilt: Math.sin(t / 600 + i) * 0.04, l: { to: [-10 - clap, 92], hand: "flat", turn: -0.5 }, r: { to: [12 + clap, 88], hand: "flat", turn: 0.5 } }; }

  if (top) {
    const star = at(3 % Math.max(1, team.length)), flashes = flashTimes(`${seed}press`, 4800, 620);
    add({
      id: "press", ms: 4800, cam: [[-26, 0, 1.03], [20, 4, 1.09]], shake: 0.9, words: `Reporters crowd round ${star.name} for the first interview.`,
      captions: [heading, { kind: "lower", text: star.name, sub: `${o.club.name}, first interview`, from: 500 }],
      draw(v) {
        const { g, t, w } = v, f = flashAt(flashes, t), n = flashes.filter((x) => x <= t).length, talk = Math.abs(Math.sin(t / 96)) * Math.abs(Math.sin(t / 410 + 0.6)), hosts = t < 1500;
        v.layer(0.3, () => { drawSoft(g, arena, w, 280, 460, 1.5, 0.16); bokeh(g, w, 520, t, "b2", 16, ["#ffe2a0", mix(p.bright, "#ffffff", 0.3), "#bcd8ff"], 0.4); });
        v.layer(0.72, () => {
          for (let i = 0; i < 7; i += 1) {
            const q = crew("steward", `pack${i}`, club), r = seeded(`pack|${i}`), x = (i - 3) * 196 + (i % 2) * 22, y = 500 + (i % 2) * 70;
            drawPerson(g, x, y, 0.94, { ...q.look, hat: "none", woman: i % 2 === 0, style: (["bob", "part", "pony", "crop", "waves", "curls", "bun"] as const)[i]! }, { top: i % 3 ? "shirt" : "polo", main: ["#3a4a6a", "#7a8598", "#51424e", "#2f4f55", "#8b7f6c", "#3d3f52", "#5e6f8d"][i]!, second: "#e8e8ea", legs: "#222836", shoes: "#111" }, { face: FACES.smile, turn: -x / 700, l: { to: [-34, -10], hand: "grip" }, r: { to: [38, -10], hand: "grip" }, tilt: (r() - 0.5) * 0.12 }, L);
            g.fillStyle = "#171a22"; g.beginPath(); g.roundRect(x - 42, y - 50, 84, 54, 8); g.fill(); g.fillStyle = "#0a0c12"; g.beginPath(); g.arc(x, y - 22, 26, 0, TAU); g.fill(); g.fillStyle = "#47639a"; g.beginPath(); g.arc(x, y - 22, 17, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.arc(x - 6, y - 29, 4.4, 0, TAU); g.fill(); g.fillStyle = "#e9eef6"; g.fillRect(x + 12, y - 62, 24, 13);
            if (n % 7 === i && f > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, x + 24, y - 56, 210, "#eaf2ff", 0.85 * f); g.restore(); }
          }
          g.fillStyle = "rgba(5,10,28,0.3)"; g.fillRect(-w, 0, w * 2, 900);
        });
        v.layer(1.08, () => {
          const mic = ramp(t, 1200, 1700), said = (on: boolean) => ({ ...FACES.talk, open: on ? 0.1 + talk * 0.5 : 0.12, smile: on ? 0.62 : 0.8 });
          drawPerson(g, 214, 470, 1.6, star.look, wearing(star, true), { face: said(!hosts), turn: -0.46 + Math.sin(t / 700) * 0.08, tilt: Math.sin(t / 520) * 0.04, l: { to: [-84, 250], hand: "fist" }, r: { to: [112 + Math.sin(t / 330) * 12, 96 + Math.sin(t / 260) * 14], hand: "open", turn: -0.5, bend: 1 } }, L);
          const hand: P = [lerp(70, 196, mic), lerp(56, 26, mic) + Math.sin(t / 400) * 3];
          drawPerson(g, -226, 506, 1.5, host.look, host.wear, { face: said(hosts), turn: 0.42 + Math.sin(t / 800) * 0.08, tilt: -0.04 + Math.sin(t / 640) * 0.035, l: { to: [-40, 176], hand: "flat" }, r: { to: hand, hand: "grip" } }, L, (gg) => drawMic(gg, hand[0] + 4, hand[1] - 18, 0.86, lerp(-0.3, 0.42, mic), club));
        });
        v.layer(1.7, () => { drawTvCamera(g, w * 0.5 - 70, 806, 1.9, -1, t); });
      },
    });
  }

  {
    const lift = top ? 1700 : 1300, bursts = show(`${seed}2`, lift + 250, 6100, 1300, top ? 460 : 800, sky), ms = top ? 6400 : 4800;
    add({
      id: "lift", ms, cam: [[0, 96, 1.42], [0, 0, 1.0]], shake: 0.9, enter: "cut", words: `${hero.name} lifts ${cup === "cup" ? "the trophy" : "the promotion shield"} high. The ground erupts.`,
      captions: [{ kind: "title", text: say.shout, sub: say.line, from: lift + 1000 }],
      draw(v) {
        const { g, t, w } = v, wait = Math.sin(t / 90) * 0.012 * ramp(t, 0, lift), k = clamp(settle((t - lift) / 900) * (t > lift ? 1 : 0)) + wait, joy = ramp(t, lift, lift + 380);
        v.layer(0.55, () => { drawArena(g, arena, t, lerp(0.4, 1, joy)); for (const b of bursts) firework(g, b, t, arena.tall); lamps(v, 0.35 + joy * 0.35, 20); });
        v.layer(1, () => {
          drawArch(g, 0, 780, Math.min(w * 1.02, 1160), 600, p.main, p.trim, null, t);
          drawStage(g, { y: 822, wide: Math.min(w * 1.1, 1420), high: 90, main: p.main, accent: p.trim, ink: kit.ink, text: o.club.name.toUpperCase() });
          const jump = (i: number) => joy * Math.abs(Math.sin(t / 190 + i * 1.3)) * 26;
          const mate = (i: number): Pose => { const b = Math.sin(t / 140 + i), e = i % 2 ? 1 : -1; return { face: blendFace(FACES[i % 2 ? "smile" : "calm"], FACES[(["roar", "beam", "laugh"] as const)[i % 3]!], joy), turn: lerp(e * 0.55, e * 0.2, joy), tilt: b * 0.04 * joy, l: { to: [lerp(-52, -122 + b * 10, joy), lerp(150, i % 4 === 1 ? 60 : -178 - b * 12, joy)], hand: i % 3 ? "fist" : "open" }, r: { to: [lerp(52, 122 + b * 10, joy), lerp(150, i % 4 === 2 ? 60 : -178 + b * 12, joy)], hand: i % 3 === 1 ? "open" : "fist" }, feet: [[-38, 566], [38, 566]] }; };
          for (const [i, x] of [[5, -272], [6, 272], [7, -160], [8, 160], [9, -388], [10, 388]] as const) if (Math.abs(x) < w * 0.52) stand(g, at(i), x, 772 - jump(i), 0.6, mate(i));
          for (const [i, x] of [[1, -214], [2, 214], [3, -334], [4, 334]] as const) if (Math.abs(x) < w * 0.55) stand(g, at(i), x, 808 - jump(i), 0.66, mate(i));
          const l = lifting(t, k); if (joy > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, 0, 270, 360, "#ffe3a0", 0.42 * joy); g.restore(); }
          stand(g, hero, 0, 814 - jump(0) * 0.5, 0.74, l.pose, true, l.prize);
          for (const e of [-1, 1]) { cannon(g, [e * Math.min(w * 0.46, 640), 830], -Math.PI / 2 - e * 0.42, t - lift, { seed: `can${e}`, n: 130, colours: paper, power: 2300, size: 1 }); fountain(g, e * Math.min(w * 0.4, 540), 822, 230, t, joy); }
        });
        v.layer(1.5, () => { confetti(g, w * 1.2, 900, t, { seed: "f1", n: 130, colours: paper, size: 1, from: lift + 500 }); confetti(g, w * 1.2, 900, t, { seed: "f2", n: 18, colours: paper, size: 2, from: lift + 300, near: true }); });
      },
    });
  }

  add({
    id: "crowd", ms: top ? 3400 : 3000, cam: [[-60, 0, 1.04], [60, 0, 1.1]], shake: 1.8, words: "The crowd roars, arms in the air.",
    captions: [{ kind: "tag", text: o.kind === "PROMOTED" ? "Going up!" : "Champions! Champions!" }],
    draw(v) {
      const { g, t, w } = v;
      v.layer(0.4, () => { drawSoft(g, arena, w, 200, 420, 1.25, 0.05); lamps(v, 0.35, 0); });
      v.layer(0.82, () => { for (let i = 0; i < 7; i += 1) drawFan(g, fans[1][i % fans[1].length]!, (i - 3) * 236 + 60, 560, 1.02, i * 3 + 1, t, 1, L); g.fillStyle = "rgba(5,10,28,0.26)"; g.fillRect(-w, 0, w * 2, 900); });
      v.layer(1.12, () => { [0, 1, 2, 3, 4].forEach((i) => drawFan(g, fans[0][i % fans[0].length]!, (i - 2) * 318, 730 + (i % 2) * 40, 1.5, [1, 0, 3, 6, 5][i]!, t + 90, 1, L)); });
      v.layer(1.5, () => { confetti(g, w * 1.2, 900, t + 3000, { seed: "c1", n: 90, colours: paper, size: 1.2 }); confetti(g, w * 1.2, 900, t + 3000, { seed: "c2", n: 14, colours: paper, size: 2.4, near: true }); });
    },
  });

  add({
    id: "champagne", ms: top ? 4600 : 3800, cam: [[-24, 0, 1.0], [26, 8, 1.09]], shake: 2, words: "Champagne goes everywhere and the players duck and laugh.",
    captions: [{ kind: "tag", text: o.club.name }],
    draw(v) {
      const { g, t, w } = v, on = ramp(t, 350, 800), wave = Math.sin(t / 270) * 0.16;
      v.layer(0.35, () => { drawSoft(g, arena, w, -120, 430, 1.35, 0.1); bokeh(g, w, 620, t, "b3", 16, ["#ffe2a0", mix(p.bright, "#ffffff", 0.3), "#bcd8ff"], 0.4); });
      v.layer(0.86, () => {
        const duck = (i: number): Pose => { const b = Math.sin(t / 150 + i * 2); return i % 3 === 1 ? { face: FACES.laugh, l: { to: [-78, -96 + b * 8], hand: "open", turn: 0.4 }, r: { to: [70, -110 + b * 8], hand: "open", turn: -0.4 }, tilt: 0.14, turn: -0.4, nod: -0.4 } : { face: i % 3 ? FACES.roar : FACES.laugh, l: { to: [-128, -170 + b * 16], hand: "fist" }, r: { to: [126, -176 - b * 16], hand: "open" }, tilt: b * 0.07 }; };
        for (const [i, x, y] of [[4, -96, 500], [5, 110, 470], [6, -330, 480], [7, 340, 500]] as const) drawPerson(g, x, y - Math.abs(Math.sin(t / 200 + i)) * 16, 1.12, at(i).look, wearing(at(i), true), duck(i), L);
        g.fillStyle = "rgba(5,10,28,0.16)"; g.fillRect(-w, 0, w * 2, 900);
      });
      v.layer(1.08, () => {
        const pour = (q: Part, x: number, e: 1 | -1, n: number) => {
          const dir = e > 0 ? -0.86 + wave : Math.PI + 0.8 - wave, hx = e * 66, hy = 34, y = 570 - Math.abs(Math.sin(t / 210 + n)) * 12, s = 1.42; let mouth: P = [0, 0];
          drawPerson(g, x, y, s, q.look, wearing(q, true), { face: FACES.laugh, turn: e * 0.45, tilt: -e * 0.09, l: { to: e > 0 ? [hx - 48, hy + 44] : [hx, hy], hand: "grip" }, r: { to: e > 0 ? [hx, hy] : [hx + 48, hy + 44], hand: "grip" } }, L, (gg) => { const m = drawBottle(gg, hx, hy, 1.02, dir); mouth = [x + m[0] * s, y + m[1] * s * q.look.tall]; });
          spray(g, mouth, dir, t + n * 400, { seed: `sp${n}`, power: 1500, amount: on * (0.75 + 0.25 * Math.sin(t / 240 + n)), size: 1.15 });
        };
        const far = Math.min(w * 0.36, 430); pour(at(1), -far, 1, 1); pour(at(2), far, -1, 2);
      });
      v.layer(1.6, () => { if (on > 0) for (let i = 0; i < 26; i += 1) { const r = seeded(`lens${i}`), k = ((t / 1900 + r()) % 1), x = (r() - 0.5) * w * 1.1, y = r() * 860 + k * 60, a = on * (1 - k) * 0.6, size = 5 + r() * 13; g.fillStyle = `rgba(255,250,236,${a * 0.35})`; g.beginPath(); g.ellipse(x, y, size, size * 1.2, 0, 0, TAU); g.fill(); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1.6; g.stroke(); } confetti(g, w * 1.2, 900, t + 2000, { seed: "c3", n: 46, colours: paper, size: 1.2 }); });
    },
  });

  if (cup === "cup") add({
    id: "drink", ms: top ? 4200 : 3400, cam: [[0, 0, 1.02], [14, -8, 1.12]], shake: 0.9, words: `${hero.name} drinks from the trophy.`,
    captions: [{ kind: "lower", text: hero.name, sub: "First sip from the trophy", from: 500 }],
    draw(v) {
      const { g, t, w } = v, k = ramp(t, 250, 1100), gulp = Math.sin(t / 120) * k;
      v.layer(0.35, () => { drawSoft(g, arena, w, 90, 470, 1.6, 0.08); bokeh(g, w, 620, t, "b4", 18, ["#ffe2a0", mix(p.bright, "#ffffff", 0.3), "#bcd8ff"], 0.42); });
      v.layer(0.86, () => { for (const [i, x, y] of [[3, -400, 540], [4, 470, 520], [5, -590, 500]] as const) drawPerson(g, x, y - Math.abs(Math.sin(t / 190 + i)) * 14, 1.2, at(i).look, wearing(at(i), true), { face: i % 2 ? FACES.roar : FACES.laugh, turn: x < 0 ? 0.45 : -0.45, tilt: Math.sin(t / 230 + i) * 0.06, l: { to: [-124, -172 + Math.sin(t / 130 + i) * 14], hand: "fist" }, r: { to: [118, i % 2 ? -176 : 80], hand: "fist" } }, L); g.fillStyle = "rgba(5,10,28,0.14)"; g.fillRect(-w, 0, w * 2, 900); });
      v.layer(1.05, () => {
        const a = lerp(-0.5, -1.72, k), s = 0.96, rim: P = [Math.sin(a) * 112 * s, -Math.cos(a) * 112 * s], mouth: P = [22, -26 - k * 8], cx = lerp(120, mouth[0] - rim[0] - 6, k), cy = lerp(40, mouth[1] - rim[1], k) + gulp * 2, turn = (x: number, y: number): P => [cx + (Math.cos(a) * x - Math.sin(a) * y) * s, cy + (Math.sin(a) * x + Math.cos(a) * y) * s];
        const left = turn(-74, -46), right = turn(62, -20);
        drawPerson(g, -70, 540, 1.75, hero.look, wearing(hero, true), { face: k > 0.8 ? { smile: 0.4, open: 0.35, eyes: 0.05, brow: 0.5 } : FACES.beam, turn: 0.42, tilt: -0.2 * k, nod: 0.7 * k, l: { to: left, hand: "grip" }, r: { to: right, hand: "grip" } }, L, (gg) => {
          drawTrophy(gg, cx, cy, s, a, cup, club, t, crest);
          if (k > 0.9) for (let i = 0; i < 9; i += 1) { const q = (t / 620 + i / 9) % 1; gg.fillStyle = `rgba(255,232,170,${0.95 * (1 - q)})`; gg.beginPath(); gg.ellipse(mouth[0] - 6 + Math.sin(i * 3) * 9 - q * 8, mouth[1] + 12 + q * q * 210, 3.4, 5.6, 0, 0, TAU); gg.fill(); }
        });
        const m = at(1); drawPerson(g, 300, 640, 1.45, m.look, wearing(m, true), { face: FACES.laugh, turn: -0.55, tilt: 0.1 + Math.sin(t / 260) * 0.03, l: { to: [-140, 30 + Math.sin(t / 140) * 8], hand: "open" }, r: { to: [96, 160], hand: "fist" } }, L);
      });
      v.layer(1.5, () => confetti(g, w * 1.2, 900, t + 2500, { seed: "c4", n: 56, colours: paper, size: 1.3 }));
    },
  });

  {
    const ms = top ? 7200 : 5000, bursts = show(`${seed}3`, 300, ms - 900, 1500, top ? 370 : 640, sky), names = o.squad.slice(0, 22).map((m) => m.name);
    add({
      id: "finale", ms, enter: "wipe", cam: [[0, -150, 1.1], [0, -110, 1]], shake: 0.3, words: `Fireworks over the ground. ${say.line}. The squad: ${names.join(", ")}.`,
      draw(v) {
        const { g, t, w } = v, narrow = w < 1000, on = easeOut((t - 250) / 600);
        v.layer(1, () => { drawArena(g, arena, t, 1); for (const b of bursts) firework(g, b, t, arena.tall); lamps(v, 0.4, 30); if (top) drawHelicopter(g, Math.sin(t / 1900) * w * 0.3 + w * 0.12, 92 + Math.sin(t / 800) * 10, 0.6, t, null); });
        const shade = g.createLinearGradient(0, 180, 0, 900); shade.addColorStop(0, "rgba(5,9,24,0)"); shade.addColorStop(0.3, "rgba(5,9,24,0.6)"); shade.addColorStop(0.56, "rgba(5,9,24,0.93)"); shade.addColorStop(1, "rgba(5,9,24,0.97)"); g.fillStyle = shade; g.fillRect(-w / 2, 0, w, 900);
        v.layer(1.2, () => confetti(g, w * 1.1, 900, t + 3000, { seed: "c5", n: 90, colours: paper, size: 1.1 }));
        if (crest) { const s = (narrow ? 230 : 260) * (0.7 + 0.3 * settle((t - 150) / 700)); g.save(); g.globalAlpha = on; g.globalCompositeOperation = "lighter"; glow(g, 0, 236, 330, mix(p.main, "#ffffff", 0.45), 0.5); g.globalCompositeOperation = "source-over"; g.drawImage(crest, -s / 2, 236 - s * 0.515, s, s * 1.03); g.restore(); }
        g.save(); g.globalAlpha = on; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
        const size = narrow ? 104 : 124; g.font = `800 ${size}px ${FONT}`; const shout = say.shout, beat = 1 + 0.018 * Math.sin(t / 240);
        g.save(); g.translate(0, narrow ? 480 : 484); g.scale(beat, beat); const fill = g.createLinearGradient(0, -size * 0.72, 0, 0); fill.addColorStop(0, "#ffffff"); fill.addColorStop(0.46, "#ffe9ad"); fill.addColorStop(0.54, "#e3ae45"); fill.addColorStop(1, "#ffdc8b"); g.strokeStyle = "#0a1024"; g.lineWidth = 15; g.strokeText(shout, 0, 5); g.fillStyle = fill; g.fillText(shout, 0, 0); g.restore();
        g.fillStyle = "#ffffff"; words(g, `${say.line}, ${o.season}`, 0, narrow ? 532 : 536, 38, w - 60, FONT, 600);
        // The squad, a few names at a time.
        const cols = narrow ? 2 : 4, rows = Math.ceil(names.length / cols), wide = (w - 80) / cols, step = Math.min(narrow ? 40 : 50, 300 / Math.max(1, rows));
        names.forEach((n, i) => { const u = easeOut((t - 900 - i * 70) / 420); if (u <= 0) return; g.globalAlpha = u; g.fillStyle = n === hero.name ? mix(p.trim, "#ffffff", 0.45) : "#e6edf8"; words(g, n, (-w / 2 + 40) + wide * ((i % cols) + 0.5), 604 + Math.floor(i / cols) * step + (1 - u) * 18, Math.min(narrow ? 32 : 35, step * 0.84), wide - 22, FONT, n === hero.name ? 700 : 500); });
        g.restore();
      },
    });
  }
  return { id: `party-${o.kind.toLowerCase()}`, label: say.label, look, shots, still: { shot: "lift", at: (top ? 1700 : 1300) + 2300 } };
}
