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
import { useEffect, useMemo, useRef, useState } from "react";
import type { CommentaryEntry, Format } from "@lcxxvi/contracts";
import { selectCommentaryTextForMode } from "@lcxxvi/projections";
import { milestoneLabel, splitBallLine, splitCommentary } from "./commentary-view.js";
import type { CommentaryStyle } from "./commentary-style.js";
import type { ColourExchange, LivelyCommentary } from "./lively-talk.js";
import "./commentary.css";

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

type Lively = typeof import("./lively-talk.js");
let livelyLoaded: Lively | null = null;

/** The lively commentary's code and lines, or null while Classic is chosen, while it loads, or if it cannot be loaded. */
function useLively(wanted: boolean): Lively | null {
  const [lively, setLively] = useState<Lively | null>(livelyLoaded);
  useEffect(() => {
    if (!wanted || lively) return undefined;
    let live = true;
    import("./lively-talk.js").then(
      (module) => {
        livelyLoaded = module;
        if (live) setLively(module);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [wanted, lively]);
  return wanted ? lively : null;
}

function Talk({ exchange, speakers }: { exchange: ColourExchange; speakers: Lively["SPEAKERS"] }) {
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
  windowSize: number;
  showAll: boolean;
  onToggleShowAll: () => void;
  /** Opens the delivery inspector for a recorded ball (its event sequence). */
  onInspect?: (sequence: number) => void;
  inspectDisabled?: boolean;
}) {
  const { play, notes } = splitCommentary(entries);
  const lively = useLively(style === "lively" && mode !== "off");
  const talk = useRef<LivelyCommentary | null>(null);
  const exchanges = useMemo(() => {
    if (!lively) return null;
    // The talk is decoration: if it ever fails, the feed carries on without it.
    try {
      talk.current = lively.continueLivelyCommentary(talk.current, entries, { format, matchKey, playerNames: Object.values(names) });
      return new Map(talk.current.exchanges);
    } catch (error) {
      console.error("Lively commentary stopped", error);
      talk.current = null;
      return null;
    }
  }, [lively, entries, format, matchKey, names]);
  /** Brief keeps the big moments and the summaries; the chatter goes. */
  const exchangeFor = (sequence: number) => {
    const exchange = exchanges?.get(sequence);
    return exchange && (mode !== "brief" || exchange.weight !== "CHAT") ? exchange : null;
  };
  const latest = play.at(-1)?.sequence;
  const shown = (showAll ? play : play.slice(-windowSize)).slice().reverse();
  return (
    <section className="panel commentary" data-testid="match-commentary-panel" data-mode={mode}>
      <h2>Commentary</h2>
      <p className="commentary-intro">{lively ? "Every ball as it happened, latest first, with Dot Hathersedge and Barney Trundlewick." : "Every ball as it happened, latest first."}</p>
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
                {lively && exchange && <Talk exchange={exchange} speakers={lively.SPEAKERS} />}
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
