import { clubKit, type ClubRef } from "../club-art/kit.js";
import { seeded } from "../stadium/venue.js";
import type { AuctionRoomView } from "../tiered/tiered-auction.js";
import { crew, playerPart, type Member, type Part } from "./casting.js";
import { FONT, type Caption, type Scene, type SceneLook, type Shot, type View } from "./director.js";
import { bokeh, confetti } from "./effects.js";
import { clamp, easeIn, glow, lerp, mix, ramp, sheet, TAU, words, type Ctx } from "./paint.js";
import { drawPerson, FACES, NIGHT, type Pose, type Wear } from "./people.js";
import { drawMic } from "./set.js";

/**
 * The auction floor. It shows only what the auction room's own page already says: the lot, who leads and at what price,
 * and how the last lot ended. OPEN is the first look at the room, LOT a new player coming up, BID a new price on the same
 * player and OVER the end of the auction.
 */
export type AuctionMoment = {
  kind: "OPEN" | "LOT" | "BID" | "OVER"; season: string; count: number; own: ClubRef;
  lot: { player: Member; title: string; about: string; price: string; next: string; club: ClubRef | null } | null;
  leader: ClubRef | null; leads: boolean;
  settled: { name: string; outcome: string; sold: boolean; buyer: ClubRef | null; yours: boolean } | null;
  rivals: readonly ClubRef[];
};
export function auctionWords(o: AuctionMoment): string {
  const last = o.settled && o.kind !== "BID" ? `${o.settled.name}: ${o.settled.outcome}. ` : "";
  if (!o.lot) return `The auction room. ${last}The auction is over.`;
  return `The auction room. ${last}${o.lot.title}: ${o.lot.player.name}. ${o.leader ? `${o.leads ? "Your club leads" : `${o.leader.name} lead`} at ${o.lot.price}.` : "No bid yet."}`;
}
const money = (k: number | null) => (k === null ? "" : `$${k.toLocaleString("en-AU")}k`);

/** What has just happened in the room, read from the page's own view of it and the one before. */
export function auctionMoment(room: AuctionRoomView, before: AuctionRoomView | null): AuctionMoment | null {
  const me = room.clubs.find((c) => c.isUser), ref = (name: string | null | undefined): ClubRef | null => { const c = room.clubs.find((x) => x.name === name); return c ? { teamId: c.teamId, name: c.name } : null; };
  if (!me) return null;
  const { lot } = room, last = room.results.length > (before?.results.length ?? 0) || room.complete ? room.results[0] : undefined, sold = last ? !/^Unsold/.test(last.outcome) : false;
  return {
    kind: room.complete ? "OVER" : !before ? "OPEN" : before.lotNumber !== room.lotNumber ? "LOT" : "BID", season: `Season ${room.seasonNumber}`, count: room.lotCount, own: { teamId: me.teamId, name: me.name },
    lot: lot && { player: { playerId: lot.playerId, name: lot.name, role: lot.roleText }, title: `Lot ${room.lotNumber} of ${room.lotCount}`, about: lot.age === null ? lot.roleText : `${lot.roleText}, age ${lot.age}`, price: money(lot.currentK), next: money(lot.nextK), club: ref(lot.lastClub) },
    leader: ref(lot?.leader), leads: lot?.leaderIsUser ?? false,
    settled: before && last ? { name: last.name, outcome: last.outcome.replace(/ for (?=\d)/, " for $"), sold, buyer: sold ? ref(last.outcome.split(" for ")[0]) : null, yours: last.yours } : null,
    // The clubs with most to spend sit nearest.
    rivals: room.clubs.filter((c) => !c.isUser).sort((a, b) => b.cashK - a.cashK).slice(0, 6).map((c) => ({ teamId: c.teamId, name: c.name })),
  };
}

export type Crests = ReadonlyMap<string, HTMLCanvasElement | null>;

