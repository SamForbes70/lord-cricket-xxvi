/**
 * Plan step 9, stage 9B (docs/pavilion/step9/STAGE9B_WASHOUT_PLAN.md section 8.1; owner items 171, 178, 206 and 207):
 * whole-fixture wash-outs in the three-tier career. The draw and the forecast and their rates, the frozen delivery code,
 * a season at a rate of 0 against the pinned season, the tables, statistics, condition, morale and press rules, the
 * managed club's own fixture, the upgrade from V18 and V19, a whole world state V20 season through the page's runtime
 * with export and import, and forged wash-outs. A career the page creates is a V27 one, which also remembers the batting
 * order (docs/pavilion/step5/TIER_SAVED_ORDER_STAGE2.md): its season is played with an order remembered in the rain. Two full seasons are played, so it takes some minutes.
 */
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type AppliedSeasonMatch } from "@lcxxvi/contracts";
import {
  COMPLETED_TIERED_SEASON_RECORD_V4_VERSION, PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V21_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION,
  PERSISTENT_WORLD_STATE_V18_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION, PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, TieredWeatherConfigSchema,
  tierFixturePlayed, type CompletedTieredSeasonRecordV4, type PersistentWorldStateV18, type PersistentWorldStateV19, type PersistentWorldStateV20, type PersistentWorldStateV20MatchDay, type PersistentWorldStateV27, type PersistentWorldStateV27MatchDay,
  TIERED_USER_ORDER_VERSION, type T20TierMatchCompletion, type T20TierMatchCompletionV3, type TieredForecastBand, type TieredSeasonCompletion, type TieredWeatherConfig,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_WEATHER_CONFIG_V1 } from "@lcxxvi/data/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { seasonTableAfter } from "@lcxxvi/projections";
import { createStateHasher, DELIVERY_DRAW_REGISTRY } from "@lcxxvi/simulation";
import {
  appliedTierMatch, applyTieredSeasonMatches, assertTieredRecordWashouts, assertTieredSaveWashouts, createNewTieredWorldState, migrateTieredWorldStateV18ToV19, migrateTieredWorldStateV19ToV20,
  playTieredSeasonAsync, playTieredWorldToNextMatchDaySteps, playUserTierFixture, prepareTieredUserMatch, sealTieredMatchDayStateV20, tierTable, tieredFixtureForecast,
  tieredFixtureWashedOut, tieredForecastChanceBp, tieredNextForecasts, tieredPressConference, tieredPressResultOf, tieredSaveMorale, tieredSavePress, tieredSaveWeather, tieredSeasonDaySteps,
  tieredUserMatchWashedOut, tieredWeatherBasisPoints, tieredWeatherConfigOf, verifyTieredWorldBytes, type TieredCareerSaveState, type TieredMoraleTracker, type TieredSeasonDay,
  type TieredSeasonInput, type TieredSeasonResult,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createTieredRuntime, type TieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";
import { tieredWeatherView } from "../../apps/web/src/tiered/tiered-weather-view.js";
import { forecastText } from "../../apps/web/src/tiered/forecast-words.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const worldBytes = () => new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json"));
const nationBytes = () => new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json"));
const manifest = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8"));
const { world, nationPack } = verifyTieredWorldBytes(worldBytes(), manifest, nationBytes());
const hash = createStateHasher().hash;
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const officer = adviseTieredPressV1;
const CONFIG = TIERED_WEATHER_CONFIG_V1;
const AT = "2027-03-01T00:00:00.000Z";
const OWNER = "owner-9b";
const MANAGED = "team-12";
/** Career ids found by trying ids in order: team-12's round 1 fixture is washed out, on a WET and on a FAIR forecast. */
const WET_FIRST = "9b00000000000005";
const FAIR_BUT_WET = "9b00000000000030";
/** Round 1 is played and round 2 washed out, on a WET forecast. */
const WET_SECOND = "9b00000000000004";
const careerOf = (id: string) => ({ worldId: `world-${id}`, careerId: `career-${id}`, baseSeed: `lcxxvi-tiered-${id}`, startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED }) as const;
const createAt = (id: string, worldStateVersion: Parameters<typeof createNewTieredWorldState>[0]["worldStateVersion"]) =>
  createNewTieredWorldState({ ...careerOf(id), worldStateVersion } as never) as ReturnType<typeof createNewTieredWorldState>;
const v20 = createAt(WET_FIRST, PERSISTENT_WORLD_STATE_V20_VERSION);
const opening = v20.state as unknown as PersistentWorldStateV20;
const configAt = (washoutBp: number): TieredWeatherConfig => TieredWeatherConfigSchema.parse({ ...CONFIG, washoutBp });
const washedOut = (list: readonly TieredSeasonCompletion[]) => list.filter((c): c is T20TierMatchCompletionV3 => !tierFixturePlayed(c));

function nextDay(state: TieredCareerSaveState) {
  const steps = playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: officer, reviewCaptain });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
