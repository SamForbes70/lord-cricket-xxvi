/**
 * CP13 (accessibility): each screen names itself in the browser tab, and moving to another screen moves keyboard and
 * screen-reader focus to that screen's heading when focus would otherwise be lost. Presentation only: it reads the
 * route the page already uses and changes nothing that is stored.
 */
import { GAME_NAME } from "./game-name.js";

/** The document title for a route (the URL hash). The title screen is the game's name alone. */
export function screenTitle(hash: string): string {
  const screen: Record<string, string> = {
    "#title": "",
    "#exhibition": "Match",
    "#scenarios": "Scenario challenges",
    "#tournaments": "Tournaments",
    "#rain": "Rain and player reviews",
    "#settings": "Settings",
    "#about": "About and support",
    "#roster-career": "Imported roster career",
    "#tiered-career": "Three-tier career",
    "#player-editor": "Player editor",
    "#world-editor": "World editor",
  };
  const name = hash in screen ? screen[hash] : "Career";
  return name ? `${name} | ${GAME_NAME}` : GAME_NAME;
}

/**
 * True when nothing useful holds focus: the control that had it went with the old screen, or it is disabled. A
 * disabled control counts as lost because browsers drop focus from it at different times: Chromium moves focus to the
 * page body as soon as the control (or its fieldset) is disabled, but Firefox keeps the disabled control as the active
 * element until its next rendering update and only then moves focus to the body. Code that checks in between would
 * otherwise see focus as kept and then lose it a frame later.
 */
export function focusIsLost(doc: Document = document): boolean {
  const active = doc.activeElement;
  return !active || active === doc.body || active === doc.documentElement || !active.isConnected || active.matches(":disabled");
}

/**
 * CP13: returns keyboard focus to the decision panel once it has settled after a command. When focus was lost (see
 * focusIsLost), it goes back to the last decision control used, or to the decision heading if that control has gone,
 * is disabled (a batter already picked) or is not shown. Returns the element focused, or null when focus was kept.
 */
export function restoreDecisionFocus(last: HTMLElement | null, heading: HTMLElement | null, doc: Document = document): HTMLElement | null {
  if (!last || !focusIsLost(doc)) return null;
  const usable = last.isConnected && !last.matches(":disabled") && last.getClientRects().length > 0;
  const target = usable ? last : heading;
  if (!target) return null;
  target.focus({ preventScroll: true });
  return target;
}

/**
 * After a route change, put focus on the new screen's main heading, so a screen reader announces where the player is
 * and the next Tab starts from the top of that screen. Only when focus was lost: a screen that already placed focus
 * (the match's decision heading, a dialog) keeps its choice. A screen that loads its content late gets about two
 * seconds of frames to show its heading, then is left alone.
 */
export function focusScreenHeading(doc: Document = document, attempts = 120): () => void {
  let frame = 0;
  let tries = 0;
  const step = () => {
    if (!focusIsLost(doc)) return;
    // A match kept for career inspection stays in the page, hidden, so take the first heading that is shown.
    const heading = Array.from(doc.querySelectorAll<HTMLElement>("main h1[tabindex='-1']")).find((h) => h.getClientRects().length > 0);
    if (heading) {
      heading.focus({ preventScroll: true });
      return;
    }
    tries += 1;
    if (tries < attempts) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
