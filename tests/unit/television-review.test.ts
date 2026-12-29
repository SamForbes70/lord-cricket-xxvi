import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { umpirePanelFor } from "@lcxxvi/data/umpire-draw";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, type RainCommand } from "@lcxxvi/simulation";
import { BALL, ballPath, EDGE_AT, soundLine, STUMPS, type Length, type Reading } from "../../apps/web/src/scenes/ball-path.js";
import { checks, edged, READ, reviewMade, speech, type Verdict } from "../../apps/web/src/scenes/review-words.js";
import { ballAt, LIGHTS_AT, TRACK_MS, trackLens } from "../../apps/web/src/scenes/tracking.js";
import type { RainOpenMatch } from "../../apps/web/src/rain/rain-runtime.js";
import type { RainWorkerRequest, RainWorkerResponse } from "../../apps/web/src/rain/rain.worker.js";

const world = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8")) as { teams: { teamId: string }[]; grounds: { groundId: string }[] };
const me = world.teams[0]!.teamId, them = world.teams[1]!.teamId;

/** The real worker file, with the page's side of the wire in the test's hands: every message it sends is kept as text. */
const sent: string[] = [];
let post: (request: unknown) => void;
beforeAll(async () => {
  const self = { postMessage: (m: unknown) => sent.push(JSON.stringify(m)), onmessage: null as null | ((e: { data: unknown }) => void) };
  (globalThis as unknown as { self: unknown }).self = self;
  await import("../../apps/web/src/rain/rain.worker.js");
  post = (data) => self.onmessage!({ data });
});
type Call = RainWorkerRequest extends infer R ? (R extends { id: number } ? Omit<R, "id"> : never) : never;
function ask(call: Call): { match: RainOpenMatch; text: string } {
  post({ ...call, id: sent.length + 1 });
  const text = sent.at(-1)!, response = JSON.parse(text) as RainWorkerResponse;
  if (!response.match) throw new Error(response.error ?? "no match");
  return { match: response.match, text };
}
/** The token the browser spec's seeded generator makes, so both play the same match. */
function token(seed: number): string {
  let s = seed >>> 0;
  return Array.from({ length: 8 }, () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s >>> 24).toString(16).padStart(2, "0"); }).join("");
}
type Seen = { before: RainOpenMatch; waiting: { match: RainOpenMatch; text: string }; after: { match: RainOpenMatch; text: string }; mine: boolean };
/** Plays a match ball by ball through the worker, first option every time, and keeps every appeal that somebody could review. */
function play(seed: number, review: (n: number) => boolean, balls: number): { seen: Seen[]; last: RainOpenMatch } {
  const t = token(seed), seen: Seen[] = []; let n = 0, mine = 0;
  let now = ask({ type: "START", format: "T20", gameId: "g", matchId: `rain-m-${t.slice(6)}`, seed: `rain-${t}`, groundId: world.grounds[0]!.groundId, teamIds: [me, them], rules: { rain: false, reviews: true }, model: { modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH } });
  let before = now.match;
  while (n < balls && now.match.view.phase !== "COMPLETE") {
    const { view, record } = now.match, p = view.pending, waiting = now, send = (command: RainCommand) => ask({ type: "COMMAND", record, command });
    if (!p) { before = now.match; now = send({ kind: "BOWL", scope: "BALL" }); n += 1; continue; }
    if (p.teamId !== me) now = ask({ type: "AI", record, playerTeamId: me });
    else if (p.decision === "TOSS") now = send({ kind: "CALL_TOSS", teamId: me, call: "HEADS" });
    else if (p.decision === "INNINGS") now = send({ kind: "CHOOSE_INNINGS", teamId: me, choice: "BAT" });
    else if (p.decision === "REVIEW") now = send({ kind: "REVIEW_DECISION", teamId: me, review: review(mine++) });
    else now = send({ kind: p.decision === "BATTER" ? "SET_BATTER" : "SET_BOWLER", teamId: me, playerId: view.options[0]!.id });
    if (view.reviews!.appeal) seen.push({ before, waiting, after: now, mine: p.teamId === me });
  }
  return { seen, last: now.match };
}
/** Every property name anywhere in a value. */
const keys = (v: unknown): string[] => (v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [...(Array.isArray(v) ? [] : [k]), ...keys(x)]) : []);

