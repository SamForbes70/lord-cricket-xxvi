import { describe, expect, it } from "vitest";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY } from "@lcxxvi/simulation";
import {
  ballOutcome, ballRolls, ballSet, ballWorth, BALL_PACK, bowlerChoice, callsOf, comesOutPercent, expectationBp, heldTo, lengthChances, moveFor, naturalWay, possibleBalls, readChances, readiness, signatureBall, termsFor,
  type BallKind, type BowlerRatings, type BowlingStyle, type ChoiceView, type SeenBall,
} from "@lcxxvi/data/balls";
import { seededCase } from "../../scripts/tactical-directives/td-game.js";
import { releaseSetupFor } from "../../scripts/stage-c/t2004/t2004-release.js";
import { playPaceMatch } from "../../scripts/step13/pace/pace-game.js";
import { paceComponents as paceComponentsOf } from "../../scripts/step13/pace/pace-model.js";
import { ballHook, type BallProbe, type Caller } from "../../scripts/step13/balls/ball-game.js";
import { HALEN, playHalenArm, setupWithHalen } from "../../scripts/step13/balls/ball-measure.js";
import { packFrom, SPEED_MODEL } from "../../scripts/step13/balls/ball-values.js";

const p = packFrom(), STYLES: readonly BowlingStyle[] = ["FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST"];
const bowler = (style: BowlingStyle, r = 66, playerId = "b1"): BowlerRatings => ({ playerId, style, control: r, movement: r, variation: r });
const view = (style: BowlingStyle, seen: readonly SeenBall[] = [], legalBalls = 12, r = 66, playerId = "b1"): ChoiceView => ({
  situation: { bowler: bowler(style, r, playerId), batHand: "R", batter: null, ballsFaced: 10, aggression: 2, lowerOrder: false, at: { legalBalls, seamBp: 5000, turnBp: 5000 }, seen }, repeatedBp: { YORKER: 0, FULL: 0, GOOD: 0, SHORT: 0 } });
const setup = () => releaseSetupFor(seededCase(3, 250));
const play = (caller: Caller | null, more: Partial<Parameters<typeof playPaceMatch>[0]> = {}, probe?: BallProbe, second: Caller | null = caller) => {
  const s = setup(), [a, b] = s.teams.map((t) => t.teamId) as [string, string];
  const trial = caller ? ballHook({ pack: p, callers: { [a]: caller, [b]: second! }, ...(probe ? { probe } : {}) }) : null;
  return { ...playPaceMatch({ setup: s, model: SPEED_MODEL, captains: { [a]: { kind: "PACE" }, [b]: { kind: "PACE" } }, ...(trial ? { balls: trial.hook } : {}), ...more }), log: trial?.log };
};

describe("who has which ball", () => {
  it("gives every style its stock ball first, 2 to 5 balls, only from its own list, and every pace bowler the natural swing", () => {
    for (const style of STYLES) for (const r of [35, 49, 50, 64, 65, 90]) for (let i = 0; i < 12; i += 1) {
      const b = bowler(style, r, `p${i}`), kinds = ballSet(p, b).map((x) => x.kind), pace = style === "FAST" || style === "MEDIUM";
      expect(kinds[0]).toBe(pace ? "STRAIGHT" : "BREAK");
      expect(kinds.length).toBe(1 + (r < 50 ? 1 : r < 65 ? 2 : 3) + (pace ? 1 : 0));
      expect(new Set(kinds).size).toBe(kinds.length);
      for (const k of kinds) expect(possibleBalls(style)).toContain(k);
      if (pace) expect(kinds).toContain(naturalWay(b.playerId) === "AWAY" ? "OUTSWINGER" : "INSWINGER");
      expect(kinds.slice(1)).toContain(signatureBall(ballSet(p, b)));
    }
  });
  it("gives only pace bowlers yorkers, and a bouncer only at short length", () => {
    for (const kind of Object.keys(p.kinds) as BallKind[]) {
      if (possibleBalls("OFF_SPIN").includes(kind) || possibleBalls("LEG_SPIN").includes(kind)) expect(p.kinds[kind].aims).not.toContain("YORKER");
    }
    expect(p.kinds.BOUNCER.aims).toEqual(["SHORT"]);
  });
  it("turns the ball the right way for each hand", () => {
    expect([moveFor(p, "FAST", "OUTSWINGER", "R"), moveFor(p, "FAST", "OUTSWINGER", "L")]).toEqual(["AWAY", "IN"]);
    expect([moveFor(p, "OFF_SPIN", "BREAK", "R"), moveFor(p, "OFF_SPIN", "CARROM", "R"), moveFor(p, "OFF_SPIN", "BREAK", "L")]).toEqual(["IN", "AWAY", "AWAY"]);
    expect([moveFor(p, "LEG_SPIN", "BREAK", "R"), moveFor(p, "LEG_SPIN", "WRONG_UN", "R")]).toEqual(["AWAY", "IN"]);
    expect([moveFor(p, "SLOW_LEFT_ARM", "BREAK", "R"), moveFor(p, "LEFT_ARM_WRIST", "BREAK", "R")]).toEqual(["AWAY", "IN"]);
    expect(moveFor(p, "FAST", "BOUNCER", "R")).toBeNull();
  });
});

