import { describe, expect, it } from "vitest";
import { CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_PACK, CALIBRATED_T20_TACTICS_PACK } from "@lcxxvi/data";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY } from "@lcxxvi/simulation";
import { seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ARMS } from "../../scripts/tactical-directives/td-measure.js";
import { playCandidateMatch } from "../../scripts/stage-c/t2004/t2004-game.js";
import {
  baseRefitValue, CALIBRATED_T20_03_COMPONENTS, candidate, componentsFor, deliveryFor, REFIT_PARAMS, repeatedSpellBalls, TERM_BOUND_BP, termSizes,
} from "../../scripts/stage-c/t2004/t2004-model.js";
import { chooseK, chooseSB, dominanceTests, R2_B_GRID, R2_K_GRID, R2_S_GRID } from "../../scripts/stage-c/t2004/t2004-r2-summary.js";

/**
 * Stage C research, candidate calibrated-t20-04, round 2 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND2.md):
 * the refit is a copy of existing delivery values, the spell count, the off-stump bowled and lbw share, the bounds, and
 * the selection rules. Research only: no registered pack or registry entry changes.
 */
describe("calibrated-t20-04 round 2", () => {
  it("counts a bowler's repeated yorkers and short balls over his current spell (T2)", () => {
    const h = (pairs: [number, string][]) => pairs.map(([over, intended]) => ({ over, intended }));
    expect(repeatedSpellBalls("YORKER", 17, [])).toBe(0);
    // Overs 15 and 17 from one end: one spell.
    expect(repeatedSpellBalls("YORKER", 17, h([[15, "YORKER"], [15, "GOOD"], [15, "YORKER"], [17, "YORKER"]]))).toBe(3);
    // Over 13 not bowled by him: overs 11 and 15 are different spells.
    expect(repeatedSpellBalls("YORKER", 15, h([[11, "YORKER"], [11, "YORKER"], [15, "YORKER"]]))).toBe(1);
    // An over at the other end (16) is not part of the spell of 15 and 17.
    expect(repeatedSpellBalls("SHORT", 17, h([[15, "SHORT"], [16, "SHORT"], [17, "SHORT"]]))).toBe(2);
    expect(repeatedSpellBalls("GOOD", 17, h([[15, "GOOD"], [17, "GOOD"]]))).toBe(0);
    expect(repeatedSpellBalls("YORKER", 19, h([[15, "YORKER"], [17, "YORKER"], [19, "YORKER"]]))).toBe(3);
  });

  it("caps the spell count and folds the off-stump bowled and lbw share into a tactics copy (T2, T3)", () => {
    const c = candidate({ field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: 1400, offS: 7000, offB: 3000, offRunDivisor: 4, legTerms: true });
    const base = CALIBRATED_T20_03_COMPONENTS.tactics!.length;
    const capped = componentsFor(c, "STUMPS", "YORKER", 9).tactics!.length;
    expect(capped.contact.YORKER.MISS).toBe(base.contact.YORKER.MISS - 7000);
    expect(componentsFor(c, "STUMPS", "YORKER", 9)).toBe(componentsFor(c, "STUMPS", "YORKER", 5));
    const off = componentsFor(c, "OFF", "GOOD", 0).tactics!.length;
    expect(off.dismissal.GOOD.BOWLED).toBe(base.dismissal.GOOD.BOWLED + 3000);
    expect(off.dismissal.YORKER.LBW).toBe(base.dismissal.YORKER.LBW + 1500);
    expect(off.contact.FULL.EDGE).toBe(base.contact.FULL.EDGE + 7000);
    expect(off.runs.SHORT["4"]).toBe(base.runs.SHORT["4"] + 1750);
    const stumps = componentsFor(c, "STUMPS", "GOOD", 0).tactics!.length;
    expect(stumps.dismissal.GOOD.BOWLED).toBe(base.dismissal.GOOD.BOWLED);
    expect(termSizes(c)).toMatchObject({ "predictability.contact (N = 5)": 7000, "line.OFF.contact.EDGE": 7000, "line.OFF.runs.4": 1750,
      "line.OFF.dismissal.BOWLED": 3000, "line.OFF.dismissal.LBW": 1500 });
  });

  it("keeps every round 2 term within 7,000 bp across the pre-registered grids (A9)", () => {
    for (const k of R2_K_GRID) for (const s of R2_S_GRID) for (const b of R2_B_GRID) {
      const sizes = termSizes(candidate({ predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: k, offS: s, offB: b, offRunDivisor: 4, legTerms: true }));
      for (const bp of Object.values(sizes)) expect(Math.abs(bp)).toBeLessThanOrEqual(TERM_BOUND_BP);
    }
    expect(() => candidate({ predictabilityScope: "spell", predictabilityCap: 6, predictabilityK: 1400 })).toThrow("TERM_OUT_OF_BOUND");
    expect(() => candidate({ offS: 7000, offB: 8000, offRunDivisor: 4 })).toThrow("TERM_OUT_OF_BOUND");
    expect(() => candidate({ offS: 3002, offRunDivisor: 4 })).toThrow("BAD_CANDIDATE");
  });

  it("refits only the named coverage and run-value values, in a copy (refit)", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY]);
    expect(REFIT_PARAMS.map(baseRefitValue)).toEqual([14000, -8000, -3500, -30000, 3500, -20000, -2000]);
    const c = candidate({ refit: { "RING.0": 12000, "AGG.4": 5000 } });
    const d = deliveryFor(c) as unknown as typeof CALIBRATED_T20_03_DELIVERY_PACK;
    expect(d.runsCoverageBp.RING["0"]).toBe(12000);
    expect(d.runsAggressionBp["4"]).toBe(5000);
    const strip = (x: typeof d) => JSON.stringify({ ...x, runsCoverageBp: { ...x.runsCoverageBp, RING: { ...x.runsCoverageBp.RING, "0": 0 } }, runsAggressionBp: { ...x.runsAggressionBp, "4": 0 } });
    expect(strip(d)).toBe(strip(CALIBRATED_T20_03_DELIVERY_PACK));
    expect(componentsFor(c, "STUMPS", "GOOD", 0).delivery).toBe(d);
    expect(componentsFor(c, "STUMPS", "GOOD", 0).tactics).toBe(CALIBRATED_T20_03_COMPONENTS.tactics);
    expect(deliveryFor(candidate({}))).toBe(CALIBRATED_T20_03_COMPONENTS.delivery);
    expect(() => candidate({ refit: { "RING.0": 0.5 } })).toThrow("BAD_REFIT");
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY])).toBe(before);
    // The research registers nothing. ADR 048's release registered calibrated-t20-04 itself, sharing the frozen
    // packs (checked above to be untouched); no research candidate id is registered.
    expect(Object.keys(MODEL_REGISTRY).filter((id) => id.startsWith("calibrated-t20-04"))).toEqual(["calibrated-t20-04"]);
  });

  it("plays a round 2 candidate with registered draws only, in the generator's fixed order (A10)", () => {
    const setup = setupFor(seededCase(5, 0), "calibrated-t20-03");
    const c = candidate({ field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: 1400, offS: 7000, offB: 3000, offRunDivisor: 4, legTerms: true,
      refit: { "RING.0": 12000, "DEEP.0": -10000, "AGG.0": -5000, "DEEP.4": -32000, "AGG.4": 5000, "DEEP.6": -17000, "RING.4": -3000 } });
    const fixed = ["length:0", "legality:0", "contact:0", "dismissal:0", "sector:0", "fielding:0", "fielding:1", "running:0", "dismissal:1", "running:1", "running:2"];
    expect(new Set(fixed)).toEqual(new Set(Object.values(DELIVERY_DRAW_REGISTRY).map((d) => `${d.stageName}:${d.drawIndex}`)));
    for (const arm of ["death-yorkers-all", "line-off"]) {
      let balls = 0;
      const { session, rows } = playCandidateMatch(setup, new Map([[setup.teams[1].teamId, ARMS[arm]!.sheet!]]), c, (draws) => {
        balls += 1;
        const positions = draws.map((d) => fixed.indexOf(d));
        expect(positions.every((p) => p >= 0)).toBe(true);
        expect([...positions].sort((a, b) => a - b)).toEqual(positions);
        expect(new Set(positions).size).toBe(positions.length);
      });
      expect(session.core.phase).toBe("COMPLETE");
      expect(balls).toBe(rows.length);
      if (arm === "death-yorkers-all") expect(rows.some((r) => r.repeated > 5)).toBe(true);
      else expect(rows.some((r) => r.line === "OFF")).toBe(true);
    }
  }, 120_000);

  it("applies the selection rules and the dominance tests as written (steps 1 and 2; A4 to A7)", () => {
    const s = (mean: number, lo: number, hi: number, wk = 0, runs = 0) => ({ pairedChange: {
      matchPoints: { mean, ci95: [lo, hi] }, wicketsTaken: { mean: wk, ci95: [wk, wk] }, runsAgainst: { mean: runs, ci95: [runs, runs] } } });
    expect(chooseK([{ k: 1000, summary: s(0.004, -0.006, 0.014) }, { k: 1200, summary: s(-0.001, -0.01, 0.008) }, { k: 1400, summary: s(-0.003, -0.01, 0.005) }])).toEqual({ k: 1200, met: true });
    expect(chooseK([{ k: 1000, summary: s(0.004, -0.006, 0.014) }, { k: 1400, summary: s(0.001, -0.01, 0.01) }])).toEqual({ k: 1400, met: false });
    const sb = chooseSB([
      { s: 3000, b: 1000, summary: s(-0.02, -0.04, -0.001, -0.1, 2) },
      { s: 5000, b: 2000, summary: s(-0.006, -0.02, 0.01, 0.05, 1) },
      { s: 7000, b: 3000, summary: s(0.004, -0.01, 0.02, 0.1, 1) },
      { s: 7000, b: 1000, summary: s(-0.001, -0.02, 0.02, -0.1, 1) },
    ]);
    expect(sb).toMatchObject({ s: 7000, b: 3000 });
    expect(chooseSB([{ s: 3000, b: 1000, summary: s(-0.02, -0.04, -0.001) }]).rule).toMatch(/^FAILED/);
    expect(dominanceTests({ "line-off": s(0.004, -0.01, 0.02, 0.1, 1), "line-leg": s(-0.03, -0.05, -0.01), "death-yorkers-all": s(0.001, -0.009, 0.011), "death-yorkers-none": s(0, -0.01, 0.01) }))
      .toEqual({ A4: "FAIL", A5: "PASS", A6: "PASS", A7: "PASS" });
  });
});
