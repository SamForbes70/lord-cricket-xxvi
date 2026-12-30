import { useCallback, useEffect, useRef, useState } from "react";
import { drawScene, HEIGHT, ASPECT, sceneMs, type Scene } from "../scenes/director.js";
import { clamp } from "../scenes/paint.js";
import type { Review, Step } from "../scenes/third-umpire.js";
import type { Missed, Verdict } from "../scenes/review-words.js";
import { LEVELS, sharpness } from "../stadium/levels.js";
import { useGraphicsQuality } from "../stadium/quality.js";
import type { AppealView, DecidedView } from "./rain-runtime.js";
import { ReviewPrompt } from "./ReviewPrompt.js";

type Props = {
  appeal: AppealView; mine: boolean; reduced: boolean;
  /** Null until the match has answered. The pictures before that moment are made without it. */
  decided: DecidedView | null;
  /** Null when only the choice is shown, without pictures. */
  review: Promise<Review> | null;
  /** A wrong decision that nobody reviewed: only what the cameras saw is shown, and why nobody asked. */
  after?: Missed;
  choose: (review: boolean) => void; onWait: (waiting: boolean) => void; onTold: () => void; onDone: () => void;
  /** The pictures cannot be made, so the choice is offered without them. */
  onFail: () => void;
};
const reviewed = (d: DecidedView): d is DecidedView & Verdict => d.outcome !== "NOT_REVIEWED" && d.outcome !== "NO_REVIEWS_LEFT";

/**
 * One review from the appeal to the last signal, over the whole screen. It plays a list of steps that grows: nothing after
 * the choice is in the list, or on the page, until the match has given its answer. With movement off, each thing said
 * has one still picture and a Next button.
 */
