/**
 * Plan step 5, stage 2: one valid sample of every new tiered-world schema, built from the committed packs, the data
 * constants and records an eight-team career really produced (tests/fixtures/rollout-careers and tests/fixtures/season),
 * re-labelled for the tiered competition. Hashes in these samples are well formed but not recomputed: the schemas check
 * shape only, and stage 3 builds the seals.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_SQUAD_ECONOMY_MODEL_V1 } from "@lcxxvi/data/tiered";

const ROOT = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT));
const json = (path: string) => JSON.parse(read(path).toString("utf8"));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const clone = <T>(value: T): T => structuredClone(value);
/** A copy of `record` without `keys`. */
export function omit<T extends object>(record: T, ...keys: string[]): Any {
  const copy: Any = structuredClone(record);
  for (const key of keys) delete copy[key];
  return copy;
}

/** The first entry of `name` in a stored (uncompressed) zip whose entries are each gzip-compressed. */
function zipEntry(path: string, name: string): Buffer {
  const bytes = read(path);
  let at = 0;
  while (bytes.readUInt32LE(at) === 0x04034b50) {
    const size = bytes.readUInt32LE(at + 18);
    const nameLength = bytes.readUInt16LE(at + 26);
    const extraLength = bytes.readUInt16LE(at + 28);
    const entryName = bytes.subarray(at + 30, at + 30 + nameLength).toString("utf8");
    const start = at + 30 + nameLength + extraLength;
    if (entryName === name) return bytes.subarray(start, start + size);
    at = start + size;
  }
  throw new Error(`zip entry missing: ${name}`);
}

