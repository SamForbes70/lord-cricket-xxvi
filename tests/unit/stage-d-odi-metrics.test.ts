import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addBall, bootstrapMetrics, compareMetrics, computeMetrics, emptyInnings, phaseIndex, quantile, teamSpread,
  type OdiBall, type OdiInningsRecord, type OdiMatchRecord,
} from "../../scripts/stage-d/odi-metrics.js";

/** Stage D slice D1: one-day metric code (research only). Every match here is fabricated. */
const PATTERN = [0, 1, 4, 0, 2, 6];
const WICKETS: Record<number, string> = { 9: "caught", 99: "bowled", 249: "lbw", 255: "run out" };
const plain = (batRuns: number, extra: Partial<OdiBall> = {}): OdiBall => ({
  legal: true, batRuns, wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0,
  boundary: batRuns === 4 ? "FOUR" : batRuns === 6 ? "SIX" : "NONE", dismissal: null, ...extra,
});

/** The fabricated match of tests/test_d1_real_extract.py, built independently here as OdiBall values. */
function fabricated(): OdiMatchRecord {
  const a = emptyInnings("Alpha", "Beta", null);
  for (let o = 0; o < 50; o += 1) {
    if (o === 0) addBall(a, plain(0, { legal: false, wides: 1 }));
    if (o === 45) addBall(a, plain(1, { legal: false, noBalls: 1 }));
    for (let k = 0; k < 6; k += 1) {
      const i = 6 * o + k;
      if (i === 60) addBall(a, plain(0, { byes: 1 }));
      else if (i === 150) addBall(a, plain(0)); // retired hurt: not a wicket
      else addBall(a, plain(PATTERN[k]!, { dismissal: WICKETS[i] ?? null }));
    }
  }
  const b = emptyInnings("Beta", "Alpha", 655);
  for (let i = 0; i < 10; i += 1) addBall(b, plain(0, { dismissal: "bowled" }));
  b.allOut = true;
  return { matchId: "fab-1", date: "2016-01-01", teams: ["Alpha", "Beta"], result: "WIN", winner: "Alpha", innings: [a, b] };
}

function synthetic(matchId: string, teams: [string, string], first: number, second: number, winner: string | null, tie = false): OdiMatchRecord {
  const make = (bat: string, bowl: string, runs: number, target: number | null): OdiInningsRecord => {
    const r = emptyInnings(bat, bowl, target);
    for (let i = 0; i < 300; i += 1) addBall(r, plain(i < runs % 300 ? 1 : 0));
    r.runs += runs - (runs % 300); // bulk runs without changing the ball mix (test only)
    return r;
  };
  return { matchId, date: null, teams, result: tie ? "TIE" : winner ? "WIN" : "NO_RESULT", winner,
    innings: [make(teams[0], teams[1], first, null), make(teams[1], teams[0], second, first + 1)] };
}

