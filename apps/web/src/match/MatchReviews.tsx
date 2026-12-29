import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { planDelivery } from "./match-canvas-geometry.js";
import { useSystemReducedMotion } from "./MatchCanvas.js";
import type { SeenAppeal, View } from "./protocol.js";
import { lastBallAppeal } from "./umpire-choice.js";
import { appealOf, decidedOf, panelOf, resultWords, toldOf } from "./review-film.js";
import { readReducedMotionSetting } from "../motion-setting.js";
import type { AppealView, DecidedView } from "../rain/rain-runtime.js";
import { setsOf, type Club } from "../rain/review-set.js";
import { ReviewShow } from "../rain/ReviewShow.js";
import type { Missed } from "../scenes/review-words.js";
import { useScenes } from "../scenes/scene-setting.js";
import { makeReview, type Review } from "../scenes/third-umpire.js";
import { STADIUM_LEAD_MS } from "../stadium/quality.js";
import "../scenes/scenes.css";
import "../rain/review.css";

/** A reply of the match worker, before the page shows it. True: the page waits with it until `release` is called. */
export type HoldReply = (reply: { view: View | null; error?: string | null | undefined; acknowledgement?: unknown }, release: () => void) => boolean;
export type MatchReviewsProps = {
  view: View; aiTeamId: string | null;
  /** A request is on its way, so an answer waits for it. */
  busy: boolean;
  /** Nothing can be answered: the match is read only, or the page has stopped. */
  closed: boolean;
  /** Several overs are played at once: words only. */
  quiet: boolean;
  onGround: boolean; reduced: boolean;
  /** How much longer than usual the ground picture needs for the last ball. */
  extraMs: number;
  hold: RefObject<HoldReply | null>;
  answer: (review: boolean) => void;
};
/** CHOICE: the player's own. REVIEW: the computer's, which is held back from the page until it has been seen. AFTER: a wrong decision that nobody reviewed. */
type Film = { id: string; mode: "CHOICE" | "REVIEW" | "AFTER"; ordinal: number; appeal: AppealView; decided: DecidedView | null; review: Promise<Review> | null };

/**
 * ADR 053: the television review of an ordinary match. A review is told before the page knows how it ended, so the reply that
 * holds the answer is kept back, whole, until the film is over. The match itself is saved already and waits for nobody.
 */
