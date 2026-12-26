import { lazy, Suspense, useRef, useState } from "react";
import { useScenes } from "../scenes/scene-setting.js";
import "../scenes/scenes.css";
import { formatGameDate as day } from "../career/format.js";
import type { TieredWorkerDone } from "./tiered-career.worker.js";
import type { TieredView } from "./tiered-runtime.js";
import type { PressConferenceView, PressQuestionView, PressView } from "./tiered-press-view.js";

/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md section 7; owner items 172, 173 and 177 to 181):
 * the press parts of the three-tier career's pages, their own page chunk. The worker sends codes (topic, wording,
 * answer), the names a question uses and the morale lines of the club's own players; the words are here. Every line
 * avoids pronouns (item 164).
 */
type Send = (command: { type: "PRESS"; answers: number[] | null } | { type: "ADD_PRESS" | "ADD_WEATHER" | "ADD_ORDER" }) => Promise<TieredWorkerDone | null>;

const TARGET_WORDS: Record<string, string> = { TITLE: "the title", PROMOTION: "promotion", SURVIVAL: "staying up" };

/** Each topic's question in two wordings, then answers A, B and C in two wordings each. NAME, CLUB and TARGET are filled in. */
const WORDS: Record<string, [[string, string], [string, string], [string, string], [string, string]]> = {
  WIN: [["What made the difference against CLUB?", "How pleasing was the win over CLUB?"],
    ["Credit to every player.", "Every player earned this."], ["Pleased, with more to come.", "A good day, and more to come."],
    ["The whole squad played a part.", "The players not picked played a part too."]],
  LOSS: [["What went wrong against CLUB?", "How can the defeat by CLUB be explained?"],
    ["Backing these players.", "Full support for this group."], ["Not good enough; places are open.", "Not good enough. Every place is open."],
    ["Credit to the opposition.", "CLUB played well."]],
  TARGET: [["What is the aim for the season?", "Where does the club expect to finish?"],
    ["The aim is TARGET.", "Nothing less than TARGET."], ["Take it as it comes.", "One match at a time."],
    ["No pressure on this group.", "No targets for this group."]],
  CAPTAIN: [["Is NAME still the right captain after these defeats?", "Does NAME keep the captaincy?"],
    ["Full backing for NAME.", "NAME leads this side."], ["The captaincy is always under review.", "Every role is under review."],
    ["No comment.", "Nothing to say on that."]],
  SLUMP: [["NAME has struggled lately. Is a place still there?", "Is the place of NAME under threat?"],
    ["NAME plays the next match.", "NAME will play next time."], ["Every place is earned.", "Places are earned, not given."],
    ["No comment on selection.", "Selection stays private."]],
  FORM: [["NAME is in fine form. Higher honours next?", "How far can NAME go in this form?"],
    ["Ready for higher honours.", "NAME is ready for the next level."], ["A team effort.", "The whole side deserves credit."],
    ["Focused on the next match.", "Only the next match matters."]],
  STAR: [["What was the verdict on NAME today?", "NAME stood out today. Any view?"],
    ["NAME was outstanding.", "A great day for NAME."], ["A team performance.", "Everyone played a part."],
    ["Expected of NAME.", "That is the standard for NAME."]],
  MISFIRE: [["A hard day for NAME. Any view?", "What does NAME need to do now?"],
    ["NAME will come good.", "NAME has the club's backing."], ["NAME has to do better.", "More is needed from NAME."],
    ["No individual comment.", "No comment on one player."]],
};

const fill = (text: string, q: PressQuestionView, club: string) =>
  text.replaceAll("NAME", q.subject ?? "the player").replaceAll("CLUB", club).replaceAll("TARGET", TARGET_WORDS[q.target ?? ""] ?? "a good finish");
const question = (q: PressQuestionView, club: string) => fill(WORDS[q.topic]![0][q.wording ? 1 : 0], q, club);
const answer = (q: PressQuestionView, a: number, club: string) => fill(WORDS[q.topic]![a + 1]![q.wording ? 1 : 0], q, club);
const RESULT = { W: "won against", L: "lost to", N: "no result against" } as const;
const heading = (c: PressConferenceView) => `After round ${c.roundNumber} on ${day(c.date)}: ${RESULT[c.result]} ${c.opponent}.`;

/** Item 173, Q7: the opponent manager's answers to the same fixture, as public words only. */
function OpponentLines({ c }: { c: PressConferenceView }) {
  if (c.opponentAnswers.length === 0) return null;
  return (
    <ul data-testid="tiered-press-opponent">
      {c.opponentAnswers.map((q, i) => <li key={i}>Manager of {c.opponent}: {answer(q, q.answer ?? 0, c.opponent)}</li>)}
    </ul>
  );
}

/** The interview as pictures (scenes/). The questions and answers are all on the page without it. */
const Interview = lazy(() => import("../scenes/PressInterview.js").catch(() => ({ default: () => null })));

