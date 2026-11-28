/**
 * CP13 (accessibility): each screen names itself in the browser tab, and moving to another screen moves keyboard and
 * screen-reader focus to that screen's heading when focus would otherwise be lost. Presentation only: it reads the
 * route the page already uses and changes nothing that is stored.
 */

const GAME = "Lord Cricket XXVI";

/** The document title for a route (the URL hash). The title screen is the game's name alone. */
export function screenTitle(hash: string): string {
  const screen: Record<string, string> = {
    "#title": "",
    "#exhibition": "Match",
    "#scenarios": "Scenario challenges",
    "#tournaments": "Tournaments",
    "#rain": "Rain and player reviews",
    "#settings": "Settings",
    "#roster-career": "Imported roster career",
  };
  const name = hash in screen ? screen[hash] : "Career";
  return name ? `${name} | ${GAME}` : GAME;
}

/** True when nothing useful holds focus: the control that had it went with the old screen. */
export function focusIsLost(doc: Document = document): boolean {
  const active = doc.activeElement;
  return !active || active === doc.body || active === doc.documentElement || !active.isConnected;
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
