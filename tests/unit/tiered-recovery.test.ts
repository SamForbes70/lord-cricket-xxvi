import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { CAREER_MATCH_EVENTS_GZIP_SCOPE, ManagedMatchBindings, MemoryManagedBindingKv, PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TieredWorldRepository, type TieredProjectionRow } from "@lcxxvi/persistence/tiered";
import { takeFinishedMatch } from "../../apps/web/src/tiered/tiered-link.js";
import { describeTieredProblem } from "../../apps/web/src/tiered/tiered-problem.js";
import { RECOVERY_READ_ONLY } from "../../apps/web/src/tiered/tiered-recovery.js";
import { createTieredRuntime, type TieredRuntime, type TieredView } from "../../apps/web/src/tiered/tiered-runtime.js";

/**
 * A three-tier career whose newest checkpoint is damaged, continued from its earlier one in a new copy: at a season
 * opening and mid-season. After a finished season it is in tests/unit/tiered-user-match.test.ts, which has one played.
 */
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const realSetTimeout = globalThis.setTimeout;
const none = () => undefined;

/** Everything stored for a save, or (no id) everything stored. */
const dump = (store: MemoryTieredWorldStore, saveId = "") => canonicalJson(Object.entries((store as unknown as { data: Record<string, Map<string, unknown>> }).data)
  .map(([name, rows]) => [name, [...rows].filter(([key]) => key.includes(saveId)).sort(([a], [b]) => (a < b ? -1 : 1))]));

function career() {
  const store = new MemoryTieredWorldStore();
  let id = 0;
  const runtime = createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")), manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")), store, ownerId: "tab-1", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z",
    newId: () => `rescue${(id += 1)}`, turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
  });
  return { store, runtime };
}
const damageCheckpoint = (store: MemoryTieredWorldStore, saveId: string, generation: number) => store.tamper("snapshots", [saveId, generation], (v) => ({ ...v, payload: `${String(v.payload)} ` }));
/** A view without what a copy changes: its save id, and whether it is an earlier save. */
const game = ({ saveId: _s, recovered: _r, ...rest }: TieredView) => { void _s; void _r; return rest; };

describe("continuing from a season opening", () => {
  it("says the save is an earlier one, refuses to save to it, and plays on in a copy", async () => {
    const { store, runtime } = career();
    const opening = await runtime.create("team-17");
    await expect(runtime.recoverCopy(none)).rejects.toThrow("RECOVERY_NOT_NEEDED");
    const day1 = await runtime.advance(none);
    damageCheckpoint(store, opening.saveId, 1);
    const before = dump(store, opening.saveId);

    const earlier = (await runtime.current())!;
    expect(earlier).toEqual({ ...opening, recovered: true });
    await expect(runtime.advance(none)).rejects.toThrow(RECOVERY_READ_ONLY);
    await expect(runtime.prepareMatch(earlier.userMatch!.suggested)).rejects.toThrow(RECOVERY_READ_ONLY);
    expect(describeTieredProblem(RECOVERY_READ_ONLY, "ADVANCE").code).toBeNull();

    const copy = await runtime.recoverCopy(none);
    expect(copy.saveId).toBe("tiered-rescue3");
    expect(game(copy)).toEqual(game(opening));
    const games = await store.readOnly(["games"], async (tx) => [await tx.get("games", opening.saveId), await tx.get("games", copy.saveId)]) as { title: string; kind: string }[];
    expect(games.map((g) => g.title)).toEqual(["Three-tier career: Lanternfield", "Three-tier career: Lanternfield (Recovered)"]);
    // The copy is the open career, whole, and its next match day is the one that was lost.
    expect((await runtime.current())).toEqual(copy);
    expect(game(await runtime.advance(none))).toEqual(game(day1));
    expect(dump(store, opening.saveId)).toBe(before);
    // The damaged career still opens, still at the earlier save.
    expect((await runtime.openCareer(opening.saveId)).recovered).toBe(true);
  }, 300_000);
});

