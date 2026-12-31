import { describe, expect, it } from "vitest";
import { CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_03_MODEL_HASH, CALIBRATED_T20_PACK, CALIBRATED_T20_TACTICS_PACK } from "@lcxxvi/data";
import { applyODIFixtureResolution, executeODICommand, createODISession, generateDelivery, MODEL_REGISTRY, type ODISession } from "@lcxxvi/simulation";
import { tacticalODIStep } from "../../apps/batch/src/tactical-match.js";
import { matchRecord, modelChoice, odiRequest, playMatch, setupFor } from "../../scripts/stage-d/d1-odi-game.js";
import { buildCandidate, type CandidateParams } from "../../scripts/stage-d/d1-candidate.js";
import { generateResearchDelivery, registeredComponents } from "../../scripts/stage-d/odi-research-generator.js";

/**
 * Stage D slice D1 (research only): the research generator and harness reproduce the real one-day engine, so a
 * candidate measured through them is measured in the game's own engine. Nothing here changes any game file.
 */
const CASE = { caseId: "d1-test", seed: "d1-test-seed-0001", teamIds: ["team-01", "team-02"], groundId: "ground-01" };

describe("Stage D D1 research generator and one-day harness", () => {
  it("with no components reproduces synthetic-alpha-01 in the real engine, ball for ball", () => {
    const setup = setupFor(CASE, 0);
    const real = playMatch(setup, "captain", modelChoice("synthetic-alpha-01"));
    const research = playMatch(setup, "captain", modelChoice("research-identity"));
    const strip = (s: ODISession) => (s.events as unknown as { type: string; payload: { event?: Record<string, unknown> } }[])
      .filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.payload.event);
    expect(strip(research)).toEqual(strip(real));
    expect(matchRecord(research, "x")).toEqual(matchRecord(real, "x"));
    expect(research.core.result).toEqual(real.core.result);
  }, 60_000);

  it("with calibrated-t20-03's components equals the real generator called with calibrated-t20-03", () => {
    const comps = registeredComponents("calibrated-t20-03", CALIBRATED_T20_03_MODEL_HASH);
    let s = createODISession(setupFor(CASE, 1));
    let compared = 0;
    for (let n = 0; s.core.phase !== "COMPLETE" && n < 8000; n += 1) {
      const command = tacticalODIStep(s);
      if (command.kind !== "ADVANCE") { s = executeODICommand(s, command).session; continue; }
      const input = odiRequest(s);
      const request = input.request as { bowling: Record<string, unknown> };
      const realRequest = { ...request, modelId: "calibrated-t20-03", modelHash: CALIBRATED_T20_03_MODEL_HASH,
        bowling: { ...request.bowling, variationRating: input.variationRating } };
      const research = generateResearchDelivery(input, comps);
      expect(research.resolution).toEqual(generateDelivery(realRequest).resolution);
      s = applyODIFixtureResolution(s, research.resolution);
      compared += 1;
    }
    expect(s.core.phase).toBe("COMPLETE");
    expect(compared).toBeGreaterThan(300);
  }, 60_000);

  it("builds a candidate from copies, leaving the registered packs and registry untouched", () => {
    const before = JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY]);
    const phase = { EARLY: 1, MIDDLE: 2, LATE: 3 };
    const params: CandidateParams = { candidate: "t", missPad: phase, edge: phase, aerial: phase, catchPhase: phase, topAggression: phase, hitWicket: -16000 };
    const built = buildCandidate(params);
    const delivery = built.components.delivery!;
    expect(delivery.contact.intercept.ODI_MIDDLE).toEqual({ MISS: 2, PAD: 2, GROUND: 0, AERIAL: 2, EDGE: 2, HIT_WICKET: -16000 });
    expect(delivery.contact.intercept.T20_EARLY).toBeUndefined();
    expect(delivery.catchOpportunityPhaseBp?.ODI_LATE).toEqual({ AERIAL: 3, EDGE: 3 });
    expect(delivery.runs).toEqual(CALIBRATED_T20_03_DELIVERY_PACK.runs);
    expect(built.components.skill!.runs).toEqual(CALIBRATED_T20_PACK.runs);
    expect(built.components.skill!.centres.POWER).toBe(60);
    expect(JSON.stringify([CALIBRATED_T20_PACK, CALIBRATED_T20_03_DELIVERY_PACK, CALIBRATED_T20_TACTICS_PACK, MODEL_REGISTRY])).toBe(before);
    // ADR 045 registered calibrated-odi-01 from the research candidate s4b-3; building a research candidate never adds a model.
    expect(Object.keys(MODEL_REGISTRY)).toEqual(["synthetic-alpha-01", "calibrated-t20-01", "calibrated-t20-02", "calibrated-t20-03", "calibrated-odi-01",
      // ADR 048: calibrated-t20-04, registered by its release, not by this research harness.
      // ADR 051: calibrated-t20-05, for new T20 exhibitions (t20-05-engine.test.ts).
      // ADR 054: calibrated-t20-06, for careers (t20-06-model.test.ts).
      "calibrated-t20-04", "calibrated-t20-05", "calibrated-t20-06"]);
  });
});
