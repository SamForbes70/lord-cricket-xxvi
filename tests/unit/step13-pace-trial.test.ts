import { describe, expect, it } from "vitest";
import { canCompleteBowling } from "@lcxxvi/ai";
import type { DeliveryRecorded } from "@lcxxvi/contracts";
import { bowlingSpeedRange } from "@lcxxvi/data/bowling-speed";
import { DELIVERY_DRAW_REGISTRY, MODEL_REGISTRY, type T20Session } from "@lcxxvi/simulation";
import { seededCase } from "../../scripts/tactical-directives/td-game.js";
import { playReleaseMatch, releaseSetupFor } from "../../scripts/stage-c/t2004/t2004-release.js";
import { componentsFor } from "../../scripts/stage-c/t2004/t2004-model.js";
import { playPaceMatch, staminaFromBalls, type Captain } from "../../scripts/step13/pace/pace-game.js";
import { paceAggression, paceBowlerChoice, paceEffort, type OwnBowlerView } from "../../scripts/step13/pace/pace-captain.js";
import { afterBall, afterOver, BASE_T20_04, effortInForce, fearPercent, freshStamina, PACE_C1, PACE_TERM_BOUND_BP, paceComponents, speedAt, speedTerms, staminaCost, staminaLabel, tiredTerm, type PaceBall } from "../../scripts/step13/pace/pace-model.js";

/**
 * Bowling speed and stamina trial, phase 2a (docs/pavilion/step13/PACE_TRIAL.md). Research only: nothing is registered, and the
 * harness is the released game wherever the trial adds nothing.
 */
const setup = (index: number, repeat: number) => releaseSetupFor(seededCase(index, repeat));
const both = (s: ReturnType<typeof setup>, captain: Captain) => Object.fromEntries(s.teams.map((t) => [t.teamId, captain]));
const balls = (s: T20Session) => s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => (e.payload as { event: DeliveryRecorded }).event);

describe("the pace trial's harness", () => {
  it("without the pace model plays calibrated-t20-04 as the released game does, by both ways of committing", () => {
    for (const [index, repeat] of [[0, 100], [7, 101], [42, 102]] as const) {
      const s = setup(index, repeat), real = playReleaseMatch(s, new Map());
      const rows = real.rows.map((r) => [r.inn, r.over, r.bowler, r.striker, r.executed, r.batRuns, r.wides, r.legal]);
      for (const commit of ["fast", "engine"] as const) {
        const mine = playPaceMatch({ setup: s, model: null, captains: both(s, { kind: "V6" }), commit });
        expect(mine.rows.map((r) => [r.inn, r.over, r.bowler, r.striker, r.executed, r.batRuns, r.wides, r.legal])).toEqual(rows);
        expect(mine.session.core.result).toEqual(real.session.core.result);
        expect(mine.session.core.innings).toEqual(real.session.core.innings);
        expect(mine.session.core.fatigueBp).toEqual(real.session.core.fatigueBp);
        if (commit === "engine") expect(balls(mine.session)).toEqual(balls(real.session));
      }
    }
  }, 120_000);

  it("with the pace model gives the same match by both ways, and stamina follows from the recorded balls", () => {
    for (const [index, captain] of [[3, { kind: "PACE" }], [9, { kind: "PACE_UNWATCHED" }], [12, { kind: "PACE", effort: "MAXIMUM" }]] as const) {
      const s = setup(index, 100), run = (commit: "fast" | "engine") => playPaceMatch({ setup: s, model: PACE_C1, captains: both(s, captain), commit });
      const fast = run("fast"), engine = run("engine");
      expect(fast.rows).toEqual(engine.rows);
      expect(fast.session.core.innings).toEqual(engine.session.core.innings);
      expect(fast.session.core.result).toEqual(engine.session.core.result);
      const ratings = new Map(s.teams.flatMap((t) => t.xi).map((p) => [p.playerId, p.skills.T20.stamina]));
      expect(staminaFromBalls(PACE_C1, s, fast.rows, ratings)).toEqual(fast.stamina);
    }
  }, 120_000);

  it("registers nothing", () => {
    expect(Object.keys(MODEL_REGISTRY).some((id) => id.startsWith("calibrated-t20-05"))).toBe(false);
    expect(Object.keys(DELIVERY_DRAW_REGISTRY)).toHaveLength(11);
  });
});

