import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CareerMatchDigest } from "@lcxxvi/contracts";
import { battingPoints, bowlingPoints, buildPavilionHall, createPavilionBuilder, PAVILION_NEEDED, pavilionRating, type PavilionMatch, type PavilionPar, type PavilionSeason } from "@lcxxvi/projections";

// The test build reads no JSX, so the page is loaded at run time and typed here by what this test gives it.
type HallPage = (props: { seasons: PavilionSeason[]; digests: Map<string, CareerMatchDigest>; ready: boolean; retired: Set<string>; person: (id: string) => { name: string; role: string } | null; club: (id: string) => { teamId: string; name: string; colours: string[] }; ownTeamId: string; openPlayer: () => void; linkId: (id: string) => string }) => null;
const pagePath = "../../apps/web/src/hall/HallOfFame.js";
const { default: HallOfFame } = (await import(pagePath)) as { default: HallPage };

/** The made-up pars of the design's worked examples (HALL_OF_FAME_DESIGN.md, 4.4). */
const PAR: PavilionPar = { batting: { runs: 17000, innings: 950, balls: 13200 }, bowling: { conceded: 17800, balls: 13300, wickets: 720 }, fieldingX1000: 5000, keepingX1000: 5000 };
const team = (id: string) => Array.from({ length: 11 }, (_, i) => `${id}${String(i + 1).padStart(2, "0")}`);

/** One match: side a bats, a01 makes `runs` from `balls`; b11 bowls 24 balls for 20 and two wickets; b02 takes `catches`. */
function match(ordinal: number, runs: number, balls: number, out: boolean, year = 2027): PavilionMatch {
  const batting = { a01: { runs, ballsFaced: balls, fours: 0, sixes: 0, dismissed: out }, a02: { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, dismissed: false } };
  const innings = (battingTeamId: string, bowlingTeamId: string, played: boolean) => ({
    battingTeamId, bowlingTeamId, runs: played ? runs : 0, wickets: 0, legalBalls: played ? 24 : 0, overs: "4", extras: { wides: 0, noBalls: 0, byes: 1, legByes: 0, penalties: 0 },
    batting: played ? batting : {}, bowling: played ? { b11: { runsConceded: 20, legalBalls: 24, wickets: 2, maidens: 0 } } : {}, fallOfWickets: [], targetToWin: null,
  });
  return {
    fixtureId: `f${year}-${ordinal}`, fixtureOrdinal: ordinal, matchDayDate: `${year}-01-${String(ordinal + 1).padStart(2, "0")}`,
    selectedTeams: [{ teamId: "a", playerIds: team("a"), captainId: "a01", keeperId: "a05" }, { teamId: "b", playerIds: team("b"), captainId: "b01", keeperId: "b05" }],
    scorecard: { innings: [innings("a", "b", true), innings("b", "a", false)] },
  } as unknown as PavilionMatch;
}
const digest = (fixtureId: string, catches: number): CareerMatchDigest => ({ digestVersion: "LC_CAREER_MATCH_DIGEST_V1", fixtureId, groundId: null, creaseOrder: [[], []], fielding: [{ playerId: "b02", teamId: "b", catches, stumpings: 0, runOuts: 0 }] });
const season = (matches: PavilionMatch[], seasonNumber = 1, complete = false): PavilionSeason => ({ seasonNumber, calendarYear: 2026 + seasonNumber, complete, matches });
const hall = (seasons: PavilionSeason[], more: Partial<Parameters<typeof buildPavilionHall>[0]> = {}) => buildPavilionHall({ seasons, digests: new Map(), firstPar: PAR, ...more });

