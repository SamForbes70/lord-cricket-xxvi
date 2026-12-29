import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, type RainCommand } from "@lcxxvi/simulation";
import { BALL, ballPath, EDGE_AT, soundLine, STUMPS, type Length, type Reading } from "../../apps/web/src/scenes/ball-path.js";
import { checks, edged, READ, speech, type Verdict } from "../../apps/web/src/scenes/review-words.js";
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
      for (const w of [720, 1600]) { const at = trackLens(TRACK_MS, w, left ? -1 : 1); for (const q of [p.at(0), [0, STUMPS.high, 0] as const, [0, 0, 0] as const]) { const [x, y] = at(q); expect(Math.abs(x)).toBeLessThan(w / 2); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(846); } }
    }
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