describe("the pace trial's model", () => {
  const FEARSOME = { speedClass: "EXPRESS", normal: 1490, best: 1615 } as const;
  const ORDINARY = { speedClass: "FAST", normal: 1380, best: 1420 } as const;
  /** Overs at a steady 160.0 from fresh, with `gap` overs of rest between them: stamina after each. */
  const spell = (rating: number, overs: number, gap: number) => {
    let s = freshStamina(["b", "other"]);
    const after: number[] = [];
    for (let o = 0; o < overs; o += 1) {
      for (let i = 0; i < 6; i += 1) s = afterBall(PACE_C1, s, "b", { speed: 1600, effort: "MAXIMUM", range: FEARSOME }, rating);
      s = afterOver(PACE_C1, s, ["b", "other"], "b", true, rating);
      after.push(s.bp.b!);
      for (let g = 0; g < gap; g += 1) s = afterOver(PACE_C1, s, ["b", "other"], "other", false, rating);
    }
    return after;
  };

  it("leaves an ordinary bowler spent after two overs at 160, and a very fit one unable to reach 160 after three, however long the rest", () => {
    for (const gap of [1, 3, 14]) {
      expect(spell(50, 1, gap)[0]).toBeGreaterThan(4000);
      expect(spell(50, 2, gap)[1]).toBeLessThan(4000);
      expect(spell(85, 2, gap)[1]).toBeGreaterThan(4000);
      const left = spell(85, 3, gap)[2]!;
      const ball = (staminaBp: number, attemptOrdinal: number): PaceBall => ({ range: { ...FEARSOME, best: 1620 }, staminaBp, matchId: "m", attemptOrdinal, bowlerId: "b", effort: "MAXIMUM",
        vsPaceRating: 50, line: "STUMPS", intendedLength: "GOOD", repeatedLengthBalls: 0 });
      // Rest cannot lift them past the ceiling three such overs leave.
      expect(left).toBeLessThanOrEqual(10000 - 3 * 2340);
      for (let n = 0; n < 200; n += 1) expect(speedAt(ball(10000 - 3 * 2340, n), "SHORT")).toBeLessThan(1600);
    }
  });

  it("costs more the faster the ball and the less fit the bowler", () => {
    const speeds = Array.from({ length: 73 }, (_, i) => 900 + i * 10), cost = (speed: number, rating = 50, effort: "NORMAL" | "MAXIMUM" = "NORMAL") => staminaCost(PACE_C1, { speed, effort, range: ORDINARY }, rating), costs = speeds.map((s) => cost(s));
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(costs[0]).toBe(35); expect(cost(1380)).toBe(90); expect(cost(1600)).toBe(450);
    expect(cost(1420, 50, "MAXIMUM")).toBe(450);
    expect(cost(1600, 85)).toBeLessThan(cost(1600));
  });

  it("keeps every speed and effort term in the owner's bound, with 1.5 times the odds at 160 for a batter rated 50", () => {
    expect(Math.exp(speedTerms(PACE_C1, 1600, 50, "NORMAL").missEdgeBp / 10000)).toBeCloseTo(1.5, 3);
    expect([20, 50, 80, 95].map(fearPercent)).toEqual([160, 100, 40, 20]);
    for (let speed = 1300; speed <= 1620; speed += 5) for (const rating of [1, 20, 50, 80, 99]) for (const effort of ["CONSERVE", "NORMAL", "MAXIMUM"] as const) {
      const t = speedTerms(PACE_C1, speed, rating, effort), unit = effort === "MAXIMUM" ? 1 : 0;
      for (const [term, own] of [[t.missEdgeBp, 2900], [t.fourBp, 0]] as const) { expect(Number.isSafeInteger(term)).toBe(true); expect(term).toBeGreaterThanOrEqual(0); expect(term + unit * own).toBeLessThanOrEqual(PACE_TERM_BOUND_BP); }
      if (speed <= 1450) expect(t).toEqual({ missEdgeBp: 0, fourBp: 0 });
    }
  });

  it("changes nothing for spin or an ordinary ball, and only the miss, edge, four and effort cells otherwise", () => {
    const ball: PaceBall = { range: ORDINARY, staminaBp: 10000, matchId: "m", attemptOrdinal: 4, bowlerId: "b", effort: "NORMAL", vsPaceRating: 50, line: "OFF", intendedLength: "GOOD", repeatedLengthBalls: 2 };
    const base = componentsFor(BASE_T20_04, "OFF", "GOOD", 2);
    expect(paceComponents(PACE_C1, ball)).toBe(base);
    expect(paceComponents(PACE_C1, { ...ball, range: bowlingSpeedRange("x", "OFF_SPIN")!, effort: "MAXIMUM" })).toBe(base);
    // The most tiredness and Conserve take off together.
    expect(1000 + PACE_C1.effort.missEdgeBp - tiredTerm(PACE_C1, 0)).toBeLessThanOrEqual(PACE_TERM_BOUND_BP);
    const quick = paceComponents(PACE_C1, { ...ball, range: FEARSOME, effort: "MAXIMUM" });
    const strip = (c: typeof base) => { const t = JSON.parse(JSON.stringify(c.tactics)); for (const row of Object.values(t.length.contact) as Record<string, number>[]) { delete row.MISS; delete row.EDGE; } for (const row of [t.effort.contact, t.effort.runs]) for (const id of ["MISS", "EDGE", "4", "6"]) delete row[id]; for (const row of Object.values(t.length.runs) as Record<string, number>[]) delete row["4"]; return t; };
    expect(strip(quick)).toEqual(strip(base));
    expect({ ...quick, tactics: null }).toEqual({ ...base, tactics: null });
    expect(quick.tactics).not.toEqual(base.tactics);
  });
});

