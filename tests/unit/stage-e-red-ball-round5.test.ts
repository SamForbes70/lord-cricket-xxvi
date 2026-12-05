import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MODEL_REGISTRY } from "@lcxxvi/simulation";
import { componentsForSubPhase, matchRecord, modelChoice, playMatch, setupFor, SUB_PHASES } from "../../scripts/stage-e/e1-red-game.js";
import { buildE2Candidate, type E2Params } from "../../scripts/stage-e/e2-candidate.js";
import { E2_OBJECTIVE_TERMS } from "../../scripts/stage-e/e2-fit.js";
import { assertMeasurementRepeats } from "../../scripts/stage-e/e5-analyse.js";
import { buildE5Candidate, catchDeltaBp, E5_CANDIDATE_MODEL_ID, g0Params, type E5Params } from "../../scripts/stage-e/e5-candidate.js";
import {
  allTargetsWithin, chooseE5, E5_CHOSEN_CANDIDATE, E5_EARLIER_ROUND_REPEATS, E5_FIT_DRIVER, E5_FIT_REPEATS, E5_MEASUREMENT_REPEATS,
  E5_OBJECTIVE_TERMS, E5_SMOKE_REPEAT, E5_STEP_TARGETS, nextParams, objective, stepBase, type E5Fitted,
} from "../../scripts/stage-e/e5-fit.js";
import type { Metrics } from "../../scripts/stage-e/red-ball-metrics.js";

/** Stage E slice E5 (research only): the refit candidate, the innings-keyed harness lookup, the seeds and the fitting rule. */
const f6 = JSON.parse(readFileSync("docs/pavilion/stage-e/fit-e2/f6-params.json", "utf8")) as E2Params;
const CASE = { caseId: "e5-test", seed: "e5-test-seed-0001", teamIds: ["team-03", "team-04"], groundId: "ground-03" };
const real: Metrics = { "inn1.wicketsPer10Overs": 0.887, "inn1.runRate": 3.297, "inn4.wicketsPer10Overs": 1.149, "inn4.runRate": 3.045 };
const game = (w1: number, r1: number, w4: number, r4: number): Metrics => ({ "inn1.wicketsPer10Overs": w1, "inn1.runRate": r1, "inn4.wicketsPer10Overs": w4, "inn4.runRate": r4 });
const fittedRow = (params: E5Params, metrics: Metrics, fitJ: number): E5Fitted => ({ params, metrics, fitJ });

