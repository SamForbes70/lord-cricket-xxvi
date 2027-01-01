import { describe, expect, test } from "vitest";
import { TRAINING_PRESETS, matchingPreset, planTrainingPreset, presetDirective, type TrainingPresetPlayer } from "../../apps/web/src/career/training-presets.js";

const player = (playerId: string, role: string, bat: number, bowl: number, directive: TrainingPresetPlayer["directive"] = "REST"): TrainingPresetPlayer =>
  ({ playerId, role, bowlingCapable: role === "BOWLER" || role === "ALLROUNDER", battingStrength: bat, bowlingStrength: bowl, directive });
const squad = [
  player("keeper", "KEEPER", 60, 0),
  player("batter", "BATTER", 70, 0),
  player("bowler", "BOWLER", 30, 75),
  player("batting-allrounder", "ALLROUNDER", 68, 60),
  player("bowling-allrounder", "ALLROUNDER", 55, 66),
];

describe("training presets", () => {
  test("balanced sends each player to their main discipline", () => {
    expect(planTrainingPreset("BALANCED", squad).directives.map((entry) => entry.directive)).toEqual(
      ["FIELDING_PRACTICE", "BATTING_PRACTICE", "BOWLING_PRACTICE", "BATTING_PRACTICE", "BOWLING_PRACTICE"]);
  });
  test("the plans offered are these three, and none rests anyone; the summary counts the changes", () => {
    expect(TRAINING_PRESETS.map((preset) => preset.label)).toEqual(["Balanced", "Batting week", "Bowling and fielding week"]);
    for (const { id } of TRAINING_PRESETS) expect(planTrainingPreset(id, squad).directives.map((entry) => entry.directive)).not.toContain("REST");
    expect(planTrainingPreset("BALANCED", squad).summary).toBe("5 changes.");
    expect(planTrainingPreset("BATTING_WEEK", [{ ...squad[0]!, directive: "BATTING_PRACTICE" }, squad[1]!]).summary).toBe("1 change.");
  });
  test("batting week and bowling and fielding week", () => {
    expect(new Set(planTrainingPreset("BATTING_WEEK", squad).directives.map((entry) => entry.directive))).toEqual(new Set(["BATTING_PRACTICE"]));
    expect(planTrainingPreset("BOWLING_FIELDING_WEEK", squad).directives.map((entry) => entry.directive)).toEqual(
      ["FIELDING_PRACTICE", "FIELDING_PRACTICE", "BOWLING_PRACTICE", "BOWLING_PRACTICE", "BOWLING_PRACTICE"]);
  });
  test("a squad that already matches a preset is recognised, and an override breaks the match", () => {
    const balanced = squad.map((entry) => ({ ...entry, directive: presetDirective("BALANCED", entry) }));
    expect(matchingPreset(balanced)).toBe("BALANCED");
    expect(planTrainingPreset("BALANCED", balanced).changes).toEqual([]);
    expect(matchingPreset([{ ...balanced[0]!, directive: "REST" }, ...balanced.slice(1)])).toBeNull();
    expect(matchingPreset([])).toBeNull();
  });
});
