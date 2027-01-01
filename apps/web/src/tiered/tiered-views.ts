/**
 * Plan step 5, stage 4B (docs/pavilion/step5/STAGE4B_SCREENS.md): the three-tier career's display data, built in the
 * worker from what the save already holds. Read only: nothing here changes the career, the simulation or a persisted
 * format. The page gets plain text and numbers and only lays them out.
 */
import { ballsLately } from "../world/freshness.js";
import type { Freshness } from "../selection/selection-rows.js";
import type { ProfileMoraleView } from "./tiered-morale-view.js";
import type {
  CashTopUpSetting, ClubBudgetBasis, AnyNationPack, CompletedTieredSeasonRecord, NationId, ScoutingTarget, T20InternationalMatchCompletion, T20TierMatchCompletion,
  TieredOpeningState, TieredSeasonCompletion, TieredSeasonProgressRecord, TieredSeasonProgressV2Record, TieredSeasonProgressV3Record, TieredSeasonProgressV4Record, TieredSeasonProgressV5Record,
} from "@lcxxvi/contracts/tiered";
import { tierFixturePlayed } from "@lcxxvi/contracts/tiered";
import type { Player, SeasonPlayerStats, SeasonTeamTableRow, T20Scorecard } from "@lcxxvi/contracts";
import { cashTopUpLimitK } from "@lcxxvi/data/tiered";
import { playerQuirk } from "@lcxxvi/data/tiered-quirks";
import { formatGameDate } from "../career/format.js";
import { pickSkills, type FactSkills } from "../match/player-facts.js";
import { recentDays, type RecentDays } from "../world/player-form.js";
import {
  exactScoutedPlayer, knowledgeOf, nationsTable, homeBasedPlayers, isRealNationPack, nationClubCounts, nationRankingAfter, openingNationRanking, outsideCountryOf, tieredSaveNationOf, tieredSaveNations, scoutPlayerForClub, scoutingRangeWidth, tierSeasonPlayers, tierTable, tieredSavePositions, type ScoutedPlayer,
} from "@lcxxvi/simulation/tiered";
import type { T20Session } from "@lcxxvi/simulation";
import type { replayReviews } from "./replay-reviews.js";

export type MovementPlace = "PROMOTION" | "RELEGATION" | null;
export type TableRowView = {
  rank: number; teamId: string; name: string; played: number; wins: number; losses: number; ties: number; noResults: number; points: number; nrr: string;
  place: MovementPlace; isUser: boolean; isChampion: boolean;
};
export type TierTableView = { tierNumber: number; rows: TableRowView[]; champion: string | null };
/** Stage 9B: `washedOut` marks a fixture abandoned without a ball, which has no ball-by-ball record to keep. */
export type ResultLineView = { fixtureId: string; round: number; date: string; text: string; involvesUser: boolean; kept: boolean; washedOut?: true };
export type InternationalMatchView = { fixtureId: string; matchNumber: number; date: string; venue: string; result: string | null; kept: boolean | null };
export type InternationalSeriesView = { seriesIndex: number; host: string; away: string; score: string | null; matches: InternationalMatchView[] };
export type InternationalWindowView = {
  windowIndex: number; namingDate: string; awayFrom: string; awayTo: string; roundsMissed: string; returnRound: number; named: boolean; series: InternationalSeriesView[];
  /** Stage 5A: the window's line for the page, built here so the page chunk stays within its budget. */
  note: string;
};
export type SquadPlayerView = {
  playerId: string; name: string; club: string; isUserClub: boolean; cover: "Keeper cover" | "Bowling cover" | null;
  /** `ratings`: the line the user's club may see (`ratingsText`), exact for its own player and a range or not known for anyone else. */
  role: string; ratings: string;
  /** World state V28: an invented player with no club, who has no profile, and the squad's junior place. */
  homeBased: boolean; junior: boolean;
};
/** How a real nation is shown (world state V28): its two colours and the drawing that is its emblem. */
export type NationLook = Readonly<{ colours: readonly [string, string]; emblem: string }>;
export type NationalSquadView = { nation: string; windowIndex: number; players: SquadPlayerView[]; short: boolean; look: NationLook | null };
/** World state V28: a nation's place as it stands, and how many places it has gained (or lost, below 0) this season. */
export type NationRankView = { place: number; nation: string; points: number; moved: number; look: NationLook; hasUserPlayer: boolean };
export type NationRowView = { rank: number; nation: string; played: number; won: number; lost: number; tied: number; noResults: number; nrr: string; hasUserPlayer: boolean };
export type InternationalsView = { windows: InternationalWindowView[]; squads: NationalSquadView[]; table: NationRowView[]; played: number; ranking: NationRankView[] | null };
export type DutyView = { nation: string; returnRound: number };
/** `duty`: away for the next club fixture (the selection room). `away`: away now or for the next fixture (the squad list). */
export type ClubPlayerView = {
  playerId: string; name: string; role: string; nation: string; age: number; duty: DutyView | null; away: DutyView | null;
  /** Stage 7A: the club's own player, known exactly (item 61). */
  ratings: string;
  /** The selection facts, for the user's own squad only: T20 ratings, and the latest scores and figures of this season's club matches. */
  facts: PlayerFactsView | null;
  /** What the player bowls ("Does not bowl" for none), and the usual place in the order (1 to 11), null where it is not known. */
  bowling: string; position: number | null;
};
export type PlayerFactsView = FactSkills & PlayerFactsBase;
type PlayerFactsBase = { role: string; batHand: "L" | "R"; bowlHand: "L" | "R"; bowlingStyle: string | null; rotation: number; timing: number; days: RecentDays;
  /** Balls bowled for the club in the seven days before the next match. */
  lately: number | null;
  /** How fresh they start the next match, only in a career where tiredness between matches counts (item 407). Worked out from public scorecards. */
  freshness?: Freshness;
  variation: number; stamina: number;
  /** The four ratings of the line above the facts (`ratingsText`), so that every screen shows one number for each. */
  bat: number; bowl: number; fielding: number; keeping: number;
  /** `sums`, not "totals", which the press test keeps for hidden scores. Club matches this season, or the finished seasons before the first of this one; null when there are none. */
  figures: ClubFigures | null };