describe("reading the ball", () => {
  const outs: SeenBall[] = Array.from({ length: 6 }, () => ({ kind: "OUTSWINGER", length: "GOOD" }));
  const ready = (kind: BallKind, seen: readonly SeenBall[], timing = 60, ballsFaced = 10, variation = 60) =>
    readiness(p, { style: "FAST", kind, length: "GOOD", seen, variation, ballsFaced, batter: { timing, defence: timing, against: timing } });
  it("makes a repeat easier and a surprise harder", () => {
    expect(expectationBp(p, "FAST", "OUTSWINGER", "GOOD", outs)).toBeGreaterThan(expectationBp(p, "FAST", "OUTSWINGER", "GOOD", []));
    expect(ready("OUTSWINGER", outs)).toBeGreaterThan(ready("OUTSWINGER", []));
    const mixed: SeenBall[] = outs.map((b, i) => (i % 3 === 2 ? { ...b, kind: "IN_SEAMER" } : b));
    expect(ready("IN_SEAMER", outs)).toBeLessThan(ready("IN_SEAMER", mixed));
    expect(ready("IN_SEAMER", outs)).toBeLessThan(ready("OUTSWINGER", outs));
  });
  it("helps a better and a settled batter, and hurts against more variation", () => {
    expect(ready("SLOWER", [], 80)).toBeGreaterThan(ready("SLOWER", [], 50));
    expect(ready("SLOWER", [], 60, 25)).toBeGreaterThan(ready("SLOWER", [], 60, 0));
    expect(ready("SLOWER", [], 60, 10, 80)).toBeLessThan(ready("SLOWER", [], 60, 10, 50));
  });
  it("does not charge a repeated yorker or short ball for its length twice", () => {
    const yorkers: SeenBall[] = Array.from({ length: 6 }, () => ({ kind: "INSWINGER", length: "YORKER" }));
    expect(expectationBp(p, "FAST", "STRAIGHT", "YORKER", yorkers)).toBeLessThanOrEqual(expectationBp(p, "FAST", "STRAIGHT", "YORKER", []));
  });
  it("keeps every chance inside its limits", () => {
    for (let r = -20000; r <= 30000; r += 500) {
      const c = readChances(p, r);
      for (const x of [c.fooled, c.picked]) { expect(x).toBeGreaterThanOrEqual(100 * p.read.least); expect(x).toBeLessThanOrEqual(100 * p.read.most); expect(Number.isInteger(x)).toBe(true); }
      expect(c.fooled + c.picked).toBeLessThanOrEqual(10000);
    }
    expect(comesOutPercent(p, "WRONG_UN", 0, 40)).toBe(p.comesOut.least);
    expect(comesOutPercent(p, "STRAIGHT", 0, 0)).toBe(100);
  });
  it("spreads the hash rolls evenly", () => {
    const rolls = Array.from({ length: 4000 }, (_, i) => ballRolls({ matchId: "m1", attemptOrdinal: i, bowlerId: "b1" }));
    for (const key of ["comesOut", "read"] as const) expect(Math.abs(rolls.filter((r) => r[key] < 2500).length / 4000 - 0.25)).toBeLessThan(0.03);
  });
});

