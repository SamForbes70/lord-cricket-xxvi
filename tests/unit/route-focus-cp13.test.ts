import { describe, expect, it } from "vitest";
import { focusIsLost, restoreDecisionFocus, screenTitle } from "../../apps/web/src/route-focus.js";

// CP13: every screen names itself in the browser tab; the title screen is the game's name alone.
describe("screenTitle", () => {
  it("names each route", () => {
    expect(screenTitle("#title")).toBe("Lord Penwright KC Cricket 2027");
    expect(screenTitle("#exhibition")).toBe("Match | Lord Penwright KC Cricket 2027");
    expect(screenTitle("#scenarios")).toBe("Scenario challenges | Lord Penwright KC Cricket 2027");
    expect(screenTitle("#tournaments")).toBe("Tournaments | Lord Penwright KC Cricket 2027");
    expect(screenTitle("#rain")).toBe("Rain and player reviews | Lord Penwright KC Cricket 2027");
    expect(screenTitle("#settings")).toBe("Settings | Lord Penwright KC Cricket 2027");
    expect(screenTitle("#roster-career")).toBe("Imported roster career | Lord Penwright KC Cricket 2027");
  });
  it("names any other route as the career screen, which is what the page shows for it", () => {
    expect(screenTitle("#career")).toBe("Career | Lord Penwright KC Cricket 2027");
    expect(screenTitle("#unknown")).toBe("Career | Lord Penwright KC Cricket 2027");
  });
  it("uses no en or em dashes", () => {
    for (const hash of ["#title", "#exhibition", "#scenarios", "#tournaments", "#rain", "#settings", "#roster-career", "#career"]) {
      expect(screenTitle(hash)).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

// CP13 follow-up: the focus race seen once on hosted Windows Firefox. Chromium moves focus to the body as soon as the
// focused control is disabled; Firefox keeps the disabled control as the active element until its next rendering
// update. A pick of the first opener disables that button for good ("Already batting"), so when the command settled
// inside one frame, Firefox still reported the disabled button as focused, nothing was restored, and a frame later
// focus fell to the body. These fakes put the page in each browser's state at the moment the panel settles.
type Fake = { id: string; disabled: boolean; isConnected: boolean; shown: boolean; focus: () => void; matches: (s: string) => boolean; getClientRects: () => unknown[] };
function fakePage() {
  const doc = { activeElement: null as unknown, body: { id: "body" }, documentElement: { id: "html" } };
  const el = (id: string, disabled = false): Fake => {
    const e: Fake = {
      id, disabled, isConnected: true, shown: true,
      focus: () => { doc.activeElement = e; },
      matches: (s: string) => (s === ":disabled" ? e.disabled : false),
      getClientRects: () => (e.shown ? [{}] : []),
    };
    return e;
  };
  return { doc, el };
}
const asDoc = (doc: unknown) => doc as Document;
const asEl = (el: Fake) => el as unknown as HTMLElement;

describe("restoreDecisionFocus", () => {
  it("Chromium order: focus already on the body when the panel settles, the used opener now disabled, goes to the heading", () => {
    const { doc, el } = fakePage();
    const opener = el("opener", true), heading = el("heading");
    doc.activeElement = doc.body;
    expect(restoreDecisionFocus(asEl(opener), asEl(heading), asDoc(doc))).toBe(heading);
    expect(doc.activeElement).toBe(heading);
  });
  it("Firefox order: the disabled opener still holds focus when the panel settles, and focus still goes to the heading", () => {
    const { doc, el } = fakePage();
    const opener = el("opener"), heading = el("heading");
    opener.focus();
    opener.disabled = true; // the settled render marks the opener "Already batting"; Firefox has not moved focus yet
    expect(focusIsLost(asDoc(doc))).toBe(true);
    expect(restoreDecisionFocus(asEl(opener), asEl(heading), asDoc(doc))).toBe(heading);
    expect(doc.activeElement).toBe(heading);
  });
  it("returns focus to the control used when it is enabled again (Next delivery)", () => {
    const { doc, el } = fakePage();
    const next = el("next"), heading = el("heading");
    doc.activeElement = doc.body;
    expect(restoreDecisionFocus(asEl(next), asEl(heading), asDoc(doc))).toBe(next);
    expect(doc.activeElement).toBe(next);
  });
  it("leaves focus alone when an enabled control holds it", () => {
    const { doc, el } = fakePage();
    const next = el("next"), heading = el("heading"), other = el("other");
    other.focus();
    expect(restoreDecisionFocus(asEl(next), asEl(heading), asDoc(doc))).toBeNull();
    expect(doc.activeElement).toBe(other);
  });
  it("falls back to the heading when the control used has gone or is hidden, and does nothing with no control remembered", () => {
    const { doc, el } = fakePage();
    const gone = el("gone"), hidden = el("hidden"), heading = el("heading");
    gone.isConnected = false;
    hidden.shown = false;
    doc.activeElement = doc.body;
    expect(restoreDecisionFocus(asEl(gone), asEl(heading), asDoc(doc))).toBe(heading);
    doc.activeElement = doc.body;
    expect(restoreDecisionFocus(asEl(hidden), asEl(heading), asDoc(doc))).toBe(heading);
    doc.activeElement = doc.body;
    expect(restoreDecisionFocus(null, asEl(heading), asDoc(doc))).toBeNull();
    expect(doc.activeElement).toBe(doc.body);
  });
});