export function ReviewShow(props: Props) {
  const { appeal, mine, reduced, decided, review: coming } = props, on = useRef(props); on.current = props;
  const dialog = useRef<HTMLDialogElement>(null), pane = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), title = useRef<HTMLHeadingElement>(null);
  const [review, setReview] = useState<Review | null>(null), [choosing, setChoosing] = useState(false), [said, setSaid] = useState<string[]>([]), [ready, setReady] = useState(true);
  const quality = useGraphicsQuality(), level = quality === "auto" || quality === "map" ? "high" : quality;
  const state = useRef({ steps: [] as Step[], i: 0, t: 0, told: 0, over: false, whole: false, chosen: false }), paint = useRef<() => void>(() => undefined);

  const close = useCallback(() => { const s = state.current; if (s.over) return; s.over = true; dialog.current?.close(); on.current.onTold(); on.current.onDone(); }, []);
  /** Moves to a step and a time in it, telling on the way whatever is said by then. */
  const go = useCallback((i: number, t: number) => {
    const s = state.current, step = s.steps[i]; if (!step || s.over) return;
    if (i !== s.i) { s.i = i; s.told = 0; }
    s.t = t;
    while (s.told < step.say.length && step.say[s.told]!.at <= t) { const line = step.say[s.told]!.text; s.told += 1; setSaid((all) => [...all, line]); }
    if (step.id === "verdict" && t >= step.say[0]!.at) on.current.onTold();
    const choice = step.id === "choice" && !s.chosen; setChoosing(choice); on.current.onWait(!choice);
  }, []);
  /** On to the next step, or to the next thing said when movement is off. False when the list has run out. */
  const next = useCallback(() => {
    const s = state.current, step = s.steps[s.i]!;
    if (on.current.reduced && s.told < step.say.length) { go(s.i, step.say[s.told]!.still); return true; }
    if (s.i + 1 < s.steps.length) { const to = s.steps[s.i + 1]!; go(s.i + 1, on.current.reduced ? to.say[0]?.still ?? 900 : 0); return true; }
    if (s.whole) close(); else setReady(false);
    return false;
  }, [close, go]);

  // The choice may be there already, and its own focus came before the box was open. Firefox would then start on Review, where a stray key could choose it.
  useEffect(() => { const box = dialog.current!; box.showModal(); (title.current ?? box.querySelector<HTMLElement>("#review-title"))?.focus({ preventScroll: true }); return () => { if (box.open) box.close(); }; }, []);
  useEffect(() => { if (!coming) { on.current.onWait(false); return; } let gone = false; on.current.onWait(true); void coming.then((r) => { if (gone) return; const s = state.current, { after, decided: known } = on.current;
    if (after && known) { s.steps = r.afterwards(known, after); s.whole = true; } else s.steps = [...r.opening, mine ? r.choice : r.thinking];
    setReview(r); }, () => { if (!gone) on.current.onFail(); }); return () => { gone = true; }; }, [coming, mine]);
  // The answer has come: the rest of the list can be made.
  useEffect(() => {
    const s = state.current; if (!decided || s.whole) return;
    if (!coming) { close(); return; }
    if (!review) return;
    s.whole = true; const d = decided; s.steps = [...s.steps.filter((x) => x.id !== "calls"), ...(reviewed(d) ? [review.calls, ...review.upstairs(d)] : [review.accepts])]; setReady(true);
    if (mine && !reviewed(d)) close();
  }, [decided, review, coming, mine, close]);

  useEffect(() => {
    if (!review) return;
    const el = canvas.current!, host = pane.current!, g = el.getContext("2d", { alpha: false }); if (!g) { on.current.onFail(); return; }
    const s = state.current; let frame = 0, last = 0, scale = 1, slow = 0, frames = 0, since = 0;
    const size = () => {
      const box = host.getBoundingClientRect(), aspect = clamp(box.width / Math.max(1, box.height), ASPECT.min, ASPECT.max), w = Math.min(box.width, box.height * aspect), h = w / aspect, k = sharpness(level, w, h, window.devicePixelRatio) * scale, cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; }
      el.style.width = `${Math.round(w)}px`; el.style.height = `${Math.round(h)}px`;
    };
    const draw = () => {
      const k = el.height / HEIGHT, step = s.steps[s.i]!, scene: Scene = { id: "review", label: "", look: review.look, still: { shot: step.id, at: 0 }, shots: reduced ? [{ ...step, captions: (step.captions ?? []).map((c) => ({ ...c, from: 0 })) }] : s.steps };
      g.setTransform(k, 0, 0, k, el.width / 2, 0); drawScene(g, scene, el.width / k, (reduced ? 0 : sceneMs(s.steps.slice(0, s.i))) + Math.min(s.t, step.ms - 1), reduced);
      el.dataset.shot = step.id; el.dataset.at = String(Math.round(s.t));
    };
    paint.current = draw;
    const watch = new ResizeObserver(() => { size(); draw(); }); watch.observe(host); size();
    if (reduced) { if (!s.told) go(0, s.steps[0]!.say[0]!.still); draw(); return () => watch.disconnect(); }
    const tick = (now: number) => {
      if (s.over) return;
      const past = last ? now - last : 16, step = s.steps[s.i]!; last = now; frames += 1; since += past;
      // A hidden page draws nothing, so the review waits there.
      const t = s.t + Math.min(past, 250);
      if (step.id === "choice") go(s.i, t % step.ms); else if (t < step.ms) go(s.i, t); else if (!next()) s.t = step.ms;
      if (s.over) return;
      draw();
      if (since >= 1000) { el.dataset.fps = (frames * 1000 / since).toFixed(0); since = 0; frames = 0; }
      slow = past > 30 && past < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 16 && scale > 0.5) { scale = Math.max(0.5, scale * 0.8); slow = 0; size(); }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, [review, level, reduced, go, next, close]);

  const choose = (yes: boolean) => {
    const s = state.current; if (s.chosen || s.over) return; s.chosen = true; setChoosing(false); on.current.onWait(true);
    if (yes && review) { s.steps = [...s.steps, review.calls]; next(); paint.current(); title.current?.focus({ preventScroll: true }); }
    props.choose(yes);
  };
  const press = () => { next(); paint.current(); };
  const skip = useCallback(() => {
    const s = state.current; if (!on.current.review) return;
    if (on.current.mine && !s.chosen) { const at = s.steps.findIndex((x) => x.id === "choice"); if (at > 0 && s.i !== at) { go(at, 900); paint.current(); } return; }
    close();
  }, [close, go]);
  useEffect(() => {
    // The browser would close the box on Escape. During the choice Escape does nothing at all.
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape") return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) skip(); };
    window.addEventListener("keydown", key, true); return () => window.removeEventListener("keydown", key, true);
  }, [skip]);

  const asking = choosing || (!coming && mine);
  return (
    <dialog ref={dialog} className={`${coming ? "scene-screen review-show" : "review-card"}${reduced ? " still" : ""}`} aria-labelledby="review-title" data-testid="review-show" onCancel={(e) => { e.preventDefault(); skip(); }}>
      {coming && <div ref={pane} className="review-picture"><canvas ref={canvas} aria-hidden="true" data-testid="review-canvas" data-detail={LEVELS[level].detail} /></div>}
      <div className={asking ? "review-panel asking" : "review-panel"}>
        {asking ? <ReviewPrompt appeal={appeal} choose={choose} /> : <h2 ref={title} tabIndex={-1} id="review-title" className="review-title">{props.after ? "What the cameras saw" : "Television review"}</h2>}
        <ol className="review-steps" aria-live="polite" data-testid="review-steps" hidden={asking}>{said.map((line, i) => <li key={i}>{line}</li>)}</ol>
        {reduced && !asking && coming && <button type="button" className="primary review-next" disabled={!ready || !review} onClick={press}>Next</button>}
      </div>
      {coming && !asking && <button type="button" className="scene-skip" data-testid="review-skip" onClick={skip}>Skip</button>}
    </dialog>
  );
}