describe("the worker keeps the hidden answer until the choice is made", () => {
  const all: Seen[] = [];
  beforeAll(() => { for (const seed of [6, 7, 15, 29]) all.push(...play(seed, (n) => n % 2 === 0, 110).seen); }, 120_000);

  it("sends, with an appeal, only what the whole ground can see", () => {
    expect(all.length).toBeGreaterThan(5);
    for (const { waiting } of all) {
      expect(Object.keys(waiting.match).sort()).toEqual(["record", "view"]);
      expect(Object.keys(waiting.match.view.reviews!.appeal!).sort()).toEqual(["batting", "bowler", "captain", "feeling", "keeper", "kind", "left", "leftHanded", "out", "over", "striker", "sure", "teamId", "text"]);
      expect(keys(waiting.match).filter((k) => /tracking|resolution|decisive|edge|truth|correct|decided|executed|length|pitching|wickets|impact/i.test(k))).toEqual([]);
    }
  });

  it("changes nothing else on the page when an appeal is waiting: the score, the last ball and the log are as before", () => {
    for (const { before, waiting } of all) {
      const rest = (v: object, ...gone: string[]) => Object.fromEntries(Object.entries(v).filter(([k]) => !gone.includes(k))), r1 = before.view.reviews, r2 = waiting.match.view.reviews;
      expect(rest(waiting.match.view, "phase", "pending", "reviews")).toEqual(rest(before.view, "phase", "pending", "reviews"));
      expect(r2!.log).toEqual(r1!.log); expect(r2!.left).toEqual(r1!.left);
      // The saved record gains only the command that bowled the ball, and its check number.
      expect(rest(waiting.match.record, "commands", "stateSha256")).toEqual(rest(before.record, "commands", "stateSha256"));
      expect(waiting.match.record.commands).toEqual([...before.record.commands, { kind: "BOWL", scope: "BALL" }]);
    }
  });

  it("tells the readings only after a review, and nothing at all when nobody reviewed", () => {
    const kinds = new Set<string>();
    for (const { waiting, after } of all) {
      const d = after.match.decided!, a = waiting.match.view.reviews!.appeal!; kinds.add(d.outcome);
      if (d.outcome === "NOT_REVIEWED") { expect(d).toEqual({ outcome: "NOT_REVIEWED", out: a.out, tracking: null, length: null, left: a.left }); expect(after.match.view.reviews!.log.at(-1)).not.toMatch(/tracking|edge/i); }
      else { expect(d.tracking !== null).toBe(a.kind === "LBW"); expect(d.out).toBe(d.outcome === "OVERTURNED" ? !a.out : a.out); expect(d.left).toBe(a.left - (d.outcome === "STRUCK_DOWN" ? 1 : 0)); }
    }
    expect([...kinds]).toEqual(expect.arrayContaining(["NOT_REVIEWED", "OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL"]));
  });

  it("gives the same match for the same choices, however it is asked", () => {
    // The page sends the same commands with scenes on, off or skipped (the browser spec compares the three). Here the
    // record is opened afresh and every command is replayed: the check number is the same.
    const { last } = play(15, () => true, 40), again = ask({ type: "OPEN", record: last.record });
    expect(again.match.record.stateSha256).toBe(last.record.stateSha256); expect(again.match.view).toEqual(last.view);
    expect(play(15, () => true, 40).last.record.stateSha256).toBe(last.record.stateSha256);
  });
});

const READINGS: Reading[] = ["IN", "UMPIRES_CALL", "OUT"], LENGTHS: (Length | null)[] = ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS", null];
/** The reading that a place across the stumps shows, measured from the drawing and not from the record. */
const line = (x: number): Reading => (Math.abs(x) + BALL <= STUMPS.half + BALL * 0.5 && Math.abs(x) < STUMPS.half ? "IN" : Math.abs(x) - BALL > STUMPS.half ? "OUT" : "UMPIRES_CALL");

