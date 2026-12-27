import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BALL_KINDS, T20_BALL_EVENT_TYPE, intendedPath, type BallKind, type T20BallRecord } from "@lcxxvi/contracts/ball-record";
import { ballPanel, pressBall } from "../../apps/web/src/match/ball-choice.js";
import { duelFacts } from "../../apps/web/src/match/duel-facts.js";
import { alikeBefore, setUpFor } from "../../apps/web/src/match/duel-set-up.js";
import { buildDuelView, staminaWord, type DuelBall, type DuelFacts, type DuelView } from "../../apps/web/src/match/duel-view.js";
import { ballHelp, duelTag, pathText, spokenBall, type BallResult } from "../../apps/web/src/match/duel-words.js";
import { matchKeyAction } from "../../apps/web/src/match/match-keys.js";
import { extraMs, flightMs, planFlight, toSceneMs, type FlightBall } from "../../apps/web/src/stadium/flight.js";

const over = JSON.parse(readFileSync("tests/fixtures/t20-05/one-over.json", "utf8")) as { records: T20BallRecord[] };
const RELEASE = { x: 0.5, z: 8.6 }, BAT = { x: 0.18, z: -8.9 };
const flight = (b: Partial<FlightBall>, hand: "L" | "R" = "R") => planFlight({ kind: "stock", path: "STRAIGHT", movesFrom: "NONE", moved: true, length: "GOOD", read: "PICKED", speedTenths: 1400, ...b }, hand, RELEASE, BAT);
const US = [...Array(101).keys()].map((i) => i / 100);
/** How far off its first line, to the right. */
const off = (f: ReturnType<typeof flight>, u: number) => f.at(u)[0] - f.unmoved(u)[0];

describe("the shape of a ball's path is the record's and nothing more", () => {
  it("a ball that did not move, or was straight, never leaves its first line", () => {
    for (const kind of BALL_KINDS) for (const hand of ["L", "R"] as const) {
      const f = flight({ kind, moved: false, path: "STRAIGHT", movesFrom: "NONE" }, hand);
      expect(f.bendsAt).toBeNull();
      for (const u of US) expect(f.at(u)).toEqual(f.unmoved(u));
    }
  });
  it("swing curves in the air, before the bounce, and later when the batter was fooled", () => {
    const early = flight({ kind: "outswinger", path: "AWAY", movesFrom: "AIR", read: "PICKED" }), late = flight({ kind: "outswinger", path: "AWAY", movesFrom: "AIR", read: "FOOLED" });
    expect(early.bendsAt!).toBeLessThan(late.bendsAt!);
    for (const f of [early, late]) { expect(f.bendsAt!).toBeLessThan(f.pitchAt!); expect(off(f, f.pitchAt!)).toBeGreaterThan(0.3); }
  });
  it("seam and spin go straight to the pitch and turn there; spin drifts the other way first", () => {
    const seam = flight({ kind: "in-seamer", path: "IN", movesFrom: "PITCH" });
    for (const u of US.filter((x) => x <= seam.pitchAt!)) expect(off(seam, u)).toBe(0);
    expect(off(seam, 1)).toBeLessThan(-0.5);
    const leg = flight({ kind: "stock", path: "AWAY", movesFrom: "PITCH", speedTenths: 850 }), quick = flight({ kind: "stock", path: "AWAY", movesFrom: "PITCH" });
    expect(leg.spin).toBe(true);
    const line = (f: typeof leg, u: number) => RELEASE.x + (f.unmoved(1)[0] - RELEASE.x) * u;
    expect(leg.at(leg.pitchAt! * 0.7)[0]).toBeLessThan(line(leg, leg.pitchAt! * 0.7) - 0.1);
    expect(quick.at(0.4)[0]).toBeCloseTo(line(quick, 0.4), 6);
  });
  it("away is to a right-hander's off side and a left-hander's off side, which are opposite sides of the picture", () => {
    for (const movesFrom of ["AIR", "PITCH"] as const) {
      expect(off(flight({ path: "AWAY", movesFrom }, "R"), 1)).toBeGreaterThan(0);
      expect(off(flight({ path: "AWAY", movesFrom }, "L"), 1)).toBeLessThan(0);
      expect(off(flight({ path: "IN", movesFrom }, "R"), 1)).toBeLessThan(0);
    }
  });
  it("a bouncer climbs past the head, a yorker pitches at the toes, a flipper stays low, a full toss does not pitch", () => {
    expect(flight({ kind: "bouncer", path: "LIFT", movesFrom: "PITCH", length: "SHORT" }).at(1)[1]).toBeGreaterThan(1.9);
    const yorker = flight({ length: "YORKER" });
    expect(yorker.at(yorker.pitchAt!)[2]).toBeLessThan(-8.3);
    expect(flight({ kind: "flipper", path: "SKID", movesFrom: "PITCH" }).at(1)[1]).toBeLessThan(flight({}).at(1)[1] * 0.6);
    const toss = flight({ length: "FULL_TOSS" });
    expect(toss.pitchAt).toBeNull();
    for (const u of US) expect(toss.at(u)[1]).toBeGreaterThan(0.3);
  });
  it("an overspinner hangs above a plain ball's path and pitches no later than it", () => {
    const f = flight({ kind: "overspinner", path: "DIP", movesFrom: "AIR", speedTenths: 850 }), plain = flight({ speedTenths: 850 });
    expect(f.at(0.35)[1]).toBeGreaterThan(plain.at(0.35)[1] + 0.5);
    expect(f.at(f.pitchAt!)[1]).toBeCloseTo(0.05, 5);
  });
  it("every ball leaves the hand, stays above the ground and is met at the bat, without a jump", () => {
    for (const path of ["STRAIGHT", "AWAY", "IN", "DIP", "LIFT", "SKID"] as const) for (const movesFrom of ["AIR", "PITCH"] as const) for (const length of ["YORKER", "FULL", "GOOD", "SHORT", "FULL_TOSS"] as const) for (const speedTenths of [820, 1400]) {
      if (path === "LIFT" && length !== "SHORT") continue; // Only a bouncer lifts, and it is always short.
      const f = flight({ path, movesFrom, length, speedTenths });
      expect(f.at(0)[0]).toBeCloseTo(RELEASE.x, 6); expect(f.at(1)[0]).toBeCloseTo(BAT.x, 6); expect(f.at(1)[2]).toBeCloseTo(BAT.z, 6);
      for (let i = 1; i < US.length; i += 1) { const [x, y] = f.at(US[i]!), [px, py] = f.at(US[i - 1]!); expect(y).toBeGreaterThan(0); expect(Math.abs(x - px)).toBeLessThan(0.12); expect(Math.abs(y - py)).toBeLessThan(0.45); }
    }
  });
  it("a slower ball takes longer in proportion, and nothing after the bat changes", () => {
    expect(flightMs(1400)).toBe(600); expect(flightMs(1120)).toBe(750); expect(flightMs(1600)).toBeLessThan(flightMs(1400));
    const f = { ms: 750 };
    expect(toSceneMs(750, f, 480)).toBe(480); expect(toSceneMs(375, f, 480)).toBe(240); expect(toSceneMs(1000, f, 480)).toBe(730);
    expect(toSceneMs(300, null, 480)).toBe(300); expect(extraMs(null, 480)).toBe(0); expect(toSceneMs(-200, f, 480)).toBe(-200);
  });
});

