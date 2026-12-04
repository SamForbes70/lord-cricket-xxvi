import { describe, expect, it } from "vitest";
import type { Red5Command } from "@lcxxvi/contracts";
import type { Red5Session } from "@lcxxvi/simulation";
import {
  cleanBowlingPlan, componentsForSubPhase, matchRecord, modelChoice, playMatch, setupFor, subPhaseOf,
} from "../../scripts/stage-e/e1-red-game.js";
import type { ResearchComponents } from "../../scripts/stage-d/odi-research-generator.js";

/**
 * Stage E slice E1 (research only): the red-ball harness reproduces the real red-ball engine through the research path,
 * so a candidate measured through it is measured in the game's own engine. Nothing here changes any game file.
 */
const CASE = { caseId: "e1-test", seed: "e1-test-seed-0001", teamIds: ["team-01", "team-02"], groundId: "ground-01" };
const strip = (s: Red5Session) => (s.events as unknown as { type: string; payload: { event?: Record<string, unknown> } }[])
  .filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.payload.event);

describe("Stage E E1 red-ball harness", () => {
  it("with no components reproduces synthetic-alpha-01 in the real red-ball engine, delivery for delivery", () => {
    const setup = setupFor(CASE, 0);
    const real = playMatch(setup, "captain", modelChoice("synthetic-alpha-01"));
    const research = playMatch(setup, "captain", modelChoice("research-identity"));
    expect(strip(research).length).toBeGreaterThan(500);
    expect(strip(research)).toEqual(strip(real));
    expect(matchRecord(research, "x")).toEqual(matchRecord(real, "x"));
    expect(research.core.result).toEqual(real.core.result);
  }, 120_000);

  it("plays the autopilot and the seeded-weather arm to a result", () => {
    const setup = setupFor(CASE, 1);
    const auto = playMatch(setup, "autopilot", modelChoice("synthetic-alpha-01"));
    expect(auto.core.phase).toBe("COMPLETE");
    const wet = playMatch(setup, "captain", modelChoice("synthetic-alpha-01"), true);
    expect(wet.core.phase).toBe("COMPLETE");
    expect(matchRecord(wet, "w").innings.length).toBeGreaterThan(0);
  }, 120_000);

  it("plays the E2 research captain V2 and the A11 team-spread arm to a result with a candidate", () => {
    const setup = setupFor(CASE, 2);
    const cand = modelChoice("docs/pavilion/stage-e/fit-e2/f6-pack.json");
    const v2 = playMatch(setup, "captain-v2", cand);
    expect(v2.core.phase).toBe("COMPLETE");
    expect(matchRecord(v2, "v2").innings.length).toBeGreaterThan(0);
    const spread = playMatch(setup, "captain", cand, false, 8);
    expect(spread.core.phase).toBe("COMPLETE");
    expect(() => playMatch(setup, "captain", modelChoice("synthetic-alpha-01"), false, 4)).toThrow("TEAM_SPREAD_NEEDS_A_CANDIDATE");
  }, 180_000);

  it("drops only the stray event type from a bowling-plan command", () => {
    const cmd = { commandId: "c", expectedRevision: 1, actorId: "AI:team-01", kind: "SET_BOWLING_PLAN",
      payload: { type: "BOWLING_PLAN_CHANGED", bowlerId: "p1", line: "STUMPS", length: "FULL", variationId: "stock", effort: "NORMAL" } } as unknown as Red5Command;
    expect(cleanBowlingPlan(cmd).payload).toEqual({ bowlerId: "p1", line: "STUMPS", length: "FULL", variationId: "stock", effort: "NORMAL" });
    const other = { commandId: "d", expectedRevision: 1, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "OVER" } } as unknown as Red5Command;
    expect(cleanBowlingPlan(other)).toBe(other);
  });

  it("selects the sub-phase values of a candidate under the engine's RED_BALL key", () => {
    expect([subPhaseOf(0), subPhaseOf(119), subPhaseOf(120), subPhaseOf(479), subPhaseOf(480)]).toEqual(["RED_EARLY", "RED_EARLY", "RED_MIDDLE", "RED_MIDDLE", "RED_LATE"]);
    const ic = (n: number) => ({ MISS: n, PAD: n, GROUND: 0, AERIAL: 0, EDGE: 0, HIT_WICKET: 0 });
    const comps = { skill: null, tactics: null, delivery: {
      contact: { intercept: { RED_EARLY: ic(1), RED_MIDDLE: ic(2), RED_LATE: ic(3) }, aggression: ic(0) },
      dismissalPhaseBp: { RED_EARLY: { BOWLED: 10, LBW: 10 }, RED_MIDDLE: { BOWLED: 20, LBW: 20 }, RED_LATE: { BOWLED: 30, LBW: 30 } },
      legalityBp: { WIDE: 5, NO_BALL: 6 },
    } } as unknown as ResearchComponents;
    const mid = componentsForSubPhase(comps, "RED_MIDDLE").delivery!;
    expect(mid.contact.intercept).toEqual({ RED_BALL: ic(2) });
    expect(mid.dismissalPhaseBp).toEqual({ RED_BALL: { BOWLED: 20, LBW: 20 } });
    expect(mid.legalityBp).toEqual({ WIDE: 5, NO_BALL: 6 });
    expect(componentsForSubPhase(comps, "RED_MIDDLE")).toBe(componentsForSubPhase(comps, "RED_MIDDLE"));
    expect(comps.delivery!.contact.intercept).toHaveProperty("RED_EARLY");
  });
});
