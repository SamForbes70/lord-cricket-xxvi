import { describe, expect, it } from "vitest";
import { createRed5Session, executeRed5Command } from "@lcxxvi/simulation";
import { driverStep, matchRecord, modelChoice, playMatch, setupFor } from "../../scripts/stage-e/e1-red-game.js";
import { researchCaptainV3Step, v3EnforceFollowOn, v3ShouldDeclare, V3_GRID } from "../../scripts/stage-e/e3-captain.js";
import type { Scored } from "../../scripts/stage-e/e3-tune.js";
import {
  E4_MEASUREMENT_REPEATS, E4_SMOKE_REPEAT, E4_TUNING_REPEATS, EARLIER_ROUND_REPEATS, readinessVerdict, researchCaptainV4Step, V4_BASE, V4_GRID,
  v4GridPoint,
} from "../../scripts/stage-e/e4-captain.js";
import { verdicts } from "../../scripts/stage-e/e4-analyse.js";
import { chooseV4 } from "../../scripts/stage-e/e4-tune.js";

/** Stage E slice E4 (research only): the V4 red-ball captain's grid, seeds, choice rule and readiness verdict. */
const at = (day: number, dayOvers: number) => ({ day, localSeconds: 10 * 3600, dayLegalBalls: dayOvers * 6, finalHourActive: false, finalHourBallsRemaining: 0 });
const CASE = { caseId: "e4-test", seed: "e4-test-seed-0001", teamIds: ["team-05", "team-06"], groundId: "ground-02" };

describe("Stage E E4 research captain V4", () => {
  it("registers six grid points over the follow-on lead and κ, everything else as V3 at g4", () => {
    expect(V4_BASE).toEqual(V3_GRID.g4);
    expect(V4_BASE).toMatchObject({ firstRuns: 450, firstWickets: 6, firstOvers: 150, firstCap: 600, thirdRate: 3.0, thirdBigLead: 450, thirdMinOvers: 60, thirdBigMinOvers: 90, followOnLead: 300 });
    expect(Object.keys(V4_GRID)).toEqual(["p1", "p2", "p3", "p4", "p5", "p6"]);
    expect(Object.values(V4_GRID).map((p) => [p.followOnLead, p.thirdRate])).toEqual([[225, 3], [225, 3.5], [225, 4], [250, 3], [250, 3.5], [250, 4]]);
    for (const p of Object.values(V4_GRID)) expect({ ...p, followOnLead: 300, thirdRate: 3.0 }).toEqual(V4_BASE);
    expect(() => v4GridPoint("p7")).toThrow("UNKNOWN_V4_GRID_POINT");
  });

  it("enforces the follow-on at the point's lead and sets third-innings targets at its κ", () => {
    expect(v3EnforceFollowOn(224, V4_GRID.p1!)).toBe(false);
    expect(v3EnforceFollowOn(225, V4_GRID.p1!)).toBe(true);
    expect(v3EnforceFollowOn(249, V4_GRID.p4!)).toBe(false);
    expect(v3EnforceFollowOn(250, V4_GRID.p4!)).toBe(true);
    const third = (lead: number, day: number, dayOvers: number) => ({ inningsIndex: 2, inningsRuns: 200, inningsLegalBalls: 300, wicketsLost: 5, leadRuns: lead, ...at(day, dayOvers) });
    // R = 100 overs left (day 4 after 80 overs).
    expect(v3ShouldDeclare(third(349, 4, 80), V4_GRID.p2!)).toBe(false);
    expect(v3ShouldDeclare(third(350, 4, 80), V4_GRID.p2!)).toBe(true);
    expect(v3ShouldDeclare(third(399, 4, 80), V4_GRID.p3!)).toBe(false);
    expect(v3ShouldDeclare(third(400, 4, 80), V4_GRID.p3!)).toBe(true);
    // The big lead of 450 with 90 or more overs left still applies whatever κ is.
    expect(v3ShouldDeclare(third(450, 3, 0), V4_GRID.p3!)).toBe(true);
    expect(v3ShouldDeclare(third(449, 3, 0), V4_GRID.p3!)).toBe(false);
  });

  it("uses only fresh seeds: no tuning or measurement repeat was played by an earlier round", () => {
    const fresh = [...E4_TUNING_REPEATS, ...E4_MEASUREMENT_REPEATS, E4_SMOKE_REPEAT];
    for (const r of fresh) expect(EARLIER_ROUND_REPEATS).not.toContain(r);
    expect(new Set(fresh).size).toBe(fresh.length);
    expect(E4_TUNING_REPEATS).toEqual([30, 31, 32, 33]);
    expect(E4_MEASUREMENT_REPEATS).toEqual([40, 41, 42, 43, 44, 45, 46, 47, 48, 49]);
  });

  it("chooses the smallest J_cap among p1 to p6 only, ties to the earlier point", () => {
    const s = (point: string, J: number): Scored => ({ point, J, trainWithin: 0, matches: 1, terms: {} });
    const all = (js: number[]) => js.map((J, i) => s(`p${i + 1}`, J));
    expect(chooseV4([...all([9, 8, 7, 6, 5, 4]), s("ref", 1)]).point).toBe("p6");
    expect(chooseV4(all([3, 2, 2, 5, 5, 5])).point).toBe("p2");
    expect(() => chooseV4(all([1, 2, 3, 4, 5]))).toThrow("V4_CHOICE_NEEDS_EVERY_GRID_POINT");
  });

  it("judges readiness by 5 of 7 and a band floor of max(31, the current captain's count less 2)", () => {
    expect(readinessVerdict(5, 31, 33)).toEqual({ floor: 31, pass1: true, pass2: true, ready: true });
    expect(readinessVerdict(5, 31, 34)).toEqual({ floor: 32, pass1: true, pass2: false, ready: false });
    expect(readinessVerdict(4, 40, 30)).toEqual({ floor: 31, pass1: false, pass2: true, ready: false });
    const arm = (inside: number, within: number) => ({ readiness: { inside }, gaps: { train: { within } } });
    const v = verdicts({ V4: arm(6, 33), V1: arm(2, 35) }, "V1");
    expect(v.V4).toMatchObject({ floor: 33, ready: true });
    expect(v.V1).toMatchObject({ floor: 33, ready: false });
    expect(() => verdicts({ V4: arm(6, 33) }, "V1")).toThrow("UNKNOWN_CURRENT_ARM");
  });

  it("is V3 command for command at follow-on lead 300 and κ 3.0", () => {
    let session = createRed5Session(setupFor(CASE, 0));
    const v3 = researchCaptainV3Step(V3_GRID.g4!), v4 = researchCaptainV4Step({ ...V4_GRID.p1!, followOnLead: 300, thirdRate: 3.0 });
    let n = 0;
    while (session.core.phase !== "COMPLETE") {
      const c = v3(session);
      expect(v4(session)).toEqual(c);
      session = executeRed5Command(session, c).session;
      n += 1;
      if (n > 40000) throw new Error("NO_PROGRESS");
    }
    expect(n).toBeGreaterThan(100);
  }, 180_000);

  it("plays V4 to a result with a candidate through the harness driver", () => {
    expect(() => driverStep("captain-v4:p9")).toThrow("UNKNOWN_V4_GRID_POINT");
    const s = playMatch(setupFor(CASE, 1), "captain-v4:p1", modelChoice("docs/pavilion/stage-e/fit-e2/f6-pack.json"));
    expect(s.core.phase).toBe("COMPLETE");
    expect(matchRecord(s, "v4").innings.length).toBeGreaterThan(0);
  }, 120_000);
});
