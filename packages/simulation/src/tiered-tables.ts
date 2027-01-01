import type { AppliedSeasonMatch, SeasonTeamTableRow, T20Scorecard, T20TeamSelection } from "@lcxxvi/contracts";
import { tierFixturePlayed, type T20InternationalMatchCompletion, type T20TierMatchCompletionV3, type TieredSeasonCompletion, type TierId } from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";

/**
 * Plan step 5, stage 3 part A: tier tables, the nations table, club and international statistics kept apart, and
 * promotion and relegation (design sections 5.2, 5.3 and 6.5).
 *
 * The table is the rule of `LC_T20_LEAGUE_01`, copied into each tier by the competition manifest: win 2, tie 1, no
 * result 1; ordered by points, wins, net run rate (exact fractions), head-to-head points within a group level on all
 * three, then team id. `rankLeagueTable` is a copy of the projections package's table rule (`seasonTableAfter`), because
 * the boundary rules do not let simulation import projections; tests check the two agree on every tier of a played
 * season.
 */
const POINTS = T20_TIERED_LEAGUE_COMPETITION.tierLeague.points;
const MOVEMENT = T20_TIERED_LEAGUE_COMPETITION.movement;
const codePointOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function assertTable(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_TABLE_${code}`);
}

type ResultLike = { homeTeamId: string; awayTeamId: string; fixtureId: string; matchId: string; fixtureOrdinal: number; roundNumber: number; sourceCompletionSha256: string; scorecard: T20Scorecard;
  /** World state V27 (completion V4) only. */
  ballLimits?: readonly [number, number]; reworkedTarget?: number | null };

/**
 * What an innings counts for in net run rate. A side bowled out is charged the balls it could have had. Owner item 395: when a
 * moment took an over from the chase, the side that batted first is credited with the reworked target less one, over the
 * chase's shorter innings. Without stored limits (every completion before V4) an innings could have had 120 balls.
 */
export function netRunRateInnings(result: Readonly<{ scorecard: T20Scorecard; ballLimits?: readonly [number, number]; reworkedTarget?: number | null }>, index: 0 | 1): { runs: number; balls: number } {
  const innings = result.scorecard.innings[index]!, limits = result.ballLimits ?? [120, 120];
  if (index === 0 && result.reworkedTarget != null) return { runs: result.reworkedTarget - 1, balls: limits[1] };
  return { runs: innings.runs, balls: innings.wickets === 10 ? limits[index] : innings.legalBalls };
}

/** The applied-match row the projections package derives from a completion (`appliedMatch` in season.ts). */
export function appliedMatchFromResult(result: ResultLike): AppliedSeasonMatch {
  const homeIndex = result.scorecard.innings.findIndex((i) => i.battingTeamId === result.homeTeamId);
  const awayIndex = result.scorecard.innings.findIndex((i) => i.battingTeamId === result.awayTeamId);
  assertTable(homeIndex >= 0 && awayIndex >= 0, `INNINGS_MISSING:${result.fixtureId}`);
  const home = netRunRateInnings(result, homeIndex as 0 | 1), away = netRunRateInnings(result, awayIndex as 0 | 1);
  const r = result.scorecard.result;
  let homePoints = 0, awayPoints = 0;
  if (r.kind === "WIN") { if (r.winnerTeamId === result.homeTeamId) homePoints = POINTS.win; else awayPoints = POINTS.win; }
  else if (r.kind === "TIE") { homePoints = POINTS.tie; awayPoints = POINTS.tie; }
  else if (r.kind === "NO_RESULT") { homePoints = POINTS.noResult; awayPoints = POINTS.noResult; }
  else assertTable(false, "T20_DRAW_UNSUPPORTED");
  return {
    fixtureId: result.fixtureId, matchId: result.matchId, fixtureOrdinal: result.fixtureOrdinal, roundNumber: result.roundNumber,
    homeTeamId: result.homeTeamId, awayTeamId: result.awayTeamId, sourceCompletionSha256: result.sourceCompletionSha256,
    resultKind: r.kind as AppliedSeasonMatch["resultKind"], winnerTeamId: r.winnerTeamId, homePoints, awayPoints,
    nrrEligible: r.kind !== "NO_RESULT", homeRuns: home.runs, homeBalls: home.balls,
    awayRuns: away.runs, awayBalls: away.balls,
  };
}

const nrrFraction = (row: SeasonTeamTableRow): readonly [bigint, bigint] =>
  row.nrrDenominator === null ? [0n, 1n] : [BigInt(row.nrrNumerator), BigInt(row.nrrDenominator)];
function compareNrr(a: SeasonTeamTableRow, b: SeasonTeamTableRow): number {
  const [an, ad] = nrrFraction(a), [bn, bd] = nrrFraction(b);
  const left = an * bd, right = bn * ad;
  return left === right ? 0 : left > right ? -1 : 1;
}
function roundSignedRatio(numerator: bigint, denominator: bigint): number {
  if (numerator === 0n) return 0;
  const sign = numerator < 0n ? -1n : 1n;
  const abs = numerator < 0n ? -numerator : numerator;
  return Number(sign * ((abs * 2n + denominator) / (denominator * 2n)));
}

/** Stage 9B: a wash-out's applied-match row: a no result, a point each, no runs, balls or net run rate. */
function appliedWashout(c: T20TierMatchCompletionV3): AppliedSeasonMatch {
  return {
    fixtureId: c.fixtureId, matchId: c.matchId, fixtureOrdinal: c.fixtureOrdinal, roundNumber: c.roundNumber, homeTeamId: c.homeTeamId, awayTeamId: c.awayTeamId,
    sourceCompletionSha256: c.sourceCompletionSha256, resultKind: "NO_RESULT", winnerTeamId: null, homePoints: POINTS.noResult, awayPoints: POINTS.noResult,
    nrrEligible: false, homeRuns: 0, homeBalls: 0, awayRuns: 0, awayBalls: 0,
  };
}

/** The applied-match row of any tier completion, played or washed out. */
export function appliedTierMatch(completion: TieredSeasonCompletion): AppliedSeasonMatch {
  return tierFixturePlayed(completion) ? appliedMatchFromResult(completion) : appliedWashout(completion);
}

/** The ranked table of `teamIds` after `applied` (the league rule; see the file comment). */
export function rankLeagueTable(teamIds: readonly string[], applied: readonly AppliedSeasonMatch[]): SeasonTeamTableRow[] {
  const rows = new Map<string, SeasonTeamTableRow>(teamIds.map((teamId) => [teamId, {
    rank: 1, teamId, played: 0, wins: 0, losses: 0, ties: 0, noResults: 0, points: 0, runsFor: 0, ballsFor: 0, runsAgainst: 0,
    ballsAgainst: 0, nrrNumerator: 0, nrrDenominator: null, nrrX1000: null, headToHeadPoints: 0,
  }]));
  for (const m of applied) {
    const home = rows.get(m.homeTeamId), away = rows.get(m.awayTeamId);
    assertTable(home && away, `UNKNOWN_TABLE_TEAM:${m.fixtureId}`);
    home.played += 1; away.played += 1; home.points += m.homePoints; away.points += m.awayPoints;
    if (m.resultKind === "WIN") {
      if (m.winnerTeamId === m.homeTeamId) { home.wins += 1; away.losses += 1; } else { away.wins += 1; home.losses += 1; }
    } else if (m.resultKind === "TIE") { home.ties += 1; away.ties += 1; } else { home.noResults += 1; away.noResults += 1; }
    if (m.nrrEligible) {
      home.runsFor += m.homeRuns; home.ballsFor += m.homeBalls; home.runsAgainst += m.awayRuns; home.ballsAgainst += m.awayBalls;
      away.runsFor += m.awayRuns; away.ballsFor += m.awayBalls; away.runsAgainst += m.homeRuns; away.ballsAgainst += m.homeBalls;
    }
  }
  for (const row of rows.values()) {
    if (row.ballsFor > 0 && row.ballsAgainst > 0) {
      const numerator = 6n * (BigInt(row.runsFor) * BigInt(row.ballsAgainst) - BigInt(row.runsAgainst) * BigInt(row.ballsFor));
      const denominator = BigInt(row.ballsFor) * BigInt(row.ballsAgainst);
      row.nrrNumerator = Number(numerator);
      row.nrrDenominator = Number(denominator);
      row.nrrX1000 = roundSignedRatio(numerator * 1000n, denominator);
    }
  }
  const base = [...rows.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || compareNrr(a, b) || a.teamId.localeCompare(b.teamId));
  const ranked: SeasonTeamTableRow[] = [];
  for (let start = 0; start < base.length;) {
    let end = start + 1;
    while (end < base.length && base[end]!.points === base[start]!.points && base[end]!.wins === base[start]!.wins && compareNrr(base[end]!, base[start]!) === 0) end += 1;
    const group = base.slice(start, end);
    const ids = new Set(group.map((r) => r.teamId));
    const h2h = new Map(group.map((r) => [r.teamId, 0]));
    if (group.length > 1) for (const m of applied) if (ids.has(m.homeTeamId) && ids.has(m.awayTeamId)) {
      h2h.set(m.homeTeamId, h2h.get(m.homeTeamId)! + m.homePoints);
      h2h.set(m.awayTeamId, h2h.get(m.awayTeamId)! + m.awayPoints);
    }
    for (const row of group) row.headToHeadPoints = h2h.get(row.teamId) ?? 0;
    group.sort((a, b) => b.headToHeadPoints - a.headToHeadPoints || a.teamId.localeCompare(b.teamId));
    ranked.push(...group);
    start = end;
  }
  return ranked.map((row, index) => ({ ...row, rank: index + 1 }));
}

/** A tier's table from its club completions. */
export function tierTable(teamIds: readonly string[], completions: readonly TieredSeasonCompletion[]): SeasonTeamTableRow[] {
  return rankLeagueTable(teamIds, completions.map(appliedTierMatch));
}

/** The nations table, for display only (design section 6.5): the same rows over the 24 internationals. */
export function nationsTable(nationIds: readonly string[], completions: readonly T20InternationalMatchCompletion[]): SeasonTeamTableRow[] {
  return rankLeagueTable(nationIds, completions.map((c) => appliedMatchFromResult({
    homeTeamId: c.hostNationId, awayTeamId: c.awayNationId, fixtureId: c.internationalFixtureId, matchId: c.matchId,
    fixtureOrdinal: c.ordinal, roundNumber: c.matchNumber, sourceCompletionSha256: c.sourceCompletionSha256, scorecard: c.scorecard,
  })));
}

/** Season statistics of one player in one kind of cricket (club or international). */
export type TieredPlayerStats = { playerId: string; matches: number; runs: number; ballsFaced: number; dismissals: number; wickets: number; legalBallsBowled: number; runsConceded: number };

/** Aggregates batting and bowling from the given matches only: club and international statistics never mix. */
export function playerStatistics(matches: readonly { selectedTeams: readonly T20TeamSelection[]; scorecard: T20Scorecard }[]): TieredPlayerStats[] {
  const stats = new Map<string, TieredPlayerStats>();
  const of = (playerId: string) => {
    let s = stats.get(playerId);
    if (!s) { s = { playerId, matches: 0, runs: 0, ballsFaced: 0, dismissals: 0, wickets: 0, legalBallsBowled: 0, runsConceded: 0 }; stats.set(playerId, s); }
    return s;
  };
  for (const match of matches) {
    for (const team of match.selectedTeams) for (const id of team.playerIds) of(id).matches += 1;
    for (const innings of match.scorecard.innings) {
      for (const [id, line] of Object.entries(innings.batting)) { const s = of(id); s.runs += line.runs; s.ballsFaced += line.ballsFaced; s.dismissals += line.dismissed ? 1 : 0; }
      for (const [id, line] of Object.entries(innings.bowling)) { const s = of(id); s.wickets += line.wickets; s.legalBallsBowled += line.legalBalls; s.runsConceded += line.runsConceded; }
    }
  }
  return [...stats.values()].sort((a, b) => codePointOrder(a.playerId, b.playerId));
}

export type TierMovement = Readonly<{ teamId: string; fromTierId: TierId; toTierId: TierId; direction: "PROMOTED" | "RELEGATED"; finalRank: number }>;

export type SeasonEndResult = Readonly<{
  championTeamId: string;
  tierWinners: readonly [string, string, string];
  movements: readonly TierMovement[];
  nextTiers: readonly [readonly string[], readonly string[], readonly string[]];
}>;

/**
 * Promotion and relegation (owner Q1, option B): two up and two down at each boundary, no play-off. The tier 1 winner is
 * the champion. Each next-season tier is listed in team id order.
 */
export function seasonEnd(tables: readonly [readonly SeasonTeamTableRow[], readonly SeasonTeamTableRow[], readonly SeasonTeamTableRow[]]): SeasonEndResult {
  const up = MOVEMENT.promotedPerTier, down = MOVEMENT.relegatedPerTier;
  tables.forEach((table, i) => assertTable(table.length === 8 && table.every((row, r) => row.rank === r + 1) && table.every((row) => row.played === 14), `TIER_${i + 1}_NOT_COMPLETE`));
  const ids = (table: readonly SeasonTeamTableRow[]) => table.map((row) => row.teamId);
  const [t1, t2, t3] = tables.map(ids) as [string[], string[], string[]];
  const sort = (list: string[]) => [...list].sort(codePointOrder);
  const nextTiers = [
    sort([...t1.slice(0, 8 - down), ...t2.slice(0, up)]),
    sort([...t1.slice(8 - down), ...t2.slice(up, 8 - down), ...t3.slice(0, up)]),
    sort([...t2.slice(8 - down), ...t3.slice(up)]),
  ] as const;
  const movement = (table: readonly SeasonTeamTableRow[], from: TierId, to: TierId, direction: TierMovement["direction"], slice: readonly SeasonTeamTableRow[]) =>
    slice.map((row) => ({ teamId: row.teamId, fromTierId: from, toTierId: to, direction, finalRank: row.rank }));
  const movements: TierMovement[] = [
    ...movement(tables[0], "tier-1", "tier-2", "RELEGATED", tables[0].slice(8 - down)),
    ...movement(tables[1], "tier-2", "tier-1", "PROMOTED", tables[1].slice(0, up)),
    ...movement(tables[1], "tier-2", "tier-3", "RELEGATED", tables[1].slice(8 - down)),
    ...movement(tables[2], "tier-3", "tier-2", "PROMOTED", tables[2].slice(0, up)),
  ];
  const all = nextTiers.flat();
  assertTable(nextTiers.every((tier) => tier.length === 8) && new Set(all).size === 24, "NEXT_TIERS_NOT_A_PARTITION");
  return { championTeamId: t1[0]!, tierWinners: [t1[0]!, t2[0]!, t3[0]!], movements, nextTiers };
}
