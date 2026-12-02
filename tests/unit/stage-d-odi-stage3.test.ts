import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createODISession, executeODICommand } from "@lcxxvi/simulation";
import { tacticalODIStep } from "../../apps/batch/src/tactical-match.js";
import { buildCandidate, type CandidateParams } from "../../scripts/stage-d/d1-candidate.js";
import { clubOffset, matchRecord, modelChoice, odiRequest, playMatch, setupFor, withTeamSpread } from "../../scripts/stage-d/d1-odi-game.js";
import { generateResearchDelivery } from "../../scripts/stage-d/odi-research-generator.js";
import { bisectState, choose, clampRound, nbRuns, objectiveX, step3b, step3c, type Fitted } from "../../scripts/stage-d/d1-stage3.js";
import type { Metrics } from "../../scripts/stage-d/odi-metrics.js";

/**
 * Stage D slice D1, stage 3 (research only): the new research terms (run values by phase, a one-day legality
 * component) are exact no-ops when absent or zero, act through the existing probability categories when set, and the
 * pre-registered fitting rules (D1_STAGE3_ODI_CALIBRATION.md, Part A) behave as written.
 */
const CASE = { caseId: "d1s3-test", seed: "d1s3-test-seed-0001", teamIds: ["team-03", "team-06"], groundId: "ground-02" };
const c3 = JSON.parse(readFileSync("docs/pavilion/stage-d/fit/c3-params.json", "utf8")) as CandidateParams;
const ZERO = { EARLY: 0, MIDDLE: 0, LATE: 0 };
const pack = (p: CandidateParams) => ({ id: "calibrated-odi-01", components: buildCandidate(p).components });

describe("Stage D D1 stage 3 research terms", () => {
  it("zero stage 3 terms reproduce c3 ball for ball", () => {
    const zero: CandidateParams = { ...c3, dismissalPhase: ZERO, runsGround4: ZERO, runsGround1: ZERO, legality: { WIDE: 0, NO_BALL: 0 } };
    const setup = setupFor(CASE, 0);
    expect(matchRecord(playMatch(setup, "captain", pack(zero)), "x")).toEqual(matchRecord(playMatch(setup, "captain", pack(c3)), "x"));
  }, 60_000);

  it("the legality component and run values move only their own categories' masses", () => {
    let s = createODISession(setupFor(CASE, 0));
    for (let n = 0; n < 200 && s.core.phase !== "COMPLETE"; n += 1) {
      const command = tacticalODIStep(s);
      if (command.kind === "ADVANCE") break;
      s = executeODICommand(s, command).session;
    }
    const input = odiRequest(s);
    const base = generateResearchDelivery(input, buildCandidate(c3).components);
    const wide = generateResearchDelivery(input, buildCandidate({ ...c3, legality: { WIDE: 9000, NO_BALL: 0 } }).components);
    const mass = (d: typeof base, stage: string, id: string) =>
      Number(d.trace.find((t) => t.stageName === stage)!.categories.find((c) => c.id === id)!.mass);
    expect(mass(wide, "legality", "WIDE")).toBeGreaterThan(2 * mass(base, "legality", "WIDE"));
    expect(mass(wide, "length", "GOOD")).toBe(mass(base, "length", "GOOD"));
    const built = buildCandidate({ ...c3, runsGround4: { EARLY: 5000, MIDDLE: 0, LATE: 0 }, runsGround1: ZERO });
    expect(built.components.delivery!.runsPhaseBp!.ODI_EARLY).toEqual({ GROUND: { "4": 5000, "1": 0 } });
    expect(buildCandidate(c3).components.delivery!.runsPhaseBp).toBeUndefined();
    expect(buildCandidate(c3).components.delivery!.legalityBp).toBeUndefined();
  }, 60_000);

  it("a large ground-four term raises fours in overs 1 to 10 of a played match", () => {
    const setup = setupFor(CASE, 2);
    const fours = (p: CandidateParams) => {
      const rec = matchRecord(playMatch(setup, "captain", pack(p)), "x");
      return rec.innings.reduce((a, i) => a + i.phases[0].fours, 0);
    };
    expect(fours({ ...c3, runsGround4: { EARLY: 15000, MIDDLE: 0, LATE: 0 }, runsGround1: ZERO })).toBeGreaterThan(fours(c3));
  }, 60_000);
});

