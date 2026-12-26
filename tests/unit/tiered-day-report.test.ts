/**
 * The report of the day on the three-tier Home (playability brief, task 5; apps/web/src/tiered/tiered-day-report.ts).
 * A new career's opening is real; the match days on it are written by hand, so each case is chosen and nothing is
 * simulated. A last test plays one real match day through the page's runtime.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { T20Scorecard } from "@lcxxvi/contracts";
import { TIER_MATCH_COMPLETION_V3_VERSION, type TieredOpeningState } from "@lcxxvi/contracts/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { matchTurningPoint } from "@lcxxvi/projections/report";
import { placeMeaning, tieredDayReport, type TieredDayReportView } from "../../apps/web/src/tiered/tiered-day-report.js";
import { createTieredRuntime, type TieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import type { ViewContext } from "../../apps/web/src/tiered/tiered-views.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const worldBytes = new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json"));
const manifest = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8"));
const nationBytes = new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json"));
const { nationPack } = verifyTieredWorldBytes(worldBytes, manifest, nationBytes);
const realSetTimeout = globalThis.setTimeout;

const CLUB = "team-09"; // tier 2, so both promotion and relegation apply
let runtime: TieredRuntime;
let opening: TieredOpeningState;

beforeAll(async () => {
  const store = new MemoryTieredWorldStore();
  runtime = createTieredRuntime({
    worldBytes, manifest, nationBytes, store, ownerId: "owner-day", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => "stage7b0000000001",
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  const view = await runtime.create(CLUB);
  opening = (await new TieredWorldRepository(store).load(view.saveId))!.state as TieredOpeningState;
}, 120_000);

type Fall = [runs: number, legalBalls: number];
type Side = { runs: number; balls: number; falls: Fall[]; bat?: Record<number, [runs: number, balls: number, out: boolean]>; bowl?: Record<number, [wickets: number, runs: number, balls: number]> };
const squad = (teamId: string) => opening.lifecycle.activeWorld.teams.find((t) => t.teamId === teamId)!.squadIds.slice(0, 11);
const name = (teamId: string) => opening.lifecycle.activeWorld.teams.find((t) => t.teamId === teamId)!.name;
const player = (teamId: string, i: number) => opening.lifecycle.activeWorld.players.find((p) => p.playerId === squad(teamId)[i])!.name;

/** A scorecard with `first` batting first; the result follows from the runs. */
function card(first: string, second: string, a: Side, b: Side, sides: (id: string) => string[] = squad): T20Scorecard {
  const innings = ([[first, second, a, null], [second, first, b, a.runs + 1]] as const).map(([bat, bowl, s, target]) => ({
    battingTeamId: bat, bowlingTeamId: bowl, runs: s.runs, wickets: s.falls.length, legalBalls: s.balls, overs: `${Math.floor(s.balls / 6)}.${s.balls % 6}`,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 },
    batting: Object.fromEntries(sides(bat).map((id, i) => [id, { runs: s.bat?.[i]?.[0] ?? 0, ballsFaced: s.bat?.[i]?.[1] ?? 0, fours: 0, sixes: 0, dismissed: s.bat?.[i]?.[2] ?? false }])),
    bowling: Object.fromEntries(sides(bowl).map((id, i) => [id, { wickets: s.bowl?.[i]?.[0] ?? 0, runsConceded: s.bowl?.[i]?.[1] ?? 0, legalBalls: s.bowl?.[i]?.[2] ?? 0, maidens: 0 }])),
    fallOfWickets: s.falls.map(([runs, legalBalls], i) => ({ playerId: sides(bat)[i]!, runs, legalBalls, sequence: legalBalls })), targetToWin: target,
  }));
  const none = { winnerTeamId: null, marginRuns: null, marginWickets: null, marginInnings: null };
  const result = a.runs === b.runs ? { ...none, kind: "TIE", marginType: "NONE" }
    : a.runs > b.runs ? { ...none, kind: "WIN", winnerTeamId: first, marginType: "RUNS", marginRuns: a.runs - b.runs }
      : { ...none, kind: "WIN", winnerTeamId: second, marginType: "WICKETS", marginWickets: 10 - b.falls.length };
  return { matchId: "m", innings, result } as unknown as T20Scorecard;
}
const PLAIN: Side = { runs: 150, balls: 120, falls: [[40, 30], [90, 70]] };
const LESS: Side = { runs: 130, balls: 120, falls: [[30, 30], [80, 70]] };

