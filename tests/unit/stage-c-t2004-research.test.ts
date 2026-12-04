import { describe, expect, it } from "vitest";
import {
  CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_PACK, CALIBRATED_T20_TACTICS_PACK, FIELD_REGISTRY, T20_LATER_SLOTS, T20_POWERPLAY_SLOTS,
} from "@lcxxvi/data";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY, type T20Session } from "@lcxxvi/simulation";
import { playMatch, seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ARMS } from "../../scripts/tactical-directives/td-measure.js";
import { playCandidateMatch } from "../../scripts/stage-c/t2004/t2004-game.js";
import {
  CALIBRATED_T20_03, CALIBRATED_T20_03_COMPONENTS, candidate, componentsFor, FIELD_CONTRACT_02_SECTORS, repeatedLengthBalls, slotSector, TERM_BOUND_BP, termSizes,
} from "../../scripts/stage-c/t2004/t2004-model.js";

/**
 * Stage C research, candidate calibrated-t20-04 (docs/pavilion/stage-c/C6_CALIBRATED_T20_04.md). Research only: the
 * harness reproduces the registered model in the real engine, the new terms are bounded, existing categories only, and
 * no registered pack, registry entry or field registry is changed.
 */
const deliveries = (s: T20Session) => (s.events as unknown as { type: string; payload: { event?: unknown } }[])
  .filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.payload.event);