describe("the drawn ball agrees with the recorded readings", () => {
  const every = READINGS.flatMap((pitching) => READINGS.flatMap((impact) => READINGS.flatMap((wickets) => LENGTHS.flatMap((length) => [false, true].flatMap((left) => ["a", "b", "c", "d"].map((seed) => ({ t: { pitching, impact, wickets }, length, left, seed })))))));

  it("for every combination, length, hand and several seeds", () => {
    let drawn = 0;
    for (const { t, length, left, seed } of every) {
      const path = ballPath(t, length, left, seed), leg = left ? -1 : 1, name = JSON.stringify({ t, length, left, seed });
      if (length === "FULL_TOSS" && t.pitching !== "IN") { expect(path, name).toBeNull(); continue; }
      expect(path, name).not.toBeNull(); drawn += 1;
      const p = path!;
      if (length === "FULL_TOSS") expect(p.pitch, name).toBeNull();
      else { const x = p.at(p.pitch![2])[0] * leg; expect(line(x), name).toBe(t.pitching); if (t.pitching === "OUT") expect(x, name).toBeGreaterThan(0); expect(p.at(p.pitch![2])[1], name).toBeCloseTo(BALL, 3); }
      expect(line(p.at(p.impact[2])[0]), name).toBe(t.impact);
      // At the stumps: hitting is inside them and under the bails, umpire's call is touching, missing is clear.
      const [x, y] = p.at(0), side = Math.abs(x) - STUMPS.half, over = y - STUMPS.high, gap = Math.max(side, over);
      expect(gap < 0 ? "IN" : gap < BALL ? "UMPIRES_CALL" : "OUT", name).toBe(t.wickets);
      // The ball never goes under the ground on the way.
      for (let z = 0; z <= p.release[2]; z += 0.3) expect(p.at(z)[1], name).toBeGreaterThan(BALL - 0.012);
    }
    expect(drawn).toBeGreaterThan(1000);
  });

  it("and is at each of those places when its light comes on", () => {
    for (const { t, length, left, seed } of every.filter((x) => x.seed === "a")) {
      const p = ballPath(t, length, left, seed); if (!p) continue;
      if (p.pitch) expect(ballAt(LIGHTS_AT.pitching, p)).toBeLessThanOrEqual(p.pitch[2]);
      expect(ballAt(LIGHTS_AT.impact, p)).toBeCloseTo(p.impact[2], 5);
      expect(ballAt(LIGHTS_AT.wickets, p)).toBeCloseTo(0, 5);
      // Through the lens, on a wide screen and a phone, the ball and the stumps are both in the picture at the end.
      for (const w of [720, 1600]) { const at = trackLens(TRACK_MS, w, p.pitch?.[2] ?? 5); for (const q of [p.at(0), [0, STUMPS.high, 0] as const, [0, 0, 0] as const]) { const [x, y] = at(q); expect(Math.abs(x)).toBeLessThan(w / 2); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(846); } }
    }
  });
});

