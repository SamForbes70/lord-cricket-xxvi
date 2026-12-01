/**
 * ADR-041: every display reads a recorded shot sector by the ADR 013 convention (off 0, 1, 2; straight 3, 4; leg 5,
 * 6, 7), so the live field diagram, the wagon wheel and the commentary put the same ball on the same side, for right-
 * and left-handed batters. The engine's field registry keeps its own (opposite) numbering; that is pinned here too so
 * a change to it cannot pass without a new model version and an update to ADR-041.
 */
import { describe, expect, it } from "vitest";
import { FIELD_REGISTRY } from "@lcxxvi/data";
import type { DeliveryRecorded, Hand } from "@lcxxvi/contracts";
import {
  buildDeliveryHighlightCues,
  cuePointsForDiagram,
  positionsForFormat,
  reflectPointForHand,
  reflectSectorForHand,
  shotSectorDrawingAngle,
  type CommittedEventEnvelopeLike,
} from "@lcxxvi/projections";
import { SECTOR_NAMES } from "../../packages/projections/src/commentary-phrases.js";
import { SECTOR_REGIONS, wheelAngle } from "../../apps/web/src/match/chart-layout.js";
import { displaySector, sectorEndpoint } from "../../apps/web/src/match/analytics-geometry.js";

const CENTRE = 1000;

function boundaryFour(shotSector: number): CommittedEventEnvelopeLike {
  return {
    sequence: 1,
    type: "DELIVERY_RECORDED",
    eventHash: "0".repeat(64),
    payload: {
      event: {
        type: "DELIVERY_RECORDED",
        inningsIndex: 0,
        deliveryIndex: 0,
        overNumber: 0,
        ballInOver: 1,
        legalBall: true,
        strikerId: "bat",
        nonStrikerId: "partner",
        bowlerId: "bowler",
        battingPlan: { aggression: 2, intent: "NORMAL" },
        bowlingPlan: { variationId: "stock", line: "STUMPS", length: "GOOD", effort: "NORMAL" },
        legality: "LEGAL",
        batRuns: 4,
        completedRuns: 0,
        boundary: "FOUR",
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 },
        dismissal: null,
        strikerEndAfter: "SOUTH",
        freeHitNext: false,
        fatigueDeltaBp: 15,
        pitchWearDeltaBp: 1,
        executedLength: "GOOD",
        shotSector,
        trajectory: "GROUND",
        fieldOutcome: "NONE",
      } as unknown as DeliveryRecorded,
    },
  };
}

function cueFor(shotSector: number, hand: Hand) {
  const [cue] = buildDeliveryHighlightCues({
    events: [boundaryFour(shotSector)],
    names: { bat: "Batter", partner: "Partner", bowler: "Bowler" },
    hands: { bat: hand, partner: "R" },
  });
  return cue!;
}

/** The diagram's own fielder named for each ADR 013 sector (third man is not in the template; first slip is behind square on the same side). */
const SLOT_FOR_SECTOR = ["slip-1", "point", "cover", "mid-off", "mid-on", "midwicket", "deep-square-leg", "fine-leg"];

