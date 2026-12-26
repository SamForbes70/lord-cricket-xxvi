import { clubKit, type ClubRef } from "../club-art/kit.js";
import { seeded } from "../stadium/venue.js";
import { crew, playerPart, type Member } from "./casting.js";
import { FONT, type Scene, type SceneLook, type Shot, type View } from "./director.js";
import { flashAt, flashTimes } from "./effects.js";
import { glow, lerp, mix, ramp, sheet, TAU, words, type Ctx, type P } from "./paint.js";
import { drawPerson, FACES, NIGHT, type Face } from "./people.js";
import { drawMic, drawTvCamera } from "./set.js";

/**
 * The interview after a match. The questions and answers are the press conference's own words from the page; the player
 * is the one a question names, or else the captain. Nobody is given a line the game did not record.
 */
export type PressInput = { club: ClubRef; player: Member; occasion: string; questions: readonly string[]; /** The club's answers once given, or null while the page still waits for them. */ answers: readonly string[] | null };
export const pressWords = (o: Pick<PressInput, "club" | "player" | "occasion">): string => `Interview with ${o.player.name} of ${o.club.name}. ${o.occasion}`;

const L = { ...NIGHT, shade: "#0d1230", rim: "#cfe2ff", rimAmount: 0.6 };

export async function makePress(o: PressInput, crest: HTMLCanvasElement | null, tick: () => Promise<void>): Promise<Scene> {
  const kit = clubKit(o.club.teamId, o.club.name, o.club.colours), p = kit.palette, club = [p.main, p.trim] as const, seed = `press|${o.club.teamId}|${o.occasion}`;
  const look: SceneLook = { main: p.main, accent: p.trim, ink: kit.ink, crest }, star = playerPart(o.player, o.club, kit), wear = { ...star.wear, crest };
  const asker = crew(seeded(`${seed}|who`)() < 0.6 ? "presenter" : "host", seed, club), flashes = flashTimes(seed, 9000, 900);
  // The board behind them: the crest and the club's name, over and over, on the club's colour.
  const [wall, g0] = sheet(2000, 900), base = g0.createLinearGradient(0, 0, 0, 900); base.addColorStop(0, mix(p.main, "#ffffff", 0.08)); base.addColorStop(1, mix(p.main, "#050a18", 0.42)); g0.fillStyle = base; g0.fillRect(0, 0, 2000, 900);
  for (let r = 0; r < 6; r += 1) for (let c = -1; c < 9; c += 1) { const x = c * 250 + (r % 2) * 125, y = 34 + r * 146; g0.globalAlpha = 0.92; if (crest && (c + r) % 2 === 0) g0.drawImage(crest, x + 76, y, 98, 101); else { g0.textAlign = "center"; g0.fillStyle = kit.ink; words(g0, o.club.name.toUpperCase(), x + 125, y + 62, 40, 206, FONT, 700); g0.fillStyle = p.trim; g0.fillRect(x + 60, y + 76, 130, 5); } }
  g0.globalAlpha = 1; g0.fillStyle = "rgba(0,0,0,0.16)"; for (let x = 0; x < 2000; x += 400) g0.fillRect(x, 0, 3, 900);
  glow(g0, 620, 260, 620, "#ffffff", 0.2); glow(g0, 1380, 260, 620, "#ffffff", 0.2);
  await tick();
  // Softly out of focus behind a close-up.
  const [tiny, a0] = sheet(330, 149); a0.imageSmoothingQuality = "high"; a0.drawImage(wall, 0, 0, 330, 149);
  const board = (g: Ctx, close: boolean) => { g.imageSmoothingQuality = "high"; g.drawImage(close ? tiny : wall, close ? -1250 : -1000, close ? -130 : -20, close ? 2500 : 2000, close ? 1125 : 900); if (close) { g.fillStyle = "rgba(5,9,24,0.22)"; g.fillRect(-1300, -200, 2600, 1300); } };
  const flash = (v: View, base: number) => { const f = flashAt(flashes, v.t + base); if (f > 0) { v.g.save(); v.g.globalCompositeOperation = "lighter"; glow(v.g, -v.w * 0.42, 830, 360, "#eaf2ff", 0.5 * f); v.g.restore(); } };
  const talk = (t: number, on: boolean): Face => ({ ...FACES.talk, open: on ? 0.1 + Math.abs(Math.sin(t / 96)) * Math.abs(Math.sin(t / 410 + 0.6)) * 0.55 : 0, smile: on ? 0.62 : 0.55, eyes: Math.sin(t / 1150) > 0.985 ? 0.1 : 0.88 });

  const pair = (id: string, ms: number, asking: boolean, base: number, say: string, text: string, sub: string): Shot => ({
    id, ms, enter: "cut", cam: asking ? [[-34, 0, 1.03], [-8, 4, 1.1]] : [[10, 0, 1.06], [46, 6, 1.16]], shake: 0.7, words: say, captions: [{ kind: "tag", text: "LIVE  After the match" }, { kind: "lower", text, sub, from: 300 }],
    draw(v) {
      const { g, t, w } = v, tight = Math.min(1, w / 1150), lean = ramp(t, 0, 500), mic: P = asking ? [lerp(88, 66, lean), 62 + Math.sin(t / 400) * 3] : [lerp(66, 190, lean), lerp(62, 26, lean) + Math.sin(t / 400) * 3];
      v.layer(0.55, () => board(g, true));
      v.layer(1.06, () => {
        drawPerson(g, 224 * tight, 464, 1.62, star.look, wear, { face: asking ? { ...FACES.smile, open: 0, smile: 0.5 } : talk(t, true), turn: -0.42 + Math.sin(t / 760) * 0.08, tilt: Math.sin(t / 560) * 0.035, nod: asking ? Math.sin(t / 380) * 0.12 : 0, l: { to: [-82, 248], hand: "fist" }, r: { to: asking ? [84, 246] : [112 + Math.sin(t / 330) * 12, 100 + Math.sin(t / 270) * 12], hand: asking ? "fist" : "open", turn: asking ? 0 : -0.5, ...(asking ? {} : { bend: 1 as const }) } }, L);
        drawPerson(g, -236 * tight, 498, 1.54, asker.look, asker.wear, { face: talk(t + 300, asking), turn: 0.4 + Math.sin(t / 820) * 0.07, tilt: -0.04 + Math.sin(t / 640) * 0.035, l: { to: [-34, 170], hand: "flat" }, r: { to: mic, hand: "grip" } }, L, (gg) => { gg.save(); gg.translate(-30, 160); gg.rotate(-0.12); gg.fillStyle = p.main; gg.fillRect(-46, -30, 92, 62); gg.fillStyle = "#ffffff"; gg.fillRect(-42, -26, 84, 54); gg.restore(); drawMic(gg, mic[0] + 4, mic[1] - 18, 0.86, asking ? -0.24 : 0.42, club); });
      });
      flash(v, base);
    },
  });
  const room: Shot = {
    id: "room", ms: 2300, enter: "wipe", cam: [[-40, -20, 1.0], [24, -6, 1.14]], shake: 0.8, words: `${o.player.name} meets the press. ${o.occasion}`, captions: [{ kind: "lower", text: o.player.name, sub: o.club.name, from: 350 }],
    draw(v) {
      const { g, t, w } = v, f = flashAt(flashes, t), hot = flashes.filter((x) => x <= t).length;
      v.layer(0.8, () => { g.fillStyle = "#10152a"; g.fillRect(-1400, -100, 2800, 1200); board(g, false); g.fillStyle = "#1b2138"; g.fillRect(-1400, 700, 2800, 400); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(-1400, 700, 2800, 4); });
      v.layer(1, () => {
        for (const x of [-110, 120]) { g.fillStyle = "rgba(2,6,20,0.4)"; g.beginPath(); g.ellipse(x, 760, 82, 14, 0, 0, TAU); g.fill(); }
        drawPerson(g, 120, 300, 0.8, star.look, wear, { face: talk(t, true), turn: -0.3, l: { to: [-70, 250], hand: "fist" }, r: { to: [96, 100 + Math.sin(t / 300) * 10], hand: "open", bend: 1 }, feet: [[-40, 566], [42, 566]] }, L);
        drawPerson(g, -110, 314, 0.78, asker.look, asker.wear, { face: { ...FACES.smile, open: 0 }, turn: 0.5, l: { to: [-40, 170], hand: "flat" }, r: { to: [150, 40], hand: "grip" }, feet: [[-34, 566], [36, 566]] }, L, (gg) => drawMic(gg, 154, 22, 0.8, 0.4, club));
      });
      // Reporters and cameras in front, from behind.
      v.layer(1.5, () => {
        for (let i = 0; i < 6; i += 1) { const q = crew("bidder", `reporter${i}`, ["#3a4a6a", "#7a8598"]), x = (i - 2.5) * Math.min(280, w * 0.24), up = i % 2 === 0; drawPerson(g, x, 846 + (i % 3) * 26, 0.92, q.look, { ...q.wear, top: "shirt", main: ["#3a4a6a", "#6f4a52", "#2f4f55", "#7a7462", "#3d3f52", "#50617d"][i]! }, { face: FACES.calm, back: true, tilt: Math.sin(t / 800 + i) * 0.04, l: { to: [-66, 150], hand: "fist" }, r: { to: up ? [52, -128 + Math.sin(t / 420 + i) * 5] : [66, 150], hand: "grip" } }, { ...L, depth: 0.86, rimAmount: 1.2 }, up ? (gg) => { gg.fillStyle = "#14161f"; gg.beginPath(); gg.roundRect(18, -196, 68, 50, 7); gg.fill(); gg.fillStyle = "#2c3040"; gg.beginPath(); gg.roundRect(36, -208, 26, 14, 3); gg.fill(); gg.fillStyle = "#7fa6d8"; gg.fillRect(26, -188, 50, 32); } : undefined); if (up && hot % 3 === i / 2 && f > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, x + 46, 640, 180, "#eaf2ff", 0.8 * f); g.restore(); } }
        drawTvCamera(g, w * 0.5 - 60, 800, 1.5, -1, t);
      });
    },
  };
  const shots: Shot[] = [];
  if (o.answers) o.answers.slice(0, 2).forEach((text, i) => shots.push(pair(i ? "answer-2" : "answer", 3000, false, i * 3000, `The club's answer: ${text}`, text, `${o.club.name}, the club's answer`)));
  else {
    shots.push(room);
    o.questions.slice(0, 2).forEach((text, i) => shots.push(pair(i ? "question-2" : "question", 3200, true, 2300 + i * 3200, `The question: ${text}`, text, `Question ${i + 1} of ${Math.min(2, o.questions.length)}`)));
    shots.push(pair("listen", 2000, false, 5500, `The camera turns to ${o.player.name}. The club's answers are yours to choose.`, o.player.name, "The club's answers are yours to choose"));
  }
  return { id: "press", label: pressWords(o), look, shots, still: { shot: o.answers ? "answer" : "question", at: 1200 } };
}
