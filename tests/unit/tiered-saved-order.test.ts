/**
 * The remembered batting order in a career save (docs/pavilion/step5/TIER_SAVED_ORDER_STAGE2.md; owner items 235 to 239):
 * a computer-run day never reads it, a finished or rained-off match writes it, every path that seals the save carries it,
 * and a V20 career adds it at a season opening. The merge and update rules are in tiered-user-order.test.ts, and a whole
 * season with a remembered order in stage9b-washouts.test.ts.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type T20TeamSelection } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION, PERSISTENT_WORLD_STATE_V21_VERSION, TIERED_USER_ORDER_VERSION,
  type PersistentWorldStateV20, type PersistentWorldStateV21, type PersistentWorldStateV21MatchDay, type TieredUserOrderV1,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { createRosterT20Session, createStateHasher, executeRosterT20Command, fixtureAutopilotStepV2 } from "@lcxxvi/simulation";
import {
  createNewTieredWorldState, migrateTieredWorldStateV20ToV21, playTieredWorldToNextMatchDaySteps, prepareTieredUserMatch, sealTieredOpeningState, tieredSaveClubCaptain,
  tieredSaveUserOrder, tieredUserMatchWashedOut, verifyTieredWorldBytes, type TieredCareerSaveState,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const worldBytes = new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json"));
const nationBytes = new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json"));
const manifest = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8"));
const { world, nationPack } = verifyTieredWorldBytes(worldBytes, manifest, nationBytes);
const hash = createStateHasher().hash;
const realSetTimeout = globalThis.setTimeout;
const AT = "2027-03-01T00:00:00.000Z";
const OWNER = "owner-order";
const none = () => undefined;
/** A real turn between long steps, so the run never holds the event loop for long. */
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

/** Team 12's round 1 fixture is played and its round 2 fixture washed out (stage9b-washouts.test.ts). */
const ID = "9b00000000000004";
const make = (worldStateVersion: typeof PERSISTENT_WORLD_STATE_V20_VERSION | typeof PERSISTENT_WORLD_STATE_V21_VERSION, controlledTeamId: string | null = "team-12") => createNewTieredWorldState({
  worldId: `world-${ID}`, careerId: `career-${ID}`, baseSeed: `lcxxvi-tiered-${ID}`, startDate: "2027-03-01", world, nationPack, controlledTeamId, worldStateVersion,
} as never);
const made = make(PERSISTENT_WORLD_STATE_V20_VERSION);
const v20 = made.state as unknown as PersistentWorldStateV20;
const empty = migrateTieredWorldStateV20ToV21(v20);
const withOrder = (state: PersistentWorldStateV21, userOrder: TieredUserOrderV1 | null) => {
  const { stateSha256: _h, ...core } = state; void _h;
  return sealTieredOpeningState({ ...core, userOrder } as never) as unknown as PersistentWorldStateV21;
};
const order = (battingOrder: string[] | null, keeperId: string | null = null, standInCaptainId: string | null = null): TieredUserOrderV1 => ({ orderVersion: TIERED_USER_ORDER_VERSION, battingOrder, keeperId, standInCaptainId });

type Extra = Pick<Parameters<typeof playTieredWorldToNextMatchDaySteps>[0], "userMatch" | "washedOut">;
function day(state: TieredCareerSaveState, extra: Extra = {}) {
  const steps = playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1, ...extra });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
const setupOf = (state: TieredCareerSaveState, picked: { playerIds?: readonly string[]; order?: Pick<T20TeamSelection, "captainId" | "keeperId"> } = {}) =>
  prepareTieredUserMatch({ state, nationPack, pressOfficer: adviseTieredPressV1, ...picked })!;
