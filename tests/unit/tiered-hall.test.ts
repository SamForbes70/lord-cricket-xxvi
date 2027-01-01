/** The three-tier Hall of Fame's reader (item 294, phase 2) over a small made-up career: who is named, who is gone, and what is read when. */
import { describe, expect, it } from "vitest";
import { PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, TIER_MATCH_COMPLETION_V3_VERSION } from "@lcxxvi/contracts/tiered";
import { PAVILION_TIER_FACTORS_V1, PAVILION_TIER_FACTORS_V2, pavilionTierFactors } from "@lcxxvi/projections";
import type { TieredCareerSaveState, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { createTieredHall } from "../../apps/web/src/tiered/tiered-hall.js";

const eleven = (id: string) => Array.from({ length: 11 }, (_, i) => `${id}${String(i + 1).padStart(2, "0")}`);
/** Side `home` bats: its first four make 60 from 30 each. The away side's 02 takes a catch when the match is opened. */
function result(id: string, day: number, year: number, home: string, away: string, version = "LC_T20_TIER_MATCH_COMPLETION_V2") {
  const batting = Object.fromEntries(eleven(home).slice(0, 4).map((p) => [p, { runs: 60, ballsFaced: 30, fours: 0, sixes: 0, dismissed: true }]));
  const innings = (bat: string, bowl: string, played: boolean) => ({
    battingTeamId: bat, bowlingTeamId: bowl, runs: played ? 240 : 0, wickets: played ? 4 : 0, legalBalls: played ? 120 : 0, extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 },
    batting: played ? batting : {}, bowling: played ? { [`${bowl}11`]: { runsConceded: 240, legalBalls: 120, wickets: 4, maidens: 0 } } : {}, fallOfWickets: [], targetToWin: null,
  });
  const matchDate = new Date(Date.UTC(year, 2, day)).toISOString().slice(0, 10);
  return {
    completionVersion: version, fixtureId: id, fixtureOrdinal: day, matchDayDate: matchDate, sourceCompletionSha256: `source-${id}`, scorecardSha256: `card-${id}`,
    selectedTeams: [home, away].map((t) => ({ teamId: t, playerIds: eleven(t), captainId: `${t}01`, keeperId: `${t}05` })),
    scorecard: { innings: [innings(home, away, true), innings(away, home, false)] },
  };
}
const player = (playerId: string) => ({ playerId, name: `Name ${playerId}`, role: "BATTER" });
const digest = (fixtureId: string) => ({ digestVersion: "LC_CAREER_MATCH_DIGEST_V1", fixtureId, groundId: null, creaseOrder: [[], []], fielding: [] });

/** One finished season of 44 matches in tier 1 between clubs a and b (kept whole) and one washed out, then one day of the next. */
function career(broken: string | null = null, worldStateVersion: string = PERSISTENT_WORLD_STATE_V26_VERSION) {
  const matches = Array.from({ length: 44 }, (_, i) => result(`m${i}`, i + 1, 2027, "a", "b")), today = result("n1", 1, 2028, "a", "b");
  const washed = { completionVersion: TIER_MATCH_COMPLETION_V3_VERSION, fixtureId: "wet", selectedTeams: null };
  const record = { seasonNumber: 1, calendarYear: 2027, tiers: [{ completedMatches: [...matches, washed] }, { completedMatches: [result("t2", 2, 2027, "c", "d")] }, { completedMatches: [] }], internationalCompletions: [] };
  const reads: string[] = [];
  const repo = {
    loadCompletedSeason: async (_s: string, id: string) => { reads.push(id); return record; },
    loadDigestSet: async () => ({ digests: [digest("t2")] }),
    loadMatchEventsToCount: async (_s: string, id: string) => {
      reads.push(id);
      if (id === broken) throw new Error("damaged");
      return { rosterPackSha256: "pack-1", events: [{ type: "DELIVERY_RECORDED", payload: { event: { inningsIndex: 0, strikerId: "a01", nonStrikerId: "a02", bowlingTeamId: "b", dismissal: { kind: "CAUGHT", playerId: "a01", fielderId: "b02" } } } }] };
    },
    loadRosterPack: async () => ({ world: { players: [player("a03"), player("a04")] } }),
  } as unknown as TieredWorldRepository;
  // a01 plays for club a; a02 has retired; a03 and a04 have been dropped from the free agents.
  const opening = {
    worldStateVersion, controlledTeamId: "a", currentSeasonNumber: 2, currentCalendarYear: 2028, completedSeasons: [{ seasonId: "s1", recordSha256: "r1" }],
    seasonArchiveIndex: [{ seasonId: "s1", keptFixtureIds: matches.map((m) => m.fixtureId) }], economy: { freeAgents: [{ playerId: "b11", player: player("b11") }] },
    currentSeason: { tiers: [{ schedule: { fixtures: [{}, {}] } }], calendar: { fixtures: [] } },
    lifecycle: {
      activeWorld: { teams: [{ teamId: "a", name: "Club A", colours: ["#111111", "#222222"], squadIds: ["a01"] }, { teamId: "b", name: "Club B", colours: ["#111111", "#222222"], squadIds: ["b02", "b05"] }], players: ["a01", "b02", "b05"].map(player) },
      retiredPlayers: [{ playerId: "a02", player: player("a02"), retiredCalendarYear: 2027, ageAtRetirement: 38 }],
    },
  };
  const hall = createTieredHall(repo, { nations: [] } as never, async () => undefined);
  const saved = (withToday: boolean) => (withToday
    ? { worldStateVersion: PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION, opening, progress: { tierCompletions: [[today], [], []], internationalCompletions: [], digests: [], keepRecords: [{ fixtureId: "n1", keepsArchive: true }] } } : opening) as unknown as TieredCareerSaveState;
  return { reads, read: (withToday = false, names = new Map<string, string>()) => hall.read("save", saved(withToday), opening as never, names, () => undefined) };
}

