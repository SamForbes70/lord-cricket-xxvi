import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS, sharpness } from "../stadium/levels.js";
import { useGraphicsQuality } from "../stadium/quality.js";
import { ASPECT, drawScene, drawWipe, HEIGHT, sceneMs, shotAt, stillTime, type Scene } from "./director.js";
import { clamp } from "./paint.js";
import "./scenes.css";

/** Lets the page breathe between two pieces of the set, so nothing freezes while a scene is built. */
const breathe = () => new Promise<void>((done) => { setTimeout(done, 0); });

/** A whole-screen scene is open: a picture inside the page waits behind it, so two never play at once. */
const covered = () => document.querySelector("dialog.scene-screen[open]") !== null;

export type ScenePlayerProps = {
  /** Builds the scene. Called once; it must read only what it was given. */
  make: (tick: () => Promise<void>) => Promise<Scene>;
  label: string; reduced: boolean;
  /** A whole-screen scene holds the page behind it still. Without it the scene covers only the part of the page it is in. */
  modal: boolean;
  /**
   * A picture that is part of the page, beside controls that must keep working: it takes no focus and no keys but Escape,
   * waits until it is on the screen, and stays as a still picture afterwards. `auto` false starts it as that still.
   */
  inline?: { auto: boolean };
  /** Milliseconds a still picture stays when nobody closes it, or null to wait. */
  stillMs?: number | null;
  onStart?: () => void; onDone?: () => void;
};

/**
 * Plays a scene once, or shows its still picture. The Skip button, Escape and Enter all end it at once, and the keyboard goes back to where it was.
 */