const day1Step = nextDay(opening);
const day1 = day1Step.state as PersistentWorldStateV20MatchDay;

/** The runs of tests/unit/tiered-season-run.test.ts: its input and its pinned season. */
const SEASON_INPUT: TieredSeasonInput = {
  worldId: "world-stage3a-test", careerId: "career-stage3a-test", seasonNumber: 1, seasonSeed: "lcxxvi-step5-stage3a-season-test-v1", startDate: "2027-03-01", world, nationPack,
  tiers: T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredSeasonInput["tiers"], managedTeamId: "team-17",
};
const PINNED_V1_RESULT = "326409e6e24ad5fc43975329f4856ef3bc0cb5706d561b48b300942e9e091b53";
/** The first match day of a season under a weather config. */
function firstDay(input: TieredSeasonInput): TieredSeasonDay {
  const steps = tieredSeasonDaySteps(input);
  for (let s = steps.next(); ; s = steps.next()) {
    if (s.done) throw new Error("the season ended");
    if (s.value.cursor.tierCompletions.flat().length > 0) return s.value;
  }
}

const runtimeOn = (store: MemoryTieredWorldStore, id: string): TieredRuntime => {
  let clock = 1_000;
  return createTieredRuntime({ worldBytes: worldBytes(), manifest, nationBytes: nationBytes(), store, ownerId: OWNER, now: () => (clock += 1), isoNow: () => AT, newId: () => id, turn });
};
async function stored(state: TieredCareerSaveState, packs: NonNullable<Parameters<TieredWorldRepository["commit"]>[0]["rosterPacks"]>, saveId = "s") {
  const store = new MemoryTieredWorldStore();
  const repo = new TieredWorldRepository(store);
  expect(await repo.acquireLease(saveId, OWNER, 1_000)).toBe(true);
  await repo.commit({ saveId, kind: "AUTO", title: "Stage 9B", expectedRevision: null, state, ownerId: OWNER, now: 1_000, updatedAt: AT, rosterPacks: packs });
  return { store, repo };
}
const importInput = { saveId: "s", title: "Stage 9B", ownerId: OWNER, now: 2_000, updatedAt: AT };
const checkWashouts = { record: assertTieredRecordWashouts, state: assertTieredSaveWashouts };

describe("stage 9B: the wash-out draw (plan 3.2)", () => {
  it("is exactly 214,748,365 of the 2^32 values: basis points below 500", () => {
    const threshold = (500n * (1n << 32n) + 9_999n) / 10_000n;
    expect(threshold).toBe(214_748_365n);
    expect(tieredWeatherBasisPoints(Number(threshold - 1n))).toBe(499);
    expect(tieredWeatherBasisPoints(Number(threshold))).toBe(500);
    expect([tieredWeatherBasisPoints(0), tieredWeatherBasisPoints(2 ** 32 - 1)]).toEqual([0, 9_999]);
  });

  it("over 100,000 fixtures: about 5% washed out, the bands near section 7.1's shares and chances, and every band before both outcomes", () => {
    const weather = { config: CONFIG, seasonSeed: "lcxxvi-stage9b-rate-v1", seasonNumber: 1 };
    const seen: Record<TieredForecastBand, [played: number, wet: number]> = { FAIR: [0, 0], UNSETTLED: [0, 0], WET: [0, 0] };
    const n = 100_000;
    for (let i = 0; i < n; i += 1) seen[tieredFixtureForecast(weather, `rate-fixture-${i}`)][tieredFixtureWashedOut(weather, `rate-fixture-${i}`) ? 1 : 0] += 1;
    const wet = seen.FAIR[1] + seen.UNSETTLED[1] + seen.WET[1];
    expect(Math.abs(wet / n - 0.05)).toBeLessThan(0.0021);
    for (const [band, share, chance] of [["FAIR", 0.7175, 0.00697], ["UNSETTLED", 0.205, 0.07317], ["WET", 0.0775, 0.3871]] as const) {
      const [dry, off] = seen[band];
      const total = dry + off;
      expect(dry).toBeGreaterThan(0);
      expect(off).toBeGreaterThan(0);
      // Four standard deviations of each measured share.
      expect(Math.abs(total / n - share)).toBeLessThan(4 * Math.sqrt((share * (1 - share)) / n));
      expect(Math.abs(off / total - chance)).toBeLessThan(4 * Math.sqrt((chance * (1 - chance)) / total));
    }
  }, 120_000);

  it("the displayed chances come from the config: 0.70%, 7.32% and 38.71%", () => {
    expect((["FAIR", "UNSETTLED", "WET"] as const).map((b) => tieredForecastChanceBp(CONFIG, b))).toEqual([70, 732, 3871]);
    const view = tieredWeatherView(opening)!;
    expect(view.washoutBp).toBe(500);
    expect(forecastText(view, "FAIR")).toBe("Fair: less than a 1% chance of no play");
    expect(forecastText(view, "UNSETTLED")).toBe("Unsettled: about a 7% chance of no play");
    expect(forecastText(view, "WET")).toBe("Wet: about a 39% chance of no play");
  });

  it("a world state names the pinned rules and no others", () => {
    expect(tieredWeatherConfigOf(opening.weather)).toBe(CONFIG);
    expect(() => tieredWeatherConfigOf({ ...opening.weather, configSha256: "0".repeat(64) })).toThrow("TIERED_WEATHER_CONFIG_NOT_PINNED");
  });

  it("its two stage names appear in tiered-weather.ts only, and the frozen delivery registry is unchanged", () => {
    const dir = "packages/simulation/src";
    const files = readdirSync(new URL(`../../${dir}/`, import.meta.url)).filter((f) => f.endsWith(".ts"));
    for (const name of ['"tier-washout"', '"tier-washout-forecast"']) expect(files.filter((f) => read(`${dir}/${f}`).toString("utf8").includes(name))).toEqual(["tiered-weather.ts"]);
    expect(DELIVERY_DRAW_REGISTRY).toEqual({
      EXECUTED_LENGTH: { stageName: "length", drawIndex: 0 }, LEGALITY: { stageName: "legality", drawIndex: 0 }, CONTACT: { stageName: "contact", drawIndex: 0 },
      SECTOR: { stageName: "sector", drawIndex: 0 }, IMMEDIATE_DISMISSAL: { stageName: "dismissal", drawIndex: 0 }, STUMPING: { stageName: "dismissal", drawIndex: 1 },
      FIELD_CHANCE: { stageName: "fielding", drawIndex: 0 }, FIELD_CONVERSION: { stageName: "fielding", drawIndex: 1 }, RUNS: { stageName: "running", drawIndex: 0 },
      RUN_OUT: { stageName: "running", drawIndex: 1 }, RUN_OUT_END: { stageName: "running", drawIndex: 2 },
    });
  });
});