describe("the three-tier Hall of Fame's reader", () => {
  it("names everyone it can, says where they are now, and leaves those out of the game off today's list", async () => {
    const { read } = career(), view = await read(false, new Map([["a04", "Shown Name"]])), board = view.club.boards.BATTING;
    expect(board.greatestEver.map((p) => p.playerId)).toEqual(["a01", "a02", "a03", "a04"]);
    expect(board.greatestNow.map((p) => p.playerId)).toEqual(["a01"]);
    expect(view.people["a01"]).toEqual({ name: "Name a01", role: "BATTER", now: "Plays for Club A.", gone: null, hasPage: true, own: true });
    expect(view.people["a02"]).toMatchObject({ now: "Retired after the 2027 season, aged 38.", gone: "RETIRED", hasPage: false });
    expect(view.people["a03"]).toMatchObject({ name: "Name a03", now: "No longer in the game.", gone: "LEFT", hasPage: false });
    expect(view.people["a04"]!.name).toBe("Shown Name");
    expect(view.people["b11"]).toMatchObject({ now: "Without a club.", gone: null, hasPage: false });
    expect(view.club.matchesWithoutFielding).toBe(0);
  });

  it("rates a V27 career with the factors measured for it, and every earlier career as before", async () => {
    expect(pavilionTierFactors(PERSISTENT_WORLD_STATE_V27_VERSION)).toBe(PAVILION_TIER_FACTORS_V2);
    expect(pavilionTierFactors(PERSISTENT_WORLD_STATE_V26_VERSION)).toBe(PAVILION_TIER_FACTORS_V1);
    expect(pavilionTierFactors("LC_PERSISTENT_WORLD_STATE_V19_WASHOUTS")).toBe(PAVILION_TIER_FACTORS_V1);
    expect(PAVILION_TIER_FACTORS_V1.club["tier-2"]!.factors).toEqual({ BATTING: 1000, BOWLING: 900, FIELDING: 950, KEEPING: 1000 });
    expect(PAVILION_TIER_FACTORS_V2.club["tier-2"]!.factors).toEqual({ BATTING: 920, BOWLING: 860, FIELDING: 910, KEEPING: 1000 });
    // The same matches: a lower first-season average makes the same innings worth more in a V27 career.
    const peak = async (version: string) => (await career(null, version).read()).club.boards.BATTING.greatestEver[0]!.peak!.rating;
    expect(await peak(PERSISTENT_WORLD_STATE_V27_VERSION)).toBeGreaterThan(await peak(PERSISTENT_WORLD_STATE_V26_VERSION));
  });

  it("reads a finished season once and then only the new match day, and skips a washed-out match", async () => {
    const { read, reads } = career();
    await read();
    expect(reads).toHaveLength(45);
    expect(reads).not.toContain("wet");
    await read(true);
    expect(reads.slice(45)).toEqual(["n1"]);
    const again = await read(true);
    expect(reads).toHaveLength(46);
    expect(again.club.boards.FIELDING.greatestEver[0]).toMatchObject({ playerId: "b02", appearances: 45, figures: { catches: 45 } });
    expect(again).toEqual(await career().read(true));
  });

  it("goes on when a match cannot be read, and says so", async () => {
    const view = await career("m3").read();
    expect(view.club.matchesWithoutFielding).toBe(1);
    expect(view.club.boards.BATTING.greatestEver[0]!.appearances).toBe(44);
    expect(view.club.boards.FIELDING.greatestEver.find((p) => p.playerId === "b02")!.figures.catches).toBe(43);
  });
});
