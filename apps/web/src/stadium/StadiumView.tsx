import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LiveFieldPresentation } from "@lcxxvi/contracts";
import { matchKits, shirtNumber, type ClubRef, type Kit } from "../club-art/kit.js";
import { portraitSpec } from "../world/player-visuals.js";
import { CANVAS_TIMING } from "../match/match-canvas-geometry.js";
import { stadiumCamera, type ShotName } from "./camera.js";
import type { View } from "../match/protocol.js";
import type { Dress } from "./figure.js";
import { paintPlate, type Plate, type PlateInput } from "./plate.js";
import { LEVELS, sharpness, simpler } from "./levels.js";
import { STADIUM_LEAD_MS as LEAD_MS, type DrawLevel, type GraphicsQuality } from "./quality.js";
import { extraMs } from "./flight.js";
import { drawReplay, drawStadium, planBall, planSetUp, replayMs, replayStillMs, type Cast, type RecordedBall } from "./scene.js";
import { lightFor, seeded, venueFor, type Weather } from "./venue.js";

type ReplayProps = Parameters<typeof import("../scenes/MatchReplay.js").default>[0];
/** What may interrupt a match is fetched with the match: the title screen's picture comes from this file too, and has no use for it. */
const MatchReplay = lazy((): Promise<{ default: (props: ReplayProps) => ReactNode }> => import("../scenes/MatchReplay.js").catch(() => ({ default: () => null })));

/**
 * The live match drawn in its ground (graphics stage 4). A picture only: it reads the committed ball record and the field
 * the worker already projected, sends no command, takes no pointer or focus, and never holds up the next ball: a new ball
 * replaces the one being drawn at once. The field map beside it carries the words for screen readers.
 */
export type StadiumProps = {
  presentation: LiveFieldPresentation; activeIndex: number; reduced: boolean; quiet: boolean; quality: Exclude<GraphicsQuality, "map">;
  ground: string; format: "T20" | "ODI" | "RED_BALL"; batting: ClubRef; bowling: ClubRef; home: ClubRef; away: ClubRef;
  /** The match on show, for the replay after a ball (scenes/). */
  view: View;
  leftArm: boolean; wear: number; green: number; weather: Weather; localSeconds: number | null; score: string;
  /** The recorded ball and, for a wicket, the balls that led to it (match/duel-set-up.ts). Only a match that records its balls has one. */
  /** Who umpires a ball. Given by the match screen, which fetches the ten umpires with this picture. */
  umpires?: ((matchId: string | undefined, over?: string) => Cast["umpires"]) | undefined;
  bowled?: { ball: RecordedBall; before: readonly RecordedBall[] } | null;
};
export const COLOURS = { FOUR: "#6cc5f0", SIX: "#ffcf5c", WICKET: "#ff8f6b", EXTRA: "#e6d27a", RUNS: "#ffffff", DOT: "#e8eef2" } as const;
export const FONT = '"Barlow Condensed", sans-serif';
const HOLD_MS = 1700;
/** From the end of a wicket to its replay: time to read the call. */
const AGAIN_MS = 700;
/** With motion off, how long the still of the set-up stays before the filmed replay. */
const STILL_MS = 3000;

