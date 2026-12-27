/**
 * A short run of the long-career soak (scripts/long-career-soak.ts, Stage 16 part 4): two seasons on the in-memory
 * repositories, each exported, imported into fresh storage, reloaded and checked. The 20-season run is a manual or
 * nightly command (scripts/soak-long-career.ts), recorded in docs/verification-stage16/LONG_CAREER_SOAK.md.
 * Plays 112 fixtures, so it is slow (several minutes locally) and kept in its own file.
 */
import { describe, expect, it } from "vitest";
import { PERSISTENT_WORLD_STATE_V23_VERSION } from "@lcxxvi/contracts";
import { GAMEPLAY_T20_MODEL_ID } from "@lcxxvi/simulation";
import { runLongCareerSoak } from "../../scripts/long-career-soak.js";

describe("long-career soak, short run", () => {
  it("plays two seasons on the default model and round-trips every season with no invariant break", async () => {
    const result = await runLongCareerSoak({ seed: "soak-unit", seasons: 2, store: "memory" });
    expect(result.aborted).toBeNull();
    expect(result.seasonsCompleted).toBe(2);
    expect(result.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V23_VERSION);
    expect(result.gameplayModel?.modelId).toBe(GAMEPLAY_T20_MODEL_ID);
    expect(result.rows.flatMap((row) => row.invariantBreaks)).toEqual([]);
    for (const row of result.rows) {
      expect(row.roundTrip.importedStateMatches && row.roundTrip.reloadedStateMatches).toBe(true);
      expect(row.roundTrip.archiveCountImported).toBe(row.seasonNumber * 56);
      expect(row.replay.ready).toBe(row.replay.checked);
      expect(row.competition.fixtures).toBe(56);
      expect(row.competition.totalPoints).toBe(112);
    }
    // The second season is played on the imported copy of the first.
    expect(result.rows[1]!.lifecycle.distinctPlayersEver).toBeGreaterThan(result.rows[0]!.lifecycle.activePlayers);
  }, 900_000);
});
