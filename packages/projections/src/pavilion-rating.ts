/**
 * The Pavilion Rating (owner item 294): how good a career's Twenty20 players have been, from 0 to 999, worked out from
 * finished matches only. It never reads a hidden skill number, stores nothing, and is rebuilt whenever it is shown, so it
 * needs no save version. Design and constants: docs/pavilion/step13/HALL_OF_FAME_DESIGN.md and HALL_OF_FAME_SCALE.md.
 *
 * Every step is whole-number arithmetic, so the same matches always give the same ratings.
 */
import { compareCodePoints, type CareerMatchDigest, type T20SeasonMatchCompletion } from "@lcxxvi/contracts";

export const PAVILION_RATING_VERSION = "LC_PAVILION_RATING_V1" as const;

export const PAVILION_DISCIPLINES = ["BATTING", "BOWLING", "FIELDING", "KEEPING"] as const;
export type PavilionDiscipline = (typeof PAVILION_DISCIPLINES)[number];

/** What an average player did in one season of a competition. Fielding and keeping points are in thousandths. */
export type PavilionPar = {
  readonly batting: { readonly runs: number; readonly innings: number; readonly balls: number };
  readonly bowling: { readonly conceded: number; readonly balls: number; readonly wickets: number };
  readonly fieldingX1000: number;
  readonly keepingX1000: number;
};

/**
 * Where a match was played, in a career with more than one standard of cricket. Each level has its own average player.
 * `factors`, in thousandths, turn a good performance there into what it would be worth at the top level.
 */
export type PavilionLevel = { readonly firstPar: PavilionPar; readonly factors: Readonly<Record<PavilionDiscipline, number>> };

export type PavilionMatch = Pick<T20SeasonMatchCompletion, "fixtureId" | "fixtureOrdinal" | "matchDayDate" | "selectedTeams" | "scorecard"> & { readonly level?: string };
export type PavilionSeason = {
  readonly seasonNumber: number;
  readonly calendarYear: number;
  readonly complete: boolean;
  readonly matches: readonly PavilionMatch[];
};

/** The plain figures behind a rating. Only the ones for its own discipline move. */
export type PavilionFigures = {
  runs: number; outs: number; ballsFaced: number;
  conceded: number; ballsBowled: number; wickets: number;
  catches: number; stumpings: number; runOuts: number;
};
export type PavilionPlayer = {
  readonly playerId: string;
  readonly teamId: string;
  /** The level last played at; absent in a career with one. */
  readonly level?: string;
  /** Innings, spells or matches that counted. */
  readonly appearances: number;
  readonly qualified: boolean;
  readonly rating: number;
  /** The highest rating after any match once qualified; null until then. */
  readonly peak: { readonly rating: number; readonly date: string; readonly seasonNumber: number; readonly calendarYear: number; readonly teamId: string; readonly level?: string } | null;
  readonly firstYear: number;
  readonly lastYear: number;
  readonly lastSeasonNumber: number;
  /** The rating at the end of each season the player appeared in. */
  readonly seasons: readonly { readonly seasonNumber: number; readonly calendarYear: number; readonly rating: number; readonly level?: string }[];
  readonly figures: Readonly<PavilionFigures>;
};
/** One holder of the all-time record: when they took it, and the best they reached while they held it. */
export type PavilionRecord = { readonly playerId: string; readonly teamId: string; readonly date: string; readonly calendarYear: number; readonly rating: number };
/** A place in the list as it stood when a season ended. */
export type PavilionPlace = { readonly playerId: string; readonly teamId: string; readonly rating: number; readonly level?: string };
export type PavilionBoard = {
  readonly discipline: PavilionDiscipline;
  readonly greatestEver: readonly PavilionPlayer[];
  readonly greatestNow: readonly PavilionPlayer[];
  readonly provisional: readonly PavilionPlayer[];
  readonly records: readonly PavilionRecord[];
  /** The best at the end of each finished season, with the ten best of that day in `top`. */
  readonly seasonLeaders: readonly (PavilionPlace & { readonly seasonNumber: number; readonly calendarYear: number; readonly top: readonly PavilionPlace[] })[];
  /** Players named in `top` or `records` who are on no list above, when the lists were cut short. */
  readonly others?: readonly PavilionPlayer[];
};
export type PavilionHall = {
  readonly ratingVersion: typeof PAVILION_RATING_VERSION;
  readonly boards: Readonly<Record<PavilionDiscipline, PavilionBoard>>;
  /** Finished matches whose catches could not be counted. */
  readonly matchesWithoutFielding: number;
  /** What it takes to be ranked here. */
  readonly needed: Readonly<Record<PavilionDiscipline, number>>;
  /** What the next season will be judged against at each level: the last finished season's average player. */
  readonly nextPars: Readonly<Record<string, PavilionPar>>;
};

