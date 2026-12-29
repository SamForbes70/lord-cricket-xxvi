import { useEffect, useRef, useState } from "react";
import { browserChoice } from "../browser-choice.js";
import { appealWord, given } from "../scenes/review-words.js";
import type { AppealView } from "./rain-runtime.js";

const KEY = "lcxxvi-review-time", SECONDS = 15;
/** How long the player has to choose. Kept in this browser, never in a save. */
export const { use: useReviewTime, Select: ReviewTimeSelect } = browserChoice<"15" | "none">(KEY, "Time to choose a review", [["15", "15 seconds"], ["none", "Take your time"]], "15");

const feeling = (a: AppealView): string => {
  const not = a.out ? "it was not" : "it was";
  if (a.batting) return a.sure ? `Your batter is sure ${not}.` : "Your batter is not sure.";
  return a.sure ? `Your bowler and keeper are sure ${not}.` : "Your bowler and keeper are not sure.";
};

/** The player's choice, with 15 seconds to make it. Nothing here knows more than the ground does. */
export function ReviewPrompt({ appeal, choose }: { appeal: AppealView; choose: (review: boolean) => void }) {
  const heading = useRef<HTMLHeadingElement>(null), timed = useReviewTime() === "15", [left, setLeft] = useState(SECONDS), pick = useRef(choose); pick.current = choose;
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    // 1 and 2 choose from anywhere. Space and Enter do nothing until a button has the keyboard.
    const key = (e: KeyboardEvent) => { if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || (e.key !== "1" && e.key !== "2")) return; e.preventDefault(); pick.current(e.key === "1"); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!timed) return;
    let last = performance.now(), used = 0;
    const id = window.setInterval(() => {
      const now = performance.now(), past = now - last; last = now;
      // A hidden tab stops the clock. A tab that was asleep loses a moment at most.
      if (document.hidden) return;
      used += Math.min(past, 400); setLeft(Math.max(0, SECONDS - used / 1000));
      if (used >= SECONDS * 1000) { clearInterval(id); pick.current(false); }
    }, 100);
    return () => { clearInterval(id); setLeft(SECONDS); };
  }, [timed]);
  const five = timed && left <= 5, round = 2 * Math.PI * 26;
  return (
    <div className="review-prompt" data-testid="review-prompt">
      <h2 ref={heading} tabIndex={-1} id="review-title">Review or accept?</h2>
      <p className="review-given">Given {given(appeal.out)}, {appealWord(appeal.kind)}.</p>
      <p>{feeling(appeal)} <span className="review-whole">Reviews left: {appeal.left}.</span></p>
      <p className="review-small">{appeal.text}</p>
      <div className="review-buttons">
        <button type="button" className="primary" aria-keyshortcuts="1" onClick={() => choose(true)}><kbd aria-hidden="true">1</kbd>Review</button>
        <button type="button" aria-keyshortcuts="2" onClick={() => choose(false)}><kbd aria-hidden="true">2</kbd>Accept</button>
        {timed && (
          <svg className={five ? "review-ring five" : "review-ring"} viewBox="0 0 64 64" aria-hidden="true" data-testid="review-ring">
            <circle cx="32" cy="32" r="26" /><circle cx="32" cy="32" r="26" strokeDasharray={round} strokeDashoffset={round * (1 - left / SECONDS)} transform="rotate(-90 32 32)" />
            <text x="32" y="40">{Math.ceil(left)}</text>
          </svg>
        )}
      </div>
      <p className="review-clock" role="status">{!timed ? "Take your time." : five ? "\u201cFive seconds.\u201d" : <span className="sr-only">{SECONDS} seconds to choose.</span>}</p>
      <label className="review-small"><input type="checkbox" checked={!timed} onChange={(e) => { try { localStorage.setItem(KEY, e.target.checked ? "none" : "15"); } catch { /* Storage refused: the clock stays. */ } window.dispatchEvent(new Event(KEY)); }} /> Take your time</label>
    </div>
  );
}
