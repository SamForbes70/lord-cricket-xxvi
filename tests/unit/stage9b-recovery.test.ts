import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, COMPLETED_TIERED_SEASON_RECORD_V3_ROW_SCOPE, PERSISTENT_WORLD_STATE_V19_VERSION, PERSISTENT_WORLD_STATE_V20_VERSION,
} from "@lcxxvi/contracts/tiered";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import { createTieredRuntime, type TieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * Stage 9B with the recovery of a damaged career (docs/pavilion/step9/STAGE9B_WASHOUTS.md): a career that finished
 * season 1 on world state V19 and season 2 with wash-outs holds a V2 and a V3 record. Its newest save is damaged with a
 * wash-out in the season under way, and again with one in a finished season: the copy holds each season's record as it
 * was stored, opens, and plays on the same. Two full seasons are played, so it takes some minutes.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const WORLD = {
  worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
};
const AT = "2027-03-01T00:00:00.000Z";
const FROM = "stage9b-mixed";
const none = () => undefined;
const realSetTimeout = globalThis.setTimeout;
const runtimeOn = (store: MemoryTieredWorldStore, id: string) => createTieredRuntime({
  ...WORLD, store, ownerId: "tab-1", now: () => 1_000, isoNow: () => AT, newId: () => id, turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
});

type Data = Record<string, Map<string, unknown>>;
const dataOf = (store: MemoryTieredWorldStore) => (store as unknown as { data: Data }).data;
/** The same stored careers in a store of their own, so the one being played is not disturbed. */
function cloneOf(store: MemoryTieredWorldStore) {
  const copy = new MemoryTieredWorldStore();
  for (const [name, rows] of Object.entries(dataOf(store))) for (const [key, value] of rows) dataOf(copy)[name]!.set(key, structuredClone(value));
  return copy;
}
/** Every row of a save, one line each with its hash. The id is matched whole: season ids hold the career's id, and a copy keeps them. */
const dump = (store: MemoryTieredWorldStore, saveId: string) => Object.entries(dataOf(store)).flatMap(([name, rows]) => [...rows]
  .filter(([key]) => key.includes(`"${saveId}"`)).map(([key, value]) => `${name} ${key} ${createHash("sha256").update(canonicalJson(value)).digest("hex")}`)).sort();
/** A view without what a copy changes: its save id, and whether it is an earlier save. */
const game = ({ saveId: _s, recovered: _r, ...rest }: TieredView) => { void _s; void _r; return rest; };
const washouts = (view: TieredView) => view.results.flat().filter((line) => line.washedOut).length;

async function finishSeason(rt: TieredRuntime): Promise<TieredView> {
  const { renewals } = await rt.renewals(null);
  await rt.renewals({ decisions: renewals.players.map((p) => [p.playerId, p.suggestedKeep ? p.preferredTerm : 0]), confirm: true });
  let auction = await rt.auction(null);
  while (auction.view === null) auction = await rt.auction("D");
  return auction.view;
}

/** Damages the newest checkpoint, continues from `earlier` in a copy, and plays the day that was lost. */
async function recoverAndPlayOn(store: MemoryTieredWorldStore, earlier: TieredView, lost: TieredView, copyId: string) {
  const repo = new TieredWorldRepository(store);
  const { checkpointGeneration } = (await store.readOnly(["games"], (tx) => tx.get("games", FROM))) as { checkpointGeneration: number };
  store.tamper("snapshots", [FROM, checkpointGeneration], (v) => ({ ...v, payload: `${String(v.payload)} ` }));
  const before = dump(store, FROM);
  expect(before.length).toBeGreaterThan(5);
  const rt = runtimeOn(store, copyId);
  expect(await rt.openCareer(FROM)).toEqual({ ...earlier, recovered: true });
  const copy = await rt.recoverCopy(none);
  expect(game(copy)).toEqual(game(earlier));
  expect(await rt.current()).toEqual(copy);
  // Each finished season's record, in the rows of its own version and nowhere else.
  const records: string[][] = [];
  for (const scope of [COMPLETED_TIERED_SEASON_RECORD_V2_ROW_SCOPE, COMPLETED_TIERED_SEASON_RECORD_V3_ROW_SCOPE]) {
    const [from, to] = [await repo.listRows(FROM, scope), await repo.listRows(copy.saveId, scope)];
    expect(to).toEqual(from.map((row) => ({ ...row, saveId: copy.saveId })));
    records.push(to.map((row) => row.key));
  }
  expect(game(await rt.advance(none))).toEqual(game(lost));
  expect(dump(store, FROM)).toEqual(before);
  return { rt, repo, copy, records };
}

describe("a damaged career with a season finished before wash-outs", () => {
  const store = new MemoryTieredWorldStore();
  /** Season 2: the first save with a wash-out in the season under way, and the one after it. */
  let midway: { store: MemoryTieredWorldStore; earlier: TieredView; lost: TieredView };
  /** Season 3: its opening, after a finished season with wash-outs, and its first day. */
  let later: { store: MemoryTieredWorldStore; earlier: TieredView; lost: TieredView };

  beforeAll(async () => {
    const { world, nationPack } = verifyTieredWorldBytes(WORLD.worldBytes, WORLD.manifest, WORLD.nationBytes);
    const v19 = createNewTieredWorldState({
      worldId: `world-${FROM}`, careerId: `career-${FROM}`, baseSeed: `lcxxvi-tiered-${FROM}`, startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-12",
      worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION,
    });
    const repo = new TieredWorldRepository(store);
    await repo.acquireLease(FROM, "tab-1", 1_000);
    await repo.commit({ saveId: FROM, kind: "AUTO", title: "Mixed", expectedRevision: null, state: v19.state, ownerId: "tab-1", now: 1_000, updatedAt: AT, rosterPacks: [v19.seasonPack] });
    const rt = runtimeOn(store, "unused");
    let view = await rt.openCareer(FROM);
    while (view.stage !== "SEASON_FINISHED") view = await rt.advance(none);
    expect(washouts(view)).toBe(0);
    expect((await finishSeason(rt)).canAddWeather).toBe(true);
    view = await rt.addWeather();
    while (view.stage !== "SEASON_FINISHED") {
      const next = await rt.advance(none);
      if (!midway && washouts(view) > 0) midway = { store: cloneOf(store), earlier: view, lost: next };
      view = next;
    }
    const opening = await finishSeason(rt);
    later = { store, earlier: opening, lost: await rt.advance(none) };
  }, 1_500_000);

  it("is copied with a wash-out in the season under way, its only record a V2", async () => {
    expect(washouts(midway.earlier)).toBeGreaterThan(0);
    const { records, copy, repo } = await recoverAndPlayOn(midway.store, midway.earlier, midway.lost, "mixed1");
    expect(records.map((r) => r.length)).toEqual([1, 0]);
    expect(tieredSaveOpening((await repo.load(copy.saveId))!.state).worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V20_VERSION);
  }, 600_000);

  it("is copied with a V2 and a V3 record, the wash-outs in a finished season, and exports", async () => {
    const { rt, records, copy, repo } = await recoverAndPlayOn(later.store, later.earlier, later.lost, "mixed2");
    expect(records.map((r) => r.length)).toEqual([1, 1]);
    const { completedSeasons } = tieredSaveOpening((await repo.load(copy.saveId))!.state);
    expect(records.flat()).toEqual(completedSeasons.map((ref) => ref.seasonId));
    const history = await rt.history(none);
    expect(history).toHaveLength(2);
    // The copy stands on its own: its file, with both records, is checked and imported afresh.
    const other = runtimeOn(new MemoryTieredWorldStore(), "mixed3");
    expect(game(await other.importCareer((await rt.exportCareer(none)).bytes, none))).toEqual(game(later.lost));
    expect(await other.history(none)).toEqual(history);
  }, 600_000);
});
