import { describe, expect, it } from "vitest";
import type { DeliveryRecorded } from "@lcxxvi/contracts";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY, type T20Session } from "@lcxxvi/simulation";
import { seededCase } from "../../scripts/tactical-directives/td-game.js";
import { playReleaseMatch, releaseSetupFor } from "../../scripts/stage-c/t2004/t2004-release.js";
import { playPaceMatch, staminaFromBalls, type Captain } from "../../scripts/step13/pace/pace-game.js";
import { PACE_START } from "../../scripts/step13/pace/pace-model.js";

/**
 * Bowling speed and stamina trial, phase 2a (docs/pavilion/step13/PACE_TRIAL.md). Research only: nothing is registered, and the
 * harness is the released game wherever the trial adds nothing.
 */
const setup = (index: number, repeat: number) => releaseSetupFor(seededCase(index, repeat));
const both = (s: ReturnType<typeof setup>, captain: Captain) => Object.fromEntries(s.teams.map((t) => [t.teamId, captain]));
const balls = (s: T20Session) => s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as { event: DeliveryRecorded }).event);

describe("the pace trial's harness", () => {
  it("without the pace model plays calibrated-t20-04 as the released game does, by both ways of committing", () => {
    for (const [index, repeat] of [[0, 100], [7, 101], [42, 102]] as const) {
      const s = setup(index, repeat), real = playReleaseMatch(s, new Map());
      const rows = real.rows.map((r) => [r.inn, r.over, r.bowler, r.striker, r.executed, r.batRuns, r.wides, r.legal]);
      for (const commit of ["fast", "engine"] as const) {
        const mine = playPaceMatch({ setup: s, model: null, captains: both(s, { kind: "V6" }), commit });
        expect(mine.rows.map((r) => [r.inn, r.over, r.bowler, r.striker, r.executed, r.batRuns, r.wides, r.legal])).toEqual(rows);
        expect(mine.session.core.result).toEqual(real.session.core.result);
        expect(mine.session.core.innings).toEqual(real.session.core.innings);
        expect(mine.session.core.fatigueBp).toEqual(real.session.core.fatigueBp);
        if (commit === "engine") expect(balls(mine.session)).toEqual(balls(real.session));
      }
    }
  }, 120_000);

  it("with the pace model gives the same match by both ways, and stamina follows from the recorded balls", () => {
    for (const [index, captain] of [[3, { kind: "PACE" }], [9, { kind: "PACE_UNWATCHED" }], [12, { kind: "PACE", effort: "MAXIMUM" }]] as const) {
      const s = setup(index, 100), run = (commit: "fast" | "engine") => playPaceMatch({ setup: s, model: PACE_START, captains: both(s, captain), commit });
      const fast = run("fast"), engine = run("engine");
      expect(fast.rows).toEqual(engine.rows);
      expect(fast.session.core.innings).toEqual(engine.session.core.innings);
      expect(fast.session.core.result).toEqual(engine.session.core.result);
      const ratings = new Map(s.teams.flatMap((t) => t.xi).map((p) => [p.playerId, p.skills.T20.stamina]));
      expect(staminaFromBalls(PACE_START, s, fast.rows, ratings)).toEqual(fast.stamina);
    }
  }, 120_000);

  it("registers nothing", () => {
    expect(Object.keys(MODEL_REGISTRY).some((id) => id.startsWith("calibrated-t20-05"))).toBe(false);
    expect(Object.keys(DELIVERY_DRAW_REGISTRY)).toHaveLength(11);
  });
});