/** Public match records, so they are shown for anyone: a club's own player, a free agent or a lot in the auction. */
export type ClubFigures = { label: "This season" | "Career"; sums: Stats };
export type CashLineView = { seasonNumber: number; date: string; label: string; creditK: number; debitK: number; balanceAfterK: number };
export type MoneyView = {
  tierNumber: number; tierBudgetK: number; cushionK: number; cashTopUpK: number; cashChargedK: number; budgetK: number; committedK: number; deadCapK: number;
  spaceK: number; basis: ClubBudgetBasis; balanceK: number; topUpLimitK: number; topUpLimitPercent: number; topUpSetting: string;
  titleBonusK: number; assistingFeeK: number; cashLines: CashLineView[];
};
export type ContractView = { playerId: string; name: string; wageK: number; expiresAfterSeason: number };
export type ClubBudgetRowView = { teamId: string; name: string; tierNumber: number; budgetK: number; basis: string; committedK: number; balanceK: number; isUser: boolean };
export type LastChampionsView = { seasonNumber: number; champions: [string, string, string] } | null;

export type StatLineView = { label: string; matches: number; runs: number; average: string; strikeRate: string; wickets: number; bowlingAverage: string; economy: string };
export type PlayerProfileView = {
  playerId: string; name: string; role: string; batting: string; bowling: string; age: number; club: string; nation: string; caps: number;
  duty: DutyView | null; club_lines: StatLineView[]; international_lines: StatLineView[];
  /** The usual place in the batting order (1 to 11), null where it is not known. */
  position: number | null;
  /**
   * Stage 7A: the ratings as the user's club knows them: exact for its own player, a range for anyone else in a career
   * with scouting (item 59), and null for another club's player in a career saved before scouting.
   */
  ratings: string | null;
  /** Stage 8A (items 136 and 137): his morale, for the club's own player only (absent or null for anyone else). */
  morale?: ProfileMoraleView | null;
  /** The name layer's list details of a starting player (display data only); absent or null without the layer. */
  listed?: { playerId: string; listedPlayerId: string; competition: string; gender: string; contractStatus: string; nameModified: boolean } | null;
  /** Stage 8B (items 160 and 162): his traits as the user's club knows them; absent or null without traits. */
  traits?: import("./tiered-traits-view.js").ProfileTraitsView | null;
  /** Owner request 20: a named cricketer's quirk. `freak` tells of a true rating, so it is null for another club's player. */
  quirk?: { quirk: string; freak: string | null } | null;
};
/** Stage 7A (items 58 to 61): the user's scouting. Every rating here is a range; no true value of another club's player. */
export type ScoutingView = {
  level: string; feeK: number; setting: string; settingLevel: string;
  levels: { level: string; label: string; feeK: number; widths: string }[];
  /** Stage 8B: `character`, what the club knows of each player's traits (item 160); absent without traits. */
  freeAgents: { playerId: string; name: string; role: string; age: number; seen: number; ratings: string; figures: ClubFigures | null; character?: string }[];
  /** Stage 7D (items 93 to 96): the club's targets this season and, at the season opening, the players it may target. Null before targeted scouting. */
  targeting: {
    note: string; slotsLeft: number; feeK: number; canPick: boolean;
    targets: { playerId: string; name: string; role: string; club: string; ratings: string; character?: string }[];
    groups: { label: string; players: { playerId: string; name: string; role: string; ratings: string }[] }[];
  } | null;
};
export type HistoryRowView = {
  seasonNumber: number; calendarYear: number; tierNumber: number | null; position: number | null; movement: string; champions: [string, string, string]; userWonTier: boolean;
};

const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;

export const ROLE_LABEL: Record<string, string> = { BATTER: "Batter", BOWLER: "Bowler", ALLROUNDER: "All-rounder", KEEPER: "Wicketkeeper" };
const BASIS_LABEL: Record<ClubBudgetBasis, string> = {
  TIER: "Tier figure", TIER_WITH_CUSHION: "Tier figure with relegation cushion", TIER_WITH_CASH: "Tier figure with cash", HELD_AT_WAGES_OWED: "Held at wages owed",
};
const CASH_LABEL: Record<string, string> = {
  TITLE_BONUS: "Title bonus", ASSISTING_FEE: "Assisting fee", WAGE_BUDGET_TOP_UP: "Cash into the wage budget", WAGES_OWED_CHARGE: "Wages owed paid from cash", SCOUTING_FEE: "Scouting", AUCTION_SIGNING_FEE: "Auction signing fee",
};

/** Stage 7A: what the page says for a player the user's club holds no range for. */
export const NOT_SCOUTED = "Not known to your club";

/**
 * Stage 7A (owner item 65): the user's club's ratings of each of `players` it does not own, as one line of ranges (or
 * that it does not know them), for the match screen, the replay's "Why?" and anything else that must not show another
 * club's true ratings. The user's own players are left out: they are shown exactly.
 */
export function scoutedRatingsText(ctx: ViewContext, players: readonly Player[]): Record<string, string> {
  const h = contextHelpers(ctx);
  const out: Record<string, string> = {};
  for (const p of players) {
    if (h.ownSquad.has(p.playerId)) continue;
    const scouted = h.scoutedBy(p);
    out[p.playerId] = scouted ? ratingsText(scouted) : NOT_SCOUTED;
  }
  return out;
}

/** Stage 7A: the scouting levels' names on the page. */
export const SCOUTING_LABEL: Record<string, string> = { BASIC: "Basic", GOOD: "Good", ELITE: "Elite" };