type Rule = { readonly fade: readonly [bigint, bigint]; readonly steady: bigint; readonly curve: number; readonly needed: number };
/** `fade` is how much of the past is kept each time, `steady` how strongly a newcomer starts at average. */
const RULES: Readonly<Record<PavilionDiscipline, Rule>> = {
  BATTING: { fade: [19n, 20n], steady: 5n, curve: 2, needed: 20 },
  BOWLING: { fade: [19n, 20n], steady: 5n, curve: 3, needed: 400 },
  FIELDING: { fade: [59n, 60n], steady: 20n, curve: 2, needed: 40 },
  KEEPING: { fade: [59n, 60n], steady: 20n, curve: 2, needed: 25 },
};

/** What a player must do before being ranked: innings, legal balls, matches in the field, matches as keeper. */
export const PAVILION_NEEDED: Readonly<Record<PavilionDiscipline, number>> = {
  BATTING: RULES.BATTING.needed, BOWLING: RULES.BOWLING.needed, FIELDING: RULES.FIELDING.needed, KEEPING: RULES.KEEPING.needed,
};

/** Used for a career's first season only; later seasons are judged against the season before. Measured: HALL_OF_FAME_SCALE.md. */
export const PAVILION_FIRST_SEASON_PAR: PavilionPar = {
  batting: { runs: 16836, innings: 922, balls: 12761 },
  bowling: { conceded: 17049, balls: 12698, wickets: 666 },
  fieldingX1000: 4039,
  keepingX1000: 14080,
};

const ONE_LEVEL = "";
const LEVEL_FACTORS = { BATTING: 1000, BOWLING: 1000, FIELDING: 1000, KEEPING: 1000 } as const;

/** a divided by b, to the nearest whole number with halves up. b is above zero. */
function div(a: bigint, b: bigint): bigint {
  const top = 2n * a + b, bottom = 2n * b, whole = top / bottom;
  return top < 0n && whole * bottom !== top ? whole - 1n : whole;
}

export function battingPoints(par: PavilionPar["batting"], runs: number, balls: number, out: boolean): readonly [bigint, bigint] {
  const R = BigInt(par.runs), I = BigInt(par.innings), B = BigInt(par.balls), r = BigInt(runs), b = BigInt(balls);
  const share = div(1000n * b * I, B);
  return [div(1000n * I * (4n * B * r + 2n * (r * B - b * R)), 4n * B * R), out || share > 1000n ? 1000n : share];
}
export function bowlingPoints(par: PavilionPar["bowling"], wickets: number, balls: number, conceded: number): readonly [bigint, bigint] {
  const C = BigInt(par.conceded), L = BigInt(par.balls), W = BigInt(par.wickets), w = BigInt(wickets), b = BigInt(balls), c = BigInt(conceded);
  return [div(1000n * (w * C * L + b * C * W - c * L * W), 24n * C * W), div(1000n * b, 24n)];
}

/** The rating for a running total of points and weight. */
export function pavilionRating(discipline: PavilionDiscipline, points: bigint, weight: bigint): number {
  const { steady, curve } = RULES[discipline];
  const form = div(1000n * (points + 1000n * steady), weight + 1000n * steady);
  if (form <= 0n) return 0;
  const top = form ** BigInt(curve);
  const rating = Number((1000n * top) / (top + 1000n ** BigInt(curve)));
  return Math.min(999, rating);
}

type Running = {
  playerId: string; teamId: string; level?: string; points: bigint; weight: bigint; appearances: number; sample: number; rating: number;
  peak: PavilionPlayer["peak"]; firstYear: number; lastYear: number; lastSeasonNumber: number;
  seasons: PavilionPlayer["seasons"][number][]; figures: PavilionFigures;
};
const NO_FIGURES: PavilionFigures = { runs: 0, outs: 0, ballsFaced: 0, conceded: 0, ballsBowled: 0, wickets: 0, catches: 0, stumpings: 0, runOuts: 0 };