export function castFor(p: Pick<StadiumProps, "format" | "batting" | "bowling" | "leftArm" | "score">, kits: Map<string, Kit>, outcome: keyof typeof COLOURS, umpires?: Cast["umpires"]): Cast {
  const whites = p.format === "RED_BALL", cache = new Map<string, Dress>();
  const dress = (id: string | null, as: "BATTER" | "FIELDER" | "KEEPER" | "BOWLER"): Dress => {
    const key = `${id}|${as}`, known = cache.get(key);
    if (known) return known;
    const club = as === "BATTER" ? p.batting : p.bowling, kit = kits.get(club.teamId)!, look = portraitSpec(id ?? as, as === "KEEPER" ? "KEEPER" : as === "BOWLER" ? "BOWLER" : "BATTER", club.colours ?? []), r = seeded(id ?? as);
    const dark = kit.which === "alternate" ? kit.palette.deep : kit.dark, padded = as === "BATTER" || as === "KEEPER";
    const made: Dress = {
      shirt: whites ? "#f3f1e8" : kit.base, sleeve: whites ? "#ebe9df" : kit.second === kit.base ? kit.light : kit.second, trousers: whites ? "#efede3" : dark, cap: whites ? kit.palette.main : dark, peak: kit.palette.night,
      ink: whites ? kit.palette.deep : kit.ink, collar: kit.accent, skin: look.skin, hair: look.hair, hat: as === "BATTER" || as === "KEEPER" ? "helmet" : r() < 0.3 ? "sunhat" : "cap",
      pads: padded ? "#f4f7f8" : null, gloves: as === "BATTER" ? "#f4f7f8" : as === "KEEPER" ? (whites ? "#d9a441" : kit.accent) : null, long: whites && r() < 0.5, kit: whites ? null : kit,
      number: id ? shirtNumber(id) : null, tall: 0.96 + r() * 0.09, broad: 0.95 + r() * 0.16,
    };
    cache.set(key, made);
    return made;
  };
  // The title screen's ground has nobody in particular, so it never fetches the ten umpires.
  const plain: Dress = { shirt: "#f3f5f6", sleeve: "#f3f5f6", trousers: "#1b222b", cap: "#f3f5f6", peak: "#1b222b", ink: "#1b222b", collar: "#1b222b", skin: "#c98f63", hair: "#3a3430", hat: "sunhat", pads: null, gloves: null, long: true, kit: null, number: null, tall: 0.98, broad: 1.08 };
  return { dress, umpires: umpires ?? [plain, plain], ball: whites ? "red" : "white", leftArm: p.leftArm, screen: [p.batting.name, p.score], outcomeColour: COLOURS[outcome] };
}

