import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { buildCandidate, type CandidateParams } from "../../scripts/stage-d/d1-candidate.js";
import { matchRecord, playMatch, setupFor } from "../../scripts/stage-d/d1-odi-game.js";
import { clampRound, nbRuns } from "../../scripts/stage-d/d1-stage3.js";
import { chooseBand, guardedSlope, objectiveS4, step4a, step4b, STAGE4B } from "../../scripts/stage-d/d1-stage4.js";
import { byYear } from "../../scripts/stage-d/d1-drift.js";
import type { Metrics, OdiMatchRecord } from "../../scripts/stage-d/odi-metrics.js";

/**
 * Stage D slice D1, stage 4 (research only): the leg-bye and bye term is an exact no-op when absent or zero and acts
 * through the existing miss and pad run categories when set, and the pre-registered rules
 * (D1_STAGE4_ODI_CALIBRATION.md, Part A) behave as written.
 */
const CASE = { caseId: "d1s4-test", seed: "d1s4-test-seed-0001", teamIds: ["team-02", "team-07"], groundId: "ground-03" };
const s3 = JSON.parse(readFileSync("docs/pavilion/stage-d/fit/s3c-3-params.json", "utf8")) as CandidateParams;
const s3pack = JSON.parse(readFileSync("docs/pavilion/stage-d/fit/s3c-3-pack.json", "utf8")) as { componentsSha256: string };
const pack = (p: CandidateParams) => ({ id: "calibrated-odi-01", components: buildCandidate(p).components });

describe("Stage D D1 stage 4 research term", () => {
  it("s3c-3 rebuilds to its committed components, and the term appears only when set", () => {
    const sha = createHash("sha256").update(canonicalJson(buildCandidate(s3).components)).digest("hex");
    expect(sha).toBe(s3pack.componentsSha256);
    expect(buildCandidate(s3).components.delivery!.missRunsBp).toBeUndefined();
    expect(buildCandidate({ ...s3, missRuns: { MISS: -1000, PAD: 20000 } }).components.delivery!.missRunsBp).toEqual({ MISS: -1000, PAD: 20000 });
  });

  it("a zero term reproduces s3c-3 ball for ball", () => {
    const setup = setupFor(CASE, 0);
    expect(matchRecord(playMatch(setup, "captain", pack({ ...s3, missRuns: { MISS: 0, PAD: 0 } })), "x"))
      .toEqual(matchRecord(playMatch(setup, "captain", pack(s3)), "x"));
  }, 60_000);

  it("a large pad term raises leg-byes in a played match", () => {
    const setup = setupFor(CASE, 1);
    const lb = (p: CandidateParams) => matchRecord(playMatch(setup, "captain", pack(p)), "x").innings
      .reduce((a, i) => a + i.phases.reduce((b, ph) => b + ph.legByes, 0), 0);
    expect(lb({ ...s3, missRuns: { MISS: 0, PAD: 30000 } })).toBeGreaterThan(lb(s3));
  }, 60_000);
});

const ZERO = { EARLY: 0, MIDDLE: 0, LATE: 0 };
function metrics(o: Partial<{ lb: number; byes: number; early: number; mid4: number; midRR: number; mid6: number; midW: number }>): Metrics {
  const m: Metrics = { "all.wides.perInnings": 7.33, "all.noBalls.perInnings": 0.57, "all.legByes.perInnings": o.lb ?? 3.38, "all.byes.perInnings": o.byes ?? 0.81 };
  for (const p of ["overs1to10", "overs11to40", "overs41to50"]) {
    m[`inn1.${p}.runRate`] = 5; m[`inn1.${p}.wicketsPer10Overs`] = 1.3; m[`inn1.${p}.dotPct`] = 50; m[`inn1.${p}.fourPct`] = 7; m[`inn1.${p}.sixPct`] = 1.3;
  }
  m["inn1.overs1to10.wicketsPer10Overs"] = o.early ?? 1.3;
  m["inn1.overs11to40.fourPct"] = o.mid4 ?? 6.5;
  m["inn1.overs11to40.runRate"] = o.midRR ?? 5.14;
  m["inn1.overs11to40.sixPct"] = o.mid6 ?? 1.27;
  m["inn1.overs11to40.wicketsPer10Overs"] = o.midW ?? 1.27;
  Object.assign(m, { "inn1.runs.mean": 266, "inn1.wickets.mean": 8, "inn2.runs.mean": 234 });
  return m;
}

