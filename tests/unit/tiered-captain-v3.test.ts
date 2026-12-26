/**
 * Three-tier internationals under fixture captain V3 (docs/pavilion/step12/T20_CAREER_TEMPO.md section 5; owner item 283):
 * a new career (world state V24) is a V22 career until its first international, which V3 plays; club fixtures stay on V2;
 * the career is the same each time, however it is saved and loaded; and it exports as V25.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V22_VERSION,
  PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION, PersistentWorldStateV22Schema, PersistentWorldStateV24Schema,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import { buildLifecycleRosterPack } from "@lcxxvi/simulation";
import {
  advanceTieredCareerDay, assertTieredRecordWashouts, assertTieredSaveWashouts, buildInternationalRosterPack, createNewTieredWorldState, createTieredCareerDayState,
  DEFAULT_TIERED_GAMEPLAY_MODEL, generateInternationalCalendar, generateTieredSeasonSchedules, nameWindowSquads, playTieredWorldToNextMatchDaySteps,
  simulateInternational, verifyTieredWorldBytes, type TieredCareerSaveState,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const AT = "2027-03-01T00:00:00.000Z";
const OWNER = "owner-captain";
const make = (worldStateVersion: string) => createNewTieredWorldState({
  worldId: "world-captain-v3", careerId: "career-captain-v3", baseSeed: "lcxxvi-tiered-captain-v3-unit", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-03", worldStateVersion,
} as never);
const before = make(PERSISTENT_WORLD_STATE_V22_VERSION);
const after = make(PERSISTENT_WORLD_STATE_V24_VERSION);
function day(state: TieredCareerSaveState) {
  const steps = playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1 });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
/** A save without its versions and the hashes that cover them. */
const body = (state: object) => {
  const drop = new Set(["worldStateVersion", "matchDayVersion", "stateSha256", "openingStateSha256"]);
  return JSON.stringify(state, (key, value: unknown) => (drop.has(key) ? undefined : value));
};
type Progress = { internationalCompletions: readonly { internationalFixtureId: string; scorecardSha256: string }[]; tierCompletions: readonly (readonly unknown[])[] };
const progressOf = (state: TieredCareerSaveState) => (state as unknown as { progress: Progress }).progress;
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

/** Every save of both careers up to and including the first day with an international. */
const saves: { old: TieredCareerSaveState; now: TieredCareerSaveState }[] = [{ old: before.state as TieredCareerSaveState, now: after.state as TieredCareerSaveState }];
const steps: ReturnType<typeof day>[] = [];
beforeAll(async () => {
  while (saves.length === 1 || progressOf(saves.at(-1)!.now).internationalCompletions.length === 0) {
    if (saves.length > 12) throw new Error("no international in twelve match days");
    const last = saves.at(-1)!;
    const now = day(last.now);
    await turn();
    steps.push(now);
    saves.push({ old: day(last.old).state, now: now.state });
    await turn();
  }
}, 900_000);

