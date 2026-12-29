import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOMENT_EVENT_TYPE, Red5MomentEventSchema, type MatchMomentId, type PlannedMoment, type Red5MomentEvent } from "@lcxxvi/contracts";
import { consequenceOf, consequenceSentence, MOMENT_REPORT, singleMatchMoment } from "@lcxxvi/data/moments";
import { projectMatchCommentary, projectRed5MatchAnalytics } from "@lcxxvi/projections";
import {
  advanceRed5Clock, applyRed5FixtureResolution, applyRed5MomentStoppage, applyRed5MomentToPlayersAndPitch, cloneRed5SessionForPlanning, createRed5Clock, createRed5Session,
  createStateHasher, executeRed5Command, projectRed5Scorecard, RED5_CLOSE, RED5_EXTENDED_CLOSE, RED5_LUNCH_END, RED5_LUNCH_START, RED5_START_SECONDS, RED5_TEA_END, RED5_TEA_START,
  red5BallConditions, red5EventChainManifest, red5FixtureAutopilotStep, rehydrateRed5Session, replayRed5Events, resimulateRed5Commands, runFixtureRed5, simulateRed5DeclarationContinuation,
  validateRed5MatchSetup, validateRed5MomentResearchSetup, type FrozenRed5Setup, type Red5Session,
} from "@lcxxvi/simulation";
import { publicRed5CaptainView, runTacticalRed5 } from "../../apps/batch/src/tactical-match.js";

/** ADR 052, LC_RED5_MATCH_V2. The draw, the figures and the words are in moment-consequences.test.ts. */
const raw = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8"));
const world = readFileSync("packages/data/worlds/fictional-eight-01.json"), manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const hash = createStateHasher().hash, H = 3600;
const v1 = (matchId: string) => ({ ...raw, setup: { ...raw.setup, matchId } });
const v2 = (matchId: string) => ({ ...v1(matchId), setupVersion: "LC_RED5_SETUP_V2", moment: singleMatchMoment({ matchId, format: "RED_BALL", ground: raw.setup.groundId, teams: raw.setup.teamIds.map((id: string) => ({ id })) }) });
const plan = (id: MatchMomentId, over = 12, innings = 0): PlannedMoment => ({ id, innings, over, consequence: consequenceOf(id, "RED_BALL") });
const trial = (planned: PlannedMoment | null, matchId = "match-red5-01"): FrozenRed5Setup => validateRed5MomentResearchSetup(v2(matchId), world, manifest, planned);
const step = (s: Red5Session) => executeRed5Command(s, red5FixtureAutopilotStep(s)).session;
const balls = (s: Red5Session) => s.core.innings[s.core.activeInningsIndex]?.innings.legalBalls ?? 0;
const momentsOf = (s: Red5Session) => s.events.filter((e) => e.type === MOMENT_EVENT_TYPE);
/** Plays until this ball of the first innings is next. */
function to(s: Red5Session, ball: number, phase = "AWAITING_BOWLER"): Red5Session { while (!(balls(s) === ball && s.core.phase === phase)) { if (s.core.activeInningsIndex > 0 || balls(s) > ball) throw new Error("PASSED"); s = step(s); } return s; }
/** One ball without a run, through the kernel and the engine's own events. */
function dot(s: Red5Session, bowled = false): Red5Session {
  const i = s.core.innings[s.core.activeInningsIndex]!.innings, north = i.northBatterId, south = i.southBatterId, striker = i.strikerEnd === "NORTH" ? north! : south!;
  return applyRed5FixtureResolution(s, {
    stage: "DELIVERY", legality: "LEGAL", batRuns: 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, completedRuns: 0, attemptedRuns: 0, boundary: "NONE",
    dismissal: bowled ? { kind: "BOWLED", playerId: striker, fielderId: null, wicketEnd: i.strikerEnd } : null,
    endsAfter: bowled ? { north: i.strikerEnd === "NORTH" ? null : north, south: i.strikerEnd === "SOUTH" ? null : south } : { north, south },
    batContact: false, attemptedStroke: true, shotSector: null, trajectory: null, executedLength: "GOOD", fieldOutcome: "NONE", elapsedSeconds: 30,
  });
}
/** Bowls one over of dots, the last ball a wicket if asked, from a clock put where the test wants it. */
function overFrom(planned: PlannedMoment, clock: Partial<Red5Session["core"]["clock"]>, wicketLast = false): Red5Session {
  let s = createRed5Session(trial(planned));
  while (s.core.phase !== "READY") s = step(s);
  s = { ...s, core: { ...s.core, clock: { ...s.core.clock, ...clock } } };
  for (let k = 1; k <= 6; k += 1) s = dot(s, wicketLast && k === 6);
  return s;
}

