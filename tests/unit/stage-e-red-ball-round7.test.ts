import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deliveries, matchRecord, modelChoice, playMatch, setupFor } from "../../scripts/stage-e/e1-red-game.js";
import { E5_OBJECTIVE_TERMS } from "../../scripts/stage-e/e5-fit.js";
import { catchDeltaBp, E5_CANDIDATE_MODEL_ID, type E5Params } from "../../scripts/stage-e/e5-candidate.js";
import { V3_OBJECTIVE_TERMS } from "../../scripts/stage-e/e3-captain.js";
import { V5_CHOSEN_POINT } from "../../scripts/stage-e/e6-captain.js";
import { assertMeasurementFile } from "../../scripts/stage-e/e7-analyse.js";
import {
  buildE7Candidate, componentsSha256, E7_BASE_PACK, E7_BASE_PARAMS, E7_CANDIDATE_MODEL_ID, F7_COMPONENTS_SHA256, h0Params, lateWicketTerm, type E7Params,
} from "../../scripts/stage-e/e7-candidate.js";
import {
  allTargetsWithin, assertFitFile, assertTrainOnlyArgs, chooseE7, E7_BOUND, E7_CAPTAIN_POINT, E7_CHOSEN_CANDIDATE, E7_DRIVER, E7_EARLIER_ROUND_REPEATS,
  E7_FIT_REPEATS, E7_MAX_STEPS, E7_MEASUREMENT_REPEATS, E7_OBJECTIVE_TERMS, E7_SMOKE_REPEAT, E7_STEP_TARGETS, lateWicketsByInnings, nextParams, objective,
  stepBase, type E7Fitted,
} from "../../scripts/stage-e/e7-fit.js";
import { emptyDismissals, emptyPhase, type RedMatchRecord } from "../../scripts/stage-e/red-ball-metrics.js";

/** Stage E slice E7 (research only): the late-wicket model step f8 on f7, its seeds, objective, step and choice rules. */
const f7 = JSON.parse(readFileSync(E7_BASE_PARAMS, "utf8")) as E5Params;
const CASE = { caseId: "e7-test", seed: "e7-test-seed-0001", teamIds: ["team-03", "team-06"], groundId: "ground-02" };
const withLate = (wicket: number, wicketI4: number, candidate = "t"): E7Params => ({ ...h0Params(f7), candidate, late: { wicket, wicketI4 } });