describe("Stage D D1 one-day metrics", () => {
  it("folds the fabricated match exactly as the Python extraction does", () => {
    const fixture = JSON.parse(readFileSync("tests/fixtures/stage-d/d1-fold-fixture.json", "utf8")) as { expected: OdiMatchRecord };
    const m = fabricated();
    const first = m.innings[0]!;
    expect([first.runs, first.wickets, first.legalBalls]).toEqual([654, 4, 300]);
    expect(first.phases.map((p) => p.runs)).toEqual([131, 391, 132]);
    expect(first.fow).toEqual([10, 100, 250, 256]);
    // Same innings records as scripts/stage-d/d1-real-extract.py (counted is set by the extraction rule there).
    expect(m.innings.map((x) => ({ ...x, counted: true }))).toEqual(fixture.expected.innings);
  });

  it("assigns phases by legal balls bowled before the ball", () => {
    expect([phaseIndex(0), phaseIndex(59), phaseIndex(60), phaseIndex(239), phaseIndex(240), phaseIndex(299)]).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("computes rates, fall of wickets and dismissal shares", () => {
    const m = computeMetrics([fabricated()]);
    expect(m["inn1.runs.mean"]).toBe(654);
    expect(m["inn1.overs1to10.runRate"]).toBeCloseTo((6 * 131) / 60, 10);
    expect(m["inn1.overs11to40.runRate"]).toBeCloseTo((6 * 391) / 180, 10);
    expect(m["inn1.overs41to50.wicketsPer10Overs"]).toBeCloseTo((60 * 2) / 60, 10);
    expect(m["inn1.fow1.over"]).toBeCloseTo(10 / 6, 10);
    expect(m["inn1.fow5.share"]).toBe(0);
    expect(m["inn2.fow10.share"]).toBe(1);
    expect(m["inn2.allOut.rate"]).toBe(1);
    // Ball mix over both innings: 310 legal balls, 99 + 10 dots.
    expect(m["all.dotPct"]).toBeCloseTo((100 * 109) / 310, 10);
    expect(m["all.fourPct"]).toBeCloseTo((100 * 50) / 310, 10);
    expect(m["all.extras.perInnings"]).toBe(1.5); // a wide, a no-ball and a bye over two innings
    expect(m["dismissal.bowled.share"]).toBeCloseTo(11 / 14, 10);
    expect(m["chase.success"]).toBe(0);
    expect(m["chase.350plus.matches"]).toBe(1);
  });

  it("leaves uncounted innings out and scores chases by target band, a tie as half", () => {
    const ms = [
      synthetic("a", ["T1", "T2"], 180, 181, "T2"),
      synthetic("b", ["T1", "T2"], 260, 200, "T1"),
      synthetic("c", ["T2", "T1"], 260, 260, null, true),
      synthetic("d", ["T2", "T1"], 320, 100, null),
    ];
    ms[3]!.innings[1]!.counted = false;
    const m = computeMetrics(ms);
    expect(m["inn2.innings"]).toBe(3);
    expect(m["chase.matches"]).toBe(3);
    expect(m["chase.under200.success"]).toBe(1);
    expect(m["chase.250to299.success"]).toBeCloseTo(0.25, 10);
    expect(Number.isNaN(m["chase.300to349.success"]!)).toBe(true);
  });

  it("quantiles interpolate linearly", () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([10, 0, 5], 0.1)).toBeCloseTo(1, 10);
  });

  it("team spread removes sampling noise and needs enough matches", () => {
    const ms: OdiMatchRecord[] = [];
    for (let i = 0; i < 40; i += 1) {
      ms.push(synthetic(`x${i}`, ["A", "B"], 250, 200, "A"));
      ms.push(synthetic(`y${i}`, ["B", "C"], 250, 200, "B"));
      ms.push(synthetic(`z${i}`, ["C", "A"], 250, 200, i % 2 ? "C" : "A"));
    }
    const t = teamSpread(ms);
    expect(t["teams.count"]).toBe(3);
    expect(t["teams.inn1RunsScored.trueSd"]).toBe(0);
    expect(t["teams.winShare.range"]).toBeCloseTo(0.75 - 0.25, 10);
    expect(t["teams.winShare.trueSd"]!).toBeGreaterThan(0);
    expect(teamSpread(ms.slice(0, 10))["teams.count"]).toBe(0);
  });

  it("compares within the +/-5% band", () => {
    const rows = compareMetrics({ a: 100, b: 100, c: 0, d: NaN }, { a: 105, b: 94.9, c: 0, d: 1 }, ["a", "b", "c", "d", "e"]);
    expect(rows.map((r) => r.withinTolerance)).toEqual([true, false, true, null, null]);
    expect(rows[1]!.gapPct).toBeCloseTo(-5.1, 6);
  });

  it("bootstraps deterministically", () => {
    const ms = [fabricated(), synthetic("a", ["T1", "T2"], 180, 181, "T2"), synthetic("b", ["T1", "T2"], 260, 200, "T1")];
    expect(bootstrapMetrics(ms, 20, 7)).toEqual(bootstrapMetrics(ms, 20, 7));
  });
});