describe("LC_RED5_MATCH_V1 is as it was", () => {
  // Taken at 6a51149, before the engine changed: the last event's hash and the hash of the whole session.
  const BEFORE = {
    "match-red5-01": ["247aa4ee9917a1ef8f6e5a281830b654d554aa4ed9268317a7d126d0116d6b2b", "46f64954da94e0d01e0e886d77b869b69a251104dcb58171957a7a977a696c13", "17850167e376fa8210457c70ba46852dd177a87320fba417883a1eaf2fbe7da7"],
    "match-000000000000000000000002": ["1faadfb34eed833cf4acfcc9f1895ff7c6ca55a7948da26eeb554e85004adac2", "72612ec6655a84fad69ae3dd76cfe2aeefcda0f263dbd02bd62bb464b0311fec", "ed852629b2aa926c5a48f6bdda428447404f7408a4d6053a869a271e603e675f"],
  } as const;
  it("replays to identical bytes, by the fixture policy and by the captains", () => {
    for (const [id, [last, whole, captains]] of Object.entries(BEFORE)) {
      const setup = validateRed5MatchSetup(v1(id), world, manifest), s = runFixtureRed5(setup);
      expect([s.lastEventHash, hash(s)]).toEqual([last, whole]);
      expect(s.core).not.toHaveProperty("moment");
      expect(s.executionManifest.engine).toBe("LC_RED5_MATCH_V1");
      expect(hash(replayRed5Events(setup, s.events, red5EventChainManifest(s)).core)).toBe(hash(s.core));
      expect(hash(runTacticalRed5(setup))).toBe(captains);
    }
  });
});

