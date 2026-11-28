import { describe, expect, it } from "vitest";
import { screenTitle } from "../../apps/web/src/route-focus.js";

// CP13: every screen names itself in the browser tab; the title screen is the game's name alone.
describe("screenTitle", () => {
  it("names each route", () => {
    expect(screenTitle("#title")).toBe("Lord Cricket XXVI");
    expect(screenTitle("#exhibition")).toBe("Match | Lord Cricket XXVI");
    expect(screenTitle("#scenarios")).toBe("Scenario challenges | Lord Cricket XXVI");
    expect(screenTitle("#tournaments")).toBe("Tournaments | Lord Cricket XXVI");
    expect(screenTitle("#rain")).toBe("Rain and player reviews | Lord Cricket XXVI");
    expect(screenTitle("#settings")).toBe("Settings | Lord Cricket XXVI");
    expect(screenTitle("#roster-career")).toBe("Imported roster career | Lord Cricket XXVI");
  });
  it("names any other route as the career screen, which is what the page shows for it", () => {
    expect(screenTitle("#career")).toBe("Career | Lord Cricket XXVI");
    expect(screenTitle("#unknown")).toBe("Career | Lord Cricket XXVI");
  });
  it("uses no en or em dashes", () => {
    for (const hash of ["#title", "#exhibition", "#scenarios", "#tournaments", "#rain", "#settings", "#roster-career", "#career"]) {
      expect(screenTitle(hash)).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