export const H = (n: number) => n.toString(16).padStart(2, "0").repeat(32);
const ids = (label: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${label}${String(from + i).padStart(2, "0")}`);
const TEAM_IDS = ids("team-", 1, 24);
const NATION_IDS = ids("nation-", 1, 8);

const checkpoint: Any = JSON.parse(gunzipSync(read("tests/fixtures/rollout-careers/career-v6-mid-season.checkpoint.json.gz")).toString("utf8"));
const v1Season: Any = json("tests/fixtures/season/persistence-active-state.json");
const v7Export = "tests/fixtures/rollout-careers/career-v6-mid-season.lcxxvi";
const exportManifest: Any = JSON.parse(zipEntry(v7Export, "manifest.json").toString("utf8"));
const lifecycleArchive: Any = JSON.parse(gunzipSync(zipEntry(v7Export, "match-events.ndjson.gz")).toString("utf8").split("\n")[0]!);

export const worldManifest: Any = json("packages/data/worlds/fictional-tiers-24-01.manifest.json");
export const nationPack: Any = json("packages/data/worlds/fictional-nations-08-01.json");
export const competition: Any = clone(T20_TIERED_LEAGUE_COMPETITION);
export const economyModel: Any = clone(TIERED_SQUAD_ECONOMY_MODEL_V1);

const season = checkpoint.currentSeason;
const completion = season.completedMatches[0];

export function tierSchedule(tier: 1 | 2 | 3): Any {
  const rest = clone(v1Season.schedule);
  const teamIds = TEAM_IDS.slice((tier - 1) * 8, tier * 8);
  const swap = (id: string) => (id.startsWith("team-") ? teamIds[Number(id.slice(5)) - 1]! : id.startsWith("ground-") ? `ground-${teamIds[Number(id.slice(7)) - 1]!.slice(5)}` : id);
  return {
    ...rest,
    scheduleVersion: "LC_T20_TIER_SEASON_SCHEDULE_V1",
    competitionId: "LC_T20_TIERED_LEAGUE_01",
    worldPackId: "fictional-tiers-24-01",
    worldCanonicalSha256: worldManifest.worldCanonicalSha256,
    tierId: `tier-${tier}`,
    teamIds,
    groundIds: teamIds.map((t) => `ground-${t.slice(5)}`),
    homeGroundIds: Object.fromEntries(teamIds.map((t) => [t, `ground-${t.slice(5)}`])),
    fixtures: rest.fixtures.map((f: Any) => ({ ...f, homeTeamId: swap(f.homeTeamId), awayTeamId: swap(f.awayTeamId), groundId: swap(f.groundId) })),
  };
}
export const tierScheduleCore = omit(tierSchedule(1), "scheduleSha256");

export const tierMatchCompletion: Any = { ...clone(completion), completionVersion: "LC_T20_TIER_MATCH_COMPLETION_V1", tierId: "tier-1" };

function internationalFixtures(): Any[] {
  return Array.from({ length: 24 }, (_, ordinal) => {
    const windowIndex = ordinal < 12 ? 1 : 2;
    const seriesIndex = Math.floor((ordinal % 12) / 3) + 1;
    const matchNumber = (ordinal % 3) + 1;
    const host = NATION_IDS[(seriesIndex - 1) * 2]!;
    return {
      internationalFixtureId: `s001-int-${String(ordinal + 1).padStart(2, "0")}`,
      matchId: `s001-int-match-${String(ordinal + 1).padStart(2, "0")}`,
      ordinal,
      windowIndex,
      seriesIndex,
      matchNumber,
      matchDate: windowIndex === 1 ? ["2027-04-14", "2027-04-15", "2027-04-17"][matchNumber - 1] : ["2027-04-29", "2027-04-30", "2027-05-02"][matchNumber - 1],
      hostNationId: host,
      awayNationId: NATION_IDS[(seriesIndex - 1) * 2 + 1]!,
      hostClubTeamId: "team-01",
      groundId: "ground-01",
      matchSeed: H(ordinal + 1),
      status: "SCHEDULED",
    };
  });
}
export const internationalFixture = internationalFixtures()[0];
const series = (windowIndex: 1 | 2) =>
  [1, 2, 3, 4].map((seriesIndex) => ({
    seriesId: `s001-w${windowIndex}-series-${seriesIndex}`,
    windowIndex,
    seriesIndex,
    hostNationId: NATION_IDS[(seriesIndex - 1) * 2]!,
    awayNationId: NATION_IDS[(seriesIndex - 1) * 2 + 1]!,
    fixtureIds: internationalFixtures().filter((f) => f.windowIndex === windowIndex && f.seriesIndex === seriesIndex).map((f) => f.internationalFixtureId),
  }));
export const internationalSeries = series(1)[0];
export const internationalWindow: Any = {
  windowIndex: 1, pairingStep: 0, namingDate: "2027-04-10", unavailableFromDate: "2027-04-13", unavailableToDate: "2027-04-17",
  clubRoundsMissed: [5, 6], returnRound: 7, matchDates: ["2027-04-14", "2027-04-15", "2027-04-17"], series: series(1),
};
export const calendarCore: Any = {
  calendarVersion: "LC_INTERNATIONAL_T20_CALENDAR_V1",
  seasonId: "world-tiers-s001", gameId: "world-tiers", seasonNumber: 1,
  competitionId: "LC_T20_TIERED_LEAGUE_01", nationPackId: "fictional-nations-08-01",
  nationPackCanonicalSha256: worldManifest.nationPackCanonicalSha256, seasonSeedHash: H(9), startDate: "2027-04-01",
  windows: [internationalWindow, { ...internationalWindow, windowIndex: 2, pairingStep: 1, namingDate: "2027-04-25", unavailableFromDate: "2027-04-28", unavailableToDate: "2027-05-02", clubRoundsMissed: [10, 11], returnRound: 12, matchDates: ["2027-04-29", "2027-04-30", "2027-05-02"], series: series(2) }],
  fixtures: internationalFixtures(),
};
export const calendar: Any = { ...calendarCore, calendarSha256: H(10) };

export const callUpEntry: Any = {
  playerId: "p001", startDate: "2027-04-13", endDate: "2027-04-17", reason: "International call-up: nation-01, window 1",
  source: "INTERNATIONAL_CALL_UP", nationId: "nation-01", clubTeamId: "team-01", windowIndex: 1,
};
export const callUpsCore: Any = { callUpsVersion: "LC_INTERNATIONAL_CALL_UPS_V1", seasonId: "world-tiers-s001", calendarSha256: H(10), windowsNamed: [1], entries: [callUpEntry] };
export const callUps: Any = { ...callUpsCore, callUpsSha256: H(11) };

export const internationalCompletion: Any = {
  completionVersion: "LC_T20_INTERNATIONAL_MATCH_COMPLETION_V1",
  seasonId: "world-tiers-s001", calendarSha256: H(10),
  internationalFixtureId: internationalFixture.internationalFixtureId, matchId: internationalFixture.matchId, ordinal: 0,
  windowIndex: 1, seriesIndex: 1, matchNumber: 1, matchDate: "2027-04-14", hostNationId: "nation-01", awayNationId: "nation-02",
  groundId: "ground-01", source: "OFFSCREEN", sourceCompletionSha256: H(12),
  selectedTeams: clone(completion.selectedTeams), scorecard: clone(completion.scorecard), scorecardSha256: completion.scorecardSha256,
};

export const tierProjection: Any = { ...clone(season.projection), projectionVersion: "LC_T20_TIER_SEASON_PROJECTION_V1", competitionId: "LC_T20_TIERED_LEAGUE_01", tierId: "tier-1" };

export const tieredDayState: Any = (() => {
  return { ...omit(season.careerState, "version", "scheduleSha256"), version: "LC_T20_TIERED_CAREER_DAY_V1", tierScheduleSha256s: [H(1), H(2), H(3)], calendarSha256: H(10) };
})();

export const tierBlock = (tier: 1 | 2 | 3): Any => ({
  tierId: `tier-${tier}`,
  teamIds: TEAM_IDS.slice((tier - 1) * 8, tier * 8),
  schedule: tierSchedule(tier),
  projection: { ...tierProjection, tierId: `tier-${tier}` },
  completedMatches: tier === 1 ? [tierMatchCompletion] : [],
});

export const seasonStateCore: Any = {
  seasonStateVersion: "LC_T20_TIERED_SEASON_STATE_V1",
  seasonId: "world-tiers-s001", gameId: "world-tiers", careerId: "career-tiers", controlledTeamId: "team-03",
  competitionId: "LC_T20_TIERED_LEAGUE_01", rosterPackSha256: H(13), modelId: "calibrated-t20-03", modelHash: H(14),
  tiers: [tierBlock(1), tierBlock(2), tierBlock(3)], careerState: tieredDayState, calendar, callUps,
  internationalCompletions: [internationalCompletion], revision: 6, phase: "ACTIVE",
};
export const seasonState: Any = { ...seasonStateCore, stateSha256: H(15) };

export const internationalArchiveCore: Any = (() => {
  const a = clone(lifecycleArchive);
  return {
    archiveVersion: "LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL",
    seasonId: "world-tiers-s001", calendarSha256: H(10),
    internationalFixtureId: internationalFixture.internationalFixtureId, matchId: internationalFixture.matchId,
    windowIndex: 1, seriesIndex: 1, matchNumber: 1, matchDate: "2027-04-14", hostNationId: "nation-01", awayNationId: "nation-02",
    source: "OFFSCREEN", sourceCompletionSha256: H(12), rosterPackSha256: a.rosterPackSha256,
    preparation: a.preparation, eventChain: a.eventChain, events: a.events, scorecardSha256: a.scorecardSha256,
    modelId: "calibrated-t20-03", modelHash: H(14),
  };
})();
export const internationalArchive: Any = { ...internationalArchiveCore, archiveSha256: H(16) };

// ----- Economy -----------------------------------------------------------------------------------------------------

const v1Economy = checkpoint.economy;
export const budgetV2 = (teamId: string, tier: 1 | 2 | 3): Any => ({
  budgetStateVersion: "LC_CLUB_BUDGET_STATE_V2", teamId, seasonNumber: 1,
  annualWageBudgetK: [2500, 2100, 1750][tier - 1], committedWagesK: 1665, deadCapWagesK: 0, pendingOfferReservedWagesK: 0,
  availableWageSpaceK: [835, 435, 85][tier - 1], tierId: `tier-${tier}`, tierBudgetK: [2500, 2100, 1750][tier - 1],
  cushionK: 0, cashTopUpK: 0, cashChargedK: 0, basis: "TIER",
});
export const contractV2: Any = clone(v1Economy.contracts[0]);
export const freeAgentV2: Any = clone(v1Economy.freeAgents[0]);
export const cashLedgerEntryCore: Any = {
  ledgerEntryVersion: "LC_CLUB_CASH_LEDGER_ENTRY_V1", sequence: 1, entryId: "cash-s001-0001", seasonNumber: 1, date: "2027-06-01",
  teamId: "team-01", tierId: "tier-1", type: "TITLE_BONUS", creditK: 3000, debitK: 0, balanceAfterK: 3000,
  summary: "Tier 1 title bonus", prevEntrySha256: null,
};
export const cashLedgerEntry: Any = { ...cashLedgerEntryCore, entrySha256: H(17) };
export const cashState: Any = {
  cashStateVersion: "LC_CLUB_CASH_STATE_V1",
  balances: TEAM_IDS.map((teamId) => ({ teamId, balanceK: teamId === "team-01" ? 3000 : 0 })),
  userTopUpSetting: { mode: "AS_MUCH_AS_ALLOWED" },
  ledger: [cashLedgerEntry],
};
export const economyCore: Any = {
  economyVersion: "LC_SQUAD_ECONOMY_STATE_V2", model: economyModel,
  contracts: clone(v1Economy.contracts), freeAgents: clone(v1Economy.freeAgents),
  clubBudgets: TEAM_IDS.map((t, i) => budgetV2(t, (Math.floor(i / 8) + 1) as 1 | 2 | 3)), cash: cashState,
  negotiationWindow: clone(v1Economy.negotiationWindow), ledger: clone(v1Economy.ledger),
  appliedCommandIds: clone(v1Economy.appliedCommandIds), transitions: clone(v1Economy.transitions),
};
export const economy: Any = { ...economyCore, economySha256: H(18) };

// ----- Finished season, projection and world state V8 --------------------------------------------------------------

const table = clone(season.projection.table);
export const nationsTableRow: Any = { rank: 1, nationId: "nation-01", played: 6, won: 4, lost: 2, tied: 0, noResults: 0, runsFor: 960, ballsFor: 710, runsAgainst: 900, ballsAgainst: 720, nrrX1000: 611 };
export const internationalPlayerStats: Any = { playerId: "p001", nationId: "nation-01", matches: 6, runs: 210, wickets: 0 };
export const clubFinance = (teamId: string, tier: 1 | 2 | 3): Any => ({
  teamId, tierId: `tier-${tier}`, annualWageBudgetK: [2500, 2100, 1750][tier - 1], basis: "TIER", committedWagesK: 1665,
  titleBonusK: 0, assistingFeeK: 0, cashBalanceK: 0,
});
export const completedTier = (tier: 1 | 2 | 3): Any => ({
  tierId: `tier-${tier}`, scheduleSha256: H(tier), championTeamId: table[0].teamId, runnerUpTeamId: table[1].teamId, table,
  leaders: clone(season.projection.leaders), promotedTeamIds: tier === 1 ? [] : ["team-09", "team-10"],
  relegatedTeamIds: tier === 3 ? [] : ["team-07", "team-08"],
  completedMatches: Array.from({ length: 56 }, () => tierMatchCompletion),
});
export const completedSeasonCore: Any = {
  completedSeasonVersion: "LC_COMPLETED_TIERED_SEASON_RECORD_V1", seasonNumber: 1, calendarYear: 2027,
  seasonId: "world-tiers-s001", gameId: "world-tiers", competitionId: "LC_T20_TIERED_LEAGUE_01", startDate: "2027-04-01",
  endDate: "2027-05-10", finalSeasonStateSha256: H(15), championTeamId: table[0].teamId,
  tiers: [completedTier(1), completedTier(2), completedTier(3)], players: clone(season.projection.players), calendarSha256: H(10),
  internationalCompletions: Array.from({ length: 24 }, () => internationalCompletion),
  nationsTable: NATION_IDS.map((nationId, i) => ({ ...nationsTableRow, rank: i + 1, nationId })),
  internationalPlayers: [internationalPlayerStats],
  clubFinances: TEAM_IDS.map((t, i) => clubFinance(t, (Math.floor(i / 8) + 1) as 1 | 2 | 3)),
};
export const completedSeason: Any = { ...completedSeasonCore, recordSha256: H(19) };

export const worldIdentityV2: Any = {
  worldIdentityVersion: "LC_PERSISTENT_WORLD_IDENTITY_V2", worldId: "world-tiers",
  worldPackId: "fictional-tiers-24-01", worldCanonicalSha256: worldManifest.worldCanonicalSha256,
  nationPackId: "fictional-nations-08-01", nationPackCanonicalSha256: worldManifest.nationPackCanonicalSha256,
  competitionId: "LC_T20_TIERED_LEAGUE_01", baseSeed: "tiers-seed", originKind: "NEW_PERSISTENT_CAREER",
};
const v1Projection = checkpoint.careerProjection;
export const rollOfHonourEntry: Any = {
  seasonNumber: 1, calendarYear: 2027, seasonId: "world-tiers-s001", championTeamId: "team-01", runnerUpTeamId: "team-02",
  tierChampionTeamIds: ["team-01", "team-09", "team-17"], promotedTeamIds: ["team-09", "team-10", "team-17", "team-18"],
  relegatedTeamIds: ["team-07", "team-08", "team-15", "team-16"], leadingRunScorer: clone(season.projection.leaders.runs[0]),
  leadingWicketTaker: null, finalSeasonStateSha256: H(15),
};
export const teamHistoryRow = (teamId: string): Any => ({
  ...clone(v1Projection.teamHistory[0]), teamId, tierTitles: [0, 0, 0], seasonsInTier: [0, 0, 0], promotions: 0, relegations: 0,
});
export const careerProjectionCore: Any = {
  careerProjectionVersion: "LC_PERSISTENT_CAREER_PROJECTION_TIERED_V1", worldId: "world-tiers", completedSeasonCount: 0,
  activeSeasonNumber: 1, activeSeasonMatchesApplied: 1, activeSeasonInternationalsApplied: 1, totalMatchesApplied: 1,
  totalInternationalsApplied: 1, rollOfHonour: [], teamHistory: TEAM_IDS.map(teamHistoryRow),
  players: clone(v1Projection.players), leaders: clone(v1Projection.leaders),
};
export const careerProjection: Any = { ...careerProjectionCore, projectionSha256: H(20) };
export const rolloverReceipt: Any = {
  receiptVersion: "LC_PERSISTENT_WORLD_ROLLOVER_RECEIPT_TIERED_V1", fromSeasonNumber: 1, toSeasonNumber: 2,
  closedSeasonId: "world-tiers-s001", closedSeasonStateSha256: H(15), closedSeasonRecordSha256: H(19),
  nextSeasonId: "world-tiers-s002", nextStartDate: "2028-04-01", nextTierScheduleSha256s: [H(21), H(22), H(23)],
  nextCalendarSha256: H(24), promotedTeamIds: ["team-09", "team-10", "team-17", "team-18"],
  relegatedTeamIds: ["team-07", "team-08", "team-15", "team-16"],
};
export const nationalityEntry: Any = {
  ledgerEntryVersion: "LC_NATIONALITY_LEDGER_ENTRY_V1", sequence: 1, playerId: "yp-s001-team-01-01", nationId: "nation-01",
  seasonNumber: 1, reason: "YOUTH_PROSPECT", sourceTeamId: "team-01",
};
export const worldStateCore: Any = {
  worldStateVersion: "LC_PERSISTENT_WORLD_STATE_V8", worldIdentity: worldIdentityV2, careerId: "career-tiers",
  controlledTeamId: "team-03", currentSeasonNumber: 1, currentCalendarYear: 2027, currentSeason: seasonState,
  completedSeasons: [], careerProjection, lifecycle: clone(checkpoint.lifecycle), economy, nationalityLedger: [nationalityEntry],
  lastRolloverReceipt: null, revision: 6,
};
export const worldState: Any = { ...worldStateCore, stateSha256: H(25) };
export const worldStateStored: Any = { ...worldState, completedSeasons: [] };
export const saveSummary: Any = { ...clone(exportManifest.summary), completedFixtures: 13, completedInternationals: 1, controlledTeamTierId: "tier-1" };
export const portableV9Manifest: Any = {
  ...clone(exportManifest), archiveVersion: "LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8", saveSchema: "LC_PERSISTENT_WORLD_SAVE_V8",
  summary: saveSummary, nationPackCanonicalSha256: worldManifest.nationPackCanonicalSha256, matchEventArchiveCount: 13,
};
