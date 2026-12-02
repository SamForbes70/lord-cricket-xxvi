/**
 * P1 item 1: geometry and timing of the 2D match canvas (apps/web/src/match/match-canvas-geometry.ts). Display only:
 * the canvas draws committed highlight cues in the ADR-041 convention and never touches the match.
 */
import { describe, expect, it } from "vitest";
import type { DeliveryRecorded, Hand } from "@lcxxvi/contracts";
import { buildDeliveryHighlightCues, positionsForFormat, reflectPointForHand, type CommittedEventEnvelopeLike } from "@lcxxvi/projections";
import { SECTOR_NAMES } from "../../packages/projections/src/commentary-phrases.js";
import {
  CANVAS_TIMING,
  canvasTextEquivalent,
  nearestFielder,
  outcomeKind,
  planDelivery,
  runsDrawn,
  sceneAt,
  summariseFrames,
  NON_STRIKER_END,
  STRIKER_END,
  type CanvasFielder,
} from "../../apps/web/src/match/match-canvas-geometry.js";
import { noteWorkerReply, takeReplyLatency } from "../../apps/web/src/match/match-canvas-metrics.js";

type Ball = Partial<DeliveryRecorded> & { shotSector?: number | null };

function delivery(sequence: number, ball: Ball): CommittedEventEnvelopeLike {
  return {
    sequence,
    type: "DELIVERY_RECORDED",
    eventHash: `${sequence.toString(16).padStart(2, "0")}${"a".repeat(62)}`,
    payload: {
      event: {
        type: "DELIVERY_RECORDED",
        inningsIndex: 0,
        deliveryIndex: sequence - 1,
        overNumber: 0,
        ballInOver: 1,
        legalBall: true,
        strikerId: "bat",
        nonStrikerId: "partner",
        bowlerId: "bowler",
        battingPlan: { aggression: 2, intent: "NORMAL" },
        bowlingPlan: { variationId: "stock", line: "STUMPS", length: "GOOD", effort: "NORMAL" },
        legality: "LEGAL",
        batRuns: 0,
        completedRuns: 0,
        boundary: "NONE",
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 },
        dismissal: null,
        strikerEndAfter: "SOUTH",
        freeHitNext: false,
        fatigueDeltaBp: 15,
        pitchWearDeltaBp: 1,
        executedLength: "GOOD",
        shotSector: 2,
        trajectory: "GROUND",
        fieldOutcome: "NONE",
        ...ball,
      } as unknown as DeliveryRecorded,
    },
  };
}

function cue(ball: Ball, hand: Hand = "R") {
  const [built] = buildDeliveryHighlightCues({
    events: [delivery(1, ball)],
    names: { bat: "Ada Batter", partner: "Partner", bowler: "Bo Bowler" },
    hands: { bat: hand, partner: "R" },
  });
  return built!;
}

function fieldersFor(hand: Hand): CanvasFielder[] {
  return positionsForFormat("T20").map((slot) => {
    const p = reflectPointForHand(slot.rhbPoint, hand);
    return { id: slot.slotId, point: { x: p.x10 / 10, y: p.y10 / 10 }, occupied: true };
  });
}