/** Stage 7A: a scouted player's ratings as one line, exact ("Batting 62, ...") or as ranges ("Batting 55 to 75, ..."). */
export function ratingsText(scouted: ScoutedPlayer): string {
  const one = (label: string, r: readonly [number, number]) => (scouted.exact ? `${label} ${r[0]}` : `${label} ${r[0]} to ${r[1]}`);
  const { batting, bowling, fielding, keeping } = scouted.ratings;
  return `${one("Batting", batting)}, ${one("bowling", bowling)}, ${one("fielding", fielding)}, ${one("keeping", keeping)}`;
}

const BOWLING_LABEL: Record<string, string> = {
  FAST: "fast", MEDIUM: "medium pace", OFF_SPIN: "off spin", LEG_SPIN: "leg spin", SLOW_LEFT_ARM: "slow left-arm", LEFT_ARM_WRIST: "left-arm wrist spin",
};
function bowlingText(style: string, hand: string): string {
  const label = BOWLING_LABEL[style] ?? style;
  return style.startsWith("SLOW_LEFT") || style.startsWith("LEFT_ARM") ? `Bowls ${label}` : `Bowls ${hand === "L" ? "left" : "right"}-arm ${label}`;
}
const BOWLS: readonly string[] = ["BOWLER", "ALLROUNDER"];
/** What a player bowls, in words: a batter who can bowl is a part-timer. */
const bowlingOf = (p: Player): string => (p.bowlingStyle ? `${bowlingText(p.bowlingStyle, p.bowlHand)}${BOWLS.includes(p.role) ? "" : ", part-time"}` : "Does not bowl");

export function settingLabel(setting: CashTopUpSetting): string {
  return setting.mode === "AS_MUCH_AS_ALLOWED" ? "As much as allowed" : setting.mode === "NONE" ? "None" : `A fixed ${setting.amountK.toLocaleString("en-AU")}k a season`;
}

/** Net run rate to three places with a sign, from the exact table figure; "none" before a team has batted. */
export function nrrText(nrrX1000: number | null): string {
  if (nrrX1000 === null) return "none";
  const sign = nrrX1000 > 0 ? "+" : nrrX1000 < 0 ? "-" : "";
  const abs = Math.abs(nrrX1000);
  return `${sign}${Math.floor(abs / 1000)}.${String(abs % 1000).padStart(3, "0")}`;
}

/** A one-line result, for example "Aster Harbour 165/6 beat Bramble Vale 150/8 by 15 runs". */
export function resultText(scorecard: T20Scorecard, homeId: string, awayId: string, name: (id: string) => string): string {
  const score = (id: string) => {
    const innings = scorecard.innings.find((i) => i.battingTeamId === id);
    return innings ? `${innings.runs}/${innings.wickets} (${innings.overs})` : "did not bat";
  };
  const r = scorecard.result;
  if (r.kind === "WIN") {
    const loser = r.winnerTeamId === homeId ? awayId : homeId;
    const margin = r.marginType === "RUNS" ? `${r.marginRuns} run${r.marginRuns === 1 ? "" : "s"}` : `${r.marginWickets} wicket${r.marginWickets === 1 ? "" : "s"}`;
    return `${name(r.winnerTeamId)} ${score(r.winnerTeamId)} beat ${name(loser)} ${score(loser)} by ${margin}`;
  }
  if (r.kind === "TIE") return `${name(homeId)} ${score(homeId)} tied with ${name(awayId)} ${score(awayId)}`;
  return `${name(homeId)} ${score(homeId)} and ${name(awayId)} ${score(awayId)}: no result`;
}

/**
 * ADR 054: what a moment did to the length of a V27 career's match, as a sentence, or null when it did nothing. A result reads
 * strangely without it: a side can win with fewer runs than the other made.
 */
export function shortenedText(c: TieredSeasonCompletion): string | null {
  if (c.completionVersion !== "LC_T20_TIER_MATCH_COMPLETION_V4") return null;
  const [first, second] = c.ballLimits.map((balls) => balls / 6) as [number, number], overs = (n: number) => `${n} over${n === 1 ? "" : "s"}`;
  if (c.reworkedTarget !== null) return `The chase was cut to ${overs(second)}, with a target of ${c.reworkedTarget}.`;
  return first === 20 && second === 20 ? null : first === second ? `The match was cut to ${overs(first)} a side.` : `The match was cut to ${overs(first)} and ${overs(second)}.`;
}

/** Stage 9B (plan section 6.1): a tier fixture's one-line result; a wash-out has its own line, for it has no scorecard. */
export function tierResultText(c: TieredSeasonCompletion, name: (id: string) => string): string {
  return tierFixturePlayed(c) ? [resultText(c.scorecard, c.homeTeamId, c.awayTeamId, name), shortenedText(c)?.replace(/\.$/, "")].filter(Boolean).join(". ")
    : `${name(c.homeTeamId)} v ${name(c.awayTeamId)}: abandoned without a ball (rain). No result, 1 point each.`;
}

/** The place a final rank earns (owner Q1: two up, two down, no play-off). Tier 1 has no promotion; tier 3 no relegation. */
export function movementPlace(tierNumber: number, rank: number): MovementPlace {
  if (tierNumber > 1 && rank <= 2) return "PROMOTION";
  if (tierNumber < 3 && rank >= 7) return "RELEGATION";
  return null;
}

function tableRows(tierNumber: number, rows: readonly SeasonTeamTableRow[], name: (id: string) => string, userId: string | null, finished: boolean): TableRowView[] {
  return rows.map((row) => ({
    rank: row.rank, teamId: row.teamId, name: name(row.teamId), played: row.played, wins: row.wins, losses: row.losses, ties: row.ties, noResults: row.noResults,
    points: row.points, nrr: nrrText(row.nrrX1000), place: movementPlace(tierNumber, row.rank), isUser: row.teamId === userId, isChampion: finished && row.rank === 1,
  }));
}

function ageOn(birthDate: string, date: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number) as [number, number, number];
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