describe("LC_RED5_SETUP_V2", () => {
  const withMoment = Array.from({ length: 4000 }, (_, i) => `match-${i.toString(16).padStart(24, "0")}`).find((id) => { const p = v2(id).moment.planned; return p?.id === "toast" && p.innings === 0 && p.over <= 30; })!;
  it("accepts the match's own moment and refuses every other", () => {
    const own = v2(withMoment), setup = validateRed5MatchSetup(own, world, manifest);
    expect(setup).toMatchObject({ setupVersion: "LC_RED5_SETUP_V2", moment: own.moment });
    expect(createRed5Session(setup).executionManifest.engine).toBe("LC_RED5_MATCH_V2");
    const { planned } = own.moment;
    for (const moment of [
      { ...own.moment, planned: null }, { ...own.moment, planned: { ...planned, over: planned!.over === 70 ? 69 : planned!.over + 1 } }, { ...own.moment, planned: { ...planned, innings: 1 - planned!.innings } },
      { ...own.moment, planned: { ...planned, consequence: { ...planned!.consequence, minutesLost: 29 } } }, { ...own.moment, planned: plan("dog") }, { ...own.moment, exempt: "COMPUTER_CLUBS" },
    ]) expect(() => validateRed5MatchSetup({ ...own, moment }, world, manifest)).toThrow("the moment is not this match's");
    expect(() => validateRed5MatchSetup({ ...v2("match-red5-01"), moment: { ...own.moment } }, world, manifest)).toThrow("the moment is not this match's");
    expect(() => validateRed5MatchSetup({ ...v1(withMoment), moment: own.moment }, world, manifest)).toThrow();
    expect(() => validateRed5MatchSetup({ ...v1(withMoment), setupVersion: "LC_RED5_SETUP_V2" }, world, manifest)).toThrow();
  });
  it("plays an exempt match, and one the draw passed over, as V1 plays it", () => {
    const outcome = (s: Red5Session) => hash([projectRed5Scorecard(s), s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.payload)]);
    const exempt = singleMatchMoment({ matchId: withMoment, format: "RED_BALL", ground: raw.setup.groundId, teams: raw.setup.teamIds.map((id: string) => ({ id })) }, "COMPUTER_CLUBS");
    const s = runFixtureRed5(validateRed5MatchSetup({ ...v2(withMoment), moment: exempt }, world, manifest));
    expect(s.core.moment).toBeNull();
    expect(outcome(s)).toBe(outcome(runFixtureRed5(validateRed5MatchSetup(v1(withMoment), world, manifest))));
  });
  it("saves and opens again, and refuses a save whose moment was changed", () => {
    let s = createRed5Session(validateRed5MatchSetup(v2(withMoment), world, manifest));
    for (let k = 0; k < 400 && !s.core.moment && s.core.phase !== "COMPLETE"; k += 1) s = step(s);
    expect(s.core.moment?.id).toBe("toast");
    const stored = structuredClone(s) as Red5Session;
    expect(hash(rehydrateRed5Session(stored, world, manifest))).toBe(hash(s));
    const without = structuredClone(stored) as unknown as { setup: { moment: { planned: unknown } } }; without.setup.moment.planned = null;
    expect(() => rehydrateRed5Session(without, world, manifest)).toThrow("the moment is not this match's");
    const old = structuredClone(stored) as unknown as { setup: { setupVersion: string; moment?: unknown } }; old.setup.setupVersion = "LC_RED5_SETUP_V1"; delete old.setup.moment;
    expect(() => rehydrateRed5Session(old, world, manifest)).toThrow();
    // A measuring set-up cannot come back as a save.
    let forced = createRed5Session(trial(plan("toast"))); forced = to(forced, 6);
    expect(() => rehydrateRed5Session(structuredClone(forced), world, manifest)).toThrow("the moment is not this match's");
  });
});