describe("stage 9B: a season at a rate of 0 (plan 3.3 and 8.1 item 5)", () => {
  it("is the pinned season without weather, byte for byte, apart from the result's version label", async () => {
    const result: TieredSeasonResult = await playTieredSeasonAsync({ ...SEASON_INPUT, weather: configAt(0) }, turn);
    expect(washedOut(result.tierCompletions.flat())).toEqual([]);
    const { resultSha256: _r, ...core } = result;
    void _r;
    expect(hash({ ...core, resultVersion: "LC_STEP5_TIERED_SEASON_RESULT_V1" })).toBe(PINNED_V1_RESULT);
  }, 900_000);
});

describe("stage 9B: a washed-out fixture on its day (plan 3.4, 6.1, 6.3 and 6.4)", () => {
  const tier = opening.currentSeason.tiers.find((t) => t.teamIds.includes(MANAGED))!;
  const list = day1.progress.tierCompletions[opening.currentSeason.tiers.indexOf(tier)]! as readonly TieredSeasonCompletion[];
  const off = washedOut(day1.progress.tierCompletions.flat());
  const mine = off[0]!;
  const played = (day1.progress.tierCompletions.flat() as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed);
  const clubs = [mine.homeTeamId, mine.awayTeamId];
  const squadsOff = new Set(opening.lifecycle.activeWorld.teams.filter((t) => clubs.includes(t.teamId)).flatMap((t) => t.squadIds));

  it("the managed club's round 1 fixture is abandoned: no eleven, no archive, no digest, one condition entry with no fatigue", () => {
    expect(off).toHaveLength(1);
    expect(clubs).toContain(MANAGED);
    expect(mine).toMatchObject({ completionVersion: "LC_T20_TIER_MATCH_COMPLETION_V3", outcome: "ABANDONED_WITHOUT_A_BALL", roundNumber: 1 });
    expect(Object.keys(mine)).not.toContain("selectedTeams");
    expect(day1.progress.keepRecords.find((r) => r.fixtureId === mine.fixtureId)).toMatchObject({ keepsArchive: false, digestWritten: false });
    expect(day1.progress.digests.some((d) => d.fixtureId === mine.fixtureId)).toBe(false);
    expect(day1Step.archives.some((a) => JSON.stringify(a).includes(`"${mine.fixtureId}"`))).toBe(false);
    expect(day1.progress.careerState.appliedMatchConditions).toHaveLength(12);
    const conditions = day1.progress.careerState.playerConditions.filter((p) => squadsOff.has(p.playerId));
    expect(conditions.length).toBe(squadsOff.size);
    expect(conditions.every((p) => p.fatigueBp === 0)).toBe(true);
    expect(day1.progress.careerState.playerConditions.some((p) => p.fatigueBp > 0)).toBe(true);
  });

  it("the table: played 1, no result 1, 1 point each, no net run rate; the projections copy agrees", () => {
    const table = tierTable(tier.teamIds, list);
    for (const id of clubs) expect(table.find((r) => r.teamId === id)).toMatchObject({ played: 1, noResults: 1, wins: 0, losses: 0, ties: 0, points: 1, nrrX1000: null });
    expect(table).toEqual(seasonTableAfter(tier.teamIds, list.map((c) => appliedTierMatch(c) as AppliedSeasonMatch)));
  });

  it("morale: no step for either club, so its players keep the opening's values unless the press moved them", () => {
    const start = tieredSaveMorale(opening, officer)! as TieredMoraleTracker;
    const without = tieredSaveMorale(opening, officer)! as TieredMoraleTracker;
    applyTieredSeasonMatches(without as never, [list.filter((c) => !tierFixturePlayed(c))] as never, [], () => new Set());
    for (const id of squadsOff) expect(without.moraleOf(id)).toBe(start.moraleOf(id));
  });

  it("press: no result question, round 1 asks the season target only, for both clubs", () => {
    const now = tieredSavePress(day1, officer)!.press!;
    expect(now.open!.teamId).toBe(MANAGED);
    expect(now.open!.result).toBe("N");
    expect(now.open!.questions.map((q) => q.topic)).toEqual(["TARGET"]);
    const other = clubs.find((c) => c !== MANAGED)!;
    expect(now.log.find((e) => e.teamId === other)!.questions.map((q) => q.topic)).toEqual(["TARGET"]);
  });

  it("press after round 1 (item 206, Q6): a wash-out neither breaks nor extends a losing streak, leaves the form span alone and never asks STAR or MISFIRE", () => {
    const base = played.find((c) => c.scorecard.result.kind === "WIN")!;
    const loser = base.scorecard.result.winnerTeamId === base.homeTeamId ? base.awayTeamId : base.homeTeamId;
    const at = (c: T20TierMatchCompletion, round: number) => ({ ...c, roundNumber: round, fixtureId: `${c.fixtureId}-r${round}` }) as T20TierMatchCompletion;
    const rain = (round: number) => ({ ...mine, homeTeamId: base.homeTeamId, awayTeamId: base.awayTeamId, roundNumber: round, fixtureId: `rain-r${round}` }) as T20TierMatchCompletionV3;
    const ask = (matches: readonly TieredSeasonCompletion[]) => tieredPressConference({
      baseSeed: "lcxxvi-stage9b-press-v1", seasonNumber: 1, tierNumber: 2, tierTeamIds: [base.homeTeamId, base.awayTeamId], tierCompletions: matches, completion: matches.at(-1)!,
      teamId: loser, captainId: "captain-x", unavailableNext: new Set<string>(),
    });
    expect(tieredPressResultOf(rain(3), loser)).toBe("N");
    // Lost, lost, lost, rain: the streak of three still stands, whatever topic the draw picks.
    const topics = new Set<string>();
    for (let r = 4; r <= 8; r += 1) {
      const c = ask([at(base, 1), at(base, 2), at(base, 3), rain(r)]);
      expect(c).not.toBeNull();
      expect(c!.result).toBe("N");
      expect(c!.questions).toHaveLength(1);
      topics.add(c!.questions[0]!.topic);
    }
    for (const t of ["WIN", "LOSS", "STAR", "MISFIRE"]) expect(topics.has(t)).toBe(false);
    // The same recent matches with and without the rain between them give the same question pool.
    const pool = (matches: readonly TieredSeasonCompletion[]) => new Set([5, 6, 7, 8].map((r) => ask([...matches, rain(r)])?.questions[0]?.topic ?? "NONE"));
    expect(pool([at(base, 1), rain(2), at(base, 3), at(base, 4)])).toEqual(pool([at(base, 1), at(base, 3), at(base, 4)]));
    // One loss, then rain: no streak, no captain question.
    expect(ask([at(base, 1), rain(4)])?.questions.some((q) => q.topic === "CAPTAIN") ?? false).toBe(false);
  });

  it("statistics: each player's matches count only fixtures with a ball bowled", () => {
    const step = firstDay({ ...SEASON_INPUT, weather: configAt(5_000) });
    const all = step.cursor.tierCompletions.flat();
    const wet = washedOut(all);
    expect(wet.length).toBeGreaterThan(0);
    expect(wet.length).toBeLessThan(all.length);
    expect(step.cursor.digests.length + step.cursor.keepRecords.filter((k) => k.keepsArchive).length).toBe(all.length - wet.length);
  });

  it("two level clubs' wash-out gives 1 head-to-head point each and a later match decides them", () => {
    const base = played.find((c) => c.scorecard.result.kind === "WIN")!;
    const ids = [base.homeTeamId, base.awayTeamId];
    const rain = { ...mine, homeTeamId: ids[0]!, awayTeamId: ids[1]! } as T20TierMatchCompletionV3;
    const table = tierTable(ids, [rain, base]);
    expect(table[0]!.teamId).toBe(base.scorecard.result.winnerTeamId);
    expect(table.map((r) => [r.played, r.noResults, r.points])).toEqual([[2, 1, 3], [2, 1, 1]]);
    expect(table.map((r) => r.nrrX1000)).toEqual(tierTable(ids, [base]).map((r) => r.nrrX1000));
  });
});

