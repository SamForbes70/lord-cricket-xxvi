import {
  INTERNATIONAL_T20_CALENDAR_VERSION, InternationalT20CalendarCoreSchema, InternationalT20CalendarSchema,
  type InternationalFixture, type InternationalT20Calendar, type NationId, type NationPack,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import { addCalendarDays, firstHalfPairings } from "./season-scheduler.js";

/**
 * Plan step 5, stage 3 part A: the season's international calendar, `LC_INTERNATIONAL_T20_CALENDAR_V1`
 * (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, sections 6.1 and 6.2).
 *
 * - Pairings: the circle method over the eight nations (`firstHalfPairings`, the scheduler's own seven-round circle),
 *   advancing one step each window: window w of season s uses step ((s - 1) x 2 + (w - 1)) mod 7.
 * - Hosts: the circle gives each pair an orientation (it alternates by step); the first-named nation hosts in odd
 *   seasons and the second in even seasons, so the host of a pairing alternates by season.
 * - Venues: match n of a series is at the home ground of the host nation's n-th club in team id order.
 * - Dates: the competition's window offsets (days 13, 14, 16 and 28, 29, 31), days with no club fixture.
 * - Seeds: the season seed, window, series and match number through the state hasher.
 * - Ordinals follow the order of play: window, then match day, then series.
 */
const hasher = createStateHasher();
const COMPETITION = T20_TIERED_LEAGUE_COMPETITION;

function assertCalendar(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`INVALID_INTERNATIONAL_CALENDAR: ${code}`);
}

const NATION_IDS = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"] as const;

export type InternationalCalendarRequest = Readonly<{
  seasonId: string;
  gameId: string;
  seasonNumber: number;
  seasonSeed: string;
  startDate: string;
  nationPack: NationPack;
}>;

/** The circle step a window uses. */
export function internationalPairingStep(seasonNumber: number, windowIndex: 1 | 2): number {
  return ((seasonNumber - 1) * 2 + (windowIndex - 1)) % 7;
}