describe("LC_RED5_MATCH_V2", () => {
  it("gives the same match for the same seed and choices, and replays and resimulates it", () => {
    const setup = trial(plan("sprinklers")), a = runFixtureRed5(setup), b = runFixtureRed5(setup);
    expect(hash(a)).toBe(hash(b));
    expect(momentsOf(a)).toHaveLength(1);
    expect(hash(replayRed5Events(setup, a.events, red5EventChainManifest(a)).core)).toBe(hash(a.core));
    resimulateRed5Commands(a);
  });
  it("refuses a record whose moment was left out, moved or changed", () => {
    const setup = trial(plan("dog")), s = to(createRed5Session(setup), 78), at = s.events.findIndex((e) => e.type === MOMENT_EVENT_TYPE);
    expect(at).toBeGreaterThan(0);
    expect(() => replayRed5Events(setup, [...s.events.slice(0, at), ...s.events.slice(at + 1)])).toThrow();
    const changed = structuredClone(s.events); (changed[at]!.payload as Red5MomentEvent).consequence.dampBp = 1;
    expect(() => replayRed5Events(setup, changed)).toThrow();
    // And when the forger makes the chain good again: the engine itself knows what is due.
    const sealed = (e: Red5Session["events"][number], over: object) => { const x = { ...e, sequence: at + 1, previousHash: s.events[at - 1]!.eventHash, ...over }; return { ...x, eventHash: hash(["LC_RED5_EVENT_CHAIN_V1", x.sequence, x.commandId, x.type, x.payload, x.previousHash, x.stateHash]) }; };
    expect(() => replayRed5Events(setup, [...s.events.slice(0, at), sealed(s.events[at + 1]!, {})])).toThrow("MOMENT_ORDER");
    expect(() => replayRed5Events(setup, [...s.events.slice(0, at), sealed(changed[at]!, {})])).toThrow("MOMENT_MISMATCH");
    // The same events under a set-up without the moment.
    expect(() => replayRed5Events(trial(null), s.events)).toThrow();
  });
  it("writes one event, straight after the over, that says moment and never rain", () => {
    const s = to(createRed5Session(trial(plan("bees"))), 72), before = s.events.at(-2)!, event = s.events.at(-1)!, m = Red5MomentEventSchema.parse(event.payload);
    expect([before.type, event.type, event.commandId]).toEqual(["DELIVERY_RECORDED", MOMENT_EVENT_TYPE, before.commandId]);
    expect(m).toMatchObject({ id: "bees", innings: 0, over: 12, consequence: consequenceOf("bees", "RED_BALL") });
    expect(s.events.filter((e) => e.type === "RAIN_DELAY")).toEqual([]);
    expect(JSON.stringify(event)).not.toMatch(/rain/i);
  });
  it("takes no number from the delivery stream: the next ball has the same address and, without a consequence, the same result", () => {
    const none = to(createRed5Session(trial(null)), 72), calm = to(createRed5Session(trial(plan("wombat"))), 72);
    expect(calm.core.moment?.id).toBe("wombat");
    expect(calm.core.globalAttemptOrdinal).toBe(none.core.globalAttemptOrdinal);
    const bowled = (s: Red5Session) => { const n = s.events.length, r = step(step(s)); return r.events.slice(n).filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.payload); };
    expect(bowled(calm)).toEqual(bowled(none));
  });
  it("leaves the clock, the ball and the pitch alone when nothing is lost", () => {
    const { moment: _a, setupHash: _b, ...calm } = to(createRed5Session(trial(plan("kangaroo"))), 72).core, { moment: _c, setupHash: _d, ...none } = to(createRed5Session(trial(null)), 72).core;
    void [_a, _b, _c, _d];
    expect(calm).toEqual(none);
  });
  it.each([["tent", 5], ["bees", 20], ["balloon", 20], ["toast", 30], ["sprinklers", 11], ["car", 10]] as const)("the %s takes %i minutes off the clock and nothing off the ball or the overs owed", (id, minutes) => {
    const s = to(createRed5Session(trial(plan(id))), 72), none = to(createRed5Session(trial(null)), 72), m = s.core.moment!;
    expect(m.stopped).toEqual({ day: 1, localSeconds: none.core.clock.localSeconds });
    expect(s.core.clock).toEqual({ ...none.core.clock, localSeconds: none.core.clock.localSeconds + minutes * 60, delaySecondsToday: minutes * 60 });
    expect(s.core.innings).toEqual(none.core.innings);
    expect(s.core.newBallsTaken).toBe(0);
  });
  it("the damp ball helps the bowlers less for three overs of that innings, and the pitch does not change", () => {
    let s = to(createRed5Session(trial(plan("dog"))), 66);
    expect(red5BallConditions(s)).toEqual({ seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp });
    for (const ball of [72, 78, 84]) {
      s = to(s, ball);
      expect(red5BallConditions(s)).toEqual({ seamBp: s.core.pitch.seamBp - 1500, turnBp: s.core.pitch.turnBp - 1500 });
      expect(publicRed5CaptainView(s)).toMatchObject({ pitchSeamBp: s.core.pitch.seamBp - 1500, pitchTurnBp: s.core.pitch.turnBp - 1500 });
    }
    expect(s.core.pitch.seamBp).toBe(s.setup.ground.pitchPrior.seamBp);
    s = to(s, 90);
    expect(red5BallConditions(s)).toEqual({ seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp });
    const next = { ...s, core: { ...s.core, moment: { ...s.core.moment!, over: 15 } } };
    expect(red5BallConditions(next).seamBp).toBe(s.core.pitch.seamBp - 1500);
    expect(red5BallConditions({ core: { ...next.core, moment: { ...next.core.moment, innings: 1 } } }).seamBp).toBe(s.core.pitch.seamBp);
  });
  it("the damp reaches the odds of each ball while it lasts", () => {
    const next = (s: Red5Session) => { const n = s.events.length, r = step(step(s)); return r.events.slice(n).filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as { traceHash: string }).traceHash)[0]; };
    const damp = to(createRed5Session(trial(plan("dog"))), 72), dry = { ...damp, core: { ...damp.core, moment: { ...damp.core.moment!, over: 9 } } };
    expect(red5BallConditions(dry).seamBp).toBe(damp.core.pitch.seamBp);
    expect(next(damp)).toBeDefined();
    expect(next(damp)).not.toBe(next(dry));
  });
  it("the scuffed pitch turns more for the rest of the match, up to the limit", () => {
    const s = to(createRed5Session(trial(plan("car"))), 72), none = to(createRed5Session(trial(null)), 72);
    expect(s.core.pitch).toEqual({ ...none.core.pitch, turnBp: none.core.pitch.turnBp + 500 });
    const later = runFixtureRed5(trial(plan("car")));
    expect(later.core.pitch.turnBp).toBe(Math.min(10000, later.setup.ground.pitchPrior.turnBp + 500 + 20 * Math.floor(later.core.pitch.wearPoints / 100)));
    const pitch = { ...none.core.pitch, turnBp: 9800 };
    expect(applyRed5MomentToPlayersAndPitch({ pitch, fatigueBp: {} }, { restBp: 0, scuffBp: 500 }).pitch.turnBp).toBe(10000);
  });
  it("can give a rest, which no five-day moment has today", () => {
    const { pitch } = createRed5Session(trial(null)).core;
    expect(applyRed5MomentToPlayersAndPitch({ pitch, fatigueBp: { a: 2500, b: 400 } }, { restBp: 1000, scuffBp: 0 })).toEqual({ pitch, fatigueBp: { a: 1500, b: 0 } });
    for (const id of ["bees", "balloon", "tent", "toast", "dog", "sprinklers", "car"] as const) expect(consequenceOf(id, "RED_BALL").restBp).toBe(0);
  });
});