const runtimeOn = (store: MemoryTieredWorldStore, id: string) => {
  let clock = 5_000;
  return createTieredRuntime({ worldBytes, manifest, nationBytes, store, ownerId: OWNER, now: () => (clock += 1), isoNow: () => AT, newId: () => id, turn });
};
async function stored(state: TieredCareerSaveState) {
  const store = new MemoryTieredWorldStore();
  const repo = new TieredWorldRepository(store);
  expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
  await repo.commit({ saveId: "s", kind: "AUTO", title: "Order", expectedRevision: null, state, ownerId: OWNER, now: 1_000, updatedAt: AT, rosterPacks: [made.seasonPack] });
  return { store, repo };
}
const commitDay = (repo: TieredWorldRepository, from: TieredCareerSaveState, step: ReturnType<typeof day>, now: number) => repo.commit({
  saveId: "s", kind: "AUTO", title: "Order", expectedRevision: from.revision, state: step.state, ownerId: OWNER, now, updatedAt: AT, archives: step.archives, rosterPacks: step.rosterPacks,
});

const first = setupOf(empty);
const clubCaptain = tieredSaveClubCaptain(empty)!;
/** The last batter opens; the club captain stays in and leads. */
const reordered = [first.suggested.playerIds.at(-1)!, ...first.suggested.playerIds.slice(0, -1)];
const REMEMBERED = order(reordered);

describe("a career that remembers an order plays the same game", () => {
  it("the upgrade changes nothing but the version and gives what a new career starts with", () => {
    expect(empty.stateSha256).toBe(make(PERSISTENT_WORLD_STATE_V21_VERSION).state.stateSha256);
    const body = (s: object) => { const { worldStateVersion: _v, stateSha256: _h, userOrder: _o, ...rest } = s as Record<string, unknown>; void _v; void _h; void _o; return canonicalJson(rest); };
    expect(body(empty)).toBe(body(v20));
    expect(empty.userOrder).toBeNull();
  });
});