describe("what tuning added", () => {
  const at = (style: BowlingStyle, seen: readonly SeenBall[], more: Partial<ChoiceView["situation"]> = {}) => ({ ...view(style, seen).situation, ...more });
  const of = (kind: BallKind, length: SeenBall["length"], n: number): SeenBall[] => Array.from({ length: n }, () => ({ kind, length }));
  const terms = (style: BowlingStyle, kind: BallKind, length: SeenBall["length"], seen: readonly SeenBall[], more = {}) => termsFor(p, at(style, seen, more), kind, length, true, "AS_IT_CAME");
  it("gives a rare ball its surprise only until it has been shown", () => {
    for (const [style, kind] of [["LEG_SPIN", "WRONG_UN"], ["LEG_SPIN", "FLIPPER"], ["OFF_SPIN", "CARROM"]] as const) {
      const fresh = terms(style, kind, "GOOD", of("BREAK", "GOOD", 6)), once = terms(style, kind, "GOOD", [...of("BREAK", "GOOD", 5), ...of(kind, "GOOD", 1)]), shown = terms(style, kind, "GOOD", [...of("BREAK", "GOOD", 4), ...of(kind, "GOOD", 2)]);
      expect(fresh.contact.MISS).toBeGreaterThan(once.contact.MISS); expect(once.contact.MISS).toBeGreaterThan(shown.contact.MISS);
    }
  });
  it("makes a second bouncer, a second yorker and a fourth straight ball easier to hit away", () => {
    expect(terms("FAST", "BOUNCER", "SHORT", of("BOUNCER", "SHORT", 1)).runs["4"]).toBeGreaterThan(terms("FAST", "BOUNCER", "SHORT", of("STRAIGHT", "SHORT", 1)).runs["4"]);
    expect(terms("FAST", "STRAIGHT", "YORKER", of("OUTSWINGER", "YORKER", 1)).runs["4"]).toBeGreaterThan(terms("FAST", "STRAIGHT", "YORKER", of("OUTSWINGER", "GOOD", 1)).runs["4"]);
    expect(terms("OFF_SPIN", "BREAK", "SHORT", of("BREAK", "SHORT", 1)).runs["4"]).toBeGreaterThan(terms("OFF_SPIN", "BREAK", "SHORT", of("BREAK", "GOOD", 1)).runs["4"]);
    expect(terms("FAST", "STRAIGHT", "GOOD", of("STRAIGHT", "GOOD", 3)).runs["4"]).toBeGreaterThan(terms("FAST", "STRAIGHT", "GOOD", of("STRAIGHT", "GOOD", 2)).runs["4"]);
  });
  it("rewards the first short ball for a while, a straight one to the tail, and swing only while the ball is new", () => {
    expect(terms("FAST", "STRAIGHT", "SHORT", of("STRAIGHT", "GOOD", 6)).runs["0"]).toBeGreaterThan(terms("FAST", "STRAIGHT", "SHORT", of("STRAIGHT", "GOOD", 5)).runs["0"]);
    expect(terms("FAST", "STRAIGHT", "GOOD", [], { lowerOrder: true }).dismissal.BOWLED).toBeGreaterThan(terms("FAST", "STRAIGHT", "GOOD", []).dismissal.BOWLED);
    const when = (legalBalls: number) => terms("FAST", "OUTSWINGER", "GOOD", [], { at: { legalBalls, seamBp: 5000, turnBp: 5000 } }).contact.EDGE;
    expect(when(0)).toBeGreaterThan(when(30)); expect(when(30)).toBeGreaterThan(when(80));
  });
});

