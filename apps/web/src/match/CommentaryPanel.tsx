/**
 * CP10 (commentary): the match page's commentary panel. Ball-by-ball commentary, latest first, with each ball's
 * number as a label and each over's summary as a band; the captain's notes (plans and field changes) in their own
 * collapsed list. Presentation only: every line is the feed entry the match worker sent, chosen by the existing
 * verbosity setting. Not a live region: the panel never announces itself while play goes on.
 * P1 item 2: each ball carries a "Why?" button that opens the delivery inspector (DeliveryInspector.tsx) when the page
 * passes `onInspect`.
 * Lively commentary (docs/pavilion/step13/LIVELY_COMMENTARY.md): in the Lively style some entries carry an exchange
 * between the commentators under the feed's own line, which stays as it is. Classic is the feed's lines alone. The
 * exchanges and their lines are fetched the first time they are wanted; until then, or if that fails, the feed stands.
 */
import type { CommentaryEntry, Format } from "@lcxxvi/contracts";
import { selectCommentaryTextForMode } from "@lcxxvi/projections";
import { milestoneLabel, splitBallLine, splitCommentary } from "./commentary-view.js";
import { NOTHING_HIDDEN, withoutComingPlans, type HiddenPlans } from "./other-side-plans.js";
import type { CommentaryStyle } from "./commentary-style.js";
import type { ColourExchange } from "./lively-talk.js";
import { useHeard, useLively, type Talk as LivelyTalk } from "./use-lively.js";
import "./commentary.css";

/** In this file so the Ground screen's line comes with the panel: one download, not two. */
export { GroundTalk } from "./GroundTalk.js";
export { CommentatorVoices } from "./CommentatorVoices.js";

type Mode = "full" | "detailed" | "brief" | "off";

function Line({ text }: { text: string }) {
  const ball = splitBallLine(text);
  if (!ball) return <span className="commentary-text">{text}</span>;
  return (
    <span className="commentary-text">
      <span className="sr-only">{ball.innings}</span>
      <span className="commentary-ball">{ball.ball}</span>
      <span className="sr-only">{ball.separator}</span>
      {ball.rest}
    </span>
  );
}

/** "ball 3.4 of innings 1" from a commentary line, or "this ball" when the line carries no ball number. */
function ballName(text: string): string {
  const ball = splitBallLine(text);
  return ball ? `ball ${ball.ball} of ${ball.innings.replace(/, $/, "").toLowerCase()}` : "this ball";
}

function Talk({ exchange, speakers }: { exchange: ColourExchange; speakers: LivelyTalk["speakers"] }) {
  return (
    <div className="commentary-talk" data-testid="commentary-talk" data-kind={exchange.kind} data-weight={exchange.weight}>
      {exchange.speeches.map((speech, index) => (
        <p key={index} data-speaker={speech.speaker}>
          <b className="commentary-speaker" title={speakers[speech.speaker].about}>{speakers[speech.speaker].name}<span className="sr-only">: </span></b>
          <span className="commentary-said">{speech.text}</span>
        </p>
      ))}
    </div>
  );
}

export function CommentaryPanel({
  entries,
  mode,
  style,
  format,
  matchKey,
  names,
  drawn = false,
  hidden = NOTHING_HIDDEN,
  windowSize,
  showAll,
  onToggleShowAll,
  onInspect,
  inspectDisabled,
}: {
  entries: readonly CommentaryEntry[];
  mode: Mode;
  style: CommentaryStyle;
  format: Format;
  /** The match's id: the same match always gets the same exchanges. */
  matchKey: string;
  names: Readonly<Record<string, string>>;
  /** A five-day match drawn on time, whose feed has no entry for the result. */
  drawn?: boolean;
  /** The other captain's plans, kept back until they are bowled (other-side-plans.ts). */
  hidden?: HiddenPlans;
  windowSize: number;
  showAll: boolean;
  onToggleShowAll: () => void;
  /** Opens the delivery inspector for a recorded ball (its event sequence). */
  onInspect?: (sequence: number) => void;
  inspectDisabled?: boolean;
}) {
  const { play, notes } = splitCommentary(withoutComingPlans(entries, hidden));
  const talk = useLively(style === "lively" && mode !== "off", { entries, format, matchKey, names, drawn });
  /** Brief keeps the big moments and the summaries; the chatter goes. */
  const exchangeFor = (sequence: number) => {
    const exchange = talk?.exchanges.get(sequence);
    return exchange && (mode !== "brief" || exchange.weight !== "CHAT") ? exchange : null;
  };
  const latest = play.at(-1)?.sequence;
  const shown = (showAll ? play : play.slice(-windowSize)).slice().reverse();
  useHeard({ entries, format, matchKey, names, drawn }, mode === "off" ? [] : shown.map((e) => exchangeFor(e.sequence)));
  return (
    <section className="panel commentary" data-testid="match-commentary-panel" data-mode={mode}>
      <h2>Commentary</h2>
      <p className="commentary-intro">{talk ? "Every ball as it happened, latest first, with Dot Hathersedge and Barney Trundlewick." : "Every ball as it happened, latest first."}</p>
      {mode === "off" ? (
        <p>Commentary hidden. Match decisions stay on screen.</p>
      ) : (
        <>
          <ol reversed className="commentary-feed" aria-label="Ball-by-ball commentary, latest first">
            {shown.map((e) => {
              const exchange = exchangeFor(e.sequence);
              return (
              <li
                key={e.sequence}
                data-category={e.category}
                data-moment={e.sequence === latest && (e.category === "DISMISSAL" || e.category === "MILESTONE" || e.category === "RESULT" || !!e.milestoneTags?.length)}
              >
                <Line text={selectCommentaryTextForMode(e, mode)} />
                {onInspect && e.eventType === "DELIVERY_RECORDED" && (
                  <button
                    type="button"
                    className="secondary why-button"
                    data-testid="why-button"
                    data-sequence={e.sequence}
                    disabled={inspectDisabled}
                    aria-label={`Why? Explain ${ballName(selectCommentaryTextForMode(e, mode))}`}
                    onClick={() => onInspect(e.sequence)}
                  >
                    Why?
                  </button>
                )}
                {mode !== "brief" && e.milestoneTags && e.milestoneTags.length > 0 && (
                  <span className="commentary-milestones" aria-label="Milestones">
                    {e.milestoneTags.map((tag) => (
                      <span key={tag} className="commentary-milestone-badge">
                        {milestoneLabel(tag)}
                      </span>
                    ))}
                  </span>
                )}
                {talk && exchange && <Talk exchange={exchange} speakers={talk.speakers} />}
              </li>
              );
            })}
          </ol>
          {play.length > windowSize && (
            <button type="button" className="secondary" onClick={onToggleShowAll}>
              {showAll ? `Show the latest ${windowSize} entries` : `Show all ${play.length} entries`}
            </button>
          )}
          {notes.length > 0 && (
            <details className="captains-notes">
              <summary>Captain&apos;s notes ({notes.length})</summary>
              <p className="commentary-intro">Plans and field changes, latest first.</p>
              <ul>
                {notes.slice(-60).reverse().map((n) => (
                  <li key={n.entry.sequence} data-category={n.entry.category}>
                    <span className="captains-note-when">{n.when}</span>{" "}
                    <span>{selectCommentaryTextForMode(n.entry, mode === "brief" ? "full" : mode)}</span>
                  </li>
                ))}
              </ul>
              {notes.length > 60 && <p className="commentary-intro">The latest 60 of {notes.length} notes.</p>}
            </details>
          )}
        </>
      )}
    </section>
  );
}