describe("the Pavilion Rating", () => {
  it("gives the points of the design's worked examples", () => {
    expect([[72, 41, true], [0, 3, true], [12, 5, false], [30, 30, true]].map(([r, b, o]) => battingPoints(PAR.batting, r as number, b as number, o as boolean).map(Number))).toEqual([[4560, 1000], [-108, 1000], [826, 360], [1435, 1000]]);
    expect([[4, 18], [1, 32], [0, 41]].map(([w, c]) => bowlingPoints(PAR.bowling, w!, 24, c!).map(Number))).toEqual([[3518, 1000], [773, 1000], [-276, 1000]]);
  });

  it("rates an average player 500 and never leaves 0 to 999", () => {
    expect(pavilionRating("BATTING", 0n, 0n)).toBe(500);
    expect(pavilionRating("BOWLING", 1_000_000_000n, 1000n)).toBe(999);
    expect(pavilionRating("BOWLING", -1_000_000_000n, 1000n)).toBe(0);
  });

  it("follows a batter through three innings as the design does", () => {
    const innings = [match(0, 72, 41, true), match(1, 0, 3, true), match(2, 12, 5, false)];
    expect([1, 2, 3].map((n) => hall([season(innings.slice(0, n))]).boards.BATTING.provisional.find((p) => p.playerId === "a01")!.rating)).toEqual([717, 637, 650]);
  });

  it("puts fielding with outfielders and keeping with the keeper, takes byes from the keeper, and counts matches it could not read", () => {
    const one = match(0, 10, 10, true), two = match(1, 10, 10, true);
    const h = hall([season([one, two])], { digests: new Map([[one.fixtureId, digest(one.fixtureId, 1)]]) });
    expect(h.matchesWithoutFielding).toBe(1);
    expect(h.boards.FIELDING.provisional[0]).toMatchObject({ playerId: "b02", rating: 523, appearances: 1, figures: { catches: 1 } });
    expect(h.boards.FIELDING.provisional.some((p) => p.playerId === "b05")).toBe(false);
    expect(h.boards.KEEPING.provisional).toHaveLength(1);
    expect(h.boards.KEEPING.provisional[0]!.rating).toBeLessThan(500);
  });

  it("ranks nobody before enough innings, then keeps the peak when form goes and after retirement", () => {
    const good = Array.from({ length: 20 }, (_, i) => match(i, 60, 30, true)), bad = Array.from({ length: 20 }, (_, i) => match(i, 0, 5, true, 2028));
    expect(hall([season(good.slice(0, 19))]).boards.BATTING).toMatchObject({ greatestEver: [], greatestNow: [] });
    const h = hall([season(good, 1, true), season(bad, 2)]).boards.BATTING, p = h.greatestEver[0]!;
    expect(p.peak).toMatchObject({ seasonNumber: 1, date: "2027-01-20" });
    expect(p.rating).toBeLessThan(p.peak!.rating);
    expect(h.seasonLeaders).toMatchObject([{ seasonNumber: 1, playerId: "a01" }]);
    expect(h.records).toHaveLength(1);
    const retired = hall([season(good, 1, true), season(bad, 2)], { retiredPlayerIds: new Set(["a01"]) }).boards.BATTING;
    expect(retired.greatestNow).toEqual([]);
    expect(retired.greatestEver[0]).toEqual(p);
  });

  it("does not depend on the order matches are handed over, and a new match never changes an old season's rating", () => {
    const list = Array.from({ length: 22 }, (_, i) => match(i, i * 3, 20, true)), next = match(0, 99, 40, true, 2028);
    const before = hall([season(list, 1, true)]);
    expect(hall([season([...list].reverse(), 1, true)])).toEqual(before);
    expect(hall([season([next], 2), season(list, 1, true)]).boards.BATTING.greatestEver[0]!.seasons[0]).toEqual(before.boards.BATTING.greatestEver[0]!.seasons[0]);
  });

  it("keeps the ten best of each season's last day, for looking back", () => {
    const list = Array.from({ length: 20 }, (_, i) => match(i, 60, 30, true)), h = hall([season(list, 1, true), season([match(0, 0, 9, true, 2028)], 2, true)]).boards.BATTING;
    expect(h.seasonLeaders.map((s) => s.top.map((p) => p.playerId))).toEqual([["a01"], ["a01"]]);
    expect(h.seasonLeaders[1]!.top[0]!.rating).toBe(h.greatestNow[0]!.rating);
    expect(h.seasonLeaders[1]!.rating).toBeLessThan(h.seasonLeaders[0]!.rating);
  });

  describe("with more than one level of cricket", () => {
    const factors = (n: number) => ({ BATTING: n, BOWLING: n, FIELDING: n, KEEPING: n });
    const levels = { top: { firstPar: PAR, factors: factors(1000) }, low: { firstPar: PAR, factors: factors(800) } };
    const at = (level: string, m: PavilionMatch) => ({ ...m, level });
    const rated = (matches: PavilionMatch[]) => { const b = createPavilionBuilder({ levels }); b.addSeason(season(matches), new Map()); return b.hall().boards.BATTING.provisional.find((p) => p.playerId === "a01")!; };

    it("makes a good day lower down worth less, and a bad day no better", () => {
      const good = match(0, 72, 41, true), bad = match(0, 0, 3, true);
      expect(rated([at("top", good)]).rating).toBe(hall([season([good])]).boards.BATTING.provisional.find((p) => p.playerId === "a01")!.rating);
      expect(rated([at("low", good)]).rating).toBeLessThan(rated([at("top", good)]).rating);
      expect(rated([at("low", good)]).rating).toBeGreaterThan(500);
      expect(rated([at("low", bad)]).rating).toBe(rated([at("top", bad)]).rating);
      expect(rated([at("low", good)])).toMatchObject({ level: "low", seasons: [{ level: "low" }] });
    });

    it("judges each level against its own last season", () => {
      const b = createPavilionBuilder({ levels });
      b.addSeason(season([at("top", match(0, 100, 40, true)), at("low", match(1, 10, 40, true))], 1, true), new Map());
      const { top, low } = b.hall().nextPars;
      expect(top!.batting.runs / top!.batting.balls).toBeGreaterThan(low!.batting.runs / low!.batting.balls);
    });

    it("goes on from a copy without changing what was held", () => {
      const b = createPavilionBuilder({ levels, needed: { ...PAVILION_NEEDED, BATTING: 1 } });
      b.addSeason(season([at("top", match(0, 60, 30, true))], 1, true), new Map());
      const before = structuredClone(b.hall()), copy = b.copy();
      copy.addSeason(season([at("top", match(0, 99, 30, true, 2028))], 2, true), new Map());
      expect(copy.hall()).not.toEqual(before);
      expect(b.hall()).toEqual(before);
    });
  });

  it("shows a retired player on the wall, and one whose name is gone as a former player without a page", () => {
    const seasons = [season(Array.from({ length: 20 }, (_, i) => match(i, 60, 30, true)), 1, true)];
    const page = (known: boolean) => renderToStaticMarkup(createElement(HallOfFame, {
      seasons, digests: new Map(), ready: true, retired: new Set(["a01"]), person: () => (known ? { name: "Quill Sablebridge", role: "BATTER" } : null),
      club: (teamId) => ({ teamId, name: "Aster Harbour", colours: ["#123456", "#abcdef"] }), ownTeamId: "a", openPlayer: () => undefined, linkId: (id) => id,
    }));
    expect(page(true)).toContain("Quill Sablebridge");
    expect(page(true)).toContain("2027, retired");
    expect(page(true)).toContain("Nobody yet.");
    expect(page(false)).toContain("Former player");
    expect(page(false)).not.toMatch(/a01|NaN|undefined/);
  });
});