const STYLE = "FAST" as const;
const facts = (records: readonly T20BallRecord[], own: boolean, extra: Partial<DuelFacts> = {}): DuelFacts => ({
  events: records.flatMap((payload, i) => [{ sequence: 100 + 2 * i, type: "DELIVERY_RECORDED", payload: {} }, { sequence: 101 + 2 * i, type: T20_BALL_EVENT_TYPE, payload }]),
  players: new Map([["fixture-bowler", { playerId: "fixture-bowler", teamId: "bowl", bowlingStyle: STYLE, batHand: "R" }], ["fixture-batter", { playerId: "fixture-batter", teamId: "bat", bowlingStyle: null, batHand: "R" }]]),
  controls: [own ? "bowl" : "bat"], inningsIndex: 0, strikerId: "fixture-batter",
  bowler: { playerId: "fixture-bowler", set: ["stock", "outswinger", "in-seamer", "slower-ball", "bouncer"], signature: "outswinger", staminaPercent: 63, usualTenths: 1391, topTenths: 1487 },
  order: { by: "CALLED", ball: { kind: "slower-ball", length: "FULL" }, then: { by: "SPELL_PLAN", plan: "SHORT" } },
  calls: [{ kind: "stock", length: "GOOD" }, { kind: "outswinger", length: "YORKER" }, { kind: "outswinger", length: "GOOD" }, { kind: "slower-ball", length: "FULL" }, { kind: "bouncer", length: "SHORT" }], ...extra,
});
const DOT: BallResult = { legality: "LEGAL", batRuns: 0, runsScored: 0, boundary: "NONE", dismissalKind: null, sectorStatus: "PITCH_CHANNEL_ONLY" };
const HIT: BallResult = { ...DOT, sectorStatus: "RECORDED_SECTOR" }, BOWLED: BallResult = { ...DOT, dismissalKind: "BOWLED" };

