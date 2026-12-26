import { useEffect, useRef, useState } from "react";
import type { View } from "./protocol.js";
import { ballCall } from "./ball-call.js";
import { groupBallsByOver } from "./chart-layout.js";
import { Keyed } from "./MatchTabs.js";
import { cornerWord, PickContext, PickFacts } from "./PickCard.js";
import type { RecentSource } from "./recent-scores.js";
import { eligibleFirst, type PlanChoice, type PlanChoices } from "./plan-choices.js";

/** The five plan buttons beside "Next delivery" (plan-choices.ts), with their number keys. */
export function PlanButtons({ plan, keys, onChoose, onAcross }: { plan: PlanChoices; keys: boolean; onChoose: (choice: PlanChoice) => void; /** To the bowler's buttons, for one person running both sides (duel-parts.tsx). */ onAcross?: (() => void) | undefined }) {
  const heading = <p className="plan-heading"><strong id="plan-buttons-heading">{plan.heading}</strong> <span id="plan-buttons-note">{plan.note}</span></p>;
  return (
    <div className="plan-buttons" role="group" aria-labelledby="plan-buttons-heading" aria-describedby={plan.note ? "plan-buttons-note" : undefined} data-testid="plan-buttons" data-side={plan.side}>
      {onAcross ? (
        <div className="ball-heading">
          {heading}
          <Keyed hint={keys ? "C" : undefined}><button type="button" className="ball-call ball-across" aria-label="Set the bowling" aria-keyshortcuts={keys ? "C" : undefined} onClick={onAcross}>Bowling</button></Keyed>
        </div>
      ) : heading}
      <div className="plan-row">
        {plan.choices.map((choice, n) => (
          <Keyed key={choice.label} hint={keys ? String(n + 1) : undefined}>
            <button type="button" aria-pressed={choice.pressed} aria-keyshortcuts={keys ? String(n + 1) : undefined} data-suggested={choice.recommended ? "true" : undefined}
              title={choice.title} disabled={!choice.action} onClick={() => onChoose(choice)}>{choice.label}</button>
          </Keyed>
        ))}
      </div>
    </div>
  );
}

/** The last six balls of the innings, grouped by over. The words are in each ball's hidden text. */
export function LastSix({ view }: { view: View }) {
  const balls = (view.fieldPresentation?.recentHighlights ?? []).filter((c) => c.inningsIndex === view.activeIndex).slice(-6);
  return (
    <section className="last-six" aria-label="Last six balls" data-testid="last-six">
      <span className="last-six-label" aria-hidden="true">Last six balls</span>
      {balls.length === 0 ? <p>No ball bowled yet.</p> : (
        <ol className="stage-balls">
          {groupBallsByOver(balls).map((group, g) => (
            <li key={group.balls[0]!.sequence} className="stage-over-group" data-new-over={g > 0 ? "true" : undefined}>
              <span className="stage-over-number">{Number.isNaN(group.over) ? "Over" : `Over ${group.over}`}</span>
              <ol className="stage-over-balls">
                {group.balls.map((ball) => {
                  const b = ballCall(ball);
                  const text = `${ball.overBallLabel}: ${b.word.toLowerCase()}`;
                  return (
                    <li key={ball.sequence} className="stage-ball" data-kind={b.kind} title={text}>
                      <span aria-hidden="true">{b.chip}</span>
                      <span className="sr-only">{text}</span>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * Who bats or bowls next: the players who can be picked first, each as a card with the facts for the choice, then the others
 * with the reason; on a phone those wait behind "Show all". The button is named by the player alone; the facts describe it.
 */
export function PickList({ view, narrow, phone, highlights, nextInOrder, recent, career, onPick }: {
  view: View; narrow: boolean; phone: boolean; highlights: boolean; nextInOrder: boolean; recent: RecentSource | null; career: boolean; onPick: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  // Back to the short list means back to its top, where the recommended player is.
  useEffect(() => { if (!all && listRef.current) listRef.current.scrollTop = 0; }, [all]);
  const { eligible, others } = eligibleFirst(view.candidates, narrow);
  const list = narrow && !all ? eligible : [...eligible, ...others];
  // Under the highlights choices a whole eleven has room for two lines each, and so has a phone.
  const compact = phone || (highlights && eligible.length > 6);
  // An odd number leaves a gap in two columns: the recommended card takes it when it comes first.
  const wide = list[0]?.recommended === true && eligible.length % 2 === 1 && !(phone && eligible.length > 5) ? list[0].id : null;
  return (
    <>
      <PickContext view={view} recent={recent} career={career} />
      <div ref={listRef} className="candidates" data-compact={compact || undefined}>
        {list.map((p) => (
          <div key={p.id} data-wide={p.id === wide || undefined}>
            <button
              data-candidate={p.id}
              disabled={!!p.reason}
              data-recommended={p.recommended ? "true" : undefined}
              aria-labelledby={`pick-${p.id}`}
              aria-describedby={p.reason ? `reason-${p.id}` : p.recommended && !nextInOrder ? `recommended-${p.id}` : `facts-${p.id}`}
              onClick={() => onPick(p.id)}
            >
              <span className="pick-top"><span id={`pick-${p.id}`}>{p.name}</span>{compact && !p.reason && p.card && <span className="pick-corner" aria-hidden="true">{cornerWord(view, p)}</span>}</span>
              {!p.reason && (
                <span id={p.recommended && !nextInOrder ? `recommended-${p.id}` : `facts-${p.id}`} className="pick-facts">
                  {p.recommended && (
                    <span className="recommended-line">
                      <span id={nextInOrder ? `recommended-${p.id}` : undefined} className="recommended-tag" title={nextInOrder ? "The next player in the batting order you set. You decide." : "The computer captain's choice. You decide."}>
                        {nextInOrder ? "Next in your order" : "Recommended"}
                      </span>
                      {!nextInOrder && p.why && <span className="recommended-why" data-testid="recommended-why">{p.why}</span>}
                    </span>
                  )}
                  {compact && p.card && <span className="sr-only">{cornerWord(view, p)}</span>}
                  <PickFacts view={view} candidate={p} recent={recent} compact={compact} />
                </span>
              )}
            </button>
            {p.reason && <small id={`reason-${p.id}`}>{p.reason}</small>}
          </div>
        ))}
        {narrow && others.length > 0 && (
          <button type="button" className="show-all" aria-expanded={all} onClick={() => setAll((now) => !now)}>
            {all ? "Show fewer" : `Show all (${others.length} more)`}
          </button>
        )}
      </div>
    </>
  );
}
