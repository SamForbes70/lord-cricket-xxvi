import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TIERED_FEATURED_PACK_ID } from "@lcxxvi/contracts/tiered";
import { TIERED_FEATURED_PACK } from "@lcxxvi/data/tiered";
import {
  ballSpeed, BOWLING_SPEED_BANDS, BOWLING_SPEED_VERSION, bowlingSpeedRange, currentBest, FEARSOME_SPEED, NAMED_BOWLING_SPEEDS,
  type BowlingSpeedClass,
} from "@lcxxvi/data/bowling-speed";
import type { WorldPack } from "@lcxxvi/contracts";

/** LC_BOWLING_SPEED_V1: public facts in, a repeatable speed out (docs/pavilion/step13/PACE_TRIAL_PASS_MARKS.md). */
const world = (id: string) => JSON.parse(readFileSync(`packages/data/worlds/${id}.json`, "utf8")) as WorldPack;
const count = (w: WorldPack, starPackId: string | null) => {
  const classes: Record<BowlingSpeedClass, number> = { SPIN: 0, MEDIUM: 0, FAST: 0, EXPRESS: 0 };
  const express: string[] = [], fearsome: string[] = [];
  for (const p of w.players) {
    const range = bowlingSpeedRange(p.playerId, p.bowlingStyle, starPackId);
    expect(range === null).toBe(p.bowlingStyle === null);
    if (!range) continue;
    classes[range.speedClass] += 1;
    if (range.speedClass === "EXPRESS") express.push(p.playerId);
    if (range.best >= FEARSOME_SPEED) fearsome.push(p.playerId);
  }
  return { classes, express, fearsome };
};
const many = Array.from({ length: 20_000 }, (_, i) => `player-${i}`);

describe("LC_BOWLING_SPEED_V1", () => {
  it("counts the express bowlers of the shipped worlds", () => {
    expect(BOWLING_SPEED_VERSION).toBe("LC_BOWLING_SPEED_V1");
    expect(count(world("fictional-eight-01"), null)).toEqual({
      classes: { SPIN: 50, MEDIUM: 11, FAST: 10, EXPRESS: 1 }, express: ["p143"], fearsome: [] });
    expect(count(world("fictional-tiers-24-01"), null)).toEqual({
      classes: { SPIN: 144, MEDIUM: 36, FAST: 32, EXPRESS: 4 }, express: ["p143", "p209", "p343", "p443"], fearsome: ["p209", "p343"] });
    // A three-tier career with its star players: Lachlan Stuart is the fifth express bowler and the third past 160.
    expect(count(world("fictional-tiers-24-01"), TIERED_FEATURED_PACK_ID)).toEqual({
      classes: { SPIN: 144, MEDIUM: 36, FAST: 31, EXPRESS: 5 }, express: ["p103", "p143", "p209", "p343", "p443"], fearsome: ["p103", "p209", "p343"] });
  });

  it("makes about 1 FAST bowler in 8 express and 1 in 32 able to pass 160", () => {
    const ranges = many.map((id) => bowlingSpeedRange(id, "FAST")!);
    expect(ranges.filter((r) => r.speedClass === "EXPRESS").length / many.length).toBeCloseTo(1 / 8, 2);
    expect(ranges.filter((r) => r.best >= FEARSOME_SPEED).length / many.length).toBeCloseTo(1 / 32, 2);
  });

  it("names Lachlan Stuart only where the star pack is in use", () => {
    const star = TIERED_FEATURED_PACK.players.find((p) => p.name === "Lachlan Stuart")!;
    expect(NAMED_BOWLING_SPEEDS).toEqual([{ sourcePackId: TIERED_FEATURED_PACK_ID, playerId: star.playerId, range: { speedClass: "EXPRESS", normal: 1490, best: 1615 } }]);
    expect(bowlingSpeedRange(star.playerId, star.bowlingStyle, TIERED_FEATURED_PACK_ID)!.best).toBe(1615);
    // The same id is another player elsewhere, and a star edited into another style loses the named speed.
    expect(bowlingSpeedRange(star.playerId, "FAST")!.speedClass).toBe("FAST");
    expect(bowlingSpeedRange(star.playerId, "MEDIUM", TIERED_FEATURED_PACK_ID)!.speedClass).toBe("MEDIUM");
  });

  it("keeps every range and every Normal or flat-out ball inside the owner's bands", () => {
    for (const style of ["FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST"] as const) for (const id of many.slice(0, 1500)) {
      const range = bowlingSpeedRange(id, style)!, band = BOWLING_SPEED_BANDS[range.speedClass];
      expect(range.normal).toBeGreaterThanOrEqual(band.min);
      expect(range.best).toBeLessThanOrEqual(band.max);
      expect(range.best).toBeGreaterThan(range.normal);
      const ball = (effort: "CONSERVE" | "NORMAL" | "MAXIMUM", executedLength: "SHORT" | "FULL_TOSS") =>
        ballSpeed({ range, effort, executedLength, matchId: "m-1", attemptOrdinal: 7, bowlerId: id });
      for (const length of ["SHORT", "FULL_TOSS"] as const) {
        for (const effort of ["NORMAL", "MAXIMUM"] as const) {
          expect(ball(effort, length)).toBeGreaterThanOrEqual(band.min);
          expect(ball(effort, length)).toBeLessThanOrEqual(range.best);
        }
        expect(Math.abs(ball("NORMAL", length) - range.normal)).toBeLessThanOrEqual(32);
        expect(ball("MAXIMUM", length)).toBeGreaterThanOrEqual(range.best - 52);
        expect(ball("CONSERVE", length)).toBeLessThan(range.normal - 45);
      }
    }
  });

  it("gives the same ball the same speed, and different balls different ones", () => {
    const range = bowlingSpeedRange("p143", "FAST")!;
    const ball = (attemptOrdinal: number, matchId = "m-1") => ballSpeed({ range, effort: "MAXIMUM", executedLength: "GOOD", matchId, attemptOrdinal, bowlerId: "p143" });
    expect(ball(3)).toBe(ball(3));
    expect(new Set(Array.from({ length: 24 }, (_, i) => ball(i))).size).toBeGreaterThan(8);
    expect(Array.from({ length: 24 }, (_, i) => ball(i, "m-2"))).not.toEqual(Array.from({ length: 24 }, (_, i) => ball(i)));
  });

  it("puts 160 out of reach once stamina is well below 40%", () => {
    const range = NAMED_BOWLING_SPEEDS[0]!.range;
    expect(currentBest(range)).toBe(1615);
    expect(currentBest(range, 4000)).toBe(1615);
    expect(currentBest(range, 3600)).toBe(1605);
    expect(currentBest(range, 3000)).toBe(1590);
    for (let i = 0; i < 200; i += 1)
      expect(ballSpeed({ range, effort: "MAXIMUM", executedLength: "SHORT", matchId: "m", attemptOrdinal: i, bowlerId: "p103", staminaBp: 3000 })).toBeLessThan(FEARSOME_SPEED);
  });
});
