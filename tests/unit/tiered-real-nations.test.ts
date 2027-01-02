/**
 * World state V28 (docs/pavilion/step13/REAL_NATIONS.md; owner decisions 274 and 275): internationals between eight real nations.
 * The pack, the ranking's points, the fixtures, the home-based players, the squads and the junior place, and a career that is the
 * same each time, however it is saved and moved. Careers before V27 are held by `scripts/step13/careers/v26-goldens.ts`.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import {
  InternationalCallUpsV2Schema, InternationalT20CalendarV2Schema, PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION,
  PERSISTENT_WORLD_STATE_V28_VERSION, PersistentWorldStateV27Schema, PersistentWorldStateV28Schema, type InternationalT20CalendarV2, type NationId, type NationPack, type NationPackV2, type NationRanking,
  type PersistentWorldStateV28, type T20InternationalMatchCompletion,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 as pressOfficer } from "@lcxxvi/ai";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { isBowlingCapable } from "@lcxxvi/data";
import { HOME_BASED_RULE, validateRealNationPack } from "@lcxxvi/data/tiered";
import { buildLifecycleRosterPack } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { NATIONS, REAL_NATIONS, TIERED_WORLD, tieredCareer } from "../helpers/tiered-t20-06.js";

const bytes = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}.json`, import.meta.url)));
const json = <T>(name: string) => JSON.parse(new TextDecoder().decode(bytes(name))) as T;
const AT = "2027-03-01T00:00:00.000Z", OWNER = "owner-real-nations", SEED = "lcxxvi-real-nations-unit";
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const IDS = REAL_NATIONS.nations.map((n) => n.nationId);
const start = sim.startingNationRanking(REAL_NATIONS);
const career = (version: string = PERSISTENT_WORLD_STATE_V28_VERSION, seed = SEED) => tieredCareer({ version, names: "V3", seed, controlledTeamId: "team-09" }) as unknown as PersistentWorldStateV28;
const sum = (r: NationRanking) => r.reduce((n, x) => n + x.points, 0);

let v28: PersistentWorldStateV28;
beforeAll(() => { v28 = career(); }, 300_000);

describe("the nation pack", () => {
  it("is the pinned file and no other, and is never taken for the invented nations", () => {
    expect(sim.isRealNationPack(REAL_NATIONS)).toBe(true);
    expect(sim.isRealNationPack(NATIONS)).toBe(false);
    const changed = bytes("real-nations-08-01");
    changed[changed.length - 20]! ^= 1;
    expect(() => sim.verifyRealNationPackBytes(changed, TIERED_WORLD)).toThrow();
    expect(() => validateRealNationPack(json("fictional-nations-08-01"), TIERED_WORLD)).toThrow();
  });

  it("has the eight nations in the order of May 2026, each with its own colours and emblem", () => {
    expect(REAL_NATIONS.nations.map((n) => n.name)).toEqual(["India", "England", "Australia", "New Zealand", "South Africa", "Pakistan", "West Indies", "Bangladesh"]);
    expect(start.every((r, i) => i === 0 || r.points < start[i - 1]!.points)).toBe(true);
    expect(new Set(REAL_NATIONS.nations.map((n) => n.emblem)).size).toBe(8);
    expect(new Set(REAL_NATIONS.nations.map((n) => n.colours.join())).size).toBe(8);
  });

  it("gives every starting player one country, and marks those the data says nothing about", () => {
    for (const p of TIERED_WORLD.players) expect([REAL_NATIONS.nationality[p.playerId] !== undefined, REAL_NATIONS.outside[p.playerId] !== undefined].filter(Boolean), p.playerId).toHaveLength(1);
    const home = new Map(TIERED_WORLD.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
    expect(Object.keys(REAL_NATIONS.unmarked)).toHaveLength(25);
    for (const id of Object.keys(REAL_NATIONS.unmarked)) expect(REAL_NATIONS.nationality[id], id).toBe(REAL_NATIONS.clubHomeNation[home.get(id)!]);
  });

  it("shares the 22 stars, guests and named cricketers among all eight, the six best in six nations", () => {
    const nationOf = sim.tieredSaveNationOf(v28, REAL_NATIONS), stars = v28.featuredPlayers!.players as readonly { featuredId: string; playerId: string }[], skill = new Map(v28.lifecycle.activeWorld.players.map((p) => [p.playerId, Math.max(...Object.values(p.skills.T20))]));
    expect(stars).toHaveLength(22);
    for (const p of stars) expect(nationOf(p.playerId), p.featuredId).toBe(REAL_NATIONS.featuredNationality[p.featuredId]);
    expect(IDS.map((id) => stars.filter((p) => nationOf(p.playerId) === id).length)).toEqual([4, 5, 2, 1, 3, 2, 2, 3]);
    const six = ["paul-bracewell", "alex-forbes", "julian-penwright", "wade-taylor", "sam-forbes", "lachlan-stuart"];
    expect(new Set(six.map((id) => REAL_NATIONS.featuredNationality[id])).size).toBe(6);
    expect(Math.min(...stars.filter((p) => six.includes(p.featuredId)).map((p) => skill.get(p.playerId)!))).toBeGreaterThan(80);
    expect(() => sim.careerNationOf(REAL_NATIONS, {}, { players: [{ featuredId: "nobody", playerId: "p001" }] })).toThrow("FEATURED_WITHOUT_NATION");
  });

  it("has invented names that no one else in the game has or can be given", () => {
    const names = REAL_NATIONS.nations.flatMap((n) => n.given.flatMap((g) => n.family.map((f) => `${g} ${f}`.toLowerCase())));
    expect(new Set(names).size).toBe(names.length);
    const layer = json<{ players: { name: string }[]; createdNames: { given: string[]; family: string[] }[] }>("australian-indian-names-24-03");
    const taken = new Set([...TIERED_WORLD.players.map((p) => p.name), ...layer.players.map((p) => p.name), ...layer.createdNames.flatMap((g) => g.given.flatMap((x) => g.family.map((f) => `${x} ${f}`)))].map((n) => n.toLowerCase()));
    expect(names.filter((n) => taken.has(n))).toEqual([]);
  });
});

describe("the ranking", () => {
  const match = (host: string, away: string, winner: string | null) => ({ hostNationId: host, awayNationId: away, scorecard: { result: winner ? { kind: "WIN", winnerTeamId: winner } : { kind: "TIE", winnerTeamId: null } } }) as unknown as T20InternationalMatchCompletion;
  const after = (...m: T20InternationalMatchCompletion[]) => Object.fromEntries(sim.nationRankingAfter(start, m).map((r) => [r.nationId, r.points]));

  it("moves more points the further the winner stood below the loser", () => {
    // 1105 against 1075: 30 apart. 1105 against 895: 210 apart. 1105 against 1045: 60 apart.
    expect(after(match("nation-01", "nation-02", "nation-01"))["nation-01"]).toBe(1110);
    expect(after(match("nation-01", "nation-08", "nation-01"))["nation-01"]).toBe(1107);
    expect(after(match("nation-01", "nation-08", "nation-08"))["nation-08"]).toBe(903);
    expect(after(match("nation-01", "nation-03", "nation-01"))["nation-01"]).toBe(1109);
    expect(after(match("nation-01", "nation-03", "nation-03"))["nation-03"]).toBe(1051);
  });

  it("moves two points at a tie between nations fifty or more apart, and none closer", () => {
    expect(after(match("nation-01", "nation-08", null))).toMatchObject({ "nation-01": 1103, "nation-08": 897 });
    expect(after(match("nation-01", "nation-02", null))).toMatchObject({ "nation-01": 1105, "nation-02": 1075 });
  });

  it("takes from one what it gives the other, and puts the most points first", () => {
    const upsets = Array.from({ length: 12 }, () => match("nation-01", "nation-08", "nation-08")), moved = sim.nationRankingAfter(start, upsets);
    expect(sum(moved)).toBe(sum(start));
    expect(moved.every((r, i) => i === 0 || r.points <= moved[i - 1]!.points)).toBe(true);
    expect(moved.findIndex((r) => r.nationId === "nation-08")).toBeLessThan(7);
    expect(start[0]!.points).toBe(1105);
  });
});

describe("the fixtures", () => {
  const calendar = (seasonNumber: number, openingRanking: NationRanking = start): InternationalT20CalendarV2 => sim.generateRealInternationalCalendar({ seasonId: "s", gameId: "g", seasonNumber, seasonSeed: "seed", startDate: "2027-03-01", nationPack: REAL_NATIONS, openingRanking });

  it("are 24 a season, each nation once in a window, the same each time", () => {
    for (let n = 1; n <= 7; n += 1) {
      const c = calendar(n);
      expect(InternationalT20CalendarV2Schema.parse(c).fixtures).toHaveLength(24);
      for (const w of c.windows) expect(new Set(w.series.flatMap((s) => [s.hostNationId, s.awayNationId])).size).toBe(8);
      expect(canonicalJson(calendar(n))).toBe(canonicalJson(c));
    }
  });

  it("set the second window from the ranking as the season opened: top four, then bottom four", () => {
    const turned = [...start].reverse().map((r, i) => ({ nationId: r.nationId, points: 1200 - i })), top = turned.slice(0, 4).map((r) => r.nationId), met = new Set<string>();
    for (let n = 1; n <= 3; n += 1) for (const s of calendar(n, turned).windows[1]!.series) {
      const host = turned.findIndex((r) => r.nationId === s.hostNationId), away = turned.findIndex((r) => r.nationId === s.awayNationId);
      expect(host).toBeLessThan(away);
      expect(top.includes(s.hostNationId)).toBe(top.includes(s.awayNationId));
      met.add(`${s.hostNationId}:${s.awayNationId}`);
    }
    expect(met.size).toBe(12);
  });
});

describe("home-based players", () => {
  const all = (seasonNumber: number, counts: Record<string, number> = {}) => sim.homeBasedPlayers({ pack: REAL_NATIONS, baseSeed: SEED, seasonNumber, calendarYear: 2026 + seasonNumber }, counts);

  it("fill a nation with fewer than thirty club players, and no other", () => {
    const groups = all(1, { "nation-01": 109, "nation-02": 30, "nation-03": 304, "nation-04": 29 });
    expect([...groups.keys()]).toEqual(["nation-04", "nation-05", "nation-06", "nation-07", "nation-08"]);
    for (const g of groups.values()) {
      expect(g.map((p) => p.role)).toEqual([...HOME_BASED_RULE.roles]);
      expect(g.filter((p) => isBowlingCapable(p)).length).toBe(8);
      for (const p of g) expect(Math.max(...Object.values(p.skills.T20)), p.playerId).toBeLessThanOrEqual(HOME_BASED_RULE.bestRating);
    }
  });

  it("are the same each time, keep their names as they age, and never share one in fifty seasons", () => {
    const names = new Map<string, string>();
    for (let season = 1; season <= 50; season += 1) {
      const now = [...all(season).values()].flat();
      if (season % 10 === 1) expect(canonicalJson([...all(season).values()].flat())).toBe(canonicalJson(now));
      for (const p of now) { expect(names.get(p.playerId) ?? p.name).toBe(p.name); names.set(p.playerId, p.name); }
      for (const p of now) expect(sim.ageOn(p.birthDate, `${2026 + season}-12-31`), p.playerId).toBeLessThanOrEqual(HOME_BASED_RULE.lastAge[1]);
    }
    expect(new Set([...names.values()].map((n) => n.toLowerCase())).size).toBe(names.size);
  }, 120_000);
});

describe("the young player's place", () => {
  it("is always held by somebody of 18 to 21 at both naming days, and nobody in a group is under 18", () => {
    for (let c = 0; c < 12; c += 1) for (let season = 1; season <= 12; season += 1) {
      const year = 2026 + season;
      for (const [nation, g] of sim.homeBasedPlayers({ pack: REAL_NATIONS, baseSeed: `young-${c}`, seasonNumber: season, calendarYear: year }, {})) {
        const young = g[HOME_BASED_RULE.youngPlace]!;
        for (const day of [`${year}-03-10`, `${year}-03-25`]) {
          expect(sim.isNationalJunior(young.birthDate, day), `${nation} ${season} ${young.birthDate}`).toBe(true);
          expect(Math.min(...g.map((p) => sim.ageOn(p.birthDate, day)))).toBeGreaterThanOrEqual(18);
        }
      }
    }
  }, 120_000);
});

describe("the squads", () => {
  const named = (state: PersistentWorldStateV28, windowIndex: 1 | 2 = 1) => {
    const world = state.lifecycle.activeWorld, season = state.currentSeason, pack = buildLifecycleRosterPack(world, state.worldIdentity.worldId, 1, 0), nationOf = sim.tieredSaveNationOf(state, REAL_NATIONS), counts = sim.nationClubCounts(world.players, nationOf);
    let careerState = sim.createTieredCareerDayState({ careerId: state.careerId, pack, schedules: season.tiers.map((t) => t.schedule) as never, calendar: season.calendar });
    while (careerState.currentDate < season.calendar.windows[windowIndex - 1]!.namingDate) careerState = sim.advanceTieredCareerDay(careerState);
    const home = sim.homeBasedPlayers({ pack: REAL_NATIONS, baseSeed: state.worldIdentity.baseSeed, seasonNumber: 1, calendarYear: 2027 }, counts);
    const result = sim.nameWindowSquads({ world, nationPack: REAL_NATIONS, calendar: season.calendar, windowIndex, careerState, real: { order: sim.sortedByClubPlayers(counts, IDS), nationOf, home, form: new Map() } });
    return { result, home, nationOf, world, people: new Map<string, Player>([...world.players, ...[...home.values()].flat()].map((p) => [p.playerId, p])) };
  };

  it("are full and legal for all eight, with nobody twice and no one from another country", () => {
    const { result, home, nationOf, people } = named(v28), homeIds = new Map([...home].flatMap(([n, ps]) => ps.map((p) => [p.playerId, n] as const)));
    expect(result.squads.map((s) => s.nationId)).toEqual(IDS);
    const ids = result.squads.flatMap((s) => s.playerIds);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of result.squads) {
      const squad = s.playerIds.map((id) => people.get(id)!);
      expect(squad.length, s.nationId).toBeGreaterThanOrEqual(13);
      expect(squad.filter((p) => p.role === "KEEPER").length, s.nationId).toBeGreaterThanOrEqual(1);
      expect(squad.filter((p) => isBowlingCapable(p)).length, s.nationId).toBeGreaterThanOrEqual(5);
      for (const id of s.playerIds) expect(homeIds.get(id) ?? nationOf(id), id).toBe(s.nationId);
      if (s.juniorId) { const age = sim.ageOn(people.get(s.juniorId)!.birthDate, v28.currentSeason.calendar.windows[0]!.namingDate); expect(age).toBeGreaterThanOrEqual(18); expect(age).toBeLessThanOrEqual(21); }
    }
    expect(result.squads.some((s) => s.juniorId)).toBe(true);
  });

  it("call up only club players, and leave every club its fourteen", () => {
    const { result, home, world } = named(v28), homeIds = new Set([...home.values()].flat().map((p) => p.playerId)), away = new Set(result.entries.map((e) => e.playerId));
    expect([...away].filter((id) => homeIds.has(id))).toEqual([]);
    expect(result.squads.flatMap((s) => s.playerIds).filter((id) => !homeIds.has(id)).every((id) => away.has(id))).toBe(true);
    for (const t of world.teams) expect(t.squadIds.filter((id) => !away.has(id)).length, t.teamId).toBeGreaterThanOrEqual(14);
    const callUps = sim.withNamedWindow(sim.emptyInternationalCallUps(v28.currentSeason.seasonId, v28.currentSeason.calendar), result);
    expect(InternationalCallUpsV2Schema.parse(callUps).windowsNamed).toEqual([1]);
  });
});

describe("the junior place", () => {
  const calendar = () => v28.currentSeason.calendar;
  const fixture = (host: string, away: string, matchNumber: number) => ({ windowIndex: 1, seriesIndex: 1, matchNumber, hostNationId: host, awayNationId: away });
  const won = (winner: string | null) => ({ windowIndex: 1, seriesIndex: 1, scorecard: { result: winner ? { kind: "WIN", winnerTeamId: winner } : { kind: "TIE", winnerTeamId: null } } }) as unknown as T20InternationalMatchCompletion;

  it("plays the first match against a nation four or more places lower, and the third of a settled series", () => {
    const plays = (f: ReturnType<typeof fixture>, nation: string, ...m: T20InternationalMatchCompletion[]) => sim.juniorPlays(calendar(), f, nation, m);
    expect(plays(fixture("nation-01", "nation-05", 1), "nation-01")).toBe(true);
    expect(plays(fixture("nation-01", "nation-05", 1), "nation-05")).toBe(false);
    expect(plays(fixture("nation-01", "nation-04", 1), "nation-01")).toBe(false);
    expect(plays(fixture("nation-01", "nation-08", 2), "nation-01", won("nation-01"))).toBe(false);
    expect(plays(fixture("nation-01", "nation-02", 3), "nation-02", won("nation-01"), won("nation-01"))).toBe(true);
    expect(plays(fixture("nation-01", "nation-02", 3), "nation-02", won("nation-01"), won("nation-02"))).toBe(false);
    expect(plays(fixture("nation-01", "nation-02", 3), "nation-02", won(null), won(null))).toBe(false);
  });
});

describe("a world state V28 career", () => {
  it("starts on the real nations with the ranking as published, and V27 reads as it did", () => {
    expect(v28.nations.seasonRankings).toEqual([]);
    expect(v28.currentSeason.calendar.openingRanking).toEqual(start);
    expect(canonicalJson(career())).toBe(canonicalJson(v28));
    const v27 = career(PERSISTENT_WORLD_STATE_V27_VERSION);
    expect(PersistentWorldStateV27Schema.safeParse(v27).success).toBe(true);
    expect(PersistentWorldStateV28Schema.safeParse(v27).success).toBe(false);
    expect(PersistentWorldStateV27Schema.safeParse(v28).success).toBe(false);
    // The same seed gives the same clubs, players, contracts and club fixtures: only the internationals differ.
    expect(canonicalJson(v28.lifecycle)).toBe(canonicalJson(v27.lifecycle));
    expect(canonicalJson(v28.economy)).toBe(canonicalJson(v27.economy));
    expect(canonicalJson(v28.currentSeason.tiers)).toBe(canonicalJson(v27.currentSeason.tiers));
  }, 300_000);

  it("is refused on the invented nations, and V27 on the real ones, and without the default names", () => {
    const make = (worldStateVersion: string, nationPack: NationPack | NationPackV2, more: object) => () => sim.createNewTieredWorldState({
      worldId: "w", careerId: "c", baseSeed: "x", startDate: "2027-03-01", world: TIERED_WORLD, nationPack, controlledTeamId: "team-09", worldStateVersion, ...more,
    } as never);
    expect(make(PERSISTENT_WORLD_STATE_V28_VERSION, NATIONS, { nameLayer: "V3" })).toThrow("NATION_PACK_OF_ANOTHER_VERSION");
    expect(make(PERSISTENT_WORLD_STATE_V27_VERSION, REAL_NATIONS, {})).toThrow("NATION_PACK_OF_ANOTHER_VERSION");
    expect(make(PERSISTENT_WORLD_STATE_V28_VERSION, REAL_NATIONS, {})).toThrow("REAL_NATIONS_NEED_THE_DEFAULT_NAMES_AND_WORLD");
    expect(() => sim.previewTieredRenewals({ state: v28, nationPack: NATIONS, pressOfficer } as never)).toThrow();
  });

  it("is saved, exported as V29, imported byte for byte and plays on the same", async () => {
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore()), other = new TieredWorldRepository(new MemoryTieredWorldStore());
    for (const r of [repo, other]) await r.acquireLease("s", OWNER, 1_000);
    const play = (state: sim.TieredCareerSaveState) => sim.playTieredWorldToNextMatchDayAsync({ state, nationPack: REAL_NATIONS, pressOfficer, reviewCaptain }, turn);
    const save = { saveId: "s", kind: "AUTO", title: "Nations", ownerId: OWNER, updatedAt: AT } as const, first = await play(v28);
    await repo.commit({ ...save, expectedRevision: null, state: v28, now: 1_000, rosterPacks: [buildLifecycleRosterPack(v28.lifecycle.activeWorld, v28.worldIdentity.worldId, 1, 0)] });
    await repo.commit({ ...save, expectedRevision: v28.revision, state: first.state, now: 2_000, archives: first.archives, rosterPacks: first.rosterPacks });
    const loaded = (await repo.load("s"))!.state;
    expect(canonicalJson(loaded)).toBe(canonicalJson(first.state));
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(file)).toBe(PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION);
    await importPortableStreamed(other, file, { saveId: "s", title: "Nations", ownerId: OWNER, updatedAt: AT, now: 1_001, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } });
    const moved = (await other.load("s"))!.state;
    expect(canonicalJson(moved)).toBe(canonicalJson(first.state));
    expect(canonicalJson((await play(moved)).state)).toBe(canonicalJson((await play(first.state)).state));
  }, 600_000);

  it("names a new free agent from his own country, apart from every youth and every other player", () => {
    const ledger = Array.from({ length: 160 }, (_, i) => ({ sequence: i + 1, seasonNumber: 2, playerId: `free-${i}`, nationId: IDS[i % 8] as NationId, reason: "FREE_AGENT", sourceTeamId: null })) as never;
    const names = sim.realFreeAgentNames(REAL_NATIONS, ledger, SEED, TIERED_WORLD.players.map((p) => p.name));
    expect(names.size).toBe(160);
    expect(new Set([...names.values()].map((n) => n.toLowerCase())).size).toBe(160);
    for (let i = 0; i < 160; i += 1) { const [, ...family] = names.get(`free-${i}`)!.split(" "); expect(REAL_NATIONS.nations[i % 8]!.family).toContain(family.join(" ")); }
    const home = new Set([...sim.homeBasedPlayers({ pack: REAL_NATIONS, baseSeed: SEED, seasonNumber: 1, calendarYear: 2027 }, {}).values()].flat().map((p) => p.name));
    expect([...names.values()].filter((n) => home.has(n))).toEqual([]);
  });
});

describe("the game", () => {
  const runtime = (made = 0) => createTieredRuntime({
    worldBytes: bytes("fictional-tiers-24-01"), manifest: json("fictional-tiers-24-01.manifest"), nationBytes: bytes("fictional-nations-08-01"), store: new MemoryTieredWorldStore(), ownerId: OWNER,
    now: () => 1_000, isoNow: () => AT, newId: () => `nations${(made += 1)}`, turn, nameLayerBytes: async (id) => bytes(id), abilitiesBytes: async () => bytes("namesake-abilities-24-01"), realNationBytes: async () => bytes("real-nations-08-01"),
  });

  it("starts a default career between the real nations, shows their ranking, and leaves a career with invented names on V27", async () => {
    const rt = runtime(), view = await rt.create("team-09", "DEFAULT");
    expect(view.internationals.ranking!.map((r) => [r.place, r.nation, r.points, r.moved])).toEqual(REAL_NATIONS.nations.map((n, i) => [i + 1, n.name, n.startingPoints, 0]));
    expect(view.internationals.windows.flatMap((w) => w.series.flatMap((s) => s.matches.map((m) => m.venue))).filter((v) => /^(venue|ground)-/.test(v))).toEqual([]);
    expect(portableArchiveVersion((await rt.exportCareer(() => undefined)).bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V29_ARCHIVE_VERSION);
    const plain = runtime(50), old = await plain.create("team-09");
    expect(old.internationals.ranking).toBeNull();
    expect(portableArchiveVersion((await plain.exportCareer(() => undefined)).bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION);
  }, 600_000);
});