describe("when a five-day moment may happen", () => {
  const morning = { localSeconds: 11.5 * H };
  it("waits for the next over when a wicket has just fallen", () => {
    let s = overFrom(plan("bees", 1), morning, true);
    expect([s.core.phase, momentsOf(s).length]).toEqual(["AWAITING_BATTER", 0]);
    s = step(s);
    expect([s.core.phase, momentsOf(s).length]).toEqual(["AWAITING_BOWLER", 0]);
    s = step(s);
    for (let k = 0; k < 6; k += 1) s = dot(s);
    expect(s.core.moment).toMatchObject({ over: 2, id: "bees" });
  });
  it("never takes time on day five: the moment does not happen at all, and one that takes none still may", () => {
    for (const id of ["tent", "bees", "toast", "sprinklers", "car", "balloon"] as const) {
      const s = overFrom(plan(id, 1), { ...morning, day: 5 });
      expect([id, s.core.moment, s.core.clock.delaySecondsToday]).toEqual([id, null, 0]);
      expect(s.core.pitch.turnBp).toBe(s.setup.ground.pitchPrior.turnBp);
    }
    for (const id of ["dog", "wombat", "kangaroo", "proposal"] as const) expect(overFrom(plan(id, 1), { ...morning, day: 5 }).core.moment).toMatchObject({ id, stopped: { day: 5 } });
    for (let t = RED5_START_SECONDS; t < RED5_CLOSE; t += 60) for (const minutes of [5, 10, 11, 20, 30]) expect(applyRed5MomentStoppage({ ...createRed5Clock(), day: 5, localSeconds: t }, minutes * 60)).toBeNull();
  });
  it("never carries time into the next day, so day five starts on time after a loss late on day four", () => {
    for (let t = RED5_START_SECONDS; t < RED5_EXTENDED_CLOSE; t += 30) for (const dayLegalBalls of [300, 539, 540]) for (const minutes of [5, 10, 11, 20, 30]) {
      const before = { ...createRed5Clock(), day: 4, localSeconds: t, dayLegalBalls }, after = applyRed5MomentStoppage(before, minutes * 60);
      if (!after) continue;
      if (after.day === 5) expect(after).toEqual({ ...createRed5Clock(), day: 5 });
      else { const breaks = (t < RED5_LUNCH_START && after.localSeconds > RED5_LUNCH_START ? 2400 : 0) + (t < RED5_TEA_START && after.localSeconds > RED5_TEA_START ? 1200 : 0); expect(after.localSeconds - t).toBe(minutes * 60 + breaks); expect(after.dayLegalBalls).toBe(dayLegalBalls); }
    }
  });
  it("does not happen as the players come back from lunch, tea or stumps, whatever it costs", () => {
    for (const localSeconds of [RED5_START_SECONDS, RED5_LUNCH_END, RED5_TEA_END]) for (const seconds of [0, 300]) expect(applyRed5MomentStoppage({ ...createRed5Clock(), day: 2, localSeconds }, seconds)).toBeNull();
    for (const phase of ["RAIN", "LUNCH", "TEA", "STUMPS", "INNINGS_INTERVAL", "COMPLETE"] as const) expect(applyRed5MomentStoppage({ ...createRed5Clock(), localSeconds: 12 * H, phase }, 0)).toBeNull();
    // The over that ends at lunch.
    const s = overFrom(plan("wombat", 1), { localSeconds: RED5_LUNCH_START - 60 });
    expect([s.core.clock.localSeconds, s.core.moment]).toEqual([RED5_LUNCH_END, null]);
  });
  it("is right just before a break: it runs up to lunch and play goes on after it, or it waits until after lunch", () => {
    const at = (localSeconds: number, minutes: number, more: object = {}) => applyRed5MomentStoppage({ ...createRed5Clock(), localSeconds, ...more }, minutes * 60);
    expect(at(RED5_LUNCH_START - 1200, 20)).toMatchObject({ day: 1, localSeconds: RED5_LUNCH_END, delaySecondsToday: 1200, phase: "PLAY" });
    expect(at(RED5_LUNCH_START - 1201, 20)).toMatchObject({ localSeconds: RED5_LUNCH_START - 1 });
    expect(at(RED5_LUNCH_START - 1199, 20)).toBeNull();
    expect(at(RED5_TEA_START - 600, 10)).toMatchObject({ localSeconds: RED5_TEA_END });
    expect(at(RED5_TEA_START - 599, 10)).toBeNull();
    // Stumps: at 18:00 when the 90 overs are bowled, and at 18:30 when they are not.
    expect(at(RED5_CLOSE - 600, 10, { dayLegalBalls: 540 })).toEqual({ ...createRed5Clock(), day: 2 });
    expect(at(RED5_CLOSE - 599, 10, { dayLegalBalls: 540 })).toBeNull();
    expect(at(RED5_CLOSE - 300, 10, { dayLegalBalls: 480 })).toMatchObject({ day: 1, localSeconds: RED5_CLOSE + 300 });
    expect(at(RED5_EXTENDED_CLOSE - 600, 10, { dayLegalBalls: 480 })).toEqual({ ...createRed5Clock(), day: 2 });
    // In a match: an over that ends just before lunch with 20 minutes to lose waits, and the next over after lunch has it.
    let s = overFrom(plan("bees", 1), { localSeconds: RED5_LUNCH_START - 900 });
    expect(s.core.moment).toBeNull();
    s = { ...s, core: { ...s.core, clock: { ...s.core.clock, localSeconds: RED5_LUNCH_END } } };
    s = step(s); for (let k = 0; k < 6; k += 1) s = dot(s);
    expect(s.core.moment!.resumed.localSeconds - s.core.moment!.stopped.localSeconds).toBe(1200);
    expect(s.core.moment!.stopped.localSeconds).toBeGreaterThan(RED5_LUNCH_END);
  });
  it("still owes the day its 90 overs, and bowls them back in the extra half hour", () => {
    /** Overs bowled in a day of steady four-minute overs that loses this much. */
    const day = (minutes: number) => {
      let c = createRed5Clock(), lost = false;
      for (let over = 1; over <= 200; over += 1) {
        for (let ball = 1; ball <= 6; ball += 1) { const out = advanceRed5Clock(c, { elapsedSeconds: 40, legalBall: true, overCompleted: ball === 6, inningsLegalBalls: (over - 1) * 6 + ball, terminalResult: false }); c = out.clock; if (out.newDay) return over; }
        if (minutes && !lost && over === 20) { c = applyRed5MomentStoppage(c, minutes * 60)!; lost = true; }
      }
      throw new Error("NO_CLOSE");
    };
    expect([day(0), day(20), day(30)]).toEqual([90, 90, 90]);
  });
});