describe("a match the user played", () => {
  type MatchDay = PersistentWorldStateV21MatchDay;
  /** Round 1, played by the user in the V21 career and in its V20 twin; then round 2, washed out and left to the computer. */
  let mid: MatchDay;
  let mid20: ReturnType<typeof day>;
  let next: ReturnType<typeof day>;
  let step1: ReturnType<typeof day>;
  let store: MemoryTieredWorldStore;
  let repo: TieredWorldRepository;

  beforeAll(async () => {
    const setup = setupOf(empty, { playerIds: reordered, order: first.suggested });
    let session = createRosterT20Session(setup.rosterPack, {
      gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: setup.selections },
    }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
    while (session.core.phase !== "COMPLETE") session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as never)).session;
    const userMatch = { fixtureId: setup.fixtureId, session: JSON.parse(JSON.stringify(session)) as unknown };
    await turn();
    step1 = day(empty, { userMatch });
    await turn();
    mid = step1.state as MatchDay;
    mid20 = day(v20, { userMatch });
    await turn();
    next = day(mid);
    ({ store, repo } = await stored(empty));
    await commitDay(repo, empty, step1, 2_000);
  }, 300_000);

  it("gives the V20 twin's day, and so does the computer-run day after it, with the club's own wash-out and an order remembered", () => {
    const twin = day(mid20.state);
    expect([tieredUserMatchWashedOut(empty), tieredUserMatchWashedOut(mid)]).toEqual([false, true]);
    for (const [a, b] of [[mid20.state, mid], [twin.state, next.state]] as const) {
      expect(canonicalJson(a.progress)).toBe(canonicalJson(b.progress));
      expect(canonicalJson((a as MatchDay).press)).toBe(canonicalJson((b as MatchDay).press));
      expect(a.stateSha256).not.toBe(b.stateSha256);
    }
    expect(canonicalJson(twin.archives)).toBe(canonicalJson(next.archives));
    expect(tieredSaveUserOrder(next.state)).toEqual(REMEMBERED);
  }, 60_000);

  it("is remembered with the result, and starts the next match, naming who is new to it", async () => {
    expect(mid.userOrder).toEqual(REMEMBERED);
    const rt = runtimeOn(store, "copy");
    const view = await rt.openCareer("s");
    expect(view).toMatchObject({ remembersOrder: true, canAddOrder: false });
    // The view brings the order for the computer's pick, the same as asking for it.
    expect(view.userMatch!.order).toEqual(await rt.suggestOrder(view.userMatch!.suggested));
    const same = await rt.suggestOrder(reordered);
    expect(same).toMatchObject({ remembered: true, notes: [], eleven: { playerIds: reordered, captainId: clubCaptain } });
    // The club captain is left out for a player who is not in the order.
    const spare = view.players.find((p) => !view.userMatch!.unavailable.includes(p.playerId) && !reordered.includes(p.playerId))!;
    const without = await rt.suggestOrder([...reordered.filter((id) => id !== clubCaptain), spare.playerId]);
    const at = without.suggested.playerIds.indexOf(spare.playerId);
    expect(without.eleven.playerIds[at]).toBe(spare.playerId);
    expect(without.eleven.playerIds.filter((id) => id !== spare.playerId)).toEqual(reordered.filter((id) => id !== clubCaptain));
    expect(without.notes[0]).toBe(`${spare.name} is not in your remembered order and bats ${at + 1}.`);
    expect(without.notes.at(-1)).toMatch(/^Your club captain, .+, is not in this eleven, so .+ is suggested as captain\.$/);
  });

  it("travels in an export and an import, and refuses an import without the wash-out check", async () => {
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(file)).toBe(PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION);
    await expect(importPortableStreamed(new TieredWorldRepository(new MemoryTieredWorldStore()), file, { saveId: "s", title: "x", ownerId: OWNER, now: 1, updatedAt: AT })).rejects.toThrow("IMPORT_WASHOUT_CHECK_MISSING");
    const other = runtimeOn(new MemoryTieredWorldStore(), "order-import");
    await other.importCareer(file, none);
    expect((await other.suggestOrder(reordered)).eleven.playerIds).toEqual(reordered);
  }, 60_000);

  it("is carried by a scouting order, a press answer and a recovered copy", async () => {
    const rt = runtimeOn(store, "order-copy");
    const view = await rt.openCareer("s");
    const kept = async (saveId: string) => tieredSaveUserOrder((await repo.load(saveId))!.state);
    await rt.setScouting("BASIC");
    expect(await kept("s")).toEqual(REMEMBERED);
    let revision = mid.revision;
    if (view.press!.open) {
      await rt.answerPress(null);
      revision += 1;
      expect(await kept("s")).toEqual(REMEMBERED);
    }
    // A later save is lost: the copy starts from the last whole one, with its order.
    await rt.setScouting("GOOD");
    const newest = (await store.readOnly(["games"], async (tx) => tx.get("games", "s")) as { checkpointGeneration: number }).checkpointGeneration;
    store.tamper("snapshots", ["s", newest], (v) => ({ ...v, payload: "damaged" }));
    await rt.openCareer("s");
    const copy = await rt.recoverCopy(none);
    expect((await repo.load(copy.saveId))!.state.revision).toBe(revision);
    expect(await kept(copy.saveId)).toEqual(REMEMBERED);
  }, 60_000);

  it("a V20 career in mid-season is not offered the upgrade", async () => {
    const target = await stored(v20);
    await commitDay(target.repo, v20, mid20, 2_000);
    const rt = runtimeOn(target.store, "unused");
    expect(await rt.openCareer("s")).toMatchObject({ remembersOrder: false, canAddOrder: false });
    await expect(rt.addOrder()).rejects.toThrow("The remembered batting order can be added only");
  });

  it("a save whose order names a stranger is refused when it is stored", async () => {
    const { stateSha256: _h, opening, ...core } = { ...mid, userOrder: order(["p001"]) } as PersistentWorldStateV21MatchDay & { opening: unknown }; void _h;
    const forged = { ...core, opening, stateSha256: hash(core) } as unknown as TieredCareerSaveState;
    const target = await stored(empty);
    await expect(target.repo.commit({ saveId: "s", kind: "AUTO", title: "Order", expectedRevision: empty.revision, state: forged, ownerId: OWNER, now: 2_000, updatedAt: AT })).rejects.toThrow("USER_ORDER_NOT_IN_SQUAD");
  });

  it("a rained-off match keeps the order it was started with; bad orders are refused as on a dry day", async () => {
    const own = setupOf(mid).suggested;
    const swapped = [own.playerIds[1]!, own.playerIds[0]!, ...own.playerIds.slice(2)];
    const kept = day(mid, { washedOut: { playerIds: swapped, order: own } }).state as PersistentWorldStateV21MatchDay;
    await turn();
    expect(canonicalJson(kept.progress)).toBe(canonicalJson(next.state.progress));
    expect(kept.userOrder!.battingOrder!.filter((id) => swapped.includes(id))).toEqual(swapped);
    expect(() => day(empty, { washedOut: { playerIds: own.playerIds } })).toThrow("FIXTURE_NOT_WASHED_OUT");

    const bad: [readonly string[], Pick<T20TeamSelection, "captainId" | "keeperId">][] = [
      [["p001", ...swapped.slice(1)], own], [swapped, { ...own, keeperId: swapped.find((id) => id !== own.keeperId)! }],
    ];
    const refusals = async (played: ReturnType<typeof day> | null) => {
      const target = await stored(empty);
      if (played) await commitDay(target.repo, empty, played, 2_000);
      const rt = runtimeOn(target.store, "unused");
      await rt.openCareer("s");
      const words: string[] = [];
      for (const [ids, roles] of bad) {
        await turn();
        words.push(await rt.prepareMatch(ids, none, roles).then(() => "accepted", (e: Error) => e.message));
      }
      return words;
    };
    const wetStore = await refusals(step1);
    expect(wetStore).toEqual(await refusals(null));
    expect(wetStore).not.toContain("accepted");
  }, 120_000);
});

