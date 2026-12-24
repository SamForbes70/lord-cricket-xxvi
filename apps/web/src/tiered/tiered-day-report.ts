/**
 * The report of the day (playability brief, task 5): what Home says after each match day of a three-tier career.
 *
 * Worked out in the worker, on read, from what the save already holds: every tier match keeps its scorecard, with the
 * fall of each wicket, whoever played it. Nothing is saved, simulated or replayed. The page gets text only: names and
 * scorecard figures, which are public. No rating, condition or skill is read here, so none can reach the page.
 *
 * The scores, headline, leading players and best stand come from the eight-team career's report (`buildMatchReport`).
 */
import type { T20Scorecard, T20SeasonMatchCompletion, SeasonTeamTableRow } from "@lcxxvi/contracts";
import { tierFixturePlayed, type T20TierMatchCompletion, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { buildMatchReport, computeMatchAwardFromCompletion, inningsPartnerships, overOfLegalBall, type MatchReport, type MatchReportPartnership } from "@lcxxvi/projections/report";
import { appliedTierMatch, tierTable } from "@lcxxvi/simulation/tiered";
import { contextHelpers, resultText, type ViewContext } from "./tiered-views.js";

export type DayReportInnings = { team: string; score: string; overs: string; batters: string[]; bowlingTeam: string; bowlers: string[] };
export type TieredDayReportView = {
  date: string;
  /** MATCH: the club played. WASHOUT: its match was rained off. NO_MATCH: a day of internationals only. */
  kind: "MATCH" | "WASHOUT" | "NO_MATCH";
  /** The line above the headline: the round and the opponent, or that the club had no match. */
  occasion: string;
  headline: string;
  result: string;
  /** Who was in charge of the club's match; null when no ball was bowled. */
  playedBy: string | null;
  innings: DayReportInnings[];
  star: string | null;
  turned: string | null;
  stand: string | null;
  /** The club's move on the table, and what its place means for promotion or relegation. */
  table: { move: string; meaning: string };
  /** The tier's other results in one line; null on a day without tier matches. */
  elsewhere: string | null;
  internationals: string[];
  yourPlayers: string[];
};

/** Design choices for the page, not calibration: when a passage is worth calling the place a match turned. */
export const TURNING_POINT_RULES = {
  /** A collapse: two or more wickets within this many legal balls, for no more than this many runs a wicket. */
  windowBalls: 12, minWickets: 2, runsPerWicket: 5,
  /** It must start with the innings still to be shaped: fewer wickets down than this, and in a first innings before this ball. */
  tailWickets: 7, firstInningsBalls: 96,
  /** In a chase, the match must still be alive: no more than this many runs an over needed when it starts. */
  aliveRate: 12,
  /** The winners' best stand counts from this many runs, and outranks a two-wicket collapse from the second figure. */
  stand: 50, bigStand: 100,
} as const;

const SEASON_MATCHES = 14;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "20 overs", "1 over", "0.4 overs"; the scorecard writes a full twenty as "20.0". */
function oversWords(overs: string): string {
  const text = overs.replace(/\.0$/, "");
  return `${text} ${text === "1" ? "over" : "overs"}`;
}
function ordinal(n: number): string {
  const tail = n % 100;
  return `${n}${tail >= 11 && tail <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

type Innings = T20Scorecard["innings"][number];

/**
 * Where the match turned, or null when nothing in the scorecard says so. Only the fall of wickets is read: the losers'
 * worst collapse while the match was still open, or the winners' big stand. A late slog, the tail folding or wickets
 * in a chase already gone are not turning points, so they are never offered as one.
 */
export function whereItTurned(scorecard: T20Scorecard, teamName: (id: string) => string): string | null {
  const rules = TURNING_POINT_RULES;
  const result = scorecard.result;
  if (result.kind !== "WIN") return null;
  const index = scorecard.innings.findIndex((i) => i.battingTeamId !== result.winnerTeamId);
  const lost: Innings = scorecard.innings[index]!;
  const falls = [...lost.fallOfWickets].sort((a, b) => a.legalBalls - b.legalBalls || a.sequence - b.sequence);
  let worst: { wickets: number; runs: number; from: number; to: number; needed: number | null } | null = null;
  for (let start = 0; start < Math.min(falls.length, rules.tailWickets); start += 1) {
    const first = falls[start]!;
    const needed = index === 1 ? scorecard.innings[0]!.runs + 1 - first.runs : null;
    const ballsLeft = 120 - first.legalBalls;
    if (needed === null ? first.legalBalls > rules.firstInningsBalls : ballsLeft <= 0 || needed * 6 > rules.aliveRate * ballsLeft) continue;
    for (let end = start + rules.minWickets - 1; end < falls.length && falls[end]!.legalBalls - first.legalBalls <= rules.windowBalls; end += 1) {
      const wickets = end - start + 1;
      const runs = falls[end]!.runs - first.runs;
      if (runs > wickets * rules.runsPerWicket) continue;
      if (!worst || wickets > worst.wickets || (wickets === worst.wickets && runs < worst.runs)) {
        worst = { wickets, runs, from: first.legalBalls, to: falls[end]!.legalBalls, needed };
      }
    }
  }
  const winners = index === 0 ? 1 : 0;
  const best = inningsPartnerships(scorecard.innings[winners]!, winners, teamName).reduce<MatchReportPartnership | null>((a, s) => (!a || s.runs > a.runs ? s : a), null);
  if (best && best.runs >= rules.stand && (!worst || (worst.wickets === rules.minWickets && best.runs >= rules.bigStand))) {
    return `${teamName(best.battingTeamId)} put on ${best.runs} for the ${ordinal(best.wicketNumber)} wicket${best.unbroken ? ", unbroken" : ""}.`;
  }
  if (!worst) return null;
  const [from, to] = [overOfLegalBall(worst.from), overOfLegalBall(worst.to)];
  const span = from === to ? `at ${from} overs` : `between ${from} and ${to} overs`;
  const chase = worst.needed === null ? "" : `, with ${worst.needed} needed from ${plural(120 - worst.from, "ball")} when it began`;
  return `${teamName(lost.battingTeamId)} lost ${worst.wickets} wickets for ${worst.runs === 0 ? "no runs" : plural(worst.runs, "run")} ${span}${chase}.`;
}

type MeaningRow = Pick<SeasonTeamTableRow, "rank" | "teamId" | "played" | "points" | "wins" | "nrrX1000">;

/**
 * What the club's place means (two up, two down, 14 rounds; tier 1 has no promotion and tier 3 no relegation). A thing
 * is called certain only when no set of remaining results could change it: a win is worth 2 and nothing is worth more,
 * so a club can finish on at most its points plus 2 for each match left, and level on points counts as catchable
 * (wins, net run rate and head-to-head could still go either way). The test is on the safe side: it may stay silent
 * about something already settled by the rest of the fixture list, and never says something is settled that is not.
 */
export function placeMeaning(tierNumber: number, rows: readonly MeaningRow[], clubId: string, teamName: (id: string) => string): string {
  const me = rows.find((r) => r.teamId === clubId)!;
  const others = rows.filter((r) => r.teamId !== clubId);
  const most = (r: MeaningRow) => r.points + 2 * (SEASON_MATCHES - r.played);
  const up = tierNumber > 1 ? `tier ${tierNumber - 1}` : null;
  const down = tierNumber < 3 ? `tier ${tierNumber + 1}` : null;
  const at = (rank: number) => rows.find((r) => r.rank === rank)!;
  if (rows.every((r) => r.played >= SEASON_MATCHES)) {
    if (me.rank <= 2 && up) return `${me.rank === 1 ? `Tier ${tierNumber} winners` : "Second place"}: promoted to ${up}.`;
    if (me.rank === 1) return "Champions of tier 1.";
    if (me.rank >= 7 && down) return `Relegated to ${down}.`;
    return `Staying in tier ${tierNumber}.`;
  }
  const canPass = others.filter((r) => most(r) >= me.points).length;
  const surelyAbove = others.filter((r) => r.points > most(me)).length;
  const surelyBelow = others.filter((r) => most(r) < me.points).length;
  const left = SEASON_MATCHES - me.played;
  const toPlay = left === 0 ? "No matches left for your club." : `${plural(left, "match", "matches")} to play.`;
  const points = (n: number) => plural(n, "point");
  const split = (a: MeaningRow, b: MeaningRow) => (a.wins !== b.wins ? "on wins" : a.nrrX1000 !== b.nrrX1000 ? "on net run rate" : "on the tie-break");
  /** The club against the row on the other side of a line: ahead of it, or behind it. */
  const ahead = (r: MeaningRow) => (me.points > r.points ? `${points(me.points - r.points)} clear of ${teamName(r.teamId)} in ${ordinal(r.rank)}` : `level on points with ${teamName(r.teamId)} in ${ordinal(r.rank)} and ahead ${split(me, r)}`);
  const behind = (r: MeaningRow) => (me.points < r.points ? `${points(r.points - me.points)} behind ${teamName(r.teamId)} in ${ordinal(r.rank)}` : `level on points with ${teamName(r.teamId)} in ${ordinal(r.rank)} and behind ${split(me, r)}`);
  const lines: string[] = [];
  const top = up ? 2 : 1;
  const prize = up ? `Promotion to ${up}` : "The title";
  const goesDown = down !== null && surelyAbove >= 6;
  if (canPass < top) lines.push(`${prize} is certain.`);
  else if (goesDown) lines.push(`Relegation to ${down} is certain.`);
  else if (surelyAbove >= top) lines.push(`${prize} is out of reach.`);
  else if (me.rank <= top) lines.push(`${up ? "In a promotion place" : "Top of tier 1"}, ${ahead(at(top + 1))}.`);
  else lines.push(`${up ? "Outside the promotion places" : "Chasing the title"}, ${behind(at(top))}.`);
  if (down && !goesDown && canPass >= top) {
    if (surelyBelow >= 2) lines.push("Safe from relegation.");
    else if (me.rank >= 7) lines.push(`In a relegation place, ${behind(at(6))}.`);
    else if (me.rank > 2) lines.push(`Above the relegation places, ${ahead(at(7))}.`);
  }
  return [...lines, toPlay].join(" ");
}

/** The report of the save's last match day; null before the first one of a season. */
export function tieredDayReport(ctx: ViewContext): TieredDayReportView | null {
  const progress = ctx.progress;
  const clubId = ctx.opening.controlledTeamId;
  const date = progress?.lastPlayedDate ?? null;
  if (!progress || clubId === null || date === null) return null;
  const h = contextHelpers(ctx);
  const tierIndex = h.season.tiers.findIndex((t) => t.teamIds.includes(clubId));
  const teamIds = h.season.tiers[tierIndex]!.teamIds;
  const played: readonly TieredSeasonCompletion[] = progress.tierCompletions[tierIndex]!;
  const today = played.filter((c) => c.matchDayDate === date);
  const mine = today.find((c) => c.homeTeamId === clubId || c.awayTeamId === clubId);
  const rows = tierTable(teamIds, played);
  const rank = new Map(rows.map((r) => [r.teamId, r.rank]));
  const me = rows.find((r) => r.teamId === clubId)!;
  const earlier = played.filter((c) => c.matchDayDate < date);
  const before = today.length === 0 ? me.rank : earlier.length === 0 ? null : tierTable(teamIds, earlier).find((r) => r.teamId === clubId)!.rank;
  const now = ordinal(me.rank);
  const move = `${before === null ? `${now} after round 1` : before === me.rank ? `Still ${now}` : `${before > me.rank ? "Up" : "Down"} from ${ordinal(before)} to ${now}`} in tier ${tierIndex + 1}, with ${plural(me.points, "point")}.`;
  const base = {
    date, playedBy: null, innings: [], star: null, turned: null, stand: null, internationals: [], yourPlayers: [], elsewhere: null,
    table: { move, meaning: placeMeaning(tierIndex + 1, rows, clubId, h.teamName) },
  };
  if (!mine) {
    const matches = progress.internationalCompletions.filter((c) => c.matchDate === date);
    return {
      ...base, kind: "NO_MATCH", occasion: "No match for your club", headline: matches.length > 0 ? "A day of internationals" : "A day off", result: `${h.teamName(clubId)} had no match.`,
      internationals: matches.map((c) => resultText(c.scorecard, c.hostNationId, c.awayNationId, h.nationName)),
      yourPlayers: matches.flatMap((c) => c.selectedTeams.flatMap((side) => side.playerIds.filter((id) => h.ownSquad.has(id))
        .map((id) => `${h.playerName(id)} (${h.nationName(side.teamId)}): ${dayFigures(c.scorecard, id)}`))),
    };
  }
  /** One of the tier's other matches in a few words, each club with its place now. */
  const short = (c: TieredSeasonCompletion) => {
    const club = (id: string) => `${h.teamName(id)} (${ordinal(rank.get(id)!)})`;
    if (!tierFixturePlayed(c)) return `${club(c.homeTeamId)} v ${club(c.awayTeamId)} was rained off`;
    const r = c.scorecard.result;
    if (r.kind !== "WIN") return `${club(c.homeTeamId)} ${r.kind === "TIE" ? "tied with" : "had no result against"} ${club(c.awayTeamId)}`;
    const margin = r.marginType === "RUNS" ? plural(r.marginRuns!, "run") : plural(r.marginWickets!, "wicket");
    return `${club(r.winnerTeamId!)} beat ${club(r.winnerTeamId === c.homeTeamId ? c.awayTeamId : c.homeTeamId)} by ${margin}`;
  };
  const best = (c: TieredSeasonCompletion) => Math.min(rank.get(c.homeTeamId)!, rank.get(c.awayTeamId)!);
  const elsewhere = `${today.filter((c) => c !== mine).sort((a, b) => best(a) - best(b)).map(short).join("; ")}.`;
  const home = mine.homeTeamId === clubId;
  const opponent = h.teamName(home ? mine.awayTeamId : mine.homeTeamId);
  const occasion = `Round ${mine.roundNumber}, ${home ? "home to" : "away to"} ${opponent}`;
  if (!tierFixturePlayed(mine)) {
    return { ...base, kind: "WASHOUT", occasion, headline: "Rained off", result: "Abandoned without a ball bowled. No result, 1 point each.", elsewhere };
  }
  return { ...base, ...playedMatch(mine, clubId, h, played), kind: "MATCH", occasion, elsewhere };
}

/** A player's day in an international: runs and wickets from the scorecard, or that neither came. */
function dayFigures(scorecard: T20Scorecard, playerId: string): string {
  const parts: string[] = [];
  for (const i of scorecard.innings) {
    const bat = i.batting[playerId];
    if (bat && (bat.ballsFaced > 0 || bat.runs > 0 || bat.dismissed)) parts.push(`${bat.runs}${bat.dismissed ? "" : " not out"} from ${plural(bat.ballsFaced, "ball")}`);
  }
  for (const i of scorecard.innings) {
    const bowl = i.bowling[playerId];
    if (bowl && bowl.legalBalls > 0) parts.push(`${bowl.wickets}/${bowl.runsConceded} from ${oversWords(`${Math.floor(bowl.legalBalls / 6)}.${bowl.legalBalls % 6}`)}`);
  }
  return parts.length > 0 ? parts.join(" and ") : "played, but did not bat or bowl";
}

function playedMatch(mine: T20TierMatchCompletion, clubId: string, h: ReturnType<typeof contextHelpers>, played: readonly TieredSeasonCompletion[]) {
  // The two careers' completions differ only in their season fields; the report and the award read neither.
  const completion = mine as unknown as T20SeasonMatchCompletion;
  const report: MatchReport = buildMatchReport({
    completion, focusTeamId: clubId, appliedMatches: played.map(appliedTierMatch), teamIds: [], teamName: h.teamName, playerName: h.playerName,
    award: computeMatchAwardFromCompletion(completion),
  });
  const star = report.playerOfTheMatch;
  const turned = whereItTurned(mine.scorecard, h.teamName);
  const stand = report.bestPartnership;
  // A stand already told as the place the match turned is not told twice.
  const told = stand !== null && turned?.startsWith(`${h.teamName(stand.battingTeamId)} put on ${stand.runs} `);
  return {
    headline: report.headline, result: `${report.resultLine}.`,
    playedBy: mine.source === "USER_MATCH" ? "You played this match." : "The computer played this match for you.",
    innings: report.innings.map((i): DayReportInnings => ({
      team: h.teamName(i.battingTeamId), score: `${i.runs}/${i.wickets}`, overs: oversWords(i.overs),
      batters: i.topBatters.map((b) => `${h.playerName(b.playerId)} ${b.runs}${b.notOut ? "*" : ""} (${b.ballsFaced})`),
      bowlingTeam: h.teamName(report.innings.find((o) => o !== i)!.battingTeamId),
      bowlers: i.topBowlers.map((b) => `${h.playerName(b.playerId)} ${b.wickets}/${b.runsConceded} (${b.overs})`),
    })),
    star: star && `${h.playerName(star.playerId)}${star.teamId ? ` (${h.teamName(star.teamId)})` : ""}: ${dayFigures(mine.scorecard, star.playerId)}`,
    turned,
    stand: stand && stand.runs > 0 && !told ? stand.text : null,
  };
}
