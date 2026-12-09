/**
 * Plan step 5, stage 3 part A: the parts of a multi-tier season, each on its own (docs/pavilion/step5/STAGE3A_SEASON_SIMULATION.md).
 * The full 192-match season is in tiered-season-run.test.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { T20SeasonMatchCompletionSchema, type SeasonTeamTableRow } from "@lcxxvi/contracts";
import {
  InternationalCallUpEntrySchema, InternationalCallUpsSchema, InternationalT20CalendarSchema, T20InternationalMatchCompletionSchema,
  T20TierMatchCompletionSchema, TieredCareerDayStateSchema, TierSeasonScheduleSchema,
} from "@lcxxvi/contracts/tiered";
import { DEFAULT_CAREER_AVAILABILITY_PACK } from "@lcxxvi/data";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import { deriveCareerMatchDigest, type AnyCareerMatchEventArchive } from "@lcxxvi/projections";
import { addCalendarDays, buildLifecycleRosterPack, firstHalfPairings, selectSeasonXIV2 } from "@lcxxvi/simulation";
import {
  advanceTieredCareerDay, buildInternationalRosterPack, createTieredCareerDayState, DEFAULT_TIERED_GAMEPLAY_MODEL, emptyInternationalCallUps,
  generateInternationalCalendar, generateTieredSeasonSchedules, generateTierSeasonSchedule, keepsInternationalArchive, keepsTierFixtureArchive,
  matchDigestFromSession, nameWindowSquads, seasonEnd, simulateInternational, simulateTierFixture, unavailablePlayerIds,
  validateInternationalCallUps, validateTierSeasonSchedule, verifyTieredWorldBytes, withNamedWindow,
} from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as [string[], string[], string[]];
const BASE = { seasonId: "world-t-s001", gameId: "career-t-game-s001", seasonSeed: "stage3a-components", startDate: "2027-03-01" };
const pack = buildLifecycleRosterPack(world, "world-t", 1, 0);
const isBowlingCapable = (p: { role: string; bowlingStyle: unknown }) => p.bowlingStyle !== null && (p.role === "BOWLER" || p.role === "ALLROUNDER");

describe("tier schedules", () => {
  const schedules = generateTieredSeasonSchedules({ ...BASE, tiers: TIERS });

  it("are three valid stage 2 schedules on the shared circle algorithm, on the same 14 match days", () => {
    schedules.forEach((schedule, i) => {
      expect(TierSeasonScheduleSchema.parse(schedule)).toEqual(schedule);
      expect(schedule.tierId).toBe(`tier-${i + 1}`);
      expect(schedule.fixtures).toHaveLength(56);
      expect(validateTierSeasonSchedule(schedule)).toEqual(schedule);
      // The pairings are exactly CIRCLE_REVERSE_VENUES_V1 over the tier's clubs.
      const first = firstHalfPairings([...TIERS[i]!].sort());
      const expected = [...first, ...first.map((round) => round.map(([h, a]) => [a, h]))].flat();
      expect(schedule.fixtures.map((f) => [f.homeTeamId, f.awayTeamId])).toEqual(expected);
    });
    expect(schedules[0].rounds.map((r) => r.matchDayDate)).toEqual(Array.from({ length: 14 }, (_, r) => addCalendarDays("2027-03-01", 3 * r)));
    for (const s of schedules) expect(s.rounds.map((r) => r.matchDayDate)).toEqual(schedules[0].rounds.map((r) => r.matchDayDate));
  });

  it("have fixture and match ids unique across tiers, and independent seeds per tier", () => {
    const ids = schedules.flatMap((s) => s.fixtures.flatMap((f) => [f.fixtureId, f.matchId]));
    expect(new Set(ids).size).toBe(336);
    const seeds = schedules.flatMap((s) => s.fixtures.map((f) => f.matchSeed));
    expect(new Set(seeds).size).toBe(168);
    expect(schedules[0].fixtures[0]!.fixtureId).toMatch(/-t1-r01-m01$/);
    expect(schedules[2].fixtures[55]!.fixtureId).toMatch(/-t3-r14-m04$/);
  });

  it("are repeatable, and refuse a tampered schedule or a bad tier split", () => {
    const again = generateTierSeasonSchedule({ ...BASE, tierId: "tier-2", teamIds: [...TIERS[1]].reverse() });
    expect(again).toEqual(schedules[1]);
    const other = generateTierSeasonSchedule({ ...BASE, seasonSeed: "other", tierId: "tier-2", teamIds: TIERS[1] });
    expect(other.fixtures[0]!.matchSeed).not.toBe(schedules[1].fixtures[0]!.matchSeed);
    const tampered = structuredClone(schedules[0]);
    tampered.fixtures[0]!.groundId = "ground-24";
    expect(() => validateTierSeasonSchedule(tampered)).toThrow(/SCHEDULE_HASH_MISMATCH/);
    expect(() => generateTieredSeasonSchedules({ ...BASE, tiers: [TIERS[0], TIERS[0], TIERS[2]] })).toThrow(/TIERS_MUST_PARTITION_24_CLUBS/);
    expect(() => generateTierSeasonSchedule({ ...BASE, tierId: "tier-1", teamIds: TIERS[0].slice(0, 7) })).toThrow(/TIER_NEEDS_EIGHT_DISTINCT_CLUBS/);
  });
});

describe("international calendar", () => {
  const calendar = generateInternationalCalendar({ ...BASE, seasonNumber: 1, nationPack });

  it("has two windows of four three-match series on days with no club fixture", () => {
    expect(InternationalT20CalendarSchema.parse(calendar)).toEqual(calendar);
    expect(calendar.fixtures).toHaveLength(24);
    const clubDays = new Set(Array.from({ length: 14 }, (_, r) => addCalendarDays("2027-03-01", 3 * r)));
    expect(calendar.fixtures.every((f) => !clubDays.has(f.matchDate))).toBe(true);
    expect([...new Set(calendar.fixtures.map((f) => f.matchDate))]).toEqual(["2027-03-14", "2027-03-15", "2027-03-17", "2027-03-29", "2027-03-30", "2027-04-01"]);
    expect(calendar.windows.map((w) => [w.namingDate, w.unavailableFromDate, w.unavailableToDate, w.clubRoundsMissed, w.returnRound]))
      .toEqual([["2027-03-10", "2027-03-13", "2027-03-17", [5, 6], 7], ["2027-03-25", "2027-03-28", "2027-04-01", [10, 11], 12]]);
    for (const window of calendar.windows) {
      expect(window.series).toHaveLength(4);
      expect(new Set(window.series.flatMap((s) => [s.hostNationId, s.awayNationId])).size).toBe(8);
    }
    expect(new Set(calendar.fixtures.flatMap((f) => [f.internationalFixtureId, f.matchId])).size).toBe(48);
  });

  it("plays each series at the host nation's three clubs in team id order", () => {
    for (const f of calendar.fixtures) {
      const clubs = Object.keys(nationPack.clubHomeNation).filter((t) => nationPack.clubHomeNation[t] === f.hostNationId).sort();
      expect(f.hostClubTeamId).toBe(clubs[f.matchNumber - 1]);
      expect(f.groundId).toBe(T20_TIERED_LEAGUE_COMPETITION.homeGroundIds[f.hostClubTeamId]);
    }
  });

  it("advances the circle one step a window and alternates hosts by season", () => {
    const steps = [1, 2, 3, 4].flatMap((season) => generateInternationalCalendar({ ...BASE, seasonNumber: season, nationPack }).windows.map((w) => w.pairingStep));
    expect(steps).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
    // Season 8 window 1 returns to step 0 in an even season: the same pairs with the other nation hosting.
    const eight = generateInternationalCalendar({ ...BASE, seasonNumber: 8, nationPack });
    expect(eight.windows[0].series.map((s) => [s.awayNationId, s.hostNationId])).toEqual(calendar.windows[0].series.map((s) => [s.hostNationId, s.awayNationId]));
  });
});

/** A condition view on the naming day with every player fresh. */
const freshOn = (date: string) => ({
  currentDate: date,
  playerConditions: world.players.map((p) => ({ playerId: p.playerId, fatigueBp: 0, lastUpdatedDate: date })),
  playerReadiness: world.players.map((p) => ({ playerId: p.playerId, batting: 0, bowling: 0, fielding: 0, lastUpdatedDate: date })),
});

