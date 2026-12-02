import { describe, expect, it } from "vitest";
import { runTacticalT20 } from "../../apps/batch/src/tactical-match.js";
import {
  directedAggression, directedBowlingPlan, fifthBowler, NO_DIRECTIVES, rankOppositionBowlers, resolveBattingTargets,
  type BattingDirective, type PublicBowler,
} from "../../scripts/tactical-directives/directives.js";
import { matchRecord, playMatch, seededCase, setupFor } from "../../scripts/tactical-directives/td-game.js";
import { ARMS } from "../../scripts/tactical-directives/td-measure.js";
import { meanInterval, ratio, wilson } from "../../scripts/tactical-directives/td-summary.js";

/**
 * P1 item 3 research (docs/design/TACTICAL_DIRECTIVES.md): the directive compiler is pure and bounded, and the harness
 * with no directive is exactly the current tactical captain in the real engine. Nothing here changes a game file.
 */
const bowler = (playerId: string, skill: number, style: string | null = "FAST"): PublicBowler =>
  ({ playerId, bowlingStyle: style, control: skill, movement: skill, variation: skill, stamina: skill });
const TARGET: BattingDirective = { target: "FIFTH_BOWLER", boost: 1, seeOff: "STRONGEST", drop: 1 };

describe("tactical directives research compiler", () => {
  it("ranks bowling-capable players by public skill, leaving out the keeper and non-bowlers", () => {
    const xi = [bowler("b", 60), bowler("a", 60), bowler("k", 10), bowler("n", 5, null), bowler("c", 70), bowler("d", 40)];
    expect(rankOppositionBowlers(xi, "k")).toEqual(["d", "a", "b", "c"]);
    expect(fifthBowler(["w6", "w5", "w4", "w3", "w2", "w1"])).toBe("w5");
    expect(fifthBowler(["w3", "w2"])).toBe("w3");
  });

  it("moves aggression only against the named bowlers, clamps it, and steps aside in the last over", () => {
    const targets = resolveBattingTargets(TARGET, ["w6", "w5", "w4", "w3", "w2", "w1"]);
    expect(targets).toEqual({ targetId: "w5", seeOffId: "w1" });
    expect(directedAggression(2, "w5", TARGET, targets, 60)).toBe(3);
    expect(directedAggression(4, "w5", TARGET, targets, 60)).toBe(4);
    expect(directedAggression(2, "w1", TARGET, targets, 60)).toBe(1);
    expect(directedAggression(0, "w1", TARGET, targets, 60)).toBe(0);
    expect(directedAggression(2, "w3", TARGET, targets, 60)).toBe(2);
    expect(directedAggression(2, "w5", TARGET, targets, 6)).toBe(2);
    expect(directedAggression(2, null, TARGET, targets, 60)).toBe(2);
  });

  it("changes the line everywhere and the death length only for pace", () => {
    const captain = { length: "YORKER" as const, effort: "MAXIMUM" as const };
    expect(directedBowlingPlan(captain, "STUMPS", 10, "PACE", { line: "OFF", deathYorkers: null })).toEqual({ line: "OFF", length: "YORKER", effort: "MAXIMUM" });
    expect(directedBowlingPlan(captain, "STUMPS", 95, "PACE", { line: null, deathYorkers: "NONE" })).toEqual({ line: "STUMPS", length: "GOOD", effort: "MAXIMUM" });
    expect(directedBowlingPlan({ length: "SHORT", effort: "NORMAL" }, "STUMPS", 95, "PACE", { line: null, deathYorkers: "ALL" }).length).toBe("YORKER");
    expect(directedBowlingPlan({ length: "GOOD", effort: "NORMAL" }, "STUMPS", 95, "SPIN", { line: null, deathYorkers: "ALL" }).length).toBe("GOOD");
    expect(directedBowlingPlan({ length: "SHORT", effort: "NORMAL" }, "STUMPS", 80, "PACE", { line: null, deathYorkers: "ALL" }).length).toBe("SHORT");
  });

  it("summary statistics are deterministic", () => {
    expect(wilson(50, 100)).toEqual([40.4, 59.6]);
    expect(meanInterval([1, 2, 3])).toEqual({ mean: 2, ci95: [0.87, 3.13] });
    const pairs: [number, number][] = [[6, 6], [12, 6], [0, 6]];
    expect(ratio(pairs, 6)).toEqual(ratio(pairs, 6));
    expect(ratio(pairs, 6).value).toBe(6);
  });
});

describe("tactical directives research harness", () => {
  it("with no directive plays exactly the current tactical captain (apps/batch tacticalT20Step) in the real engine", () => {
    const setup = setupFor(seededCase(0, 0), "calibrated-t20-03");
    const harness = playMatch(setup, new Map());
    const captain = runTacticalT20(setup);
    // Event hashes cover command ids, which differ by prefix ("td-" against "tactical-"); everything else is equal.
    const deliveries = (s: typeof harness) => (s.events as unknown as { payload: { type: string; event?: unknown } }[])
      .filter((e) => e.payload.type === "DELIVERY_RECORDED").map((e) => e.payload.event);
    expect(deliveries(harness)).toEqual(deliveries(captain));
    expect(deliveries(harness).length).toBeGreaterThan(200);
    expect(harness.core).toEqual(captain.core);
    expect(harness.core.result).toEqual(captain.core.result);
    expect(harness.commands.map((c) => [c.kind, c.payload])).toEqual(captain.commands.map((c) => [c.kind, c.payload]));
  }, 120_000);

  it("a directive match is deterministic and its directive reaches the engine only as ordinary commands", () => {
    const setup = setupFor(seededCase(1, 0), "calibrated-t20-03");
    const team = setup.teams[0].teamId;
    const sheets = new Map([[team, ARMS["line-off"]!.sheet!]]);
    const a = playMatch(setup, sheets), b = playMatch(setup, sheets);
    expect(a.lastEventHash).toBe(b.lastEventHash);
    expect(matchRecord(a, "x")).toEqual(matchRecord(b, "x"));
    const offPlans = a.commands.filter((c) => c.kind === "SET_BOWLING_PLAN" && (c.payload as { line: string }).line === "OFF");
    expect(offPlans.length).toBeGreaterThan(0);
    expect(offPlans.every((c) => c.actorId === `AI:${team}`)).toBe(true);
    expect(new Set(a.commands.map((c) => c.kind))).toEqual(new Set(["CONFIRM_TEAMS", "CALL_TOSS", "CHOOSE_INNINGS", "SET_BATTER", "SET_BOWLER", "SET_BATTING_PLAN", "SET_BOWLING_PLAN", "ADVANCE"]));
    expect(NO_DIRECTIVES).toEqual({ batting: null, bowling: null });
  }, 120_000);
});
