/**
 * The game's Reduced motion setting (Settings page, "Reduced motion"). One stored preference in this browser, not in a
 * save. Screens that honour it put `REDUCED_MOTION_CLASS` on their root element; `career/career.css` then stops every
 * animation and transition inside it. The system's reduced motion request is honoured separately, by the stylesheets.
 *
 * It covers the career screens, the Settings page, the title screen, Scenarios, Tournaments and the Rain and player
 * reviews screen. A match has its own Highlight motion setting (`lcxxvi-highlight-motion`).
 */
export const REDUCED_MOTION_KEY = "lcxxvi-career-motion";
export const REDUCED_MOTION_CLASS = "reduced-motion";

/** Whether the player has asked for reduced motion. Storage that cannot be read counts as not asked. */
export function readReducedMotionSetting(): boolean {
  try {
    return localStorage.getItem(REDUCED_MOTION_KEY) === "reduced";
  } catch {
    return false;
  }
}

/** Stores the setting in the form the career screens have always written. */
export function writeReducedMotionSetting(reduced: boolean): void {
  try {
    localStorage.setItem(REDUCED_MOTION_KEY, reduced ? "reduced" : "full");
  } catch {
    // Storage refused (private window or quota): the setting lasts for this page only.
  }
}

/** The class to add to a screen's root element, or an empty string. */
export function reducedMotionClass(reduced: boolean = readReducedMotionSetting()): string {
  return reduced ? REDUCED_MOTION_CLASS : "";
}