type Fixture = TieredOpeningState["currentSeason"]["tiers"][number]["schedule"]["fixtures"][number];
/** Every tier 2 fixture of the first `rounds` rounds: `mine` for the club's last one, and the home club's plain win otherwise. */
function progressTo(rounds: number, mine: ((f: Fixture) => object) | null, over: (f: Fixture) => object = (f) => ({ scorecard: card(f.homeTeamId, f.awayTeamId, PLAIN, LESS) })) {
  const fixtures = opening.currentSeason.tiers[1].schedule.fixtures.filter((f) => f.roundNumber <= rounds);
  const last = fixtures.at(-1)!.matchDayDate;
  const tier2 = fixtures.map((f) => ({
    completionVersion: "LC_T20_TIER_MATCH_COMPLETION_V1", source: "OFFSCREEN", fixtureId: f.fixtureId, matchId: f.matchId, fixtureOrdinal: f.ordinal, roundNumber: f.roundNumber,
    matchDayDate: f.matchDayDate, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId, sourceCompletionSha256: "0".repeat(64),
    selectedTeams: [f.homeTeamId, f.awayTeamId].map((teamId) => ({ teamId, playerIds: squad(teamId) })),
    ...(mine && f.matchDayDate === last && (f.homeTeamId === CLUB || f.awayTeamId === CLUB) ? mine(f) : over(f)),
  }));
  return { lastPlayedDate: last, tierCompletions: [[], tier2, []], internationalCompletions: [], callUps: { entries: [], windowsNamed: [] }, keepRecords: [] };
}
const context = (progress: object | null, from = opening) => ({ opening: from, progress, nationPack, finished: false }) as unknown as ViewContext;
const reportOf = (progress: object, from = opening): TieredDayReportView => tieredDayReport(context(progress, from))!;
const RAIN = { completionVersion: TIER_MATCH_COMPLETION_V3_VERSION, outcome: "ABANDONED_WITHOUT_A_BALL", scorecard: undefined, selectedTeams: undefined };
const other = (f: Fixture) => (f.homeTeamId === CLUB ? f.awayTeamId : f.homeTeamId);