describe("calibrated-t20-04 research harness", () => {
  it("with calibrated-t20-03 and field contract 01 reproduces the real engine ball for ball (A10)", () => {
    for (const [index, repeat] of [[0, 0], [7, 3]] as const) {
      const setup = setupFor(seededCase(index, repeat), "calibrated-t20-03");
      const real = playMatch(setup, new Map());
      const research = playCandidateMatch(setup, new Map(), CALIBRATED_T20_03);
      expect(deliveries(research.session)).toEqual(deliveries(real));
      expect(research.session.core.result).toEqual(real.core.result);
      expect(research.rows.length).toBe(deliveries(real).length);
    }
  }, 120_000);

  it("plays a full candidate with registered draws only, each at most once, in the generator's fixed order (A10)", () => {
    const setup = setupFor(seededCase(3, 0), "calibrated-t20-03");
    const sheet = ARMS["death-yorkers-all"]!.sheet!;
    const c = candidate({ field: "02", predictabilityK: 1400, offS: 3000, legTerms: true });
    // The real generator's sampling order (generator.ts): length, legality, contact, bowled or lbw, sector, catch chance,
    // conversion, runs, stumping, run out, run-out end.
    const fixed = ["length:0", "legality:0", "contact:0", "dismissal:0", "sector:0", "fielding:0", "fielding:1", "running:0", "dismissal:1", "running:1", "running:2"];
    const registry = new Set(Object.values(DELIVERY_DRAW_REGISTRY).map((d) => `${d.stageName}:${d.drawIndex}`));
    expect(new Set(fixed)).toEqual(registry);
    let balls = 0;
    const { session, rows } = playCandidateMatch(setup, new Map([[setup.teams[0].teamId, sheet]]), c, (draws) => {
      balls += 1;
      const positions = draws.map((d) => fixed.indexOf(d));
      expect(positions.every((p) => p >= 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
      expect(new Set(positions).size).toBe(positions.length);
    });
    expect(session.core.phase).toBe("COMPLETE");
    expect(balls).toBe(rows.length);
    expect(rows.some((r) => r.repeated > 0)).toBe(true);
    expect(rows.some((r) => r.catcherSlot !== "" && r.catcherSlot !== "KEEPER")).toBe(true);
  }, 120_000);

  it("maps LC_FIELD_CONTRACT_02 to ADR 013 and reflects it for the other hand (T1)", () => {
    for (const slot of [...T20_POWERPLAY_SLOTS, ...T20_LATER_SLOTS]) expect(FIELD_CONTRACT_02_SECTORS[slot]).toBeDefined();
    expect(slotSector("slip-1", "R", "02")).toBe(0);
    expect(slotSector("point", "R", "02")).toBe(1);
    expect(slotSector("cover", "L", "02")).toBe(2);
    expect(slotSector("fine-leg", "L", "02")).toBe(7);
    expect(slotSector("fine-leg", "L", "02-unmirrored")).toBe(0);
    expect(slotSector("point", "L", "02-unmirrored")).toBe(6);
    expect(slotSector("point", "R", "02-unmirrored")).toBe(1);
    // Contract 01 is the engine registry's value, whatever the hand.
    for (const p of FIELD_REGISTRY.positions) for (const hand of ["R", "L"] as const) expect(slotSector(p.slotId, hand, "01")).toBe(p.sector);
    expect(FIELD_REGISTRY.registryId).toBe("LC_FIELD_CONTRACT_01");
    expect(FIELD_REGISTRY.positions.find((p) => p.slotId === "point")!.sector).toBe(6);
  });

  it("counts repeated yorkers and short balls only (T2)", () => {
    expect(repeatedLengthBalls("YORKER", [])).toBe(0);
    expect(repeatedLengthBalls("YORKER", ["YORKER", "GOOD", "YORKER"])).toBe(2);
    expect(repeatedLengthBalls("SHORT", ["SHORT"])).toBe(1);
    expect(repeatedLengthBalls("GOOD", ["GOOD", "GOOD", "GOOD"])).toBe(0);
    expect(repeatedLengthBalls("FULL", ["FULL", "FULL"])).toBe(0);
    expect(repeatedLengthBalls("YORKER", ["YORKER", "YORKER", "YORKER", "YORKER", "YORKER", "YORKER"])).toBe(5);
  });

  it("folds the terms into copies on existing categories, bounded at 7,000 bp (A9)", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY]);
    const c = candidate({ field: "02", predictabilityK: 1000, offS: 2000, legTerms: true });
    const base = CALIBRATED_T20_03_COMPONENTS.tactics!.length;
    const off = componentsFor(c, "OFF", "YORKER", 3).tactics!.length;
    expect(off.contact.GOOD.EDGE).toBe(base.contact.GOOD.EDGE + 2000);
    expect(off.contact.GOOD.PAD).toBe(base.contact.GOOD.PAD - 1000);
    expect(off.runs.FULL_TOSS["4"]).toBe(base.runs.FULL_TOSS["4"] + 1000);
    expect(off.contact.YORKER.MISS).toBe(base.contact.YORKER.MISS - 3000);
    expect(off.contact.YORKER.GROUND).toBe(base.contact.YORKER.GROUND + 3000);
    expect(off.contact.YORKER.EDGE).toBe(base.contact.YORKER.EDGE + 2000 - 3000);
    expect(off.contact.GOOD.MISS).toBe(base.contact.GOOD.MISS);
    const leg = componentsFor(c, "LEG", "GOOD", 0).tactics!.length;
    expect(leg.contact.SHORT.PAD).toBe(base.contact.SHORT.PAD + 1000);
    expect(leg.contact.SHORT.AERIAL).toBe(base.contact.SHORT.AERIAL + 500);
    expect(leg.runs.GOOD["4"]).toBe(base.runs.GOOD["4"] - 1000);
    expect(componentsFor(c, "STUMPS", "GOOD", 0)).toBe(CALIBRATED_T20_03_COMPONENTS);
    for (const k of [600, 1000, 1400]) for (const s of [0, 1000, 2000, 3000]) {
      const sizes = termSizes(candidate({ predictabilityK: k, offS: s, legTerms: true }));
      for (const bp of Object.values(sizes)) expect(Math.abs(bp)).toBeLessThanOrEqual(TERM_BOUND_BP);
    }
    expect(() => candidate({ predictabilityK: 1500 })).toThrow("TERM_OUT_OF_BOUND");
    expect(() => candidate({ offS: 8000 })).toThrow("TERM_OUT_OF_BOUND");
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY])).toBe(before);
    // The research registers nothing. ADR 048's release registered calibrated-t20-04 itself, sharing the frozen
    // packs (checked above to be untouched); no research candidate id is registered.
    expect(Object.keys(MODEL_REGISTRY).filter((id) => id.startsWith("calibrated-t20-04"))).toEqual(["calibrated-t20-04"]);
  });
});
