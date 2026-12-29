import type { ClubRef, Kit } from "../club-art/kit.js";
import { EDGE_AT, soundLine } from "./ball-path.js";
import { playerPart, type Member, type Part } from "./casting.js";
import { FONT, type Caption, type SceneLook, type Shot, type View } from "./director.js";
import { bokeh } from "./effects.js";
import { clamp, easeIn, easeOut, glow, lerp, mix, ramp, rgba, settle, TAU, words, type Ctx, type P } from "./paint.js";
import { blendFace, drawHand, drawPerson, FACES, limb, type Pose, type Wear } from "./people.js";
import { appealWord, edged, given, KEPT, MISSED, missedWords, pitched, READ, reviewsLeft, speech, type Kind, type Missed, type Verdict } from "./review-words.js";
import { AIR, drawArena, drawBall, drawBat, drawDust, drawSoft, type Arena, type Hour } from "./set.js";
import { LIGHT, LIGHTS_AT, trackingShot } from "./tracking.js";
import { DECIDED, drawBooth, drawUmpire, FACTS, SIGNAL_MS, standing, type Panel, type Signal } from "./umpires.js";

/**
 * The television review, from the appeal to the last signal. The verdict is always given to these pictures; nothing here
 * works one out. The opening is made before anybody has chosen, so it is handed only what the whole ground can see.
 */
export type Side = { club: ClubRef; kit: Kit; crest: HTMLCanvasElement | null };
export type Appeal = {
  kind: Kind; out: boolean; sure: boolean; batting: boolean; over: string;
  striker: Member; bowler: Member; keeper: Member; captain: Member; leftHanded: boolean;
  bat: Side; field: Side; hour: Hour; matchId: string; umpires: Panel;
};
/** A shot, with what is said in it and when. With movement off, each thing said has one still picture, at `still`. */
export type Step = Shot & { say: readonly { at: number; still: number; text: string }[] };
/** From this moment of the "verdict" step the answer is known, and the score behind may show it. */
const TOLD_AT = 950;

/**
 * The short cut of a step, for every review of a match after the first: two thirds of its length. The pictures run a
 * little faster and what is lost is the wait at the end. Ball tracking has no wait to lose, so the whole of it is quicker:
 * its lights still come one at a time, with the longest pause before the last.
 */
const brisk = (s: Step): Step => {
  const k = s.id === "tracking" ? 1.5 : 1.3;
  return { ...s, ms: Math.round(s.ms / 1.5), say: s.say.map((x) => ({ ...x, at: x.at / k, still: x.still / k })), captions: (s.captions ?? []).map((c) => ({ ...c, from: (c.from ?? 250) / k, ...(c.to ? { to: c.to / k } : {}) })), draw: (v) => s.draw({ ...v, t: v.t * k, u: Math.min(1, (v.t * k) / s.ms) }) };
};
/** Two steps in the time of the second, with nothing left unsaid. */
const joined = (a: Step, b: Step): Step => ({ ...b, words: `${a.words} ${b.words}`, say: b.say.map((x, i) => (i ? x : { ...x, text: `${a.words} ${x.text}` })) });

const TV: SceneLook = { main: "#12264a", accent: "#d9b465", ink: "#ffffff", crest: null };
const once = (id: string, ms: number, text: string, still: number, more: Omit<Shot, "id" | "ms" | "words">, at = 150): Step => ({ id, ms, words: text, say: [{ at, still, text }], ...more });
const quote = (s: string) => `\u201c${s}\u201d`;