describe("Stage D D1 stage 4 fitting rules", () => {
  it("4a steps leg-byes and byes in log space and stops by rule", () => {
    const real = metrics({}), game = metrics({ lb: 0.375, byes: 0.99 });
    const out = step4a(real, [{ params: s3, metrics: game }], "s4a-1");
    expect(out.params!.missRuns).toEqual({ MISS: clampRound(10000 * Math.log(0.81 / 0.99), -30000, 30000), PAD: clampRound(10000 * Math.log(3.38 / 0.375), -30000, 30000) });
    expect(step4a(real, [{ params: s3, metrics: game }, { params: s3, metrics: real }], "x").stop).toBe("WITHIN_TOLERANCE");
    expect(step4a(real, Array.from({ length: 4 }, () => ({ params: s3, metrics: game })), "x").stop).toBe("CANDIDATE_LIMIT");
    expect(objectiveS4(real, game).missRuns).toBeCloseTo(((0.375 - 3.38) / 0.3) ** 2 + ((0.99 - 0.81) / 0.1) ** 2, 2);
  });

  it("4b moves all five values jointly toward their targets with guarded slopes", () => {
    const real = metrics({}), game = metrics({ early: 1.88, mid4: 6.73, midRR: 5.3, mid6: 1.33, midW: 1.03 });
    const out = step4b(real, [{ params: s3, metrics: game }], "s4b-1").params!;
    expect(out.dismissalPhase!.EARLY).toBe(clampRound(-7500 + (10000 * Math.log(1.3 / 1.88)) / 0.8, -30000, 0));
    expect(out.runsGround4!.MIDDLE).toBe(clampRound(-6500 + (10000 * Math.log(6.5 / 6.73)) / 0.8, -20000, 20000));
    expect(out.runsGround1!.MIDDLE).toBe(clampRound(-11200 + (10000 * Math.log(nbRuns(real, "overs11to40") / nbRuns(game, "overs11to40"))) / 0.5, -20000, 20000));
    expect(out.aerial.MIDDLE).toBe(clampRound(-1900 + (10000 * Math.log(1.27 / 1.33)) / 0.8, -30000, 30000));
    expect(out.catchPhase.MIDDLE).toBe(clampRound(-850 + (2400 * Math.log(1.27 / 1.03)) / 0.63, -2400, 6000, 50));
    expect(out.dismissalPhase!.MIDDLE).toBe(0);
    expect(out.runsGround4!.EARLY).toBe(s3.runsGround4!.EARLY);
    expect(guardedSlope(null, 0.8)).toBe(0.8);
    expect(guardedSlope(5, 0.8)).toBe(1.6);
    expect(guardedSlope(0.1, 0.8)).toBe(0.4);
    expect(step4b(real, [{ params: s3, metrics: game }, { params: s3, metrics: real }], "x").stop).toBe("WITHIN_TOLERANCE");
    expect(step4b(real, Array.from({ length: STAGE4B.maxCandidates + 1 }, () => ({ params: s3, metrics: game })), "x").stop).toBe("CANDIDATE_LIMIT");
    const noZero: CandidateParams = { ...s3, runsGround4: ZERO };
    expect(step4b(real, [{ params: noZero, metrics: game }], "x").params!.runsGround4!.EARLY).toBe(0);
  });

  it("the band rule needs both band metrics within 5% and falls back to D1's rule when none passes", () => {
    const real = metrics({});
    const rows = [
      { candidate: "a", fitJ: 100, validationJ: 50, metrics: metrics({ early: 1.88 }) },
      { candidate: "b", fitJ: 120, validationJ: 80, metrics: metrics({ early: 1.33, midRR: 5.3 }) },
      { candidate: "c", fitJ: 200, validationJ: 10, metrics: metrics({}) },
    ];
    const out = chooseBand(real, rows);
    expect(out.chosen).toBe("b");
    expect(out.fallback).toBe(false);
    expect(out.rows.map((r) => [r.inBand, r.eligible])).toEqual([[false, false], [true, true], [true, false]]);
    const none = chooseBand(real, [rows[0]!, { ...rows[1]!, metrics: metrics({ early: 1.6 }) }]);
    expect(none).toMatchObject({ chosen: "a", fallback: true });
  });

  it("the drift table refuses a record from the holdout period", () => {
    const rec = (date: string): OdiMatchRecord => ({ matchId: date, date, teams: ["A", "B"], result: "NO_RESULT", winner: null, innings: [] });
    expect(Object.keys(byYear([rec("2016-01-01"), rec("2024-12-31")]))).toEqual(["2016", "2024"]);
    expect(() => byYear([rec("2025-01-01")])).toThrow("HOLDOUT_PERIOD_RECORD");
  });
});
