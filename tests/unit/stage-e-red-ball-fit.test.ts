import { describe, expect, it } from "vitest";
import { CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_PACK } from "@lcxxvi/data";
import { MODEL_REGISTRY } from "@lcxxvi/simulation";
import { buildCandidate, c0Params, CANDIDATE_MODEL_ID, RED_BALL_CENTRES } from "../../scripts/stage-e/e1-candidate.js";
import { choose, clampRound, nextParams, objective, OBJECTIVE_TERMS, stepBase, type Fitted } from "../../scripts/stage-e/e1-fit.js";
import type { Metrics } from "../../scripts/stage-e/red-ball-metrics.js";

/** Stage E slice E1 (research only): the candidate builder and the registered fitting rule. Nothing is registered. */
function metrics(scale: number): Metrics {
  const m: Metrics = {};
  for (const [id] of OBJECTIVE_TERMS) m[id] = 10 * scale;
  for (const p of ["overs1to20", "overs21to80", "overs81on"]) {
    m[`${p}.dotPct`] = 70 * scale; m[`${p}.sixPct`] = 0.4 * scale; m[`${p}.fourPct`] = 6 * scale;
    m[`${p}.nonBoundaryRunsPerBall`] = 0.27 * scale; m[`${p}.bowledLbwPer10Overs`] = 0.33 * scale; m[`${p}.caughtPer10Overs`] = 0.6 * scale;
  }
  return m;
}

describe("Stage E E1 candidate and fitting rule", () => {
  it("builds a red-ball candidate from copies with sub-phase keys, leaving the registry untouched", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, MODEL_REGISTRY]);
    const p = { ...c0Params(), missPad: { EARLY: 1, MIDDLE: 2, LATE: 3 }, dismissalPhase: { EARLY: -5, MIDDLE: -6, LATE: -7 }, legality: { WIDE: 9, NO_BALL: 8 } };
    const built = buildCandidate(p);
    expect(built.modelId).toBe(CANDIDATE_MODEL_ID);
    const d = built.components.delivery!;
    expect(d.contact.intercept.RED_MIDDLE).toEqual({ MISS: 2, PAD: 2, GROUND: 0, AERIAL: 0, EDGE: 0, HIT_WICKET: -16000 });
    expect(d.contact.intercept.T20_EARLY).toBeUndefined();
    expect(d.dismissalPhaseBp?.RED_LATE).toEqual({ BOWLED: -7, LBW: -7 });
    expect(d.legalityBp).toEqual({ WIDE: 9, NO_BALL: 8 });
    expect(d.runs).toEqual(CALIBRATED_T20_03_DELIVERY_PACK.runs);
    expect(built.components.skill!.centres).toEqual(RED_BALL_CENTRES);
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, MODEL_REGISTRY])).toBe(before);
    expect(Object.keys(MODEL_REGISTRY)).not.toContain(CANDIDATE_MODEL_ID);
  });

  it("scores the objective and applies the choice rule", () => {
    expect(objective(metrics(1), metrics(1)).J).toBe(0);
    expect(objective(metrics(1), metrics(1.1)).J).toBeGreaterThan(0);
    const c = choose([{ candidate: "a", fitJ: 100, validationJ: 90 }, { candidate: "b", fitJ: 140, validationJ: 80 }, { candidate: "c", fitJ: 200, validationJ: 10 }]);
    expect(c).toEqual({ smallestFitJ: 100, eligible: ["a", "b"], chosen: "b" });
    expect(clampRound(31234, -30000, 30000, 100)).toBe(30000);
    expect(clampRound(1249, -30000, 30000, 100)).toBe(1200);
  });

  it("steps from the best candidate and halves the step after a failed one", () => {
    const f = (name: string, fitJ: number): Fitted => ({ params: { ...c0Params(), candidate: name }, metrics: metrics(1), fitJ });
    expect(stepBase([f("e0", 100)])).toMatchObject({ factor: 1 });
    expect(stepBase([f("e0", 100), f("e1", 50)]).base.params.candidate).toBe("e1");
    const s = stepBase([f("e0", 100), f("e1", 50), f("e2", 70), f("e3", 60)]);
    expect([s.base.params.candidate, s.factor]).toEqual(["e1", 0.25]);
  });

  it("moves each value toward its own target with the default slopes", () => {
    const real = metrics(1), game = metrics(1);
    game["overs1to20.dotPct"] = 60;
    game["overs21to80.bowledLbwPer10Overs"] = 0.66;
    game["overs81on.caughtPer10Overs"] = 0.3;
    game["all.wides.per100Overs"] = 20;
    const next = nextParams(real, [{ params: c0Params(), metrics: game, fitJ: 1 }], "e1");
    const logit = (p: number) => Math.log(p / (1 - p));
    expect(next.missPad.EARLY).toBe(clampRound((10000 * (logit(0.7) - logit(0.6))) / 0.37, -30000, 30000, 100));
    expect(next.missPad.MIDDLE).toBe(0);
    expect(next.dismissalPhase.MIDDLE).toBe(clampRound(10000 * Math.log(0.5), -30000, 30000, 100));
    expect(next.catchPhase.LATE).toBe(2400);
    expect(next.legality.WIDE).toBe(clampRound(10000 * Math.log(0.5), -30000, 30000, 100));
    expect(next.candidate).toBe("e1");
  });

  it("leaves a value unmoved when the base candidate has no figure for its phase", () => {
    const real = metrics(1), game = metrics(1);
    game["overs1to20.dotPct"] = 60;
    for (const id of Object.keys(game)) if (id.startsWith("overs81on.")) (game as Record<string, number | null>)[id] = null;
    game["all.byes.per100Overs"] = 0;
    const start = { ...c0Params(), missPad: { EARLY: 0, MIDDLE: 0, LATE: 1200 }, catchPhase: { EARLY: 0, MIDDLE: 0, LATE: -300 } };
    const next = nextParams(real, [{ params: start, metrics: game, fitJ: 1 }], "e1");
    expect(next.missPad.EARLY).not.toBe(0);
    expect([next.missPad.LATE, next.aerial.LATE, next.runsGround4.LATE, next.runsGround1.LATE, next.dismissalPhase.LATE, next.catchPhase.LATE]).toEqual([1200, 0, 0, 0, 0, -300]);
    expect(next.missRuns.MISS).toBe(0);
    expect(JSON.stringify(next)).not.toContain("null");
  });
});
