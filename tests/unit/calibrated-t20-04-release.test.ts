import { describe, expect, it } from "vitest";
import {
  CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_04_MODEL_HASH, CALIBRATED_T20_04_TERMS_PACK, CALIBRATED_T20_PACK, CALIBRATED_T20_TACTICS_PACK,
  FIELD_REGISTRY,
} from "@lcxxvi/data";
import type { DeliveryRecorded } from "@lcxxvi/contracts";
import {
  EXHIBITION_T20_MODEL_HASH, EXHIBITION_T20_MODEL_ID, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY, generatorTacticsPack, isT20ExhibitionModel,
  type T20Session,
} from "@lcxxvi/simulation";
import { seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ARMS } from "../../scripts/tactical-directives/td-measure.js";
import { playCandidateMatch } from "../../scripts/stage-c/t2004/t2004-game.js";
import { candidate, componentsFor, FIELD_CONTRACT_02_SECTORS, LEG_TERMS } from "../../scripts/stage-c/t2004/t2004-model.js";
import { playReleaseMatch, releaseSetupFor } from "../../scripts/stage-c/t2004/t2004-release.js";

/**
 * ADR 048: the released calibrated-t20-04 is the research candidate calibrated-t20-04-c4
 * (docs/pavilion/stage-c/C6_CALIBRATED_T20_04_ROUND4.md): the same components and term values, and, played through the
 * game's own engine from an LC_T20_SETUP_V3 set-up, the same balls as the research harness on round 4's measurement
 * seeds, in the baseline and in each directive arm that exercises a new term (off line, leg line, death yorkers).
 */
const RESEARCH = candidate({ field: "02", predictabilityK: 1400, predictabilityScope: "spell", predictabilityCap: 5, offS: 3000, offB: 2000, offRunBp: 1500, legTerms: true, refit: {} });

const deliveries = (s: T20Session) => s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as { event: DeliveryRecorded }).event);
const commands = (s: T20Session) => s.commands.map((c) => ({ ...c, commandId: undefined }));