export type PavilionFeat = { discipline: PavilionDiscipline; playerId: string; teamId: string; sample: number; figures: Partial<PavilionFigures>; byes: number };

/** What each player did in one match, before it is measured against par. A match that never started gives none. */
export function pavilionFeats(match: PavilionMatch, digest: CareerMatchDigest | undefined): PavilionFeat[] {
  const feats: PavilionFeat[] = [], played = match.scorecard.innings.filter((innings) => innings.legalBalls > 0);
  for (const innings of played) {
    for (const [playerId, b] of Object.entries(innings.batting)) {
      if (b.dismissed || b.ballsFaced > 0) feats.push({ discipline: "BATTING", playerId, teamId: innings.battingTeamId, sample: 1, byes: 0, figures: { runs: b.runs, outs: b.dismissed ? 1 : 0, ballsFaced: b.ballsFaced } });
    }
    for (const [playerId, b] of Object.entries(innings.bowling)) {
      if (b.legalBalls > 0) feats.push({ discipline: "BOWLING", playerId, teamId: innings.bowlingTeamId, sample: b.legalBalls, byes: 0, figures: { conceded: b.runsConceded, ballsBowled: b.legalBalls, wickets: b.wickets } });
    }
    const side = match.selectedTeams.find((team) => team.teamId === innings.bowlingTeamId);
    if (!digest || !side) continue;
    for (const playerId of side.playerIds) {
      const f = digest.fielding.find((row) => row.playerId === playerId), keeper = playerId === side.keeperId;
      feats.push({ discipline: keeper ? "KEEPING" : "FIELDING", playerId, teamId: side.teamId, sample: 1, byes: keeper ? innings.extras.byes : 0, figures: { catches: f?.catches ?? 0, stumpings: f?.stumpings ?? 0, runOuts: f?.runOuts ?? 0 } });
    }
  }
  return feats;
}
const handsPoints = (feat: PavilionFeat) => 10 * feat.figures.catches! + 12 * feat.figures.stumpings! + 14 * feat.figures.runOuts! - feat.byes;

/** What an average player did across these matches; a part with nothing to measure keeps the par before it. */
export function pavilionPar(feats: readonly PavilionFeat[], before: PavilionPar): PavilionPar {
  const batting = { runs: 0, innings: 0, balls: 0 }, bowling = { conceded: 0, balls: 0, wickets: 0 }, hands = { FIELDING: [0, 0], KEEPING: [0, 0] };
  for (const feat of feats) {
    const f = feat.figures;
    if (feat.discipline === "BATTING") { batting.runs += f.runs!; batting.innings += 1; batting.balls += f.ballsFaced!; }
    else if (feat.discipline === "BOWLING") { bowling.conceded += f.conceded!; bowling.balls += f.ballsBowled!; bowling.wickets += f.wickets!; }
    else { const sum = hands[feat.discipline]; sum[0]! += handsPoints(feat); sum[1]! += 1; }
  }
  const perMatch = ([points, matches]: number[], kept: number) => (matches! > 0 && points! > 0 ? Math.max(1, Number(div(1000n * BigInt(points!), BigInt(matches!)))) : kept);
  return {
    batting: batting.runs > 0 && batting.balls > 0 ? batting : before.batting,
    bowling: bowling.conceded > 0 && bowling.wickets > 0 ? bowling : before.bowling,
    fieldingX1000: perMatch(hands.FIELDING, before.fieldingX1000),
    keepingX1000: perMatch(hands.KEEPING, before.keepingX1000),
  };
}

/** A performance's points and weight against `par`. */
export function pavilionMeasure(feat: PavilionFeat, par: PavilionPar): readonly [bigint, bigint] {
  const f = feat.figures;
  if (feat.discipline === "BATTING") return battingPoints(par.batting, f.runs!, f.ballsFaced!, f.outs! > 0);
  if (feat.discipline === "BOWLING") return bowlingPoints(par.bowling, f.wickets!, f.ballsBowled!, f.conceded!);
  return [div(1_000_000n * BigInt(handsPoints(feat)), BigInt(feat.discipline === "KEEPING" ? par.keepingX1000 : par.fieldingX1000)), 1000n];
}

