import { describe, expect, it } from "vitest";
import { remainingMatchOvers, v2EnforceFollowOn, v2ShouldDeclare } from "../../scripts/stage-e/e2-captain.js";

/** Stage E slice E2, Amendment 1 (research only): the V2 red-ball captain's declaration and follow-on rules. */
const at = (day: number, dayOvers: number) => ({ day, localSeconds: 10 * 3600, dayLegalBalls: dayOvers * 6, finalHourActive: false, finalHourBallsRemaining: 0 });

describe("Stage E E2 research captain V2", () => {
  it("estimates the overs left as V1 does", () => {
    expect(remainingMatchOvers(at(1, 0))).toBe(450);
    expect(remainingMatchOvers(at(4, 30))).toBe(150);
    expect(remainingMatchOvers({ ...at(5, 80), finalHourActive: true, finalHourBallsRemaining: 60 })).toBe(10);
  });

  it("lets a first innings pass 600 early in the match and declares it when time runs short", () => {
    const first = (runs: number, day: number, dayOvers: number) => ({ inningsIndex: 0, inningsRuns: runs, wicketsLost: 6, leadRuns: runs, ...at(day, dayOvers) });
    expect(v2ShouldDeclare(first(600, 2, 80), 3.4)).toBe(false);
    expect(v2ShouldDeclare(first(650, 2, 80), 3.4)).toBe(true);
    expect(v2ShouldDeclare(first(460, 3, 10), 3.4)).toBe(true); // R = 260
    expect(v2ShouldDeclare(first(460, 2, 60), 3.4)).toBe(false);
  });

  it("sets third-innings targets from the lead, the time left and the scoring rate, including targets of 350 or more", () => {
    const third = (lead: number, day: number, dayOvers: number) => ({ inningsIndex: 2, inningsRuns: 200, wicketsLost: 5, leadRuns: lead, ...at(day, dayOvers) });
    expect(v2ShouldDeclare(third(379, 4, 80), 3.3)).toBe(false); // R = 100, c = 3.8: needs 380
    expect(v2ShouldDeclare(third(380, 4, 80), 3.3)).toBe(true);
    expect(v2ShouldDeclare(third(499, 3, 0), 3.3)).toBe(false); // R = 270: below both c x R and 500
    expect(v2ShouldDeclare(third(500, 3, 0), 3.3)).toBe(true); // 500 or more with at least 90 overs left
    expect(v2ShouldDeclare(third(300, 5, 40), 2.0)).toBe(false); // R = 50: too little time
    expect(v2ShouldDeclare({ ...third(400, 4, 80), inningsIndex: 1 }, 3.3)).toBe(false);
    expect(v2ShouldDeclare({ ...third(400, 4, 80), inningsIndex: 3 }, 3.3)).toBe(false);
  });

  it("enforces the follow-on from the match state, not always", () => {
    expect(v2EnforceFollowOn(300, 220, 60)).toBe(false);
    expect(v2EnforceFollowOn(300, 320, 60)).toBe(true);
    expect(v2EnforceFollowOn(300, 320, 90)).toBe(false);
    expect(v2EnforceFollowOn(220, 210, 100)).toBe(true);
  });
});