describe("stage 9B: the same days again, and saves that do not match their draws", () => {
  it("the same opening gives the same day; the draw's own list is the day's wash-outs", () => {
    expect(nextDay(opening).state.stateSha256).toBe(day1.stateSha256);
    const weather = tieredSaveWeather(day1)!;
    for (const c of day1.progress.tierCompletions.flat() as readonly TieredSeasonCompletion[]) expect(tierFixturePlayed(c)).toBe(!tieredFixtureWashedOut(weather, c.fixtureId));
    expect(() => assertTieredSaveWashouts(day1)).not.toThrow();
    expect(day1.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V20_MATCH_DAY_VERSION);
  });

  it("a match-day save saved, loaded and exported is unchanged, and byte-stable from the first import on", async () => {
    const { repo } = await stored(opening, [v20.seasonPack]);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 9B", expectedRevision: opening.revision, state: day1, ownerId: OWNER, now: 1_001, updatedAt: AT, archives: day1Step.archives, rosterPacks: day1Step.rosterPacks });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(day1));
    const exported = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V21_ARCHIVE_VERSION);
    const fresh = () => new TieredWorldRepository(new MemoryTieredWorldStore());
    await expect(importPortableStreamed(fresh(), exported, importInput)).rejects.toThrow("IMPORT_WASHOUT_CHECK_MISSING");
    const second = fresh();
    expect(canonicalJson((await importPortableStreamed(second, exported, { ...importInput, checkWashouts })).state)).toBe(canonicalJson(day1));
    const again = await exportPortableCurrentStreamed(second, "s", AT);
    const third = fresh();
    await importPortableStreamed(third, again, { ...importInput, checkWashouts });
    expect(Buffer.from(await exportPortableCurrentStreamed(third, "s", AT)).equals(Buffer.from(again))).toBe(true);
  }, 300_000);

  it("a forged save (every fixture washed out, every hash right) is refused on import and cannot be played on", async () => {
    // The whole day abandoned by the game's own code under a rate of 100%, then sealed as a real save.
    const forgedDay = firstDay({
      worldId: opening.worldIdentity.worldId, careerId: opening.careerId, seasonNumber: 1, seasonSeed: opening.currentSeasonSeed, startDate: opening.currentSeason.careerState.startDate,
      world: opening.lifecycle.activeWorld, nationPack, tiers: opening.currentSeason.tiers.map((t) => t.teamIds) as unknown as TieredSeasonInput["tiers"], managedTeamId: MANAGED, weather: configAt(10_000),
    });
    const forged = sealTieredMatchDayStateV20({
      opening, revision: opening.revision + 1, press: day1.press,
      progress: { ...day1.progress, ...forgedDay.cursor } as unknown as PersistentWorldStateV20MatchDay["progress"],
    });
    expect(washedOut(forged.progress.tierCompletions.flat())).toHaveLength(12);
    expect(() => assertTieredSaveWashouts(forged)).toThrow("IMPORT_WASHOUT_MISMATCH");
    expect(() => nextDay(forged)).toThrow("RESUME_WASHOUT_MISMATCH");
    const { repo } = await stored(opening, [v20.seasonPack]);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Forged", expectedRevision: opening.revision, state: forged, ownerId: OWNER, now: 1_001, updatedAt: AT });
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    const target = new TieredWorldRepository(new MemoryTieredWorldStore());
    await expect(importPortableStreamed(target, file, { ...importInput, checkWashouts })).rejects.toThrow("IMPORT_WASHOUT_MISMATCH");
    expect(await target.load("s")).toBeNull();
  }, 300_000);
});