const boardsOf = <T>(make: (discipline: PavilionDiscipline) => T): Record<PavilionDiscipline, T> =>
  ({ BATTING: make("BATTING"), BOWLING: make("BOWLING"), FIELDING: make("FIELDING"), KEEPING: make("KEEPING") });
const by = <T extends { playerId: string; appearances: number }>(score: (p: T) => number) => (a: T, b: T) =>
  score(b) - score(a) || b.appearances - a.appearances || compareCodePoints(a.playerId, b.playerId);

/** Holds a career's ratings between seasons: only running totals, so the matches of a season can be let go once added. */
export type PavilionBuilder = {
  /** Adds one season, all its matches at once and seasons in order. */
  addSeason(season: PavilionSeason, digests: ReadonlyMap<string, CareerMatchDigest>): void;
  /** A copy that can go on without changing this one: finished seasons are kept, the one under way is added to a copy. */
  copy(): PavilionBuilder;
  /** `gone` are the players who are no longer in the game: they stay on the wall and leave today's list. */
  hall(gone?: ReadonlySet<string>): PavilionHall;
};
type Sums = {
  running: Record<PavilionDiscipline, Map<string, Running>>; records: Record<PavilionDiscipline, PavilionRecord[]>;
  leaders: Record<PavilionDiscipline, PavilionBoard["seasonLeaders"][number][]>; pars: Map<string, PavilionPar>; matchesWithoutFielding: number; latest: number;
};

