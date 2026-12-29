import { describe, expect, it } from "vitest";
import { canonicalJson, type LimitedOversMomentEvent } from "@lcxxvi/contracts";
import { createT20Session, inningsResources, rehydrateT20Session, replayT20EventsFromInitial, revisedTarget, t20BallConditions, t20BallLimit, t20PlanningBalls, validateT20MatchSetup, type T20Session } from "@lcxxvi/simulation";
import { inspectT20Delivery } from "@lcxxvi/simulation/inspector";
import { captains, momentRequest, named, plan, playOut, trial } from "../helpers/t20-moments.js";
import { playOn, worldBytes, worldManifest } from "../helpers/t20-05.js";
import { BALLOON, LIGHTS } from "../ui/match-name-helpers.js";

/** ADR 052: LC_T20_MATCH_V5, the engine of a T20 match with an unusual moment that counts. */
const SLOW = 60_000;
const happened = (s: T20Session) => s.events.filter((e) => e.type === "MOMENT_OCCURRED").map((e) => e.payload as LimitedOversMomentEvent);
const after = (s: T20Session) => playOut(s, (at) => at.core.moment != null);
const before = (s: T20Session) => { const cut = s.events.findIndex((e) => e.type === "MOMENT_OCCURRED"); return { cut, core: replayT20EventsFromInitial(fresh(s), s.events.slice(0, cut)).core }; };
const fresh = (s: T20Session) => createT20Session(s.setup);
const inn = (s: Pick<T20Session, "core">, i: number) => s.core.innings[i]!.innings;
const reopened = (s: T20Session) => { const again = replayT20EventsFromInitial(fresh(s), s.events); expect(canonicalJson(again.core)).toBe(canonicalJson(s.core)); };

describe("the moment and what it does", () => {
  it("rest gives every player stamina back, once, and no more than they have lost", () => {
    const s = after(trial(3, 0, plan("bees", 0, 9))), { core } = before(s);
    expect(happened(s)).toMatchObject([{ id: "bees", innings: 0, ballLimits: [120, 120], target: null }]);
    let given = 0;
    for (const [id, bp] of Object.entries(core.fatigueBp)) { expect(s.core.fatigueBp[id]).toBe(Math.max(0, bp - 1000)); given += bp - s.core.fatigueBp[id]!; }
    expect(given).toBeGreaterThan(0);
    reopened(playOut(s));
  }, SLOW);
  it("a damp ball gets less from the pitch for three overs of that innings, and the pitch is as it was", () => {
    const s = after(trial(3, 0, plan("sprinklers", 0, 6))), { core } = before(s), m = s.core.moment!;
    expect(s.core.pitch).toEqual(core.pitch);
    let at = s, damp = 0;
    while (at.core.activeInningsIndex === 0 && !inn(at, 0).complete) {
      const wet = inn(at, 0).legalBalls < (m.over + 3) * 6, { seamBp, turnBp } = at.core.pitch;
      expect(t20BallConditions(at)).toEqual(wet ? { seamBp: Math.max(0, seamBp - 1500), turnBp: Math.max(0, turnBp - 1500) } : { seamBp, turnBp });
      damp += wet ? 1 : 0;
      const n = at.revision; at = playOut(at, (x) => x.revision > n);
    }
    expect(damp).toBeGreaterThanOrEqual(18);
    const end = playOut(at); expect(t20BallConditions(end)).toEqual({ seamBp: end.core.pitch.seamBp, turnBp: end.core.pitch.turnBp });
    // The inspector works a damp ball out again as the match did.
    const ball = end.events.find((e) => e.type === "DELIVERY_RECORDED" && e.sequence > s.events.at(-1)!.sequence)!;
    expect(() => inspectT20Delivery(end, ball.sequence)).not.toThrow();
  }, SLOW);
  it("the lost driver leaves a little more turn, for both sides", () => {
    const s = after(trial(3, 0, plan("car", 0, 9))), { core } = before(s);
    expect(s.core.pitch).toEqual({ ...core.pitch, turnBp: core.pitch.turnBp + 500 });
  }, SLOW);
  it("the harmless ones change nothing but the record", () => {
    const with_ = playOut(trial(3, 0, plan("wombat", 0, 9))), without = playOut(trial(3, 0, null));
    expect(happened(with_)).toHaveLength(1);
    expect(with_.events.filter((e) => e.type !== "MOMENT_OCCURRED").map((e) => canonicalJson(e.payload))).toEqual(without.events.map((e) => canonicalJson(e.payload)));
    expect(with_.core.result).toEqual(without.core.result);
  }, SLOW);
});