describe("stage 9B: the upgrade (item 206, Q9; plan 5.1)", () => {
  const v19 = createAt(WET_FIRST, PERSISTENT_WORLD_STATE_V19_VERSION);
  const old = v19.state as unknown as PersistentWorldStateV19;

  it("V19 to V20 at a season opening: every field kept, the weather rules added, twice the same, V19 unchanged", () => {
    const before = canonicalJson(old);
    const up = migrateTieredWorldStateV19ToV20(old);
    expect(canonicalJson(migrateTieredWorldStateV19ToV20(old))).toBe(canonicalJson(up));
    expect(canonicalJson(old)).toBe(before);
    const { worldStateVersion, stateSha256, weather, ...kept } = up;
    const { worldStateVersion: _v, stateSha256: _s, ...rest } = old;
    void _v; void _s; void stateSha256;
    expect(worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V20_VERSION);
    expect(weather.configVersion).toBe("LC_TIERED_WEATHER_CONFIG_V1");
    expect(canonicalJson(kept)).toBe(canonicalJson(rest));
    // A new V20 career is the V19 career with the weather rules.
    expect(canonicalJson(up)).toBe(canonicalJson(opening));
    const v18 = createAt(WET_FIRST, PERSISTENT_WORLD_STATE_V18_VERSION).state as unknown as PersistentWorldStateV18;
    expect(canonicalJson(migrateTieredWorldStateV19ToV20(migrateTieredWorldStateV18ToV19(v18)))).toBe(canonicalJson(up));
  });

  it("a V19 career plays on without wash-outs or a forecast, and exports as V20", async () => {
    const day = nextDay(old).state;
    expect(washedOut((day as unknown as PersistentWorldStateV20MatchDay).progress.tierCompletions.flat())).toEqual([]);
    expect(tieredSaveWeather(old)).toBeNull();
    expect(tieredWeatherView(old)).toBeNull();
    expect(() => migrateTieredWorldStateV19ToV20(day as never)).toThrow();
    const { repo } = await stored(old, [v19.seasonPack]);
    expect(portableArchiveVersion(await exportPortableCurrentStreamed(repo, "s", AT))).toBe(PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION);
  }, 300_000);

  it("the page offers it to V18 and V19 careers at an opening; a V17 career adds press first; a started season is refused", async () => {
    for (const version of [PERSISTENT_WORLD_STATE_V17_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, PERSISTENT_WORLD_STATE_V19_VERSION] as const) {
      const made = createAt(WET_SECOND, version);
      const { store } = await stored(made.state, [made.seasonPack], "old");
      const rt = runtimeOn(store, "unused");
      let view = await rt.openCareer("old");
      expect(view.weather).toBeNull();
      if (version === PERSISTENT_WORLD_STATE_V17_VERSION) {
        expect(view.canAddWeather).toBe(false);
        await expect(rt.addWeather()).rejects.toThrow("Wash-outs can be added only to a career saved before them, at a season opening.");
        view = await rt.addPress();
      }
      expect(view.canAddWeather).toBe(true);
      const upgraded = await rt.addWeather();
      expect(upgraded.canAddWeather).toBe(false);
      expect(upgraded.weather!.forecasts).toHaveLength(4);
      await expect(rt.addWeather()).rejects.toThrow("Wash-outs can be added only");
      const saved = (await new TieredWorldRepository(store).load("old"))!.state;
      expect(saved.stateSha256).toBe(createAt(WET_SECOND, PERSISTENT_WORLD_STATE_V20_VERSION).state.stateSha256);
    }
    const started = createAt(WET_SECOND, PERSISTENT_WORLD_STATE_V19_VERSION);
    const { store } = await stored(started.state, [started.seasonPack], "old");
    const rt = runtimeOn(store, "unused");
    await rt.openCareer("old");
    expect((await rt.advance(() => undefined)).canAddWeather).toBe(false);
    await expect(rt.addWeather()).rejects.toThrow("Wash-outs can be added only");
  }, 600_000);
});