describe("the checks and the upgrade", () => {
  it("an order that repeats a player, names a stranger, gives a non-keeper the gloves or has no club is refused", () => {
    const [a, b] = reordered as [string, string];
    expect(() => withOrder(empty, order([a, b, a]))).toThrow("USER_ORDER_REPEATED_PLAYER");
    expect(() => withOrder(empty, order([a, "p001"]))).toThrow("USER_ORDER_NOT_IN_SQUAD");
    expect(() => withOrder(empty, order(null, null, "p001"))).toThrow("USER_ORDER_NOT_IN_SQUAD");
    expect(() => withOrder(empty, order(null, reordered.find((id) => id !== first.suggested.keeperId)!))).toThrow("USER_ORDER_NOT_A_KEEPER");
    expect(() => withOrder(make(PERSISTENT_WORLD_STATE_V21_VERSION, null).state as unknown as PersistentWorldStateV21, order([a]))).toThrow("USER_ORDER_WITHOUT_CLUB");
  });

  it("the page offers it to a V20 career at a season opening only, once", async () => {
    const { store, repo } = await stored(v20);
    const rt = runtimeOn(store, "unused");
    expect(await rt.openCareer("s")).toMatchObject({ remembersOrder: false, canAddOrder: true });
    // Until then an order lasts one match, so nothing is filled in.
    expect(await rt.suggestOrder(reordered)).toMatchObject({ remembered: false, notes: [] });
    expect(await rt.addOrder()).toMatchObject({ remembersOrder: true, canAddOrder: false });
    expect((await repo.load("s"))!.state.stateSha256).toBe(empty.stateSha256);
    await expect(rt.addOrder()).rejects.toThrow("The remembered batting order can be added only");
  }, 60_000);
});
