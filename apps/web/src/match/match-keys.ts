import { useEffect, useRef, type RefObject } from "react";

/**
 * Keys on the match screen (docs/HOW_TO_PLAY.md): Space bowls the next delivery, O finishes the over, 1 to 5 pick a plan,
 * C calls a ball where the bowler's own balls can be called,
 * F opens the field, S the scorecard, Escape goes back to the ground. A key does only what its button does.
 */
export type MatchKeyAction =
  | { kind: "NEXT" }
  | { kind: "OVER" }
  | { kind: "PLAN"; index: number }
  | { kind: "CALL" }
  | { kind: "TAB"; tab: "field" | "scorecard" }
  | { kind: "CLOSE" };

/** What the page knows about a key press, apart from the DOM, so the rule can be tested on its own. */
export type MatchKeyFacts = {
  key: string;
  /** Ctrl, Alt or the system key is held: the browser's or the system's shortcut, never the game's. */
  modified: boolean;
  /** Focus is in a text field, select, checkbox, menu or dialog, or a dialog is open. */
  occupied: boolean;
  /** Focus is on a button or link reached with the keyboard, which answers Space itself. */
  ownSpace: boolean;
};

export function matchKeyAction(facts: MatchKeyFacts): MatchKeyAction | null {
  if (facts.modified || facts.occupied) return null;
  switch (facts.key.toLowerCase()) {
    case " ": return facts.ownSpace ? null : { kind: "NEXT" };
    case "o": return { kind: "OVER" };
    case "c": return { kind: "CALL" };
    case "f": return { kind: "TAB", tab: "field" };
    case "s": return { kind: "TAB", tab: "scorecard" };
    case "escape": return { kind: "CLOSE" };
    default: return /^[1-5]$/.test(facts.key) ? { kind: "PLAN", index: Number(facts.key) - 1 } : null;
  }
}

const OCCUPIED = "input, textarea, select, [contenteditable]:not([contenteditable='false']), dialog, [role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], .leave-title-panel";
const CONTROL = "button, summary, a[href], [role='button'], [role='tab']";

/** Per-viewer preference, kept in this browser only. On unless the player turned it off. */
export const MATCH_KEYS_KEY = "lcxxvi-match-keys";
export function readMatchKeys(): boolean {
  try { return localStorage.getItem(MATCH_KEYS_KEY) !== "off"; } catch { return true; }
}
export function writeMatchKeys(on: boolean): void {
  try { localStorage.setItem(MATCH_KEYS_KEY, on ? "on" : "off"); } catch { /* the choice lasts for this page only */ }
}

/**
 * Listens for the match keys while the match is on screen. A button the player reached with Tab keeps its own Space, so
 * one press is one action. A button last used with the mouse does not: after a click on a plan, Space still bowls.
 */
export function useMatchKeys(root: RefObject<HTMLElement | null>, enabled: boolean, onAction: (action: MatchKeyAction) => void): void {
  const act = useRef(onAction);
  act.current = onAction;
  useEffect(() => {
    if (!enabled) return undefined;
    let clicked: Element | null = null;
    let swallowKeyUp = false;
    const onPointer = (event: PointerEvent) => {
      clicked = event.target instanceof Element ? event.target.closest(CONTROL) : null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") clicked = null;
      const target = event.target instanceof Element ? event.target : document.body;
      const shell = root.current;
      // A match kept behind a career inspection stays in the page, hidden: its keys must not work from there.
      if (event.defaultPrevented || event.isComposing || !shell || shell.getClientRects().length === 0) return;
      if (target !== document.body && !shell.contains(target)) return;
      const control = target.closest(CONTROL);
      const action = matchKeyAction({
        key: event.key,
        modified: event.ctrlKey || event.metaKey || event.altKey,
        occupied: target.closest(OCCUPIED) !== null || document.querySelector("dialog[open]") !== null,
        ownSpace: control !== null && control !== clicked,
      });
      if (!action) return;
      if (action.kind === "NEXT") {
        // Neither a page scroll nor the focused button's own click may follow (Firefox clicks on key up).
        event.preventDefault();
        swallowKeyUp = true;
      }
      if (!event.repeat) act.current(action);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " " || !swallowKeyUp) return;
      swallowKeyUp = false;
      event.preventDefault();
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp, true);
    };
  }, [enabled, root]);
}