describe("the report of a match day", () => {
  it("is not there before the season's first match day", () => {
    expect(tieredDayReport(context(null))).toBeNull();
  });

  it("tells a match the computer played: scores, leading players, where it turned, the table and the rest of the tier", () => {
    let rival = "";
    const r = reportOf(progressTo(3, (f) => {
      rival = other(f);
      return { scorecard: card(CLUB, rival,
        { runs: 161, balls: 120, falls: [[20, 20], [80, 60]], bat: { 0: [71, 48, false], 1: [30, 20, true], 2: [5, 1, true] } },
        { runs: 141, balls: 120, falls: [[60, 50], [62, 53], [63, 56]], bat: { 0: [55, 40, true] }, bowl: { 9: [3, 21, 24], 10: [0, 6, 6] } }) };
    }));
    expect(r.kind).toBe("MATCH");
    expect(r.occasion).toMatch(new RegExp(`^Round 3, (home to|away to) ${name(rival)}$`));
    expect(r.result).toBe(`${name(CLUB)} won by 20 runs.`);
    expect(r.playedBy).toBe("The computer played this match for you.");
    expect(r.innings.map((i) => [i.team, i.score, i.overs])).toEqual([[name(CLUB), "161/2", "20 overs"], [name(rival), "141/3", "20 overs"]]);
    expect(r.innings[0]!.batters).toEqual([`${player(CLUB, 0)} 71* (48)`, `${player(CLUB, 1)} 30 (20)`]);
    expect(r.innings[1]!.bowlers).toEqual([`${player(CLUB, 9)} 3/21 (4)`, `${player(CLUB, 10)} 0/6 (1)`]);
    expect(r.star).toMatch(/ from (48|24|4) (balls|overs)/);
    expect(r.turned).toBe(`${name(rival)} lost 3 wickets for 3 runs between 8.2 and 9.2 overs, with 102 needed from 70 balls when it began.`);
    expect(r.stand).toContain(name(CLUB));
    expect(r.table.move).toMatch(/ in tier 2, with \d+ points?\.$/);
    expect(r.table.meaning).toMatch(/11 matches to play\.$/);
    expect(r.elsewhere!.match(/ beat /g)).toHaveLength(3);
    expect(r.elsewhere).not.toContain(name(CLUB));
    expect(r.elsewhere).toMatch(/\(\d(st|nd|rd|th)\) beat .+ by 20 runs; /);
  });

  it("says when you played the match yourself", () => {
    const r = reportOf(progressTo(1, (f) => ({ completionVersion: "LC_T20_TIER_MATCH_COMPLETION_V2", source: "USER_MATCH", scorecard: card(CLUB, other(f), LESS, PLAIN) })));
    expect(r.playedBy).toBe("You played this match.");
    expect(r.result).toMatch(/won by 8 wickets\.$/);
    expect(r.table.move).toMatch(/^\d(st|nd|rd|th) after round 1 in tier 2, with 0 points\.$/);
  });

  it("does not tell the same stand twice", () => {
    const r = reportOf(progressTo(1, (f) => ({ scorecard: card(CLUB, other(f), { ...PLAIN, falls: [[110, 80]] }, { ...LESS, falls: [[30, 30], [70, 60], [100, 90]] }) })));
    expect(r.turned).toBe(`${name(CLUB)} put on 110 for the 1st wicket.`);
    expect(r.stand).toBeNull();
  });

  it("tells a tie without a turning point", () => {
    const r = reportOf(progressTo(2, (f) => ({ scorecard: card(CLUB, other(f), PLAIN, { ...PLAIN, falls: [[40, 30], [41, 33], [41, 34]] }) })));
    expect(r.result).toBe("Match tied.");
    expect(r.turned).toBeNull();
    expect(r.innings).toHaveLength(2);
  });

  it("tells a wash-out without inventing any cricket", () => {
    const r = reportOf(progressTo(2, () => RAIN));
    expect(r).toMatchObject({ kind: "WASHOUT", headline: "Rained off", result: "Abandoned without a ball bowled. No result, 1 point each.", innings: [], star: null, turned: null, stand: null, playedBy: null });
    expect(r.table.meaning).toMatch(/12 matches to play\.$/);
    expect(r.elsewhere!.match(/ beat /g)).toHaveLength(3);
  });

  it("names a wash-out and a tie among the tier's other results", () => {
    const seen: string[] = [];
    const r = reportOf(progressTo(1, null, (f) => {
      if (f.homeTeamId === CLUB || f.awayTeamId === CLUB) return { scorecard: card(CLUB, other(f), PLAIN, LESS) };
      seen.push(f.fixtureId);
      return seen.length === 1 ? RAIN : { scorecard: card(f.homeTeamId, f.awayTeamId, PLAIN, seen.length === 2 ? PLAIN : { ...LESS, runs: 149 }) };
    }));
    expect(r.elsewhere).toMatch(/ was rained off/);
    expect(r.elsewhere).toMatch(/ tied with /);
    expect(r.elsewhere).toMatch(/ by 1 run\b/);
  });

  it("tells a day of internationals when the club had no match, with how its own players went", () => {
    const [host, away] = nationPack.nations;
    const mine = squad(CLUB)[0]!, idle = squad(CLUB)[1]!;
    const sides = (id: string) => (id === host!.nationId ? [mine, idle, ...squad("team-01").slice(0, 9)] : squad("team-02"));
    const before = progressTo(5, null);
    const date = "2027-03-14";
    expect(before.lastPlayedDate < date).toBe(true);
    const scorecard = card(host!.nationId, away!.nationId, { runs: 120, balls: 120, falls: [[1, 1]], bat: { 0: [1, 1, true] } }, { runs: 90, balls: 120, falls: [], bowl: { 0: [2, 9, 6] } }, sides);
    const r = reportOf({ ...before, lastPlayedDate: date, internationalCompletions: [{
      matchDate: date, hostNationId: host!.nationId, awayNationId: away!.nationId, scorecard, selectedTeams: [host!, away!].map((n) => ({ teamId: n.nationId, playerIds: sides(n.nationId) })),
    }] });
    expect(r).toMatchObject({ kind: "NO_MATCH", occasion: "No match for your club", result: `${name(CLUB)} had no match.`, elsewhere: null, innings: [], turned: null });
    expect(r.internationals).toEqual([`${host!.name} 120/1 (20.0) beat ${away!.name} 90/0 (20.0) by 30 runs`]);
    expect(r.yourPlayers).toEqual([`${player(CLUB, 0)} (${host!.name}): 1 from 1 ball and 2/9 from 1 over`, `${player(CLUB, 1)} (${host!.name}): played, but did not bat or bowl`]);
    expect(r.table.move).toMatch(/^Still /);
    expect(r.table.meaning).toMatch(/9 matches to play\.$/);
  });

  it("says which way the club moved on the table", () => {
    const BIG: Side = { runs: 250, balls: 120, falls: [[40, 30]] };
    const SMALL: Side = { runs: 60, balls: 120, falls: [[10, 10]] };
    const own = (f: Fixture) => f.homeTeamId === CLUB || f.awayTeamId === CLUB;
    // Beaten heavily then a heavy win, and the other way about; every other match is a plain home win.
    const season = (wonRound: number) => reportOf(progressTo(2, null, (f) => ({
      scorecard: !own(f) ? card(f.homeTeamId, f.awayTeamId, PLAIN, LESS) : f.roundNumber === wonRound ? card(CLUB, other(f), BIG, SMALL) : card(other(f), CLUB, BIG, SMALL),
    }))).table.move;
    const up = /^Up from (\d)(?:st|nd|rd|th) to (\d)(?:st|nd|rd|th) in tier 2, with 2 points\.$/.exec(season(2))!;
    const down = /^Down from 1st to (\d)(?:st|nd|rd|th) in tier 2, with 2 points\.$/.exec(season(1))!;
    expect(up[1]).toBe("8");
    expect(Number(up[2])).toBeLessThan(8);
    expect(Number(down[1])).toBeGreaterThan(1);
  });

  it("gives the same report for the same save", () => {
    const p = progressTo(4, null);
    expect(JSON.stringify(reportOf(p))).toBe(JSON.stringify(reportOf(structuredClone(p))));
  });

  it("carries no rating: every player's skills can change and the report does not", () => {
    const p = progressTo(4, null);
    const world = opening.lifecycle.activeWorld;
    let swapped = 0;
    const flip = (v: unknown): unknown => (typeof v === "number" ? (swapped += 1, 100 - v) : Array.isArray(v) ? v.map(flip) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, flip(x)])) : v);
    const changed = { ...opening, lifecycle: { ...opening.lifecycle, activeWorld: { ...world, players: world.players.map((pl) => ({ ...pl, skills: flip(pl.skills) })) } } } as TieredOpeningState;
    const r = reportOf(p, changed);
    expect(swapped).toBeGreaterThan(1000);
    expect(r).toEqual(reportOf(p));
    // Only these fields leave the worker, and every value in them is text.
    expect(Object.keys(r).sort()).toEqual(["date", "elsewhere", "headline", "innings", "internationals", "kind", "occasion", "playedBy", "result", "stand", "star", "table", "turned", "yourPlayers"]);
    const leaves = (v: unknown): unknown[] => (v && typeof v === "object" ? Object.values(v).flatMap(leaves) : [v]);
    expect(leaves(r).every((v) => v === null || typeof v === "string")).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/skill|rating|fatigue|morale|[\u2013\u2014]/i);
  });
});