describe("continuing mid-season", () => {
  let store: MemoryTieredWorldStore;
  let runtime: TieredRuntime;
  let saveId: string;
  let day1: TieredView;
  let day2: TieredView;
  let before: string;
  const rowsOf = (id: string, scope: string) => new TieredWorldRepository(store).listRows(id, scope);
  const payloads = (rows: TieredProjectionRow[]) => rows.map(({ saveId: _s, ...row }) => { void _s; return row; });

  beforeAll(async () => {
    ({ store, runtime } = career());
    saveId = (await runtime.create("team-17")).saveId;
    day1 = await runtime.advance(none);
    day2 = await runtime.advance(none);
    damageCheckpoint(store, saveId, 2);
    before = dump(store);
  }, 300_000);

  it("refuses in plain words, writing nothing, when a row the copy needs is missing or changed", async () => {
    const archives = await rowsOf(saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE);
    // The first archive is of day 1, which the earlier save needs.
    const archive = archives.find((r) => day1.results.flat().some((line) => JSON.stringify(line).includes(r.key)))!;
    const pack = (JSON.parse(gunzipSync(Buffer.from(archive.payload, "base64")).toString("utf8")) as { rosterPackSha256: string }).rosterPackSha256;
    const damages: [string, string, (v: Record<string, unknown>) => Record<string, unknown> | undefined][] = [
      [CAREER_MATCH_EVENTS_GZIP_SCOPE, archive.key, () => undefined],
      [CAREER_MATCH_EVENTS_GZIP_SCOPE, archive.key, (v) => ({ ...v, payload: "damaged" })],
      // Another match's whole row under this match's key: its hash is right, but it is not this match.
      [CAREER_MATCH_EVENTS_GZIP_SCOPE, archive.key, (v) => ({ ...v, ...payloads(archives.filter((r) => r.key !== archive.key))[0]!, key: archive.key })],
      [PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, pack, () => undefined],
      [PERSISTENT_LIFECYCLE_ROSTER_PACK_SCOPE, pack, (v) => ({ ...v, payload: `${String(v.payload)} ` })],
    ];
    for (const [scope, key, change] of damages) {
      const whole = await store.readOnly(["projections"], (tx) => tx.get("projections", [saveId, scope, key])) as TieredProjectionRow;
      store.tamper("projections", [saveId, scope, key], change);
      const damaged = dump(store);
      const error = await runtime.recoverCopy(none).then(() => null, (e: Error) => e);
      expect(error?.message).toBe(`LC_TIERED_WORLD_RECOVERY_SOURCE_ROW:${key}`);
      expect(describeTieredProblem(error!.message, "RECOVER").message).toMatch(/^The copy was not made, .*Nothing was written, and the original career is unchanged\./);
      expect(dump(store)).toBe(damaged);
      await store.readWrite(["projections"], async (tx) => tx.put("projections", whole));
    }
    expect(dump(store)).toBe(before);
  }, 300_000);

  it("takes back the rows it stored when the copy cannot be saved", async () => {
    const other = "tiered-rescue7";
    const repo = new TieredWorldRepository(store);
    expect(await repo.acquireLease(other, "tab-2", 1_000)).toBe(true);
    expect(await repo.acquireLease(other, "tab-1", 1_000)).toBe(false);
    const held = dump(store);
    await expect(runtime.recoverCopy(none)).rejects.toThrow("IMPORT_LEASE");
    expect(dump(store)).toBe(held);
  }, 300_000);

  it("copies only what the earlier save needs, leaves the original byte for byte, and plays on the same", async () => {
    const original = dump(store, saveId);
    const progress: [number, number][] = [];
    const copy = await runtime.recoverCopy((done, total) => progress.push([done, total]));
    expect(game(copy)).toEqual(game(day1));
    const kept = await rowsOf(copy.saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE);
    expect(progress.at(-1)).toEqual([kept.length, kept.length]);
    const all = await rowsOf(saveId, CAREER_MATCH_EVENTS_GZIP_SCOPE);
    expect(kept.length).toBeLessThan(all.length);
    expect(payloads(kept)).toEqual(payloads(all.filter((r) => kept.some((k) => k.key === r.key))));
    expect(game(await runtime.advance(none))).toEqual(game(day2));
    expect(dump(store, saveId)).toBe(original);
    const file = await runtime.exportCareer(none);
    expect(file.fileName).toBe(`${copy.saveId}.lcxxvi-world`);
  }, 300_000);
});