describe("the captains and the screen", () => {
  it("nobody plans with a moment still to come, and what has happened stays in the plan", () => {
    const before = to(createRed5Session(trial(plan("toast", 40))), 60, "READY"), clone = cloneRed5SessionForPlanning(before, "T", 0);
    expect(clone.setup).toMatchObject({ setupVersion: "LC_RED5_SETUP_V2", moment: { planned: null } });
    expect(before.setup).toMatchObject({ moment: { planned: { id: "toast" } } });
    const other = to(createRed5Session(trial(null)), 60, "READY");
    expect(publicRed5CaptainView(before)).toEqual(publicRed5CaptainView(other));
    const look = (liveSession: Red5Session) => simulateRed5DeclarationContinuation({ liveSession, action: "BAT_ON", rolloutIndex: 0, maxCommands: 120, continueOversBeforeReview: 30 });
    expect(look(before)).toEqual(look(other));
    const after = to(createRed5Session(trial(plan("dog"))), 72);
    expect(red5BallConditions(cloneRed5SessionForPlanning(after, "T", 0))).toEqual(red5BallConditions(after));
  });
  it("the commentary says what happened in the shared words, and the other projections still read the match", () => {
    const s = runFixtureRed5(trial(plan("toast"))), ids = s.setup.teams.map((t) => t.teamId) as [string, string];
    const input = { format: "RED_BALL" as const, events: s.events, playerNames: {}, teamNames: {}, teamIds: ids };
    const line = (feed: ReturnType<typeof projectMatchCommentary>) => feed.entries.filter((e) => e.eventType === MOMENT_EVENT_TYPE);
    const said = line(projectMatchCommentary({ ...input, momentWords: (raw) => { const m = Red5MomentEventSchema.parse(raw); return `${MOMENT_REPORT[m.id]}. ${consequenceSentence(m)}`; } }));
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ category: "CONDITIONS", text: "Burnt toast stopped play. 30 minutes lost." });
    expect(line(projectMatchCommentary(input))[0]!.text).toBe("Play stopped for a moment.");
    expect(JSON.stringify(said)).not.toMatch(/rain|weather/i);
    // It checks itself against the scorecard and throws on any difference.
    expect(() => projectRed5MatchAnalytics(s.events, projectRed5Scorecard(s))).not.toThrow();
  });
});