export default function ScenePlayer({ make, label, reduced, modal, inline, stillMs = null, onStart, onDone }: ScenePlayerProps) {
  const dialog = useRef<HTMLDialogElement>(null), pane = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), skip = useRef<HTMLButtonElement>(null);
  const [told, setTold] = useState<readonly string[]>([]), quality = useGraphicsQuality(), level = quality === "auto" || quality === "map" ? "high" : quality;
  const calls = useRef({ make, onStart, onDone, auto: true }); calls.current = { make: inline ? make : calls.current.make, onStart, onDone, auto: inline?.auto ?? true };
  const [running, setRunning] = useState(false), go = useRef<(play: boolean) => void>(() => undefined), within = inline !== undefined, chosen = within ? make : null;
  const end = useCallback(() => { if (within) go.current(false); else calls.current.onDone?.(); }, [within]);

  useEffect(() => {
    if (within) return;
    const before = document.activeElement, box = dialog.current;
    const open = () => { if (modal && box && !box.open) box.showModal(); skip.current?.focus({ preventScroll: true }); };
    // A press already under way on the page is finished first, so a scene that arrives late never swallows it.
    let wait = 0; const released = () => { wait = window.setTimeout(open, 0); }, ends = ["pointerup", "pointercancel", "keyup"];
    if (modal && document.querySelector(":active")) ends.forEach((name) => window.addEventListener(name, released, { capture: true, once: true })); else open();
    return () => {
      clearTimeout(wait); ends.forEach((name) => window.removeEventListener(name, released, true));
      const held = document.activeElement, own = !held || held === document.body || pane.current?.contains(held) || held === skip.current;
      if (box?.open) box.close();
      // A scene can open while the match controls are locked, with nothing to go back to. Focusing the page itself or a
      // locked or departed control does nothing, so the next decision's heading then keeps the keyboard.
      if (own) for (const el of [document.querySelector("#decision h2"), before]) (el as HTMLElement | null)?.focus({ preventScroll: true });
    };
  }, [modal, within]);

  useEffect(() => {
    const el = canvas.current!, host = pane.current!, g = el.getContext("2d", { alpha: false });
    let gone = false, frame = 0, timer = 0, scene: Scene | null = null, time = 0, last = 0, scale = 1, slow = 0, frames = 0, since = 0, live = !reduced && calls.current.auto, seen = !within;
    let arrived: () => void = () => undefined; const onScreen = new Promise<void>((done) => { if (seen) done(); else arrived = done; });
    const finish = () => { if (!gone) { gone = true; calls.current.onDone?.(); } };
    if (!g) { finish(); return; }
    const size = () => {
      const box = host.getBoundingClientRect(), aspect = clamp(box.width / Math.max(1, box.height), ASPECT.min, ASPECT.max), w = Math.min(box.width, box.height * aspect), h = w / aspect;
      const k = sharpness(level, w, h, window.devicePixelRatio) * scale;
      const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; }
      el.style.width = `${Math.round(w)}px`; el.style.height = `${Math.round(h)}px`;
    };
    const paint = (s: Scene, at: number, still: boolean) => {
      const k = el.height / HEIGHT, w = el.width / k;
      g.setTransform(k, 0, 0, k, el.width / 2, 0);
      drawScene(g, s, w, at, still);
      if (!still) drawWipe(g, s.look, w, 0.5 + at / 760);
    };
    const redraw = () => { if (gone) return; size(); if (scene && !live) { paint(scene, stillTime(scene), true); el.dataset.shot = scene.still.shot; } };
    const turn = (play: boolean) => {
      if (gone || !scene || reduced) return;
      cancelAnimationFrame(frame); live = play; time = 0; last = 0; setRunning(play); el.dataset.playing = String(play);
      if (play) frame = requestAnimationFrame(step); else redraw();
    };
    go.current = turn;
    const eye = within ? new IntersectionObserver((list) => {
      seen = list.some((x) => x.isIntersecting); if (!seen) return;
      arrived(); last = 0; cancelAnimationFrame(frame); if (scene && live) frame = requestAnimationFrame(step);
    }, { threshold: 0.35 }) : null;
    eye?.observe(host);
    const watch = new ResizeObserver(redraw); watch.observe(host);
    const step = (now: number) => {
      if (gone || !scene || !seen) return;
      if (within && covered()) { last = 0; frame = requestAnimationFrame(step); return; }
      const past = last ? now - last : 16; last = now;
      // A hidden page draws nothing, so the scene waits there instead of jumping ahead.
      time += Math.min(past, 120); frames += 1; since += past;
      const total = sceneMs(scene.shots), s = shotAt(scene.shots, time);
      if (time >= total) { if (within) turn(false); else finish(); return; }
      paint(scene, time, false);
      el.dataset.shot = scene.shots[s.index]!.id;
      if (since >= 1000) { el.dataset.fps = (frames * 1000 / since).toFixed(0); since = 0; frames = 0; }
      // Too slow for a second or so: fewer pixels, down to a floor that still reads well.
      slow = past > 30 && past < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 16 && scale > 0.5) { scale = Math.max(0.5, scale * 0.8); slow = 0; size(); }
      frame = requestAnimationFrame(step);
    };
    // A new moment on the same picture keeps the old one until it is ready.
    size(); if (!el.dataset.ready) { g.fillStyle = "#070d1c"; g.fillRect(0, 0, el.width, el.height); }
    void onScreen.then(() => Promise.all([calls.current.make(async () => { await breathe(); if (gone) throw new Error("closed"); }), document.fonts?.load('700 40px "Barlow Condensed"').catch(() => null)])).then(([made]) => {
      if (gone) return;
      scene = made; setTold(made.shots.map((s) => s.words)); calls.current.onStart?.(); el.dataset.ready = "true";
      if (reduced) { redraw(); el.dataset.shot = made.still.shot; if (stillMs !== null) timer = window.setTimeout(finish, stillMs); } else turn(live);
    }, finish);
    return () => { gone = true; cancelAnimationFrame(frame); clearTimeout(timer); watch.disconnect(); eye?.disconnect(); };
  }, [level, reduced, stillMs, within, chosen]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.key === "Escape" || e.key === "Enter") && !e.repeat) { if (within) { if (e.key === "Escape" && !covered()) end(); return; } e.preventDefault(); e.stopPropagation(); end(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [end, within]);

  const inside = (
    <div ref={pane} className="scene-pane">
      <canvas ref={canvas} aria-hidden="true" data-testid="scene-canvas" data-detail={LEVELS[level].detail} />
      {!(within && reduced) && <button ref={skip} type="button" className="scene-skip" data-testid="scene-skip" onClick={() => { if (within && !running) go.current(true); else end(); }}>{reduced ? "Close" : within && !running ? "Watch" : "Skip"}</button>}
      <ol className="sr-only" data-testid="scene-words">{told.map((line, i) => <li key={i}>{line}</li>)}</ol>
    </div>
  );
  return modal
    ? <dialog ref={dialog} className="scene-screen" aria-label={label} data-testid="scene" onCancel={(e) => { e.preventDefault(); end(); }}>{inside}</dialog>
    : <section className="scene-stage" aria-label={label} data-testid="scene">{inside}</section>;
}
