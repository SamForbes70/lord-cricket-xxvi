import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  createODISession,
  executeODICommand,
  odiBattingPlanV2,
  odiBestBowlerChoice,
  odiFixtureAutopilotStep,
  odiFixtureAutopilotStepWith,
  resimulateODICommands,
  validateODIMatchSetup,
  type OdiAutopilotV2Params,
  type ODISession,
} from "@lcxxvi/simulation";
import { adviseODICaptain } from "@lcxxvi/ai";

const raw = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8"));
const world = readFileSync("packages/data/worlds/fictional-eight-01.json");
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const setup = validateODIMatchSetup(raw, world, manifest);

const CAPTAIN: OdiAutopilotV2Params = { powerplayAggression: 2, middleAggression: 2, bowling: "V1" };
const BEST: OdiAutopilotV2Params = { powerplayAggression: 1, middleAggression: 1, bowling: "BEST" };

function play(params: OdiAutopilotV2Params, s: ODISession = createODISession(setup)): ODISession {
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    expect(n).toBeLessThan(3000);
    s = executeODICommand(s, odiFixtureAutopilotStepWith(s, params)).session;
  }
  return s;
}

describe("one-day fixture autopilot V2 (D1_ODI_AUTOPILOT_V2.md)", () => {
  it("with the captain's parameters, bats exactly as LC_ODI_TACTICAL_CAPTAIN_V2 in every public state", () => {
    let checked = 0;
    for (let balls = 0; balls <= 300; balls += 6)
      for (let wickets = 0; wickets <= 9; wickets += 1)
        for (const target of [null, 150, 240, 280, 330, 380])
          for (const runs of [0, 40, 120, 200, 260, 320]) {
            if (target !== null && runs >= target) continue;
            const view = { inningsLegalBalls: balls, inningsRuns: runs, wicketsLost: wickets, targetToWin: target };
            const advice = adviseODICaptain({
              ...view, availableBatters: 10 - wickets, strikerHand: "R",
              outfieldIds: ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9"], bowlingCandidates: [], previousOverBowler: null,
            });
            expect(odiBattingPlanV2(view, CAPTAIN)).toEqual({ aggression: advice.aggression, intent: advice.battingIntent });
            checked += 1;
          }
    expect(checked).toBeGreaterThan(10000);
  });

  it("uses aP and aM only in a first innings before the guard", () => {
    const p = { powerplayAggression: 1, middleAggression: 0, bowling: "V1" } as const;
    expect(odiBattingPlanV2({ inningsLegalBalls: 0, inningsRuns: 0, wicketsLost: 0, targetToWin: null }, p)).toEqual({ aggression: 1, intent: "NORMAL" });
    expect(odiBattingPlanV2({ inningsLegalBalls: 60, inningsRuns: 50, wicketsLost: 1, targetToWin: null }, p)).toEqual({ aggression: 0, intent: "ROTATE" });
    expect(odiBattingPlanV2({ inningsLegalBalls: 240, inningsRuns: 200, wicketsLost: 4, targetToWin: null }, p)).toEqual({ aggression: 4, intent: "NORMAL" });
    expect(odiBattingPlanV2({ inningsLegalBalls: 240, inningsRuns: 200, wicketsLost: 6, targetToWin: null }, p)).toEqual({ aggression: 3, intent: "NORMAL" });
    expect(odiBattingPlanV2({ inningsLegalBalls: 100, inningsRuns: 90, wicketsLost: 7, targetToWin: null }, p)).toEqual({ aggression: 0, intent: "PROTECT" });
    expect(odiBattingPlanV2({ inningsLegalBalls: 0, inningsRuns: 0, wicketsLost: 0, targetToWin: 400 }, p)).toEqual({ aggression: 3, intent: "NORMAL" });
    expect(() => odiBattingPlanV2({ inningsLegalBalls: 301, inningsRuns: 0, wicketsLost: 0, targetToWin: null }, p)).toThrow("LC_ODI_FIXTURE_CAPTAIN_V2_INVALID_VIEW");
  });

  it("is V1 in every phase but READY and (for BEST) the bowler choice", () => {
    let s = createODISession(setup);
    while (s.core.phase !== "READY") {
      const v1 = odiFixtureAutopilotStep(s);
      const v2 = odiFixtureAutopilotStepWith(s, CAPTAIN);
      expect(v2).toEqual(v1);
      s = executeODICommand(s, v1).session;
    }
    const first = odiFixtureAutopilotStepWith(s, BEST);
    expect(first.kind).toBe("SET_BATTING_PLAN");
    expect(first.actorId).toBe(`AI:${s.core.innings[0]!.innings.battingTeamId}`);
  });

  it("reads no seed: the same public state gives the same command whatever the seed", () => {
    let s = createODISession(setup);
    for (let n = 0; n < 400 && s.core.phase !== "COMPLETE"; n += 1) {
      const other = { ...s, setup: { ...s.setup, seed: `${s.setup.seed}-other` } } as ODISession;
      for (const p of [CAPTAIN, BEST]) expect(odiFixtureAutopilotStepWith(other, p)).toEqual(odiFixtureAutopilotStepWith(s, p));
      s = executeODICommand(s, odiFixtureAutopilotStepWith(s, BEST)).session;
    }
  });

  it("plays complete matches that replay command for command, sets each batter's plan before advancing, and never breaks the bowling quota", () => {
    for (const p of [CAPTAIN, BEST]) {
      const s = play(p);
      expect(s.core.result).not.toBeNull();
      resimulateODICommands(s);
      expect(play(p).lastEventHash).toBe(s.lastEventHash);
      const plans = s.commands.filter((c) => c.kind === "SET_BATTING_PLAN");
      expect(plans.length).toBeGreaterThan(10);
      for (const l of s.core.innings) for (const b of Object.values(l.bowling)) expect(b.legalBalls).toBeLessThanOrEqual(60);
    }
  });

  it("BEST picks a bowler after whom the innings can still be bowled", () => {
    let s = createODISession(setup);
    let picks = 0;
    while (s.core.phase !== "COMPLETE") {
      if (s.core.phase === "AWAITING_BOWLER") {
        const id = odiBestBowlerChoice(s);
        const command = odiFixtureAutopilotStepWith(s, BEST);
        expect(command).toMatchObject({ kind: "SET_BOWLER", payload: { bowlerId: id } });
        picks += 1;
      }
      s = executeODICommand(s, odiFixtureAutopilotStepWith(s, BEST)).session;
    }
    expect(picks).toBeGreaterThan(50);
  });
});

describe("LC_ODI_FIXTURE_CAPTAIN_V2 (the registered choice)", () => {
  it("is candidate ap2-k6 of the committed choice file", async () => {
    const { ODI_FIXTURE_CAPTAIN_V2_PARAMS } = await import("@lcxxvi/simulation");
    const choice = JSON.parse(readFileSync("docs/pavilion/stage-d/fit/ap2-choice.json", "utf8"));
    expect(choice.chosen).toBe("ap2-k6");
    expect(ODI_FIXTURE_CAPTAIN_V2_PARAMS).toEqual(choice.params);
    expect(Object.isFrozen(ODI_FIXTURE_CAPTAIN_V2_PARAMS)).toBe(true);
  });
});
