import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BowlingPlanSchema, WorldPackSchema, type T20Command } from "@lcxxvi/contracts";
import { bowlingPlanFields } from "../../apps/web/src/match/bowling-plan.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION, type Action } from "../../apps/web/src/match/protocol.js";

// After a SET_BOWLING_PLAN within an over the T20 engine stores the BOWLING_PLAN_CHANGED event payload as the plan,
// so the view's bowlingPlan also carries the event's `type` key. The close-finish bowling buttons must send only the
// plan's own fields: the strict BowlingPlanSchema refuses `type`, and the command fails.

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const world = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
const PLAN_KEYS = Object.keys(BowlingPlanSchema.shape).sort();

// CloseFinish is a .tsx module and tsconfig.tools.json (which type-checks tests) has no JSX setting, so it is loaded
// through a non-literal dynamic import and typed here by the props this test passes.
type CloseFinishProps = {
  view: View; playerTeamId: string; finished: boolean; disabled: boolean; playing: boolean; report: string;
  command: (action: Action, label: string) => void; select: (action: Action) => void; stop: () => void;
};
const closeFinishModule = "../../apps/web/src/match/CloseFinish.js";
const { CloseFinish } = (await import(/* @vite-ignore */ closeFinishModule)) as { CloseFinish: (props: CloseFinishProps) => unknown };

type Ctl = ReturnType<typeof createMatchController>;
type View = NonNullable<ReturnType<Ctl["handle"]>["view"]>;

function selection(teamIndex: number) {
  const team = world.teams[teamIndex]!;
  const players = team.squadIds.map((id) => world.players.find((p) => p.playerId === id)!);
  const keeper = players.find((p) => p.role === "KEEPER")!;
  const bowlers = players
    .filter((p) => p.playerId !== keeper.playerId && (p.role === "BOWLER" || p.role === "ALLROUNDER" || p.bowlingStyle !== null))
    .slice(0, 5);
  const rest = players.filter((p) => p.playerId !== keeper.playerId && !bowlers.includes(p));
  const xi = [keeper, ...bowlers, ...rest].slice(0, 11);
  return { teamId: team.teamId, playerIds: xi.map((p) => p.playerId), captainId: xi[0]!.playerId, keeperId: keeper.playerId };
}

/** Every onClick in a rendered element tree, without a DOM: CloseFinish is a plain function component. */
function clickables(node: unknown, out: Array<() => void> = []): Array<() => void> {
  if (Array.isArray(node)) {
    for (const child of node) clickables(child, out);
    return out;
  }
  if (!node || typeof node !== "object" || !("props" in node)) return out;
  const props = (node as { props: { onClick?: () => void; children?: unknown } }).props;
  if (typeof props.onClick === "function") out.push(props.onClick);
  return clickables(props.children, out);
}

describe("T20 close-finish bowling buttons", () => {
  it("send only the plan's own fields after a plan change within the over", () => {
    const ctl = createMatchController(worldBytes, manifest, () => "close-finish-bowling-plan");
    let n = 0;
    let expectedRevision = 0;
    const send = (body: Record<string, unknown>, requestId = `ui-${++n}`) => {
      const r = ctl.handle({ version: UI_VERSION, requestId, expectedRevision, ...body } as never);
      if (!r.error) expectedRevision = r.revision;
      return r;
    };
    let view: View = send({ type: "START", format: "T20", selections: [selection(0), selection(1)], groundId: world.grounds[0]!.groundId }).view!;
    const act = (action: Action, actorId: string) => {
      const id = `ui-${++n}`;
      const command = { ...action, actorId, commandId: id, expectedRevision: view.revision } as T20Command;
      const r = send({ type: "COMMAND", origin: "HUMAN", command }, id);
      if (r.view) view = r.view;
      return r;
    };
    for (let i = 0; i < 20 && view.phase !== "READY"; i += 1) {
      const team = view.decisionTeamId ?? view.teams[0]!.id;
      const pick = view.candidates.find((c) => !c.reason)?.id;
      if (view.phase === "TOSS") act({ kind: "CALL_TOSS", payload: { teamId: team, call: "HEADS" } } as Action, `USER:${team}`);
      else if (view.phase === "AWAITING_INNINGS") act({ kind: "CHOOSE_INNINGS", payload: { teamId: team, choice: "BAT" } } as Action, `USER:${team}`);
      else if (view.phase === "AWAITING_BATTER") act({ kind: "SET_BATTER", payload: { teamId: team, playerId: pick! } } as Action, `USER:${team}`);
      else if (view.phase === "AWAITING_BOWLER") act({ kind: "SET_BOWLER", payload: { teamId: team, bowlerId: pick! } } as Action, `USER:${team}`);
    }
    expect(view.phase).toBe("READY");
    const plan = view.bowlingPlan!;
    const fielding = view.innings[view.activeIndex]!.innings.bowlingTeamId;

    // A plan change within the over: the engine's stored plan, and so the view's, now carries `type`.
    expect(act({ kind: "SET_BOWLING_PLAN", payload: { ...plan, effort: "MAXIMUM" } }, `USER:${fielding}`).error).toBeNull();
    expect(Object.keys(view.bowlingPlan!)).toContain("type");
    // The shared helper the close-finish buttons and the Tactics editor use keeps exactly the plan's own fields.
    const own = bowlingPlanFields(view.bowlingPlan!);
    expect(Object.keys(own).sort()).toEqual(PLAN_KEYS);
    expect(own).toEqual({ ...plan, effort: "MAXIMUM" });

    const sent: Action[] = [];
    const tree = CloseFinish({
      view, playerTeamId: fielding, finished: false, disabled: false, playing: false, report: "",
      command: (action) => sent.push(action), select: () => undefined, stop: () => undefined,
    });
    for (const click of clickables(tree)) click();
    const plans = sent.filter((a) => a.kind === "SET_BOWLING_PLAN");
    expect(plans).toHaveLength(2);
    // Both are accepted, one after the other, within the same over.
    for (const action of plans) expect(act(action, `USER:${fielding}`).error).toBeNull();

    for (const action of plans) {
      const payload = action.payload as Record<string, unknown>;
      expect(Object.keys(payload).sort()).toEqual(PLAN_KEYS);
      expect(payload.bowlerId).toBe(plan.bowlerId);
      expect(payload.variationId).toBe(plan.variationId);
    }
    expect(plans.map((a) => a.payload)).toEqual([
      { bowlerId: plan.bowlerId, line: "OFF", length: "GOOD", variationId: plan.variationId, effort: "CONSERVE" },
      { bowlerId: plan.bowlerId, line: "STUMPS", length: "YORKER", variationId: plan.variationId, effort: "MAXIMUM" },
    ]);
  });
});
