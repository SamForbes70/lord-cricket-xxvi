import { describe, expect, it } from "vitest";
import { CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_PACK, CALIBRATED_T20_TACTICS_PACK } from "@lcxxvi/data";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY } from "@lcxxvi/simulation";
import { seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ARMS } from "../../scripts/tactical-directives/td-measure.js";
import { playCandidateMatch } from "../../scripts/stage-c/t2004/t2004-game.js";
import {
  ALL_REFIT_PARAMS, baseRotationValue, CALIBRATED_T20_03_COMPONENTS, candidate, componentsFor, deliveryFor, R4_REFIT_PARAMS, skillFor, TERM_BOUND_BP, termSizes,
} from "../../scripts/stage-c/t2004/t2004-model.js";
import {
  R4_B, R4_K, R4_MAX_CANDIDATE, R4_RUN_COST, R4_S, ROT_CAP, ROT_CASES, ROT_START, rotationNext, roundTo100,
} from "../../scripts/stage-c/t2004/t2004-r4-summary.js";

/**
 * Stage C research, candidate calibrated-t20-04, round 4 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md): the joint
 * refit's new value `ROT` is a copy of the skill component's rotation on a dot, rounds 2 and 3 are unchanged, the
 * off-stump values are the owner's fixed ones, the bounds hold, and the ROT step is C6's rule as written (the same fixed
 * cases as `t2004-r4-fit.py selftest`). Research only: no registered pack or registry entry changes.
 */
type Skill = typeof CALIBRATED_T20_PACK;

describe("calibrated-t20-04 round 4", () => {
  it("refits rotation on a dot in a copy of the skill component, and nothing else (ROT)", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY]);
    expect(baseRotationValue()).toBe(ROT_START);
    expect(ROT_START).toBe(-13000);
    // Round 3's list is unchanged; round 4 adds ROT after it.
    expect(ALL_REFIT_PARAMS).toEqual(["RING.0", "DEEP.0", "AGG.0", "DEEP.4", "AGG.4", "DEEP.6", "RING.4", "TP"]);
    expect(R4_REFIT_PARAMS).toEqual([...ALL_REFIT_PARAMS, "ROT"]);
    const c = candidate({ refit: { ROT: -16000 } });
    const s = skillFor(c) as unknown as Skill;
    expect(s.runs["0"]!.ROTATION).toBe(-16000);
    const strip = (x: Skill) => JSON.stringify({ ...x, runs: { ...x.runs, "0": { ...x.runs["0"], ROTATION: 0 } } });
    expect(strip(s)).toBe(strip(CALIBRATED_T20_PACK as unknown as Skill));
    expect(deliveryFor(c)).toBe(CALIBRATED_T20_03_COMPONENTS.delivery);
    const comps = componentsFor(c, "STUMPS", "GOOD", 0);
    expect(comps.skill).toBe(s);
    expect(comps.tactics).toBe(CALIBRATED_T20_03_COMPONENTS.tactics);
    // TP and ROT together: both written, in one copy; each alone writes only its own places.
    const both = skillFor(candidate({ refit: { TP: 2800, ROT: -15000 } })) as unknown as Skill;
    expect(both.runs["0"]!.ROTATION).toBe(-15000);
    for (const r of ["4", "6"] as const) { expect(both.runs[r]!.TIMING).toBe(2800); expect(both.runs[r]!.POWER).toBe(2800); }
    const tpOnly = skillFor(candidate({ refit: { TP: 2800 } })) as unknown as Skill;
    expect(tpOnly.runs["0"]!.ROTATION).toBe(-13000);
    expect(tpOnly).not.toBe(both);
    // Absent ROT and TP: the registered skill component, and round 3's ids are unchanged.
    expect(skillFor(candidate({ refit: { "RING.0": 12000 } }))).toBe(CALIBRATED_T20_03_COMPONENTS.skill);
    expect(componentsFor(candidate({}), "STUMPS", "GOOD", 0)).toBe(CALIBRATED_T20_03_COMPONENTS);
    expect(candidate({ refit: { "RING.0": 12000, TP: 3400 } }).id).toBe("t2004-f02-k0-s0-r[RING.0=12000,TP=3400]");
    expect(candidate({ refit: { TP: 3400, ROT: -16000 } }).id).toBe("t2004-f02-k0-s0-r[TP=3400,ROT=-16000]");
    expect(() => candidate({ refit: { ROT: -1.5 } })).toThrow("BAD_REFIT");
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY])).toBe(before);
    // The research registers nothing. ADR 048's release registered calibrated-t20-04 itself, sharing the frozen
    // packs (checked above to be untouched); no research candidate id is registered.
    expect(Object.keys(MODEL_REGISTRY).filter((id) => id.startsWith("calibrated-t20-04"))).toEqual(["calibrated-t20-04"]);
  });

  it("steps ROT by C6's rotation rule, on the fixed cases of the Python self-test", () => {
    for (const [points, want] of ROT_CASES) expect(rotationNext(points)).toBe(want);
    expect(roundTo100(-1326)).toBe(-1300);
    expect(roundTo100(150)).toBe(200);
    expect(roundTo100(-150)).toBe(-200);
    expect(roundTo100(0)).toBe(0);
    // Never more than 3,000 either way, and always a multiple of 100.
    for (const nd of [1.0, 1.1, 1.19, 1.21, 1.26, 1.3, 1.5]) {
      const next = rotationNext([[-13000, nd]]);
      expect(Math.abs(next + 13000)).toBeLessThanOrEqual(ROT_CAP);
      expect(Number.isInteger(next / 100)).toBe(true);
    }
    expect(R4_MAX_CANDIDATE).toBe(10);
  });

  it("keeps the owner's fixed off-stump values and every round 4 term within 7,000 bp (A9)", () => {
    expect([R4_K, R4_S, R4_B, R4_RUN_COST]).toEqual([1400, 3000, 2000, 1500]);
    const c = candidate({ field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: R4_K, offS: R4_S, offB: R4_B, offRunBp: R4_RUN_COST, legTerms: true,
      refit: { TP: 3700, ROT: -19000 } });
    const sizes = termSizes(c);
    expect(sizes["line.OFF.runs.4"]).toBe(1500);
    expect(sizes["predictability.contact (N = 5)"]).toBe(7000);
    for (const bp of Object.values(sizes)) expect(Math.abs(bp)).toBeLessThanOrEqual(TERM_BOUND_BP);
    const base = CALIBRATED_T20_03_COMPONENTS.tactics!.length;
    const off = componentsFor(c, "OFF", "SHORT", 0);
    expect(off.tactics!.length.runs.SHORT["4"]).toBe(base.runs.SHORT["4"] + 1500);
    expect((off.skill as unknown as Skill).runs["0"]!.ROTATION).toBe(-19000);
  });

  it("plays a round 4 candidate with registered draws only, in the generator's fixed order (A10)", () => {
    const setup = setupFor(seededCase(11, 0), "calibrated-t20-03");
    const c = candidate({ field: "02", predictabilityScope: "spell", predictabilityCap: 5, predictabilityK: R4_K, offS: R4_S, offB: R4_B, offRunBp: R4_RUN_COST, legTerms: true,
      refit: { "RING.0": 18000, "DEEP.0": -14000, "AGG.0": -6000, "DEEP.4": -34000, "AGG.4": 6000, "DEEP.6": -17000, "RING.4": -4000, TP: 3000, ROT: -17000 } });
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
});