/** `short` asks for the short cut: no shot of the umpire alone or of the television drawn in the air, and no long waits. */
export function makeReview(o: Appeal, arena: Arena, short: boolean) {
  const air = AIR[o.hour], L = air.light, panel = o.umpires, here = FACTS[standing(panel, o.over).bowlers], up = FACTS[panel.upstairs], how = appealWord(o.kind), mine = o.batting ? o.bat : o.field;
  const sideLook = (s: Side): SceneLook => ({ main: s.kit.palette.main, accent: s.kit.palette.trim, ink: s.kit.ink, crest: s.crest });
  const bat = playerPart(o.striker, o.bat.club, o.bat.kit, { hat: "helmet" }), wearBat: Wear = { ...bat.wear, crest: o.bat.crest, pads: "#f1f4f6", gloves: "#f1f4f6" };
  const fielder = (m: Member, gloves = false): Part => { const p = playerPart(m, o.field.club, o.field.kit, gloves ? { hat: "cap" } : {}); return { ...p, wear: { ...p.wear, crest: o.field.crest, ...(gloves ? { pads: "#f1f4f6", gloves: mix(o.field.kit.palette.trim, "#ffffff", 0.25) } : {}) } }; };
  const bowler = fielder(o.bowler), keeper = fielder(o.keeper, true), leads = o.captain.playerId === o.keeper.playerId ? keeper : o.captain.playerId === o.bowler.playerId ? bowler : fielder(o.captain);
  /** Who decides: the batter who was given out, or the fielding captain. */
  const chooser = o.batting ? o.striker.name : o.captain.name, asks = o.batting ? { look: bat.look, wear: wearBat } : leads;
  const soft = (v: View, x: number, zoom = 1.5, dark = 0.08) => v.layer(0.35, () => { drawSoft(v.g, arena, v.w, x, 440, zoom, dark); if (air.lamps > 0.3) bokeh(v.g, v.w, 380, v.t, o.matchId, 8, ["#ffe2a0", "#bcd8ff"], 0.28); });
  const lower = (text: string, sub: string, from = 250, side?: Side): Caption => ({ kind: "lower", text, sub, from, look: side ? sideLook(side) : TV }), tag = (text: string, from = 100): Caption => ({ kind: "tag", text, from, look: TV });
  const person = (g: Ctx, x: number, y: number, s: number, pose: Pose, hands?: (g: Ctx, h: { l: P; r: P }) => void) => { drawPerson(g, x, y, s, asks.look, asks.wear, pose, L, hands); };

  /** Sure and saying so, or not sure at all. */
  const doubt = (t: number): Pose => o.sure
    ? { face: { ...FACES.talk, open: 0.18 + 0.2 * Math.abs(Math.sin(t / 150)), brow: -0.35, smile: 0.1, gaze: [0.5, 0] }, turn: 0.28 + Math.sin(t / 260) * 0.2, tilt: Math.sin(t / 520) * 0.03, l: { to: [-64, 206], hand: "fist" }, r: { to: [104, 40 + Math.sin(t / 210) * 12], hand: "open" } }
    : { face: { ...FACES.calm, smile: -0.35, brow: 0.55, eyes: 0.86, gaze: [Math.sin(t / 700), -0.35] }, turn: Math.sin(t / 1100) * 0.4, tilt: 0.05, l: { to: [-60, 206], hand: "fist" }, r: { to: [30, 4 + Math.sin(t / 300) * 3], hand: "fist" } };
  /** One hand flat on the fingertips of the other: the sign for a review. The hands are drawn here, because the T needs them square. */
  const tee = (k: number, base: Pose): Pose => ({ ...base, face: blendFace(base.face, { ...FACES.effort, smile: 0.2, open: 0.05 }, k), turn: lerp(base.turn ?? 0, 0, k), l: { to: [lerp(base.l.to[0], -16, k), lerp(base.l.to[1], 62, k)], hand: "none" }, r: { to: [lerp(base.r.to[0], 20, k), lerp(base.r.to[1], 142, k)], hand: "none" } });
  const teeHands = (g: Ctx, h: { l: P; r: P }) => { for (const [at, angle, thumb] of [[h.r, -1.6, 1], [h.l, 0, 1]] as const) drawHand(g, at, angle, "flat", thumb, asks.look.skin, L, asks.wear.gloves ? 1.12 : 0.92, asks.wear.gloves ?? null); };

  const appeal = once("appeal", 1900, `How's that? ${o.bowler.name} and ${o.keeper.name} appeal for ${how} against ${o.striker.name}, over ${o.over}.`, 1300, {
    enter: "cut", cam: [[-24, 0, 1], [14, -18, 1.14]], shake: 1.8, captions: [tag(`${how.toUpperCase()}?`), { kind: "title", text: "HOWZAT?", from: 220, low: true, look: sideLook(o.field) }],
    draw(v) {
      const { g, t, w } = v, go = easeOut(t / 420), b = Math.sin(t / 95), far = Math.min(w * 0.31, 430);
      soft(v, -140, 1.35);
      v.layer(0.85, () => drawPerson(g, far, 470 - go * 26 - Math.abs(Math.sin(t / 160)) * 22, 1.1, keeper.look, keeper.wear, { face: { ...FACES.shout, open: 0.78 + b * 0.16 }, turn: -0.45, lean: -0.05, l: { to: [lerp(-60, -92, go), lerp(120, -178 + b * 8, go)], hand: "open" }, r: { to: [lerp(60, 118, go), lerp(120, -160 - b * 8, go)], hand: "open" } }, L));
      v.layer(1.1, () => drawPerson(g, -far * 0.42, 460 - go * 30, 1.62, bowler.look, bowler.wear, { face: { ...FACES.roar, open: 0.86 + b * 0.14 }, turn: 0.3, tilt: b * 0.02, lean: 0.1 * go, nod: 0.25, l: { to: [lerp(-70, -128, go), lerp(150, -120 + b * 9, go)], hand: "open" }, r: { to: [lerp(70, 124, go), lerp(150, -150 - b * 9, go)], hand: "open" } }, L));
    },
  });
  /** The umpire, with the bowler's back in front of the lens for as long as the asking goes on. */
  const middle = (v: View, signal: Signal, k: number, ask: number) => {
    const { g, t, w } = v, thin = w < 1000;
    soft(v, 120);
    v.layer(1.02, () => { drawUmpire(g, thin ? 30 : 0, 505, thin ? 1.42 : 1.55, here.id, signal, k, t, L); });
    if (ask > 0) v.layer(1.35, () => { const h = Math.sin(t / 130); drawPerson(g, -Math.min(w * 0.4, 560), 690 + (1 - ask) * 420, 1.5, bowler.look, bowler.wear, { face: FACES.shout, back: true, lean: -0.05, tilt: h * 0.02, l: { to: [-122, -128 + h * 7], hand: "open" }, r: { to: [112, -146 - h * 7], hand: "open" } }, { ...L, depth: 0.74, rimAmount: 1.1 }); });
  };
  const umpire = once("umpire", 1700, `${here.name} is the umpire at the bowler's end. ${here.quirk}.`, 1000, { enter: "cut", cam: [[-24, 6, 1], [10, -10, 1.1]], shake: 0.5, captions: [lower(here.name, "Bowler's end", 120)], draw: (v) => middle(v, "THINK", clamp(v.t / SIGNAL_MS.THINK), 1) });
  const signalling = (id: string, out: boolean, text: string, from = 0, ask = 0): Step => {
    const signal = out ? "OUT" : "NOT_OUT", long = SIGNAL_MS[signal], at = from + long * DECIDED;
    return once(id, from + long + 800, text, at + 500, {
      enter: "cut", cam: [[0, 0, 1.02], [0, -10, 1.1]], shake: 0.5, captions: [...(from ? [tag("REVOKE LAST SIGNAL")] : []), { ...lower(given(out), quote(out ? here.out : here.notOut), at - 200), to: 1e5 }],
      draw(v) { if (v.t < from) middle(v, "REVOKE", v.t / from, 0); else middle({ ...v, t: v.t - from }, signal, clamp((v.t - from) / long), ask * (1 - ramp(v.t, 300, 900))); },
    }, at);
  };
  const decision = signalling("decision", o.out, `${here.name} gives it ${given(o.out).toLowerCase()}. ${quote(o.out ? here.out : here.notOut)}`, 0, 1);

  const stand = (v: View, pose: Pose, hands?: typeof teeHands) => {
    const { g, w, t } = v, wide = w > 1000, x = wide ? -w * 0.2 : -110;
    soft(v, -200, 1.6, 0.16);
    v.layer(0.7, () => { drawUmpire(g, wide ? w * 0.06 : 210, 440, 0.8, here.id, o.out ? "OUT" : "NOT_OUT", 1, t, L); });
    if (!o.batting) v.layer(0.9, () => { const p = o.captain.playerId === o.bowler.playerId ? keeper : bowler, e = Math.sin(t / 170); drawPerson(g, x - (wide ? 300 : 210), 520, 1.12, p.look, p.wear, { face: o.sure ? { ...FACES.talk, brow: 0.6, open: 0.25 + 0.2 * Math.abs(e) } : { ...FACES.calm, smile: -0.3, brow: 0.6 }, turn: 0.6, l: { to: [-66, 196], hand: "fist" }, r: { to: [84, o.sure ? 30 + e * 10 : 190], hand: o.sure ? "open" : "fist" } }, L); });
    v.layer(1.08, () => person(g, x, 480, 1.7, pose, hands));
  };
  /** The picture behind the player's own choice. It has no end of its own. */
  const choice: Step = { id: "choice", ms: 60_000, words: "", say: [], enter: "cut", cam: [[0, 0, 1.02], [-16, 0, 1.08]], shake: 0.5, draw: (v) => stand(v, doubt(v.t)) };
  /** The computer's captain or batter makes up their mind. */
  const thinking = once("thinking", 2300, `${chooser} is thinking about a review.`, 1500, { enter: "cut", cam: [[0, 0, 1], [-14, 4, 1.12]], shake: 0.6, captions: [lower(chooser, "Review or accept?", 200, mine)], draw: (v) => stand(v, doubt(v.t)) });
  const calls = once("calls", 1300, `${chooser} makes the T sign. ${mine.club.name} ask for a review.`, 1100, { enter: "cut", cam: [[0, 0, 1.06], [-10, 0, 1.16]], shake: 0.7, captions: [lower("Review!", mine.club.name, 60, mine)], draw: (v) => stand(v, tee(settle(clamp(v.t / 620)), doubt(0)), teeHands) });
  const accepts = once("accepts", 1700, `${chooser} walks away. No review.`, 900, {
    enter: "cut", cam: [[0, 0, 1.02], [-10, 0, 1]], shake: 0.6, captions: [lower("No review", `The decision stands: ${given(o.out)}`, 200, mine)],
    draw(v) { const { g, t, w } = v, k = t / 1700; soft(v, -200, 1.5, 0.12); v.layer(1, () => { const x = lerp(-60, w * 0.12, k), step = Math.sin(t / 150); person(g, x, 450 + Math.abs(step) * 12, lerp(1.5, 1.12, k), { face: FACES.gutted, back: true, tilt: step * 0.03, lean: step * 0.025, nod: -0.4, l: { to: [-66 + step * 14, 208], hand: "fist" }, r: { to: [66 + step * 14, 208], hand: "fist" } }); }); },
  });

  /** Everything after a review is asked for. The verdict is known here, and every picture follows it. */
  function upstairs(d: Verdict): Step[] {
    const glad = d.outcome === "OVERTURNED", call = d.outcome === "UMPIRES_CALL", colour = d.out ? LIGHT.IN : LIGHT.OUT, t = d.tracking;
    const steps: Step[] = [
      once("screen", 1400, `${here.name} draws a television in the air.`, 1000, { enter: "cut", cam: [[0, 0, 1], [0, 0, 1.08]], shake: 0.4, captions: [tag("DECISION REVIEW", 120)], draw: (v) => middle(v, "UPSTAIRS", clamp(v.t / SIGNAL_MS.UPSTAIRS), 0) }),
      once("booth", 1700, `Upstairs, the third umpire is ${up.name}.`, 1200, { enter: "wipe", cam: [[-10, 0, 1], [10, 0, 1.07]], shake: 0.3, captions: [tag("THIRD UMPIRE", 300)], draw: (v) => drawBooth(v, up.id, { light: "none", strip: "DECISION REVIEW", picture: (g, w, h) => board(g, w, h, up.name.toUpperCase(), "#2f6ab8", 0) }) }),
      foot(), trace(edged(o.kind, d)),
    ];
    if (t) steps.push(track(d, t));
    steps.push(once("verdict", 2700, `${up.name}: ${quote(speech(d))} ${given(d.out)}.`, 2000, {
      enter: "wipe", cam: [[0, 0, 1], [0, 0, 1.08]], shake: 0.3, captions: [tag(up.name.toUpperCase(), 200)],
      draw: (v) => { const told = v.t >= TOLD_AT; drawBooth(v, up.id, { light: !told ? "none" : d.out ? "red" : "green", talk: v.t < 2300, strip: told ? speech(d) : "DECISION PENDING", picture: (g, w, h) => board(g, w, h, told ? given(d.out) : null, colour, v.t) }); },
    }, TOLD_AT));
    if (call) steps.push(card());
    steps.push(signalling("signal", d.out, `${here.name} ${glad ? "takes back the last signal and gives it" : "stays with"} ${given(d.out).toLowerCase()}. ${quote(d.out ? here.out : here.notOut)}`, glad ? SIGNAL_MS.REVOKE : 0));
    steps.push(once("after", 1600, `${call ? "The review is kept." : glad ? `${chooser} was right to ask.` : "The review is lost."} ${reviewsLeft(d.left)}`, 1100, {
      enter: "cut", cam: [[-8, 0, 1.02], [10, 0, 1.12]], shake: glad ? 1.2 : 0.5, captions: [lower(chooser, `${call ? "Review kept." : glad ? "Right to ask." : "Review lost."} ${reviewsLeft(d.left)}`, 150, mine)],
      draw(v) {
        const { g } = v, b = Math.sin(v.t / 120), sag = ramp(v.t, 80, 700), rise = easeOut(v.t / 380);
        soft(v, 160, 1.5, glad ? 0.04 : 0.2);
        v.layer(1.05, () => person(g, 0, 470 + (glad ? -Math.abs(Math.sin(v.t / 180)) * 22 : sag * 16), 1.6, glad
          ? { face: { ...FACES.roar, open: 0.6 + b * 0.15 }, nod: 0.25, tilt: b * 0.03, l: { to: [-66, 196], hand: "fist" }, r: { to: [lerp(70, 112, rise), lerp(196, -112 + b * 14, rise)], hand: "fist" } }
          : { face: blendFace(FACES.awe, call ? { ...FACES.tight, brow: 0.5 } : FACES.gutted, sag), turn: lerp(0.3, -0.24, sag), nod: -0.4 * sag, tilt: 0.05 * sag, l: { to: [-66, 208], hand: "fist" }, r: { to: [lerp(66, 34, sag), lerp(200, call ? 150 : -52, sag)], hand: "flat" } }));
      },
    }));
    return short ? [joined(steps[0]!, steps[1]!), ...steps.slice(2)].map(brisk) : steps;
  }

  function track(d: Pick<Verdict, "length" | "places">, t: NonNullable<Verdict["tracking"]>): Step {
    const at = LIGHTS_AT;
    return {
      ...trackingShot({ tracking: t, length: d.length, leftHanded: o.leftHanded, seed: `${o.matchId}|${o.over}`, places: d.places }),
      say: [{ at: at.pitching, still: at.pitching + 250, text: `Ball tracking. Pitching: ${pitched(t, d.length, d.places)}.` }, { at: at.impact, still: at.impact + 700, text: `Impact: ${READ.impact[t.impact].toLowerCase()}.` }, { at: at.wickets, still: at.wickets + 1100, text: `Wickets: ${READ.wickets[t.wickets].toLowerCase()}.` }],
    };
  }
  /**
   * A wrong decision that nobody reviewed, as the television shows it after the ball: the one check that matters, then a
   * card. `d.out` is the truth, not the umpire's decision. Always the short cut, because the match goes on.
   */
  function afterwards(d: Pick<Verdict, "out" | "tracking" | "length" | "places">, why: Missed): Step[] {
    const proof = d.tracking ? track(d, d.tracking) : trace(d.out);
    return [brisk({ ...proof, captions: [...(proof.captions ?? []), tag("WHAT THE CAMERAS SAW", 80)].slice(-1) }), { ...wrong(d.out, why), ms: 3200 }];
  }
  function wrong(out: boolean, why: Missed): Step {
    const c = out ? LIGHT.IN : LIGHT.OUT;
    return once("wrong", 3200, missedWords(here.name, out, why), 1800, {
      enter: "wipe", cam: [[0, 0, 1], [0, 0, 1.05]], shake: 0.3,
      draw(v) {
        const { g, t, w } = v, thin = w < 1000, k = settle(clamp((t - 250) / 620)), wide = Math.min(w - 50, thin ? 900 : 860), x = thin ? 0 : w * 0.17, y = thin ? 640 : 440;
        soft(v, 120, 1.5, 0.3);
        // The umpire, who has just seen it on the big screen.
        v.layer(0.95, () => { drawUmpire(g, thin ? 0 : -w * 0.27, thin ? 330 : 470, thin ? 1.1 : 1.5, here.id, "THINK", 0.35 + 0.08 * Math.sin(t / 900), t, L); });
        g.save(); g.translate(x, y); g.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k); g.globalAlpha = ramp(t, 200, 420);
        const f = g.createLinearGradient(0, -180, 0, 180); f.addColorStop(0, "#1a2f5a"); f.addColorStop(1, "#091630"); g.fillStyle = f; g.beginPath(); g.roundRect(-wide / 2, -180, wide, 360, 12); g.fill(); g.strokeStyle = c; g.lineWidth = 8; g.stroke();
        g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#c9d6e8"; words(g, `Given ${given(o.out)}. It was`, 0, -96, 54, wide - 70, FONT, 600);
        g.fillStyle = mix(c, "#ffffff", 0.3); words(g, given(out), 0, 52, 160, wide - 90, FONT, 800);
        g.fillStyle = "#ffffff"; words(g, MISSED[why], 0, 134, 56, wide - 70, FONT, 600); g.restore();
      },
    }, 350);
  }

  /** The bowler's front foot and the line. Only a fair ball can be reviewed, so this always ends the same way. */
  function foot(): Step {
    const land = 560, legs = bowler.wear.legs;
    return once("foot", 1900, "No-ball check. Fair delivery.", 1500, {
      enter: "wipe", cam: [[-30, 0, 1], [14, 6, 1.1]], shake: 0.4, captions: [tag("NO-BALL CHECK", 80)],
      draw(v) {
        const { g, t, w } = v, k = easeIn(clamp(t / land)), x = lerp(-420, -40, k), y = lerp(430, 708, k), told = ramp(t, 1050, 1250);
        soft(v, 0, 1.9, 0.3);
        v.layer(1, () => {
          const q = g.createLinearGradient(0, 520, 0, 940); q.addColorStop(0, mix("#b89d68", air.shade, 0.4)); q.addColorStop(1, mix("#d9c18d", air.shade, 0.06)); g.fillStyle = q; g.fillRect(-1500, 520, 3000, 600);
          for (let i = 0; i < 120; i += 1) { const d = ((i * 37) % 97) / 97; g.fillStyle = i % 3 ? "rgba(110,80,40,0.22)" : "rgba(255,240,200,0.24)"; g.beginPath(); g.ellipse(((i * 233) % 2400) - 1200, 528 + d * d * 380, 8 + d * 34, 1.6 + d * 4, 0, 0, TAU); g.fill(); }
          // The popping crease, running away from the lens.
          g.fillStyle = "rgba(255,255,255,0.95)"; g.beginPath(); for (const [a, b] of [[150, 520], [170, 520], [158, 960], [70, 960]] as const) g.lineTo(a, b); g.fill();
          g.fillStyle = "rgba(30,16,4,0.42)"; g.beginPath(); g.ellipse(x + 40, 752, lerp(90, 250, k), lerp(8, 20, k), 0, 0, TAU); g.fill();
          g.save(); g.translate(x, y); g.rotate(lerp(-0.5, 0, k)); g.scale(1.5, 1.5);
          limb(g, [-190, -560], [-74, -96], 92, 60, legs, L); limb(g, [-86, -140], [-66, -50], 48, 44, "#f4f6f8", L);
          const c = g.createLinearGradient(0, -110, 0, 30); c.addColorStop(0, "#ffffff"); c.addColorStop(1, "#b9c2d2"); g.fillStyle = c;
          g.beginPath(); g.moveTo(-122, -84); g.bezierCurveTo(-134, -40, -130, 0, -122, 16); g.lineTo(158, 16); g.bezierCurveTo(182, 10, 176, -30, 132, -42); g.bezierCurveTo(74, -54, 20, -76, -8, -104); g.bezierCurveTo(-40, -92, -86, -86, -122, -84); g.fill();
          g.strokeStyle = o.field.kit.palette.main; g.lineWidth = 15; g.lineCap = "round"; for (const i of [0, 1, 2]) { g.beginPath(); g.moveTo(-62 + i * 34, -2); g.lineTo(-34 + i * 34, -52 + i * 5); g.stroke(); }
          g.strokeStyle = "#8d97a8"; g.lineWidth = 4; for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(-2 + i * 24, -88 + i * 14); g.lineTo(18 + i * 25, -92 + i * 15); g.stroke(); }
          g.fillStyle = "#39435a"; g.beginPath(); g.roundRect(-126, 10, 290, 16, 7); g.fill(); for (let i = 0; i < 6; i += 1) g.fillRect(-104 + i * 46, 24, 9, 11);
          g.restore();
          if (t > land) for (const e of [-1, 1]) drawDust(g, x + e * 130, 752, 1.1, (t - land) * 0.7, e, "#b99a62");
          // A sheet of light stands up from the line, and the heel is on the right side of it.
          const s = ramp(t, 760, 1080);
          if (s > 0) { const f = g.createLinearGradient(0, 900 - 560 * s, 0, 900); f.addColorStop(0, "rgba(80,240,150,0)"); f.addColorStop(1, "rgba(80,240,150,0.5)"); g.fillStyle = f; g.beginPath(); for (const [a, b] of [[160, 520], [114, 960], [114, 960 - 600 * s], [160, 520 - 300 * s]] as const) g.lineTo(a, b); g.fill(); g.strokeStyle = `rgba(150,255,196,${s})`; g.lineWidth = 6; g.beginPath(); g.moveTo(160, 520); g.lineTo(114, 960); g.stroke(); }
        });
        if (told > 0) stamp(g, w, "FAIR DELIVERY", LIGHT.OUT, told, true);
      },
    }, 1050);
  }

  /** The ball past the bat, over the sound line. Until the ball reaches the bat, both answers look the same. */
  function trace(edge: boolean): Step {
    const from = 300, run = 2100, at = from + run * EDGE_AT, e = o.leftHanded ? -1 : 1;
    return once("trace", 3500, `Edge trace. ${edge ? "One spike as the ball passes the bat: an edge." : "A flat line as the ball passes the bat: no edge."}`, 2900, {
      enter: "wipe", cam: [[0, 0, 1], [e * -10, 0, 1.05]], shake: 0.2, captions: [tag("EDGE TRACE", 80)],
      draw(v) {
        const { g, t, w } = v, q = clamp((t - from) / run), z = clamp(q / EDGE_AT), past = clamp((q - EDGE_AT) / (1 - EDGE_AT));
        soft(v, 80, 2, 0.42);
        v.layer(1, () => {
          g.save(); g.scale(e, 1);
          drawBat(g, 34, 24, 2.05, 1.6, o.bat.kit.palette.main);
          for (const y of [6, 104]) drawHand(g, [33, y], 0.13, "grip", 1, bat.look.skin, L, 2.1, "#f1f4f6");
          const near: P = [lerp(-56, edge ? -47 : -66, ramp(z, 0.88, 1)), 440], b: readonly [number, number, number] = past > 0 ? [near[0] + (edge ? -74 : 14) * past, near[1] - 130 * past, lerp(31, 17, past)] : [lerp(-560, near[0], z), lerp(640, near[1], z), lerp(96, 31, easeOut(z))];
          if (q > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, b[0], b[1], b[2] * 2.6, "#fff2cf", 0.35); g.restore(); drawBall(g, b[0], b[1], b[2], t / 210, true); }
          g.restore();
        });
        // The line itself.
        const x0 = -w / 2, y = 716, high = 176, flash = edge ? clamp(1 - (t - at) / 600) * ramp(t, at - 20, at + 40) : 0;
        g.fillStyle = "rgba(4,10,26,0.93)"; g.fillRect(x0, y - high / 2, w, high); g.fillStyle = "#d9b465"; g.fillRect(x0, y - high / 2 - 4, w, 4);
        g.strokeStyle = "rgba(120,170,230,0.16)"; g.lineWidth = 1.5; g.beginPath(); for (let i = 1; i < 24; i += 1) { g.moveTo(x0 + (w * i) / 24, y - high / 2); g.lineTo(x0 + (w * i) / 24, y + high / 2); } for (const d of [-44, 0, 44]) { g.moveTo(x0, y + d); g.lineTo(x0 + w, y + d); } g.stroke();
        const line = () => { g.beginPath(); for (let i = 0; i <= 400 * q; i += 1) g.lineTo(x0 + (i / 400) * w, y + 34 - soundLine(i / 400, edge) * 100); g.stroke(); };
        g.lineJoin = "round"; g.strokeStyle = "rgba(110,230,255,0.28)"; g.lineWidth = 14; line(); g.strokeStyle = "#c9f6ff"; g.lineWidth = 4.5; line();
        const px = x0 + q * w; g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 3; g.beginPath(); g.moveTo(px, y - high / 2); g.lineTo(px, y + high / 2); g.stroke();
        if (flash > 0) { g.save(); g.globalCompositeOperation = "lighter"; glow(g, x0 + EDGE_AT * w, y - 30, 240, "#7fe6ff", 0.8 * flash); g.restore(); }
        const told = ramp(t, 2250, 2450); if (told > 0) stamp(g, w, edge ? "EDGE" : "NO EDGE", edge ? LIGHT.IN : LIGHT.OUT, told, false, w < 1000 ? 0 : -360 * e);
      },
    }, 2250);
  }

  /** An umpire's call has a card of its own. */
  function card(): Step {
    return once("card", 2300, KEPT, 1500, {
      enter: "cut", cam: [[0, 0, 1], [0, 0, 1.06]], shake: 0.3,
      draw(v) {
        const { g, t, w } = v, k = settle(clamp(t / 620)), wide = Math.min(w - 60, 1060), c = LIGHT.UMPIRES_CALL;
        v.layer(0.4, () => { drawArena(g, arena, t, 0.6); g.fillStyle = "rgba(5,10,26,0.5)"; g.fillRect(-w, -100, w * 2, 1200); });
        g.save(); g.translate(0, 430); g.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k); g.globalAlpha = clamp(t / 160);
        g.save(); g.globalCompositeOperation = "lighter"; glow(g, 0, 0, wide * 0.7, c, 0.5); g.restore();
        const f = g.createLinearGradient(0, -170, 0, 170); f.addColorStop(0, "#1a2f5a"); f.addColorStop(1, "#091630"); g.fillStyle = f; g.beginPath(); g.roundRect(-wide / 2, -170, wide, 340, 12); g.fill(); g.strokeStyle = c; g.lineWidth = 8; g.stroke();
        g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = c; words(g, "UMPIRE'S CALL", 0, 18, 170, wide - 90, FONT, 800); g.fillStyle = "#ffffff"; g.globalAlpha = ramp(t, 450, 750); words(g, "The review is kept.", 0, 106, 66, wide - 90, FONT, 600); g.restore();
      },
    }, 200);
  }
  const cut = short ? brisk : (s: Step) => s;
  /** Up to the moment somebody has to choose. */
  const opening = short ? [appeal, joined(umpire, decision)].map(brisk) : [appeal, umpire, decision];
  return { opening, choice, thinking: cut(thinking), calls: cut(calls), accepts: cut(accepts), upstairs, afterwards, look: TV };
}
export type Review = ReturnType<typeof makeReview>;