describe("calibrated-t20-04 release: the registered model is the research candidate", () => {
  it("registers calibrated-t20-04 for new standalone T20 exhibitions only, on calibrated-t20-03's components", () => {
    const m = MODEL_REGISTRY["calibrated-t20-04"];
    expect(EXHIBITION_T20_MODEL_ID).toBe("calibrated-t20-04");
    expect(EXHIBITION_T20_MODEL_HASH).toBe(CALIBRATED_T20_04_MODEL_HASH);
    expect(GAMEPLAY_T20_MODEL_ID).toBe("calibrated-t20-03");
    expect(m.gameplay).toBe(false);
    expect(m.t20ExhibitionGameplay).toBe(true);
    expect(isT20ExhibitionModel(m)).toBe(true);
    expect(Object.values(MODEL_REGISTRY).filter((e) => e.t20ExhibitionGameplay).map((e) => e.modelId)).toEqual(["calibrated-t20-04"]);
    expect(Object.values(MODEL_REGISTRY).filter((e) => e.termsPack !== null).map((e) => e.modelId)).toEqual(["calibrated-t20-04",
      // ADR 051: calibrated-t20-05 shares it and adds a bowling pack. It has its own set-up version, so the exhibition list above is unchanged.
      // ADR 054: calibrated-t20-06 is calibrated-t20-05 with another world's named speeds.
      "calibrated-t20-05", "calibrated-t20-06"]);
    expect(m.skillPack).toBe(CALIBRATED_T20_PACK);
    expect(m.deliveryPack).toBe(CALIBRATED_T20_03_DELIVERY_PACK);
    expect(m.tacticsPack).toBe(CALIBRATED_T20_TACTICS_PACK);
  });

  it("holds the research candidate's term values (field contract 02, k = 1,400 over the spell, cap 5, OFF and LEG lines)", () => {
    const t = CALIBRATED_T20_04_TERMS_PACK;
    expect(t.fieldContract.sectors).toEqual(FIELD_CONTRACT_02_SECTORS);
    expect(Object.keys(t.fieldContract.sectors).sort()).toEqual(FIELD_REGISTRY.positions.map((p) => p.slotId).sort());
    expect(t.predictability).toEqual({ scope: "SPELL", lengths: ["YORKER", "SHORT"], perBallBp: RESEARCH.predictabilityK, cap: 5 });
    expect(t.line.OFF).toEqual({ contact: { EDGE: RESEARCH.offS, PAD: -1000 }, runs: { "4": RESEARCH.offRunBp }, dismissal: { BOWLED: RESEARCH.offB, LBW: RESEARCH.offB! / 2 } });
    expect(t.line.LEG).toEqual({ contact: LEG_TERMS.contact, runs: LEG_TERMS.runs, dismissal: {} });
    expect(t.line.STUMPS).toEqual({ contact: {}, runs: {}, dismissal: {} });
    // A9: every term at most 7,000 bp at its largest feature value.
    expect(t.predictability.perBallBp * t.predictability.cap).toBeLessThanOrEqual(7000);
    for (const line of Object.values(t.line)) for (const row of [line.contact, line.runs, line.dismissal])
      for (const bp of Object.values(row as Record<string, number>)) expect(Math.abs(bp)).toBeLessThanOrEqual(7000);
  });

  it("folds the terms into the tactics rows exactly as the research harness did, for every line, length and count", () => {
    for (const line of ["OFF", "STUMPS", "LEG"] as const)
      for (const intended of ["YORKER", "FULL", "GOOD", "SHORT"] as const)
        for (const n of [0, 1, 3, 5, 8]) {
          const count = intended === "YORKER" || intended === "SHORT" ? n : 0;
          const released = generatorTacticsPack({ modelId: "calibrated-t20-04", modelHash: CALIBRATED_T20_04_MODEL_HASH,
            bowling: { line, intendedLength: intended, repeatedLengthBalls: count } as never });
          const research = componentsFor(RESEARCH, line, intended, count).tactics as unknown as { length: unknown };
          expect((released as unknown as { length: unknown }).length).toEqual(research.length);
        }
    // calibrated-t20-03 is untouched: its request reads the registered pack itself.
    expect(generatorTacticsPack({ modelId: "calibrated-t20-03", modelHash: MODEL_REGISTRY["calibrated-t20-03"].modelHash,
      bowling: { line: "OFF", intendedLength: "YORKER" } as never })).toBe(CALIBRATED_T20_TACTICS_PACK);
  });

  // Round 4's measurement seeds (repeats 0 to 9 for the baseline, 0 to 4 for the directive arms): a sample.
  const CASES: readonly (readonly [string, number, number])[] = [
    ["baseline", 0, 0], ["baseline", 7, 3], ["baseline", 42, 9],
    ["line-off", 3, 1], ["line-leg", 11, 2], ["death-yorkers-all", 5, 0], ["death-yorkers-none", 19, 4],
  ];
  it.each(CASES)("plays %s, case %i, repeat %i ball for ball as the research candidate", (arm, index, repeat) => {
    const raw = seededCase(index, repeat);
    const sheet = ARMS[arm]!.sheet;
    const researchSetup = setupFor(raw, "calibrated-t20-03");
    const releaseSetup = releaseSetupFor(raw);
    expect(releaseSetup.versions.model).toBe("calibrated-t20-04");
    const sides = sheet ? researchSetup.teams.map((t) => t.teamId) : [null];
    for (const side of sides) {
      const sheets = new Map(side && sheet ? [[side, sheet] as const] : []);
      const research = playCandidateMatch(researchSetup, sheets, RESEARCH);
      const release = playReleaseMatch(releaseSetup, sheets);
      expect(release.rows).toEqual(research.rows);
      expect(deliveries(release.session)).toEqual(deliveries(research.session));
      expect(release.session.core.result).toEqual(research.session.core.result);
      // The commands are the same, ADVANCE included (the research harness played ADVANCE through its own generator).
      expect(commands(release.session).filter((c) => c.kind !== "ADVANCE"))
        .toEqual(commands(research.session).filter((c) => c.kind !== "ADVANCE"));
      if (arm === "line-off") expect(release.rows.some((r) => r.line === "OFF")).toBe(true);
      if (arm === "line-leg") expect(release.rows.some((r) => r.line === "LEG")).toBe(true);
      if (arm === "death-yorkers-all") expect(release.rows.some((r) => r.repeated > 0)).toBe(true);
    }
  }, 120_000);
});
