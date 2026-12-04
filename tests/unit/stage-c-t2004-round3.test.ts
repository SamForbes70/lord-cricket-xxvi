import { describe, expect, it } from "vitest";
import { CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_PACK, CALIBRATED_T20_TACTICS_PACK } from "@lcxxvi/data";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY } from "@lcxxvi/simulation";
import { seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ARMS } from "../../scripts/tactical-directives/td-measure.js";
import { playCandidateMatch } from "../../scripts/stage-c/t2004/t2004-game.js";
import {
  ALL_REFIT_PARAMS, baseSkillRefitValue, CALIBRATED_T20_03_COMPONENTS, candidate, componentsFor, deliveryFor, skillFor, TERM_BOUND_BP, termSizes,
} from "../../scripts/stage-c/t2004/t2004-model.js";
import { chooseRunCost, R3_B, R3_K, R3_RUN_COST_GRID, R3_S } from "../../scripts/stage-c/t2004/t2004-r3-summary.js";

/**
 * Stage C research, candidate calibrated-t20-04, round 3 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND3.md): the
 * joint refit's skill value `TP` is a copy of the skill component's timing and power on a four and a six, the off-stump
 * run cost can be set directly, round 2's candidates are unchanged, the bounds hold, and the run-cost choice is as
 * written. Research only: no registered pack or registry entry changes.
 */