/** A nation's clubs, in team id order (club home nations never change). */
export function nationClubTeamIds(nationPack: NationPack, nationId: NationId): string[] {
  return Object.keys(nationPack.clubHomeNation).filter((teamId) => nationPack.clubHomeNation[teamId] === nationId)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function calendarCore(request: InternationalCalendarRequest) {
  assertCalendar(Number.isInteger(request.seasonNumber) && request.seasonNumber >= 1, "SEASON_NUMBER");
  assertCalendar(hasher.hash(request.nationPack) === TIERED_WORLD_PINS.nationPackCanonicalSha256, "UNTRUSTED_NATION_PACK");
  const seasonSeedHash = hasher.hash({ seasonSeed: request.seasonSeed });
  const key = hasher.hash({
    calendarVersion: INTERNATIONAL_T20_CALENDAR_VERSION, seasonId: request.seasonId, gameId: request.gameId,
    seasonNumber: request.seasonNumber, startDate: request.startDate, nationPackCanonicalSha256: TIERED_WORLD_PINS.nationPackCanonicalSha256,
    seasonSeedHash,
  }).slice(0, 16);
  const rounds = firstHalfPairings(NATION_IDS);
  const fixtures: InternationalFixture[] = [];
  const windows = COMPETITION.internationals.windows.map((rule) => {
    const windowIndex = rule.windowIndex;
    const pairingStep = internationalPairingStep(request.seasonNumber, windowIndex);
    const matchDates = rule.matchDayOffsets.map((offset) => addCalendarDays(request.startDate, offset)) as [string, string, string];
    const series = rounds[pairingStep]!.map(([first, second], pairIndex) => {
      const seriesIndex = pairIndex + 1;
      const [hostNationId, awayNationId] = (request.seasonNumber % 2 === 1 ? [first, second] : [second, first]) as [NationId, NationId];
      const hostClubs = nationClubTeamIds(request.nationPack, hostNationId);
      assertCalendar(hostClubs.length === 3, `HOST_NEEDS_THREE_CLUBS:${hostNationId}`);
      const seriesId = `is-${key}-w${windowIndex}-s${seriesIndex}`;
      const fixtureIds = [1, 2, 3].map((matchNumber) => `ix-${key}-w${windowIndex}-s${seriesIndex}-m${matchNumber}`);
      return { seriesId, windowIndex, seriesIndex, hostNationId, awayNationId, fixtureIds, hostClubs };
    });
    for (let matchNumber = 1; matchNumber <= 3; matchNumber += 1) {
      for (const s of series) {
        const hostClubTeamId = s.hostClubs[matchNumber - 1]!;
        const internationalFixtureId = s.fixtureIds[matchNumber - 1]!;
        fixtures.push({
          internationalFixtureId,
          matchId: `im-${key}-w${windowIndex}-s${s.seriesIndex}-m${matchNumber}`,
          ordinal: fixtures.length,
          windowIndex, seriesIndex: s.seriesIndex, matchNumber,
          matchDate: matchDates[matchNumber - 1]!,
          hostNationId: s.hostNationId, awayNationId: s.awayNationId,
          hostClubTeamId, groundId: COMPETITION.homeGroundIds[hostClubTeamId]!,
          matchSeed: hasher.hash({
            calendarVersion: INTERNATIONAL_T20_CALENDAR_VERSION, seasonSeed: request.seasonSeed,
            windowIndex, seriesIndex: s.seriesIndex, matchNumber, internationalFixtureId,
          }),
          status: "SCHEDULED",
        });
      }
    }
    return {
      windowIndex, pairingStep,
      namingDate: addCalendarDays(request.startDate, rule.namingDayOffset),
      unavailableFromDate: addCalendarDays(request.startDate, rule.unavailableFromDayOffset),
      unavailableToDate: addCalendarDays(request.startDate, rule.unavailableToDayOffset),
      clubRoundsMissed: rule.clubRoundsMissed, returnRound: rule.returnRound, matchDates,
      series: series.map(({ hostClubs, ...rest }) => { void hostClubs; return rest; }),
    };
  });
  return InternationalT20CalendarCoreSchema.parse({
    calendarVersion: INTERNATIONAL_T20_CALENDAR_VERSION, seasonId: request.seasonId, gameId: request.gameId,
    seasonNumber: request.seasonNumber, competitionId: COMPETITION.competitionId,
    nationPackId: TIERED_WORLD_PINS.nationPackId, nationPackCanonicalSha256: TIERED_WORLD_PINS.nationPackCanonicalSha256,
    seasonSeedHash, startDate: request.startDate, windows, fixtures,
  });
}

/** Builds and checks the season's international calendar. */
export function generateInternationalCalendar(request: InternationalCalendarRequest): InternationalT20Calendar {
  const core = calendarCore(request);
  return validateInternationalCalendar({ ...core, calendarSha256: hasher.hash(core) }, request.nationPack);
}

/**
 * Checks the calendar's hash and rules: 24 matches, 12 a window, four three-match series, every nation in exactly one
 * series a window, the window dates from the competition, venues at the host nation's clubs, ids unique.
 */
export function validateInternationalCalendar(input: unknown, nationPack: NationPack): InternationalT20Calendar {
  const calendar = InternationalT20CalendarSchema.parse(input);
  const { calendarSha256, ...coreInput } = calendar;
  assertCalendar(hasher.hash(InternationalT20CalendarCoreSchema.parse(coreInput)) === calendarSha256, "CALENDAR_HASH_MISMATCH");
  const ids = calendar.fixtures.flatMap((f) => [f.internationalFixtureId, f.matchId]);
  assertCalendar(new Set(ids).size === ids.length, "DUPLICATE_FIXTURE_ID");
  calendar.fixtures.forEach((f, index) => assertCalendar(f.ordinal === index, "ORDINAL_SEQUENCE"));
  calendar.windows.forEach((intlWindow, w) => {
    const rule = COMPETITION.internationals.windows[w]!;
    assertCalendar(intlWindow.windowIndex === rule.windowIndex, "WINDOW_ORDER");
    assertCalendar(intlWindow.namingDate === addCalendarDays(calendar.startDate, rule.namingDayOffset) &&
      intlWindow.unavailableFromDate === addCalendarDays(calendar.startDate, rule.unavailableFromDayOffset) &&
      intlWindow.unavailableToDate === addCalendarDays(calendar.startDate, rule.unavailableToDayOffset), "WINDOW_DATES");
    const nations = intlWindow.series.flatMap((s) => [s.hostNationId, s.awayNationId]);
    assertCalendar(new Set(nations).size === 8, "NATION_PLAYS_TWICE_IN_WINDOW");
    const windowFixtures = calendar.fixtures.filter((f) => f.windowIndex === intlWindow.windowIndex);
    assertCalendar(windowFixtures.length === 12, "WINDOW_MATCH_COUNT");
    for (const s of intlWindow.series) {
      const seriesFixtures = windowFixtures.filter((f) => f.seriesIndex === s.seriesIndex);
      assertCalendar(JSON.stringify(seriesFixtures.map((f) => f.internationalFixtureId).sort()) === JSON.stringify([...s.fixtureIds].sort()), "SERIES_FIXTURES");
      const hostClubs = nationClubTeamIds(nationPack, s.hostNationId);
      for (const f of seriesFixtures) {
        assertCalendar(f.hostNationId === s.hostNationId && f.awayNationId === s.awayNationId, "SERIES_NATIONS");
        assertCalendar(f.matchDate === intlWindow.matchDates[f.matchNumber - 1], "MATCH_DATE");
        assertCalendar(f.hostClubTeamId === hostClubs[f.matchNumber - 1] && f.groundId === COMPETITION.homeGroundIds[f.hostClubTeamId], "VENUE");
      }
    }
  });
  return calendar;
}
