import { describe, expect, it } from "vitest";
import { chooseContinue, type ContinueInput } from "../../apps/web/src/title-continue.js";

// CP12 (CD-046): the title screen's Continue is chosen only from what the game already stores.
const base: ContinueInput = { matchActiveId: null, matches: [], careerActiveId: null, careers: [] };
const match = { saveId: "auto:g1", title: "Aster Harbour v Copper Vale", phase: "AWAITING_BATTER", completed: false, updatedAt: "2026-11-28T10:00:00.000Z" };
const career = { saveId: "career-1", title: "Aster Harbour 2027", updatedAt: "2026-11-28T09:00:00.000Z", currentDate: "2027-03-01", completedFixtures: 4, currentSeasonNumber: 1 };

describe("title screen Continue", () => {
  it("offers nothing on a first launch", () => {
    expect(chooseContinue(base)).toBeNull();
  });

  it("resumes the active match while it is unfinished, and never a finished one", () => {
    expect(chooseContinue({ ...base, matchActiveId: "auto:g1", matches: [match] })).toMatchObject({ kind: "MATCH", href: "#exhibition", action: "Continue match", title: match.title, detail: "In progress: a batter to choose" });
    expect(chooseContinue({ ...base, matchActiveId: "auto:g1", matches: [{ ...match, phase: "READY" }] })?.detail).toBe("In progress: ready for the next ball");
    // A phase without its own words falls back to the saved-games label.
    expect(chooseContinue({ ...base, matchActiveId: "auto:g1", matches: [{ ...match, phase: "INNINGS_BREAK" }] })?.detail).toBe("In progress: innings break");
    expect(chooseContinue({ ...base, matchActiveId: "auto:g1", matches: [{ ...match, phase: "COMPLETE", completed: true }] })).toBeNull();
    // A saved match that is not the active one is not resumed by opening the match screen, so it is not offered.
    expect(chooseContinue({ ...base, matchActiveId: null, matches: [match] })).toBeNull();
  });

  it("resumes the active career, and picks the most recently saved of a match and a career", () => {
    expect(chooseContinue({ ...base, careerActiveId: "career-1", careers: [career] })).toMatchObject({ kind: "CAREER", href: "#career", action: "Continue career", detail: "Season 1 · 4/56 fixtures · Mon 1 March 2027" });
    const both = { matchActiveId: "auto:g1", matches: [match], careerActiveId: "career-1", careers: [career] };
    expect(chooseContinue(both)?.kind).toBe("MATCH");
    expect(chooseContinue({ ...both, careers: [{ ...career, updatedAt: "2026-11-28T11:00:00.000Z" }] })?.kind).toBe("CAREER");
  });

  it("opens the saved-career list, newest first, when careers are saved but none is active", () => {
    const older = { ...career, saveId: "career-0", title: "Copper Vale 2027", updatedAt: "2026-11-01T09:00:00.000Z" };
    expect(chooseContinue({ ...base, careers: [older, career] })).toMatchObject({ kind: "CAREER_LIST", href: "#career", title: "Choose from 2 saved careers", detail: "Most recent: Aster Harbour 2027" });
    // An active pointer to a save that no longer exists falls back to the list.
    expect(chooseContinue({ ...base, careerActiveId: "gone", careers: [career] })?.kind).toBe("CAREER_LIST");
  });

  it("counts the three-tier career last open by when it was saved, and opens it on its own page", () => {
    const row = { saveId: "tiered-1", title: "Three-tier career: Lanternfield", imported: false, teamId: "team-17", tierNumber: "3", seasonNumber: 2, calendarYear: 2028, completedSeasons: 1, completedFixtures: 12, phase: "ACTIVE", currentDate: "2028-03-04", updatedAt: "2026-11-28T09:30:00.000Z" };
    const other = { ...row, saveId: "tiered-2", title: "Three-tier career: Aster Harbour", updatedAt: "2026-11-28T09:45:00.000Z" };
    const tiered = { activeId: "tiered-1", saves: [other, row] };
    expect(chooseContinue({ ...base, tiered })).toMatchObject({ kind: "TIERED_CAREER", href: "#tiered-career", action: "Continue career", title: row.title, detail: "Season 2 · 12/168 club matches · Sat 4 March 2028" });
    // The newest save of any kind wins, in each direction.
    const all = { matchActiveId: "auto:g1", matches: [match], careerActiveId: "career-1", careers: [career], tiered };
    expect(chooseContinue(all)?.kind).toBe("MATCH");
    expect(chooseContinue({ ...all, matchActiveId: null })?.kind).toBe("TIERED_CAREER");
    expect(chooseContinue({ ...all, matchActiveId: null, careers: [{ ...career, updatedAt: "2026-11-28T09:40:00.000Z" }] })?.kind).toBe("CAREER");
    // The career last open is missing or unreadable: the list of the kind saved most recently.
    expect(chooseContinue({ ...base, tiered: { activeId: "gone", saves: [other, row] } })).toMatchObject({ kind: "CAREER_LIST", href: "#tiered-career", title: "Choose from 2 saved careers", detail: `Most recent: ${other.title}` });
    expect(chooseContinue({ ...base, careers: [{ ...career, updatedAt: "2026-11-28T11:00:00.000Z" }], tiered: { activeId: null, saves: [row] } })).toMatchObject({ kind: "CAREER_LIST", href: "#career", title: "Choose from 1 saved career" });
    expect(chooseContinue({ ...base, tiered: { activeId: "gone", saves: [] } })).toBeNull();
  });
});
