import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adviseT20BattingV3, adviseT20Captain } from "@lcxxvi/ai";
import type { WorldPack } from "@lcxxvi/contracts";
import {
  createT20CorpusRequest, createT20Session, executeT20Command, FIXTURE_CAPTAIN_V3_POLICY_ID, fixtureAutopilotStepV2, fixtureAutopilotStepV3, fixtureCaptainV3BowlerChoice,
  GAMEPLAY_T20_MODEL_ID, T20_FIXTURE_CHASE_RULE, T20_FIXTURE_TAIL_BELOW, t20FixtureBattingPlan, t20FixtureDeathPlan, validateT20ResearchMatchSetup, type T20Session,
} from "@lcxxvi/simulation";
import { publicT20CaptainView } from "../../apps/batch/src/tactical-match.js";

const worldBytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(worldBytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: unknown[] };
const setup = (index: number) => validateT20ResearchMatchSetup(createT20CorpusRequest(corpus.cases[index], base, world), worldBytes, manifest, GAMEPLAY_T20_MODEL_ID);
/** A batter whose four skills add up to the given sum. */
const skills = (total: number | null) => (total === null ? null : { timing: total, power: 0, defence: 0, rotation: 0 });
const sha = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

function play(index: number, step: typeof fixtureAutopilotStepV2, check: (s: T20Session, kind: string) => void = () => undefined): T20Session {
  let session = createT20Session(setup(index));
  while (session.core.phase !== "COMPLETE") {
    if (session.revision > 1400) throw new Error("COMMAND_LIMIT");
    const command = step(session);
    check(session, command.kind);
    session = executeT20Command(session, command).session;
  }
  return session;
}