describe("an over lost", () => {
  it("in the first innings is lost by both sides, and the target is one more than the score", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 8; i += 1) {
      const s = playOut(trial(i, 0, plan("toast", 0, 8)));
      expect(happened(s)).toMatchObject([{ ballLimits: [114, 114], target: null }]);
      const [a, b] = [inn(s, 0), inn(s, 1)];
      expect(b.targetToWin).toBe(a.runs + 1);
      for (const x of [a, b]) { expect(x.legalBalls).toBeLessThanOrEqual(114); if (x.wickets < 10 && !(x.targetToWin && x.runs >= x.targetToWin)) expect(x.legalBalls).toBe(114); }
      const r = s.core.result!; seen.add(r.completionReason);
      expect(r.winnerTeamId).toBe(b.runs > a.runs ? b.battingTeamId : b.runs < a.runs ? a.battingTeamId : null);
      if (r.marginType === "RUNS") expect(r.marginRuns).toBe(a.runs - b.runs);
      reopened(s);
    }
    expect(seen.size).toBeGreaterThan(1);
  }, 120_000);
  it("in a chase is lost by the chasing side only, and the rain table sets the target", () => {
    let revised = 0;
    for (let i = 0; i < 8; i += 1) {
      const s = playOut(trial(i, 0, plan("lights", 1, 8))), [m] = happened(s);
      if (!m) continue;
      revised += 1;
      const b = before(s).core.innings[1]!.innings, first = inningsResources("T20", 120, []), second = inningsResources("T20", 120, [{ ballsBowled: b.legalBalls, wicketsLost: b.wickets, ballsLost: 6 }]);
      expect(m).toMatchObject({ ballLimits: [120, 114], target: { before: inn(s, 0).runs + 1, after: revisedTarget("T20", inn(s, 0).runs, first, second) } });
      expect(m.target!.after).toBeLessThanOrEqual(m.target!.before);
      const end = inn(s, 1), r = s.core.result!;
      expect(end.targetToWin).toBe(m.target!.after); expect(end.legalBalls).toBeLessThanOrEqual(114);
      expect(r.kind === "TIE" ? null : r.winnerTeamId).toBe(end.runs >= m.target!.after ? end.battingTeamId : end.runs === m.target!.after - 1 ? null : end.bowlingTeamId);
      if (r.marginType === "RUNS") expect(r.marginRuns).toBe(m.target!.after - 1 - end.runs);
      reopened(s);
    }
    expect(revised).toBeGreaterThan(4);
  }, 120_000);
  it("moves the captain's plan on by one over, after the powerplay", () => {
    const s = after(trial(3, 0, plan("toast", 0, 8)));
    expect([t20BallLimit(s, 0), t20BallLimit(s, 1), t20PlanningBalls(s)]).toEqual([114, 114, inn(s, 0).legalBalls + 6]);
    const early = after(trial(3, 0, plan("toast", 0, 3)));
    expect(t20PlanningBalls(early)).toBe(inn(early, 0).legalBalls);
  }, SLOW);
});

describe("when it may happen", () => {
  it("is straight after an over, never in the last two of a chase nor with 12 or fewer to win, and not at all if none is left", () => {
    let none = 0, late = 0;
    for (const over of [16, 17]) for (let i = 0; i < 7; i += 1) {
      const s = playOut(trial(i, 1, plan("toast", 1, over))), [m] = happened(s);
      if (!m) { none += 1; expect(s.core.moment).toBeNull(); expect(t20BallLimit(s, 1)).toBe(120); continue; }
      late += 1;
      const at = before(s), b = at.core.innings[1]!.innings;
      expect(s.events[at.cut - 1]!.type).toBe("OVER_COMPLETED");
      expect(114 - b.legalBalls).toBeGreaterThan(12); expect(m.target!.after - b.runs).toBeGreaterThan(12);
    }
    expect(none).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(0);
  }, 180_000);
  it("waits for a new batter: the next over instead", () => {
    let waited = 0;
    for (let i = 0; i < 30 && waited < 2; i += 1) { const s = after(trial(i, 2, plan("bees", 0, 7))), [m] = happened(s); if (m && m.over > 7) waited += 1; }
    expect(waited).toBe(2);
  }, 120_000);
});