describe("stage 9B: the forecast and the club's own fixture (plan 6.6 and 7)", () => {
  /** Every key path of a value, with array positions left out. */
  const keys = (value: unknown, at = ""): string[] => Array.isArray(value) ? value.flatMap((v) => keys(v, `${at}[]`))
    : value !== null && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => [`${at}.${k}`, ...keys(v, `${at}.${k}`)]) : [];

  it("a FAIR forecast can be washed out, and a view tells it from a played fixture by nothing but the band", async () => {
    const wetView = await runtimeOn(new MemoryTieredWorldStore(), FAIR_BUT_WET).create(MANAGED);
    const dryView = await runtimeOn(new MemoryTieredWorldStore(), WET_SECOND).create(MANAGED);
    const wetState = createAt(FAIR_BUT_WET, PERSISTENT_WORLD_STATE_V20_VERSION).state;
    const dryState = createAt(WET_SECOND, PERSISTENT_WORLD_STATE_V20_VERSION).state;
    expect([tieredUserMatchWashedOut(wetState), tieredUserMatchWashedOut(dryState)]).toEqual([true, false]);
    const own = (v: TieredView) => v.weather!.forecasts.find((f) => f.fixtureId === v.userMatch!.fixtureId)!;
    expect([own(wetView).band, own(dryView).band]).toEqual(["FAIR", "FAIR"]);
    expect(wetView.userMatch!.suggested).toHaveLength(11);
    expect(wetView.notes).toEqual(dryView.notes);
    expect(new Set(keys(wetView))).toEqual(new Set(keys(dryView)));
    for (const [view, state] of [[wetView, wetState], [dryView, dryState]] as const) {
      expect(view.weather!.forecasts.every((f) => canonicalJson(Object.keys(f).sort()) === canonicalJson(["band", "fixtureId"]))).toBe(true);
      expect(Object.keys(view.weather!).sort()).toEqual(["chanceBp", "fixtures", "forecasts", "washoutBp"]);
      expect(view.weather!.forecasts).toEqual(tieredNextForecasts(state));
      const text = JSON.stringify(view);
      expect(text).not.toContain((state as unknown as PersistentWorldStateV20).currentSeasonSeed);
      expect(text).not.toMatch(/abandoned/i);
      // The only fields about it anywhere in the view are the public 5% rate and the three bands' public chances.
      expect([...new Set(keys(view))].filter((k) => /wash|seed|draw|wet/i.test(k)).sort()).toEqual([".weather.chanceBp.WET", ".weather.washoutBp"]);
    }
  }, 300_000);

  it("a session for a washed-out fixture is refused, and its setup is the same as any other's", () => {
    const setup = prepareTieredUserMatch({ state: opening, nationPack, pressOfficer: officer })!;
    expect(setup.suggested.playerIds).toHaveLength(11);
    expect(playUserTierFixture).toBeTypeOf("function");
    const steps = playTieredWorldToNextMatchDaySteps({ state: opening, nationPack, pressOfficer: officer, userMatch: { fixtureId: setup.fixtureId, session: {} } });
    expect(() => { for (let s = steps.next(); !s.done; s = steps.next()); }).toThrow("USER_MATCH_WASHED_OUT");
  });
});