/** The same, measured in the picture: where the ball is against the strip at its own depth and height. */
describe("the picture says what the lights say", () => {
  it("at each light, for all 27 readings, both hands, every length, a phone and a wide screen", () => {
    let seen = 0;
    for (const pitching of READINGS) for (const impact of READINGS) for (const wickets of READINGS) for (const length of LENGTHS) for (const left of [false, true]) for (const seed of ["a", "b", "c", "d"]) for (const w of [720, 1200, 1800]) {
      const p = ballPath({ pitching, impact, wickets }, length, left, seed); if (!p) continue;
      const name = JSON.stringify({ pitching, impact, wickets, length, left, seed, w });
      for (const [light, spot, reading] of [["pitching", p.pitch, pitching], ["impact", p.impact, impact], ["wickets", p.stumps, wickets]] as const) {
        if (!spot) continue;
        // From the moment the light comes on until the end of the shot, because the mark stays in the picture.
        for (const t of [LIGHTS_AT[light], (LIGHTS_AT[light] + TRACK_MS) / 2, TRACK_MS]) {
          const at = trackLens(t, w, p.pitch?.[2] ?? 5), [x, y, k] = at(spot), r = BALL * k, ground = at([spot[0], 0, spot[2]]);
          expect(Math.abs(at.eye[0]), name).toBeLessThan(0.02);
          expect(Math.abs(x), name).toBeLessThan(w / 2); expect(y - r, name).toBeGreaterThan(0); expect(y, name).toBeLessThan(846);
          // The mark on the pitch is straight under the ball, to a couple of units in a picture 900 high.
          expect(Math.abs(ground[0] - x), name).toBeLessThan(3);
          // The strip as it is drawn on the ground at that depth, and the same strip lifted to the height of the ball.
          for (const height of light === "wickets" ? [spot[1]] : [0, spot[1]]) {
            const a = at([-STUMPS.half, height, spot[2]])[0], b = at([STUMPS.half, height, spot[2]])[0], c = height === 0 ? ground[0] : x;
            const side = c - r > a && c + r < b ? "IN" : c + r < a || c - r > b ? "OUT" : "UMPIRES_CALL";
            // Only the stumps have a top to go over; there the ball is level with them and passes above.
            const top = at([0, STUMPS.high, 0])[1], over = light !== "wickets" || side !== "IN" ? side : y + r < top ? "OUT" : y + r * 0.2 < top ? "UMPIRES_CALL" : "IN";
            expect(over, `${name} ${light} ${t}`).toBe(reading); seen += 1;
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(20_000);
  });
});

describe("the short cut, from the second review of a match on", () => {
  type Review = Awaited<ReturnType<typeof make>>;
  const make = async (short: boolean, batting: boolean, kind: "LBW" | "CAUGHT_BEHIND" = "LBW") => {
    const { makeReview } = await import("../../apps/web/src/scenes/third-umpire.js"), { matchKits } = await import("../../apps/web/src/club-art/kit.js");
    const clubs = [{ teamId: "a", name: "Aye", colours: ["#7a1f3d", "#f2c14e"] }, { teamId: "b", name: "Bee", colours: ["#0b5f5a", "#f28c28"] }] as const, kits = matchKits(clubs[0], clubs[1]), who = (id: string) => ({ playerId: id, name: `Player ${id}`, role: "" });
    return makeReview({ kind, out: true, sure: true, batting, over: "14.3", striker: who("p"), bowler: who("q"), keeper: who("r"), captain: who("s"), leftHanded: false, bat: { club: clubs[0], kit: kits[0], crest: null }, field: { club: clubs[1], kit: kits[1], crest: null }, hour: "night", matchId: "m", umpires: umpirePanelFor("m") }, {} as never, short);
  };
  const verdict = (outcome: Verdict["outcome"], out: boolean, lbw = true): Verdict => ({ outcome, out, tracking: lbw ? { pitching: "IN", impact: "IN", wickets: outcome === "UMPIRES_CALL" ? "UMPIRES_CALL" : out ? "IN" : "OUT" } : null, length: "GOOD", left: 1 });
  /** A review by the computer, from the appeal to the end. */
  const all = (r: Review, d: Verdict) => [...r.opening, r.thinking, r.calls, ...r.upstairs(d)], time = (steps: { ms: number }[]) => steps.reduce((sum, s) => sum + s.ms, 0) / 1000;
  const cases = [["OVERTURNED", false], ["STRUCK_DOWN", true], ["UMPIRES_CALL", true]] as const;

  it("takes about 20 seconds, where the first takes 30 or more, and says every word of it", async () => {
    const long = await make(false, false), short = await make(true, false);
    for (const [outcome, out] of cases) {
      const d = verdict(outcome, out), a = all(long, d), b = all(short, d), said = (steps: typeof a) => steps.flatMap((s) => s.say.map((x) => x.text)).join(" ");
      expect(time(a), outcome).toBeGreaterThan(30); expect(time(b), outcome).toBeGreaterThan(18); expect(time(b), outcome).toBeLessThan(22);
      expect(said(b)).toBe(said(a));
    }
    const edge = verdict("STRUCK_DOWN", true, false); expect(time(all(await make(true, false, "CAUGHT_BEHIND"), edge))).toBeLessThan(18);
  });

  it("keeps the lights one at a time, and the longest pause before the last", async () => {
    for (const short of [false, true]) {
      const step = (await make(short, true)).upstairs(verdict("STRUCK_DOWN", true)).find((s) => s.id === "tracking")!, [pitch, impact, wickets] = step.say.map((x) => x.at) as [number, number, number];
      expect(impact - pitch).toBeGreaterThan(700); expect(wickets - impact).toBeGreaterThan(1300); expect(wickets - impact).toBeGreaterThan(1.5 * (impact - pitch)); expect(step.ms - wickets).toBeGreaterThan(900);
    }
  });

  it("leaves everything said on the picture long enough, and every still inside its step", async () => {
    for (const short of [false, true]) for (const batting of [false, true]) for (const [outcome, out] of cases) {
      const r = await make(short, batting);
      for (const s of [...all(r, verdict(outcome, out)), r.accepts]) { for (const x of s.say) { expect(x.at, s.id).toBeLessThan(x.still); expect(x.still, s.id).toBeLessThan(s.ms); } expect(s.ms - s.say.at(-1)!.at, s.id).toBeGreaterThan(450); }
    }
  });

  it("is chosen from the public log: only a review that was made counts", () => {
    const { last } = play(15, () => true, 60), log = last.view.reviews!.log;
    const made = log.filter(reviewMade);
    expect(made.length).toBeGreaterThan(0); expect(made.every((l) => / reviewed and lost | reviewed and the decision | reviewed: umpire/.test(l))).toBe(true);
    expect(log.filter((l) => !reviewMade(l)).every((l) => /did not review|no reviews left/.test(l))).toBe(true);
    expect(reviewMade("A (leg before, off B): given out; Perth did not review.")).toBe(false); expect(reviewMade("A (leg before, off B): given out; Perth had no reviews left.")).toBe(false);
  });
});

describe("the edge trace and the words", () => {
  it("has two shapes and no more", () => {
    const shape = (edge: boolean) => Array.from({ length: 401 }, (_, i) => soundLine(i / 400, edge));
    expect(shape(false).every((v) => v === 0)).toBe(true);
    const spike = shape(true), high = spike.map((v, i) => [v, i] as const).filter(([v]) => v > 0.5).map(([, i]) => i);
    expect(Math.max(...spike)).toBeGreaterThan(0.95); expect(high.at(-1)! - high[0]! + 1).toBe(high.length);
    // Until the ball is at the bat the two are the same line.
    for (let i = 0; i / 400 < EDGE_AT - 0.05; i += 1) expect(Math.abs(spike[i]!)).toBeLessThan(0.001);
  });

  it("follows the verdict, and says no distance, speed or percentage", () => {
    const outcomes = ["OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL"] as const;
    for (const kind of ["LBW", "CAUGHT_BEHIND"] as const) for (const out of [true, false]) for (const outcome of outcomes) for (const pitching of READINGS) for (const wickets of READINGS) for (const length of LENGTHS) {
      const v: Verdict = { outcome, out, tracking: kind === "LBW" ? { pitching, impact: "IN", wickets } : null, length, left: 1 }, text = [...checks(kind, v), speech(v)].join(" ");
      expect(text).not.toMatch(/\d|%|per cent|metre|millimetre|km|[\u2013\u2014]/);
      expect(edged(kind, v)).toBe(kind === "CAUGHT_BEHIND" && out);
      if (kind === "LBW") expect(text).toContain(length === "FULL_TOSS" && pitching === "IN" ? "did not pitch" : `pitching, ${READ.pitching[pitching].toLowerCase()}`);
    }
  });

  it("is spelt as the match's own log spells it", () => {
    const log = play(15, () => true, 12).last.view.reviews!.log.join(" ").toLowerCase();
    expect(log).toContain(`pitching ${READ.pitching.IN.toLowerCase()}, impact ${READ.impact.IN.toLowerCase()}, wickets ${READ.wickets.IN.toLowerCase()}`);
  });
});
