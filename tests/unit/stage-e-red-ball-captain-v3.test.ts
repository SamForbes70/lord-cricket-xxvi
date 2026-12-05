import { describe, expect, it } from "vitest";
import { createRed5Session, executeRed5Command } from "@lcxxvi/simulation";
import { matchRecord, modelChoice, playMatch, setupFor } from "../../scripts/stage-e/e1-red-game.js";
import { researchCaptainV2Step } from "../../scripts/stage-e/e2-captain.js";
import {
  captainMetrics, captainObjective, researchCaptainStep, V2_RULES, V3_FIXED, V3_GRID, V3_OBJECTIVE_TERMS, v3EnforceFollowOn, v3GridPoint,
  v3ShouldDeclare, type V3Params,
} from "../../scripts/stage-e/e3-captain.js";
import { chooseV3, type Scored } from "../../scripts/stage-e/e3-tune.js";
import { emptyInnings, type RedMatchRecord } from "../../scripts/stage-e/red-ball-metrics.js";

/** Stage E slice E3 (research only): the V3 red-ball captain's rules, its grid, its objective and its choice rule. */
const at = (day: number, dayOvers: number) => ({ day, localSeconds: 10 * 3600, dayLegalBalls: dayOvers * 6, finalHourActive: false, finalHourBallsRemaining: 0 });
const P: V3Params = { ...V3_FIXED, firstRuns: 450, thirdRate: 2.5, thirdBigLead: 400 };
const CASE = { caseId: "e3-test", seed: "e3-test-seed-0001", teamIds: ["team-03", "team-04"], groundId: "ground-01" };