type Stats = { matches: number; runs: number; dismissals: number; ballsFaced: number; wickets: number; legalBalls: number; runsConceded: number };
const emptyStats = (): Stats => ({ matches: 0, runs: 0, dismissals: 0, ballsFaced: 0, wickets: 0, legalBalls: 0, runsConceded: 0 });
function addSeason(total: Stats, s: SeasonPlayerStats | undefined): Stats {
  if (!s) return total;
  return {
    matches: total.matches + s.matches, runs: total.runs + s.runs, dismissals: total.dismissals + s.dismissals, ballsFaced: total.ballsFaced + s.ballsFaced,
    wickets: total.wickets + s.bowlingWickets, legalBalls: total.legalBalls + s.bowlingLegalBalls, runsConceded: total.runsConceded + s.bowlingRunsConceded,
  };
}
/** A player's club statistics over the career's finished seasons. */
function clubCareer(ctx: ViewContext, playerId: string): Stats {
  const c = ctx.opening.careerProjection.players.find((s) => s.playerId === playerId);
  return c ? { matches: c.matches, runs: c.runs, dismissals: c.dismissals, ballsFaced: c.ballsFaced, wickets: c.bowlingWickets, legalBalls: c.bowlingLegalBalls, runsConceded: c.bowlingRunsConceded } : emptyStats();
}
const ratio = (n: number, d: number, scale = 1) => (d === 0 ? "none" : ((n * scale) / d).toFixed(2));
const money = (k: number) => `$${k.toLocaleString("en-AU")}k`;
export function statLine(label: string, s: Stats): StatLineView {
  return {
    label, matches: s.matches, runs: s.runs, average: ratio(s.runs, s.dismissals), strikeRate: ratio(s.runs, s.ballsFaced, 100), wickets: s.wickets,
    bowlingAverage: ratio(s.runsConceded, s.wickets), economy: ratio(s.runsConceded, s.legalBalls, 6),
  };
}

export type ViewContext = {
  opening: TieredOpeningState;
  progress: TieredSeasonProgressRecord | TieredSeasonProgressV2Record | TieredSeasonProgressV3Record | TieredSeasonProgressV4Record | TieredSeasonProgressV5Record | null;
  nationPack: AnyNationPack;
  finished: boolean;
};

/** World state V28: the season's home-based players, made again once an opening. */
const homeBasedOf = new WeakMap<TieredOpeningState, ReadonlyMap<string, Player>>();
function homePlayers({ opening, nationPack }: ViewContext, nationOf: (id: string) => NationId | null): ReadonlyMap<string, Player> {
  if (!isRealNationPack(nationPack)) return new Map();
  let found = homeBasedOf.get(opening);
  if (!found) {
    const all = homeBasedPlayers({ pack: nationPack, baseSeed: opening.worldIdentity.baseSeed, seasonNumber: opening.currentSeasonNumber, calendarYear: opening.currentCalendarYear }, nationClubCounts(opening.lifecycle.activeWorld.players, nationOf));
    homeBasedOf.set(opening, found = new Map([...all.values()].flat().map((p) => [p.playerId, p])));
  }
  return found;
}

/** Names and lookups shared by every view of one save. */
export function contextHelpers(ctx: ViewContext) {
  const { opening, nationPack } = ctx;
  const world = opening.lifecycle.activeWorld;
  const teams = new Map(world.teams.map((t) => [t.teamId, t]));
  const players = new Map(world.players.map((p) => [p.playerId, p]));
  const real = isRealNationPack(nationPack) ? nationPack : null;
  const grounds = new Map([...world.grounds, ...(real?.nations.flatMap((n) => n.venues) ?? [])].map((g) => [g.groundId as string, g.name]));
  const nations = new Map(nationPack.nations.map((n) => [n.nationId as string, n.name]));
  const nationOf = tieredSaveNationOf(opening, nationPack); // stage E2b: with created players' nations
  const home = homePlayers(ctx, nationOf);
  const clubOf = new Map<string, string>();
  for (const t of world.teams) for (const id of t.squadIds) clubOf.set(id, t.teamId);
  const teamName = (id: string) => teams.get(id)?.name ?? id;
  const nationName = (id: string) => nations.get(id) ?? id;
  const playerName = (id: string) => players.get(id)?.name ?? home.get(id)?.name ?? id;
  /** The player's nation in words; world state V28 also knows a few countries that play no internationals here. */
  const nationText = (id: string) => { const n = nationOf(id); return n ? nationName(n) : outsideCountryOf(nationPack, id, "featuredPlayers" in opening ? opening.featuredPlayers : null) ?? "none"; };
  const lookOf = (id: string): NationLook | null => { const n = real?.nations.find((x) => x.nationId === id); return n ? { colours: n.colours, emblem: n.emblem } : null; };
  const season = opening.currentSeason;
  const returnRound = (windowIndex: number) => season.calendar.windows.find((w) => w.windowIndex === windowIndex)!.returnRound;
  /** A call-up covering any of `dates` (null dates are skipped), as the selection room shows it. */
  const dutyOn = (playerId: string, ...dates: (string | null)[]): DutyView | null => {
    if (!ctx.progress) return null;
    const entry = ctx.progress.callUps.entries.find((e) => e.playerId === playerId && dates.some((date) => date !== null && e.startDate <= date && date <= e.endDate));
    return entry ? { nation: nationName(entry.nationId), returnRound: returnRound(entry.windowIndex) } : null;
  };
  /**
   * Stage 7A: how the user's club sees a player: exactly for its own squad (item 61); for anyone else, its scouted
   * ranges in a career with scouting, or null in a career saved before scouting.
   */
  const userClubId = opening.controlledTeamId;
  const ownSquad = new Set(userClubId === null ? [] : teams.get(userClubId)?.squadIds ?? []);
  const scouting = "scouting" in opening ? opening.scouting : null;
  const userScouting = scouting && userClubId !== null ? scouting.clubs.find((c) => c.teamId === userClubId) ?? null : null;
  const knowledge = userScouting ? knowledgeOf(userScouting) : null;
  const seen = new Map([...(knowledge?.values() ?? [])].map((e) => [e[0], e[1]] as const));
  const scoutedBy = (player: Player): ScoutedPlayer | null => {
    if (ownSquad.has(player.playerId)) return exactScoutedPlayer(player);
    if (!knowledge) return null;
    return scoutPlayerForClub({ player, ownSquadIds: ownSquad, knowledge });
  };
  return { world, teams, players, grounds, teamName, nationName, playerName, nationText, lookOf, home, clubOf, dutyOn, season, scoutedBy, userScouting, seen, ownSquad };
}