describe("a finished match still linked to the career a copy was made from", () => {
  it("is taken only by the recovered copy, and only while that career is damaged", async () => {
    const { store, runtime } = career();
    const { saveId: from } = await runtime.create("team-17");
    await runtime.advance(none);
    const setTitle = (id: string, title: string) => store.tamper("games", id, (v) => ({ ...v, title }));

    // The same career imported from a file: it shares every match id, and is not the recovered copy.
    const twin = (await runtime.importCareer((await runtime.exportCareer(none)).bytes, none)).saveId;
    await runtime.openCareer(from);
    damageCheckpoint(store, from, 1);
    await runtime.openCareer(from);
    const copy = await runtime.recoverCopy(none);
    const launch = (await runtime.prepareMatch(copy.userMatch!.suggested)).launch as { saveId: string; fixtureId: string; matchGameId: string; matchId: string; seasonId: string; scheduleSha256: string; careerStateSha256: string };

    const kv = new MemoryManagedBindingKv();
    const links = new ManagedMatchBindings(kv, () => "2027-03-02T00:00:00.000Z");
    const linkTo = async (careerSaveId: string, applied = true) => {
      kv.rows.clear();
      const { matchGameId, matchId, fixtureId, seasonId, scheduleSha256, careerStateSha256 } = launch;
      await links.create({ careerKind: "STANDARD", careerSaveId, matchGameId, matchId, fixtureId, seasonId, scheduleSha256, careerStateSha256, launch: { saveId: careerSaveId, fixtureId } });
      if (applied) await links.resolve(matchGameId, "APPLIED", "RESULT_APPLIED");
    };
    const refused = async () => {
      const before = structuredClone(kv.rows);
      const error = await takeFinishedMatch(links, launch, runtime.copiedFrom).then(() => null, (e: Error) => e);
      expect(kv.rows).toEqual(before);
      expect(describeTieredProblem(error!.message, "PREPARE").message).toMatch(/^This fixture's match belongs to another of your saved careers, .*Neither career was changed\./);
    };

    expect(await takeFinishedMatch(links, launch, runtime.copiedFrom)).toBe(false);
    // The imported career is whole: its result is not taken, even under the title of the copy's own source.
    await linkTo(twin);
    await refused();
    setTitle(twin, "Three-tier career: Lanternfield");
    await refused();
    // Nor is one of a career that is no longer saved.
    await linkTo("tiered-gone");
    await refused();
    // The source's own link, but this career is not named as its copy.
    await linkTo(from);
    setTitle(copy.saveId, "Another career");
    await refused();
    setTitle(copy.saveId, "Three-tier career: Lanternfield (Recovered)");
    // A failed write leaves the link as it was.
    const write = kv.compareAndPut.bind(kv);
    kv.compareAndPut = async () => false;
    await expect(takeFinishedMatch(links, launch, runtime.copiedFrom)).rejects.toThrow("BINDING_RACE");
    expect(await links.get(launch.matchGameId)).toMatchObject({ careerSaveId: from, status: "APPLIED" });
    kv.compareAndPut = write;
    // The copy takes it from its damaged source.
    expect(await takeFinishedMatch(links, launch, runtime.copiedFrom)).toBe(true);
    expect(await links.get(launch.matchGameId)).toMatchObject({ careerSaveId: copy.saveId, status: "PENDING", resolution: null, launch: { saveId: copy.saveId } });
    // Its own link, now under way, is launched as before.
    expect(await takeFinishedMatch(links, launch, runtime.copiedFrom)).toBe(false);
  }, 300_000);
});