describe("what the page is sent keeps the other side's secrets", () => {
  it("nothing of the next ball, the order, the full set, the exact stamina or the speed range is in the data", () => {
    const before = facts(over.records.slice(0, 2), false), sent = JSON.stringify(buildDuelView(before));
    for (const secret of ["slower-ball", "Slower", "bouncer", "in-seamer", "CALLED", "SPELL_PLAN", "SHORT", "63", "1391.0", "1487"]) expect(sent, secret).not.toContain(secret);
    const v = buildDuelView(before);
    expect(v.choice).toBeNull();
    expect(v.balls.every((b) => b.chosenBy === null && b.effort === null)).toBe(true);
    expect(v.bowler).toMatchObject({ own: false, balls: ["outswinger"], signature: null, usual: null, top: null, stamina: "TIRING", fastestSeen: 1391 });
  });
  it("the data is the same whatever the bowler has been told and whatever they have not yet shown", () => {
    const seen = over.records.slice(0, 3), a = buildDuelView(facts(seen, false));
    const b = buildDuelView(facts(seen, false, { order: { by: "BOWLER" }, calls: [], bowler: { playerId: "fixture-bowler", set: ["outswinger", "in-cutter"], signature: "outswinger", staminaPercent: 41, usualTenths: 1300, topTenths: 1600 } }));
    expect(b).toEqual(a);
  });
  it("the signature ball shows after three, and a signature not yet bowled never does", () => {
    expect(buildDuelView(facts(over.records.slice(0, 3), false)).bowler!.signature).toBe("outswinger");
    const hidden = facts(over.records, false);
    expect(buildDuelView({ ...hidden, bowler: { ...hidden.bowler!, signature: "slower-ball" } }).bowler!.signature).toBeNull();
  });
  it("the player's own bowler is shown in full", () => {
    const v = buildDuelView(facts(over.records.slice(0, 2), true));
    expect(v.bowler).toMatchObject({ own: true, stamina: 63, usual: 1391, top: 1487, signature: "outswinger" });
    expect(v.bowler!.balls).toHaveLength(5); expect(v.choice!.order.by).toBe("CALLED"); expect(v.balls[0]!.chosenBy).toBe("BOWLER");
  });
  it("stamina words", () => expect([100, 65, 64, 35, 34, 0].map(staminaWord)).toEqual(["FRESH", "FRESH", "TIRING", "TIRING", "SPENT", "SPENT"]));
});

const view = (own = true): DuelView => buildDuelView(facts(over.records, own));
describe("the read, the set-up and the facts", () => {
  const { balls } = view(), last = balls.at(-1)!;
  it("tags assume nobody's gender, say Beaten only when the bat missed, and leave out a wide", () => {
    expect(balls.map((b, i) => duelTag(balls, b, i === 6 ? BOWLED : i === 4 ? DOT : HIT)?.text ?? null)).toEqual(["Picked it", "Played it as it came", "Picked it", null, "Set up and beaten!", "Played it as it came", "Set up and fooled!"]);
    expect(duelTag(balls, balls[4]!, HIT)!.text).toBe("Fooled!");
    expect(duelTag(balls, balls[4]!, { ...HIT, boundary: "FOUR", batRuns: 4 })!.text).toBe("Fooled, and it went for four");
    expect(duelTag(balls, last, { ...HIT, dismissalKind: "RUN_OUT" })!.text).toBe("Fooled!");
  });
  it("the set-up is the last three balls seen by that batter in the spell, without the wide", () => {
    expect(setUpFor(balls, last).map((b) => `${b.over}.${b.ball}`)).toEqual(["3.3", "3.4", "3.5"]);
    expect(setUpFor(balls, balls[2]!)).toEqual([]);
    const later: DuelBall = { ...last, over: 9, sequence: 900 };
    expect(setUpFor([...balls, later], later)).toEqual([]);
    expect(setUpFor(balls.map((b, i) => (i < 6 ? { ...b, strikerId: "someone-else" } : b)), last)).toEqual([]);
  });
  it("facts are true, ordered, repeatable and never look ahead", () => {
    const run = [...balls.slice(0, 3), { ...last, sequence: 300 }], ball = run[3]!;
    expect(alikeBefore(run, ball)).toBe(3);
    const f = duelFacts(run, ball, BOWLED);
    expect(f[0]).toMatchObject({ fact: "SET_UP", before: ["Outswinger", "Outswinger", "Outswinger"], ball: "In-seamer", to: "IN", out: true });
    expect(f).toContainEqual({ fact: "CHANGED_UP", alike: 3, was: "Outswinger", ball: "In-seamer" });
    expect(duelFacts(balls, balls[2]!, HIT)).toContainEqual({ fact: "IN_A_ROW", count: 3, ball: "Outswinger" });
    for (const [i, b] of balls.entries()) expect(duelFacts(balls, b, HIT)).toEqual(duelFacts(balls.slice(0, i + 1), b, HIT));
    expect(duelFacts(balls, balls[1]!, HIT)).toContainEqual({ fact: "DID_NOT_MOVE", ball: "Outswinger" });
    expect(duelFacts(balls, balls[5]!, HIT)).toContainEqual({ fact: "MISSED_LENGTH", meant: "YORKER", bowled: "FULL_TOSS" });
    const quick = { ...last, speedTenths: 1604 };
    expect(duelFacts([...balls.slice(0, 6), quick], quick, DOT)).toContainEqual({ fact: "EXPRESS", speedTenths: 1604, first: true });
  });
  it("the words for a screen reader say what the picture shows", () => {
    expect(pathText(balls[1]!)).toBe("Outswinger, 138.4 km/h. It pitched full and went straight on, not as meant.");
    expect(pathText(balls[5]!)).toBe("Outswinger, 137.9 km/h. It did not pitch and curved away from the batter in the air. It was meant to be a yorker.");
    expect(spokenBall(balls, last, BOWLED)).toBe("In-seamer, good length, 140 kilometres an hour. Set up and fooled!");
  });
  it("each ball's explanation says the way it goes to this batter", () => {
    for (const style of ["FAST", "LEG_SPIN"] as const) for (const hand of ["L", "R"] as const) for (const kind of BALL_KINDS as readonly BallKind[]) {
      const text = ballHelp(kind, style, hand), way = intendedPath(kind, style, hand).path;
      expect(text).not.toMatch(/[\u2013\u2014]/);
      if (text.includes("away from the batter")) expect(way).toBe("AWAY");
      if (text.includes("in to the batter")) expect(way).toBe("IN");
    }
  });
});