describe("call-ups and club protection", () => {
  const calendar = generateInternationalCalendar({ ...BASE, seasonNumber: 1, nationPack });
  const named = nameWindowSquads({ world, nationPack, calendar, windowIndex: 1, careerState: freshOn(calendar.windows[0].namingDate) });
  const byId = new Map(world.players.map((p) => [p.playerId, p]));

  it("names a squad of 11 to 13 for every nation, in nation id order, by policy V2 plus a keeper and a bowler", () => {
    expect(named.squads.map((s) => s.nationId)).toEqual(["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"]);
    for (const squad of named.squads) {
      expect(squad.playerIds.length).toBeGreaterThanOrEqual(11);
      expect(squad.playerIds.length).toBeLessThanOrEqual(13);
      expect(squad.playerIds.every((id) => nationPack.nationality[id] === squad.nationId)).toBe(true);
      if (squad.keeperCoverId) expect(byId.get(squad.keeperCoverId)!.role).toBe("KEEPER");
      if (squad.bowlerCoverId) expect(isBowlingCapable(byId.get(squad.bowlerCoverId)!)).toBe(true);
      // A nation with no player passed over in its eleven gets exactly policy V2's eleven from its whole pool.
      if (!named.protectionHits.some((h) => h.nationId === squad.nationId && h.stage === "ELEVEN")) {
        const pool = world.players.filter((p) => nationPack.nationality[p.playerId] === squad.nationId)
          .map((player) => ({ player, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } }));
        expect(squad.playerIds.slice(0, 11)).toEqual(selectSeasonXIV2(squad.nationId, pool).playerIds);
      }
    }
    for (const entry of named.entries) {
      expect(InternationalCallUpEntrySchema.parse(entry)).toEqual(entry);
      expect(entry.startDate <= entry.endDate).toBe(true);
    }
    expect(named.entries[0]!.reason).toMatch(/^On international duty \(Aldmoor\), back for round 7$/);
  });

  it("leaves every club at least 14 available players, a keeper and six who can bowl", () => {
    for (const team of world.teams) {
      const called = new Set(named.entries.filter((e) => e.clubTeamId === team.teamId).map((e) => e.playerId));
      const left = team.squadIds.filter((id) => !called.has(id)).map((id) => byId.get(id)!);
      expect(left.length).toBeGreaterThanOrEqual(14);
      expect(left.some((p) => p.role === "KEEPER")).toBe(true);
      expect(left.filter(isBowlingCapable).length).toBeGreaterThanOrEqual(6);
    }
    expect(named.protectionHits.length).toBeGreaterThan(0);
    for (const hit of named.protectionHits) expect(named.entries.some((e) => e.playerId === hit.playerId)).toBe(false);
  });

  it("passes over players a club cannot spare, and fails a nation that cannot name a legal side", () => {
    // Make team-18 short: four of its players unavailable all window, so it has 16 and can spare only two.
    const team18 = world.teams.find((t) => t.teamId === "team-18")!;
    const window = calendar.windows[0];
    const out = team18.squadIds.filter((id) => byId.get(id)!.role !== "KEEPER").slice(0, 4)
      .map((playerId) => ({ playerId, startDate: window.unavailableFromDate, endDate: window.unavailableToDate, reason: "Injured", source: "MANUAL_FIXTURE_PACK" as const }));
    const short = nameWindowSquads({ world, nationPack, calendar, windowIndex: 1, careerState: freshOn(window.namingDate), manualEntries: out });
    const called = short.entries.filter((e) => e.clubTeamId === "team-18").length;
    expect(16 - called).toBeGreaterThanOrEqual(14);
    // Every keeper of nation-01 unavailable on the naming day: no legal side, an invariant break.
    const keepers = world.players.filter((p) => nationPack.nationality[p.playerId] === "nation-01" && p.role === "KEEPER")
      .map((p) => ({ playerId: p.playerId, startDate: window.namingDate, endDate: window.namingDate, reason: "Injured", source: "MANUAL_FIXTURE_PACK" as const }));
    expect(() => nameWindowSquads({ world, nationPack, calendar, windowIndex: 1, careerState: freshOn(window.namingDate), manualEntries: keepers })).toThrow(/INTERNATIONAL_SQUAD_BELOW_MINIMUM:nation-01/);
    expect(() => nameWindowSquads({ world, nationPack, calendar, windowIndex: 1, careerState: freshOn("2027-03-09") })).toThrow(/SQUADS_NAMED_ON_NAMING_DAY_ONLY/);
  });

  it("records the call-ups by window, and reads them with the manual list without changing the availability pack", () => {
    const record = withNamedWindow(emptyInternationalCallUps(BASE.seasonId, calendar), named);
    expect(InternationalCallUpsSchema.parse(record)).toEqual(record);
    expect(validateInternationalCallUps(record, calendar)).toEqual(record);
    expect(() => withNamedWindow(record, named)).toThrow(/WINDOW_ORDER/);
    const id = named.entries[0]!.playerId;
    expect(unavailablePlayerIds("2027-03-12", record.entries).has(id)).toBe(false);
    expect(unavailablePlayerIds("2027-03-13", record.entries).has(id)).toBe(true);
    expect(unavailablePlayerIds("2027-03-16", record.entries).has(id)).toBe(true);
    expect(unavailablePlayerIds("2027-03-18", record.entries).has(id)).toBe(false);
    const manual = [{ playerId: "p001", startDate: "2027-03-01", endDate: "2027-03-01", reason: "Ill", source: "MANUAL_FIXTURE_PACK" as const }];
    expect([...unavailablePlayerIds("2027-03-13", manual, record.entries)].length).toBe(named.entries.length);
    expect([...unavailablePlayerIds("2027-03-01", manual, record.entries)]).toEqual(["p001"]);
    expect(DEFAULT_CAREER_AVAILABILITY_PACK.worldPackId).toBe("fictional-eight-01");
    expect(DEFAULT_CAREER_AVAILABILITY_PACK.entries).toEqual([]);
  });
});

