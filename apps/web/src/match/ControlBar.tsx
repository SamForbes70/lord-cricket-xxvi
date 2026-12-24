import { useState } from "react";
import type { View } from "./protocol.js";
import { ballCall } from "./ball-call.js";
import { groupBallsByOver } from "./chart-layout.js";
import { Keyed } from "./MatchTabs.js";
import { eligibleFirst, type PlanChoice, type PlanChoices } from "./plan-choices.js";

/** The five plan buttons beside "Next delivery" (plan-choices.ts), with their number keys. */
export function PlanButtons({ plan, keys, onChoose }: { plan: PlanChoices; keys: boolean; onChoose: (choice: PlanChoice) => void }) {
  return (
    <div className="plan-buttons" role="group" aria-labelledby="plan-buttons-heading" aria-describedby={plan.note ? "plan-buttons-note" : undefined} data-testid="plan-buttons" data-side={plan.side}>
      <p className="plan-heading"><strong id="plan-buttons-heading">{plan.heading}</strong> <span id="plan-buttons-note">{plan.note}</span></p>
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

/** Who bats or bowls next: the players who can be picked first, then the others with the reason; on a phone those wait behind "Show all". */
export function PickList({ view, narrow, nextInOrder, onPick }: { view: View; narrow: boolean; nextInOrder: boolean; onPick: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const { eligible, others } = eligibleFirst(view.candidates, narrow);
  const list = narrow && !all ? eligible : [...eligible, ...others];
  return (
    <div className="candidates">
      {list.map((p) => (
        <div key={p.id}>
          <button
            data-candidate={p.id}
            disabled={!!p.reason}
            data-recommended={p.recommended ? "true" : undefined}
            aria-describedby={p.reason ? `reason-${p.id}` : p.recommended ? `recommended-${p.id}` : undefined}
            onClick={() => onPick(p.id)}
          >
            {p.name}
          </button>
          {p.reason && <small id={`reason-${p.id}`}>{p.reason}</small>}
          {p.recommended && (
            <small id={`recommended-${p.id}`} className="recommended-tag" title={nextInOrder ? "The next player in the batting order you set. You decide." : "The computer captain's choice. You decide."}>
              {nextInOrder ? "Next in your order" : "Recommended"}
            </small>
          )}
        </div>
      ))}
      {narrow && others.length > 0 && (
        <button type="button" className="show-all" aria-expanded={all} onClick={() => setAll((now) => !now)}>
          {all ? "Show fewer" : `Show all (${others.length} more)`}
        </button>
      )}
    </div>
  );
}
