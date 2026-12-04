import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_PACK } from "@lcxxvi/data";
import { MODEL_REGISTRY } from "@lcxxvi/simulation";
import type { RedCandidateParams } from "../../scripts/stage-e/e1-candidate.js";
import { buildE2Candidate, E2_CANDIDATE_MODEL_ID, f0Params } from "../../scripts/stage-e/e2-candidate.js";
import { clampRound, E2_OBJECTIVE_TERMS, E2_STOP_TARGETS, allTargetsWithin, nextParams, objective } from "../../scripts/stage-e/e2-fit.js";
import type { Metrics } from "../../scripts/stage-e/red-ball-metrics.js";

/** Stage E slice E2 (research only): the second-round candidate builder and the registered fitting rule. Nothing is registered. */
const PH = ["overs1to20", "overs21to80", "overs81on"];
function metrics(): Metrics {
  const m: Metrics = {};
  for (const [id] of E2_OBJECTIVE_TERMS) m[id] = 10;
  for (const id of E2_STOP_TARGETS) m[id] = 5;
  for (const p of PH) { m[`${p}.dotPct`] = 70; m[`${p}.caughtPer10Overs`] = 0.6; }
  return m;
}
const e4 = JSON.parse(readFileSync("docs/pavilion/stage-e/fit/e4-params.json", "utf8")) as RedCandidateParams;

describe("Stage E E2 candidate and fitting rule", () => {
  it("starts from E1's e4 and builds separate bowled and lbw terms and a tied twos-and-threes term", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, MODEL_REGISTRY]);
    const f0 = f0Params(e4);
    expect(f0.dismissalBowled).toEqual(e4.dismissalPhase);
    expect(f0.dismissalLbw).toEqual(e4.dismissalPhase);
    expect(f0.runsGround23).toEqual({ EARLY: 0, MIDDLE: 0, LATE: 0 });
    expect(f0.missPad).toEqual(e4.missPad);
    expect("dismissalPhase" in f0).toBe(false);
    const p = { ...f0, runsGround23: { EARLY: 1, MIDDLE: 2, LATE: 3 }, dismissalBowled: { EARLY: -4, MIDDLE: -5, LATE: -6 }, dismissalLbw: { EARLY: -7, MIDDLE: -8, LATE: -9 } };
    const built = buildE2Candidate(p);
    expect(built.modelId).toBe(E2_CANDIDATE_MODEL_ID);
    const d = built.components.delivery!;
    expect(d.dismissalPhaseBp?.RED_MIDDLE).toEqual({ BOWLED: -5, LBW: -8 });
    expect(d.runsPhaseBp?.RED_LATE).toEqual({ GROUND: { "1": e4.runsGround1.LATE, "2": 3, "3": 3, "4": e4.runsGround4.LATE } });
    expect(d.contact.intercept.RED_EARLY!.MISS).toBe(e4.missPad.EARLY);
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, MODEL_REGISTRY])).toBe(before);
    expect(Object.keys(MODEL_REGISTRY)).not.toContain(E2_CANDIDATE_MODEL_ID);
  });

  it("scores the objective and moves each new value toward its own target", () => {
    const real = metrics(), game = metrics();
    expect(objective(real, game).J).toBe(0);
    expect(allTargetsWithin(real, game)).toBe(true);
    game["overs1to20.twoThreePct"] = 2.5;
    game["overs21to80.bowledPer10Overs"] = 10;
    game["overs21to80.lbwPer10Overs"] = 2.5;
    game["overs81on.onePct"] = 10;
    const start = f0Params(e4);
    const next = nextParams(real, [{ params: start, metrics: game, fitJ: 1 }], "f1");
    expect(next.runsGround23.EARLY).toBe(clampRound((10000 * Math.log(2)) / 0.8, -20000, 20000, 100));
    expect(next.dismissalBowled.MIDDLE).toBe(clampRound(start.dismissalBowled.MIDDLE + 10000 * Math.log(0.5), -30000, 30000, 100));
    expect(next.dismissalLbw.MIDDLE).toBe(clampRound(start.dismissalLbw.MIDDLE + 10000 * Math.log(2), -30000, 30000, 100));
    expect(next.runsGround1.LATE).toBe(clampRound(start.runsGround1.LATE + (10000 * Math.log(0.5)) / 0.5, -20000, 20000, 100));
    expect(next.missPad).toEqual(start.missPad);
    expect(next.candidate).toBe("f1");
  });

  it("leaves a value unmoved when its phase has no figure", () => {
    const real = metrics(), game = metrics();
    for (const id of Object.keys(game)) if (id.startsWith("overs81on.")) (game as Record<string, number | null>)[id] = null;
    const start = f0Params(e4);
    const next = nextParams(real, [{ params: start, metrics: game, fitJ: 1 }], "f1");
    expect([next.runsGround23.LATE, next.dismissalBowled.LATE, next.dismissalLbw.LATE, next.catchPhase.LATE]).toEqual([0, start.dismissalBowled.LATE, start.dismissalLbw.LATE, start.catchPhase.LATE]);
    expect(JSON.stringify(next)).not.toContain("null");
  });
});
