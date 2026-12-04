import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BowlingPlanSchema } from "@lcxxvi/contracts";
import {
  createODISession,
  createRed5Session,
  executeODICommand,
  executeRed5Command,
  validateODIMatchSetup,
  validateRed5MatchSetup,
  type ODISession,
  type Red5Session,
} from "@lcxxvi/simulation";
import { proposeOpponentODICommand, proposeOpponentRed5Command } from "../../apps/web/src/match/ai-opponent.js";

// After a SET_BOWLING_PLAN within an over, the engines store the BOWLING_PLAN_CHANGED event payload as the plan,
// so the stored plan also carries the event's `type` key. The command schema (BowlingPlanSchema) is strict, so an
// AI opponent that spreads the stored plan into its next SET_BOWLING_PLAN payload is refused with a ZodError.

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const worldManifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const odiTemplate = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8"));
const red5Template = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8"));

const PLAN_KEYS = Object.keys(BowlingPlanSchema.shape).sort();
const LENGTHS = ["YORKER", "FULL", "GOOD", "SHORT"] as const;

type Session = Red5Session | ODISession;
type Step<S extends Session> = {
  propose: (s: S, teamId: string, categories?: readonly string[]) => { kind: string; payload: unknown } | null;
  execute: (s: S, command: unknown) => S;
};

function driveToReady<S extends Session>(start: S, step: Step<S>): S {
  let s = start;
  for (let i = 0; i < 200 && s.core.phase !== "READY"; i += 1) {
    const command = s.setup.teams.map(t => step.propose(s, t.teamId)).find(c => c !== null);
    if (!command) throw new Error(`no command proposed in phase ${s.core.phase}`);
    s = step.execute(s, command);
  }
  expect(s.core.phase).toBe("READY");
  return s;
}

function storedPlanCarriesTypeThenAiChangesPlan<S extends Session>(start: S, step: Step<S>) {
  let s = driveToReady(start, step);
  const plan = s.core.bowlingPlan!;
  const fieldingTeam = s.setup.teams.find(t => t.playerIds.includes(plan.bowlerId))!.teamId;
  // What the AI wants now, so the stored plan can be set to something else.
  const wanted = step.propose(s, fieldingTeam, ["BOWLING_PLAN"]);
  const wantedLength = wanted?.kind === "SET_BOWLING_PLAN" ? (wanted.payload as { length: string }).length : plan.length;
  const otherLength = LENGTHS.find(l => l !== wantedLength)!;
  s = step.execute(s, {
    commandId: `user-plan-${s.revision + 1}`,
    expectedRevision: s.revision,
    actorId: `USER:${fieldingTeam}`,
    kind: "SET_BOWLING_PLAN",
    payload: { ...plan, length: otherLength },
  });
  // The engine's stored plan now carries the event's `type`: the precondition of the defect.
  expect(Object.keys(s.core.bowlingPlan!)).toContain("type");

  const command = step.propose(s, fieldingTeam, ["BOWLING_PLAN"]);
  expect(command?.kind).toBe("SET_BOWLING_PLAN");
  expect(() => step.execute(s, command)).not.toThrow();
  const payload = command!.payload as Record<string, unknown>;
  expect(Object.keys(payload).sort()).toEqual(PLAN_KEYS);
  expect(payload.bowlerId).toBe(plan.bowlerId);
  expect(payload.line).toBe(plan.line);
  expect(payload.variationId).toBe(plan.variationId);
  // Exactly the command the old spread built, less the event's `type`.
  const storedOwnFields: Record<string, unknown> = { ...(s.core.bowlingPlan as unknown as Record<string, unknown>) };
  delete storedOwnFields.type;
  expect(payload).toEqual({ ...storedOwnFields, length: payload.length, effort: payload.effort });
  expect(payload.length).not.toBe(otherLength);
}

describe("exhibition AI opponent bowling plan", () => {
  it("red-ball: builds SET_BOWLING_PLAN from the plan's own fields after a change within the over", () => {
    const req = structuredClone(red5Template);
    req.setup.seed = "ai-opponent-bowling-plan-red5";
    const setup = validateRed5MatchSetup(req, worldBytes, worldManifest);
    const start = executeRed5Command(createRed5Session(setup), {
      commandId: "init-confirm", expectedRevision: 0, actorId: "SYSTEM", kind: "CONFIRM_TEAMS", payload: {},
    }).session;
    storedPlanCarriesTypeThenAiChangesPlan<Red5Session>(start, {
      propose: (s, teamId, categories) =>
        proposeOpponentRed5Command(s, teamId, "BALANCED", categories as Parameters<typeof proposeOpponentRed5Command>[3]),
      execute: (s, command) => executeRed5Command(s, command as Parameters<typeof executeRed5Command>[1]).session,
    });
  });

  it("one-day: builds SET_BOWLING_PLAN from the plan's own fields after a change within the over", () => {
    const req = structuredClone(odiTemplate);
    req.setup.seed = "ai-opponent-bowling-plan-odi";
    const setup = validateODIMatchSetup(req, worldBytes, worldManifest);
    const start = executeODICommand(createODISession(setup), {
      commandId: "init-confirm", expectedRevision: 0, actorId: "SYSTEM", kind: "CONFIRM_TEAMS", payload: {},
    }).session;
    storedPlanCarriesTypeThenAiChangesPlan<ODISession>(start, {
      propose: (s, teamId, categories) =>
        proposeOpponentODICommand(s, teamId, categories as Parameters<typeof proposeOpponentODICommand>[2]),
      execute: (s, command) => executeODICommand(s, command as Parameters<typeof executeODICommand>[1]).session,
    });
  });
});
