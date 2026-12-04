import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addBall, compareMetrics, computeMetrics, emptyInnings, followOnAvailable, followOnEnforced, phaseIndex, rareEvents, teamSpread, wilson,
  type RedBall, type RedInningsRecord, type RedMatchRecord,
} from "../../scripts/stage-e/red-ball-metrics.js";
import { assertNoHoldout, holdoutIdsFrom, type RecordFile } from "../../scripts/stage-e/e1-analyse.js";

/** Stage E slice E1: Test-match metric code (research only). Every match here is fabricated. */
const PATTERN = [0, 1, 0, 0, 4, 0];
const WICKETS: Record<number, string> = { 9: "caught", 119: "bowled", 479: "lbw", 500: "run out" };
const plain = (batRuns: number, extra: Partial<RedBall> = {}): RedBall => ({
  legal: true, batRuns, wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0,
  boundary: batRuns === 4 ? "FOUR" : batRuns === 6 ? "SIX" : "NONE", dismissal: null, ...extra,
});

/** The fabricated match of tests/test_e1_real_extract.py, built independently here as RedBall values. */
function fabricated(): RedMatchRecord {
  const a = emptyInnings("Alpha", "Beta", null);
  for (let o = 0; o < 100; o += 1) {
    if (o === 0) addBall(a, plain(0, { legal: false, wides: 1 }));
    if (o === 85) addBall(a, plain(1, { legal: false, noBalls: 1 }));
    for (let k = 0; k < 6; k += 1) {
      const i = 6 * o + k;
      if (i === 130) addBall(a, plain(0, { byes: 1 }));
      else if (i === 150) addBall(a, plain(0)); // retired hurt: not a wicket
      else addBall(a, plain(PATTERN[k]!, { dismissal: WICKETS[i] ?? null }));
    }
  }
  a.runs += 5; // innings-level penalty runs, as the extraction adds them
  a.end = "DECLARED";
  const b = emptyInnings("Beta", "Alpha", null);
  for (let i = 0; i < 10; i += 1) addBall(b, plain(0, { dismissal: "bowled" }));
  b.end = "ALL_OUT";
  const c = emptyInnings("Beta", "Alpha", null);
  for (let i = 0; i < 600; i += 1) addBall(c, plain(i % 6 === 0 ? 6 : 0));
  for (let i = 0; i < 9; i += 1) addBall(c, plain(0, { dismissal: "caught" }));
  c.end = "ALL_OUT"; // nine out, one absent hurt
  const d = emptyInnings("Alpha", "Beta", 96);
  for (let i = 0; i < 24; i += 1) addBall(d, plain(4));
  d.end = "TARGET_REACHED";
  return { matchId: "fab-1", date: "2016-01-01", teams: ["Alpha", "Beta"], result: "WIN", winner: "Alpha", winBy: "WICKETS", innings: [a, b, c, d] };
}

function simple(id: string, teams: [string, string], runs: number[], result: RedMatchRecord["result"], winner: string | null, winBy: RedMatchRecord["winBy"], target: number | null = null): RedMatchRecord {
  const innings = runs.map((r, k): RedInningsRecord => {
    const bat = k % 2 === 0 ? teams[0] : teams[1], bowl = bat === teams[0] ? teams[1] : teams[0];
    const x = emptyInnings(bat, bowl, k === 3 ? target : null);
    for (let i = 0; i < 300; i += 1) addBall(x, plain(i < r % 300 ? 1 : 0, { dismissal: i % 30 === 29 ? "caught" : null }));
    x.runs += r - (r % 300);
    x.end = "ALL_OUT";
    return x;
  });
  return { matchId: id, date: null, teams, result, winner, winBy, innings };
}