export function tierTablesView(ctx: ViewContext, userId: string | null): TierTableView[] {
  const h = contextHelpers(ctx);
  return h.season.tiers.map((tier, i) => {
    const completions: readonly TieredSeasonCompletion[] = ctx.progress ? ctx.progress.tierCompletions[i]! : [];
    const rows = tableRows(i + 1, tierTable(tier.teamIds, completions), h.teamName, userId, ctx.finished);
    return { tierNumber: i + 1, rows, champion: ctx.finished ? rows[0]!.name : null };
  });
}

export function resultsView(ctx: ViewContext, userId: string | null): ResultLineView[][] {
  const h = contextHelpers(ctx);
  const kept = new Map((ctx.progress?.keepRecords ?? []).map((r) => [r.fixtureId, r.keepsArchive]));
  return h.season.tiers.map((_, i) => ((ctx.progress ? ctx.progress.tierCompletions[i]! : []) as readonly TieredSeasonCompletion[]).map((c) => ({
    fixtureId: c.fixtureId, round: c.roundNumber, date: c.matchDayDate, text: tierResultText(c, h.teamName),
    involvesUser: c.homeTeamId === userId || c.awayTeamId === userId, kept: kept.get(c.fixtureId) ?? false, ...(tierFixturePlayed(c) ? {} : { washedOut: true as const }),
  })));
}

export function internationalsView(ctx: ViewContext, userId: string | null): InternationalsView {
  const h = contextHelpers(ctx);
  const calendar = h.season.calendar;
  const completions: readonly T20InternationalMatchCompletion[] = ctx.progress?.internationalCompletions ?? [];
  const byFixture = new Map(completions.map((c) => [c.internationalFixtureId, c]));
  const kept = new Map((ctx.progress?.keepRecords ?? []).map((r) => [r.fixtureId, r.keepsArchive]));
  const fixtures = new Map(calendar.fixtures.map((f) => [f.internationalFixtureId, f]));
  const named = new Set<number>(ctx.progress?.callUps.windowsNamed ?? []);
  const windows = calendar.windows.map((w): InternationalWindowView => ({
    windowIndex: w.windowIndex, namingDate: w.namingDate, awayFrom: w.unavailableFromDate, awayTo: w.unavailableToDate,
    roundsMissed: `${w.clubRoundsMissed[0]} and ${w.clubRoundsMissed[1]}`, returnRound: w.returnRound, named: named.has(w.windowIndex),
    note: `Squads ${named.has(w.windowIndex) ? "were named" : "are named"} on ${formatGameDate(w.namingDate)}. Players called up miss club rounds ${w.clubRoundsMissed[0]} and ${w.clubRoundsMissed[1]} (${formatGameDate(w.unavailableFromDate)} to ${formatGameDate(w.unavailableToDate)}) and are back for round ${w.returnRound}.`,
    series: w.series.map((s) => {
      let hostWins = 0, awayWins = 0, played = 0;
      const matches = s.fixtureIds.map((id) => {
        const f = fixtures.get(id)!;
        const c = byFixture.get(id);
        if (c) {
          played += 1;
          if (c.scorecard.result.kind === "WIN") { if (c.scorecard.result.winnerTeamId === s.hostNationId) hostWins += 1; else awayWins += 1; }
        }
        return {
          fixtureId: id, matchNumber: f.matchNumber, date: f.matchDate, venue: h.grounds.get(f.groundId) ?? f.groundId,
          result: c ? resultText(c.scorecard, c.hostNationId, c.awayNationId, h.nationName) : null, kept: c ? (kept.get(id) ?? false) : null,
        };
      });
      return {
        seriesIndex: s.seriesIndex, host: h.nationName(s.hostNationId), away: h.nationName(s.awayNationId), matches,
        score: played === 0 ? null : `${h.nationName(s.hostNationId)} ${hostWins}, ${h.nationName(s.awayNationId)} ${awayWins}${played < 3 ? `, after ${played} of 3` : ""}`,
      };
    }),
  }));
  const real = isRealNationPack(ctx.nationPack) ? ctx.nationPack : null;
  const known = (id: string) => { const p = h.players.get(id), scouted = p && h.scoutedBy(p); return { role: ROLE_LABEL[(p ?? h.home.get(id))?.role ?? ""] ?? "", ratings: scouted ? ratingsText(scouted) : NOT_SCOUTED }; };
  const squads = (ctx.progress?.squads ?? []).map((sq): NationalSquadView => ({
    nation: h.nationName(sq.nationId), windowIndex: sq.windowIndex, short: sq.playerIds.length < 13, look: h.lookOf(sq.nationId),
    players: sq.playerIds.map((id) => {
      const club = h.clubOf.get(id) ?? "", homeBased = h.home.has(id);
      return {
        playerId: id, name: h.playerName(id), ...known(id), club: homeBased ? "home-based" : real ? `${h.teamName(club)}, tier ${h.season.tiers.findIndex((t) => (t.teamIds as readonly string[]).includes(club)) + 1}` : h.teamName(club), isUserClub: club === userId,
        homeBased, junior: "juniorId" in sq && sq.juniorId === id,
        cover: id === sq.keeperCoverId ? "Keeper cover" : id === sq.bowlerCoverId ? "Bowling cover" : null,
      };
    }),
  }));
  const userNations = new Set((ctx.progress?.callUps.entries ?? []).filter((e) => e.clubTeamId === userId).map((e) => h.nationName(e.nationId)));
  const table = nationsTable(ctx.nationPack.nations.map((n) => n.nationId), completions).map((row) => ({
    rank: row.rank, nation: h.nationName(row.teamId), played: row.played, won: row.wins, lost: row.losses, tied: row.ties, noResults: row.noResults,
    nrr: nrrText(row.nrrX1000), hasUserPlayer: userNations.has(h.nationName(row.teamId)),
  }));
  const nations = tieredSaveNations(ctx.opening);
  const opened = real && nations ? openingNationRanking(real, nations) : null;
  const ranking = opened && nationRankingAfter(opened, completions).map((r, i): NationRankView => ({
    place: i + 1, nation: h.nationName(r.nationId), points: r.points, moved: opened.findIndex((x) => x.nationId === r.nationId) - i, look: h.lookOf(r.nationId)!, hasUserPlayer: userNations.has(h.nationName(r.nationId)),
  }));
  return { windows, squads, table, played: completions.length, ranking };
}

