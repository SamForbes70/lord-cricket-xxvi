/**
 * Layer 3 of ADR 054: a world state V27 career in the career worker's runtime, the launch of its own match (V8 in the workers,
 * V9 on the page), the export of that match (LC_ARCHIVE_V22_ROSTER_T20_REVIEWS), and carrying on from an earlier save. The
 * match save's own reader needs a browser: `tests/m4/roster-persistence.spec.ts`. New careers still start on V26.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, emptyDirectiveJournalV4, emptyDirectiveJournalV5 } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION } from "@lcxxvi/contracts/tiered";
import { captainReviews as reviewCaptain } from "@lcxxvi/ai/review-captain";
import { createPortableArchive, readPortableArchive, ROSTER_T20_REVIEWS_ARCHIVE_VERSION, type SaveSummary } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createRosterT20Session } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession, executeRosterT20ReviewCommand, rehydrateRosterT20ReviewSession, type RosterT20SessionV4 } from "@lcxxvi/simulation/roster-t20-review";
import * as sim from "@lcxxvi/simulation/tiered";
import {
  CAREER_LAUNCH_V6_TIERED, CAREER_LAUNCH_V7_TIERED_PAGE, CAREER_LAUNCH_V8_TIERED_REVIEWS, CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE, CareerFixtureLaunchSchema, careerLaunchGameplayModel,
  careerLaunchRosterPack, careerLaunchRoute, type CareerFixtureLaunch,
} from "../../apps/web/src/match/protocol.js";
import { scoutMatchReply, tieredHiddenPlayerIds } from "../../apps/web/src/match/scouted-match-view.js";
import { checkedFullLaunch, fullLaunch, isFullTieredLaunch, isTieredLaunch, isTieredPageLaunch, pageLaunch, type PageLaunch } from "../../apps/web/src/match/tiered-launch.js";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { NATIONS, TIERED_WORLD } from "../helpers/tiered-t20-06.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const none = () => undefined, AT = "2027-03-01T00:00:00.000Z";
let made = 0;
function runtimeOn(store = new MemoryTieredWorldStore()) {
  return { store, runtime: createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")), store, ownerId: "owner-launch", now: () => 1_000, isoNow: () => AT, newId: () => `reviewslaunch${(made += 1)}`, turn,
  }) };
}
type Full = Extract<CareerFixtureLaunch, { launchVersion: typeof CAREER_LAUNCH_V8_TIERED_REVIEWS }>;

let file: Uint8Array, full: Full, page: PageLaunch, scouted: Record<string, string>, played: RosterT20SessionV4;
beforeAll(async () => {
  // The game does not start a V27 career yet, so one is made here and imported as a player would import it.
  const career = sim.createNewTieredWorldState({
    worldId: "world-launch", careerId: "career-launch", baseSeed: "lcxxvi-reviews-launch-unit", startDate: "2027-03-01", world: TIERED_WORLD, nationPack: NATIONS, controlledTeamId: "team-17", worldStateVersion: PERSISTENT_WORLD_STATE_V27_VERSION,
  } as never);
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  await repo.acquireLease("s", "owner", 1_000);
  await repo.commit({ saveId: "s", kind: "AUTO", title: "Launch", ownerId: "owner", updatedAt: AT, expectedRevision: null, state: career.state, now: 1_000, rosterPacks: [career.seasonPack] });
  file = await exportPortableCurrentStreamed(repo, "s", AT);
  const { runtime } = runtimeOn();
  const view = await runtime.importCareer(file, none);
  const prepared = await runtime.prepareMatch(view.userMatch!.suggested);
  if ("abandoned" in prepared) throw new Error("the fixture was washed out");
  full = CareerFixtureLaunchSchema.parse(prepared.launch) as Full;
  scouted = prepared.scouted;
  page = CareerFixtureLaunchSchema.parse(await pageLaunch(prepared.launch)) as PageLaunch;
  await turn();
  played = createRosterT20ReviewSession(full.rosterPack, {
    setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: full.modelId, gameId: full.matchGameId, matchId: full.matchId, seed: full.matchSeed, format: "T20", selection: { groundId: full.groundId, teams: full.selections }, moment: full.moment, startingTiredness: full.startingTiredness,
  });
  while (played.core.phase !== "COMPLETE") played = executeRosterT20ReviewCommand(played, sim.tieredReviewsAutopilotStep(played, reviewCaptain)).session;
}, 300_000);

describe("the launch of a V27 career's own match", () => {
  it("is V8 with the career's moment, and V9 on the page without the roster pack", async () => {
    expect([full.launchVersion, page.launchVersion]).toEqual([CAREER_LAUNCH_V8_TIERED_REVIEWS, CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE]);
    expect(full.moment).toEqual(sim.tieredOwnMatchMoment("career-launch", { matchesBefore: 0, owedBlock: null }, full.matchId));
    expect(canonicalJson(page)).not.toMatch(/"skills"|"rosterPack"/);
    expect(canonicalJson(page)).not.toMatch(/"moment"|"planned"/);
    const { rosterPack: _p, launchVersion: _v8, moment: _m, ...rest } = full, { rosterPackSha256: _h, keptSha256: _k, launchVersion: _v9, ...pageRest } = page as Extract<PageLaunch, { launchVersion: typeof CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE }>;
    void _p; void _v8; void _m; void _h; void _k; void _v9;
    // Nobody is tired before the first match, so that field is the same in both.
    expect(full.startingTiredness).toEqual({});
    expect(canonicalJson(pageRest)).toBe(canonicalJson(rest));
    for (const launch of [full, page]) {
      expect(careerLaunchRoute(launch)).toBe("#tiered-career");
      expect(careerLaunchGameplayModel(launch)).toEqual({ modelId: "calibrated-t20-06", modelHash: full.modelHash });
      expect(isTieredLaunch(launch)).toBe(true);
    }
    expect([careerLaunchRosterPack(full) !== null, careerLaunchRosterPack(page), isFullTieredLaunch(full), isFullTieredLaunch(page), isTieredPageLaunch(page), isTieredPageLaunch(full)]).toEqual([true, null, true, false, true, false]);
  });

  it("is turned back into the full launch only with its own pack or a sent launch that matches it", async () => {
    // With the pack and the facts the copy leaves out, from the launch that was sent or the saved match's own set-up.
    for (const kept of [full, played.setup]) expect(canonicalJson(await fullLaunch(page, full.rosterPack, kept))).toBe(canonicalJson(full));
    expect(await fullLaunch(page, full.rosterPack)).toBeNull();
    const other = structuredClone(full.rosterPack);
    other.world.players[0]!.name = `${other.world.players[0]!.name} II`;
    expect(await fullLaunch(page, other, full)).toBeNull();
    expect(canonicalJson(await checkedFullLaunch(full, page))).toBe(canonicalJson(full));
    const moment = { ...full.moment, exempt: full.moment.exempt ? null : "COMPUTER_CLUBS" as const };
    expect(await checkedFullLaunch({ ...full, moment }, page)).toBeNull();
    expect(await fullLaunch(page, full.rosterPack, { ...full, moment })).toBeNull();
  });

  it("is no other version's launch, and no other version is it", () => {
    for (const launchVersion of [CAREER_LAUNCH_V6_TIERED, CAREER_LAUNCH_V9_TIERED_REVIEWS_PAGE]) expect(CareerFixtureLaunchSchema.safeParse({ ...full, launchVersion }).success, launchVersion).toBe(false);
    for (const launchVersion of [CAREER_LAUNCH_V7_TIERED_PAGE, CAREER_LAUNCH_V8_TIERED_REVIEWS]) expect(CareerFixtureLaunchSchema.safeParse({ ...page, launchVersion }).success, launchVersion).toBe(false);
    const { moment: _m, ...without } = full; void _m;
    expect(CareerFixtureLaunchSchema.safeParse(without).success).toBe(false);
    // The older roster engine, which has no umpires, does not play it.
    expect(() => createRosterT20Session(full.rosterPack, {
      gameId: full.matchGameId, matchId: full.matchId, seed: full.matchSeed, format: "T20", selection: { groundId: full.groundId, teams: full.selections },
    }, { modelId: full.modelId, modelHash: full.modelHash } as never)).toThrow();
  });

  it("hides the other eleven, and a full launch never leaves in a reply", () => {
    expect([...tieredHiddenPlayerIds(page)!].sort()).toEqual(Object.keys(scouted).sort());
    expect((scoutMatchReply({ type: "STATE", careerFixture: full } as never, null) as { careerFixture: unknown }).careerFixture).toBeNull();
    expect((scoutMatchReply({ type: "STATE", careerFixture: page } as never, null) as { careerFixture: unknown }).careerFixture).toEqual(page);
  });
});

describe("the V27 career in the runtime", () => {
  it("applies the finished match once, exports as V28, and carries on in a copy from an earlier save", async () => {
    const { store, runtime } = runtimeOn();
    const opening = await runtime.importCareer(file, none);
    const prepared = await runtime.prepareMatch(opening.userMatch!.suggested);
    if (!("launch" in prepared)) throw new Error("the fixture was washed out");
    const launch = prepared.launch as unknown as Full;
    expect(launch.matchGameId).toBe(full.matchGameId);
    const session = JSON.parse(JSON.stringify(played)) as unknown;
    const done = await runtime.applyMatch(launch, session, none);
    expect(done.applied).toBe(true);
    expect((await runtime.applyMatch(launch, session, none)).applied).toBe(true);
    const repo = new TieredWorldRepository(store);
    expect((await repo.load(done.view.saveId))!.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V27_MATCH_DAY_VERSION);
    expect(portableArchiveVersion((await runtime.exportCareer(none)).bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION);
    store.tamper("snapshots", [opening.saveId, 1], (v) => ({ ...v, payload: `${String(v.payload)} ` }));
    const again = runtimeOn(store).runtime;
    expect((await again.openCareer(opening.saveId)).recovered).toBe(true);
    const copy = await again.recoverCopy(none);
    expect((await repo.load(copy.saveId))!.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V27_VERSION);
    expect((await again.advance(none)).results.flat().length).toBeGreaterThan(0);
  }, 300_000);

  it("is what the game starts: a new career is V27 and exports as V28", async () => {
    const { runtime } = runtimeOn();
    await runtime.create("team-17");
    expect(portableArchiveVersion((await runtime.exportCareer(none)).bytes)).toBe(PERSISTENT_WORLD_PORTABLE_V28_ARCHIVE_VERSION);
  }, 300_000);
});

describe("LC_ARCHIVE_V22_ROSTER_T20_REVIEWS", () => {
  const parts = () => {
    const s = played, v = s.setup.versions;
    const pins = { engine: s.executionManifest.engine, eventChain: s.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
    const summary: SaveSummary = { saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Own match", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name,
      phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: true };
    return { pins, summary };
  };
  const write = (journal: unknown, pack: unknown = full.rosterPack) => createPortableArchive(played, parts().summary, parts().pins as never, AT, null, pack, null, null, journal);

  it("holds the match, its roster and its captain's journal, and gives them back", async () => {
    const bytes = await write(emptyDirectiveJournalV5()), back = await readPortableArchive(bytes, parts().pins as never);
    expect(back.manifest.archiveVersion).toBe(ROSTER_T20_REVIEWS_ARCHIVE_VERSION);
    expect(back.directiveJournal).toEqual(emptyDirectiveJournalV5());
    expect(canonicalJson(back.rosterPack)).toBe(canonicalJson(full.rosterPack));
    expect(canonicalJson(rehydrateRosterT20ReviewSession(back.session, back.rosterPack!))).toBe(canonicalJson(played));
  });
  it("is refused without that journal, with another one, or without its roster", async () => {
    await expect(write(null)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    await expect(write(emptyDirectiveJournalV4(true))).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    await expect(write(emptyDirectiveJournalV5(), null)).rejects.toThrow("ARCHIVE_ROSTER_REQUIRED");
  });
  it("is refused by a reader that knows only the older roster match", async () => {
    const { pins } = parts();
    await expect(readPortableArchive(await write(emptyDirectiveJournalV5()), { ...pins, engine: "LC_T20_MATCH_ROSTER_V3" } as never)).rejects.toThrow("ARCHIVE_PIN_UNSUPPORTED_engine");
  });
});
