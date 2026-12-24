import { describe, expect, it } from "vitest";
import { matchKeyAction, type MatchKeyFacts } from "../../apps/web/src/match/match-keys.js";
import { eligibleFirst, planChoices } from "../../apps/web/src/match/plan-choices.js";
import type { View } from "../../apps/web/src/match/protocol.js";

const press = (key: string, facts: Partial<MatchKeyFacts> = {}) => matchKeyAction({ key, modified: false, occupied: false, ownSpace: false, ...facts });

describe("match keys", () => {
  it("maps each key to its button", () => {
    expect(press(" ")).toEqual({ kind: "NEXT" });
    expect([press("o"), press("O")]).toEqual([{ kind: "OVER" }, { kind: "OVER" }]);
    expect(["1", "2", "3", "4", "5"].map((k) => press(k))).toEqual([0, 1, 2, 3, 4].map((index) => ({ kind: "PLAN", index })));
    expect(press("f")).toEqual({ kind: "TAB", tab: "field" });
    expect(press("s")).toEqual({ kind: "TAB", tab: "scorecard" });
    expect(press("Escape")).toEqual({ kind: "CLOSE" });
    expect(["0", "6", "a", "Enter", "Tab", "ArrowDown", "F5"].map((k) => press(k))).toEqual([null, null, null, null, null, null, null]);
  });
  it("leaves every key alone in a field, menu or dialog, or with a modifier held", () => {
    for (const key of [" ", "o", "1", "f", "s", "Escape"]) {
      expect(press(key, { occupied: true })).toBeNull();
      expect(press(key, { modified: true })).toBeNull();
    }
  });
  it("leaves Space, and only Space, to a button reached with the keyboard", () => {
    expect(press(" ", { ownSpace: true })).toBeNull();
    expect(press("o", { ownSpace: true })).toEqual({ kind: "OVER" });
  });
});

const view = (over: Partial<View> = {}): View => ({
  phase: "READY", activeIndex: 0, names: { a: "Ann Able", b: "Bo Best", c: "Cy Cole" },
  innings: [{ innings: { strikerEnd: "NORTH", northBatterId: "a", southBatterId: "b", bowlerId: "c" } }],
  battingPlans: { a: { aggression: 3, intent: "NORMAL" }, b: { aggression: 0, intent: "NORMAL" } },
  bowlingPlan: { bowlerId: "c" },
  recommendation: { aggression: { playerId: "a", level: 4 } },
  tacticalAssistant: { presets: [
    { presetId: "BOWL_YORKER_CLOSE", label: "Yorkers", tradeOff: "Tiring.", activeNow: true, contextualMatch: false, bowlingPatch: { line: "STUMPS", length: "YORKER", effort: "MAXIMUM", variationId: "STOCK" } },
  ] },
  ...over,
}) as unknown as View;

describe("plan buttons", () => {
  it("offers the batter on strike five aggression levels, as the Tactics tab does", () => {
    const plan = planChoices(view(), { batting: true, bowling: false })!;
    expect(plan.heading).toBe("Aggression: Ann Able");
    expect(plan.choices.map((c) => c.label)).toEqual(["Defend", "Cautious", "Balanced", "Positive", "Attack"]);
    expect(plan.choices.map((c) => c.pressed)).toEqual([false, false, false, true, false]);
    expect(plan.choices[0]!.action).toEqual({ kind: "SET_BATTING_PLAN", payload: { playerId: "a", aggression: 0, intent: "NORMAL" } });
    expect(plan.note).toBe("Suggested: Attack.");
  });
  it("offers the bowling plans while the player's side is in the field, never the batters' aggression", () => {
    const plan = planChoices(view(), { batting: false, bowling: true })!;
    expect(plan.heading).toBe("Bowling plan: Cy Cole");
    expect(plan.choices).toHaveLength(5);
    expect(plan.choices[3]).toMatchObject({ label: "Yorkers", pressed: true, action: { kind: "SET_BOWLING_PLAN", payload: { bowlerId: "c", line: "STUMPS", length: "YORKER", effort: "MAXIMUM", variationId: "STOCK" } } });
    expect(JSON.stringify(plan)).not.toContain("SET_BATTING_PLAN");
    expect(plan.choices[0]!.action).toBeNull(); // a plan the assistant does not offer cannot be sent
  });
  it("sends nothing until play is ready, and offers nothing before an innings, after the match or for the other side", () => {
    expect(planChoices(view({ phase: "AWAITING_BOWLER" }), { batting: true, bowling: false })!.choices.every((c) => c.action === null)).toBe(true);
    expect(planChoices(view({ phase: "COMPLETE" }), { batting: true, bowling: true })).toBeNull();
    expect(planChoices(view({ innings: [] }), { batting: true, bowling: true })).toBeNull();
    expect(planChoices(view(), { batting: false, bowling: false })).toBeNull();
  });
});

it("lists the players who can be picked first, each group in its own order", () => {
  const list = [{ id: "1", reason: "Keeper" }, { id: "2", reason: "" }, { id: "3", reason: "Not a bowler" }, { id: "4", reason: "" }];
  expect(eligibleFirst(list)).toEqual({ eligible: [list[1], list[3]], others: [list[0], list[2]] });
  // On a phone, where two rows fit, the recommended player leads.
  const three = [{ id: "a", reason: "", recommended: false }, { id: "b", reason: "", recommended: true }, { id: "c", reason: "", recommended: false }];
  expect(eligibleFirst(three, true).eligible.map((c) => c.id)).toEqual(["b", "a", "c"]);
  expect(eligibleFirst(three).eligible.map((c) => c.id)).toEqual(["a", "b", "c"]);
});