describe("calibrated-t20-04 round 3", () => {
  it("refits timing and power on a four and a six in a copy of the skill component, and nothing else (TP)", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY]);
    expect(baseSkillRefitValue()).toBe(1200);
    expect(ALL_REFIT_PARAMS).toEqual(["RING.0", "DEEP.0", "AGG.0", "DEEP.4", "AGG.4", "DEEP.6", "RING.4", "TP"]);
    const c = candidate({ refit: { TP: 3400 } });
    const s = skillFor(c) as unknown as typeof CALIBRATED_T20_PACK;
    for (const r of ["4", "6"] as const) { expect(s.runs[r]!.TIMING).toBe(3400); expect(s.runs[r]!.POWER).toBe(3400); }
    const strip = (x: typeof s) => JSON.stringify({ ...x, runs: { ...x.runs, "4": { ...x.runs["4"], TIMING: 0, POWER: 0 }, "6": { ...x.runs["6"], TIMING: 0, POWER: 0 } } });
    expect(strip(s)).toBe(strip(CALIBRATED_T20_PACK));
    // TP alone leaves the delivery and tactics components as registered.
    expect(deliveryFor(c)).toBe(CALIBRATED_T20_03_COMPONENTS.delivery);
    const comps = componentsFor(c, "STUMPS", "GOOD", 0);
    expect(comps.skill).toBe(s);
    expect(comps.delivery).toBe(CALIBRATED_T20_03_COMPONENTS.delivery);
    expect(comps.tactics).toBe(CALIBRATED_T20_03_COMPONENTS.tactics);
    // Joint refit: delivery and skill copies together; the tactics copy for a line term carries the refitted skill.
    const j = candidate({ refit: { "RING.0": 12000, TP: 2000 }, offS: 3000, offB: 2000, offRunBp: 1500 });
    const off = componentsFor(j, "OFF", "GOOD", 0);
    expect((off.skill as unknown as typeof CALIBRATED_T20_PACK).runs["6"]!.POWER).toBe(2000);
    expect((off.delivery as unknown as typeof CALIBRATED_T20_03_DELIVERY_PACK).runsCoverageBp.RING["0"]).toBe(12000);
    // Absent TP: the registered skill component, so round 2's candidates are unchanged.
    expect(skillFor(candidate({ refit: { "RING.0": 12000 } }))).toBe(CALIBRATED_T20_03_COMPONENTS.skill);
    expect(componentsFor(candidate({}), "STUMPS", "GOOD", 0)).toBe(CALIBRATED_T20_03_COMPONENTS);
    expect(candidate({ refit: { "RING.0": 12000 } }).id).toBe("t2004-f02-k0-s0-r[RING.0=12000]");
    expect(() => candidate({ refit: { TP: 1.5 } })).toThrow("BAD_REFIT");
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY])).toBe(before);
    // The research registers nothing. ADR 048's release registered calibrated-t20-04 itself, sharing the frozen
    // packs (checked above to be untouched); no research candidate id is registered.
    expect(Object.keys(MODEL_REGISTRY).filter((id) => id.startsWith("calibrated-t20-04"))).toEqual(["calibrated-t20-04"]);
  });

  it("sets the off-stump run cost directly, and keeps every round 3 term within 7,000 bp (A9)", () => {
    const base = CALIBRATED_T20_03_COMPONENTS.tactics!.length;
    for (const r of R3_RUN_COST_GRID) {
      const c = candidate({ field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: R3_K, offS: R3_S, offB: R3_B, offRunBp: r, legTerms: true });
      const off = componentsFor(c, "OFF", "SHORT", 0).tactics!.length;
      expect(off.runs.SHORT["4"]).toBe(base.runs.SHORT["4"] + r);
      expect(off.contact.GOOD.EDGE).toBe(base.contact.GOOD.EDGE + R3_S);
      expect(off.dismissal.FULL.BOWLED).toBe(base.dismissal.FULL.BOWLED + R3_B);
      expect(off.dismissal.FULL.LBW).toBe(base.dismissal.FULL.LBW + R3_B / 2);
      expect(r).toBeGreaterThanOrEqual(R3_S / 2);
      const sizes = termSizes(c);
      expect(sizes["line.OFF.runs.4"]).toBe(r);
      for (const bp of Object.values(sizes)) expect(Math.abs(bp)).toBeLessThanOrEqual(TERM_BOUND_BP);
    }
    // Without offRunBp the run cost is s / divisor, as in rounds 1 and 2.
    expect(termSizes(candidate({ offS: 3000, offB: 1000, offRunDivisor: 4 }))["line.OFF.runs.4"]).toBe(750);
    expect(() => candidate({ offS: 3000, offRunBp: 7500 })).toThrow("TERM_OUT_OF_BOUND");
    expect(() => candidate({ offS: 0, offRunBp: 1500 })).toThrow("BAD_CANDIDATE");
  });

  it("plays a joint-refit candidate with registered draws only, in the generator's fixed order (A10)", () => {
    const setup = setupFor(seededCase(7, 0), "calibrated-t20-03");
    const c = candidate({ field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: R3_K, offS: R3_S, offB: R3_B, offRunBp: 4500, legTerms: true,
      refit: { "RING.0": 16000, "DEEP.0": -12000, "AGG.0": -5500, "DEEP.4": -34000, "AGG.4": 5500, "DEEP.6": -17000, "RING.4": -3000, TP: 5200 } });
    const fixed = ["length:0", "legality:0", "contact:0", "dismissal:0", "sector:0", "fielding:0", "fielding:1", "running:0", "dismissal:1", "running:1", "running:2"];
    expect(new Set(fixed)).toEqual(new Set(Object.values(DELIVERY_DRAW_REGISTRY).map((d) => `${d.stageName}:${d.drawIndex}`)));
    let balls = 0;
    const { session, rows } = playCandidateMatch(setup, new Map([[setup.teams[0].teamId, ARMS["line-off"]!.sheet!]]), c, (draws) => {
      balls += 1;
      const positions = draws.map((d) => fixed.indexOf(d));
      expect(positions.every((p) => p >= 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
      expect(new Set(positions).size).toBe(positions.length);
    });
    expect(session.core.phase).toBe("COMPLETE");
    expect(balls).toBe(rows.length);
    expect(rows.some((r) => r.line === "OFF")).toBe(true);
  }, 120_000);

  it("chooses the off-stump run cost as written (step 1)", () => {
    const s = (mean: number, lo: number, hi: number, wk = 0, runs = 0) => ({ pairedChange: {
      matchPoints: { mean, ci95: [lo, hi] }, wicketsTaken: { mean: wk, ci95: [wk, wk] }, runsAgainst: { mean: runs, ci95: [runs, runs] } } });
    expect(chooseRunCost([
      { r: 1500, summary: s(0.002, -0.01, 0.02, 0.1, -0.2) },
      { r: 3000, summary: s(-0.004, -0.02, 0.01, 0.05, 0.3) },
      { r: 4500, summary: s(-0.004, -0.02, 0.01, 0.01, 0.9) },
    ])).toEqual({ r: 3000, rule: expect.stringMatching(/^eligible/) as unknown as string });
    expect(chooseRunCost([
      { r: 1500, summary: s(0.002, -0.01, 0.02, -0.1, 0.2) },
      { r: 3000, summary: s(-0.03, -0.05, -0.01, 0.1, 1) },
    ])).toMatchObject({ r: 1500, rule: expect.stringMatching(/^FAILED: none eligible; interval/) as unknown as string });
    expect(chooseRunCost([{ r: 1500, summary: s(-0.03, -0.05, -0.01) }]).rule).toMatch(/no interval contains 0/);
    expect(chooseRunCost([{ r: 1500, summary: null }]).rule).toMatch(/^NOT RUN/);
  });
});
