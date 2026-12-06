import { describe, expect, it } from "vitest";
import { createRed5Session, executeRed5Command } from "@lcxxvi/simulation";
import { driverStep, matchRecord, modelChoice, playMatch, researchAdvance, setupFor } from "../../scripts/stage-e/e1-red-game.js";
import { v3EnforceFollowOn, v3ShouldDeclare } from "../../scripts/stage-e/e3-captain.js";
import type { Scored } from "../../scripts/stage-e/e3-tune.js";
import { V4_GRID } from "../../scripts/stage-e/e4-captain.js";
import { verdicts } from "../../scripts/stage-e/e4-analyse.js";
import { E5_CANDIDATE_MODEL_ID } from "../../scripts/stage-e/e5-candidate.js";
import { assertMeasurementFile } from "../../scripts/stage-e/e6-analyse.js";
import {
  E6_EARLIER_ROUND_REPEATS, E6_MEASUREMENT_REPEATS, E6_MODEL_PACK, E6_SMOKE_REPEAT, E6_TUNING_REPEATS, researchCaptainV5Step, V5_CHOSEN_POINT,
  V5_FROM_V4, V5_GRID, v5GridPoint,
} from "../../scripts/stage-e/e6-captain.js";
import { assertTrainOnlyArgs, assertTuningFile, chooseV5 } from "../../scripts/stage-e/e6-tune.js";

/** Stage E slice E6 (research only): the V5 red-ball captain's grid, seeds, choice rule and identity with V4. */
const at = (day: number, dayOvers: number) => ({ day, localSeconds: 10 * 3600, dayLegalBalls: dayOvers * 6, finalHourActive: false, finalHourBallsRemaining: 0 });
const CASE = { caseId: "e6-test", seed: "e6-test-seed-0001", teamIds: ["team-07", "team-02"], groundId: "ground-04" };

