import { useEffect, useRef } from "react";
import type { LiveFieldPresentation } from "@lcxxvi/contracts";
import { careerWorld } from "../career/world-state.js";
import { matchKits } from "../club-art/kit.js";
import { stadiumCamera } from "./camera.js";
import { paintPlate } from "./plate.js";
import { drawStadium } from "./scene.js";
import { castFor, FONT } from "./StadiumView.js";
import type { GroundPictureProps } from "./StillGround.js";
import { lightFor, venueFor } from "./venue.js";

/** A set field for the title picture. Decoration: no match is being played and nothing here is a fact. */
const FIELD = [[148, 70], [62, 60], [40, 92], [150, 118], [128, 30], [82, 24], [24, 60], [176, 88], [118, 142]] as const;

/** Pictures are painted one at a time, each in its own task, so a page of them never holds up a click. */
let queue: Promise<void> = Promise.resolve();
const inTurn = (job: () => void) => { queue = queue.then(() => new Promise<void>((done) => { setTimeout(() => { try { job(); } finally { done(); } }, 0); })); };

export default function GroundPicture({ ground, format, innings = 0, clubs, scene, className }: GroundPictureProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const key = `${ground}|${format}|${innings}|${scene}|${clubs.map((c) => c.teamId + (c.colours ?? []).join()).join()}`;
  useEffect(() => {
    const el = ref.current!, home = clubs[0]!, away = clubs[1] ?? home;
    let live = true, size = "";
    const paint = () => {
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((scene === "title" ? 4.5e6 : 1.2e6) / Math.max(1, w * h)));
      if (!live || w < 40 || h < 40 || size === `${w}x${h}`) return;
      size = `${w}x${h}`;
      const W = Math.round(w * dpr), H = Math.round(h * dpr), title = scene === "title";
      // On a wide title the words are on the left, so the pitch moves to the right of the picture.
      const cam = stadiumCamera(title ? "close" : "wide", W, H, title && w / h > 1.1 ? 0.76 : 0.5);
      const [a, b] = matchKits(home, away);
      const plate = paintPlate(cam, { venue: venueFor(ground), light: lightFor(format, innings, null), weather: null, colours: [a.base, a.second, b.base, b.second], wear: 0.1, green: 0.3, detail: title ? 1.1 : 0.7 }, title ? "LORD PENWRIGHT KC CRICKET 2027" : ground.toUpperCase(), FONT);
      el.width = W; el.height = H;
      const g = el.getContext("2d")!;
      if (!title) { g.drawImage(plate.canvas, 0, 0, W, H); el.dataset.state = "done"; return; }
      const world = careerWorld.teams, [bat, field] = [world[0]!.squadIds, world[4]!.squadIds];
      const set = {
        activeInningsIndex: 0, strikerHand: "R", strikerId: bat[0], nonStrikerId: bat[1], keeperId: field[0], bowlerId: field[1], latestHighlight: null, keeperPoint: { x10: 1000, y10: 1280 },
        positions: FIELD.map(([x, y], i) => ({ slotId: String(i), occupiedByPlayerId: field[i + 2] ?? null, point: { x10: x * 10, y10: y * 10 } })),
      } as unknown as LiveFieldPresentation;
      const cast = castFor({ format, batting: home, bowling: away, leftArm: false, score: "2027" }, new Map([[home.teamId, a], [away.teamId, b]]), "DOT");
      drawStadium(g, { close: plate, wide: plate }, set, null, 0, { ...cast, screen: ["Lord Penwright KC Cricket", "2027"] }, FONT, false);
      el.dataset.state = "done";
    };
    // Nothing is painted until it is near the screen.
    let near = false;
    const ask = () => { if (near) void document.fonts.load(`700 20px ${FONT}`).finally(() => inTurn(paint)); };
    const sight = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) { near = true; sight.disconnect(); ask(); } }, { rootMargin: "300px" });
    const resize = new ResizeObserver(ask);
    sight.observe(el); resize.observe(el);
    return () => { live = false; sight.disconnect(); resize.disconnect(); };
  }, [key]);
  return <canvas ref={ref} className={className ?? "still-ground"} aria-hidden="true" />;
}