describe("matches, condition and digests", () => {
  const schedules = generateTieredSeasonSchedules({ ...BASE, tiers: TIERS });
  const calendar = generateInternationalCalendar({ ...BASE, seasonNumber: 1, nationPack });

  it("plays a tier fixture as a policy V2 career fixture, applies its fatigue and writes its digest as projections would", () => {
    let state = createTieredCareerDayState({ careerId: "career-t", pack, schedules, calendar });
    expect(TieredCareerDayStateSchema.parse(state)).toEqual(state);
    const fixture = schedules[2].fixtures[0]!;
    const played = simulateTierFixture({ pack, model: DEFAULT_TIERED_GAMEPLAY_MODEL, schedule: schedules[2], tierId: "tier-3", fixture, careerState: state, manualEntries: [], callUpEntries: [] });
    expect(T20TierMatchCompletionSchema.parse(played.completion)).toEqual(played.completion);
    expect(played.session.setup.versions.model).toBe("calibrated-t20-03");
    expect(played.careerState.appliedMatchConditions).toHaveLength(1);
    expect(played.careerState.playerConditions.some((c) => c.fatigueBp > 0)).toBe(true);
    const { tierId, ...shared } = played.completion;
    expect(tierId).toBe("tier-3");
    const completion = T20SeasonMatchCompletionSchema.parse({ ...shared, completionVersion: "LC_T20_SEASON_MATCH_COMPLETION_V1" });
    const archive = { fixtureId: fixture.fixtureId, events: played.session.events, preparation: { selection: { groundId: fixture.groundId } } } as unknown as AnyCareerMatchEventArchive;
    expect(played.digest).toEqual(deriveCareerMatchDigest(archive, completion));
    // A called-up player never plays for his club in the window.
    const called = played.completion.selectedTeams[0].playerIds[0]!;
    state = played.careerState;
    const second = schedules[2].fixtures[1]!;
    const entry = { playerId: called, startDate: second.matchDayDate, endDate: second.matchDayDate, reason: "x", source: "INTERNATIONAL_CALL_UP" as const, nationId: "nation-01" as const, clubTeamId: fixture.homeTeamId, windowIndex: 1 as const };
    const replay = simulateTierFixture({ pack, model: DEFAULT_TIERED_GAMEPLAY_MODEL, schedule: schedules[2], tierId: "tier-3", fixture: second, careerState: state, manualEntries: [], callUpEntries: [entry] });
    expect(replay.completion.selectedTeams.flatMap((t) => t.playerIds)).not.toContain(called);
  });

  it("plays an international on the window's national pack and applies its fatigue to the players' season condition", () => {
    let state = createTieredCareerDayState({ careerId: "career-t", pack, schedules, calendar });
    const named = nameWindowSquads({ world: pack.world, nationPack, calendar, windowIndex: 1, careerState: freshOn(calendar.windows[0].namingDate) });
    const intlPack = buildInternationalRosterPack({ seasonPack: pack, nationPack, squads: named.squads, gameId: BASE.gameId, windowIndex: 1 });
    expect(intlPack.world.teams.map((t) => t.teamId)).toEqual(named.squads.map((s) => s.nationId));
    // Player records reach the match unchanged.
    for (const p of intlPack.world.players) expect(p.skills).toEqual(pack.world.players.find((q) => q.playerId === p.playerId)!.skills);
    const fixture = calendar.fixtures[0]!;
    while (state.currentDate < fixture.matchDate) state = advanceTieredCareerDay(state);
    const played = simulateInternational({ internationalPack: intlPack, model: DEFAULT_TIERED_GAMEPLAY_MODEL, calendar, fixture, careerState: state, manualEntries: [], gameId: BASE.gameId });
    expect(T20InternationalMatchCompletionSchema.parse(played.completion)).toEqual(played.completion);
    expect(played.completion.selectedTeams.map((t) => t.teamId)).toEqual([fixture.hostNationId, fixture.awayNationId]);
    const tired = played.careerState.playerConditions.filter((c) => c.fatigueBp > 0).map((c) => c.playerId);
    expect(tired.length).toBeGreaterThan(0);
    expect(tired.every((id) => played.completion.selectedTeams.some((t) => t.playerIds.includes(id)))).toBe(true);
    expect(played.digest.fixtureId).toBe(fixture.internationalFixtureId);
    expect(matchDigestFromSession(fixture.internationalFixtureId, played.session, played.completion.selectedTeams)).toEqual(played.digest);
  });

  it("classifies the archive keep rule from facts fixed before the match", () => {
    expect(keepsTierFixtureArchive("tier-3", "tier-3")).toBe(true);
    expect(keepsTierFixtureArchive("tier-2", "tier-3")).toBe(false);
    expect(keepsTierFixtureArchive("tier-1", null)).toBe(false);
    const entries = [{ playerId: "p400", startDate: "2027-03-13", endDate: "2027-03-17", reason: "x", source: "INTERNATIONAL_CALL_UP" as const, nationId: "nation-03" as const, clubTeamId: "team-20", windowIndex: 1 as const }];
    expect(keepsInternationalArchive({ windowIndex: 1, hostNationId: "nation-03", awayNationId: "nation-05" }, entries, "team-20")).toBe(true);
    expect(keepsInternationalArchive({ windowIndex: 2, hostNationId: "nation-03", awayNationId: "nation-05" }, entries, "team-20")).toBe(false);
    expect(keepsInternationalArchive({ windowIndex: 1, hostNationId: "nation-02", awayNationId: "nation-05" }, entries, "team-20")).toBe(false);
    expect(keepsInternationalArchive({ windowIndex: 1, hostNationId: "nation-03", awayNationId: "nation-05" }, entries, null)).toBe(false);
  });
});

