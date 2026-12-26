import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { T20BallRecordSchema, type T20BallRecord } from "@lcxxvi/contracts";
import {
  BALL_FACT_AUDIENCE, BALL_KINDS, ballNameTo, ballSeenBy, ballsShownSoFar, intendedPath, signatureBallSeenBy, type PublicBall,
} from "@lcxxvi/contracts/ball-record";

type Fixture = { facts: Parameters<typeof ballSeenBy>[2]; records: T20BallRecord[]; results: string[]; seenByBowlingSide: PublicBall[]; seenByBattingSide: PublicBall[] };
const over = JSON.parse(readFileSync("tests/fixtures/t20-05/one-over.json", "utf8")) as Fixture;

describe("the public ball record, LC_T20_BALL_RECORD_V1", () => {
  it("the fixture is one full over: six legal balls and a wide, each a valid record", () => {
    expect(over.records).toHaveLength(7);
    for (const record of over.records) expect(T20BallRecordSchema.parse(record)).toEqual(record);
    expect(over.records.map((r) => r.attemptOrdinal)).toEqual([97, 98, 99, 100, 101, 102, 103]);
    expect(over.seenByBattingSide.map((b) => `${b.over}.${b.ball}`)).toEqual(["3.1", "3.2", "3.3", "3.4", "3.4", "3.5", "3.6"]);
  });
  it("both sides' views are exactly what ballSeenBy gives", () => {
    const see = (controls: string[]) => over.records.map((r) => ballSeenBy(r, { controls }, over.facts));
    expect(see(["fixture-bowling-side"])).toEqual(over.seenByBowlingSide);
    expect(see(["fixture-batting-side"])).toEqual(over.seenByBattingSide);
    expect(see([])).toEqual(over.seenByBattingSide);
  });
  it("the audience table is kept: who chose a ball and how hard it was bowled reach only the side that bowled it", () => {
    for (const [fact, audience] of Object.entries(BALL_FACT_AUDIENCE)) {
      for (const [i, own] of over.seenByBowlingSide.entries()) {
        const other = over.seenByBattingSide[i]!;
        if (audience === "NEVER") { expect(own).not.toHaveProperty(fact); expect(other).not.toHaveProperty(fact); }
        else if (audience === "OWN") { expect(own[fact as "effort"]).not.toBeNull(); expect(other[fact as "effort"]).toBeNull(); }
        else expect(other[fact as "name"]).toEqual(own[fact as "name"]);
      }
    }
  });
  it("a record with a field more, a field less or an unknown ball is refused", () => {
    const record = over.records[0]!;
    expect(T20BallRecordSchema.safeParse({ ...record, chance: 17 }).success).toBe(false);
    expect(T20BallRecordSchema.safeParse({ ...record, read: undefined }).success).toBe(false);
    expect(T20BallRecordSchema.safeParse({ ...record, meant: { kind: "doosra", length: "GOOD" } }).success).toBe(false);
    expect(T20BallRecordSchema.safeParse({ ...record, meant: { kind: "stock", length: "FULL_TOSS" } }).success).toBe(false);
  });
  it("a ball is named, and goes, by the batter on strike", () => {
    expect(ballNameTo("outswinger", "FAST", "R")).toBe("Outswinger");
    expect(ballNameTo("outswinger", "FAST", "L")).toBe("Inswinger");
    expect(intendedPath("outswinger", "FAST", "R")).toEqual({ path: "AWAY", movesFrom: "AIR" });
    expect(intendedPath("outswinger", "FAST", "L")).toEqual({ path: "IN", movesFrom: "AIR" });
    // An off break turns in to a right-hander; a leg break and a slow left-armer's break go away.
    expect((["OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST"] as const).map((s) => intendedPath("stock", s, "R").path)).toEqual(["IN", "AWAY", "AWAY", "IN"]);
    expect(intendedPath("wrong-un", "LEG_SPIN", "R").path).toBe("IN");
    expect(intendedPath("wrong-un", "LEFT_ARM_WRIST", "R").path).toBe("AWAY");
    for (const kind of BALL_KINDS) for (const hand of ["R", "L"] as const) expect(ballNameTo(kind, "FAST", hand).length).toBeGreaterThan(3);
  });
  it("the other side's list grows as balls are bowled, and its signature ball waits for the third", () => {
    const seen = over.seenByBattingSide;
    expect(ballsShownSoFar(seen.slice(0, 3), "fixture-bowler")).toEqual(["outswinger"]);
    expect(ballsShownSoFar(seen, "fixture-bowler")).toEqual(["outswinger", "out-seamer", "bouncer", "in-seamer"]);
    expect(ballsShownSoFar(seen, "someone-else")).toEqual([]);
    expect(signatureBallSeenBy("outswinger", false, seen.slice(0, 2), "fixture-bowler")).toBeNull();
    expect(signatureBallSeenBy("outswinger", false, seen.slice(0, 3), "fixture-bowler")).toBe("outswinger");
    expect(signatureBallSeenBy("outswinger", true, [], "fixture-bowler")).toBe("outswinger");
  });
});
