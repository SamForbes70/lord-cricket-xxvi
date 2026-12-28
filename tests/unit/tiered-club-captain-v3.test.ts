/**
 * Three-tier club fixtures under fixture captain V3 (docs/pavilion/step13/TIERED_CAPTAIN_SEASONS.md; owner items 351 and
 * 352): a new career (world state V26) starts as the V25 career does, and V3 then plays every club fixture the computer
 * plays; the career is the same each time, however it is saved and loaded; it exports as V27; no version reads as another.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION,
  PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V26_VERSION, PersistentWorldStateV25Schema, PersistentWorldStateV26Schema,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import { buildLifecycleRosterPack } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredCareerSaveState, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")), read("fictional-nations-08-01.json"),
);
const abilities = sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), world);
const AT = "2027-03-01T00:00:00.000Z";
const OWNER = "owner-club-captain";
const make = (worldStateVersion: string) => sim.createNewTieredWorldState({
  worldId: "world-club-captain", careerId: "career-club-captain", baseSeed: "lcxxvi-club-captain-unit", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-03",
  worldStateVersion, nameLayer: "V2", abilities,
} as never);
const before = make(PERSISTENT_WORLD_STATE_V25_VERSION);
const after = make(PERSISTENT_WORLD_STATE_V26_VERSION);
function day(state: TieredCareerSaveState) {
  const steps = sim.playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1 });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
/** A save without its version and the hashes that cover it. */
const body = (state: object) => {
  const drop = new Set(["worldStateVersion", "stateSha256", "openingStateSha256"]);
  return JSON.stringify(state, (key, value: unknown) => (drop.has(key) ? undefined : value));
};
type Match = { fixtureId: string; scorecardSha256?: string; selectedTeams?: unknown };
const matchesOf = (state: object) => (state as { progress: { tierCompletions: readonly (readonly Match[])[] } }).progress.tierCompletions.flat();
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const save = { saveId: "s", kind: "AUTO", title: "Club captain", ownerId: OWNER, updatedAt: AT } as const;
async function repoWith(career: typeof after) {
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
  await repo.commit({ ...save, expectedRevision: null, state: career.state, now: 1_000, rosterPacks: [career.seasonPack] });
  return repo;
}

let old: ReturnType<typeof day>;
let now: ReturnType<typeof day>;
beforeAll(async () => {
  old = day(before.state as TieredCareerSaveState);
  await turn();
  now = day(after.state as TieredCareerSaveState);
  await turn();
}, 300_000);

describe("a world state V26 career", () => {
  it("starts as the V25 career does, and V3 then plays every club fixture of the first day with the same elevens", () => {
    expect(after.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V26_VERSION);
    expect(body(after.state)).toBe(body(before.state));
    const [a, b] = [matchesOf(old.state).filter((m) => m.selectedTeams), matchesOf(now.state).filter((m) => m.selectedTeams)];
    expect(a.length).toBeGreaterThan(0);
    expect(b.map((m) => [m.fixtureId, m.selectedTeams])).toEqual(a.map((m) => [m.fixtureId, m.selectedTeams]));
    for (const [i, match] of b.entries()) expect(match.scorecardSha256, match.fixtureId).not.toBe(a[i]!.scorecardSha256);
  });

  it("is the same when made again, saved, loaded and exported as V27, which imports byte for byte and plays on the same", async () => {
    expect(make(PERSISTENT_WORLD_STATE_V26_VERSION).state.stateSha256).toBe(after.state.stateSha256);
    const repo = await repoWith(after);
    const opened = (await repo.load("s"))!.state;
    expect(canonicalJson(opened)).toBe(canonicalJson(after.state));
    expect(canonicalJson(day(opened as TieredCareerSaveState).state)).toBe(canonicalJson(now.state));
    await repo.commit({ ...save, expectedRevision: after.state.revision, state: now.state, now: 2_000, archives: now.archives, rosterPacks: now.rosterPacks });
    const loaded = (await repo.load("s"))!.state;
    expect(loaded.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V26_MATCH_DAY_VERSION);
    expect(canonicalJson(loaded)).toBe(canonicalJson(now.state));
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(file)).toBe(PERSISTENT_WORLD_PORTABLE_V27_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const checkWashouts = { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts };
    const imported = await importPortableStreamed(fresh, file, { ...save, now: 3_000, checkWashouts });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(now.state));
    expect(canonicalJson(day(imported.state as TieredCareerSaveState).state)).toBe(canonicalJson(day(now.state).state));
  }, 600_000);

  it("leaves V25 careers on their own version and export, and no version reads as another", async () => {
    expect(portableArchiveVersion(await exportPortableCurrentStreamed(await repoWith(before), "s", AT))).toBe(PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION);
    expect(PersistentWorldStateV25Schema.safeParse(before.state).success).toBe(true);
    expect(PersistentWorldStateV26Schema.safeParse(before.state).success).toBe(false);
    expect(PersistentWorldStateV25Schema.safeParse(after.state).success).toBe(false);
    // A save given another version's name, and so another captain, is refused: an opening and a match-day save.
    for (const [state, version] of [[after.state, PERSISTENT_WORLD_STATE_V25_VERSION], [after.state, PERSISTENT_WORLD_STATE_V24_VERSION], [before.state, PERSISTENT_WORLD_STATE_V26_VERSION]] as const) {
      const renamed = JSON.parse(JSON.stringify({ ...state, worldStateVersion: version })) as never;
      await expect((async () => validateTieredWorldState(renamed))(), version).rejects.toThrow();
    }
    const mixed = JSON.parse(JSON.stringify({ ...now.state, opening: before.state })) as never;
    await expect((async () => validateTieredCareerSaveState(mixed))()).rejects.toThrow(/MATCH_DAY_OPENING_BINDING/);
  }, 300_000);
});

describe("one club fixture", () => {
  it("is played by the captain it is given, and by V2 when given none", () => {
    const base = { seasonId: "world-c-s001", gameId: "career-c-game-s001", seasonSeed: "club-captain-v3-one", startDate: "2027-03-01" };
    const pack = buildLifecycleRosterPack(world, "world-c", 1, 0);
    const tiers = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as [string[], string[], string[]];
    const schedules = sim.generateTieredSeasonSchedules({ ...base, tiers });
    const careerState = sim.createTieredCareerDayState({ careerId: "career-c", pack, schedules, calendar: sim.generateInternationalCalendar({ ...base, seasonNumber: 1, nationPack }) });
    const input = {
      pack, model: sim.DEFAULT_TIERED_GAMEPLAY_MODEL, schedule: schedules[0], tierId: "tier-1" as const, fixture: schedules[0].fixtures[0]!, careerState, manualEntries: [], callUpEntries: [],
    };
    const [v2, v3, again] = [sim.simulateTierFixture(input), sim.simulateTierFixture({ ...input, captain: "LC_FIXTURE_CAPTAIN_V3" }), sim.simulateTierFixture({ ...input, captain: "LC_FIXTURE_CAPTAIN_V3" })];
    expect(canonicalJson(again.completion)).toBe(canonicalJson(v3.completion));
    expect(v3.completion.selectedTeams).toEqual(v2.completion.selectedTeams);
    expect(v3.completion.sourceCompletionSha256).not.toBe(v2.completion.sourceCompletionSha256);
    // V2 never sets a batting plan; V3 does before each over.
    const plans = (r: typeof v2) => r.session.commands.filter((c) => c.kind === "SET_BATTING_PLAN").length;
    expect(plans(v2)).toBe(0);
    expect(plans(v3)).toBeGreaterThan(0);
  }, 300_000);
});
