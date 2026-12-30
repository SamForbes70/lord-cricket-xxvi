import { useEffect, useRef, useState } from "react";
import { useSystemReducedMotion } from "./MatchCanvas.js";
import type { UmpireCard, View } from "./protocol.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import { ReviewTimeSelect } from "../rain/ReviewPrompt.js";
import { ScenesSelect } from "../scenes/scene-setting.js";
import { AIR } from "../scenes/set.js";
import { DECIDED, drawUmpire, FACTS, SIGNAL_MS } from "../scenes/umpires.js";

/** The three grades, in words. The number behind a grade is never on the page. */
const FORMS = { SHARP: ["Sharp", "Trust the first decision."], STEADY: ["Steady", "Usually right."], BOLD: ["Bold", "Keep a review handy."] } as const;
const W = 300, H = 330;

/** One umpire, who shows the crowd how they give somebody out, and then stands easy. */
function Portrait({ id, wait, reduced }: { id: UmpireCard["id"]; wait: number; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, g = el.getContext("2d"); if (!g) return;
    const k = Math.min(2, window.devicePixelRatio || 1) * 0.8; el.width = W * k; el.height = H * k;
    const paint = (signal: "OUT" | "THINK", at: number, t: number) => { g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2 - 18, 0); drawUmpire(g, 0, 216, 0.76, id, signal, at, t, AIR.dusk.light); };
    if (reduced) { paint("OUT", DECIDED, 0); return; }
    const long = SIGNAL_MS.OUT, start = performance.now(); let frame = 0;
    const tick = (now: number) => { const t = now - start - wait; if (t > long + 900) { paint("THINK", 0.35, 0); return; } paint(t < 0 ? "THINK" : "OUT", t < 0 ? 0.35 : Math.min(1, t / long), Math.max(0, t)); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [id, wait, reduced]);
  return <canvas ref={ref} aria-hidden="true" />;
}

/** The umpires' form card: who they are, what they are known for, and how far to trust them. */
export function UmpiresToday({ view, reduced: asked }: { view: View; reduced: boolean }) {
  const { ends, upstairs } = view.reviews!.umpires, reduced = useSystemReducedMotion() || asked || readReducedMotionSetting();
  const rows = [[ends[0], "On the field, first over"], [ends[1], "On the field, second over"], [upstairs, "Third umpire, upstairs"]] as const;
  return (
    <section className="umpires-today" aria-labelledby="umpires-today-title" data-testid="umpires-today">
      <h2 id="umpires-today-title">Today’s umpires</h2>
      <ul>
        {rows.map(([{ id, form }, place], i) => { const f = FACTS[id], [grade, advice] = FORMS[form]; return (
          <li key={id} data-form={form}>
            <Portrait id={id} wait={500 + i * 1500} reduced={reduced} />
            <div>
              <h3>{f.name}, {f.age}</h3>
              <p className="umpire-place">{place}</p>
              <p className="umpire-form">{i < 2 ? <><strong>{grade}.</strong> {advice}</> : <><strong>Has the cameras.</strong> Always right.</>}</p>
              <p className="umpire-quirk">{f.quirk}.</p>
            </div>
          </li>
        ); })}
      </ul>
      <p className="umpires-note">Umpires can be wrong about leg before and caught behind. Each side has two reviews an innings, and keeps one that wins or is umpire’s call.</p>
    </section>
  );
}

/** The reviews each side has left, which open the form card again. */
export function ReviewsLeft({ view, reduced }: { view: View; reduced: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDialogElement>(null), left = view.reviews!.left;
  useEffect(() => { if (open) { box.current?.showModal(); box.current?.querySelector<HTMLElement>("button")?.focus(); } }, [open]);
  return (
    <>
      <button type="button" className="reviews-left" data-testid="reviews-left" aria-haspopup="dialog" onClick={() => setOpen(true)}>Reviews left: {view.teams.map((t) => `${t.name} ${left[t.id] ?? 0}`).join(", ")}</button>
      {open && (
        <dialog ref={box} className="umpires-box" aria-labelledby="umpires-today-title" onClose={() => setOpen(false)}>
          <UmpiresToday view={view} reduced={reduced} />
          <p className="umpires-settings"><ScenesSelect /> <ReviewTimeSelect /></p>
          <button type="button" className="primary" onClick={() => box.current?.close()}>Close</button>
        </dialog>
      )}
    </>
  );
}