describe("career fixture captain V3", () => {
  it("sets a total by the same rule as the captain people play against", () => {
    for (let balls = 0; balls < 120; balls += 1) for (let wickets = 0; wickets < 10; wickets += 1)
      for (const strikerSkill of [null, T20_FIXTURE_TAIL_BELOW - 1, T20_FIXTURE_TAIL_BELOW]) for (const partnerSkill of [null, 100, 260]) {
        const view = { inningsLegalBalls: balls, inningsRuns: balls, wicketsLost: wickets, targetToWin: null };
        const advice = adviseT20BattingV3({ ...view, striker: skills(strikerSkill), partner: skills(partnerSkill) });
        expect(t20FixtureBattingPlan({ ...view, strikerSkill, partnerSkill }, "K0")).toEqual({ aggression: advice.aggression, intent: advice.intent });
      }
  });

  it("agrees with that captain's chase under rule K0, so the measured rules differ only where they say they do", () => {
    for (let balls = 0; balls < 120; balls += 3) for (const wickets of [0, 3, 4, 6, 7, 9]) for (let needed = 1; needed <= 220; needed += 4)
      for (const [strikerSkill, partnerSkill] of [[260, 260], [120, 260], [120, 120]] as const) {
        const view = { inningsLegalBalls: balls, inningsRuns: 20, wicketsLost: wickets, targetToWin: 20 + needed };
        const advice = adviseT20BattingV3({ ...view, striker: skills(strikerSkill), partner: skills(partnerSkill) });
        expect(t20FixtureBattingPlan({ ...view, strikerSkill, partnerSkill }, "K0")).toEqual({ aggression: advice.aggression, intent: advice.intent });
      }
  });

  it("in a chase holds back the powerplay slog, and keeps pace with a side setting a total unless the rate is easy", () => {
    expect(T20_FIXTURE_CHASE_RULE).toBe("K4");
    const plan = (balls: number, runs: number, target: number) => t20FixtureBattingPlan({ inningsLegalBalls: balls, inningsRuns: runs, wicketsLost: 2, targetToWin: target, strikerSkill: 260, partnerSkill: 260 }, T20_FIXTURE_CHASE_RULE).aggression;
    expect(plan(0, 0, 230)).toBe(3);
    expect(plan(60, 120, 140)).toBe(1);
    expect(plan(72, 90, 146)).toBe(3);
    expect(plan(96, 130, 180)).toBe(4);
  });

  it("picks the bowler the live captain would, every over, and always completes the innings", () => {
    let overs = 0;
    for (const index of [0, 3, 7, 11]) play(index, fixtureAutopilotStepV3, (session, kind) => {
      if (kind !== "SET_BOWLER") return;
      overs += 1;
      expect(fixtureCaptainV3BowlerChoice(session)).toBe(adviseT20Captain(publicT20CaptainView(session)!).preferredBowlerId);
    });
    expect(overs).toBeGreaterThan(100);
  });

  it("goes for the yorker at the death with a pace bowler and leaves earlier overs alone", () => {
    expect(t20FixtureDeathPlan(89, "FAST", 0)).toBeNull();
    expect(t20FixtureDeathPlan(90, "FAST", 0)).toEqual({ length: "YORKER", effort: "MAXIMUM" });
    expect(t20FixtureDeathPlan(90, "MEDIUM", 5000)).toEqual({ length: "YORKER", effort: "NORMAL" });
    expect(t20FixtureDeathPlan(114, "LEG_SPIN", 7000)).toEqual({ length: "GOOD", effort: "CONSERVE" });
  });

  it("refuses an impossible innings", () => {
    const view = { inningsLegalBalls: 0, inningsRuns: 0, wicketsLost: 0, targetToWin: null, strikerSkill: null, partnerSkill: null };
    expect(() => t20FixtureBattingPlan({ ...view, inningsLegalBalls: 121 }, "K0")).toThrow("LC_FIXTURE_CAPTAIN_V3_INVALID_VIEW");
    expect(() => t20FixtureBattingPlan({ ...view, wicketsLost: 11 }, "K0")).toThrow("LC_FIXTURE_CAPTAIN_V3_INVALID_VIEW");
  });

  it("plays whole matches through accepted commands, the same way twice, and never reads the seed", () => {
    expect(FIXTURE_CAPTAIN_V3_POLICY_ID).toBe("LC_FIXTURE_CAPTAIN_V3");
    for (const index of [0, 7]) {
      let plans = 0;
      const first = play(index, fixtureAutopilotStepV3, (session, kind) => {
        if (kind === "SET_BATTING_PLAN") plans += 1;
        // The next command is a function of public state: another seed on the same state gives the same command.
        const reseeded = { ...session, setup: { ...session.setup, seed: "another-seed" } } as T20Session;
        expect(fixtureAutopilotStepV3(reseeded)).toEqual(fixtureAutopilotStepV3(session));
      });
      expect(plans).toBeGreaterThan(4);
      expect(sha(play(index, fixtureAutopilotStepV3).events)).toBe(sha(first.events));
    }
  });

  it("bats harder at the death than in the middle when setting a total with wickets in hand", () => {
    const plan = (balls: number) => t20FixtureBattingPlan({ inningsLegalBalls: balls, inningsRuns: 100, wicketsLost: 3, targetToWin: null, strikerSkill: 260, partnerSkill: 260 }, "K0").aggression;
    expect(plan(48)).toBe(2);
    expect(plan(78)).toBe(3);
    expect(plan(96)).toBe(4);
  });
});

describe("career fixture captain V2 is unchanged by V3", () => {
  it("still sets no batting plan and replays its recorded matches byte for byte", () => {
    const digests = [0, 7].map((index) => sha(play(index, fixtureAutopilotStepV2, (_, kind) => expect(kind).not.toMatch(/^SET_BATTING_PLAN|^SET_BOWLING_PLAN/)).events));
    expect(digests).toEqual(["713aee83b37999949008a8014485c6a966141a46a4d8eed41e3b77f6abd09fc2", "e2b0a051c8fbca24839f6bf426840bf991fa9c0049eb27be5724b65ce5db3930"]);
  });
});