export function createPavilionBuilder(options: Readonly<{ levels?: Readonly<Record<string, PavilionLevel>>; needed?: Readonly<Record<PavilionDiscipline, number>> }> = {}, from?: Sums): PavilionBuilder {
  const levels = options.levels ?? { [ONE_LEVEL]: { firstPar: PAVILION_FIRST_SEASON_PAR, factors: LEVEL_FACTORS } }, needed = options.needed ?? PAVILION_NEEDED;
  const sums: Sums = from ?? {
    running: boardsOf(() => new Map()), records: boardsOf(() => []), leaders: boardsOf(() => []),
    pars: new Map(Object.entries(levels).map(([level, { firstPar }]) => [level, firstPar])), matchesWithoutFielding: 0, latest: 0,
  };
  const { running, records, leaders, pars } = sums;

  function addMatch(match: PavilionMatch, season: PavilionSeason, digest: CareerMatchDigest | undefined): PavilionFeat[] {
    const { seasonNumber, calendarYear } = season, feats = pavilionFeats(match, digest), level = match.level ?? ONE_LEVEL, at = match.level === undefined ? {} : { level };
    if (feats.length > 0 && !digest) sums.matchesWithoutFielding += 1;
    for (const feat of feats) {
      const { discipline, playerId, teamId } = feat, rule = RULES[discipline], [measured, weight] = pavilionMeasure(feat, pars.get(level)!);
      const points = measured > 0n ? div(measured * BigInt(levels[level]!.factors[discipline]), 1000n) : measured;
      const row = running[discipline].get(playerId) ?? { playerId, teamId, points: 0n, weight: 0n, appearances: 0, sample: 0, rating: 0, peak: null, firstYear: calendarYear, lastYear: calendarYear, lastSeasonNumber: seasonNumber, seasons: [], figures: { ...NO_FIGURES } };
      running[discipline].set(playerId, row);
      row.points = div(row.points * rule.fade[0], rule.fade[1]) + points;
      row.weight = div(row.weight * rule.fade[0], rule.fade[1]) + weight;
      row.rating = pavilionRating(discipline, row.points, row.weight);
      Object.assign(row, { teamId, lastYear: calendarYear, lastSeasonNumber: seasonNumber, ...at });
      row.appearances += 1; row.sample += feat.sample;
      for (const [key, value] of Object.entries(feat.figures)) row.figures[key as keyof PavilionFigures] += value;
      if (row.seasons.at(-1)?.seasonNumber === seasonNumber) row.seasons.pop();
      row.seasons.push({ seasonNumber, calendarYear, rating: row.rating, ...at });
      if (row.sample < needed[discipline] || row.rating <= (row.peak?.rating ?? -1)) continue;
      row.peak = { rating: row.rating, date: match.matchDayDate, seasonNumber, calendarYear, teamId, ...at };
      const list = records[discipline], holder = list.at(-1);
      if (row.rating <= (holder?.rating ?? -1)) continue;
      if (holder?.playerId === playerId) list[list.length - 1] = { ...holder, rating: row.rating };
      // Several can pass the record on one match day: the day's best keeps it.
      else list.splice(holder?.date === match.matchDayDate ? list.length - 1 : list.length, 1, { playerId, teamId, date: match.matchDayDate, calendarYear, rating: row.rating });
    }
    return feats;
  }

  function addSeason(season: PavilionSeason, digests: ReadonlyMap<string, CareerMatchDigest>): void {
    const { seasonNumber, calendarYear } = season, played = new Map<string, PavilionFeat[]>([...pars.keys()].map((level) => [level, []]));
    const matches = [...season.matches].sort((a, b) => compareCodePoints(a.matchDayDate, b.matchDayDate) || a.fixtureOrdinal - b.fixtureOrdinal || compareCodePoints(a.fixtureId, b.fixtureId));
    for (const match of matches) played.get(match.level ?? ONE_LEVEL)!.push(...addMatch(match, season, digests.get(match.fixtureId)));
    sums.latest = Math.max(sums.latest, seasonNumber);
    if (!season.complete) return;
    for (const [level, feats] of played) pars.set(level, pavilionPar(feats, pars.get(level)!));
    for (const discipline of PAVILION_DISCIPLINES) {
      const top = [...running[discipline].values()].filter((row) => row.peak && row.lastSeasonNumber === seasonNumber).sort(by((row) => row.rating)).slice(0, 10)
        .map(({ playerId, teamId, rating, level }): PavilionPlace => ({ playerId, teamId, rating, ...(level === undefined ? {} : { level }) }));
      if (top[0]) leaders[discipline].push({ seasonNumber, calendarYear, ...top[0], top });
    }
  }

  function hall(gone?: ReadonlySet<string>): PavilionHall {
    const board = (discipline: PavilionDiscipline): PavilionBoard => {
      const players = [...running[discipline].values()].map((row): PavilionPlayer => {
        const player: Partial<Running> & { qualified: boolean } = { ...row, seasons: [...row.seasons], figures: { ...row.figures }, qualified: row.sample >= needed[discipline] };
        for (const own of ["points", "weight", "sample"] as const) delete player[own];
        return player as PavilionPlayer;
      });
      const playing = players.filter((p) => p.lastSeasonNumber >= sums.latest - 1 && !gone?.has(p.playerId));
      return {
        discipline,
        greatestEver: players.filter((p) => p.peak).sort(by((p) => p.peak!.rating)),
        greatestNow: playing.filter((p) => p.qualified).sort(by((p) => p.rating)),
        provisional: playing.filter((p) => !p.qualified).sort(by((p) => p.rating)),
        records: [...records[discipline]],
        seasonLeaders: [...leaders[discipline]],
      };
    };
    return { ratingVersion: PAVILION_RATING_VERSION, boards: boardsOf(board), matchesWithoutFielding: sums.matchesWithoutFielding, needed, nextPars: Object.fromEntries(pars) };
  }

  const copy = () => createPavilionBuilder(options, {
    ...sums, pars: new Map(pars), records: boardsOf((d) => [...records[d]]), leaders: boardsOf((d) => [...leaders[d]]),
    running: boardsOf((d) => new Map([...running[d]].map(([id, row]) => [id, { ...row, seasons: [...row.seasons], figures: { ...row.figures } }]))),
  });
  return { addSeason, copy, hall };
}

export function buildPavilionHall(input: {
  readonly seasons: readonly PavilionSeason[];
  readonly digests: ReadonlyMap<string, CareerMatchDigest>;
  readonly retiredPlayerIds?: ReadonlySet<string>;
  readonly firstPar?: PavilionPar;
}): PavilionHall {
  const builder = createPavilionBuilder(input.firstPar ? { levels: { [ONE_LEVEL]: { firstPar: input.firstPar, factors: LEVEL_FACTORS } } } : {});
  for (const season of [...input.seasons].sort((a, b) => a.seasonNumber - b.seasonNumber)) builder.addSeason(season, input.digests);
  return builder.hall(input.retiredPlayerIds);
}