describe("choosing", () => {
  it("is the same every time, always from the bowler's set, and varies over a spell", () => {
    for (const style of STYLES) {
      const calls = callsOf(p, ballSet(p, bowler(style))), used = new Set<string>();
      for (let i = 0; i < 60; i += 1) {
        const facts = { matchId: "m1", attemptOrdinal: i, bowlerId: "b1" }, a = bowlerChoice(p, view(style), facts);
        expect(bowlerChoice(p, view(style), facts)).toEqual(a);
        expect(calls).toContainEqual(a.call);
        used.add(`${a.call.kind} ${a.call.length}`);
      }
      expect(used.size).toBeGreaterThan(1);
    }
  });
  it("thinks less of a ball the batter has just seen many times", () => {
    const seen: SeenBall[] = Array.from({ length: 6 }, () => ({ kind: "OUTSWINGER", length: "GOOD" })), call = { kind: "OUTSWINGER", length: "GOOD" } as const;
    expect(ballWorth(p, view("FAST", seen), call, 66)).toBeLessThan(ballWorth(p, view("FAST"), call, 66));
  });
  it("shares out every ball's length", () => {
    for (const length of ["YORKER", "FULL", "GOOD", "SHORT"] as const) for (const control of [30, 60, 90])
      expect(Math.abs(Object.values(lengthChances(p, { kind: "STRAIGHT", length }, control)).reduce((a, b) => a + b, 0) - 10000)).toBeLessThanOrEqual(1);
  });
});

describe("the limit", () => {
  it("holds any total to 7,000 either way", () => {
    for (const present of [-11000, -7000, 0, 3000, 6955, 7000]) for (const ball of [-9000, -100, 0, 100, 9000]) expect(Math.abs(present + heldTo(7000, present, ball))).toBeLessThanOrEqual(7000);
    expect(heldTo(7000, 1000, 500)).toBe(500);
  });
});