const L = { ...NIGHT, shade: "#120c26", rim: "#ffd9a0", rimAmount: 0.6 }, WIDE = 2400;
type Hall = { sharp: HTMLCanvasElement; soft: HTMLCanvasElement };
/** The hall: panelled walls with lamps, heavy curtains and a stage with a wide screen in the middle. */
function makeHall(main: string, trim: string): Hall {
  const [sharp, g] = sheet(WIDE, 900), wall = g.createLinearGradient(0, 0, 0, 900);
  wall.addColorStop(0, "#0d0f22"); wall.addColorStop(0.55, "#232043"); wall.addColorStop(1, "#15122b"); g.fillStyle = wall; g.fillRect(0, 0, WIDE, 900);
  for (let i = 0; i < 13; i += 1) {
    const x = i * 200 - 10; if (x > 700 && x < 1650) continue;
    g.fillStyle = "rgba(255,226,170,0.05)"; g.fillRect(x, 70, 170, 520); g.strokeStyle = "rgba(255,214,150,0.24)"; g.lineWidth = 3; g.strokeRect(x + 12, 84, 146, 492);
    glow(g, x + 85, 250, 210, "#ffc77a", 0.5); g.fillStyle = "#ffe9bf"; g.beginPath(); g.roundRect(x + 74, 216, 22, 66, 9); g.fill();
  }
  // Curtains either side of the stage.
  for (const e of [-1, 1]) for (let i = 0; i < 9; i += 1) { const x = 1200 + e * (400 + i * 24), c = g.createLinearGradient(x - 14, 0, x + 14, 0); c.addColorStop(0, mix(main, "#05060f", 0.72)); c.addColorStop(0.5, mix(main, "#05060f", 0.22)); c.addColorStop(1, mix(main, "#05060f", 0.76)); g.fillStyle = c; g.fillRect(x - 14, 30, 28, 580); }
  g.fillStyle = mix(main, "#05060f", 0.4); g.fillRect(740, 20, 920, 40); g.fillStyle = trim; g.fillRect(740, 58, 920, 5);
  // The screen's frame, the stage and its lights.
  glow(g, 1200, 260, 620, mix(main, "#ffffff", 0.35), 0.45); const lit = g.createLinearGradient(836, 84, 1564, 504); lit.addColorStop(0, mix(main, "#ffffff", 0.24)); lit.addColorStop(1, mix(main, "#060a18", 0.4)); g.fillStyle = lit; g.beginPath(); g.roundRect(836, 84, 728, 420, 14); g.fill(); g.strokeStyle = trim; g.lineWidth = 5; g.stroke();
  const floor = g.createLinearGradient(0, 600, 0, 680); floor.addColorStop(0, "#5a4330"); floor.addColorStop(1, "#33241c"); g.fillStyle = floor; g.beginPath(); g.moveTo(700, 604); g.lineTo(1700, 604); g.lineTo(1790, 660); g.lineTo(610, 660); g.fill(); g.fillStyle = "#1b1424"; g.fillRect(610, 660, 1180, 52); g.fillStyle = trim; g.fillRect(610, 660, 1180, 5);
  for (let x = 640; x < 1780; x += 58) { g.fillStyle = "#ffedc4"; g.beginPath(); g.arc(x, 690, 4, 0, TAU); g.fill(); glow(g, x, 690, 30, "#ffd894", 0.5); }
  g.fillStyle = "#17122a"; g.fillRect(0, 712, WIDE, 190);
  for (let i = 0; i < 8; i += 1) { const x = 150 + i * 300, y = 40 + (i % 2) * 16; g.strokeStyle = "rgba(255,220,160,0.4)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); glow(g, x, y + 10, 120, "#ffdc9c", 0.6); g.fillStyle = "#fff3d6"; g.beginPath(); g.ellipse(x, y + 6, 26, 11, 0, 0, TAU); g.fill(); }
  // Out of focus: down to very few points and up again.
  const [tiny, a] = sheet(150, 56), [soft, b] = sheet(600, 225);
  a.imageSmoothingQuality = "high"; a.drawImage(sharp, 0, 0, 150, 56); b.imageSmoothingQuality = "high"; b.drawImage(tiny, 0, 0, 600, 225);
  return { sharp, soft };
}

export async function makeAuction(o: AuctionMoment, crests: Crests, tick: () => Promise<void>): Promise<Scene> {
  const kit = clubKit(o.own.teamId, o.own.name, o.own.colours), p = kit.palette, club = [p.main, p.trim] as const, hall = makeHall(p.main, p.trim);
  await tick();
  const seed = `auction|${o.own.teamId}|${o.season}`, look: SceneLook = { main: p.main, accent: p.trim, ink: kit.ink, crest: crests.get(o.own.teamId) ?? null };
  const host = crew(seeded(`${seed}|who`)() < 0.6 ? "presenter" : "host", seed, club), seller = crew("auctioneer", seed, club), lot = o.lot;
  const coloursOf = (c: ClubRef) => { const q = clubKit(c.teamId, c.name, c.colours).palette; return [q.main, q.trim] as const; };
  const lookOf = (c: ClubRef): SceneLook => { const q = clubKit(c.teamId, c.name, c.colours); return { main: q.palette.main, accent: q.palette.trim, ink: q.ink, crest: crests.get(c.teamId) ?? null }; };
  const table = (c: ClubRef): readonly [Part, Part] => { const q = coloursOf(c); return [crew("bidder", `${c.teamId}|a`, q), crew("bidder", `${c.teamId}|b`, q)]; };
  const star = lot ? playerPart(lot.player, lot.club ?? { teamId: "", name: "" }, lot.club ? clubKit(lot.club.teamId, lot.club.name, lot.club.colours) : kit) : null;
  const plain: Wear | null = star && (lot?.club ? { ...star.wear, crest: null } : { ...star.wear, top: "polo", kit: null, main: "#46506a", second: "#e8ecf4" });
  const front = o.leader && o.kind !== "OVER" ? o.leader : o.settled?.buyer ?? null, others = o.rivals.filter((c) => c.teamId !== front?.teamId).slice(0, 5);
  await tick();

  const soft = (v: View, x: number, dark = 0.1) => { const { g, w } = v, sw = (w * 1.2) / 1.5; g.imageSmoothingQuality = "high"; g.drawImage(hall.soft, clamp((x + WIDE / 2 - sw / 2) / 4, 0, (WIDE - sw) / 4), 0, sw / 4, 180, -w * 0.6, -90, w * 1.2, 1080); g.fillStyle = `rgba(6,6,20,${dark})`; g.fillRect(-w * 0.6, -90, w * 1.2, 1080); bokeh(g, w, 420, v.t, seed, 14, ["#ffd798", "#ffe9c4", mix(p.main, "#ffffff", 0.5)], 0.4); };
  /** A bidder's paddle: the club's crest on a disc in its colours, held by the handle at (x, y). */
  const paddle = (g: Ctx, x: number, y: number, s: number, tilt: number, c: ClubRef | null, back = false) => {
    const [a, b] = c ? coloursOf(c) : [p.main, p.trim], crest = c ? crests.get(c.teamId) : null;
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s); g.fillStyle = "#c99b5a"; g.beginPath(); g.roundRect(-8, -70, 16, 104, 7); g.fill();
    g.fillStyle = mix(a, "#000000", 0.4); g.beginPath(); g.arc(3, -132, 76, 0, TAU); g.fill(); g.fillStyle = back ? mix(a, "#000000", 0.25) : a; g.beginPath(); g.arc(0, -134, 76, 0, TAU); g.fill(); g.strokeStyle = b; g.lineWidth = 7; g.beginPath(); g.arc(0, -134, 66, 0, TAU); g.stroke();
    if (crest && !back) g.drawImage(crest, -45, -181, 90, 93);
    g.fillStyle = "rgba(255,255,255,0.12)"; g.beginPath(); g.ellipse(-24, -166, 34, 17, -0.6, 0, TAU); g.fill(); g.restore();
  };
  const lectern = (g: Ctx, x: number, y: number, s: number) => {
    g.save(); g.translate(x, y); g.scale(s, s); const c = g.createLinearGradient(-130, 0, 130, 0); c.addColorStop(0, "#8a5a34"); c.addColorStop(0.45, "#6b4226"); c.addColorStop(1, "#3a2114");
    g.fillStyle = c; g.beginPath(); g.moveTo(-128, 0); g.lineTo(128, 0); g.lineTo(108, 420); g.lineTo(-108, 420); g.fill(); g.fillStyle = "#a06c40"; g.beginPath(); g.roundRect(-146, -16, 292, 26, 6); g.fill(); g.strokeStyle = "rgba(255,214,150,0.35)"; g.lineWidth = 3; g.strokeRect(-92, 34, 184, 180);
    if (look.crest) g.drawImage(look.crest, -58, 62, 116, 120); g.restore();
  };
  const gavel = (g: Ctx, x: number, y: number, a: number, s: number) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = "#a86c38"; g.beginPath(); g.roundRect(-10, -7, 128, 14, 6); g.fill(); const c = g.createLinearGradient(100, 0, 150, 0); c.addColorStop(0, "#7a4522"); c.addColorStop(0.4, "#c98548"); c.addColorStop(1, "#5c3116"); g.fillStyle = c; g.beginPath(); g.roundRect(100, -48, 50, 96, 9); g.fill(); g.fillStyle = "#e7bb5f"; g.fillRect(100, -26, 50, 7); g.fillRect(100, 19, 50, 7); g.restore(); };
  /** The screen over the stage: the player and the state of the bidding. */
  const board = (g: Ctx, t: number) => {
    g.save(); g.beginPath(); g.roundRect(-354, 94, 708, 400, 9); g.clip(); const c = g.createLinearGradient(-354, 94, 354, 494); c.addColorStop(0, mix(p.main, "#060a18", 0.35)); c.addColorStop(1, mix(p.main, "#060a18", 0.78)); g.fillStyle = c; g.fillRect(-354, 94, 708, 400);
    g.fillStyle = "rgba(255,255,255,0.05)"; for (let i = 0; i < 6; i += 1) { const x = -420 + ((t / 26 + i * 170) % 1020); g.beginPath(); g.moveTo(x, 94); g.lineTo(x + 70, 94); g.lineTo(x - 90, 494); g.lineTo(x - 160, 494); g.fill(); }
    if (lot && star && plain) {
      drawPerson(g, -212, 292, 0.94, star.look, plain, { face: FACES.smile, turn: 0.15 + Math.sin(t / 900) * 0.1, tilt: Math.sin(t / 1300) * 0.02, l: { to: [-70, 236], hand: "fist" }, r: { to: [70, 236], hand: "fist" } }, L);
      g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = p.trim === "#ffffff" ? "#ffe9ad" : mix(p.trim, "#ffffff", 0.35); words(g, lot.title, -72, 158, 34, 400, FONT, 600); g.fillStyle = "#ffffff"; words(g, lot.player.name, -72, 226, 62, 400, FONT, 700); g.fillStyle = "#d8e2f2"; words(g, lot.about, -72, 270, 32, 400, FONT, 500);
      g.fillStyle = "rgba(5,9,22,0.62)"; g.beginPath(); g.roundRect(-78, 304, 406, 152, 8); g.fill(); g.fillStyle = "#ffe39a"; words(g, o.leader ? lot.price : "No bid yet", -58, 386, 78, 366, FONT, 800); g.fillStyle = "#ffffff"; words(g, o.leader ? o.leader.name : `First bid ${lot.next}`, -58, 434, 34, 366, FONT, 600);
    } else { if (look.crest) g.drawImage(look.crest, -90, 126, 180, 186); g.textAlign = "center"; g.fillStyle = "#ffffff"; words(g, "Auction over", 0, 398, 74, 640, FONT, 800); g.fillStyle = "#d8e2f2"; words(g, o.season, 0, 446, 36, 640, FONT, 600); }
    g.restore();
  };
  const busy = (t: number, i: number): Pose["face"] => ({ ...FACES[(["smile", "talk", "calm"] as const)[i % 3]!], gaze: [Math.sin(t / 800 + i) * 0.5, 0] });

  const wide = (ms: number, say: string, over = false, captions: readonly Caption[] = []): Shot => ({
    id: "floor", ms, enter: "cut", cam: [[0, -14, 1.0], [0, -34, 1.16]], shake: 0.5, words: say, captions,
    draw(v) {
      const { g, t, w } = v, tight = clamp(w / 1500, 0.62, 1);
      v.layer(0.8, () => { g.drawImage(hall.sharp, -WIDE / 2, 0); board(g, t); });
      v.layer(1, () => {
        const x = Math.min(560, w * 0.5 - 90);
        drawPerson(g, x, 420, 0.62, seller.look, seller.wear, { face: { ...FACES.talk, open: 0.15 + Math.abs(Math.sin(t / 110)) * 0.4 }, turn: -0.3 + Math.sin(t / 600) * 0.3, l: { to: [-134, -10 + Math.sin(t / 260) * 26], hand: "open" }, r: { to: [70, 116], hand: "fist" }, feet: [[-36, 480], [36, 480]] }, L); lectern(g, x + 10, 508, 0.56);
      });
      // The clubs at their tables, seen from behind, with paddles going up.
      v.layer(1.35, () => {
        const row = [others[0], front, others[1], others[2], others[3]].filter((c): c is ClubRef => !!c), place = [-0.36, 0.05, 0.42, -0.62, 0.74];
        row.forEach((c, i) => {
          const at = place[i]! * 1180 * tight, lead = c.teamId === front?.teamId, up = lead ? ramp(t, 300, 620) : over ? 0 : clamp(Math.sin(t / 620 + i * 2.1) * 3 - 1.4) * (o.leader ? 1 : 0.4), s = 0.9;
          table(c).forEach((q, j) => { const cheer = over && lead; drawPerson(g, at + (j ? 92 : -92), 764 + (i % 2) * 26, s, q.look, q.wear, { face: FACES.calm, back: true, tilt: Math.sin(t / 700 + i + j) * 0.05, l: { to: cheer ? [-104, -160] : [-70, 170], hand: "fist" }, r: { to: j === 0 ? [lerp(60, 34, up), lerp(150, -170, up)] : cheer ? [100, -166] : [70, 170], hand: "grip" } }, { ...L, depth: 0.82, rimAmount: 1.2 }, j === 0 && up > 0.05 ? (gg) => paddle(gg, lerp(60, 34, up), lerp(150, -170, up), 0.86, Math.sin(t / 240) * 0.05, c, false) : undefined); });
          g.fillStyle = "#e9e2d2"; g.beginPath(); g.ellipse(at, 960, 236, 48, 0, 0, TAU); g.fill();
        });
      });
      if (over) v.layer(1.5, () => confetti(g, w * 1.2, 900, t + 900, { seed: "auction", n: 60, colours: [p.main, p.trim, "#f3c74e", "#ffffff"], size: 1.2 }));
    },
  });
  const bidding = (ms: number, c: ClubRef, mine: boolean, sub: string): Shot => ({
    id: "bid", ms, enter: "cut", cam: [[-26, 0, 1.02], [20, 0, 1.12]], shake: 0.8, words: `${c.name} raise the paddle. ${sub}.`, captions: [{ kind: "tag", text: mine ? "YOUR CLUB" : "BID", look: lookOf(c) }, { kind: "lower", text: c.name, sub, from: 500, look: lookOf(c) }],
    draw(v) {
      const { g, t, w } = v, up = ramp(t, 260, 560), [a, b] = table(c), nod = Math.sin(t / 330), far = Math.min(w * 0.5, 720);
      v.layer(0.35, () => soft(v, -500));
      v.layer(0.72, () => { others.slice(0, 2).forEach((q, i) => { const e = i ? 1 : -1, m = table(q)[i]!, lift = clamp(Math.sin(t / 700 + i * 3) * 3 - 1.6); drawPerson(g, e * (far * 0.94), 520, 0.96, m.look, m.wear, { face: busy(t, i), turn: -e * 0.4, l: { to: [-60, 178], hand: "flat" }, r: { to: [lerp(66, 80, lift), lerp(170, -150, lift)], hand: "grip" } }, L, lift > 0.04 ? (gg) => paddle(gg, lerp(66, 80, lift), lerp(170, -150, lift), 0.7, 0.08, q) : undefined); }); g.fillStyle = "rgba(8,6,22,0.3)"; g.fillRect(-w, 0, w * 2, 900); });
      v.layer(1.06, () => {
        drawPerson(g, 214, 500, 1.42, b.look, b.wear, { face: { ...FACES.talk, open: 0.12 + Math.abs(Math.sin(t / 120)) * 0.3 }, turn: -0.5, tilt: -0.05, lean: -0.05, l: { to: [-96, 150], hand: "point", turn: 0.3 }, r: { to: [62, 190], hand: "flat" } }, L);
        const px = lerp(-84, -98, up), py = lerp(170, -96, up) + nod * 3 * up;
        drawPerson(g, -150, 486, 1.52, a.look, a.wear, { face: { ...FACES.smile, smile: lerp(0.2, 0.9, up) }, turn: 0.12 + nod * 0.05, tilt: 0.03, l: { to: [px, py], hand: "grip" }, r: { to: [76, 186], hand: "flat" } }, L, (gg) => paddle(gg, px, py, 0.86, -0.1 + nod * 0.03, c));
        const cloth = g.createLinearGradient(0, 768, 0, 960); cloth.addColorStop(0, "#f3ecdc"); cloth.addColorStop(1, "#b9ab94"); g.fillStyle = cloth; g.beginPath(); g.ellipse(20, 852, far * 0.94, 76, 0, 0, TAU); g.fill(); g.fillRect(20 - far * 0.94, 852, far * 1.88, 120);
        for (const [x, y] of [[-330, 836], [392, 830]] as const) { g.fillStyle = "rgba(210,232,250,0.42)"; g.beginPath(); g.roundRect(x, y - 92, 44, 92, 6); g.fill(); g.fillStyle = "rgba(160,205,240,0.5)"; g.fillRect(x + 4, y - 58, 36, 54); g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(x + 7, y - 86, 5, 78); }
        g.save(); g.translate(70, 838); g.rotate(-0.06); g.fillStyle = "#ffffff"; g.fillRect(-82, -20, 164, 42); g.fillStyle = "rgba(40,50,80,0.4)"; for (let i = 0; i < 4; i += 1) g.fillRect(-70, -13 + i * 8, 130 - i * 14, 2.4); g.restore();
      });
    },
  });
  const calling = (ms: number, say: string, caption: Caption, end: "call" | "sold" | "passed"): Shot => ({
    id: end === "call" ? "call" : "hammer", ms, enter: end === "call" ? "cut" : "wipe", cam: [[24, 0, 1.02], [-14, 6, 1.14]], shake: 0.8, words: say, captions: [caption],
    draw(v) {
      const { g, t } = v, at = 900, k = end === "call" ? 0 : t < at ? ramp(t, 200, 700) : 1 - easeIn(clamp((t - at) / 150)), done = end !== "call" && t > at + 150, wave = Math.sin(t / 240), jolt = done ? Math.exp(-(t - at - 150) / 130) * 7 : 0;
      v.layer(0.35, () => soft(v, 420));
      v.layer(1.05, () => {
        g.save(); g.translate(0, jolt); const hx = lerp(104, 116, k), hy = lerp(150, -92, k);
        drawPerson(g, -10, 432, 1.6, seller.look, seller.wear, { face: done ? (end === "sold" ? FACES.beam : FACES.calm) : { ...FACES.talk, open: 0.12 + Math.abs(Math.sin(t / 96)) * 0.5 }, turn: end === "call" ? Math.sin(t / 520) * 0.5 : 0.1, tilt: wave * 0.02, l: { to: end === "call" ? [-138 + wave * 12, -14 + wave * 16] : [-104, 120], hand: end === "call" ? "point" : "open", ...(end === "call" ? {} : { bend: -1 as const }) }, r: { to: [hx, hy], hand: "grip" } }, L, (gg) => gavel(gg, hx, hy, lerp(0.3, -1.5, k), 0.86));
        lectern(g, 0, 736, 1.3); if (done) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, 176, 700, 150, "#ffe7b4", 0.6 * clamp(1 - (t - at - 150) / 400)); g.restore(); } g.restore();
      });
    },
  });
  const shots: Shot[] = [], last = o.settled;
  const hammer = () => { if (last) shots.push(calling(last.sold ? 2500 : 2100, `${last.name}: ${last.outcome}.`, last.sold ? { kind: "title", text: "SOLD!", sub: `${last.name}: ${last.outcome}`, from: 1080 } : { kind: "lower", text: last.name, sub: last.outcome, from: 300 }, last.sold ? "sold" : "passed")); };
  const bid = () => { if (o.leader && lot) shots.push(bidding(2300, o.leader, o.leads, `${o.leads ? "You lead" : "Lead"} at ${lot.price}`)); };
  if (o.kind === "OPEN") shots.push({
    id: "presenter", ms: 2900, enter: "cut", cam: [[-18, 0, 1.03], [12, 4, 1.1]], shake: 0.7, words: "The presenter welcomes viewers to the auction.", captions: [{ kind: "tag", text: "LIVE  Auction room" }, { kind: "lower", text: o.season, sub: `${o.count} lots under the hammer`, from: 450 }],
    draw(v) {
      const { g, t } = v, talk = Math.abs(Math.sin(t / 98)) * Math.abs(Math.sin(t / 420 + 0.6));
      v.layer(0.35, () => soft(v, 180));
      v.layer(0.8, () => { others.slice(0, 2).forEach((c, i) => { const q = table(c)[0], e = i ? 1 : -1; drawPerson(g, e * 420, 600, 0.9, q.look, q.wear, { face: busy(t, i), turn: -e * 0.6, l: { to: [-50, 170], hand: "flat" }, r: { to: [56, 168], hand: "flat" } }, L); }); g.fillStyle = "rgba(8,6,22,0.34)"; g.fillRect(-v.w, 0, v.w * 2, 900); });
      v.layer(1.06, () => drawPerson(g, 30, 462, 1.66, host.look, host.wear, { face: { ...FACES.talk, open: 0.1 + talk * 0.5, smile: 0.75 }, turn: Math.sin(t / 900) * 0.16, tilt: Math.sin(t / 640) * 0.035, l: { to: [-122 + Math.sin(t / 380) * 14, 96 + Math.sin(t / 300) * 10], hand: "open", turn: 0.4, bend: -1 }, r: { to: [36, 92 + Math.sin(t / 400) * 3], hand: "grip" } }, L, (gg) => drawMic(gg, 34, 74 + Math.sin(t / 400) * 3, 0.86, -0.1, club)));
    },
  });
  if (o.kind === "LOT" || o.kind === "OVER") hammer();
  if (o.kind === "OVER") shots.push(wide(2800, "The last hammer has fallen.", true));
  else if (lot) {
    if (o.kind !== "BID") shots.push(wide(2500, `${lot.title}: ${lot.player.name}, ${lot.about}.`));
    bid();
    if (o.kind !== "LOT" || !o.leader) shots.push(calling(1900, `The auctioneer asks for ${lot.next}.`, { kind: "lower", text: `Next bid ${lot.next}`, sub: lot.player.name, from: 250 }, "call"));
  }
  if (!shots.length) shots.push(wide(2500, "The auction floor."));
  const still = o.kind === "BID" && o.leader ? { shot: "bid", at: 1400 } : { shot: shots.some((s) => s.id === "floor") ? "floor" : shots[0]!.id, at: 1200 };
  return { id: `auction-${o.kind.toLowerCase()}`, label: auctionWords(o), look, shots, still };
}