describe("choosing a ball", () => {
  const free = (): DuelView => ({ ...view(), choice: { order: { by: "BOWLER" }, calls: facts([], true).calls } });
  it("starts with the bowler choosing, and leaving it there sends nothing", () => {
    const p = ballPanel(free(), null, "A Bowler", true)!;
    expect(p.buttons).toHaveLength(5); expect(p.buttons[0]).toMatchObject({ label: "Leave it to the bowler", pressed: true });
    expect(pressBall(p, 0)).toBeNull();
    expect(pressBall(p, 2)).toEqual({ order: { by: "SPELL_PLAN", plan: "YORKERS" }, step: null });
  });
  it("offers only this bowler's balls and lengths, in two steps, and goes back to the plan before", () => {
    const d: DuelView = { ...free(), choice: { ...free().choice!, order: { by: "SPELL_PLAN", plan: "SHORT" } } };
    const pick = ballPanel(d, "BALL", "A Bowler", true)!;
    expect(pick.buttons.map((b) => b.label)).toEqual(["Straight ball", "Outswinger", "Slower ball", "Bouncer"]);
    const step = pressBall(pick, 1)!; expect(step).toEqual({ step: { kind: "outswinger" } });
    const how = ballPanel(d, step.step, "A Bowler", true)!;
    expect(how.buttons.map((b) => b.label)).toEqual(["Yorker", "Good length", "Other balls"]);
    expect(pressBall(how, 0)).toEqual({ order: { by: "CALLED", ball: { kind: "outswinger", length: "YORKER" }, then: { by: "SPELL_PLAN", plan: "SHORT" } }, step: null });
    expect(pressBall(how, 4)).toBeNull();
  });
  it("a called ball can be taken back, and a plan with no ball for it is off", () => {
    const p = ballPanel(view(), null, "A Bowler", true)!;
    expect(p).toMatchObject({ called: true, heading: "Next ball: Slower ball, full" });
    expect(pressBall(p, p.buttons.findIndex((b) => b.pressed))).toEqual({ order: { by: "SPELL_PLAN", plan: "SHORT" }, step: null });
    const none = ballPanel({ ...free(), choice: { order: { by: "BOWLER" }, calls: [{ kind: "stock", length: "GOOD" }] } }, null, "A Bowler", true)!;
    expect(none.buttons.map((b) => b.disabled)).toEqual([false, true, true, true, true]);
  });
  it("there is no panel for the other side's bowler or an older match, and none works before the match is ready", () => {
    expect(ballPanel(view(false), null, "A Bowler", true)).toBeNull(); expect(ballPanel(undefined, null, "A Bowler", true)).toBeNull();
    const p = ballPanel(free(), null, "A Bowler", false)!;
    for (let i = 0; i < 5; i += 1) expect(pressBall(p, i)).toBeNull();
  });
  it("C calls a ball", () => {
    const key = { key: "c", modified: false, occupied: false, ownSpace: false };
    expect(matchKeyAction(key)).toEqual({ kind: "CALL" }); expect(matchKeyAction({ ...key, occupied: true })).toBeNull(); expect(matchKeyAction({ ...key, modified: true })).toBeNull();
  });
});
