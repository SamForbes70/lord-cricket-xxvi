import { T20TieredLeagueCompetitionManifestSchema } from "@lcxxvi/contracts/tiered";
import { TIERED_WORLD_PINS } from "./world-pins.js";

const ids = (label: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${label}${String(from + i).padStart(2, "0")}`);
const TEAM_IDS = ids("team-", 1, 24);
const GROUND_IDS = ids("ground-", 1, 24);

/**
 * `LC_T20_TIERED_LEAGUE_01` (plan step 5, stage 2; design sections 5 and 6, owner decisions Q1 to Q4). Each tier plays the
 * copied rules of `LC_T20_LEAGUE_01`; two up, two down with no play-off; two international windows of four three-match
 * series. Window days are offsets from the season start date, with club rounds every three days (round r on day
 * 3 x (r - 1)). No game path reads this constant yet. `T20_LEAGUE_COMPETITION` is unchanged.
 */
export const T20_TIERED_LEAGUE_COMPETITION = T20TieredLeagueCompetitionManifestSchema.parse({
  competitionVersion: "LC_T20_TIERED_LEAGUE_COMPETITION_V1",
  competitionId: "LC_T20_TIERED_LEAGUE_01",
  format: "T20",
  worldPackId: TIERED_WORLD_PINS.worldPackId,
  worldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256,
  nationPackId: TIERED_WORLD_PINS.nationPackId,
  nationPackCanonicalSha256: TIERED_WORLD_PINS.nationPackCanonicalSha256,
  teamIds: TEAM_IDS,
  groundIds: GROUND_IDS,
  homeGroundIds: Object.fromEntries(TEAM_IDS.map((teamId, i) => [teamId, GROUND_IDS[i]])),
  tierCount: 3,
  initialTiers: [
    { tierId: "tier-1", tierNumber: 1, teamIds: TEAM_IDS.slice(0, 8) },
    { tierId: "tier-2", tierNumber: 2, teamIds: TEAM_IDS.slice(8, 16) },
    { tierId: "tier-3", tierNumber: 3, teamIds: TEAM_IDS.slice(16, 24) },
  ],
  tierLeague: {
    sourceCompetitionId: "LC_T20_LEAGUE_01",
    teamCount: 8,
    rounds: 14,
    matchesPerRound: 4,
    totalFixtures: 56,
    roundSpacingDays: 3,
    playoffs: false,
    points: { win: 2, tie: 1, noResult: 1, loss: 0 },
    tableOrder: ["POINTS", "WINS", "NET_RUN_RATE", "HEAD_TO_HEAD_POINTS", "TEAM_ID"],
    rainAdjustedNrr: false,
    schedulerAlgorithm: "CIRCLE_REVERSE_VENUES_V1",
  },
  totalLeagueFixtures: 168,
  sharedMatchDays: true,
  matchDayTierOrder: ["tier-1", "tier-2", "tier-3"],
  championTierId: "tier-1",
  movement: { rule: "TWO_UP_TWO_DOWN_NO_PLAYOFF", promotedPerTier: 2, relegatedPerTier: 2, playoff: false, appliedAt: "SEASON_ROLLOVER" },
  internationals: {
    format: "T20",
    playedByUser: false,
    nationCount: 8,
    windowsPerSeason: 2,
    seriesPerWindow: 4,
    matchesPerSeries: 3,
    matchesPerWindow: 12,
    matchesPerSeason: 24,
    pairingRule: "CIRCLE_METHOD_ONE_STEP_PER_WINDOW",
    hostRule: "ALTERNATE_BY_SEASON",
    venueRule: "HOST_NATION_CLUB_HOME_GROUNDS_TEAM_ID_ORDER",
    windows: [
      { windowIndex: 1, squadsNamedAfterRound: 4, namingDayOffset: 9, clubRoundsMissed: [5, 6], unavailableFromDayOffset: 12, unavailableToDayOffset: 16, matchDayOffsets: [13, 14, 16], returnRound: 7 },
      { windowIndex: 2, squadsNamedAfterRound: 9, namingDayOffset: 24, clubRoundsMissed: [10, 11], unavailableFromDayOffset: 27, unavailableToDayOffset: 31, matchDayOffsets: [28, 29, 31], returnRound: 12 },
    ],
    squadSize: 13,
    selectionPolicyId: "LC_SEASON_XI_BASELINE_V2",
    cover: ["KEEPER", "BOWLING_CAPABLE"],
    clubProtection: { minAvailablePlayers: 14, minAvailableKeepers: 1, minBowlingCapable: 6 },
    nationMinimum: { players: 11, keepers: 1, bowlingCapable: 5 },
    processingOrder: "NATION_ID_THEN_POLICY_ORDER",
    captainPolicyId: "LC_FIXTURE_CAPTAIN_V2",
    userInfluence: false,
  },
});
