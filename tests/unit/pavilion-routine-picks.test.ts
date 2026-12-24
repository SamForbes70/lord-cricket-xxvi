import { describe, expect, it, vi } from "vitest";
import { hasOwnOrder, noteOwnOrder } from "../../apps/web/src/match/own-order.js";
import { routinePickArmed, routinePickMoment } from "../../apps/web/src/match/routine-picks.js";

const t20 = (decision: "BATTER" | "BOWLER", legalBalls: number, wickets = 0, runsNeeded: number | null = null) =>
  routinePickMoment({ format: "T20", decision, legalBalls, wickets, runsNeeded });

describe("Pavilion B2: routine picks and key moments", () => {
  it("asks the player for the openers, the opening bowler and the first over after the powerplay", () => {
    expect(t20("BATTER", 0).key).toBe(true);
    expect(t20("BOWLER", 0).key).toBe(true);
    expect(t20("BOWLER", 36).key).toBe(true);
  });

  it("makes middle-overs picks for the player", () => {
    expect(t20("BOWLER", 6).key).toBe(false);
    expect(t20("BOWLER", 60).key).toBe(false);
    expect(t20("BATTER", 40, 2).key).toBe(false);
  });

  it("asks at the death, for the lower order and in a tight chase", () => {
    expect(t20("BOWLER", 90).key).toBe(true);
    expect(t20("BATTER", 100, 2).key).toBe(true);
    expect(t20("BATTER", 40, 5).key).toBe(true);
    // 60 needed off 36 balls is 10 an over: tight. 30 off 60 is 3 an over: routine.
    expect(t20("BOWLER", 84, 3, 60).key).toBe(true);
    expect(t20("BOWLER", 60, 3, 30).key).toBe(false);
  });

  it("uses the one-day shape and never automates red-ball choices", () => {
    expect(routinePickMoment({ format: "ODI", decision: "BOWLER", legalBalls: 60, wickets: 0, runsNeeded: null }).key).toBe(true);
    expect(routinePickMoment({ format: "ODI", decision: "BOWLER", legalBalls: 120, wickets: 0, runsNeeded: null }).key).toBe(false);
    expect(routinePickMoment({ format: "ODI", decision: "BOWLER", legalBalls: 240, wickets: 0, runsNeeded: null }).key).toBe(true);
    expect(routinePickMoment({ format: "RED_BALL", decision: "BOWLER", legalBalls: 120, wickets: 0, runsNeeded: null }).key).toBe(true);
  });

  it("asks for 7 of the 20 bowler choices in a T20 innings with no chase pressure", () => {
    const asked = Array.from({ length: 20 }, (_, over) => t20("BOWLER", over * 6).key).filter(Boolean).length;
    expect(asked).toBe(7);
  });

  it("sends in the openers of the player's own order, and still asks at the other key moments (item 232)", () => {
    const own = (legalBalls: number, wickets = 0, runsNeeded: number | null = null) =>
      routinePickMoment({ format: "T20", decision: "BATTER", legalBalls, wickets, runsNeeded, ownOrder: true }).key;
    expect(own(0)).toBe(false);
    expect(own(0, 0, 150)).toBe(false);
    // A chase of nine an over or more is tight from the first ball.
    expect(own(0, 0, 180)).toBe(true);
    expect(own(40, 2)).toBe(false);
    expect(own(40, 5)).toBe(true);
    expect(own(90, 1)).toBe(true);
    expect(routinePickMoment({ format: "T20", decision: "BOWLER", legalBalls: 0, wickets: 0, runsNeeded: null, ownOrder: true }).key).toBe(true);
  });

  it("makes no pick until the player has acted in this page, so a reload never moves a match on", () => {
    const openers = { decision: "BATTER" as const, legalBalls: 0, wickets: 0 };
    const reloaded = { advanced: false, acted: false };
    const tossed = { advanced: false, acted: true };
    const playing = { advanced: true, acted: true };
    expect(routinePickArmed({ ...openers, ownOrder: true }, reloaded)).toBe(false);
    expect(routinePickArmed({ ...openers, ownOrder: true }, tossed)).toBe(true);
    // Everything else waits for the player to play on, as before.
    expect(routinePickArmed({ ...openers, ownOrder: false }, tossed)).toBe(false);
    expect(routinePickArmed({ decision: "BATTER", legalBalls: 30, wickets: 1, ownOrder: true }, tossed)).toBe(false);
    expect(routinePickArmed({ decision: "BOWLER", legalBalls: 0, wickets: 0, ownOrder: true }, tossed)).toBe(false);
    expect(routinePickArmed({ decision: "BOWLER", legalBalls: 30, wickets: 1, ownOrder: false }, playing)).toBe(true);
  });

  it("knows whose order a match is played in, for that match only and without a save", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    noteOwnOrder("game-1", ["b", "a", "c"], ["a", "b", "c"]);
    expect([hasOwnOrder("game-1"), hasOwnOrder("game-2"), hasOwnOrder(undefined)]).toEqual([true, false, false]);
    noteOwnOrder("game-1", ["a", "b", "c"], ["a", "b", "c"]);
    expect(hasOwnOrder("game-1")).toBe(false);
    // Another eleven's suggestion says nothing about this order.
    noteOwnOrder("game-1", ["b", "a", "d"], ["a", "b", "c"]);
    expect(hasOwnOrder("game-1")).toBe(false);
    vi.unstubAllGlobals();
  });
});