/** The latest innings and spells of the season's recorded club matches, oldest first. */
export function recentClubDays(completions: readonly TieredSeasonCompletion[], playerId: string): RecentDays {
  return recentDays(completions.filter(tierFixturePlayed).sort((a, b) => (a.matchDayDate < b.matchDayDate ? -1 : a.matchDayDate > b.matchDayDate ? 1 : 0)).map((c) => c.scorecard), playerId);
}

/** A player's club matches this season, or the finished seasons before the first of this one; null when there are none. */
export function clubFigures(ctx: ViewContext): (playerId: string) => ClubFigures | null {
  const completions = (ctx.progress?.tierCompletions ?? []).flat() as readonly TieredSeasonCompletion[];
  const thisSeason = new Map(tierSeasonPlayers(completions.filter(tierFixturePlayed)).map((s) => [s.playerId, s]));
  return (id) => {
    const now = thisSeason.get(id);
    if (now && now.matches > 0) return { label: "This season", sums: addSeason(emptyStats(), now) };
    const past = clubCareer(ctx, id);
    return past.matches > 0 ? { label: "Career", sums: past } : null;
  };
}

export function clubPlayersView(ctx: ViewContext, clubId: string, nextDate: string | null, fresh: readonly (Freshness & { playerId: string })[] | null = null): ClubPlayerView[] {
  const h = contextHelpers(ctx);
  const freshness = new Map((fresh ?? []).map(({ playerId, tiredPercent, level, label, text }) => [playerId, { tiredPercent, level, label, text }]));
  const date = h.season.careerState.startDate;
  const completions = (ctx.progress?.tierCompletions ?? []).flat() as readonly TieredSeasonCompletion[];
  const played = completions.filter(tierFixturePlayed);
  const figuresOf = clubFigures(ctx);
  const factsOf = (p: Player): PlayerFactsView | null => {
    if (!h.ownSquad.has(p.playerId)) return null;
    const skills = p.skills.T20!, known = exactScoutedPlayer(p).ratings;
    return {
      ...pickSkills(skills), role: p.role, batHand: p.batHand, bowlHand: p.bowlHand, bowlingStyle: p.bowlingStyle, rotation: skills.rotation, timing: skills.timing,
      variation: skills.variation, stamina: skills.stamina, bat: known.batting[0], bowl: known.bowling[0], fielding: known.fielding[0], keeping: known.keeping[0], figures: figuresOf(p.playerId),
      days: recentClubDays(completions, p.playerId), lately: ballsLately(played, p.playerId, nextDate),
      ...(freshness.has(p.playerId) ? { freshness: freshness.get(p.playerId)! } : {}),
    };
  };
  const positions = tieredSavePositions(ctx.opening);
  return (h.teams.get(clubId)?.squadIds ?? []).map((id) => {
    const p = h.players.get(id);
    return {
      playerId: id, name: p?.name ?? id, role: ROLE_LABEL[p?.role ?? ""] ?? "", nation: h.nationText(id),
      age: p ? ageOn(p.birthDate, date) : 0, duty: h.dutyOn(id, nextDate), away: h.dutyOn(id, ctx.progress?.lastPlayedDate ?? null, nextDate),
      ratings: p ? ((sc) => (sc ? ratingsText(sc) : NOT_SCOUTED))(h.scoutedBy(p)) : "", facts: p ? factsOf(p) : null,
      bowling: p ? bowlingOf(p) : "", position: positions?.positionOf(id) ?? null,
    };
  });
}

export function moneyView(ctx: ViewContext, clubId: string): MoneyView {
  const economy = ctx.opening.economy;
  const budget = economy.clubBudgets.find((b) => b.teamId === clubId)!;
  const tierNumber = TIER_IDS.indexOf(budget.tierId) + 1;
  return {
    tierNumber, tierBudgetK: budget.tierBudgetK, cushionK: budget.cushionK, cashTopUpK: budget.cashTopUpK, cashChargedK: budget.cashChargedK,
    budgetK: budget.annualWageBudgetK, committedK: budget.committedWagesK, deadCapK: budget.deadCapWagesK, spaceK: budget.availableWageSpaceK, basis: budget.basis,
    balanceK: economy.cash.balances.find((b) => b.teamId === clubId)?.balanceK ?? 0,
    topUpLimitK: cashTopUpLimitK(tierNumber, economy.model), topUpLimitPercent: economy.model.cashTopUpLimitPercent,
    topUpSetting: settingLabel(economy.cash.userTopUpSetting), titleBonusK: economy.model.titleBonusK, assistingFeeK: economy.model.assistingFeeK,
    cashLines: economy.cash.ledger.filter((e) => e.teamId === clubId).map((e) => ({
      seasonNumber: e.seasonNumber, date: e.date, label: CASH_LABEL[e.type] ?? e.type, creditK: e.creditK, debitK: e.debitK, balanceAfterK: e.balanceAfterK,
    })),
  };
}