describe("Stage E E1 Test-match metrics", () => {
  it("folds the fabricated match exactly as the Python extraction does", () => {
    const fixture = JSON.parse(readFileSync("tests/fixtures/stage-e/e1-fold-fixture.json", "utf8")) as { expected: RedMatchRecord };
    const m = fabricated();
    const first = m.innings[0]!;
    expect([first.runs, first.wickets, first.legalBalls]).toEqual([505, 4, 600]);
    expect(first.fow).toEqual([10, 120, 480, 501]);
    expect(first.phases.map((p) => p.wkts)).toEqual([2, 1, 1]);
    expect(m).toEqual(fixture.expected);
  });

  it("assigns phases by legal balls bowled in the innings before the ball", () => {
    expect([phaseIndex(0), phaseIndex(119), phaseIndex(120), phaseIndex(479), phaseIndex(480), phaseIndex(900)]).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("computes innings, phase, result, follow-on and chase metrics", () => {
    const m = computeMetrics([fabricated()]);
    expect(m["inn1.runs.mean"]).toBe(505);
    expect(m["inn1.declared.rate"]).toBe(1);
    expect(m["inn2.allOut.rate"]).toBe(1);
    expect(m["inn3.runs.mean"]).toBe(600);
    expect(m["overs1to20.wicketsPer10Overs"]).toBeCloseTo((60 * (2 + 10 + 0)) / (120 + 10 + 120 + 24), 10);
    expect(m["followOn.available.rate"]).toBe(1);
    expect(m["followOn.enforced.rate"]).toBe(1);
    expect(m["chase.rate"]).toBe(1);
    expect(m["chase.target.mean"]).toBe(96);
    expect(m["chase.win.rate"]).toBe(1);
    expect(m["chase.under150.win"]).toBe(1);
    expect(m["result.batFirstWin.rate"]).toBe(1);
    expect(m["result.wicketsWin.rate"]).toBe(1);
    expect(m["dismissal.caught.share"]).toBeCloseTo(10 / 23, 10);
    expect(m["all.wides.per100Overs"]).toBeCloseTo(1 / ((600 + 10 + 609 + 24) / 600), 10);
    expect(followOnAvailable(fabricated())).toBe(true);
    expect(followOnEnforced(fabricated())).toBe(true);
  });

  it("leaves abandoned matches out and counts draws, innings wins and big chases", () => {
    const ms = [
      simple("a", ["A", "B"], [300, 300, 300, 100], "DRAW", null, null, 301),
      simple("b", ["A", "B"], [500, 100, 150], "WIN", "A", "INNINGS"),
      simple("c", ["A", "B"], [200, 150, 400, 451], "WIN", "B", "WICKETS", 451),
      { matchId: "d", date: null, teams: ["A", "B"] as [string, string], result: "NO_RESULT" as const, winner: null, winBy: null, innings: [] },
    ];
    ms[2]!.innings[3]!.end = "TARGET_REACHED";
    const m = computeMetrics(ms);
    expect(m["matches"]).toBe(3);
    expect(m["result.draw.rate"]).toBeCloseTo(1 / 3, 10);
    expect(m["result.inningsWin.rate"]).toBeCloseTo(1 / 3, 10);
    expect(m["chase.350plus.matches"]).toBe(1);
    expect(m["chase.350plus.win"]).toBe(1);
    expect(m["chase.250to349.draw"]).toBe(1);
    const rare = rareEvents(ms);
    expect(rare["chase350.success"]!.events).toBe(1);
    expect(rare["chase350.success"]!.base).toBe(1);
    expect(rare["result.draw"]!.base).toBe(3);
    expect(rare["followOn.enforced"]!.events).toBe(0);
  });

  it("computes Wilson intervals", () => {
    const [lo, hi] = wilson(3, 147);
    expect(lo).toBeCloseTo(0.00697, 4);
    expect(hi).toBeCloseTo(0.05828, 4);
    expect(wilson(0, 460)[0]).toBe(0);
    expect(Number.isNaN(wilson(0, 0)[0])).toBe(true);
  });

  it("measures the team spread by method of moments", () => {
    const ms: RedMatchRecord[] = [];
    for (let i = 0; i < 40; i += 1) ms.push(simple(`s${i}`, ["A", "B"], [300, 200, 100], "WIN", "A", "INNINGS"));
    for (let i = 0; i < 40; i += 1) ms.push(simple(`t${i}`, ["C", "A"], [300, 300], "DRAW", null, null));
    for (let i = 0; i < 40; i += 1) ms.push(simple(`u${i}`, ["B", "C"], [300, 300], "DRAW", null, null));
    const t = teamSpread(ms);
    expect(t["teams.count"]).toBe(3);
    expect(t["teams.points.range"]).toBeCloseTo(0.75 - 0.25, 10);
    expect(t["teams.points.trueSd"]).toBeGreaterThan(0.2);
  });

  it("compares with a +/-5% band", () => {
    const rows = compareMetrics({ a: 100, b: 100, c: 0 }, { a: 105, b: 106, c: 0 }, ["a", "b", "c"]);
    expect(rows.map((r) => r.withinTolerance)).toEqual([true, false, true]);
  });

  it("refuses the holdout", () => {
    const ids = holdoutIdsFrom();
    expect(ids.size).toBe(118);
    const ok: RecordFile = { version: "x", split: "train", records: [fabricated()] };
    expect(() => assertNoHoldout(ok, "train", ids)).not.toThrow();
    expect(() => assertNoHoldout({ ...ok, split: "holdout" }, "train", ids)).toThrow(/HOLDOUT_REFUSED/);
    const leaked = { ...fabricated(), matchId: [...ids][0]! };
    expect(() => assertNoHoldout({ ...ok, records: [leaked] }, "train", ids)).toThrow(/HOLDOUT_REFUSED/);
  });
});