/** Home, after a match day with the club's fixture: the open conference, or the lines the last one produced. */
export function PressPanel({ v, run, busy }: { v: TieredView; run: Send; busy: boolean }) {
  const press = v.press!, filmed = useScenes() === "all";
  const title = useRef<HTMLHeadingElement>(null);
  const open = press.open;
  const last = press.season.at(-1) ?? null;
  const [picked, setPicked] = useState<Record<string, number>>({});
  const send = async (answers: number[] | null) => {
    const r = await run({ type: "PRESS", answers });
    if (r && !r.error) { setPicked({}); title.current?.focus(); }
  };
  if (!last) return null;
  const c = open ?? last;
  const ready = open !== null && open.questions.every((_, i) => picked[`${open.fixtureId}:${i}`] !== undefined);
  return (
    <section className="career-panel" aria-labelledby="tiered-press-heading" data-testid="tiered-press">
      <h3 id="tiered-press-heading" ref={title} tabIndex={-1}>Press conference</h3>
      <p data-testid="tiered-press-match">{heading(c)}</p>
      <div className={filmed ? "scene-beside" : undefined}>
      <div>
      {open ? (
        <form onSubmit={(e) => { e.preventDefault(); if (ready) void send(open.questions.map((_, i) => picked[`${open.fixtureId}:${i}`]!)); }}>
          {open.questions.map((q, i) => (
            <fieldset key={i} data-testid={`tiered-press-q${i}`}>
              <legend>{question(q, c.opponent)}</legend>
              {[0, 1, 2].map((a) => (
                <label key={a} style={{ display: "block" }}>
                  <input type="radio" name={`press-${open.fixtureId}-${i}`} value={a} disabled={busy} data-testid={`tiered-press-q${i}-a${a}`}
                    checked={picked[`${open.fixtureId}:${i}`] === a} onChange={() => setPicked((p) => ({ ...p, [`${open.fixtureId}:${i}`]: a }))} />{" "}
                  {"ABC"[a]}: {answer(q, a, c.opponent)}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="action-row">
            <button type="submit" className="primary" disabled={busy || !ready} data-testid="tiered-press-save">Save answers</button>
            <button type="button" disabled={busy} data-testid="tiered-press-assistant" onClick={() => void send(null)}>Let the assistant answer</button>
          </div>
          <p>If the next match day is played first, the assistant answers this conference.</p>
        </form>
      ) : (
        <>
          <ul data-testid="tiered-press-answers">{c.questions.map((q, i) => <li key={i}>{question(q, c.opponent)} {answer(q, q.answer ?? 0, c.opponent)}</li>)}</ul>
          <p>{c.source === "USER" ? "Answered by you." : "Answered by the assistant."}</p>
          {c.lines.length > 0 ? <ul data-testid="tiered-press-lines">{c.lines.map((l) => <li key={l}>{l}</li>)}</ul> : <p data-testid="tiered-press-lines">No change to morale.</p>}
        </>
      )}
      <OpponentLines c={c} />
      </div>
      {filmed && <Suspense fallback={<div className="scene-inline" />}><Interview id={c.fixtureId} club={{ teamId: v.clubId, name: v.clubName }} squad={v.players} captainId={v.morale?.captainId ?? null} subject={c.questions.find((q) => q.subject)?.subject ?? null} occasion={heading(c)}
        questions={c.questions.map((q) => question(q, c.opponent))} answers={open ? null : c.questions.map((q) => answer(q, q.answer ?? 0, c.opponent))} /></Suspense>}
      </div>
    </section>
  );
}

/** This season's press: every conference, the answers, who gave them and the lines produced. */
export function PressSeason({ press }: { press: PressView }) {
  if (press.season.length === 0) return null;
  return (
    <section className="career-panel" aria-labelledby="tiered-press-season-heading" data-testid="tiered-press-season">
      <h3 id="tiered-press-season-heading">This season's press</h3>
      <ol>
        {press.season.map((c) => (
          <li key={c.fixtureId} data-testid={`tiered-press-season-${c.fixtureId}`}>
            <p>{heading(c)} {c.source === null ? "Waiting for answers." : c.source === "USER" ? "Answered by you." : "Answered by the assistant."}</p>
            <ul>{c.questions.map((q, i) => <li key={i}>{question(q, c.opponent)}{q.answer !== null && ` ${answer(q, q.answer, c.opponent)}`}</li>)}</ul>
            {c.lines.length > 0 && <ul>{c.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
            <OpponentLines c={c} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Stage 8C (item 173, Q10; design 8.2): the offer to add press conferences to a career saved before them. */
export function PressOffer({ run, busy, done }: { run: Send; busy: boolean; done: () => void }) {
  return (
    <p data-testid="tiered-press-offer">Add press conferences. After each of the club's tier matches the press asks one or two questions, and the answers move players' morale a little. Morale, traits, captains, friends and rivals are unchanged. This cannot be undone.{" "}
      <button type="button" disabled={busy} data-testid="tiered-add-press" onClick={() => void run({ type: "ADD_PRESS" }).then((r) => r && done())}>Add press conferences</button>
    </p>
  );
}

/** Stage 9B (item 206, Q9): the offer to add wash-outs, here because it is as rarely needed as the one above. */
export function WeatherOffer({ run, busy, done }: { run: Send; busy: boolean; done: () => void }) {
  return (
    <p data-testid="tiered-weather-offer">Add wash-outs. Each club fixture has a fictional 5% chance of being abandoned without a ball: no result, 1 point each. A forecast shows before each match day. Nothing else in the career changes. This cannot be undone.{" "}
      <button type="button" disabled={busy} data-testid="tiered-add-weather" onClick={() => void run({ type: "ADD_WEATHER" }).then((r) => r && done())}>Add wash-outs</button>
    </p>
  );
}

/** Owner item 239: the one-way upgrade to the remembered batting order. */
export function OrderOffer({ run, busy, done }: { run: Send; busy: boolean; done: () => void }) {
  return (
    <p data-testid="tiered-order-offer">Remember your batting order. The game keeps the order, keeper and stand-in captain you last used, and your next match starts with them. Nothing else in the career changes. This cannot be undone.{" "}
      <button type="button" disabled={busy} data-testid="tiered-add-order" onClick={() => void run({ type: "ADD_ORDER" }).then((r) => r && done())}>Remember my batting order</button>
    </p>
  );
}