describe("the set-up decides, and nothing else", () => {
  it("a real match name brings its own moment, and any other entry is refused", () => {
    for (const [token, id] of [[BALLOON, "balloon"], [LIGHTS, "lights"]] as const) {
      const s = after(named(3, `match-${token}`));
      expect(s.executionManifest.engine).toBe("LC_T20_MATCH_V5"); expect(s.setup.setupVersion).toBe("LC_T20_SETUP_V5");
      expect(happened(s)).toMatchObject([{ id }]);
    }
    const good = momentRequest(3, 0, `match-${BALLOON}`), refused = (moment: unknown) => expect(() => validateT20MatchSetup({ ...good, moment }, worldBytes, worldManifest)).toThrow();
    refused({ ...good.moment, planned: null });
    refused({ ...good.moment, planned: { ...good.moment.planned, over: 5 } });
    refused({ ...good.moment, planned: plan("toast", 0, 4) });
    refused({ ...good.moment, planned: { ...good.moment.planned, consequence: { ...good.moment.planned!.consequence, restBp: 5000 } } });
    refused({ ...good.moment, exempt: "GUIDED_FIRST_MATCH" });
    refused(undefined);
    expect(() => validateT20MatchSetup({ ...good, setupVersion: "LC_T20_SETUP_V4" }, worldBytes, worldManifest)).toThrow();
    expect(validateT20MatchSetup({ ...good, moment: { ...good.moment, exempt: "GUIDED_FIRST_MATCH", planned: null } }, worldBytes, worldManifest)).toMatchObject({ moment: { planned: null } });
  }, SLOW);
  it("the same name and choices give the same match, and a save opens again", () => {
    const [a, b] = [0, 1].map(() => playOut(named(3, `match-${LIGHTS}`)));
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(canonicalJson(rehydrateT20Session(structuredClone(a), worldBytes, worldManifest))).toBe(canonicalJson(a));
  }, SLOW);
  it("a save with the moment left out, moved or changed is refused, and so is a trial's", () => {
    const s = playOut(named(3, `match-${LIGHTS}`), (at) => at.core.moment != null && inn(at, 0).legalBalls % 6 === 3), at = s.events.findIndex((e) => e.type === "MOMENT_OCCURRED");
    const opens = (x: T20Session) => expect(() => rehydrateT20Session(x, worldBytes, worldManifest));
    opens(structuredClone(s)).not.toThrow();
    const changed = structuredClone(s); (changed.events[at]!.payload as { ballLimits: number[] }).ballLimits = [120, 114]; opens(changed).toThrow();
    const without = structuredClone(s); without.events.splice(at, 1); opens(without).toThrow();
    expect(() => replayT20EventsFromInitial(fresh(s), s.events.filter((_, i) => i !== at))).toThrow();
    const setup = structuredClone(s) as unknown as { setup: { moment: { planned: { over: number } } } }; setup.setup.moment.planned.over = 5; opens(setup as unknown as T20Session).toThrow();
    opens(structuredClone(playOut(trial(3, 0, plan("bees", 0, 4))))).toThrow();
  }, SLOW);
  it("choices still count: another captain plays another match with the same moment", () => {
    const token = `match-${BALLOON}`, a = playOut(named(3, token)), b = playOn(named(3, token), (s, t) => (t === s.setup.teams[0].teamId ? null : captains(s, t)), () => false);
    expect(a.lastEventHash).not.toBe(b.lastEventHash);
    expect(happened(a).map((m) => m.id)).toEqual(happened(b).map((m) => m.id));
  }, SLOW);
});