describe("Stage E E7 late-wicket model step", () => {
  it("uses only fresh seeds: fitting 100 to 103, measurement 110 to 119, smoke 98, none played by an earlier round", () => {
    expect(E7_EARLIER_ROUND_REPEATS).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 21, 22, 23, 30, 31, 32, 33, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53,
      60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 95, 96, 97,
    ]);
    expect(E7_FIT_REPEATS).toEqual([100, 101, 102, 103]);
    expect(E7_MEASUREMENT_REPEATS).toEqual([110, 111, 112, 113, 114, 115, 116, 117, 118, 119]);
    expect(E7_SMOKE_REPEAT).toBe(98);
    const fresh = [...E7_FIT_REPEATS, ...E7_MEASUREMENT_REPEATS, E7_SMOKE_REPEAT];
    for (const r of fresh) expect(E7_EARLIER_ROUND_REPEATS).not.toContain(r);
    expect(new Set(fresh).size).toBe(fresh.length);
  });

  it("fixes captain V5 at q4 on both sides", () => {
    expect(E7_CAPTAIN_POINT).toBe("q4");
    expect(V5_CHOSEN_POINT).toBe("q4");
    expect(E7_DRIVER).toBe("captain-v5:q4");
    expect(E7_CHOSEN_CANDIDATE === null || /^h[0-6]$/.test(E7_CHOSEN_CANDIDATE)).toBe(true);
  });

  it("refuses a fitting or measurement file off its seeds or model, and a fitting argument naming validation or the holdout", () => {
    const f = (repeats: number[], model = E7_CANDIDATE_MODEL_ID) => ({ repeats, model });
    expect(() => assertFitFile(f([100, 103]), "t")).not.toThrow();
    expect(() => assertFitFile(f([100, 101], E5_CANDIDATE_MODEL_ID), "t")).toThrow("NOT_AN_E7_CANDIDATE");
    expect(() => assertFitFile(f([80, 81]), "t")).toThrow("SEED_NOT_FRESH");
    expect(() => assertFitFile(f([110, 111]), "t")).toThrow("NOT_A_FIT_REPEAT");
    expect(() => assertFitFile(f([98, 98]), "t")).toThrow("NOT_A_FIT_REPEAT");
    expect(() => assertMeasurementFile(f([110, 119]), "m")).not.toThrow();
    expect(() => assertMeasurementFile(f([110, 119], E5_CANDIDATE_MODEL_ID), "m")).not.toThrow();
    expect(() => assertMeasurementFile(f([110, 119], "calibrated-red-ball-02"), "m")).toThrow("NOT_F8_OR_F7");
    expect(() => assertMeasurementFile(f([102, 103]), "m")).toThrow("NOT_A_MEASUREMENT_REPEAT");
    expect(() => assertMeasurementFile(f([88, 89]), "m")).toThrow("SEED_NOT_FRESH");
    expect(() => assertMeasurementFile({ model: E7_CANDIDATE_MODEL_ID }, "m")).toThrow("NO_REPEATS");
    expect(() => assertTrainOnlyArgs(["step", "/d/real-train.json", "/f/h1-params.json", "h1", "/f/h0-params.json:/d/fit/h0/records.json"])).not.toThrow();
    expect(() => assertTrainOnlyArgs(["objective", "/d/real-validation.json", "/d/x.json"])).toThrow("HOLDOUT_REFUSED");
    expect(() => assertTrainOnlyArgs(["choose", "/d/real-holdout.json"])).toThrow("HOLDOUT_REFUSED");
  });

  it("with both late terms 0 gives f7's components exactly (same SHA-256)", () => {
    const h0 = buildE7Candidate(h0Params(f7));
    const f7Pack = JSON.parse(readFileSync(E7_BASE_PACK, "utf8")) as { components: unknown; componentsSha256: string };
    expect(f7Pack.componentsSha256).toBe(F7_COMPONENTS_SHA256);
    expect(h0.components).toEqual(f7Pack.components);
    expect(componentsSha256(h0.components)).toBe(F7_COMPONENTS_SHA256);
    expect(h0.modelId).toBe(E7_CANDIDATE_MODEL_ID);
    expect(h0Params(f7).late).toEqual({ wicket: 0, wicketI4: 0 });
  });

  it("puts L in overs 81 on of innings 1, 3 and 4 and L4 in innings 4 only, with E5's tied catch chance, and touches nothing else", () => {
    const base = buildE7Candidate(h0Params(f7)).components.delivery as unknown as Record<string, Record<string, Record<string, unknown>>>;
    const d = buildE7Candidate(withLate(500, 300)).components.delivery as unknown as Record<string, Record<string, Record<string, unknown>>>;
    const t = withLate(500, 300);
    expect([1, 2, 3, 4].map((n) => lateWicketTerm(t, n as 1 | 2 | 3 | 4))).toEqual([-1200 + 500, 0, 500, 1400 + 800]);
    expect(d.dismissalPhaseBp!.RED_LATE_I1).toEqual({ BOWLED: -18500 - 700, LBW: -16400 - 700 });
    expect(d.dismissalPhaseBp!.RED_LATE_I3).toEqual({ BOWLED: -18500 + 500, LBW: -16400 + 500 });
    expect(d.dismissalPhaseBp!.RED_LATE_I4).toEqual({ BOWLED: -18500 + 2200, LBW: -16400 + 2200 });
    expect(d.catchOpportunityPhaseBp!.RED_LATE_I1).toEqual({ AERIAL: -1050 + catchDeltaBp(-700), EDGE: -1050 + catchDeltaBp(-700) });
    expect(d.catchOpportunityPhaseBp!.RED_LATE_I3).toEqual({ AERIAL: -1050 + catchDeltaBp(500), EDGE: -1050 + catchDeltaBp(500) });
    expect(d.catchOpportunityPhaseBp!.RED_LATE_I4).toEqual({ AERIAL: -1050 + catchDeltaBp(2200), EDGE: -1050 + catchDeltaBp(2200) });
    // Innings 2 (the sub-phase's own value), early and middle overs, run scoring and everything else are f7's.
    for (const map of ["dismissalPhaseBp", "catchOpportunityPhaseBp"]) {
      const { RED_LATE_I1: _a, RED_LATE_I3: _b, RED_LATE_I4: _c, ...rest } = d[map]!;
      const { RED_LATE_I1: _x, RED_LATE_I4: _y, ...baseRest } = base[map]!;
      void _a; void _b; void _c; void _x; void _y;
      expect(rest).toEqual(baseRest);
    }
    const strip = (x: Record<string, unknown>) => { const { dismissalPhaseBp: _p, catchOpportunityPhaseBp: _q, ...r } = x; void _p; void _q; return r; };
    expect(strip(d)).toEqual(strip(base));
    // Only L4: innings 3 gets no key and innings 1 stays f7's.
    const only4 = buildE7Candidate(withLate(0, 400)).components.delivery as unknown as Record<string, Record<string, unknown>>;
    expect(only4.dismissalPhaseBp!.RED_LATE_I3).toBeUndefined();
    expect(only4.dismissalPhaseBp!.RED_LATE_I1).toEqual(base.dismissalPhaseBp!.RED_LATE_I1);
  });

  it("J8 is J5's 37 terms plus J_cap's 13, no id twice, and includes the late and fourth-innings wicket rates", () => {
    expect(E7_OBJECTIVE_TERMS).toHaveLength(50);
    expect(E7_OBJECTIVE_TERMS).toEqual([...E5_OBJECTIVE_TERMS, ...V3_OBJECTIVE_TERMS]);
    const ids = E7_OBJECTIVE_TERMS.map(([id]) => id);
    expect(new Set(ids).size).toBe(50);
    for (const id of ["overs81on.wicketsPer10Overs", "inn4.wicketsPer10Overs", "result.draw.rate", "chase.draw.rate"]) expect(ids).toContain(id);
    const real = Object.fromEntries(ids.map((id) => [id, 1]));
    expect(objective(real, real).J).toBe(0);
    expect(objective(real, { ...real, "result.draw.rate": 1.0305 }).J).toBeCloseTo(1, 3);
    expect(objective(real, { ...real, "chase.win.rate": NaN }).J).toBe(1e6);
  });

  it("computes the late wicket rate of each innings from the records' phase counts", () => {
    const inn = (legal: number, wkts: number) => {
      const phases = [emptyPhase(), emptyPhase(), emptyPhase()] as RedMatchRecord["innings"][number]["phases"];
      phases[2].legal = legal; phases[2].wkts = wkts;
      return { battingTeam: "a", bowlingTeam: "b", runs: 0, wickets: wkts, legalBalls: 480 + legal, end: "ALL_OUT" as const, target: null, phases, fow: [], dismissals: emptyDismissals() };
    };
    const rec = (innings: RedMatchRecord["innings"], result: RedMatchRecord["result"] = "DRAW"): RedMatchRecord => ({ matchId: "x", date: null, teams: ["a", "b"], result, winner: null, winBy: null, innings });
    const m = lateWicketsByInnings([rec([inn(60, 1), inn(0, 0), inn(120, 3), inn(30, 2)]), rec([inn(60, 2)]), rec([inn(600, 60)], "NO_RESULT")]);
    expect(m["inn1.overs81on.wicketsPer10Overs"]).toBeCloseTo((60 * 3) / 120, 9);
    expect(m["inn2.overs81on.wicketsPer10Overs"]).toBeNaN();
    expect(m["inn3.overs81on.wicketsPer10Overs"]).toBeCloseTo(1.5, 9);
    expect(m["inn4.overs81on.wicketsPer10Overs"]).toBeCloseTo(4, 9);
  });

  it("steps L toward the pooled late rate and E4 = L + L4 toward the fourth innings' late rate, bounded and rounded", () => {
    expect(E7_STEP_TARGETS.late).toMatchObject({ metric: "overs81on.wicketsPer10Overs", slope: 0.5, tolerance: 0.025 });
    expect(E7_STEP_TARGETS.lateI4).toMatchObject({ metric: "inn4.overs81on.wicketsPer10Overs", slope: 0.8, tolerance: 0.05 });
    expect(E7_BOUND).toBe(5000);
    expect(E7_MAX_STEPS).toBe(6);
    const real = { "overs81on.wicketsPer10Overs": 1.156, "inn4.overs81on.wicketsPer10Overs": 1.633 };
    const fit = (p: E7Params, late81: number, late4: number, fitJ: number): E7Fitted => ({ params: p, metrics: { "overs81on.wicketsPer10Overs": late81, "inn4.overs81on.wicketsPer10Overs": late4 }, fitJ });
    const h0 = fit(withLate(0, 0, "h0"), 1.069, 1.3, 100);
    // Default slopes: L = 10,000 ln(1.156 / 1.069) / 0.5 = 1,565 -> 1,600; E4 = 10,000 ln(1.633 / 1.3) / 0.8 = 2,850; L4 = 2,850 - 1,600 = 1,250 -> 1,300.
    const h1 = nextParams(real, [h0], "h1");
    expect(h1.candidate).toBe("h1");
    expect(h1.late).toEqual({ wicket: 1600, wicketI4: 1300 });
    expect(h1.innings).toEqual(f7.innings);
    // Secants: L 1,600 moved the pooled rate to 1.12 (slope ln(1.12/1.069)/0.16 = 0.291); E4 2,900 moved the innings-4 rate to 1.5 (slope 0.4809).
    const h1f = fit(h1, 1.12, 1.5, 60);
    const h2 = nextParams(real, [h0, h1f], "h2");
    const sL = Math.log(1.12 / 1.069) / 0.16, s4 = Math.log(1.5 / 1.3) / 0.29;
    const L = Math.round((1600 + (10000 * Math.log(1.156 / 1.12)) / sL) / 100) * 100;
    const E4 = 2900 + (10000 * Math.log(1.633 / 1.5)) / s4;
    expect(h2.late).toEqual({ wicket: L, wicketI4: Math.round((E4 - L) / 100) * 100 });
    // A worse candidate halves the factor and the base stays the best.
    expect(stepBase([h0, h1f, fit(h2, 1.2, 1.7, 80)])).toMatchObject({ base: h1f, factor: 0.5 });
    // Bounds.
    const wild = nextParams({ "overs81on.wicketsPer10Overs": 100, "inn4.overs81on.wicketsPer10Overs": 0.001 }, [h0], "hx");
    expect(wild.late).toEqual({ wicket: 5000, wicketI4: -5000 });
    // Early stop.
    expect(allTargetsWithin(real, { "overs81on.wicketsPer10Overs": 1.156 * 1.02, "inn4.overs81on.wicketsPer10Overs": 1.633 * 0.96 })).toBe(true);
    expect(allTargetsWithin(real, { "overs81on.wicketsPer10Overs": 1.156 * 1.03, "inn4.overs81on.wicketsPer10Overs": 1.633 })).toBe(false);
    expect(allTargetsWithin(real, { "overs81on.wicketsPer10Overs": 1.156, "inn4.overs81on.wicketsPer10Overs": 1.633 * 1.06 })).toBe(false);
  });

  it("chooses the smallest J8 among every evaluated candidate, h0 included, ties to the earlier", () => {
    expect(chooseE7([{ candidate: "h0", fitJ: 50 }, { candidate: "h1", fitJ: 30 }, { candidate: "h2", fitJ: 30 }])).toBe("h1");
    expect(chooseE7([{ candidate: "h0", fitJ: 10 }, { candidate: "h1", fitJ: 30 }])).toBe("h0");
    expect(() => chooseE7([])).toThrow("E7_CHOICE_NEEDS_A_CANDIDATE");
  });

  it("h0 plays f7's match delivery for delivery under V5 at q4; a late term changes only deliveries from the first late over on", () => {
    const setup = setupFor(CASE, 0);
    const h0 = buildE7Candidate(h0Params(f7));
    const a = playMatch(setup, E7_DRIVER, { id: h0.modelId, components: h0.components });
    const b = playMatch(setup, E7_DRIVER, modelChoice(E7_BASE_PACK));
    expect(deliveries(a)).toEqual(deliveries(b));
    expect(matchRecord(a, "m")).toEqual(matchRecord(b, "m"));
    const t = buildE7Candidate(withLate(3000, 2000));
    const c = playMatch(setup, E7_DRIVER, { id: t.modelId, components: t.components });
    expect(c.core.phase).toBe("COMPLETE");
    // Up to the first ball of innings 1's 81st over the two matches are identical.
    const db = deliveries(b), dc = deliveries(c);
    let legal = 0, k = 0;
    while (k < db.length && db[k]!.inningsIndex === 0 && legal < 480) { if (db[k]!.legalBall) legal += 1; k += 1; }
    expect(k).toBeGreaterThan(400);
    expect(dc.slice(0, k)).toEqual(db.slice(0, k));
    expect(matchRecord(c, "m")).not.toEqual(matchRecord(b, "m"));
  }, 300_000);
});