export function MatchReviews(props: MatchReviewsProps) {
  const { view, aiTeamId, busy, closed, quiet, onGround, hold } = props, reviews = view.reviews!, match = view.matchId ?? "";
  const scenes = useScenes() === "all", system = useSystemReducedMotion(), reduced = props.reduced || system || readReducedMotionSetting();
  const [films, setFilms] = useState<Film[]>([]), film = films[0] ?? null, [filmed, setFilmed] = useState<ReadonlySet<number>>(new Set()), [wanted, setWanted] = useState<boolean | null>(null);
  const now = useRef({ film, scenes, quiet }); now.current = { film, scenes, quiet };
  const last = (v: View) => v.reviews?.seen.at(-1)?.sequence ?? 0, clubs = (v: View) => v.teams.map((t) => ({ teamId: t.id, name: t.name, colours: t.colours ?? [] })) as unknown as [Club, Club];
  /** Up to where this match was already over when the page opened it. Nothing before that is shown again. */
  const base = useRef({ match, opened: last(view), sequence: last(view) }), held = useRef<(() => void) | null>(null);
  const sets = useRef<{ match: string; at: ReturnType<typeof setsOf> } | null>(null);
  const setAt = (v: View, innings: number) => { if (sets.current?.match !== (v.matchId ?? "")) sets.current = { match: v.matchId ?? "", at: setsOf(clubs(v), "T20") }; return sets.current.at(innings); };
  const letGo = () => { const go = held.current; held.current = null; go?.(); };
  const seenAs = (...sequences: number[]) => setFilmed((had) => new Set([...had, ...sequences]));

  const filmOf = (v: View, a: SeenAppeal["appeal"], innings: number, before: number): Promise<Review> => {
    const appeal = appealOf(a, v), at = v.teams.findIndex((t) => (t.id === appeal.teamId) === appeal.batting), part = (m: { playerId: string; name: string }) => ({ ...m, role: "" });
    // The first review of a match is told at full length and the rest are shorter.
    const short = v.reviews!.seen.some((x) => x.sequence < before && toldOf(x) === "REVIEW");
    const made = setAt(v, innings).then((s) => makeReview({ ...appeal, striker: part(appeal.striker), bowler: part(appeal.bowler), keeper: part(appeal.keeper), captain: part(appeal.captain), bat: s.sides[at]!, field: s.sides[1 - at]!, hour: s.hour, matchId: v.matchId ?? "", umpires: panelOf(v) }, s.arena, short));
    made.catch(() => undefined);
    return made;
  };
  const past = (x: SeenAppeal, v: View, mode: "REVIEW" | "AFTER"): Film => ({ id: `${v.matchId}:${x.sequence}`, mode, ordinal: x.appeal.attemptOrdinal, appeal: appealOf(x.appeal, v), decided: decidedOf(x), review: filmOf(v, x.appeal, x.appeal.inningsIndex, x.sequence) });

  const take: HoldReply = (reply, release) => {
    const v = reply.view, was = base.current;
    if (!v?.reviews) return false;
    const sequence = last(v), same = was.match === (v.matchId ?? "") && (!!reply.acknowledgement || sequence === was.sequence);
    base.current = { match: v.matchId ?? "", opened: same ? was.opened : sequence, sequence };
    if (!same) { setFilms([]); return false; }
    const fresh = v.reviews.seen.filter((x) => x.sequence > was.sequence), open = now.current.film;
    if (open?.mode === "CHOICE") {
      const mine = fresh.find((x) => x.appeal.attemptOrdinal === open.ordinal);
      if (!mine) return false;
      setFilms([{ ...open, decided: decidedOf(mine) }]);
      if (toldOf(mine) !== "REVIEW" || !open.review) return false;
      seenAs(mine.sequence);
    } else {
      const theirs = !now.current.scenes || now.current.quiet ? [] : fresh.filter((x) => toldOf(x) === "REVIEW");
      if (theirs.length === 0) return false;
      seenAs(...theirs.map((x) => x.sequence)); setFilms(theirs.map((x) => past(x, v, "REVIEW")));
    }
    held.current = release;
    return true;
  };
  const taking = useRef(take); taking.current = take;
  useEffect(() => { hold.current = (reply, release) => taking.current(reply, release); return () => { hold.current = null; letGo(); }; }, [hold]);
  // The ground is made ahead of time, so an appeal never waits for it.
  useEffect(() => { if (scenes && view.innings.length > 0 && view.phase !== "COMPLETE") setAt(view, view.activeIndex).catch(() => undefined); }, [scenes, match, view.activeIndex, view.innings.length > 0]);

  const pending = reviews.pending, asked = pending && pending.reviewTeamId !== aiTeamId && !closed ? pending : null;
  useEffect(() => {
    if (!asked || film) return;
    setWanted(null); setFilms([{ id: `${match}:choice:${asked.attemptOrdinal}`, mode: "CHOICE", ordinal: asked.attemptOrdinal, appeal: appealOf(asked, view), decided: null, review: scenes ? filmOf(view, asked, asked.inningsIndex, Infinity) : null }]);
  }, [match, asked?.attemptOrdinal, film === null, view.revision]);
  // The answer goes as soon as the worker is free, and once.
  useEffect(() => { if (wanted !== null && !busy && asked) { setWanted(null); props.answer(wanted); } }, [wanted, busy, asked?.attemptOrdinal]);

  // A wrong decision that nobody reviewed is shown after the ball, unless the next ball has started or another box is open.
  const x = lastBallAppeal(view), fresh = x !== null && x.sequence > base.current.opened && base.current.match === match ? x : null, missed = fresh && toldOf(fresh) === "MISSED" ? fresh.sequence : null;
  const [passed, setPassed] = useState<number | null>(null), due = missed !== null && scenes && !quiet && onGround && passed !== missed && !filmed.has(missed);
  useEffect(() => { if (missed !== null && (quiet || !onGround)) setPassed(missed); }, [missed, quiet, onGround]);
  useEffect(() => {
    if (!due || film || missed === null) return;
    const ball = view.fieldPresentation!.recentHighlights.at(-1)!, ready = past(fresh!, view, "AFTER");
    const timer = setTimeout(() => { if (document.querySelector("dialog[open]")) { setPassed(missed); return; } seenAs(missed); setFilms([ready]); }, reduced ? 900 : props.extraMs + STADIUM_LEAD_MS + 400 + planDelivery(ball, ball.strikerHand, []).totalMs);
    return () => clearTimeout(timer);
  }, [due, missed, film === null, reduced]);

  const done = () => {
    const rest = films.slice(1);
    setFilms(rest); if (rest.length === 0) letGo();
    // The keyboard goes back to the match: to the heading after the player's own choice, as after any other, and to Next delivery when there was nothing to choose.
    const chose = film?.mode === "CHOICE", next = () => (chose ? null : document.querySelector<HTMLElement>('[data-testid="advance-controls"] .primary:enabled'));
    setTimeout(() => { if (document.activeElement && document.activeElement !== document.body) return; (next() ?? document.querySelector<HTMLElement>("#decision h2"))?.focus({ preventScroll: true }); }, 60);
  };
  const failed = () => { if (film?.mode === "CHOICE") setFilms([{ ...film, review: null }]); else done(); };
  const words = fresh && !due && !filmed.has(fresh.sequence) ? resultWords(fresh, view) : null;
  const lines = words && <div role="status" className="review-words" data-testid="review-lines"><p><strong>{words.said}</strong></p><p>{words.checks}</p></div>;
  // On a phone the words are over the foot of the ground picture: beside the buttons they would push Next delivery off the screen.
  const ground = lines && onGround && matchMedia("(max-width: 899px)").matches ? document.getElementById("match-panel-ground") : null;
  return (
    <>
      {ground ? createPortal(lines, ground) : lines}
      {film && <ReviewShow key={film.id} appeal={film.appeal} mine={film.mode === "CHOICE"} decided={film.decided} review={film.review} reduced={reduced} {...(film.mode === "AFTER" ? { after: film.decided!.outcome as Missed } : {})}
        choose={setWanted} onWait={() => undefined} onTold={() => undefined} onDone={done} onFail={failed} />}
    </>
  );
}