export function contractsView(ctx: ViewContext, clubId: string): ContractView[] {
  const h = contextHelpers(ctx);
  return ctx.opening.economy.contracts.filter((c) => c.teamId === clubId)
    .map((c) => ({ playerId: c.playerId, name: h.playerName(c.playerId), wageK: c.annualWageK, expiresAfterSeason: c.expiresAfterSeasonNumber }))
    .sort((a, b) => b.wageK - a.wageK || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export function clubBudgetsView(ctx: ViewContext, clubId: string): ClubBudgetRowView[] {
  const h = contextHelpers(ctx);
  const economy = ctx.opening.economy;
  const balance = new Map(economy.cash.balances.map((b) => [b.teamId, b.balanceK]));
  return economy.clubBudgets.map((b) => ({
    teamId: b.teamId, name: h.teamName(b.teamId), tierNumber: TIER_IDS.indexOf(b.tierId) + 1, budgetK: b.annualWageBudgetK, basis: BASIS_LABEL[b.basis],
    committedK: b.committedWagesK, balanceK: balance.get(b.teamId) ?? 0, isUser: b.teamId === clubId,
  })).sort((a, b) => a.tierNumber - b.tierNumber || b.budgetK - a.budgetK || (a.name < b.name ? -1 : 1));
}

export function lastChampionsView(ctx: ViewContext): LastChampionsView {
  const last = ctx.opening.careerProjection.rollOfHonour.at(-1);
  if (!last) return null;
  const h = contextHelpers(ctx);
  return { seasonNumber: last.seasonNumber, champions: last.tierChampionTeamIds.map(h.teamName) as [string, string, string] };
}

/**
 * A player's profile: club statistics (this season, and every finished season from the career projection) kept apart
 * from international statistics (this season, and each finished season read from its record when the page asks).
 */
export function playerProfileView(ctx: ViewContext, playerId: string, finishedInternationals: readonly (readonly SeasonPlayerStats[])[], nextDate: string | null): PlayerProfileView {
  const h = contextHelpers(ctx);
  const p = h.players.get(playerId);
  if (!p) throw new Error("This player is not with a club in this career.");
  const clubThis = tierSeasonPlayers(((ctx.progress?.tierCompletions ?? []).flat() as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed)).find((s) => s.playerId === playerId);
  const clubCareerFinished = clubCareer(ctx, playerId);
  const intlThis = tierSeasonPlayers(ctx.progress?.internationalCompletions ?? []).find((s) => s.playerId === playerId);
  const intlFinished = finishedInternationals.reduce((total, season) => addSeason(total, season.find((s) => s.playerId === playerId)), emptyStats());
  const intlCareer = addSeason(intlFinished, intlThis);
  const club = h.clubOf.get(playerId) ?? "";
  const about = playerQuirk(p, p.skills.T20);
  return {
    quirk: about && { quirk: about.quirk, freak: h.ownSquad.has(playerId) ? about.freak : null },
    playerId, name: p.name, role: ROLE_LABEL[p.role] ?? p.role, batting: p.batHand === "L" ? "Left-hand batter" : "Right-hand batter",
    bowling: bowlingOf(p), position: tieredSavePositions(ctx.opening)?.positionOf(playerId) ?? null,
    age: ageOn(p.birthDate, h.season.careerState.startDate), club: h.teamName(club), nation: h.nationText(playerId), caps: intlCareer.matches,
    duty: h.dutyOn(playerId, ctx.progress?.lastPlayedDate ?? null, nextDate),
    club_lines: [statLine("This season", addSeason(emptyStats(), clubThis)), statLine("Career", addSeason(clubCareerFinished, clubThis))],
    international_lines: [statLine("This season", addSeason(emptyStats(), intlThis)), statLine("Career", intlCareer)],
    ratings: (() => { const scouted = h.scoutedBy(p); return scouted ? ratingsText(scouted) : null; })(),
  };
}

/**
 * Stage 7A: the user's scouting: this season's level, the standing order for the next pre-season, the levels on offer,
 * and the free agents as ranges. Null for a career saved before scouting.
 */
export function scoutingView(ctx: ViewContext): ScoutingView | null {
  const opening = ctx.opening;
  if (!("scouting" in opening)) return null;
  const h = contextHelpers(ctx);
  const club = h.userScouting;
  if (!club) return null;
  const config = opening.scouting.config;
  const date = h.season.careerState.startDate;
  const text = (p: Player) => ((sc) => (sc ? ratingsText(sc) : NOT_SCOUTED))(h.scoutedBy(p));
  const figuresOf = clubFigures(ctx);
  // Stage 7D: targeted scouting (world state V13). The page gets names and ranges only, never a true value (item 59).
  let targeting: ScoutingView["targeting"] = null;
  if ("targets" in club && "targets" in config) {
    const picked = club.targets as readonly ScoutingTarget[];
    const rule = config.targets.find((t) => t.level === club.level)!;
    const slotsLeft = rule.slots - picked.length;
    const cashK = opening.economy.cash.balances.find((b) => b.teamId === club.teamId)!.balanceK;
    const canPick = !ctx.progress && slotsLeft > 0 && cashK >= config.targetFeeK;
    const rounds = h.season.tiers[0].schedule.rounds.length;
    const shown = (p: Player) => ({ playerId: p.playerId, name: p.name, role: ROLE_LABEL[p.role] ?? p.role, ratings: text(p) });
    const taken = new Set(picked.map((t) => t[0]));
    const fas = opening.economy.freeAgents.map((f) => f.player);
    const pickable = (ps: readonly Player[]) => ps.filter((p) => !taken.has(p.playerId)).map(shown);
    targeting = {
      note: `${SCOUTING_LABEL[club.level]} scouting gives ${rule.slots} target ${rule.slots === 1 ? "slot" : "slots"} this season, ${slotsLeft} left. Each target costs ${money(config.targetFeeK)} from club cash (${money(cashK)} now) and can be bought only before the season's first match. ` +
        `At the next rollover a target's range narrows by ${config.targetNarrowPointsPerRound} point for each of the season's ${rounds} rounds, down to ${rule.floorWidth} wide, drawn inside the range you hold; then the target ends.`,
      slotsLeft, feeK: config.targetFeeK, canPick,
      targets: picked.map(([id]) => {
        const p = h.players.get(id) ?? fas.find((f) => f.playerId === id)!;
        return { ...shown(p), club: h.clubOf.has(id) ? h.teamName(h.clubOf.get(id)!) : "Free agent" };
      }),
      groups: !canPick ? [] : [
        { label: "Free agents", players: pickable(fas) },
        ...h.season.tiers.flatMap((tier, i) => tier.teamIds.filter((id) => id !== club.teamId).map((id) => ({
          label: `Tier ${i + 1}: ${h.teamName(id)}`, players: pickable(h.teams.get(id)!.squadIds.map((pid) => h.players.get(pid)!)),
        }))),
      ],
    };
  }
  return {
    targeting,
    level: SCOUTING_LABEL[club.level]!, feeK: club.feeK, setting: SCOUTING_LABEL[opening.scouting.userLevelSetting]!, settingLevel: opening.scouting.userLevelSetting,
    levels: config.levels.map((rule) => ({
      level: rule.level, label: SCOUTING_LABEL[rule.level]!, feeK: rule.feeK,
      widths: `${scoutingRangeWidth(config, rule.level, 0)} points wide unseen, down to ${rule.floorWidth}`,
    })),
    freeAgents: opening.economy.freeAgents.map((fa) => ({
      playerId: fa.playerId, name: fa.player.name, role: ROLE_LABEL[fa.player.role] ?? fa.player.role, age: ageOn(fa.player.birthDate, date),
      seen: h.seen.get(fa.playerId) ?? 0, ratings: text(fa.player), figures: figuresOf(fa.playerId),
    })),
  };
}

/** International statistics of one finished season, from its record's completions. */
export function finishedSeasonInternationals(record: CompletedTieredSeasonRecord): SeasonPlayerStats[] {
  return tierSeasonPlayers(record.internationalCompletions);
}

/** One finished season for the history screen: the user's tier, final place and movement, and each tier's champion. */
export function historyRow(ctx: ViewContext, record: CompletedTieredSeasonRecord, userId: string | null): HistoryRowView {
  const h = contextHelpers(ctx);
  const tierIndex = userId === null ? -1 : record.tiers.findIndex((t) => t.table.some((r) => r.teamId === userId));
  const tier = tierIndex >= 0 ? record.tiers[tierIndex]! : null;
  const position = tier ? tier.table.find((r) => r.teamId === userId)!.rank : null;
  const movement = !tier || userId === null ? "none"
    : tier.promotedTeamIds.includes(userId) ? `Promoted to tier ${tierIndex}`
    : tier.relegatedTeamIds.includes(userId) ? `Relegated to tier ${tierIndex + 2}`
    : `Stayed in tier ${tierIndex + 1}`;
  return {
    seasonNumber: record.seasonNumber, calendarYear: record.calendarYear, tierNumber: tier ? tierIndex + 1 : null, position, movement,
    champions: record.tiers.map((t) => h.teamName(t.championTeamId)) as [string, string, string], userWonTier: tier !== null && tier.championTeamId === userId,
  };
}

/**
 * Plan step 5, stage 5A (docs/pavilion/step5/STAGE5A_REPLAY_VIEWER.md): a kept tier match, replayed from its saved
 * archive by the eight-team career's checked replay (`replayCompletedLifecycleMatchEventArchive`), as plain text for the
 * page. Each ball is [event sequence, ball, striker, bowler, runs, wicket]. Read only: nothing is written.
 */
export type ReplayBall = [number, string, string, string, number, string];
/**
 * Stage 7A (owner item 65): the page gets no session (it holds every player's true ratings). The worker keeps it and
 * answers each "Why?" itself, with the ratings of every player outside the user's squad removed; `scouted` holds the
 * user's club's range text for those players, shown instead.
 */
export type ReplayView = { fixtureId: string; title: string; lines: string[]; record: string; innings: { caption: string; balls: ReplayBall[] }[]; names: Record<string, string>; scouted: Record<string, string> };

export function replayView(
  completion: T20TierMatchCompletion,
  replay: { session: T20Session; scorecard: T20Scorecard; eventCount: number; finalEventHash: string; deliveries: readonly { sequence: number; inningsIndex: number; over: number; ballInOver: number; bowlerId: string; strikerId: string; totalRuns: number; wicketKind: string | null }[] },
  names: Record<string, string>,
  scouted: Record<string, string>,
  reviews: ReturnType<typeof replayReviews> | null = null,
): ReplayView {
  const name = (id: string) => names[id] ?? id;
  return {
    fixtureId: completion.fixtureId,
    title: `Match replay: round ${completion.roundNumber}, ${name(completion.homeTeamId)} v ${name(completion.awayTeamId)}`,
    lines: [
      `${formatGameDate(completion.matchDayDate)}. ${resultText(replay.scorecard, completion.homeTeamId, completion.awayTeamId, name)}.`,
      completion.source === "USER_MATCH" ? "You played this match." : "The computer played this match.",
      `Replayed from this save: ${replay.deliveries.length} balls. Viewing it changes nothing in the career.`,
      ...(reviews?.lines ?? []),
    ],
    record: `${replay.eventCount} events, ${replay.deliveries.length} deliveries, final event hash ${replay.finalEventHash.slice(0, 16)}.`,
    innings: replay.scorecard.innings.map((inn, i) => ({
      caption: `Innings ${i + 1}: ${name(inn.battingTeamId)} ${inn.runs}/${inn.wickets} (${inn.overs} overs)`,
      balls: replay.deliveries.filter((d) => d.inningsIndex === i).map((d): ReplayBall => [
        d.sequence, `${d.over}.${d.ballInOver}`, name(d.strikerId), name(d.bowlerId), d.totalRuns, [...(d.wicketKind === null ? [] : [d.wicketKind.toLowerCase().replaceAll("_", " ")]), ...(reviews?.changed.has(d.sequence) ? [reviews.changed.get(d.sequence)!] : [])].join(", "),
      ]),
    })),
    names,
    scouted,
  };
}