describe("where it turned", () => {
  const id = (x: string) => x;
  const turned = (a: Side, b: Side) => matchTurningPoint(card("A", "B", a, b, () => []), id)?.text ?? null;
  const quiet: Side = { runs: 150, balls: 120, falls: [[30, 20], [60, 45], [100, 80], [125, 105]] };

  it("does not offer wickets in a chase that was already gone", () => {
    // 64 needed from 18 balls, then two wickets for none.
    expect(turned({ ...quiet, runs: 161 }, { runs: 119, balls: 120, falls: [[40, 40], [98, 102], [98, 106]] })).toBeNull();
    // The same two wickets with 40 needed from 24 balls are the turning point.
    expect(turned({ ...quiet, runs: 161 }, { runs: 150, balls: 120, falls: [[40, 40], [122, 96], [122, 100]] })).toBe("B lost 2 wickets for no runs between 15.6 and 16.4 overs, with 40 needed from 24 balls when it began.");
  });
  it("does not offer wickets lost slogging at the end of a first innings, or two wickets with plenty of runs between them", () => {
    expect(turned({ runs: 107, balls: 120, falls: [[50, 60], [103, 109], [107, 117]] }, { runs: 109, balls: 86, falls: [[30, 20], [60, 40], [80, 50], [100, 70]] })).toBeNull();
    expect(turned({ ...quiet, runs: 158 }, { runs: 156, balls: 120, falls: [[39, 49], [63, 61]] })).toBeNull();
  });
  it("does not offer the tail folding", () => {
    expect(turned({ ...quiet, runs: 151 }, { runs: 110, balls: 100, falls: [[10, 10], [22, 25], [40, 38], [52, 51], [64, 64], [77, 77], [90, 83], [106, 96], [107, 97], [110, 100]] })).toBeNull();
  });
  it("offers the winners' big stand ahead of two quick wickets, and any fifty stand when nothing collapsed", () => {
    expect(turned({ runs: 210, balls: 120, falls: [[190, 110]] }, { runs: 142, balls: 120, falls: [[19, 11], [25, 17], [100, 90]] })).toBe("A put on 190 for the 1st wicket.");
    expect(turned({ runs: 140, balls: 120, falls: [[30, 30], [70, 60]] }, { runs: 141, balls: 107, falls: [[76, 60]] })).toBe("B put on 76 for the 1st wicket.");
  });
});

