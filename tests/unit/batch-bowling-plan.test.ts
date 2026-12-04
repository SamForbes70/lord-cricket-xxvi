import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BowlingPlanSchema } from "@lcxxvi/contracts";
import {
  createODISession,
  executeODICommand,
  validateODIMatchSetup,
  validateRed5MatchSetup,
  type ODISession,
} from "@lcxxvi/simulation";
import { runTacticalRed5, tacticalODIStep } from "../../apps/batch/src/tactical-match.js";

// After a SET_BOWLING_PLAN within an over the engines store the BOWLING_PLAN_CHANGED event payload as the plan, so the
// stored plan also carries the event's `type`. The batch captain steps must build their next SET_BOWLING_PLAN from the
// plan's own fields: the strict BowlingPlanSchema refuses `type`, and the run stops with a ZodError.

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const odiTemplate = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8"));
const red5Template = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8"));
const PLAN_KEYS = Object.keys(BowlingPlanSchema.shape).sort();
const LENGTHS = ["YORKER", "FULL", "GOOD", "SHORT"] as const;
const SETTLING = new Set(["SET_BATTING_PLAN", "SET_BOWLING_PLAN", "SET_FIELD"]);

describe("batch tactical captains build SET_BOWLING_PLAN from the plan's own fields", () => {
  it("red-ball: a whole tactical match whose captain changes plan twice in an over completes", () => {
    // On this seed the red-ball captain changes its bowling plan a second time within an over; before the fix the
    // command carried the stored plan's `type` and the run stopped with "Unrecognized key: type".
    const req = structuredClone(red5Template);
    req.setup.seed = "batch-plan-red5-1";
    const session = runTacticalRed5(validateRed5MatchSetup(req, worldBytes, manifest), "BALANCED");
    expect(session.core.phase).toBe("COMPLETE");
    for (const command of session.commands) {
      if (command.kind === "SET_BOWLING_PLAN") expect(Object.keys(command.payload).sort()).toEqual(PLAN_KEYS);
    }
  }, 60_000);

  it("one-day: the captain's plan change after another change in the same over is accepted", () => {
    const req = structuredClone(odiTemplate);
    req.setup.seed = "batch-plan-odi-injected";
    let s: ODISession = createODISession(validateODIMatchSetup(req, worldBytes, manifest));
    // Play on with the captain until a ball is ready and every plan it wants is set.
    for (let i = 0; i < 200; i += 1) {
      const command = tacticalODIStep(s);
      if (s.core.phase === "READY" && !SETTLING.has(command.kind)) break;
      s = executeODICommand(s, command).session;
    }
    expect(s.core.phase).toBe("READY");
    // The captain may already have changed the plan in this over, so take only the plan's own fields.
    const stored = s.core.bowlingPlan!;
    const plan = { bowlerId: stored.bowlerId, line: stored.line, length: stored.length, variationId: stored.variationId, effort: stored.effort };
    const fielding = s.core.innings[s.core.activeInningsIndex]!.innings.bowlingTeamId;
    // A change within the over to a length the captain does not want: the stored plan now carries `type`.
    s = executeODICommand(s, {
      commandId: `user-plan-${s.revision + 1}`, expectedRevision: s.revision, actorId: `USER:${fielding}`,
      kind: "SET_BOWLING_PLAN", payload: { ...plan, length: LENGTHS.find(l => l !== plan.length)! },
    }).session;
    expect(Object.keys(s.core.bowlingPlan!)).toContain("type");

    const command = tacticalODIStep(s);
    expect(command.kind).toBe("SET_BOWLING_PLAN");
    expect(() => executeODICommand(s, command)).not.toThrow();
    expect(command.payload).toEqual({ ...plan });
  });
});