export default function StadiumView(props: StadiumProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [box, setBox] = useState<readonly [number, number]>([0, 0]);
  const [auto, setAuto] = useState<DrawLevel>("high");
  const [fontReady, setFontReady] = useState(false);
  const level = props.quality === "auto" ? auto : props.quality, q = LEVELS[level];

  useEffect(() => {
    const el = ref.current!;
    // Sizes settle in steps of 8 so a panel that grows by a line does not repaint the ground.
    const measure = () => setBox((was) => { const w = Math.round(el.clientWidth / 8) * 8, h = Math.round(el.clientHeight / 8) * 8; return was[0] === w && was[1] === h ? was : [w, h]; });
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    let live = true;
    void document.fonts.load('700 20px "Barlow Condensed"').finally(() => { if (live) setFontReady(true); });
    return () => { live = false; seen.disconnect(); };
  }, []);

  const [w, h] = box, dpr = sharpness(level, w, h, window.devicePixelRatio);
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  const light = lightFor(props.format, props.activeIndex, props.localSeconds);
  const wear = Math.round(props.wear * 8) / 8, green = Math.round(props.green * 6) / 6;
  const { home, away, ground, weather } = props, colourKey = [home, away].map((c) => `${c.teamId}|${c.name}|${c.colours?.join()}`).join("|");
  const kits = useMemo(() => { const [a, b] = matchKits(home, away); return new Map([[home.teamId, a], [away.teamId, b]]); }, [colourKey]);
  const plates = useMemo((): Record<ShotName, Plate> | null => {
    if (W < 40 || H < 40 || !fontReady) return null;
    const a = kits.get(home.teamId)!, b = kits.get(away.teamId)!;
    const input: PlateInput = { venue: venueFor(ground), light, weather, colours: [a.base, a.second, b.base, b.second], wear, green, detail: q.detail };
    const words = `LORD CRICKET XXVI   \u2022   ${ground.toUpperCase()}`;
    let wide: Plate | null = null;
    return { close: paintPlate(stadiumCamera("close", W, H), input, words, FONT), get wide() { return (wide ??= paintPlate(stadiumCamera("wide", W, H), input, words, FONT)); } };
  }, [W, H, fontReady, kits, ground, light, weather, wear, green, q.detail, home.teamId, away.teamId]);
  // The high camera's picture is painted in a quiet moment, before a ball first needs it.
  useEffect(() => {
    if (!plates) return undefined;
    const id = window.setTimeout(() => void plates.wide, 350);
    return () => window.clearTimeout(id);
  }, [plates]);

  const { presentation, activeIndex, reduced, quiet } = props, bowled = props.bowled ?? null;
  const cue = presentation.latestHighlight?.inningsIndex === activeIndex ? presentation.latestHighlight : null;
  const run = useRef<{ key: string; start: number; slow: number }>({ key: "", start: 0, slow: 0 });
  /** How much longer than usual this ball holds the picture: a slower ball, then the balls that set up a wicket. The filmed replay waits for it. */
  const held = useRef(0);

  useLayoutEffect(() => {
    const el = ref.current!, g = el.getContext("2d");
    if (!g || !plates) return undefined;
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
    const ball = cue ? planBall(presentation, cue, plates.close.cam, props.leftArm, bowled?.ball ?? null) : null;
    // Shown again only for a wicket the ball took, with something before it that was different.
    const again = ball && bowled && bowled.before.length > 0 && ball.plan.outcome === "WICKET" && cue!.dismissalKind !== "RUN_OUT" ? planSetUp(ball, bowled.before, bowled.ball) : null;
    const cast = castFor(props, kits, ball?.plan.outcome ?? "DOT", props.umpires?.(props.view.matchId, cue?.overBallLabel));
    held.current = !ball ? 0 : reduced ? (again ? STILL_MS : 0) : extraMs(ball.bowled?.flight ?? null, CANVAS_TIMING.deliveryMs) + (again ? AGAIN_MS + replayMs(again) : 0);
    const paint = (b: typeof ball, t: number) => drawStadium(g, plates, presentation, b, t, cast, FONT, q.lively && !reduced);
    el.dataset.level = level;
    if (!ball || !cue) { paint(null, 0); el.dataset.state = "idle"; return undefined; }
    const key = `${activeIndex}:${cue.sequence}`, state = run.current;
    if (reduced || quiet) { state.key = key; state.start = -1e9; 
      if (again && !quiet) { drawReplay(g, plates.close, again, Infinity, cast, FONT); el.dataset.state = "replay-still"; }
      else { paint(ball, Infinity); el.dataset.state = "static"; }
      return undefined;
    }
    if (state.key !== key) { state.key = key; state.start = performance.now(); }
    const total = ball.plan.totalMs + extraMs(ball.bowled?.flight ?? null, CANVAS_TIMING.deliveryMs);
    let handle = 0, rest = 0, last = 0, still = false;
    const gaps: number[] = [];
    el.dataset.state = "playing";
    const settle = () => { paint(null, 0); el.dataset.state = "set"; };
    const replay = (now: number) => {
      const t = now - state.start - LEAD_MS - total - AGAIN_MS;
      if (t >= replayMs(again!)) { settle(); return; }
      if (t >= 0 && !still) { drawReplay(g, plates.close, again!, t, cast, FONT); el.dataset.state = "replay"; still = t >= replayStillMs(again!); }
      handle = requestAnimationFrame(replay);
    };
    const frame = (now: number) => {
      const t = now - state.start - LEAD_MS;
      if (last) gaps.push(now - last);
      last = now;
      if (t < total) { paint(ball, t); handle = requestAnimationFrame(frame); return; }
      if (again && t < total + AGAIN_MS + replayMs(again)) { paint(ball, Infinity); el.dataset.state = "done"; handle = requestAnimationFrame(replay); }
      else if (t < total + HOLD_MS) {
        paint(ball, Infinity);
        el.dataset.state = "done";
        rest = window.setTimeout(settle, total + HOLD_MS - t);
      } else settle();
      if (gaps.length > 20) {
        const p95 = gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.95)]!, fps = 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length);
        el.dataset.fps = fps.toFixed(1); el.dataset.p95 = p95.toFixed(1);
        // Automatic: two slow balls in a row and the drawing gets simpler, for this visit only.
        state.slow = fps < 40 ? state.slow + 1 : 0;
        if (props.quality === "auto" && state.slow >= 2) { state.slow = 0; setAuto((v) => simpler(v, w, h, window.devicePixelRatio)); }
      }
    };
    frame(performance.now());
    return () => { cancelAnimationFrame(handle); window.clearTimeout(rest); };
  }, [plates, cue, presentation, activeIndex, reduced, quiet, kits, props.leftArm, props.score, bowled]);

  return <><canvas ref={ref} className="stadium-canvas" data-testid="stadium-view" data-ground={ground} data-light={light} aria-hidden="true" /><Suspense fallback={null}><MatchReplay view={props.view} reduced={reduced} quiet={quiet} held={held} /></Suspense></>;
}