describe("what the club's place means", () => {
  const row = (teamId: string, played: number, points: number, rank: number, nrrX1000 = 0) => ({ teamId, played, points, rank, wins: Math.floor(points / 2), nrrX1000 });
  const meaning = (tier: number, rows: ReturnType<typeof row>[], club = "me") => placeMeaning(tier, rows, club, (x) => x.toUpperCase());

  it("reads the lines of the tier: two up, two down, no promotion from tier 1 and no relegation from tier 3", () => {
    const rows = [row("a", 5, 10, 1), row("b", 5, 8, 2), row("me", 5, 6, 3), row("c", 5, 5, 4), row("d", 5, 4, 5), row("e", 5, 4, 6), row("f", 5, 2, 7), row("g", 5, 1, 8)];
    expect(meaning(2, rows)).toBe("Outside the promotion places, 2 points behind B in 2nd. Above the relegation places, 4 points clear of F in 7th. 9 matches to play.");
    expect(meaning(3, rows)).toBe("Outside the promotion places, 2 points behind B in 2nd. 9 matches to play.");
    expect(meaning(1, rows)).toBe("Chasing the title, 4 points behind A in 1st. Above the relegation places, 4 points clear of F in 7th. 9 matches to play.");
    expect(meaning(2, rows, "b")).toBe("In a promotion place, 2 points clear of ME in 3rd. 9 matches to play.");
    expect(meaning(1, rows, "f")).toBe("Chasing the title, 8 points behind A in 1st. In a relegation place, 2 points behind E in 6th. 9 matches to play.");
  });
  it("says what splits clubs level on points", () => {
    const rows = [row("a", 5, 10, 1), row("b", 5, 6, 2, 900), row("me", 5, 6, 3, 100), row("c", 5, 5, 4), row("d", 5, 4, 5), row("e", 5, 4, 6), row("f", 5, 2, 7), row("g", 5, 1, 8)];
    expect(meaning(3, rows)).toContain("level on points with B in 2nd and behind on net run rate.");
  });
  it("gives the verdict once every match is played", () => {
    const rows = ["a", "b", "c", "d", "e", "f", "g", "h"].map((t, i) => row(t, 14, 20 - 2 * i, i + 1));
    expect(["a", "b", "c", "g"].map((t) => meaning(2, rows, t))).toEqual(["Tier 2 winners: promoted to tier 1.", "Second place: promoted to tier 1.", "Staying in tier 2.", "Relegated to tier 3."]);
    expect(meaning(1, rows, "a")).toBe("Champions of tier 1.");
    expect(meaning(1, rows, "b")).toBe("Staying in tier 1.");
    expect(meaning(3, rows, "h")).toBe("Staying in tier 3.");
  });

  /**
   * Every way the last two rounds of a real fixture list can go (3 results in each of 8 matches), from tables of many
   * kinds. Points alone are compared, a club level on points counted on whichever side would break the claim, so what
   * is called certain holds however wins, net run rate and head-to-head fall.
   */
  it("calls nothing certain, safe or out of reach that any set of remaining results could change", () => {
    const tier = opening.currentSeason.tiers[1];
    const remaining = tier.schedule.fixtures.filter((f) => f.roundNumber > 12).map((f) => [tier.teamIds.indexOf(f.homeTeamId), tier.teamIds.indexOf(f.awayTeamId)] as const);
    const ends: number[][] = [];
    for (let n = 0; n < 3 ** remaining.length; n += 1) {
      const gain = new Array<number>(8).fill(0);
      let k = n;
      for (const [h, a] of remaining) { const r = k % 3; k = (k - r) / 3; gain[h]! += r; gain[a]! += 2 - r; }
      ends.push(gain);
    }
    const claims = { certain: 0, outOfReach: 0, safe: 0, down: 0 };
    let seed = 7;
    const random = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
    for (let trial = 0; trial < 60; trial += 1) {
      const points = tier.teamIds.map((_, i) => (trial % 2 ? i * 2 + random(6) : random(25)));
      const order = points.map((p, i) => [p, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const rows = order.map(([p, i], at) => row(tier.teamIds[i]!, 12, p, at + 1));
      for (const tierNumber of [1, 2, 3]) for (let club = 0; club < 8; club += 1) {
        const text = meaning(tierNumber, rows, tier.teamIds[club]!);
        const top = tierNumber === 1 ? 1 : 2;
        const every = (test: (level: number, above: number) => boolean) => ends.every((gain) => {
          const mine = points[club]! + gain[club]!;
          let above = 0, levelOrAbove = 0;
          for (let i = 0; i < 8; i += 1) if (i !== club) { const p = points[i]! + gain[i]!; if (p > mine) above += 1; if (p >= mine) levelOrAbove += 1; }
          return test(levelOrAbove, above);
        });
        if (/^(Promotion|The title).* is certain/.test(text)) { claims.certain += 1; expect(every((worst) => worst < top)).toBe(true); }
        if (/out of reach/.test(text)) { claims.outOfReach += 1; expect(every((_, best) => best >= top)).toBe(true); }
        if (/Safe from relegation/.test(text)) { claims.safe += 1; expect(every((worst) => worst <= 5)).toBe(true); }
        if (/Relegation .* is certain/.test(text)) { claims.down += 1; expect(every((_, best) => best >= 6)).toBe(true); }
      }
    }
    // Each claim was made, so each was tested.
    for (const n of Object.values(claims)) expect(n).toBeGreaterThan(5);
  });
});

describe("on the page's view", () => {
  it("comes with the view after a real match day, with the scores of the results list and the table's place", async () => {
    expect((await runtime.current())!.dayReport).toBeNull();
    const view = await runtime.advance(() => {});
    const r = view.dayReport!;
    const line = view.results[1]!.find((x) => x.involvesUser)!;
    expect(r.date).toBe(view.date);
    if (r.kind === "MATCH") for (const i of r.innings) expect(line.text).toContain(`${i.team} ${i.score}`);
    const me = view.table.find((t) => t.isUser)!;
    expect(r.table.move).toMatch(new RegExp(`^${me.rank}(st|nd|rd|th) after round 1 in tier 2, with ${me.points} points?\\.$`));
    // The view after a reload says the same.
    expect((await runtime.current())!.dayReport).toEqual(r);
  }, 120_000);
});