describe("a world state V24 career", () => {
  it("is the V22 career, club results included, until its first international, which V3 plays differently", () => {
    expect(after.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V24_VERSION);
    expect(saves.length).toBeGreaterThan(2);
    for (const { old, now } of saves.slice(0, -1)) expect(body(now)).toBe(body(old));
    const { old, now } = saves.at(-1)!;
    expect(canonicalJson(progressOf(now).tierCompletions)).toBe(canonicalJson(progressOf(old).tierCompletions));
    const [a, b] = [progressOf(old).internationalCompletions, progressOf(now).internationalCompletions];
    expect(b.map((c) => c.internationalFixtureId)).toEqual(a.map((c) => c.internationalFixtureId));
    expect(b[0]!.scorecardSha256).not.toBe(a[0]!.scorecardSha256);
  });

  it("is the same when made and played again from a stored and loaded save, and exports as V25", async () => {
    const [from, to] = [saves.at(-2)!.now, saves.at(-1)!.now];
    expect(make(PERSISTENT_WORLD_STATE_V24_VERSION).state.stateSha256).toBe(after.state.stateSha256);
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    const save = { saveId: "s", kind: "AUTO", title: "Captain", ownerId: OWNER, updatedAt: AT } as const;
    await repo.commit({ ...save, expectedRevision: null, state: after.state, now: 1_000, rosterPacks: [after.seasonPack] });
    let revision = after.state.revision;
    for (const [i, step] of steps.entries()) {
      if (i === steps.length - 1) {
        const loaded = (await repo.load("s"))!.state;
        expect(canonicalJson(loaded)).toBe(canonicalJson(from));
        expect(canonicalJson(day(loaded as TieredCareerSaveState).state)).toBe(canonicalJson(to));
      }
      await repo.commit({ ...save, expectedRevision: revision, state: step.state, now: 2_000 + i, archives: step.archives, rosterPacks: step.rosterPacks });
      revision = step.state.revision;
    }
    expect((await repo.load("s"))!.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V24_MATCH_DAY_VERSION);
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(file)).toBe(PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const checkWashouts = { record: assertTieredRecordWashouts, state: assertTieredSaveWashouts };
    const imported = await importPortableStreamed(fresh, file, { saveId: "s", title: "Captain", ownerId: OWNER, now: 3_000, updatedAt: AT, checkWashouts });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(to));
  }, 600_000);

  it("leaves V22 careers on their own version and export, and neither version reads as the other", async () => {
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Captain", expectedRevision: null, state: before.state, ownerId: OWNER, now: 1_000, updatedAt: AT, rosterPacks: [before.seasonPack] });
    expect(portableArchiveVersion(await exportPortableCurrentStreamed(repo, "s", AT))).toBe(PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION);
    expect(PersistentWorldStateV22Schema.safeParse(before.state).success).toBe(true);
    expect(PersistentWorldStateV24Schema.safeParse(before.state).success).toBe(false);
    expect(PersistentWorldStateV22Schema.safeParse(after.state).success).toBe(false);
    // A save given the other version's name, and so the other captain, is refused.
    const renamed = JSON.parse(JSON.stringify({ ...after.state, worldStateVersion: PERSISTENT_WORLD_STATE_V22_VERSION })) as never;
    await expect((async () => validateTieredWorldState(renamed))()).rejects.toThrow();
  }, 300_000);
});

describe("one international", () => {
  const base = { seasonId: "world-c-s001", gameId: "career-c-game-s001", seasonSeed: "captain-v3-one", startDate: "2027-03-01" };
  const pack = buildLifecycleRosterPack(world, "world-c", 1, 0);
  const tiers = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as [string[], string[], string[]];
  const schedules = generateTieredSeasonSchedules({ ...base, tiers });
  const calendar = generateInternationalCalendar({ ...base, seasonNumber: 1, nationPack });

  it("is played by the captain it is given, and by V2 when given none", () => {
    let state = createTieredCareerDayState({ careerId: "career-c", pack, schedules, calendar });
    while (state.currentDate < calendar.windows[0].namingDate) state = advanceTieredCareerDay(state);
    const named = nameWindowSquads({ world: pack.world, nationPack, calendar, windowIndex: 1, careerState: state });
    const internationalPack = buildInternationalRosterPack({ seasonPack: pack, nationPack, squads: named.squads, gameId: base.gameId, windowIndex: 1 });
    const fixture = calendar.fixtures[0]!;
    while (state.currentDate < fixture.matchDate) state = advanceTieredCareerDay(state);
    const input = { internationalPack, model: DEFAULT_TIERED_GAMEPLAY_MODEL, calendar, fixture, careerState: state, manualEntries: [], gameId: base.gameId };
    const [v2, v3, again] = [simulateInternational(input), simulateInternational({ ...input, captain: "LC_FIXTURE_CAPTAIN_V3" }), simulateInternational({ ...input, captain: "LC_FIXTURE_CAPTAIN_V3" })];
    expect(canonicalJson(again.completion)).toBe(canonicalJson(v3.completion));
    expect(v3.completion.selectedTeams).toEqual(v2.completion.selectedTeams);
    expect(v3.completion.sourceCompletionSha256).not.toBe(v2.completion.sourceCompletionSha256);
    // V2 never sets a batting plan; V3 does before each over.
    const plans = (r: typeof v2) => r.session.commands.filter((c) => c.kind === "SET_BATTING_PLAN").length;
    expect(plans(v2)).toBe(0);
    expect(plans(v3)).toBeGreaterThan(0);
  }, 300_000);
});