/** Words on the booth's big screen, or three dots while everybody waits. */
function board(g: Ctx, w: number, h: number, word: string | null, colour: string, t: number): void {
  const c = g.createRadialGradient(0, 0, 10, 0, 0, w * 0.6); c.addColorStop(0, word ? mix(colour, "#04101f", 0.15) : "#123061"); c.addColorStop(1, word ? mix(colour, "#04101f", 0.62) : "#081630"); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
  if (word) words(g, word, 0, -h * 0.04, h * 0.56, w * 0.88, FONT, 800); else for (let i = 0; i < 3; i += 1) { g.globalAlpha = 0.3 + 0.7 * clamp(Math.sin(t / 150 - i * 0.9)); g.beginPath(); g.arc((i - 1) * h * 0.2, -h * 0.04, h * 0.05, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}
/** The result of one check, on a bar with a tick, or with the mark of the sound line. */
function stamp(g: Ctx, w: number, text: string, colour: string, k: number, tick: boolean, x = 0): void {
  const size = w < 1000 ? 74 : 84; g.save(); g.font = `800 ${size}px ${FONT}`; const wide = g.measureText(text).width + size * 2.1, s = 0.8 + 0.2 * settle(k), cx = -wide / 2 + size * 0.67, q = size * 0.3;
  g.translate(x, w < 1000 ? 190 : 176); g.scale(s, s); g.globalAlpha = k; g.fillStyle = "rgba(6,14,32,0.94)"; g.beginPath(); g.roundRect(-wide / 2, -size * 0.75, wide, size * 1.5, 8); g.fill(); g.fillStyle = rgba(colour, 0.9); g.beginPath(); g.roundRect(-wide / 2, -size * 0.75, size * 1.35, size * 1.5, 8); g.fill();
  g.strokeStyle = "#ffffff"; g.lineWidth = size * 0.13; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  if (tick) { g.moveTo(cx - q, 0); g.lineTo(cx - q * 0.2, q * 0.8); g.lineTo(cx + q, -q * 0.8); } else { g.moveTo(cx - q, 0); if (text === "EDGE") { g.lineTo(cx - q * 0.3, 0); g.lineTo(cx, -q * 1.3); g.lineTo(cx + q * 0.3, 0); } g.lineTo(cx + q, 0); }
  g.stroke(); g.fillStyle = "#ffffff"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(text, -wide / 2 + size * 1.62, size * 0.05); g.restore();
}