describe("in a match", () => {
  it("leaves calibrated-t20-04 and the draws alone", () => {
    expect(Object.keys(DELIVERY_DRAW_REGISTRY)).toHaveLength(11);
    // ADR 051: calibrated-t20-05 itself is registered now, unreleased. The trial's own candidate still is not.
    expect(Object.keys(MODEL_REGISTRY).filter((id) => id.includes("t20-05"))).toEqual(["calibrated-t20-05"]);
    expect(MODEL_REGISTRY["calibrated-t20-05"].unreleased).toBe(true);
    expect(BALL_PACK.boundBp).toBe(7000);
  });
  it("changes nothing when it is off, and the hook with nothing to add plays the speed model ball for ball", () => {
    const off = play(null), s = setup(), ids = s.teams.map((t) => t.teamId);
    const empty = playPaceMatch({ setup: s, model: SPEED_MODEL, captains: Object.fromEntries(ids.map((id) => [id, { kind: "PACE" }])), balls: (m, tools) => ({ length: m.plannedLength, speedShift: 0, after: () => undefined,
      components: (model, ball) => { expect(ball.intendedLength).toBe(tools.ball.intendedLength); return paceComponentsOf(model!, ball); } }) });
    expect(empty.rows).toEqual(off.rows);
    expect(empty.session.core).toEqual(off.session.core);
  }, 60000);
  it("plays the same both ways of committing, and the same again", () => {
    const fast = play({ kind: "BOWLER" }), engine = play({ kind: "BOWLER" }, { commit: "engine" });
    expect(engine.rows).toEqual(fast.rows);
    expect(engine.log!.rows).toEqual(fast.log!.rows);
    expect(engine.session.core.result).toEqual(fast.session.core.result);
    expect(engine.session.core.innings).toEqual(fast.session.core.innings);
    expect(play({ kind: "BOWLER" }).rows).toEqual(fast.rows);
    expect(Math.abs(fast.log!.largest.bp)).toBeLessThanOrEqual(7000);
    expect(fast.log!.rows).toHaveLength(fast.rows.length);
  }, 120000);
  it("plays an untouched user side as a computer side", () => {
    expect(play({ kind: "USER" }, {}, undefined, { kind: "BOWLER" }).rows).toEqual(play({ kind: "BOWLER" }).rows);
  }, 60000);
  it("tells the chooser no rating of the batter and no plan for this ball, and the hook's answer does not depend on how balls come out", () => {
    let balls = 0;
    play({ kind: "BOWLER" }, {}, (x) => {
      balls += 1;
      expect(x.view.situation.batter).toBeNull();
      const earlier = x.history.filter((r) => r.striker === x.moment.striker.playerId);
      if (balls === 1) { expect(earlier).toHaveLength(0); expect(x.view.situation.aggression).toBe(2); }
      // Only balls already bowled, by this bowler in this innings.
      expect(x.history.every((r) => r.bowler === x.bowler.playerId && r.inn === x.moment.inn && r.legalBalls <= x.moment.legalBalls)).toBe(true);
      // The rolls are not part of the view, so changing what they would be cannot change the choice.
      const text = JSON.stringify(x.view);
      expect(text).not.toContain(x.moment.setup.matchId);
      expect(text).not.toContain(String((x.tools.request as { seed: unknown }).seed));
    });
    expect(balls).toBeGreaterThan(150);
  }, 60000);
  it("gives the captains, the batter's plan and the chooser no sight of how a ball will come out or be read (B13)", () => {
    const s = setup(), ids = s.teams.map((t) => t.teamId);
    let differed = 0;
    /** Every decision in order, with the movement and read answers of ball `changed` drawn afresh. */
    const decisions = (changed: number) => {
      let last: Parameters<BallProbe>[0] | null = null;
      const { hook } = ballHook({ pack: p, callers: Object.fromEntries(ids.map((id) => [id, { kind: "BOWLER" }])), probe: (x) => { last = x; } }), made: string[] = [];
      playPaceMatch({ setup: s, model: SPEED_MODEL, captains: Object.fromEntries(ids.map((id) => [id, { kind: "PACE" }])), balls: (m, tools) => {
        const r = hook(m, tools), x = last!, call = x.choiceOf(), n = made.length;
        made.push(JSON.stringify([m.inn, m.over, m.legalBalls, m.bowler.playerId, m.striker.playerId, m.aggression, m.plannedLength, tools.ball.line, tools.ball.effort, call]));
        return n === changed ? { ...r, components: (model, ball) => {
          const other = x.componentsOf(call, ball, { salt: "another" });
          if (JSON.stringify(other) !== JSON.stringify(r.components(model, ball))) differed += 1;
          return other;
        } } : r;
      } });
      return made;
    };
    const plain = decisions(-1);
    for (const changed of [5, 20, 41, 60, 77, 98]) {
      const other = decisions(changed);
      expect(other.slice(0, changed + 1)).toEqual(plain.slice(0, changed + 1));
    }
    // The change was a real one: those balls were bowled with other terms.
    expect(differed).toBeGreaterThan(2);
  }, 120000);
  it("picks Halen Orinmere at 160 for his own side only, with a full eleven", () => {
    const raw = Array.from({ length: 100 }, (_, i) => seededCase(i, 250)).find((r) => JSON.stringify(r).includes(HALEN.teamId))!;
    const usual = releaseSetupFor(raw), picked = setupWithHalen(raw);
    for (const [i, t] of picked.teams.entries()) {
      const before = usual.teams[i]!.playerIds, came = t.playerIds.filter((id) => !before.includes(id));
      expect(t.playerIds).toHaveLength(11);
      expect(came).toEqual(t.teamId === HALEN.teamId ? [HALEN.playerId] : []);
    }
    const fast = playHalenArm("halen-160", p, SPEED_MODEL, raw)!, ordinary = playHalenArm("halen-ordinary", p, SPEED_MODEL, raw)!;
    expect(fast.match.spell!.balls).toBeGreaterThan(0);
    expect(ordinary.match.spell!.fastOvers).toBe(0);
    expect(Math.abs(fast.balls.largest.bp)).toBeLessThanOrEqual(7000);
  }, 60000);
  it("a bouncer that is not short, a full toss and a ball that did nothing are faced as straight", () => {
    const s = { ...view("FAST").situation, batter: { timing: 60, defence: 60, against: 60 } };
    for (let i = 0; i < 50; i += 1) {
      const o = ballOutcome(p, s, { kind: "BOUNCER", length: "SHORT" }, 66, { matchId: "m", attemptOrdinal: i, bowlerId: "b1" });
      for (const l of ["YORKER", "FULL", "GOOD", "FULL_TOSS"] as const) expect(o.byLength[l].facing).toBe("STRAIGHT");
      expect(o.byLength.SHORT.facing).toBe(o.cameOut ? "BOUNCER" : "STRAIGHT");
      expect(o.byLength.FULL_TOSS.read).toBe("AS_IT_CAME");
    }
  });
});
