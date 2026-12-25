/**
 * Plan step 9, stage 9A (owner item 171; docs/pavilion/step9/STAGE9A_PITCH_DISPLAY.md): the pitch report bands, the
 * wear words, the live pitch and the selection advice, and the three-tier career's pitch view (public ground data and
 * the user's own squad's pace or spin only). Pure: nothing here plays a ball.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ODI_CONDITION_POLICY, T20_CONDITION_POLICY } from "@lcxxvi/data";
import {
  GROUND_REPORT_VERSION, PITCH_WEAR_RULE, assistanceBand, bowlingTypeOf, groundCharacter, groundReport, livePitchReport, overallBand, pitchScore,
  pitchSelectionAdvice, pitchVerdict, wearExplanation,
} from "@lcxxvi/projections";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { tieredPitchView } from "../../apps/web/src/tiered/tiered-pitch-view.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const tiers = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.json").toString("utf8")) as {
  grounds: { groundId: string; pitchPrior: { seamBp: number; turnBp: number } }[];
};

describe("stage 9A pitch report bands", () => {
  it("bands each assistance value at the documented lines", () => {
    expect([0, 4500, 4501, 5599, 5600, 6999, 7000, 10000].map(assistanceBand)).toEqual(["LOW", "LOW", "NEUTRAL", "NEUTRAL", "HIGH", "HIGH", "VERY_HIGH", "VERY_HIGH"]);
    expect(overallBand(5100, 5100)).toBe("BATTING");
    expect(overallBand(5101, 5100)).toBe("EVEN");
    expect(overallBand(6100, 6099)).toBe("EVEN");
    expect(overallBand(6100, 6100)).toBe("BOWLING");
  });

  it("spreads the 24 three-tier grounds over the bands as the build note records", () => {
    const count = <T extends string>(values: T[]) => values.reduce<Record<string, number>>((n, v) => ({ ...n, [v]: (n[v] ?? 0) + 1 }), {});
    expect(tiers.grounds).toHaveLength(24);
    expect(count(tiers.grounds.map((g) => assistanceBand(g.pitchPrior.seamBp)))).toEqual({ LOW: 8, NEUTRAL: 5, HIGH: 6, VERY_HIGH: 5 });
    expect(count(tiers.grounds.map((g) => assistanceBand(g.pitchPrior.turnBp)))).toEqual({ LOW: 3, NEUTRAL: 7, HIGH: 10, VERY_HIGH: 4 });
    expect(count(tiers.grounds.map((g) => overallBand(g.pitchPrior.seamBp, g.pitchPrior.turnBp)))).toEqual({ BATTING: 5, EVEN: 13, BOWLING: 6 });
  });

  it("keeps the pitch verdict and adds the banded numbers with one decimal", () => {
    const c = groundCharacter(6177, 6532);
    expect(c.version).toBe(GROUND_REPORT_VERSION);
    expect({ tendency: c.tendency, headline: c.headline, detail: c.detail }).toEqual(pitchVerdict(6177, 6532));
    expect(c.words).toBe("Strong help for seam, strong help for spin.");
    expect(c.numbers).toBe("Seam 61.8 and spin 65.3 out of 100, where 50 is neutral and a higher number helps the bowler more.");
    expect(c.overall).toBe("BOWLING");
    expect(groundCharacter(3592, 6983).words).toBe("Little help for seam, strong help for spin.");
    expect(groundCharacter(3592, 6983).numbers).toContain("Seam 35.9 and spin 69.8 out of 100");
    expect(groundCharacter(4070, 4899).overallText).toMatch(/^Overall a batter's ground/);
    expect(groundCharacter(5291, 4991).overallText).toMatch(/^Overall close to the middle/);
    expect(pitchScore(5555)).toBe("55.6");
    expect(pitchScore(20)).toBe("0.2");
  });

  it("states the frozen wear rule with the engines' own numbers", () => {
    for (const policy of [T20_CONDITION_POLICY, ODI_CONDITION_POLICY]) {
      expect(PITCH_WEAR_RULE).toEqual({ wearStep: policy.wearStep, wearTurnDeltaBp: policy.wearTurnDeltaBp, wearSeamDeltaBp: policy.wearSeamDeltaBp });
      expect(policy.wearIncrementPerLegalBall).toBe(1);
    }
    expect(wearExplanation("T20")).toBe(
      "Every 100 legal balls the pitch wears: spin help rises by 0.2 and seam help falls by 0.1. Each match starts from the ground's own numbers. "
      + "A T20 bowls about 240 legal balls, so by the end spin help is up about 0.4 and seam help down about 0.2: too small to plan around.",
    );
    expect(wearExplanation("ODI")).toContain("spin help is up about 1.2 and seam help down about 0.6");
    expect(wearExplanation("RED_BALL")).toContain("spin help can be up about 5.4 and seam help down about 2.7");
    expect(groundReport(5000, 5000, "T20").wear).toBe(wearExplanation("T20"));
  });
});

describe("stage 9A live pitch", () => {
  it("counts wear changes and the next change from the wear points", () => {
    const start = { format: "T20" as const, startSeamBp: 6177, startTurnBp: 6532, seamBp: 6177, turnBp: 6532 };
    const fresh = livePitchReport({ ...start, wearPoints: 0 });
    expect(fresh.nextChangeAt).toBe(100);
    expect(fresh.headline).toBe(pitchVerdict(6177, 6532).headline);
    expect(fresh.lines[0]).toBe(pitchVerdict(6177, 6532).detail);
    expect(fresh.lines[1]).toBe("0 legal balls bowled on it so far. It has not changed yet: the first change comes after 100 balls.");
    const worn = livePitchReport({ ...start, seamBp: 6157, turnBp: 6572, wearPoints: 213 });
    expect(worn.nextChangeAt).toBe(300);
    expect(worn.lines[2]).toBe("The numbers: seam help 61.6 out of 100 (started at 61.8), spin help 65.7 (started at 65.3). 50 is neutral.");
    expect(worn.lines[1]).toBe("213 legal balls bowled on it so far. It has changed 2 times with wear, and changes next after 300 balls.");
    expect(livePitchReport({ ...start, wearPoints: 100 }).lines[1]).toBe("100 legal balls bowled on it so far. It has changed once with wear, and changes next after 200 balls.");
    expect(livePitchReport({ ...start, wearPoints: 1 }).lines[1]).toMatch(/^1 legal ball bowled on it so far\. /);
    expect(worn.lines.at(-1)).toBe(wearExplanation("T20"));
  });
});

describe("stage 9A selection advice", () => {
  const advise = (seamBp: number, turnBp: number, picked: [number, number], available: [number, number]) =>
    pitchSelectionAdvice({ seamBp, turnBp, picked: { pace: picked[0], spin: picked[1] }, available: { pace: available[0], spin: available[1] } }).lines;
  const last = "Advice only: your picked XI is yours to choose, and computer clubs do not pick by the pitch.";

  it("reads the engine's split of bowling styles", () => {
    expect(["FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST", null].map(bowlingTypeOf)).toEqual(["PACE", "PACE", "SPIN", "SPIN", "SPIN", "SPIN", null]);
  });

  it("suggests a second spinner on a spinner's pitch only when one is available", () => {
    expect(advise(4218, 7403, [5, 1], [6, 2])).toEqual([
      "A spinner's pitch: spinners get extra turn here.", "Your XI has 5 pace bowlers and 1 spinner.", "Consider a second spinner.", last,
    ]);
    expect(advise(4218, 7403, [5, 1], [6, 1])).toEqual(["A spinner's pitch: spinners get extra turn here.", "Your XI has 5 pace bowlers and 1 spinner.", last]);
    expect(advise(4218, 7403, [6, 0], [7, 0])[2]).toBe("No spinner is available, so your pace bowlers will have to do the work.");
    expect(advise(4218, 7403, [3, 2], [6, 3])[2]).toBe("That suits this pitch.");
  });

  it("suggests more pace on a seamer's pitch, a mix on a bowler's pitch, and depth on a batting pitch", () => {
    expect(advise(7299, 3602, [3, 2], [5, 2]).slice(0, 3)).toEqual(["A seamer's pitch: pace bowlers get extra movement here.", "Your XI has 3 pace bowlers and 2 spinners.", "Consider another pace bowler."]);
    expect(advise(7299, 3602, [4, 1], [5, 2])[2]).toBe("That suits this pitch.");
    expect(advise(7299, 3602, [3, 2], [3, 2])[2]).toBe("No other pace bowler is available.");
    expect(advise(6866, 6651, [5, 0], [6, 2])[2]).toBe("Consider a spinner as well as your pace bowlers.");
    expect(advise(6866, 6651, [2, 3], [4, 3])[2]).toBe("Consider another pace bowler.");
    expect(advise(6866, 6651, [3, 2], [4, 3])[2]).toBe("A mixed attack uses both kinds of help.");
    expect(advise(4070, 4400, [4, 1], [6, 2])).toEqual(["A batting pitch: little help for any bowler.", "Your XI has 4 pace bowlers and 1 spinner.", "Batting depth may count for more than the type of bowler.", last]);
    expect(advise(5291, 4991, [4, 1], [6, 2])).toEqual(["An even pitch: no strong lean to pace or spin.", "Your XI has 4 pace bowlers and 1 spinner.", "Pick your best bowlers of either kind.", last]);
  });
});

describe("stage 9A three-tier pitch view", () => {
  const { world, nationPack } = verifyTieredWorldBytes(
    new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
  );
  const { state } = createNewTieredWorldState({
    worldId: "world-stage9a", careerId: "career-stage9a", baseSeed: "lcxxvi-stage9a-pitch-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-17",
  });

  it("shows the next fixture at the home club's ground and every club's home ground", () => {
    const view = tieredPitchView(state, null);
    const season = state.currentSeason;
    expect(view.grounds).toHaveLength(24);
    expect(new Set(view.grounds.map((g) => g.teamId)).size).toBe(24);
    for (const g of view.grounds) {
      const ground = world.grounds.find((x) => x.groundId === g.groundId)!;
      expect(season.tiers[g.tierNumber - 1]!.schedule.homeGroundIds[g.teamId]).toBe(g.groundId);
      expect([g.groundName, g.seamBp, g.turnBp]).toEqual([ground.name, ground.pitchPrior.seamBp, ground.pitchPrior.turnBp]);
      expect(g.isUser).toBe(g.teamId === "team-17");
    }
    const first = season.tiers.flatMap((t) => t.schedule.fixtures).filter((f) => f.homeTeamId === "team-17" || f.awayTeamId === "team-17")
      .sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : 1))[0]!;
    expect(view.next).toMatchObject({ roundNumber: first.roundNumber, date: first.matchDayDate, home: first.homeTeamId === "team-17" });
    expect(view.next!.ground.groundId).toBe(first.groundId);
    expect(view.next!.ground.teamId).toBe(first.homeTeamId);
    // After the last fixture's date there is none left.
    expect(tieredPitchView(state, "2099-01-01").next).toBeNull();
  });

  it("carries the user's own squad as pace or spin only, and no rating or skill of anyone (the step 7B rule)", () => {
    const view = tieredPitchView(state, null);
    const own = state.lifecycle.activeWorld.teams.find((t) => t.teamId === "team-17")!.squadIds;
    expect(view.squad.map((p) => p.playerId)).toEqual([...own]);
    for (const p of view.squad) {
      const player = state.lifecycle.activeWorld.players.find((x) => x.playerId === p.playerId)!;
      expect(p.bowling).toBe(bowlingTypeOf(player.bowlingStyle));
      expect(Object.keys(p).sort()).toEqual(["bowling", "playerId"]);
    }
    for (const g of view.grounds) expect(Object.keys(g).sort()).toEqual(["clubName", "groundId", "groundName", "isUser", "seamBp", "teamId", "tierNumber", "turnBp"]);
    const text = JSON.stringify(view);
    for (const word of ["skills", "rating", "Rating", "potential", "morale", "wage"]) expect(text).not.toContain(word);
  });
});