describe("the pace trial's captain", () => {
  const own = (playerId: string, best: number, staminaBp: number, oversLeft = 4, speedClass: "FAST" | "EXPRESS" | "SPIN" = "FAST"): OwnBowlerView =>
    ({ playerId, range: { speedClass, normal: best - 60, best }, staminaBp, staminaRating: 50, oversLeft });
  const at = (bowler: OwnBowlerView, over: Partial<Parameters<typeof paceEffort>[1]> = {}) =>
    paceEffort(PACE_C1, { bowler, legalBalls: 48, wicketsLost: 2, strikerBallsFaced: 20, strikerIsTail: false, planned: "NORMAL", ...over });

  it("opens with the fastest, and never leaves an innings that cannot be bowled", () => {
    const five = ["a", "b", "c", "d", "e"].map((id, i) => own(id, 1400 + i * 10, 10000));
    expect(paceBowlerChoice({ legalBalls: 0, candidates: five, baseChoice: "a" })).toBe("e");
    expect(canCompleteBowling(19, five.map((b) => ({ playerId: b.playerId, oversLeft: b.playerId === "e" ? 3 : 4 })), "e")).toBe(true);
    expect(paceBowlerChoice({ legalBalls: 6, candidates: five, baseChoice: "a" })).toBe("a");
  });

  it("keeps flat out for its moments and keeps 45% in hand before the death", () => {
    expect(at(own("a", 1420, 10000))).toBe("NORMAL");
    expect(at(own("a", 1420, 10000), { strikerBallsFaced: 1 })).toBe("MAXIMUM");
    expect(at(own("a", 1420, 10000), { strikerIsTail: true })).toBe("MAXIMUM");
    expect(at(own("a", 1420, 4600), { strikerIsTail: true })).toBe("NORMAL");
    expect(at(own("a", 1615, 7000, 3, "EXPRESS"), { strikerIsTail: true })).toBe("NORMAL");
    expect(at(own("a", 1420, 9000, 2), { legalBalls: 96 })).toBe("MAXIMUM");
    expect(at(own("a", 1420, 5000, 2), { legalBalls: 96 })).toBe("NORMAL");
    expect(at(own("a", 1420, 5000, 1), { legalBalls: 108 })).toBe("MAXIMUM");
    expect(at(own("a", 1420, 1500), { planned: "MAXIMUM" })).toBe("NORMAL");
    expect(effortInForce(PACE_C1, "MAXIMUM", 1999)).toBe("NORMAL");
  });

  it("knows only the label and the speeds it has seen of the other side's bowler", () => {
    expect([10000, 6500, 6499, 3500, 3499].map(staminaLabel)).toEqual(["FRESH", "FRESH", "TIRING", "TIRING", "NEARLY_SPENT"]);
    const v = { legalBalls: 60, requiredRate: null };
    expect(paceAggression(2, { label: "FRESH", fastestRecent: 1604 }, v)).toBe(1);
    expect(paceAggression(2, { label: "FRESH", fastestRecent: 1590 }, v)).toBe(2);
    expect(paceAggression(2, { label: "NEARLY_SPENT", fastestRecent: 1604 }, v)).toBe(3);
  });
});
