/**
 * The opponent captain that chases better (docs/pavilion/step12/OPPONENT_CHASE_V8.md; owner item 283): batting policy V4 is
 * V3 when setting a total and the fixture captain's rule K4 in a chase, and V6 and V7 are left as they were.
 */
import { describe, expect, it } from "vitest";
import { adviseT20BattingV3, adviseT20BattingV4, type BatterSkills } from "@lcxxvi/ai";
import { t20FixtureBattingPlan } from "@lcxxvi/simulation";

const batter = (total: number): BatterSkills => ({ timing: total / 4, power: total / 4, defence: total / 4, rotation: total / 4 });
const PAIRS = [[260, 240], [120, 240], [260, 120], [120, 120], [null, 240], [120, null]] as const;

describe("LC_T20_BATTING_POLICY_V4", () => {
  it("is V3 when setting a total and rule K4 in a chase, in every situation", () => {
    let chases = 0;
    for (let balls = 0; balls < 120; balls += 1) for (let wickets = 0; wickets < 10; wickets += 1) for (const [striker, partner] of PAIRS) {
      const view = {
        inningsLegalBalls: balls, inningsRuns: 40, wicketsLost: wickets, targetToWin: null as number | null,
        striker: striker === null ? null : batter(striker), partner: partner === null ? null : batter(partner),
      };
      expect(adviseT20BattingV4(view)).toEqual({ ...adviseT20BattingV3(view), policyId: "LC_T20_BATTING_POLICY_V4" });
      for (const needed of [1, 5, 10, 25, 45, 70, 100, 140, 180, 230]) {
        const { aggression, intent } = adviseT20BattingV4({ ...view, targetToWin: 40 + needed });
        const k4 = t20FixtureBattingPlan({ inningsLegalBalls: balls, inningsRuns: 40, wicketsLost: wickets, targetToWin: 40 + needed, strikerSkill: striker, partnerSkill: partner }, "K4");
        if (aggression !== k4.aggression || intent !== k4.intent) throw new Error(`${balls} balls, ${wickets} out, ${needed} needed, ${striker}/${partner}: ${aggression} ${intent}, K4 ${k4.aggression} ${k4.intent}`);
        chases += 1;
      }
    }
    expect(chases).toBe(120 * 10 * PAIRS.length * 10);
  });
});