describe("ADR-041 shot-sector display convention", () => {
  it("draws an off-side shot on the batter's off side and a leg-side shot on the leg side, for both hands", () => {
    for (const hand of ["R", "L"] as const) {
      // The diagram puts a right-hander's off side on the right (x above the centre) and reflects for a left-hander.
      const offSign = hand === "R" ? 1 : -1;
      for (let sector = 0; sector < 8; sector++) {
        const cue = cueFor(sector, hand);
        expect(cue.recordedSector).toBe(sector);
        expect(cue.displaySector).toBe(hand === "L" ? 7 - sector : sector);
        const side = Math.sign(cue.targetPoint.x10 - CENTRE) * offSign;
        if (SECTOR_REGIONS[sector]!.side === "Off side") expect(side, `${hand}HB sector ${sector}`).toBe(1);
        if (SECTOR_REGIONS[sector]!.side === "Leg side") expect(side, `${hand}HB sector ${sector}`).toBe(-1);
      }
      // Straight: mid-off (3) just on the off side of straight, mid-on (4) just on the leg side.
      expect(Math.sign(cueFor(3, hand).targetPoint.x10 - CENTRE) * offSign).toBe(1);
      expect(Math.sign(cueFor(4, hand).targetPoint.x10 - CENTRE) * offSign).toBe(-1);
      // Third man and fine leg are behind square (below the striker's crease line); mid-off and mid-on in front.
      for (const sector of [0, 7]) expect(cueFor(sector, hand).targetPoint.y10).toBeGreaterThan(CENTRE);
      for (const sector of [3, 4]) expect(cueFor(sector, hand).targetPoint.y10).toBeLessThan(CENTRE);
    }
  });

  it("puts each shot on the same side of the diagram as the fielder of the same name", () => {
    const positions = new Map(positionsForFormat("T20").map((p) => [p.slotId, p]));
    for (const hand of ["R", "L"] as const) {
      for (let sector = 0; sector < 8; sector++) {
        const slot = positions.get(SLOT_FOR_SECTOR[sector]!)!;
        const fielder = reflectPointForHand(slot.rhbPoint, hand);
        const ball = cueFor(sector, hand).targetPoint;
        expect(Math.sign(ball.x10 - CENTRE), `${hand}HB ${SECTOR_NAMES[sector]} x`).toBe(Math.sign(fielder.x10 - CENTRE));
        if (sector === 0 || sector === 7) expect(Math.sign(ball.y10 - CENTRE)).toBe(Math.sign(fielder.y10 - CENTRE));
      }
    }
  });

  it("uses the wagon wheel's angle for every display sector, so the two drawings agree", () => {
    for (let d = 0; d < 8; d++) {
      expect(shotSectorDrawingAngle(d)).toBeCloseTo((wheelAngle(d) * Math.PI) / 180, 12);
      const end = sectorEndpoint(d, 1);
      expect(Math.sign(end.x - 100)).toBe(Math.sign(Math.sin(shotSectorDrawingAngle(d))));
      expect(reflectSectorForHand(d, "L")).toBe(displaySector(d, "L"));
    }
    expect(() => shotSectorDrawingAngle(8)).toThrow("INVALID_PRESENTATION_SECTOR");
    expect(() => shotSectorDrawingAngle(-1)).toThrow("INVALID_PRESENTATION_SECTOR");
  });

  it("keeps a ball on its own batter's side when a batter of the other hand is now on strike", () => {
    for (const faced of ["R", "L"] as const) {
      const now: Hand = faced === "R" ? "L" : "R";
      for (let sector = 0; sector < 8; sector++) {
        const cue = cueFor(sector, faced);
        const same = cuePointsForDiagram(cue, faced);
        expect(same.targetPoint).toEqual(cue.targetPoint);
        expect(same.pitchBouncePoint).toEqual(cue.pitchBouncePoint);
        // Drawn in the frame of a batter of the other hand, the shot sits where that frame shows the same side.
        const drawn = cuePointsForDiagram(cue, now).targetPoint;
        const offSignNow = now === "R" ? 1 : -1;
        const side = Math.sign(drawn.x10 - CENTRE) * offSignNow;
        if (SECTOR_REGIONS[sector]!.side === "Off side") expect(side, `${faced}HB ball, ${now}HB diagram, sector ${sector}`).toBe(1);
        if (SECTOR_REGIONS[sector]!.side === "Leg side") expect(side, `${faced}HB ball, ${now}HB diagram, sector ${sector}`).toBe(-1);
        expect(drawn.y10).toBe(cue.targetPoint.y10);
      }
    }
  });

  it("names the recorded sector in the ball's detail with the commentary's words", () => {
    for (const hand of ["R", "L"] as const) {
      for (let sector = 0; sector < 8; sector++) {
        expect(cueFor(sector, hand).detailText).toContain(`Recorded sector ${sector + 1}, towards ${SECTOR_NAMES[sector]}`);
      }
    }
  });

  it("leaves the engine's field registry sectors as they were (a known engine inconsistency, ADR-041)", () => {
    expect(FIELD_REGISTRY.positions.map((p) => [p.slotId, p.sector])).toEqual([
      ["slip-1", 7], ["slip-2", 7], ["point", 6], ["cover", 5], ["mid-off", 4], ["mid-on", 4],
      ["midwicket", 3], ["deep-square-leg", 2], ["fine-leg", 1], ["deep-cover", 5], ["long-on", 4],
    ]);
  });
});
