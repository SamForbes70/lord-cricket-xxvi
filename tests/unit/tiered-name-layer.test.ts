/**
 * The optional name layer of the three-tier career (owner decisions of 17 December 2026): `australian-domestic-names-24-01`
 * shown over the fictional world `fictional-tiers-24-01`. The layer is presentation only: a world state V16 career is a
 * world state V15 career with a reference to the layer, played, stored and hashed with the fictional world. The fictional
 * world's pins and the fictional-name check (tests/unit/tiered-world-names.test.ts) are unchanged.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V17_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V16_VERSION,
  TieredNameLayerV1Schema, type PersistentWorldStateV16,
} from "@lcxxvi/contracts/tiered";
import { TIERED_NAME_LAYER_PINS, TIERED_WORLD_PINS, validateTieredNameLayer } from "@lcxxvi/data/tiered";
import {
  createNewTieredWorldState, nameTieredUserClubCaptain, sealTieredOpeningState, tieredNameLayerRef, tieredSaveNameLayer, verifyTieredNameLayerBytes, verifyTieredWorldBytes,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { displayNameSwapper } from "../../apps/web/src/tiered/display-names.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const worldBytes = new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json"));
const manifest = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8"));
const nationBytes = new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json"));
const layerBytes = new Uint8Array(read("packages/data/worlds/australian-domestic-names-24-01.json"));
const { world, nationPack } = verifyTieredWorldBytes(worldBytes, manifest, nationBytes);
const layer = verifyTieredNameLayerBytes(layerBytes, world);
const MANAGED = "team-03";
const CAREER = { worldId: "world-name-layer-unit", careerId: "career-name-layer-unit", baseSeed: "lcxxvi-name-layer-unit-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED } as const;
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

describe("the name layer file", () => {
  it("is the pinned layer, bound to the fictional world, whose pins are unchanged", () => {
    expect(TIERED_WORLD_PINS.worldCanonicalSha256).toBe("0a108f101d6f48b2d985caec76e4ae0c5b02e42c9b523795c9236da9a609bcc4");
    expect(layerBytes.byteLength).toBe(TIERED_NAME_LAYER_PINS.byteLength);
    expect(layer.worldPackId).toBe(world.packId);
    expect(layer.worldCanonicalSha256).toBe(TIERED_WORLD_PINS.worldCanonicalSha256);
    expect(layer.fictional).toBe(false);
    expect(tieredNameLayerRef()).toEqual({ nameLayerId: TIERED_NAME_LAYER_PINS.nameLayerId, nameLayerCanonicalSha256: TIERED_NAME_LAYER_PINS.canonicalSha256 });
  });

  it("refuses changed bytes, and a layer with a repeated name", () => {
    const changed = layerBytes.slice();
    changed[changed.length - 3] = changed[changed.length - 3]! ^ 1;
    expect(() => verifyTieredNameLayerBytes(changed, world)).toThrow(/not the pinned layer/);
    const repeated = structuredClone(layer);
    repeated.players[1]!.name = repeated.players[0]!.name.toUpperCase();
    expect(() => validateTieredNameLayer(repeated, world)).toThrow(/repeated player name/);
    const ground = structuredClone(layer);
    ground.clubs[1]!.groundName = ground.clubs[0]!.groundName;
    expect(() => validateTieredNameLayer(ground, world)).toThrow(/repeated ground name/);
  });

  it("names 24 clubs and 480 players, 20 a club, in id order, with unique ids, names and grounds and no other field", () => {
    expect(layer.clubs.map((c) => c.teamId)).toEqual(world.teams.map((t) => t.teamId));
    expect(layer.players.map((p) => p.playerId)).toEqual(world.players.map((p) => p.playerId));
    const lower = (xs: string[]) => new Set(xs.map((x) => x.toLowerCase())).size;
    expect(lower(layer.players.map((p) => p.name))).toBe(480);
    expect(lower(layer.clubs.map((c) => c.groundName))).toBe(24);
    expect(new Set(layer.players.map((p) => p.listedPlayerId)).size).toBe(480);
    for (const club of layer.clubs) expect(layer.players.filter((p) => p.listedClubId === club.listedClubId)).toHaveLength(20);
    // Display data only: no rating, role, nation or coach in the layer; the game's records keep those.
    expect(Object.keys(layer.clubs[0]!).sort()).toEqual(["competition", "gender", "groundId", "groundName", "groundNameModified", "listedCaptain", "listedCaptainPlayerId", "listedClubId", "name", "teamId"]);
    expect(Object.keys(layer.players[0]!).sort()).toEqual(["competition", "contractStatus", "gender", "listedClubId", "listedPlayerId", "name", "nameModified", "playerId"]);
    // 105 repeats changed slightly, and PLR-092 renamed at the owner's request (17 December 2026).
    expect(layer.players.filter((p) => p.nameModified)).toHaveLength(106);
    expect(layer.players.find((p) => p.listedPlayerId === "PLR-092")!.name).toBe("Blayke MacDonald");
    expect(layer.players.find((p) => p.listedPlayerId === "PLR-215")!.name).toBe("Blayke R. MacDonald");
    expect(layer.clubs.filter((c) => c.groundNameModified)).toHaveLength(3);
    // A repeated ground is that ground's "No. 2 Ground".
    for (const club of layer.clubs.filter((c) => c.groundNameModified)) {
      expect(club.groundName).toMatch(/ No\. 2 Ground$/);
      expect(layer.clubs.some((c) => !c.groundNameModified && c.groundName === club.groundName.replace(/ No\. 2 Ground$/, ""))).toBe(true);
    }
    expect(TieredNameLayerV1Schema.safeParse({ ...layer, clubs: layer.clubs.map((c, i) => (i === 0 ? { ...c, coach: "x" } : c)) }).success).toBe(false);
  });

  it("places the Big Bash League clubs in tier 1, the Women's Big Bash League clubs in tier 2 and the rest in tier 3", () => {
    const tierOf = (i: number) => (i < 8 ? 1 : i < 16 ? 2 : 3);
    for (const [i, club] of layer.clubs.entries()) {
      const competition = tierOf(i) === 1 ? "Big Bash League" : tierOf(i) === 2 ? "Women's Big Bash League" : null;
      if (competition) expect(club.competition).toBe(competition);
      else expect(["Big Bash League", "Women's Big Bash League"]).not.toContain(club.competition);
    }
  });
});

describe("world state V16: the fictional career with the layer's reference", () => {
  const v15 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V15_VERSION });
  const v16 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V16_VERSION });
  const state = v16.state as PersistentWorldStateV16;

  it("is the V15 career, the same world, seeds and roster pack, with only the version and the reference added", () => {
    const { stateSha256: _a, worldStateVersion: _b, nameLayer, ...rest16 } = state;
    const { stateSha256: _c, worldStateVersion: _d, ...rest15 } = v15.state as unknown as Record<string, unknown>;
    void _a; void _b; void _c; void _d;
    expect(nameLayer).toEqual(tieredNameLayerRef());
    expect(canonicalJson(rest16)).toBe(canonicalJson(rest15));
    expect(canonicalJson(v16.seasonPack)).toBe(canonicalJson(v15.seasonPack));
    expect(tieredSaveNameLayer(v15.state)).toBeNull();
    // The saved world keeps the fictional names; the layer's are only shown.
    expect(state.lifecycle.activeWorld.players[0]!.name).toBe(world.players[0]!.name);
  });

  it("refuses a reference that is not the pinned layer", async () => {
    const { stateSha256: _s, ...core } = state;
    void _s;
    expect(() => sealTieredOpeningState({ ...core, nameLayer: { ...core.nameLayer, nameLayerCanonicalSha256: "0".repeat(64) } } as never)).toThrow(/NAME_LAYER_NOT_PINNED/);
    await validateTieredWorldState(JSON.parse(JSON.stringify(state)));
  });

  it("is saved, loaded, and exported as V17 that imports byte-stable", async () => {
    const OWNER = "owner-layer";
    const captain = nameTieredUserClubCaptain(state, world.teams.find((t) => t.teamId === MANAGED)!.squadIds[3]!);
    expect(captain.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V16_VERSION);
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Name layer", expectedRevision: null, state: captain, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [v16.seasonPack] });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(captain));
    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V17_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Name layer", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(captain));
  }, 120_000);
});

describe("the career page's runtime with the layer", () => {
  it("opens a V16 career, still shown with the layer's names, and plays a match day", async () => {
    let id = 0;
    const store = new MemoryTieredWorldStore();
    const old = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V16_VERSION });
    const repo = new TieredWorldRepository(store);
    expect(await repo.acquireLease("old", "page", 1_000)).toBe(true);
    await repo.commit({ saveId: "old", kind: "AUTO", title: "Old names", expectedRevision: null, state: old.state, ownerId: "page", now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [old.seasonPack] });
    const asked: string[] = [];
    const runtime = createTieredRuntime({
      worldBytes, manifest, nationBytes, store, ownerId: "page", now: () => 3_000, isoNow: () => "2027-03-01T00:00:00.000Z",
      newId: () => `layer${++id}`, turn, nameLayerBytes: async (layerId) => { asked.push(layerId); return layerBytes; },
    });
    const view = await runtime.openCareer("old");
    expect(asked).toEqual([TIERED_NAME_LAYER_PINS.nameLayerId]);
    const club = layer.clubs.find((c) => c.teamId === MANAGED)!;
    const layerName = new Map(layer.players.map((p) => [p.playerId, p.name]));
    expect(view.clubName).toBe(club.name);
    expect(view.squad.map((p) => p.name)).toEqual(view.squad.map((p) => layerName.get(p.playerId)));
    expect(view.players.every((p) => p.name === layerName.get(p.playerId))).toBe(true);
    expect(view.tiers.flatMap((t) => t.rows).every((r) => r.name === layer.clubs.find((c) => c.teamId === r.teamId)!.name)).toBe(true);
    // The listed captain is the list's entry, shown apart from the game's captain, which is chosen as before.
    expect(view.nameLayer!.club.listedCaptain).toBe(club.listedCaptain);
    expect(view.nameLayer!.players).toHaveLength(20);
    expect(view.morale!.captainName).not.toBe("");
    const profile = await runtime.player(view.squad[0]!.playerId, () => {});
    expect(profile.name).toBe(layerName.get(view.squad[0]!.playerId));
    expect(profile.listed!.listedPlayerId).toMatch(/^PLR-\d{3}$/);

    const day = await runtime.advance(() => {});
    expect(day.stage).toBe("MATCH_DAY");
    expect(day.clubName).toBe(club.name);

    // The replay of the club's match and a ball's "Why?" show the layer's names, and no fictional one of the two clubs.
    const fictionalName = new Map(world.players.map((p) => [p.playerId, p.name]));
    const line = day.results.flat().find((r) => r.involvesUser && r.kept)!;
    const replay = await runtime.replay(line.fixtureId);
    const replayText = JSON.stringify(replay);
    const sides = world.teams.filter((t) => replayText.includes(layer.clubs.find((c) => c.teamId === t.teamId)!.name));
    expect(sides.map((t) => t.teamId)).toContain(MANAGED);
    const ids = sides.flatMap((t) => t.squadIds);
    expect(ids.some((id) => replayText.includes(layerName.get(id)!))).toBe(true);
    expect(ids.filter((id) => replayText.includes(fictionalName.get(id)!))).toEqual([]);
    expect(sides.filter((t) => replayText.includes(t.name))).toEqual([]);
    const ball = replay.innings[0]!.balls[0]!;
    const why = JSON.stringify(await runtime.why(line.fixtureId, ball[0]));
    // The explainer names players by id (the page shows them through the replay's swapped names); no fictional name.
    expect(why.length).toBeGreaterThan(100);
    expect(ids.filter((id) => why.includes(fictionalName.get(id)!))).toEqual([]);

    // The match screen's names for the club's next match: by id and as text, for both clubs and their players.
    const prepared = await runtime.prepareMatch(day.userMatch!.suggested);
    if ("abandoned" in prepared) throw new Error("the fixture was washed out");
    expect(prepared.displayNames!.ids[MANAGED]).toBe(club.name);
    expect(prepared.displayNames!.ids[day.userMatch!.suggested[0]!]).toBe(layerName.get(day.userMatch!.suggested[0]!));
    expect(prepared.displayNames!.text[fictionalName.get(day.userMatch!.suggested[0]!)!]).toBe(layerName.get(day.userMatch!.suggested[0]!));

    // A career without the layer is the fictional one, as before.
    const plain = await runtime.create(MANAGED);
    expect(plain.clubName).toBe(world.teams.find((t) => t.teamId === MANAGED)!.name);
    expect(plain.nameLayer).toBeNull();
    expect(await runtime.prepareMatch(plain.userMatch!.suggested)).toMatchObject({ displayNames: null });
  }, 300_000);

  it("refuses a career with the default names when the layer cannot be loaded", async () => {
    const runtime = createTieredRuntime({
      worldBytes, manifest, nationBytes, store: new MemoryTieredWorldStore(), ownerId: "page", now: () => 3_000, isoNow: () => "2027-03-01T00:00:00.000Z",
      newId: () => "nolayer", turn,
    });
    await expect(runtime.create(MANAGED, "DEFAULT")).rejects.toThrow(/could not be loaded/);
  });
});

it("keeps the match-day version of a V16 career its own", () => {
  expect(PERSISTENT_WORLD_STATE_V16_MATCH_DAY_VERSION).not.toBe(PERSISTENT_WORLD_STATE_V16_VERSION);
});

describe("the display-time name swap", () => {
  const swap = displayNameSwapper({ ids: { p001: "Layer One", "team-01": "Layer Club" }, text: { "Fic One": "Layer One", "Fic Club": "Layer Club", "Fic": "Short" } }, new Set(["pins"]));
  it("swaps names by id, and fictional names in text as whole words, longest first, in one pass", () => {
    expect(swap({ playerId: "p001", name: "anything" })).toEqual({ playerId: "p001", name: "Layer One" });
    expect(swap({ teamId: "team-01", name: "Fic Club", other: "Fic One bowls to Fic Clubber." })).toEqual({ teamId: "team-01", name: "Layer Club", other: "Layer One bowls to Short Clubber." });
    expect(swap(["Fic", "Fic One", "Fic Club are 120/3", "Fico"])).toEqual(["Short", "Layer One", "Layer Club are 120/3", "Fico"]);
    expect(swap({ text: "Fic One to Fic One" })).toEqual({ text: "Layer One to Layer One" });
  });
  it("leaves skipped keys, numbers and non-plain objects as they are", () => {
    const bytes = new Uint8Array([1, 2]);
    const out = swap({ pins: { a: "Fic One" }, n: 3, bytes, nested: [{ playerId: "p999", name: "Fic One" }] });
    expect(out.pins).toEqual({ a: "Fic One" });
    expect(out.bytes).toBe(bytes);
    expect(out.n).toBe(3);
    expect(out.nested[0]!.name).toBe("Layer One");
  });
});