describe("2D match canvas: plan", () => {
  it("ends the ball on the batter's off side for an off-side shot, in the ADR-041 frame, for both hands", () => {
    for (const hand of ["R", "L"] as const) {
      const offSign = hand === "R" ? 1 : -1;
      for (const sector of [0, 1, 2]) {
        const plan = planDelivery(cue({ shotSector: sector, batRuns: 4, boundary: "FOUR" }, hand), hand, fieldersFor(hand));
        expect(Math.sign(plan.end.x - 100)).toBe(offSign);
      }
      for (const sector of [5, 6, 7]) {
        const plan = planDelivery(cue({ shotSector: sector, batRuns: 4, boundary: "FOUR" }, hand), hand, fieldersFor(hand));
        expect(Math.sign(plan.end.x - 100)).toBe(-offSign);
      }
    }
  });

  it("reflects a ball played by the other hand into the frame of the batter now on strike", () => {
    const played = cue({ shotSector: 2, batRuns: 1, completedRuns: 1 }, "R");
    const own = planDelivery(played, "R", fieldersFor("R"));
    const reflected = planDelivery(played, "L", fieldersFor("L"));
    expect(reflected.end.x).toBeCloseTo(200 - own.end.x, 6);
    expect(reflected.end.y).toBeCloseTo(own.end.y, 6);
    expect(played.targetPoint.x10 / 10).toBeCloseTo(own.end.x, 6);
  });

  it("calls the outcome and the runs the batters are drawn running", () => {
    expect(outcomeKind(cue({ boundary: "SIX", batRuns: 6 }))).toBe("SIX");
    expect(outcomeKind(cue({ boundary: "FOUR", batRuns: 4 }))).toBe("FOUR");
    expect(outcomeKind(cue({ batRuns: 2, completedRuns: 2 }))).toBe("RUNS");
    expect(outcomeKind(cue({}))).toBe("DOT");
    expect(outcomeKind(cue({ legality: "WIDE", legalBall: false, extras: { wides: 1, noBalls: 0, byes: 0, legByes: 0, penalties: 0 }, shotSector: null }))).toBe("EXTRA");
    expect(outcomeKind(cue({ dismissal: { kind: "BOWLED", playerId: "bat", bowlerId: "bowler", fielderId: null } as never, shotSector: null }))).toBe("WICKET");

    expect(runsDrawn({ boundary: "FOUR", legality: "LEGAL", runsScored: 4, dismissalKind: null })).toBe(0);
    expect(runsDrawn({ boundary: "NONE", legality: "LEGAL", runsScored: 2, dismissalKind: null })).toBe(2);
    expect(runsDrawn({ boundary: "NONE", legality: "WIDE", runsScored: 3, dismissalKind: null })).toBe(2);
    expect(runsDrawn({ boundary: "NONE", legality: "LEGAL", runsScored: 7, dismissalKind: null })).toBe(CANVAS_TIMING.maxRunsDrawn);
    expect(runsDrawn({ boundary: "NONE", legality: "LEGAL", runsScored: 1, dismissalKind: "RUN_OUT" })).toBe(2);
  });

  it("picks the nearest occupied fielder to chase, ignoring empty slots, and is stable on ties", () => {
    const fielders: CanvasFielder[] = [
      { id: "a", point: { x: 10, y: 10 }, occupied: true },
      { id: "b", point: { x: 50, y: 50 }, occupied: false },
      { id: "c", point: { x: 10, y: 10 }, occupied: true },
    ];
    expect(nearestFielder(fielders, { x: 50, y: 50 })?.id).toBe("a");
    expect(nearestFielder([], { x: 0, y: 0 })).toBeNull();
  });

  it("sends the chaser to the ball, halfway to a four, and nobody to a six", () => {
    const hand = "R";
    const ones = planDelivery(cue({ shotSector: 2, batRuns: 1, completedRuns: 1, fieldOutcome: "STOP" }), hand, fieldersFor(hand));
    expect(ones.chaser?.to).toEqual(ones.end);
    const four = planDelivery(cue({ shotSector: 2, batRuns: 4, boundary: "FOUR" }), hand, fieldersFor(hand));
    expect(four.chaser).not.toBeNull();
    expect(four.chaser!.to.x).toBeCloseTo((four.chaser!.from.x + four.end.x) / 2, 6);
    const six = planDelivery(cue({ shotSector: 4, batRuns: 6, boundary: "SIX", trajectory: "AERIAL" }), hand, fieldersFor(hand));
    expect(six.chaser).toBeNull();
    expect(six.loft).toBeGreaterThan(0);
  });
});