describe("stage 9B: a whole world state V27 season through the page's runtime", () => {
  const store = new MemoryTieredWorldStore();
  const repo = new TieredWorldRepository(store);
  let rt: TieredRuntime;
  let last: TieredView;
  let next: TieredView;
  let record: CompletedTieredSeasonRecordV4;
  let state: PersistentWorldStateV27;
  /** The order the washed-out first match was started with: the fourth batter opens, and nothing else is changed. */
  let userOrder: PersistentWorldStateV27["userOrder"];

  beforeAll(async () => {
    rt = runtimeOn(store, WET_FIRST);
    const created = await rt.create(MANAGED);
    // A wrong eleven is refused before the weather is looked at, as for any fixture.
    await expect(rt.prepareMatch(created.userMatch!.suggested.slice(1))).rejects.toThrow("Pick exactly 11 players.");
    // So is a wrong order, and the suggested order is worked out: neither tells a wash-out from a match.
    const { eleven, suggested, remembered, notes } = await rt.suggestOrder(created.userMatch!.suggested);
    expect({ eleven, remembered, notes }).toEqual({ eleven: suggested, remembered: false, notes: [] });
    expect(eleven.playerIds).toEqual(created.userMatch!.suggested);
    await expect(rt.prepareMatch(eleven.playerIds, undefined, { ...eleven, keeperId: "p323" })).rejects.toThrow("The keeper must be a wicketkeeper in your XI, and the captain must be in your XI.");
    const battingOrder = [eleven.playerIds[3]!, ...eleven.playerIds.filter((_, i) => i !== 3)];
    userOrder = { orderVersion: TIERED_USER_ORDER_VERSION, battingOrder, keeperId: null, standInCaptainId: null };
    const answer = await rt.prepareMatch(battingOrder, undefined, { keeperId: eleven.keeperId, captainId: eleven.captainId });
    if (!("abandoned" in answer)) throw new Error("the fixture was not abandoned");
    const f = created.weather!.fixtures.find((x) => x.isUser)!;
    expect(answer.abandoned).toBe(`${f.home} v ${f.away}: abandoned without a ball (rain). No result, 1 point each.`);
    last = answer.view;
    // The day is the one ADVANCE plays in a career that remembers nothing; the order is remembered all the same. A new
    // career's matches are on the engine with umpires and reviews, so the day it is held to is a V27 career's, not `day1`'s.
    const saved = (await repo.load(last.saveId))!.state as PersistentWorldStateV27MatchDay;
    const plain = nextDay(createAt(WET_FIRST, PERSISTENT_WORLD_STATE_V27_VERSION).state).state as PersistentWorldStateV27MatchDay;
    expect(canonicalJson(saved.progress)).toBe(canonicalJson(plain.progress));
    expect(saved.userOrder).toEqual(userOrder);
    expect(last.lastResults).toEqual([`Round 1: ${answer.abandoned}`]);
    expect(last.table.find((r) => r.isUser)).toMatchObject({ played: 1, noResults: 1, points: 1 });
    expect(last.results.flat().find((r) => r.involvesUser)).toMatchObject({ kept: false, washedOut: true, text: answer.abandoned });
    await expect(rt.replay(f.fixtureId)).rejects.toThrow("not kept in this save");
    // A second start of the same fixture is not possible, and a stale session changes nothing.
    expect(await rt.applyMatch({ saveId: last.saveId, fixtureId: f.fixtureId }, {}, () => undefined)).toMatchObject({ applied: false });
    while (last.stage !== "SEASON_FINISHED") last = await rt.advance(() => undefined);
    const { renewals } = await rt.renewals(null);
    await rt.renewals({ decisions: renewals.players.map((p) => [p.playerId, p.suggestedKeep ? p.preferredTerm : 0]), confirm: true });
    let auction = await rt.auction(null);
    while (auction.view === null) auction = await rt.auction("D");
    next = auction.view;
    state = (await repo.load(next.saveId))!.state as unknown as PersistentWorldStateV27;
    record = await repo.loadCompletedSeason(next.saveId, state.completedSeasons[0]!.seasonId, state.completedSeasons[0]!.recordSha256) as CompletedTieredSeasonRecordV4;
  }, 1_500_000);

  it("finishes with a record V4 whose wash-outs are its draws; every club played 14, and the tables agree with the projections copy", () => {
    expect(next).toMatchObject({ seasonNumber: 2, completedSeasons: 1, stage: "OPENING" });
    expect(state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V27_VERSION);
    // Every later match was left to the computer, so the order is as it was, less anyone who has left the club.
    const squad = state.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)!.squadIds as readonly string[];
    expect(state.userOrder).toEqual({ ...userOrder!, battingOrder: userOrder!.battingOrder!.filter((id) => squad.includes(id)) });
    expect(record.completedSeasonVersion).toBe(COMPLETED_TIERED_SEASON_RECORD_V4_VERSION);
    expect(record.seasonSeed).toBe(opening.currentSeasonSeed);
    const all = record.tiers.flatMap((t) => t.completedMatches) as readonly TieredSeasonCompletion[];
    const wet = opening.currentSeason.tiers.flatMap((t) => t.schedule.fixtures).filter((f) => tieredFixtureWashedOut(tieredSaveWeather(opening)!, f.fixtureId)).map((f) => f.fixtureId);
    expect(washedOut(all).map((c) => c.fixtureId).sort()).toEqual(wet.sort());
    expect(wet).toHaveLength(12);
    for (const t of record.tiers) {
      expect(t.table).toEqual(seasonTableAfter(t.table.map((r) => r.teamId), (t.completedMatches as readonly TieredSeasonCompletion[]).map((c) => appliedTierMatch(c) as AppliedSeasonMatch)));
      expect(t.table.every((r) => r.played === 14)).toBe(true);
    }
    // Players' career matches count only fixtures with a ball bowled; the clubs' histories count every fixture.
    expect(state.careerProjection.players.reduce((n, p) => n + p.matches, 0)).toBe((168 - wet.length) * 22);
  });

  it("the finished season exports as V28 and imports; the new save reads the same history", async () => {
    const file = await rt.exportCareer(() => undefined);
    expect(portableArchiveVersion(file.bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION);
    const other = runtimeOn(new MemoryTieredWorldStore(), "9bimport00000001");
    const imported = await other.importCareer(file.bytes, () => undefined);
    expect(imported.weather).toEqual(next.weather);
    expect(await other.history(() => undefined)).toEqual(await rt.history(() => undefined));
  }, 600_000);

  it("a record with a wash-out removed, moved or added, or with another season's seed, is refused", () => {
    expect(() => assertTieredRecordWashouts(record)).not.toThrow();
    const edit = (change: (list: TieredSeasonCompletion[]) => void) => {
      const copy = structuredClone(record);
      change(copy.tiers[1]!.completedMatches as TieredSeasonCompletion[]);
      return copy;
    };
    const wetAt = (list: TieredSeasonCompletion[]) => list.findIndex((c) => !tierFixturePlayed(c));
    const dryAt = (list: TieredSeasonCompletion[]) => list.findIndex(tierFixturePlayed);
    const identity = (c: TieredSeasonCompletion) => ({ fixtureId: c.fixtureId, matchId: c.matchId, homeTeamId: c.homeTeamId, awayTeamId: c.awayTeamId });
    // Added: a played fixture becomes a wash-out.
    expect(() => assertTieredRecordWashouts(edit((l) => { l[dryAt(l)] = { ...l[wetAt(l)]!, ...identity(l[dryAt(l)]!) } as TieredSeasonCompletion; }))).toThrow("IMPORT_WASHOUT_MISMATCH");
    // Removed: a wash-out becomes a played fixture.
    expect(() => assertTieredRecordWashouts(edit((l) => { l[wetAt(l)] = { ...l[dryAt(l)]!, ...identity(l[wetAt(l)]!) } as TieredSeasonCompletion; }))).toThrow("IMPORT_WASHOUT_MISMATCH");
    // Moved: the two swap identities.
    expect(() => assertTieredRecordWashouts(edit((l) => {
      const [w, d] = [wetAt(l), dryAt(l)];
      const [a, b] = [l[w]!, l[d]!];
      l[w] = { ...a, ...identity(b) } as TieredSeasonCompletion;
      l[d] = { ...b, ...identity(a) } as TieredSeasonCompletion;
    }))).toThrow("IMPORT_WASHOUT_MISMATCH");
    expect(() => assertTieredRecordWashouts({ ...record, seasonSeed: `${record.seasonSeed}x` })).toThrow("IMPORT_WASHOUT_MISMATCH");
  });
});