describe("Stage E E5 refit candidate and fitting rule", () => {
  it("uses only fresh seeds: no fitting, measurement or smoke repeat was played by an earlier round", () => {
    expect(E5_EARLIER_ROUND_REPEATS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 21, 22, 23, 30, 31, 32, 33, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 90, 95]);
    const fresh = [...E5_FIT_REPEATS, ...E5_MEASUREMENT_REPEATS, E5_SMOKE_REPEAT];
    for (const r of fresh) expect(E5_EARLIER_ROUND_REPEATS).not.toContain(r);
    expect(new Set(fresh).size).toBe(fresh.length);
    expect(E5_FIT_REPEATS).toEqual([50, 51, 52, 53]);
    expect(E5_MEASUREMENT_REPEATS).toEqual([60, 61, 62, 63, 64, 65, 66, 67, 68, 69]);
    expect(E5_FIT_DRIVER).toBe("captain-v4:p5");
    expect(() => assertMeasurementRepeats([60, 69], "ok")).not.toThrow();
    expect(() => assertMeasurementRepeats([40, 41], "x")).toThrow("SEED_NOT_FRESH");
    expect(() => assertMeasurementRepeats([50, 51], "x")).toThrow("NOT_A_MEASUREMENT_REPEAT");
    expect(() => assertMeasurementRepeats(undefined, "x")).toThrow("NO_REPEATS");
    expect(E5_CHOSEN_CANDIDATE === null || /^g[0-6]$/.test(E5_CHOSEN_CANDIDATE)).toBe(true);
  });

  it("g0 is f6: with every innings term 0 each innings sees f6's values, and a pack without innings keys reads as before", () => {
    const g0 = g0Params(f6);
    expect(g0.innings).toEqual({ I1: { wicket: 0, scoring: 0 }, I4: { wicket: 0, scoring: 0 } });
    const a = buildE5Candidate(g0).components, b = buildE2Candidate(f6).components;
    for (const sub of SUB_PHASES) {
      for (const n of [1, 2, 3, 4]) {
        expect(componentsForSubPhase(a, sub, n)).toEqual(componentsForSubPhase(b, sub));
        expect(componentsForSubPhase(b, sub, n)).toEqual(componentsForSubPhase(b, sub));
      }
    }
  });

  it("puts the wicket and scoring terms in innings 1 and 4 only, in every sub-phase", () => {
    const p = { ...g0Params(f6), candidate: "t", innings: { I1: { wicket: -700, scoring: 1400 }, I4: { wicket: 1600, scoring: -800 } } };
    const c = buildE5Candidate(p);
    expect(c.modelId).toBe(E5_CANDIDATE_MODEL_ID);
    expect(catchDeltaBp(0)).toBe(0);
    expect(catchDeltaBp(1600)).toBe(Math.round(2400 * (Math.exp(0.16) - 1)));
    const at = (sub: (typeof SUB_PHASES)[number], n: number) => componentsForSubPhase(c.components, sub, n).delivery!;
    const late4 = at("RED_LATE", 4);
    expect(late4.dismissalPhaseBp!.RED_BALL).toEqual({ BOWLED: f6.dismissalBowled.LATE + 1600, LBW: f6.dismissalLbw.LATE + 1600 });
    expect(late4.catchOpportunityPhaseBp!.RED_BALL).toEqual({ AERIAL: f6.catchPhase.LATE + catchDeltaBp(1600), EDGE: f6.catchPhase.LATE + catchDeltaBp(1600) });
    expect(late4.runsPhaseBp!.RED_BALL).toEqual({ GROUND: { "1": f6.runsGround1.LATE - 800, "2": f6.runsGround23.LATE - 800, "3": f6.runsGround23.LATE - 800, "4": f6.runsGround4.LATE - 800 } });
    expect(at("RED_EARLY", 1).dismissalPhaseBp!.RED_BALL).toEqual({ BOWLED: f6.dismissalBowled.EARLY - 700, LBW: f6.dismissalLbw.EARLY - 700 });
    expect(at("RED_EARLY", 1).runsPhaseBp!.RED_BALL!.GROUND!["1"]).toBe(f6.runsGround1.EARLY + 1400);
    const f6c = buildE2Candidate(f6).components;
    for (const n of [2, 3]) for (const sub of SUB_PHASES) expect(componentsForSubPhase(c.components, sub, n)).toEqual(componentsForSubPhase(f6c, sub));
    expect(Object.keys(MODEL_REGISTRY)).not.toContain(E5_CANDIDATE_MODEL_ID);
  });

  it("scores J5 on E2's 29 terms plus wickets and run rate of each innings", () => {
    expect(E5_OBJECTIVE_TERMS.length).toBe(E2_OBJECTIVE_TERMS.length + 8);
    const m: Metrics = {};
    for (const [id] of E5_OBJECTIVE_TERMS) m[id] = 1;
    expect(objective(m, m).J).toBe(0);
    expect(objective(m, { ...m, "inn4.wicketsPer10Overs": 1.049 }).J).toBeCloseTo(1, 3);
  });

  it("steps each innings value toward its own target from the best candidate, halving after a failed step", () => {
    const g0 = g0Params(f6);
    const g1 = nextParams(real, [fittedRow(g0, game(0.948, 3.08, 0.982, 3.166), 50)], "g1");
    expect(g1.candidate).toBe("g1");
    expect(g1.innings.I1.wicket).toBe(Math.round((10000 * Math.log(0.887 / 0.948)) / 100) * 100);
    expect(g1.innings.I1.scoring).toBeGreaterThan(0);
    expect(g1.innings.I4.wicket).toBeGreaterThan(0);
    expect(g1.innings.I4.scoring).toBeLessThan(0);
    const worse = fittedRow(g1, game(0.85, 3.4, 1.25, 2.9), 80);
    const h = [fittedRow(g0, game(0.948, 3.08, 0.982, 3.166), 50), worse];
    expect(stepBase(h)).toMatchObject({ factor: 0.5 });
    expect(stepBase(h).base.params.candidate).toBe("g0");
    const g2 = nextParams(real, h, "g2");
    // The secant over g0 and g1 is used: g1 overshot, so g2 lies between g0 and g1.
    expect(g2.innings.I4.wicket).toBeGreaterThan(0);
    expect(g2.innings.I4.wicket).toBeLessThan(g1.innings.I4.wicket);
    expect(E5_STEP_TARGETS.map((t) => t.metric)).toEqual(["inn1.wicketsPer10Overs", "inn1.runRate", "inn4.wicketsPer10Overs", "inn4.runRate"]);
    expect(allTargetsWithin(real, real)).toBe(true);
    expect(allTargetsWithin(real, { ...real, "inn4.wicketsPer10Overs": 1.149 * 1.03 })).toBe(false);
  });

  it("chooses the smallest J5 among every evaluated candidate, ties to the earlier", () => {
    expect(chooseE5([{ candidate: "g0", fitJ: 5 }, { candidate: "g1", fitJ: 3 }, { candidate: "g2", fitJ: 3 }])).toBe("g1");
    expect(chooseE5([{ candidate: "g0", fitJ: 1 }, { candidate: "g1", fitJ: 3 }])).toBe("g0");
    expect(() => chooseE5([])).toThrow("E5_CHOICE_NEEDS_A_CANDIDATE");
  });

  it("g0 plays f6's match delivery for delivery through the harness, and a refit candidate plays to a result", () => {
    const setup = setupFor(CASE, 0);
    const g0 = buildE5Candidate(g0Params(f6));
    const a = playMatch(setup, "captain-v4:p5", { id: g0.modelId, components: g0.components });
    const b = playMatch(setup, "captain-v4:p5", modelChoice("docs/pavilion/stage-e/fit-e2/f6-pack.json"));
    expect(matchRecord(a, "m")).toEqual(matchRecord(b, "m"));
    const t = buildE5Candidate({ ...g0Params(f6), innings: { I1: { wicket: -700, scoring: 1400 }, I4: { wicket: 1600, scoring: -800 } } });
    const c = playMatch(setup, "captain-v4:p5", { id: t.modelId, components: t.components });
    expect(c.core.phase).toBe("COMPLETE");
    expect(matchRecord(c, "m")).not.toEqual(matchRecord(b, "m"));
  }, 180_000);
});