describe("Stage E E3 research captain V3", () => {
  it("registers eight grid points over the first-innings score, the third-innings rate and the big lead", () => {
    expect(Object.keys(V3_GRID)).toEqual(["g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8"]);
    expect(V3_GRID.g1).toEqual({ ...V3_FIXED, firstRuns: 450, thirdRate: 2.5, thirdBigLead: 400 });
    expect(V3_GRID.g8).toEqual({ ...V3_FIXED, firstRuns: 500, thirdRate: 3.0, thirdBigLead: 450 });
    expect(new Set(Object.values(V3_GRID).map((p) => JSON.stringify(p))).size).toBe(8);
    expect(() => v3GridPoint("g9")).toThrow("UNKNOWN_V3_GRID_POINT");
  });

  it("declares a first innings at the cap, or at the declaration score with the tail in or a long innings", () => {
    const first = (runs: number, wickets: number, overs: number) => ({ inningsIndex: 0, inningsRuns: runs, inningsLegalBalls: overs * 6, wicketsLost: wickets, leadRuns: runs, ...at(2, 40) });
    expect(v3ShouldDeclare(first(449, 8, 120), P)).toBe(false);
    expect(v3ShouldDeclare(first(450, 6, 120), P)).toBe(true);
    expect(v3ShouldDeclare(first(520, 5, 140), P)).toBe(false); // top order still in, innings not long
    expect(v3ShouldDeclare(first(520, 5, 150), P)).toBe(true); // 150 overs
    expect(v3ShouldDeclare(first(599, 3, 130), P)).toBe(false);
    expect(v3ShouldDeclare(first(600, 3, 130), P)).toBe(true); // the cap
    expect(v3ShouldDeclare(first(700, 10, 170), P)).toBe(false); // all out
  });

  it("sets third-innings targets from the lead and the time left, never with under 60 overs", () => {
    const third = (lead: number, day: number, dayOvers: number) => ({ inningsIndex: 2, inningsRuns: 200, inningsLegalBalls: 300, wicketsLost: 5, leadRuns: lead, ...at(day, dayOvers) });
    expect(v3ShouldDeclare(third(249, 4, 80), P)).toBe(false); // R = 100: needs 250
    expect(v3ShouldDeclare(third(250, 4, 80), P)).toBe(true);
    expect(v3ShouldDeclare(third(399, 3, 0), P)).toBe(false); // R = 270: below 2.5 x R and below 400
    expect(v3ShouldDeclare(third(400, 3, 0), P)).toBe(true); // 400 or more with at least 90 overs left
    expect(v3ShouldDeclare(third(400, 5, 40), P)).toBe(false); // R = 50
    expect(v3ShouldDeclare(third(-20, 4, 80), P)).toBe(false); // behind
    expect(v3ShouldDeclare({ ...third(400, 4, 80), inningsIndex: 1 }, P)).toBe(false);
    expect(v3ShouldDeclare({ ...third(400, 4, 80), inningsIndex: 3 }, P)).toBe(false);
    expect(v3ShouldDeclare(third(300, 4, 80), { ...P, thirdRate: 3.0 })).toBe(true);
    expect(v3ShouldDeclare(third(299, 4, 80), { ...P, thirdRate: 3.0 })).toBe(false);
  });

  it("enforces the follow-on from the lead only", () => {
    expect(v3EnforceFollowOn(299, P)).toBe(false);
    expect(v3EnforceFollowOn(300, P)).toBe(true);
  });

  it("is E2's V2 step for step when given V2's rules", () => {
    // Walk one whole match in the engine under V2, checking the generic step at every state.
    let session = createRed5Session(setupFor(CASE, 0));
    let n = 0;
    while (session.core.phase !== "COMPLETE") {
      const v2 = researchCaptainV2Step(session);
      expect(researchCaptainStep(session, V2_RULES)).toEqual(v2);
      session = executeRed5Command(session, v2).session;
      n += 1;
      if (n > 40000) throw new Error("NO_PROGRESS");
    }
    expect(n).toBeGreaterThan(100);
  }, 180_000);

  it("plays V3 to a result with a candidate", () => {
    const v3 = playMatch(setupFor(CASE, 1), "captain-v3:g1", modelChoice("docs/pavilion/stage-e/fit-e2/f6-pack.json"));
    expect(v3.core.phase).toBe("COMPLETE");
    expect(matchRecord(v3, "v3").innings.length).toBeGreaterThan(0);
  }, 120_000);

  it("scores the captain objective on train-scaled terms and chooses the smallest, ties to the earlier point", () => {
    const inn = (bat: string, bowl: string, runs: number, wickets: number, end: RedMatchRecord["innings"][number]["end"], target: number | null = null) =>
      ({ ...emptyInnings(bat, bowl, target), runs, wickets, legalBalls: 600, end });
    const m: RedMatchRecord = { matchId: "a", date: null, teams: ["A", "B"], result: "WIN", winner: "A", winBy: "RUNS",
      innings: [inn("A", "B", 610, 6, "DECLARED"), inn("B", "A", 300, 10, "ALL_OUT"), inn("A", "B", 200, 4, "DECLARED"), inn("B", "A", 250, 10, "ALL_OUT", 511)] };
    const g = captainMetrics([m]);
    expect(g["inn1.600plus.rate"]).toBe(1);
    expect(g["inn1.declared.runs.mean"]).toBe(610);
    expect(g["target350.perMatch.rate"]).toBe(1);
    expect(g["chase350.perMatch.rate"]).toBe(0);
    const same = captainObjective(g, g);
    expect(same.J).toBe(0);
    expect(Object.keys(same.terms)).toEqual(V3_OBJECTIVE_TERMS.map(([id]) => id));
    const off = captainObjective({ ...g, "result.draw.rate": g["result.draw.rate"]! + 0.0305 }, g);
    expect(off.J).toBeCloseTo(1, 6);
    const s = (point: string, J: number): Scored => ({ point, J, trainWithin: 0, matches: 1, terms: {} });
    expect(chooseV3([s("g3", 5), s("g1", 4), s("g2", 4)]).point).toBe("g1");
    expect(chooseV3([s("g8", 2), s("g1", 4)]).point).toBe("g8");
  });
});