describe("Stage E E6 research captain V5", () => {
  it("uses only fresh seeds: tuning 70 to 73, measurement 80 to 89, smoke 97, none played by an earlier round", () => {
    expect(E6_EARLIER_ROUND_REPEATS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 21, 22, 23, 30, 31, 32, 33, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 90, 95, 96]);
    expect(E6_TUNING_REPEATS).toEqual([70, 71, 72, 73]);
    expect(E6_MEASUREMENT_REPEATS).toEqual([80, 81, 82, 83, 84, 85, 86, 87, 88, 89]);
    expect(E6_SMOKE_REPEAT).toBe(97);
    const fresh = [...E6_TUNING_REPEATS, ...E6_MEASUREMENT_REPEATS, E6_SMOKE_REPEAT];
    for (const r of fresh) expect(E6_EARLIER_ROUND_REPEATS).not.toContain(r);
    expect(new Set(fresh).size).toBe(fresh.length);
  });

  it("refuses a tuning or measurement file off its seeds or off f7, and a tuning argument naming validation or the holdout", () => {
    const f = (repeats: number[], model = E5_CANDIDATE_MODEL_ID) => ({ repeats, model });
    expect(() => assertTuningFile(f([70, 73]), "t")).not.toThrow();
    expect(() => assertTuningFile(f([70, 71], "calibrated-red-ball-02"), "t")).toThrow("NOT_F7");
    expect(() => assertTuningFile(f([60, 61]), "t")).toThrow("SEED_NOT_FRESH");
    expect(() => assertTuningFile(f([80, 81]), "t")).toThrow("NOT_A_TUNING_REPEAT");
    expect(() => assertMeasurementFile(f([80, 89]), "m")).not.toThrow();
    expect(() => assertMeasurementFile(f([72, 73]), "m")).toThrow("NOT_A_MEASUREMENT_REPEAT");
    expect(() => assertMeasurementFile(f([96, 96]), "m")).toThrow("SEED_NOT_FRESH");
    expect(() => assertMeasurementFile({ model: E5_CANDIDATE_MODEL_ID }, "m")).toThrow("NO_REPEATS");
    expect(() => assertTrainOnlyArgs(["choose", "/d/real-train.json", "q1:/d/q1.json"])).not.toThrow();
    expect(() => assertTrainOnlyArgs(["choose", "/d/real-validation.json"])).toThrow("HOLDOUT_REFUSED");
    expect(() => assertTrainOnlyArgs(["choose", "/d/real-holdout.json"])).toThrow("HOLDOUT_REFUSED");
    expect(E6_MODEL_PACK).toBe("docs/pavilion/stage-e/fit-e5/g1-pack.json");
    expect(modelChoice(E6_MODEL_PACK).id).toBe(E5_CANDIDATE_MODEL_ID);
  });

  it("registers eight grid points over A, L and κ, with O fixed at 120 and every other constant V4's", () => {
    expect(V5_FROM_V4).toEqual(V4_GRID.p5);
    expect(V5_FROM_V4).toMatchObject({ firstRuns: 450, firstWickets: 6, firstOvers: 150, firstCap: 600, thirdRate: 3.5, thirdBigLead: 450, thirdMinOvers: 60, thirdBigMinOvers: 90, followOnLead: 250 });
    expect(Object.keys(V5_GRID)).toEqual(["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"]);
    expect(Object.values(V5_GRID).map((p) => [p.firstRuns, p.followOnLead, p.thirdRate])).toEqual([
      [525, 275, 2.5], [525, 275, 3], [525, 300, 2.5], [525, 300, 3], [550, 275, 2.5], [550, 275, 3], [550, 300, 2.5], [550, 300, 3],
    ]);
    for (const p of Object.values(V5_GRID)) {
      expect(p.firstOvers).toBe(120);
      expect({ ...p, firstRuns: 450, firstOvers: 150, followOnLead: 250, thirdRate: 3.5 }).toEqual(V5_FROM_V4);
    }
    expect(() => v5GridPoint("q9")).toThrow("UNKNOWN_V5_GRID_POINT");
    expect(V5_CHOSEN_POINT === null || /^q[1-8]$/.test(V5_CHOSEN_POINT)).toBe(true);
  });

  it("declares the first innings at A with 6 down or after 120 overs, and always at 600", () => {
    const q1 = V5_GRID.q1!, q5 = V5_GRID.q5!;
    const first = (runs: number, wkts: number, overs: number) => ({ inningsIndex: 0, inningsRuns: runs, inningsLegalBalls: overs * 6, wicketsLost: wkts, leadRuns: 0, ...at(2, 40) });
    expect(v3ShouldDeclare(first(524, 7, 140), q1)).toBe(false);
    expect(v3ShouldDeclare(first(525, 6, 100), q1)).toBe(true);
    expect(v3ShouldDeclare(first(525, 5, 119), q1)).toBe(false);
    expect(v3ShouldDeclare(first(525, 5, 120), q1)).toBe(true);
    expect(v3ShouldDeclare(first(549, 8, 130), q5)).toBe(false);
    expect(v3ShouldDeclare(first(550, 3, 120), q5)).toBe(true);
    expect(v3ShouldDeclare(first(599, 2, 110), q5)).toBe(false);
    expect(v3ShouldDeclare(first(600, 2, 110), q5)).toBe(true);
    expect(v3ShouldDeclare(first(560, 10, 150), q5)).toBe(false);
    expect(v3EnforceFollowOn(274, q1)).toBe(false);
    expect(v3EnforceFollowOn(275, q1)).toBe(true);
    expect(v3EnforceFollowOn(299, V5_GRID.q3!)).toBe(false);
    expect(v3EnforceFollowOn(300, V5_GRID.q3!)).toBe(true);
    // R = 100 overs left (day 4 after 80 overs).
    const third = (lead: number) => ({ inningsIndex: 2, inningsRuns: 200, inningsLegalBalls: 300, wicketsLost: 5, leadRuns: lead, ...at(4, 80) });
    expect(v3ShouldDeclare(third(249), q1)).toBe(false);
    expect(v3ShouldDeclare(third(250), q1)).toBe(true);
    expect(v3ShouldDeclare(third(299), V5_GRID.q2!)).toBe(false);
    expect(v3ShouldDeclare(third(300), V5_GRID.q2!)).toBe(true);
  });

  it("chooses the smallest J_cap among q1 to q8 only, ties to the earlier point", () => {
    const s = (point: string, J: number): Scored => ({ point, J, trainWithin: 0, matches: 1, terms: {} });
    const all = (js: number[]) => js.map((J, i) => s(`q${i + 1}`, J));
    expect(chooseV5([...all([9, 8, 7, 6, 5, 4, 3, 2]), s("ref", 1)]).point).toBe("q8");
    expect(chooseV5(all([3, 2, 2, 5, 5, 5, 5, 5])).point).toBe("q2");
    expect(() => chooseV5(all([1, 2, 3, 4, 5, 6, 7]))).toThrow("V5_CHOICE_NEEDS_EVERY_GRID_POINT");
    expect(() => chooseV5([...all([1, 2, 3, 4, 5, 6, 7]), s("q7", 1)])).toThrow("V5_CHOICE_NEEDS_EVERY_GRID_POINT");
  });

  it("judges readiness by 5 of 7 and a band floor of max(31, V1's count on the same seeds and model less 2)", () => {
    const arm = (inside: number, within: number) => ({ readiness: { inside }, gaps: { train: { within } } });
    const v = verdicts({ V5: arm(5, 34), V4: arm(2, 35), V1: arm(1, 36) }, "V1");
    expect(v.V5).toMatchObject({ floor: 34, pass1: true, pass2: true, ready: true });
    expect(v.V4).toMatchObject({ floor: 34, pass1: false, ready: false });
    expect(verdicts({ V5: arm(6, 31), V1: arm(1, 30) }, "V1").V5).toMatchObject({ floor: 31, ready: true });
  });

  it("is V4 command for command at every state of a whole match on f7 when given V4's constants", () => {
    const f7 = modelChoice(E6_MODEL_PACK);
    let session = createRed5Session(setupFor(CASE, 0));
    const v4 = driverStep("captain-v4:p5"), v5 = researchCaptainV5Step({ ...V5_GRID.q1!, firstRuns: 450, firstOvers: 150, followOnLead: 250, thirdRate: 3.5 });
    let n = 0;
    while (session.core.phase !== "COMPLETE") {
      const c = v4(session);
      expect(v5(session)).toEqual(c);
      session = c.kind === "ADVANCE"
        ? researchAdvance(session, (c.payload as { scope: "DELIVERY" | "OVER" }).scope, f7.components!)
        : executeRed5Command(session, c).session;
      n += 1;
      if (n > 40000) throw new Error("NO_PROGRESS");
    }
    expect(n).toBeGreaterThan(100);
    expect(matchRecord(session, "m")).toEqual(matchRecord(playMatch(setupFor(CASE, 0), "captain-v4:p5", f7), "m"));
  }, 300_000);

  it("plays V5 to a result on f7 through the harness driver", () => {
    expect(() => driverStep("captain-v5:q9")).toThrow("UNKNOWN_V5_GRID_POINT");
    const s = playMatch(setupFor(CASE, 1), "captain-v5:q1", modelChoice(E6_MODEL_PACK));
    expect(s.core.phase).toBe("COMPLETE");
    expect(matchRecord(s, "v5").innings.length).toBeGreaterThan(0);
  }, 180_000);
});