describe("2D match canvas: timing", () => {
  const hand = "R" as const;
  const kinds: Ball[] = [
    {},
    { batRuns: 1, completedRuns: 1 },
    { batRuns: 3, completedRuns: 3 },
    { batRuns: 4, boundary: "FOUR" },
    { batRuns: 6, boundary: "SIX", trajectory: "AERIAL" },
    { shotSector: null, dismissal: { kind: "BOWLED", playerId: "bat", bowlerId: "bowler", fielderId: null } as never },
    { trajectory: "AERIAL", fieldOutcome: "CATCH", dismissal: { kind: "CAUGHT", playerId: "bat", bowlerId: "bowler", fielderId: "f" } as never },
    { batRuns: 1, completedRuns: 1, fieldOutcome: "RUN_OUT", dismissal: { kind: "RUN_OUT", playerId: "partner", bowlerId: null, fielderId: "f" } as never },
    { shotSector: null, legality: "WIDE", legalBall: false, extras: { wides: 1, noBalls: 0, byes: 0, legByes: 0, penalties: 0 } },
  ];

  it("runs release, shot, outcome and done in order, from the release point to the end point, in under 2.5 s", () => {
    for (const ball of kinds) {
      const plan = planDelivery(cue(ball), hand, fieldersFor(hand));
      expect(plan.totalMs).toBeLessThan(2500);
      const start = sceneAt(plan, 0);
      expect(start.phase).toBe("DELIVERY");
      expect(start.ball).toEqual(plan.release);
      const atBat = sceneAt(plan, CANVAS_TIMING.deliveryMs);
      expect(atBat.phase).toBe("SHOT");
      expect(atBat.ball.x).toBeCloseTo(plan.crease.x, 6);
      expect(atBat.ball.y).toBeCloseTo(plan.crease.y, 6);
      const end = sceneAt(plan, Number.POSITIVE_INFINITY);
      expect(end.phase).toBe("DONE");
      expect(end.ball.x).toBeCloseTo(plan.end.x, 6);
      expect(end.ball.y).toBeCloseTo(plan.end.y, 6);
      expect(end.ballHeight).toBeCloseTo(0, 6);
      expect(end.outcomeProgress).toBe(1);
      expect(end.trail.at(-1)).toEqual(end.ball);
      expect(sceneAt(plan, plan.totalMs)).toEqual(end);
      const order = ["DELIVERY", "SHOT", "OUTCOME", "DONE"];
      let last = 0;
      for (let ms = 0; ms <= plan.totalMs + 20; ms += 1000 / 60) {
        const index = order.indexOf(sceneAt(plan, ms).phase);
        expect(index).toBeGreaterThanOrEqual(last);
        last = index;
      }
    }
  });

  it("moves the ball smoothly: no step between 60 Hz frames is larger than a sixth of the ground", () => {
    for (const ball of kinds) {
      const plan = planDelivery(cue(ball), hand, fieldersFor(hand));
      let previous = sceneAt(plan, 0).ball;
      for (let ms = 1000 / 60; ms <= plan.totalMs; ms += 1000 / 60) {
        const next = sceneAt(plan, ms).ball;
        expect(Math.hypot(next.x - previous.x, next.y - previous.y)).toBeLessThan(200 / 6);
        previous = next;
      }
    }
  });

  it("breaks the striker's stumps when bowled and the non-striker's at a run out, and runs the batters", () => {
    const bowled = planDelivery(cue(kinds[5]!), hand, fieldersFor(hand));
    expect(bowled.stumps).toBe("STRIKER");
    expect(sceneAt(bowled, CANVAS_TIMING.deliveryMs - 1).stumpsBroken).toBe(false);
    expect(sceneAt(bowled, CANVAS_TIMING.deliveryMs).stumpsBroken).toBe(true);

    const runOut = planDelivery(cue(kinds[7]!), hand, fieldersFor(hand));
    expect(runOut.stumps).toBe("NON_STRIKER");
    expect(sceneAt(runOut, runOut.startMs.outcome - 1).stumpsBroken).toBe(false);
    const runOutEnd = sceneAt(runOut, Number.POSITIVE_INFINITY);
    expect(runOutEnd.stumpsBroken).toBe(true);
    expect(runOutEnd.runsCompleted).toBe(1);
    // The second, failed run stops halfway down the pitch.
    expect(runOutEnd.striker.y).toBeCloseTo((STRIKER_END.y + NON_STRIKER_END.y) / 2, 6);

    const single = sceneAt(planDelivery(cue(kinds[1]!), hand, fieldersFor(hand)), Number.POSITIVE_INFINITY);
    expect(single.striker).toEqual(NON_STRIKER_END);
    expect(single.nonStriker).toEqual(STRIKER_END);
    expect(single.runsCompleted).toBe(1);
    const three = sceneAt(planDelivery(cue(kinds[2]!), hand, fieldersFor(hand)), Number.POSITIVE_INFINITY);
    expect(three.striker).toEqual(NON_STRIKER_END);
    expect(three.runsCompleted).toBe(3);
    const two = planDelivery(cue({ batRuns: 2, completedRuns: 2 }), hand, fieldersFor(hand));
    expect(sceneAt(two, Number.POSITIVE_INFINITY).striker).toEqual(STRIKER_END);
  });

  it("summarises frame timing", () => {
    const frames = Array.from({ length: 61 }, (_, i) => i * (1000 / 60));
    expect(summariseFrames(frames)).toMatchObject({ frames: 61, fps: 60, maxGapMs: 16.7 });
    expect(summariseFrames([5]).fps).toBe(0);
    const janky = [0, 16, 32, 132, 148];
    expect(summariseFrames(janky).maxGapMs).toBe(100);
  });

  it("counts a worker reply once, against the first frame drawn after it", () => {
    takeReplyLatency(0);
    noteWorkerReply(1000, 990);
    expect(takeReplyLatency(1042)).toEqual({ fromHandlerMs: 42, fromEventMs: 52 });
    expect(takeReplyLatency(1100)).toBeNull();
    noteWorkerReply(2000);
    expect(takeReplyLatency(2010)).toEqual({ fromHandlerMs: 10, fromEventMs: null });
  });
});

describe("2D match canvas: text equivalent", () => {
  it("names the recorded sector in the commentary's words and the outcome, with no dashes", () => {
    for (let sector = 0; sector < 8; sector++) {
      const text = canvasTextEquivalent(cue({ shotSector: sector, batRuns: 4, boundary: "FOUR" }));
      expect(text).toContain(`towards ${SECTOR_NAMES[sector]}.`);
      expect(text).toContain("Four runs.");
      expect(text).not.toMatch(/[\u2013\u2014]/);
    }
    expect(canvasTextEquivalent(cue({}))).toBe("Ball 0.1: Bo Bowler to Ada Batter. Played along the ground towards cover. No run.");
    expect(canvasTextEquivalent(cue(kinds5()))).toContain("Wicket: Ada Batter bowled.");
    expect(canvasTextEquivalent(cue({ batRuns: 6, boundary: "SIX", trajectory: "AERIAL", shotSector: 4 }))).toContain("Hit in the air towards mid-on. Six runs.");
  });
});

function kinds5(): Ball {
  return { shotSector: null, dismissal: { kind: "BOWLED", playerId: "bat", bowlerId: "bowler", fielderId: null } as never };
}
