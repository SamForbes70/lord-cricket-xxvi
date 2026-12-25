import { useEffect, useRef } from "react";
import type { LiveFieldPresentation } from "@lcxxvi/contracts";
import { careerWorld } from "../career/world-state.js";
import { matchKits } from "../club-art/kit.js";
import { stadiumCamera } from "./camera.js";
import { paintPlate } from "./plate.js";
import { drawStadium } from "./scene.js";
import { castFor, FONT } from "./StadiumView.js";
import { venueFor } from "./venue.js";

/** A set field for the title picture. Decoration: no match is being played and nothing here is a fact. */
const FIELD = [[148, 70], [62, 60], [40, 92], [150, 118], [128, 30], [82, 24], [24, 60], [176, 88], [118, 142]] as const;

export default function TitleGround() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = ref.current!, [home, away] = [careerWorld.teams[0]!, careerWorld.teams[4]!];
    const bat = home.squadIds, field = away.squadIds;
    const p = {
      activeInningsIndex: 0, strikerHand: "R", strikerId: bat[0], nonStrikerId: bat[1], keeperId: field[0], bowlerId: field[1], latestHighlight: null, keeperPoint: { x10: 1000, y10: 1280 },
      positions: FIELD.map(([x, y], i) => ({ slotId: String(i), occupiedByPlayerId: field[i + 2] ?? null, point: { x10: x * 10, y10: y * 10 } })),
    } as unknown as LiveFieldPresentation;
    const [a, b] = matchKits(home, away), kits = new Map([[home.teamId, a], [away.teamId, b]]);
    let live = true, size = "";
    const paint = () => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / Math.max(1, w * h)));
      if (!live || w < 40 || h < 40 || size === `${w}x${h}`) return;
      size = `${w}x${h}`;
      const W = Math.round(w * dpr), H = Math.round(h * dpr), cam = stadiumCamera("close", W, H, w / h > 1.1 ? 0.76 : 0.5);
      // On a wide screen the words are on the left, so the pitch moves to the right of the picture.
      const plate = paintPlate(cam, { venue: venueFor("Aster Quay"), light: "dusk", weather: null, colours: [a.base, a.second, b.base, b.second], wear: 0.1, green: 0.3, detail: 1.1 }, "LORD CRICKET XXVI", FONT);
      const cast = castFor({ format: "T20", batting: home, bowling: away, leftArm: false, score: "XXVI" }, kits, "DOT");
      el.width = W; el.height = H;
      drawStadium(el.getContext("2d")!, { close: plate, wide: plate }, p, null, 0, { ...cast, screen: ["Lord Cricket", "XXVI"] }, FONT, false);
    };
    void document.fonts.load(`700 20px ${FONT}`).finally(paint);
    const seen = new ResizeObserver(paint);
    seen.observe(el);
    return () => { live = false; seen.disconnect(); };
  }, []);
  return <canvas ref={ref} className="title-ground" aria-hidden="true" />;
}