describe("season end", () => {
  const row = (teamId: string, rank: number): SeasonTeamTableRow => ({ rank, teamId, played: 14, wins: 0, losses: 0, ties: 0, noResults: 0, points: 0, runsFor: 0, ballsFor: 0, runsAgainst: 0, ballsAgainst: 0, nrrNumerator: 0, nrrDenominator: null, nrrX1000: null, headToHeadPoints: 0 });
  const table = (ids: readonly string[]) => ids.map((id, i) => row(id, i + 1));

  it("moves exactly two up and two down at each boundary, crowns the tier 1 winner and partitions the next season", () => {
    const t1 = ["team-03", "team-01", "team-02", "team-04", "team-05", "team-06", "team-08", "team-07"];
    const t2 = ["team-12", "team-09", "team-10", "team-11", "team-13", "team-14", "team-15", "team-16"];
    const t3 = ["team-24", "team-17", "team-18", "team-19", "team-20", "team-21", "team-22", "team-23"];
    const end = seasonEnd([table(t1), table(t2), table(t3)]);
    expect(end.championTeamId).toBe("team-03");
    expect(end.tierWinners).toEqual(["team-03", "team-12", "team-24"]);
    const moved = (from: string, to: string) => end.movements.filter((m) => m.fromTierId === from && m.toTierId === to).map((m) => m.teamId);
    expect(moved("tier-1", "tier-2")).toEqual(["team-08", "team-07"]);
    expect(moved("tier-2", "tier-1")).toEqual(["team-12", "team-09"]);
    expect(moved("tier-2", "tier-3")).toEqual(["team-15", "team-16"]);
    expect(moved("tier-3", "tier-2")).toEqual(["team-24", "team-17"]);
    expect(end.movements).toHaveLength(8);
    expect(end.nextTiers).toEqual([
      ["team-01", "team-02", "team-03", "team-04", "team-05", "team-06", "team-09", "team-12"],
      ["team-07", "team-08", "team-10", "team-11", "team-13", "team-14", "team-17", "team-24"],
      ["team-15", "team-16", "team-18", "team-19", "team-20", "team-21", "team-22", "team-23"],
    ]);
    expect(() => seasonEnd([table(t1).slice(0, 7), table(t2), table(t3)])).toThrow(/TIER_1_NOT_COMPLETE/);
  });
});
