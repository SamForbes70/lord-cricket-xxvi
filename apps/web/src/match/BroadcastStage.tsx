import type { View } from "./protocol.js";
import { ballCall, DISMISSAL } from "./ball-call.js";
import { stageOverText } from "./broadcast-labels.js";
import "./match-broadcast.css";

/**
 * The broadcast "this ball" stage (visual overhaul, owner order 20 November 2026, step 1): the latest delivery as a big
 * call (SIX, FOUR, WICKET, runs, dot or extra) with who bowled to whom. The last six balls are in the score bar (ControlBar.tsx).
 * Boundaries and wickets get a short moment (a flash and a lift) keyed to the delivery, so it plays once per ball and
 * is off under reduced motion. Presentation only: it reads the committed field presentation and changes nothing.
 * Names appear inside a sentence, never alone, so lookups by a player's exact name still find a single element.
 */
export function stageShows(view: View): boolean {
  const cue = view.fieldPresentation?.latestHighlight;
  return Boolean(cue && cue.inningsIndex === view.activeIndex);
}

/**
 * CP04: `quiet` while a batched advance runs (Finish innings, Finish match, Next key moment). The stage still shows
 * the latest ball, but its flash and lift are not replayed for every over the batch passes through.
 */
export function BroadcastStage({ view, quiet = false }: { view: View; quiet?: boolean }) {
  const presentation = view.fieldPresentation;
  const cue = presentation?.latestHighlight;
  if (!presentation || !cue || cue.inningsIndex !== view.activeIndex) return null;
  const call = ballCall(cue);
  const legal = view.innings[view.activeIndex]?.innings.legalBalls ?? null;
  return (
    <section className="broadcast-stage" aria-label="This ball" data-moment={call.kind} data-quiet={quiet ? "true" : undefined} data-testid="broadcast-stage">
      <div className="stage-glow" key={`glow-${cue.sequence}`} aria-hidden="true" />
      <div className="stage-call" key={cue.sequence} data-kind={call.kind}>
        <span className="stage-over">{stageOverText(cue.overBallLabel, legal, true)}</span>
        <strong className="stage-word">{call.word}</strong>
        <span className="stage-line">
          {cue.bowlerName} to {cue.strikerName}
          {cue.dismissalKind && cue.dismissedPlayerName ? ` · ${cue.dismissedPlayerName} ${DISMISSAL[cue.dismissalKind]}` : ""}
        </span>
      </div>
    </section>
  );
}

