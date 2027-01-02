import type { Player, StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import {
  INTERNATIONAL_T20_CALENDAR_V2_VERSION, InternationalT20CalendarV2CoreSchema, InternationalT20CalendarV2Schema, NATION_PACK_V2_VERSION, REAL_NATION_PACK_ID, tierFixturePlayed,
  type AnyNationPack, type InternationalT20CalendarV2, type NationalityLedgerEntry, type NationId, type NationPackV2, type NationRanking, type RealNation, type T20InternationalMatchCompletion,
  type TieredCareerNations, type TieredSeasonCompletion,
} from "@lcxxvi/contracts/tiered";
import { HOME_BASED_RULE, NATION_POINTS_RULE, REAL_NATION_PACK_PINS, REAL_SELECTION_RULE, T20_TIERED_LEAGUE_COMPETITION, validateRealNationPack } from "@lcxxvi/data/tiered";
import { canonicalStateBytes, createRandomService, createStateHasher, sha256Hex } from "./determinism.js";
import { addCalendarDays, firstHalfPairings } from "./season-scheduler.js";
import { playerStatistics, type TieredPlayerStats } from "./tiered-tables.js";

/**
 * Real nations (owner decisions 274 and 275; docs/pavilion/step13/REAL_NATIONS.md), for world state V28 only: the pack, who
 * plays for whom, the home-based players, the ranking, the calendar, form and the junior place. Everything here follows from
 * the pack, the career's seed and public results; nothing draws from a match's random stream.
 */
const hash = createStateHasher().hash;
const COMPETITION = T20_TIERED_LEAGUE_COMPETITION;
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function assertNations(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_REAL_NATIONS_${code}`);
}

export const isRealNationPack = (pack: AnyNationPack): pack is NationPackV2 => "nationPackVersion" in pack && pack.nationPackVersion === NATION_PACK_V2_VERSION;

/** The pack from its pinned bytes, checked against its hashes and the world. */
export function verifyRealNationPackBytes(bytes: Readonly<Uint8Array>, world: WorldPack): NationPackV2 {
  const pins = REAL_NATION_PACK_PINS;
  assertNations(bytes.byteLength === pins.byteLength && sha256Hex(bytes) === pins.fileSha256, "BYTES_NOT_PINNED");
  const pack = validateRealNationPack(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), world);
  assertNations(sha256Hex(canonicalStateBytes(pack)) === pins.canonicalSha256, "PACK_NOT_PINNED");
  return pack;
}

/** A new career's `nations`. */
export const newCareerNations = (): TieredCareerNations => ({ pack: { nationPackId: REAL_NATION_PACK_ID, nationPackCanonicalSha256: REAL_NATION_PACK_PINS.canonicalSha256 }, seasonRankings: [] });

// ----- Who plays for whom ------------------------------------------------------------------------------------------

type Featured = Readonly<{ players: readonly Readonly<{ featuredId: string; playerId: string }>[] }> | Readonly<{ playerIds: readonly string[] }> | null | undefined;
const featuredIds = (featured: Featured): readonly string[] => (!featured ? [] : "players" in featured ? featured.players.map((p) => p.playerId) : featured.playerIds);

/** Each player's nation in a career, or null for a country outside the programme. `added` is what the career adds to the pack (`careerNationality`). */
export function careerNationOf(pack: AnyNationPack, added: Readonly<Record<string, NationId>>, featured?: Featured): (playerId: string) => NationId | null {
  // A star, a guest or a named cricketer plays in a listed player's place, so the place's country is not theirs.
  const stars = new Map<string, NationId>();
  if (isRealNationPack(pack) && featured && "players" in featured) for (const p of featured.players) {
    const nation = pack.featuredNationality[p.featuredId];
    assertNations(nation !== undefined, `FEATURED_WITHOUT_NATION:${p.featuredId}`);
    stars.set(p.playerId, nation);
  }
  return (id) => stars.get(id) ?? pack.nationality[id] ?? added[id] ?? null;
}

/** The country shown for a player who is not in the programme, or null. */
export function outsideCountryOf(pack: AnyNationPack, playerId: string, featured?: Featured): string | null {
  return isRealNationPack(pack) && !featuredIds(featured).includes(playerId) ? pack.outside[playerId] ?? null : null;
}

function draw(seed: string, entityId: string, stageName: string, drawIndex: number): number {
  return createRandomService().uint32({ seed: `${seed}:real-nations`.slice(0, 256), domain: "WORLD_GENERATION", entityId, eventOrdinal: 0, stageName, drawIndex });
}

/**
 * A new free agent's nation: a seeded draw among the nations below the number of club players they started with, each weighted
 * by how many it is short; with none short, among all eight by what they started with.
 */
export function realFreeAgentNation(pack: NationPackV2, counts: Readonly<Record<string, number>>, baseSeed: string, playerId: string): NationId {
  const short = pack.nations.map((n) => Math.max(0, n.startingClubPlayers - (counts[n.nationId] ?? 0)));
  const weights = short.some((n) => n > 0) ? short : pack.nations.map((n) => n.startingClubPlayers);
  let left = draw(baseSeed, playerId, "free-agent-nation", 0) % weights.reduce((a, b) => a + b, 0);
  const at = weights.findIndex((w) => (left -= w) < 0);
  return pack.nations[at]!.nationId;
}

/** The pack's invented names that a nation's home-based players use (0) or its new free agents (1): every other family name each, so no two people share one. */
const familiesOf = (nation: RealNation, part: 0 | 1) => nation.family.filter((_, i) => i % 2 === part);

/** The n-th of a nation's invented names, no two alike until all are used; null after that. */
function inventedName(nation: RealNation, part: 0 | 1, seed: string, n: number): string | null {
  const families = familiesOf(nation, part), { given } = nation;
  if (n >= families.length * given.length) return null;
  const f = n % families.length;
  const shift = draw(seed, `${nation.nationId}-${part}`, "invented-name", f) % given.length;
  const start = draw(seed, `${nation.nationId}-${part}`, "invented-name-start", 0) % families.length;
  return `${given[(Math.floor(n / families.length) + shift) % given.length]!} ${families[(f + start) % families.length]!}`;
}

/**
 * The names a V28 career shows for the free agents created during it, each from their own country, by id. For screens only. The
 * ledger is only ever added to, so a name never changes. Names run out after hundreds of one nation; a later one keeps the
 * generated name. Youth players are named by `tieredCreatedPlayerNames`, from their academy's country.
 */
export function realFreeAgentNames(pack: NationPackV2, ledger: readonly NationalityLedgerEntry[], baseSeed: string, reserved: Iterable<string>): ReadonlyMap<string, string> {
  const used = new Set([...reserved].map((name) => name.toLowerCase())), next = new Map<string, number>(), out = new Map<string, string>();
  for (const entry of ledger) {
    if (entry.reason === "YOUTH_PROSPECT") continue;
    const nation = pack.nations.find((n) => n.nationId === entry.nationId)!;
    for (let n = next.get(entry.nationId) ?? 0; ; n += 1) {
      const name = inventedName(nation, 1, baseSeed, n);
      if (name !== null && used.has(name.toLowerCase())) continue;
      next.set(entry.nationId, n + 1);
      if (name !== null) out.set(entry.playerId, name);
      break;
    }
  }
  return out;
}

// ----- Home-based players --------------------------------------------------------------------------------------------

type Skills = Player["skills"]["T20"];
const BATTING = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin"] as const;
const BOWLING = ["control", "movement", "variation", "stamina"] as const;
const FIELDING = ["catching", "groundFielding", "throwing"] as const;
/** How far below the nation's level each role's batting and bowling sit, about as the world's own players of that role do. */
const ROLE_LEVELS: Readonly<Record<Player["role"], readonly [batting: number, bowling: number]>> = { KEEPER: [6, 42], BATTER: [0, 40], ALLROUNDER: [7, 7], BOWLER: [32, 0] };
const PACE_AND_SPIN = ["FAST", "MEDIUM", "OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "FAST", "LEFT_ARM_WRIST", "MEDIUM"] as const;

export type HomeBasedRequest = Readonly<{ pack: NationPackV2; baseSeed: string; seasonNumber: number; calendarYear: number }>;

/** The home-based players of one nation in a season, from the pack and the career's seed alone. */
function homeBasedPlayersOf({ baseSeed, seasonNumber, calendarYear }: HomeBasedRequest, nation: RealNation): Player[] {
  const rule = HOME_BASED_RULE, firstYear = calendarYear - seasonNumber + 1;
  return rule.roles.map((role, slot): Player => {
    const young = slot === rule.youngPlace, [youngest, oldest] = rule.youngAge;
    // Each place is held by one player after another: the next joins the year after the last has played his final season.
    let generation = 0, joined = firstYear, age = 0, lastAge = 0;
    for (; ; generation += 1) {
      const who = `${nation.nationId}-${slot}-g${generation}`;
      const between = ([low, high]: readonly [number, number], stage: string) => low + (draw(baseSeed, who, stage, 0) % (high - low + 1));
      age = young ? (generation === 0 ? between(rule.youngAge, "age") : youngest) : between(generation === 0 ? rule.openingAge : rule.joiningAge, "age");
      lastAge = young ? oldest : between(rule.lastAge, "last-age");
      if (joined + lastAge - age >= calendarYear) break;
      joined += lastAge - age + 1;
    }
    const playerId = `home-${nation.nationId}-${String(slot + 1).padStart(2, "0")}-g${generation}`;
    let drawn = 0;
    const next = (sides: number) => draw(baseSeed, playerId, "player", drawn++) % sides;
    const birthYear = joined - age, ageNow = calendarYear - birthYear;
    const day = addCalendarDays(`${birthYear}-01-01`, next(365));
    const batHand = next(4) === 0 ? "L" as const : "R" as const;
    const bowls = role === "BOWLER" || role === "ALLROUNDER";
    const bowlingStyle = bowls ? PACE_AND_SPIN[slot - rule.roles.indexOf("ALLROUNDER")]! : null;
    const bowlHand = bowlingStyle === "SLOW_LEFT_ARM" || bowlingStyle === "LEFT_ARM_WRIST" || (bowlingStyle !== "OFF_SPIN" && bowlingStyle !== "LEG_SPIN" && next(5) === 0) ? "L" as const : "R" as const;
    // Two points a year short of 24, one a year past 31, and his own gift of up to five either way.
    const level = nation.homeLevel + next(11) - 5 - Math.max(0, 24 - ageNow) * 2 - Math.max(0, ageNow - 31);
    const [battingBelow, bowlingBelow] = ROLE_LEVELS[role];
    const rated = (at: number) => Math.max(15, Math.min(rule.bestRating, at + next(9) - 4));
    const skills = {
      ...Object.fromEntries(BATTING.map((k) => [k, rated(level - battingBelow)])), ...Object.fromEntries(BOWLING.map((k) => [k, rated(level - bowlingBelow)])),
      ...Object.fromEntries(FIELDING.map((k) => [k, rated(55)])), keeping: rated(role === "KEEPER" ? level : 24),
    } as Skills;
    // Names come round again only after every one has been used, some eighty seasons in the young player's place.
    const rounds = Math.floor((familiesOf(nation, 0).length * nation.given.length) / rule.roles.length);
    const name = inventedName(nation, 0, baseSeed, slot + rule.roles.length * (generation % rounds));
    assertNations(name !== null, `NAMES_USED_UP:${nation.nationId}`);
    return {
      playerId, name, birthDate: day, batHand, bowlHand, bowlingStyle, role, skills: { T20: skills, ODI: { ...skills }, RED_BALL: { ...skills } }, variations: ["stock"],
      shotSectorWeights: Array.from({ length: 8 }, () => 200 + next(800)), exposureBalls: { T20: 0, ODI: 0, RED_BALL: 0 },
      provenance: { kind: "FICTIONAL", sourceId: REAL_NATION_PACK_ID, sourceHash: REAL_NATION_PACK_PINS.fileSha256, confidenceBp: 10_000 },
    };
  });
}

/** Every home-based player of a season: those of each nation with too few players at the clubs as it opens. */
export function homeBasedPlayers(request: HomeBasedRequest, clubCounts: Readonly<Record<string, number>>): ReadonlyMap<NationId, readonly Player[]> {
  return new Map(request.pack.nations.filter((n) => (clubCounts[n.nationId] ?? 0) < HOME_BASED_RULE.belowClubPlayers).map((n) => [n.nationId, homeBasedPlayersOf(request, n)]));
}

/** How many club players each nation has. */
export function nationClubCounts(players: readonly Readonly<{ playerId: string }>[], nationOf: (playerId: string) => NationId | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { playerId } of players) { const n = nationOf(playerId); if (n !== null) out[n] = (out[n] ?? 0) + 1; }
  return out;
}

// ----- The ranking -----------------------------------------------------------------------------------------------------

/** The ranking a career starts with. */
export const startingNationRanking = (pack: NationPackV2): NationRanking => pack.nations.map((n) => ({ nationId: n.nationId, points: n.startingPoints }));
/** The ranking as the current season opened. */
export const openingNationRanking = (pack: NationPackV2, nations: TieredCareerNations): NationRanking => nations.seasonRankings.at(-1) ?? startingNationRanking(pack);

/** The ranking after these internationals, in the order they were played. Equal points go to more wins this season, then the earlier place. */
export function nationRankingAfter(opening: NationRanking, completions: readonly Pick<T20InternationalMatchCompletion, "hostNationId" | "awayNationId" | "scorecard">[]): NationRanking {
  const points = new Map(opening.map((r) => [r.nationId as string, r.points])), wins = new Map<string, number>();
  for (const c of completions) {
    const r = c.scorecard.result, host = points.get(c.hostNationId)!, away = points.get(c.awayNationId)!;
    const move = (from: string, to: string, n: number) => { points.set(from, points.get(from)! - n); points.set(to, points.get(to)! + n); };
    if (r.kind === "WIN" && r.winnerTeamId !== null) {
      const winner = r.winnerTeamId, loser = winner === c.hostNationId ? c.awayNationId : c.hostNationId;
      const above = points.get(winner)! - points.get(loser)!;
      move(loser, winner, NATION_POINTS_RULE.taken.find((t) => above >= t.above)!.points);
      wins.set(winner, (wins.get(winner) ?? 0) + 1);
    } else if (r.kind === "TIE" && Math.abs(host - away) >= NATION_POINTS_RULE.tie.apart) {
      if (host > away) move(c.hostNationId, c.awayNationId, NATION_POINTS_RULE.tie.points); else move(c.awayNationId, c.hostNationId, NATION_POINTS_RULE.tie.points);
    }
  }
  // The sort is stable, so the earlier place decides last.
  return opening.map((r) => ({ nationId: r.nationId, points: points.get(r.nationId)! })).sort((a, b) => b.points - a.points || (wins.get(b.nationId) ?? 0) - (wins.get(a.nationId) ?? 0));
}

// ----- The calendar ----------------------------------------------------------------------------------------------------

export type RealCalendarRequest = Readonly<{ seasonId: string; gameId: string; seasonNumber: number; seasonSeed: string; startDate: string; nationPack: NationPackV2; openingRanking: NationRanking }>;
/** Who meets whom in a group of four, by place. Three seasons use them all. */
const FOUR: readonly (readonly (readonly [number, number])[])[] = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];

/** The ground of match `n` of a series a nation hosts, and the club it belongs to. */
function hostGround(pack: NationPackV2, nationId: string, seasonNumber: number, matchNumber: number): { hostClubTeamId: string | null; groundId: string } {
  const nation = pack.nations.find((n) => n.nationId === nationId)!, clubs = nation.hostClubTeamIds;
  if (clubs.length === 0) return { hostClubTeamId: null, groundId: nation.venues[matchNumber - 1]!.groundId };
  const hostClubTeamId = clubs[((seasonNumber - 1) * 3 + matchNumber - 1) % clubs.length]!;
  return { hostClubTeamId, groundId: COMPETITION.homeGroundIds[hostClubTeamId]! };
}

/**
 * `LC_INTERNATIONAL_T20_CALENDAR_V2`. Window 1 is calendar V1's rotation, one step a season, the host alternating by season.
 * Window 2 follows the ranking as the season opened: the top four among themselves and the bottom four among themselves, each
 * group rotating its three pairings by season, the higher-placed nation at home. Dates and seeds are made as V1 makes them.
 */
export function generateRealInternationalCalendar(request: RealCalendarRequest): InternationalT20CalendarV2 {
  const { nationPack: pack, seasonNumber, seasonSeed, startDate, openingRanking } = request;
  const nationPackCanonicalSha256 = hash(pack), calendarVersion = INTERNATIONAL_T20_CALENDAR_V2_VERSION, seasonSeedHash = hash({ seasonSeed });
  assertNations(nationPackCanonicalSha256 === REAL_NATION_PACK_PINS.canonicalSha256, "UNTRUSTED_NATION_PACK");
  const key = hash({ calendarVersion, seasonId: request.seasonId, gameId: request.gameId, seasonNumber, startDate, nationPackCanonicalSha256, seasonSeedHash, openingRanking }).slice(0, 16);
  const rotation = (seasonNumber - 1) % 7, step = (seasonNumber - 1) % 3, place = (i: number) => openingRanking[i]!.nationId;
  const pairings = [
    firstHalfPairings(pack.nations.map((n) => n.nationId))[rotation]!.map(([a, b]) => (seasonNumber % 2 === 1 ? [a, b] : [b, a])),
    [0, 4].flatMap((group) => FOUR[step]!.map(([a, b]) => [place(group + a), place(group + b)])),
  ];
  const fixtures: Record<string, unknown>[] = [];
  const windows = COMPETITION.internationals.windows.map((rule, w) => {
    const windowIndex = rule.windowIndex, matchDates = rule.matchDayOffsets.map((offset) => addCalendarDays(startDate, offset));
    const series = pairings[w]!.map(([hostNationId, awayNationId], i) => ({
      seriesId: `is-${key}-w${windowIndex}-s${i + 1}`, windowIndex, seriesIndex: i + 1, hostNationId, awayNationId, fixtureIds: [1, 2, 3].map((n) => `ix-${key}-w${windowIndex}-s${i + 1}-m${n}`),
    }));
    for (const matchNumber of [1, 2, 3]) for (const { seriesIndex, hostNationId, awayNationId, fixtureIds } of series) {
      const internationalFixtureId = fixtureIds[matchNumber - 1]!;
      fixtures.push({
        internationalFixtureId, matchId: `im-${key}-w${windowIndex}-s${seriesIndex}-m${matchNumber}`, ordinal: fixtures.length, windowIndex, seriesIndex, matchNumber,
        matchDate: matchDates[matchNumber - 1]!, hostNationId, awayNationId, ...hostGround(pack, hostNationId!, seasonNumber, matchNumber),
        matchSeed: hash({ calendarVersion, seasonSeed, windowIndex, seriesIndex, matchNumber, internationalFixtureId }), status: "SCHEDULED",
      });
    }
    return {
      windowIndex, pairingStep: w === 0 ? rotation : step, namingDate: addCalendarDays(startDate, rule.namingDayOffset), unavailableFromDate: addCalendarDays(startDate, rule.unavailableFromDayOffset),
      unavailableToDate: addCalendarDays(startDate, rule.unavailableToDayOffset), clubRoundsMissed: rule.clubRoundsMissed, returnRound: rule.returnRound, matchDates, series,
    };
  });
  const core = InternationalT20CalendarV2CoreSchema.parse({
    calendarVersion, seasonId: request.seasonId, gameId: request.gameId, seasonNumber, competitionId: COMPETITION.competitionId, nationPackId: REAL_NATION_PACK_ID,
    nationPackCanonicalSha256, seasonSeedHash, startDate, openingRanking, windows, fixtures,
  });
  for (const w of core.windows) assertNations(new Set(w.series.flatMap((s) => [s.hostNationId, s.awayNationId])).size === 8, "NATION_PLAYS_TWICE_IN_WINDOW");
  return InternationalT20CalendarV2Schema.parse({ ...core, calendarSha256: hash(core) });
}

/** The pack's venues as grounds of the season's world: each takes the boundary and pitch of the ground it is based on. */
export function realNationVenues(pack: NationPackV2, grounds: StagedRosterPack["world"]["grounds"]): StagedRosterPack["world"]["grounds"] {
  return pack.nations.flatMap((n) => n.venues.map((v) => ({ ...structuredClone(grounds.find((g) => g.groundId === v.basedOnGroundId)!), groundId: v.groundId, name: v.name })));
}

// ----- Form and the junior place -----------------------------------------------------------------------------------------

/** What form adds to each batting and bowling rating: whole points, -3 to 3. */
export type NationalForm = Readonly<{ batting: number; bowling: number }>;

/**
 * Form from the season's club matches so far, each player against the average of the tier they play in: runs a ball and, at half
 * weight, runs a dismissal; runs an over and, at half weight, wickets a ball. Half as good again, or as bad, is the most it counts.
 */
export function nationalForm(tierCompletions: readonly (readonly TieredSeasonCompletion[])[]): ReadonlyMap<string, NationalForm> {
  const rule = REAL_SELECTION_RULE, out = new Map<string, NationalForm>();
  tierCompletions.forEach((list, tier) => {
    const stats = playerStatistics(list.filter(tierFixturePlayed));
    const sum = (k: Exclude<keyof TieredPlayerStats, "playerId">) => stats.reduce((n, s) => n + s[k], 0);
    const runRate = sum("runs") / Math.max(1, sum("ballsFaced")), average = sum("runs") / Math.max(1, sum("dismissals"));
    const conceded = sum("runsConceded") / Math.max(1, sum("legalBallsBowled")), strike = sum("wickets") / Math.max(1, sum("legalBallsBowled"));
    const points = (better: number) => {
      const full = Math.max(-1, Math.min(1, better / 0.5)) * rule.formMost;
      return Math.sign(full) * Math.round(Math.abs(full > 0 ? (full * rule.formTierPercent[tier]!) / 100 : full)) + 0;
    };
    for (const s of stats) {
      const batting = s.ballsFaced < rule.formBallsFaced ? 0 : points(s.runs / s.ballsFaced / runRate - 1 + (s.runs / Math.max(1, s.dismissals) / average - 1) / 2);
      const bowling = s.legalBallsBowled < rule.formBallsBowled ? 0 : points(1 - s.runsConceded / s.legalBallsBowled / conceded + (strike > 0 ? s.wickets / s.legalBallsBowled / strike - 1 : 0) / 2);
      if (batting !== 0 || bowling !== 0) out.set(s.playerId, { batting, bowling });
    }
  });
  return out;
}

/** Whole years old on a date. */
export const ageOn = (birthDate: string, date: string): number => Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (date.slice(5) < birthDate.slice(5) ? 1 : 0);
export const isNationalJunior = (birthDate: string, date: string): boolean => { const age = ageOn(birthDate, date), [least, most] = REAL_SELECTION_RULE.juniorAges; return age >= least && age <= most; };

/** Whether a nation's junior place plays this match: the third at 2-0, or the first against a nation four or more places lower. */
export function juniorPlays(calendar: InternationalT20CalendarV2, fixture: Readonly<{ windowIndex: number; seriesIndex: number; matchNumber: number; hostNationId: string; awayNationId: string }>, nationId: string, played: readonly T20InternationalMatchCompletion[]): boolean {
  if (fixture.matchNumber === 1) {
    const place = (id: string) => calendar.openingRanking.findIndex((r) => r.nationId === id);
    return place(fixture.hostNationId === nationId ? fixture.awayNationId : fixture.hostNationId) - place(nationId) >= REAL_SELECTION_RULE.juniorPlacesLower;
  }
  if (fixture.matchNumber !== 3) return false;
  const winners = played.filter((c) => c.windowIndex === fixture.windowIndex && c.seriesIndex === fixture.seriesIndex).map((c) => (c.scorecard.result.kind === "WIN" ? c.scorecard.result.winnerTeamId : null));
  return winners.length === 2 && winners[0] !== null && winners[0] === winners[1];
}

export const sortedByClubPlayers = (counts: Readonly<Record<string, number>>, ids: readonly NationId[]): NationId[] => [...ids].sort((a, b) => (counts[a] ?? 0) - (counts[b] ?? 0) || compare(a, b));