describe("Stage D D1 stage 3 fitting rules", () => {
  const T = 1.3;
  it("bisection: bracket check first, then midpoints, then the stop rules", () => {
    expect(bisectState([{ x: 0, wickets: 3.4 }], T)).toMatchObject({ next: -30000, stop: null });
    expect(bisectState([{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 1.5 }], T)).toMatchObject({ stop: "BRACKET_FAILED", next: null });
    expect(bisectState([{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 0.4 }], T)).toMatchObject({ A: 0, B: -30000, next: -15000 });
    expect(bisectState([{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 0.4 }, { x: -15000, wickets: 1.0 }], T)).toMatchObject({ A: 0, B: -15000, next: -7500 });
    expect(bisectState([{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 0.4 }, { x: -15000, wickets: 1.31 }], T).stop).toBe("WITHIN_TOLERANCE");
    expect(bisectState([{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 0.4 }, { x: -1000, wickets: 1.0 }], T).stop).toBe("BRACKET_NARROW");
    expect(bisectState([{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 0.4 }, { x: -15000, wickets: 1.0 }, { x: -20000, wickets: 1.5 }], T).stop).toBe("NON_MONOTONE");
    const many = [{ x: 0, wickets: 3.4 }, { x: -30000, wickets: 0.4 }, ...[-15000, -7500, -11300, -13200, -14100, -14600, -14800].map((x) => ({ x, wickets: 1.6 }))];
    expect(bisectState(many, T).stop).toBe("MIDPOINT_LIMIT");
    expect(clampRound(-11250, -30000, 0)).toBe(-11200);
    expect(clampRound(-11251, -30000, 0)).toBe(-11300);
  });

  const metrics = (four: number, rr: number, six: number, wides = 2.7, nb = 1.1): Metrics => {
    const m: Metrics = { "all.wides.perInnings": wides, "all.noBalls.perInnings": nb };
    for (const p of ["overs1to10", "overs11to40", "overs41to50"]) {
      m[`inn1.${p}.fourPct`] = four; m[`inn1.${p}.runRate`] = rr; m[`inn1.${p}.sixPct`] = six;
    }
    return m;
  };
  it("stage 3b moves each value towards its target and stops at the candidate limit", () => {
    const real = metrics(10, 5, 1.5), game = metrics(8, 4.5, 2);
    const out = step3b(real, [{ params: c3, metrics: game }], "s3b-1");
    expect(out.stop).toBeNull();
    expect(out.params!.runsGround4!.EARLY).toBe(clampRound((10000 * Math.log(10 / 8)) / 0.8, -20000, 20000));
    expect(out.params!.runsGround1!.MIDDLE).toBe(clampRound((10000 * Math.log(nbRuns(real, "overs11to40") / nbRuns(game, "overs11to40"))) / 0.5, -20000, 20000));
    expect(out.params!.aerial.LATE).toBeLessThan(c3.aerial.LATE);
    const history: Fitted[] = Array.from({ length: 6 }, () => ({ params: c3, metrics: game }));
    expect(step3b(real, history, "x").stop).toBe("CANDIDATE_LIMIT");
    expect(step3b(real, [{ params: c3, metrics: game }, { params: c3, metrics: real }], "x").stop).toBe("WITHIN_TOLERANCE");
  });

  it("stage 3c steps wides and no-balls in log space", () => {
    const real = metrics(10, 5, 1.5, 7.33, 0.57), game = metrics(10, 5, 1.5, 2.7, 1.1);
    const out = step3c(real, [{ params: c3, metrics: game }], "s3c-1");
    expect(out.params!.legality).toEqual({ WIDE: clampRound(10000 * Math.log(7.33 / 2.7), -30000, 30000), NO_BALL: clampRound(10000 * Math.log(0.57 / 1.1), -30000, 30000) });
    expect(objectiveX(real, game).extras).toBeCloseTo(((2.7 - 7.33) / 0.3) ** 2 + ((1.1 - 0.57) / 0.1) ** 2, 2);
  });

  it("the choice is D1's rule", () => {
    const result = choose([{ candidate: "a", fitJ: 100, validationJ: 90 }, { candidate: "b", fitJ: 140, validationJ: 80 }, { candidate: "c", fitJ: 160, validationJ: 10 }]);
    expect(result.chosen).toBe("b");
    expect(result.rows.map((r) => r.eligible)).toEqual([true, true, false]);
  });
});

describe("Stage D D1 stage 3 team-spread experiment (B3)", () => {
  it("adds a fixed, clamped club offset to the generator request only, and a whole match plays with it", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((t) => clubOffset(`team-0${t}`, 8))).toEqual([1, -7, 7, -1, -12, 12, -4, 4]);
    let s = createODISession(setupFor(CASE, 0));
    for (let n = 0; n < 200 && s.core.phase !== "COMPLETE"; n += 1) {
      const command = tacticalODIStep(s);
      if (command.kind === "ADVANCE") break;
      s = executeODICommand(s, command).session;
    }
    const input = odiRequest(s);
    const before = JSON.stringify(input);
    const out = withTeamSpread(input, s, 8);
    expect(JSON.stringify(input)).toBe(before);
    const l = s.core.innings[s.core.activeInningsIndex]!.innings;
    const bat = clubOffset(l.battingTeamId, 8), bowl = clubOffset(l.bowlingTeamId, 8);
    const a = (input.request as { batting: Record<string, number>; bowling: Record<string, number> });
    const b = (out.request as typeof a);
    expect(b.batting.timingRating).toBe(Math.max(10, Math.min(90, a.batting.timingRating! + bat)));
    expect(b.bowling.controlRating).toBe(Math.max(10, Math.min(90, a.bowling.controlRating! + bowl)));
    expect(b.batting.aggression).toBe(a.batting.aggression);
    expect(out.variationRating).toBe(Math.max(10, Math.min(90, input.variationRating + bowl)));
    expect(withTeamSpread(input, s, 0)).toBe(input);
    const played = playMatch(setupFor(CASE, 3), "captain", pack(c3), 8);
    expect(played.core.phase).toBe("COMPLETE");
    expect(matchRecord(played, "x")).not.toEqual(matchRecord(playMatch(setupFor(CASE, 3), "captain", pack(c3)), "x"));
    expect(modelChoice("synthetic-alpha-01").components).toBeNull();
  }, 60_000);
});
