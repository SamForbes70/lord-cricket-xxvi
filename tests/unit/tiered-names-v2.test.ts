/**
 * The default names of a new three-tier career and its six star players (docs/pavilion/step5/TIER_NAMES_V2_BUILD.md; owner
 * items 242 to 248 and 269 to 273): the second name layer's file, world state V22, the star players' places and limits,
 * the names of players made during a career, and saving and exporting. A whole season with these names is played in
 * tiered-name-layer-season.test.ts, the abilities of a career made now in tiered-abilities.test.ts, and one with invented names in stage9b-washouts.test.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type WorldPack } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V21_VERSION, PERSISTENT_WORLD_STATE_V22_VERSION,
  type NationalityLedgerEntry, type PersistentWorldStateV22, type PersistentWorldStateV27,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { TIERED_ABILITIES, TIERED_FEATURED_PACK, TIERED_FEATURED_PACK_CANONICAL_SHA256, TIERED_FEATURED_PACK_V3, TIERED_NAME_LAYER_V2_PINS, TIERED_WORLD_PINS, validateTieredNameLayerV2 } from "@lcxxvi/data/tiered";
import { createStateHasher } from "@lcxxvi/simulation";
import {
  assertTieredRecordWashouts, assertTieredSaveWashouts, createNewTieredWorldState, playTieredWorldToNextMatchDaySteps, sealTieredOpeningState, tieredCreatedPlayerNames, tieredFeaturedCeilings, tieredNameLayerV2Ref,
  tieredCastPlaces, tieredGuestPlaces, tieredSaveNameLayer, verifyTieredNameLayerV2Bytes, verifyTieredNameLayerV3Bytes, verifyTieredWorldBytes, withTieredFeaturedPlayers, type TieredCareerSaveState,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const worldBytes = new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json"));
const manifest = JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8"));
const nationBytes = new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json"));
const layerBytes = new Uint8Array(read("packages/data/worlds/australian-indian-names-24-02.json"));
const { world, nationPack } = verifyTieredWorldBytes(worldBytes, manifest, nationBytes);
const layer = verifyTieredNameLayerV2Bytes(layerBytes, world);
const AT = "2027-03-01T00:00:00.000Z";
const CAREER = { worldId: "world-names-v2", careerId: "career-names-v2", baseSeed: "lcxxvi-names-v2-unit", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-03" } as const;
const make = (extra: object) => createNewTieredWorldState({ ...CAREER, ...extra } as never);
const v21 = make({ worldStateVersion: PERSISTENT_WORLD_STATE_V21_VERSION });
const plain = make({ worldStateVersion: PERSISTENT_WORLD_STATE_V22_VERSION });
const named = make({ worldStateVersion: PERSISTENT_WORLD_STATE_V22_VERSION, nameLayer: "V2" });
const starred = make({ worldStateVersion: PERSISTENT_WORLD_STATE_V22_VERSION, nameLayer: "V2", featuredPlayers: true });
const stateOf = (c: typeof plain) => c.state as unknown as PersistentWorldStateV22;
const STARS = ["p020", "p029", "p041", "p093", "p103", "p125"];
/** A save without what V22 adds and without its version and hashes. */
const body = (state: object) => {
  const drop = new Set(["worldStateVersion", "matchDayVersion", "stateSha256", "openingStateSha256", "nameLayer", "featuredPlayers"]);
  return JSON.stringify(state, (key, value: unknown) => (drop.has(key) ? undefined : value));
};
function day(state: TieredCareerSaveState) {
  const steps = playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1 });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
const realSetTimeout = globalThis.setTimeout;
/** A real turn between long steps, so the run never holds the event loop for long. */
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const checkWashouts = { record: assertTieredRecordWashouts, state: assertTieredSaveWashouts };
const lower = (xs: readonly string[]) => new Set(xs.map((x) => x.toLowerCase())).size;

describe("the second name layer's file", () => {
  it("is the pinned layer over the unchanged world, with every name its own", () => {
    expect(TIERED_WORLD_PINS.worldCanonicalSha256).toBe("0a108f101d6f48b2d985caec76e4ae0c5b02e42c9b523795c9236da9a609bcc4");
    expect(layerBytes.byteLength).toBe(TIERED_NAME_LAYER_V2_PINS.byteLength);
    expect(layer.fictional).toBe(false);
    expect(layer.clubs.map((c) => c.teamId)).toEqual(world.teams.map((t) => t.teamId));
    expect(layer.players.map((p) => p.playerId)).toEqual(world.players.map((p) => p.playerId));
    expect(lower(layer.players.map((p) => p.name))).toBe(480);
    expect(lower(layer.clubs.map((c) => c.name))).toBe(24);
    const changed = layerBytes.slice();
    changed[changed.length - 3] = changed[changed.length - 3]! ^ 1;
    expect(() => verifyTieredNameLayerV2Bytes(changed, world)).toThrow(/not the pinned layer/);
    const repeated = structuredClone(layer);
    repeated.players[1]!.name = repeated.players[0]!.name.toUpperCase();
    expect(() => validateTieredNameLayerV2(repeated, world)).toThrow(/repeated player name/);
  });

  it("has Big Bash League clubs in tier 1, Indian Premier League clubs in tier 2, and only men's sides", () => {
    expect(new Set(layer.clubs.slice(0, 8).map((c) => c.competition))).toEqual(new Set(["Big Bash League"]));
    expect(new Set(layer.clubs.slice(8, 16).map((c) => c.competition))).toEqual(new Set(["Indian Premier League"]));
    for (const c of layer.clubs.slice(16)) expect(["Big Bash League", "Indian Premier League"]).not.toContain(c.competition);
    expect(new Set([...layer.clubs, ...layer.players].map((x) => x.gender)).size).toBe(1);
  });

  it("holds nothing of where a name came from", () => {
    const text = Buffer.from(layerBytes).toString("utf8");
    for (const word of ["riginal", "ource", "http", "real name"]) expect(text).not.toContain(word);
  });
});

describe("names never change a result", () => {
  it("a V22 career without the star players is the V21 career, with either set of names, at the start and after two match days", async () => {
    expect(stateOf(plain)).toMatchObject({ nameLayer: null, featuredPlayers: null });
    expect(stateOf(named)).toMatchObject({ nameLayer: tieredNameLayerV2Ref(), featuredPlayers: null });
    expect(body(plain.state)).toBe(body(v21.state));
    let [a, b] = [v21.state, named.state] as TieredCareerSaveState[];
    for (let i = 0; i < 3; i += 1) {
      expect(body(b!)).toBe(body(a!));
      if (i === 2) break;
      a = day(a!).state;
      await turn();
      b = day(b!).state;
      await turn();
    }
  }, 300_000);
});

describe("the six star players", () => {
  const opening = stateOf(starred);
  const players = opening.lifecycle.activeWorld.players;

  it("take one place each at six clubs and leave everyone else's ratings, club and place alone", () => {
    expect(createStateHasher().hash(TIERED_FEATURED_PACK)).toBe(TIERED_FEATURED_PACK_CANONICAL_SHA256);
    expect(opening.featuredPlayers).toEqual({ featuredPackId: TIERED_FEATURED_PACK.featuredPackId, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_CANONICAL_SHA256, playerIds: STARS });
    // The provenance hash is the whole roster's, so it is left out.
    const others = (all: WorldPack["players"]) => canonicalJson(all.filter((p) => !STARS.includes(p.playerId)).map(({ provenance: _p, ...p }) => { void _p; return p; }));
    expect(others(players)).toBe(others(stateOf(plain).lifecycle.activeWorld.players));
    expect(canonicalJson(opening.lifecycle.activeWorld.teams)).toBe(canonicalJson(stateOf(plain).lifecycle.activeWorld.teams));
    const [bracewell, forbes, penwright, alex, stuart, taylor] = STARS.map((id) => players.find((p) => p.playerId === id)!);
    expect(forbes).toMatchObject({ name: "Sam Forbes", role: "ALLROUNDER", bowlingStyle: "LEG_SPIN", batHand: "R", bowlHand: "R" });
    expect(penwright).toMatchObject({ name: "Julian Penwright", role: "KEEPER", batHand: "R", bowlHand: "R" });
    expect(bracewell).toMatchObject({ name: "Paul Bracewell", role: "BATTER", bowlingStyle: null });
    expect(alex).toMatchObject({ name: "Alex Forbes", role: "BATTER", bowlingStyle: null });
    expect(stuart).toMatchObject({ name: "Lachlan Stuart", role: "BOWLER", bowlingStyle: "FAST" });
    expect(taylor).toMatchObject({ name: "Wade Taylor", role: "BOWLER", bowlingStyle: "OFF_SPIN" });
    const club = (id: string) => layer.clubs.find((c) => c.teamId === world.teams.find((t) => t.squadIds.includes(id))!.teamId)!.name;
    expect(STARS.map((id) => club(id).split(" ").slice(0, 2).join(" "))).toEqual(["Adelaide Stryckers", "Brisbane Heet", "Hobart Hurricains", "Melbourne Starrs", "Perth Scorchors", "Sydney Sixors"]);
    // Every star starts on three seasons, and nobody else's first contract changes length.
    const terms = (s: PersistentWorldStateV22) => new Map(s.economy.contracts.map((c) => [c.playerId, c.expiresAfterSeasonNumber]));
    const [now, before] = [terms(opening), terms(stateOf(plain))];
    for (const [id, last] of now) expect(last, id).toBe(STARS.includes(id) ? 3 : before.get(id));
    for (const p of [bracewell!, forbes!, penwright!, alex!, stuart!, taylor!]) {
      const birthday = p.birthDate.slice(5) <= "03-01" ? 0 : 1;
      expect(2027 - Number(p.birthDate.slice(0, 4)) - birthday).toBe(24);
      for (const skills of Object.values(p.skills)) {
        const best = Math.max(...Object.values(skills as Record<string, number>));
        expect(best).toBeGreaterThanOrEqual(89);
        expect(best).toBeLessThanOrEqual(95);
        // Bowling in the high 80s at most (owner item 285): higher was close to unplayable.
        for (const key of ["control", "movement", "variation"]) expect((skills as Record<string, number>)[key]).toBeLessThan(90);
      }
    }
  });

  it("are the only players with a higher limit, and are the same each time", () => {
    expect([...tieredFeaturedCeilings(opening.featuredPlayers!, opening.lifecycle)]).toEqual(STARS.map((id) => [id, 95]));
    expect(make({ worldStateVersion: PERSISTENT_WORLD_STATE_V22_VERSION, nameLayer: "V2", featuredPlayers: true }).state.stateSha256).toBe(opening.stateSha256);
  });

  it("stay out where the user's own edit set changed that player", () => {
    const edited = structuredClone(world);
    edited.players.find((p) => p.playerId === "p029")!.name = "Edited Name";
    const one = withTieredFeaturedPlayers({ base: world, effective: edited, editedTraitIds: new Set() });
    expect(one.ref!.playerIds).toEqual(STARS.filter((id) => id !== "p029"));
    expect(one.world.players.find((p) => p.playerId === "p029")!.name).toBe("Edited Name");
    const none = withTieredFeaturedPlayers({ base: world, effective: edited, editedTraitIds: new Set(STARS.slice(2).concat("p020")) });
    expect(none).toEqual({ world: edited, ref: null });
  });

  it("cannot be forged into a save as anyone else, nor the names as another file", () => {
    const { stateSha256: _h, ...core } = opening; void _h;
    for (const change of [{ playerIds: ["p001"] }, { playerIds: ["p041", "p029"] }, { featuredPackCanonicalSha256: "0".repeat(64) }]) {
      expect(() => sealTieredOpeningState({ ...core, featuredPlayers: { ...core.featuredPlayers, ...change } } as never)).toThrow(/FEATURED_PLAYERS_NOT_PINNED/);
    }
    expect(() => sealTieredOpeningState({ ...core, nameLayer: { ...core.nameLayer, nameLayerCanonicalSha256: "0".repeat(64) } } as never)).toThrow(/NAME_LAYER_NOT_PINNED/);
  });
});

describe("the names of players made during a career", () => {
  const entry = (i: number, reason: "YOUTH_PROSPECT" | "FREE_AGENT", sourceTeamId: string | null) => ({ playerId: `py-${i}`, reason, sourceTeamId }) as unknown as NationalityLedgerEntry;
  const ledger = Array.from({ length: 600 }, (_, i) => (i % 3 ? entry(i, "YOUTH_PROSPECT", i % 2 ? "team-09" : "team-01") : entry(i, "FREE_AGENT", null)));
  const names = tieredCreatedPlayerNames(layer, ledger, "seed-a", ["Sam Forbes"]);

  it("are ordinary, never shared, and never change as more players come", () => {
    expect(names.size).toBe(600);
    expect(lower([...names.values(), ...layer.players.map((p) => p.name), "Sam Forbes"])).toBe(600 + 480 + 1);
    const earlier = tieredCreatedPlayerNames(layer, ledger.slice(0, 200), "seed-a", ["Sam Forbes"]);
    expect([...earlier]).toEqual([...names].slice(0, 200));
    expect([...tieredCreatedPlayerNames(layer, ledger, "seed-b", [])]).not.toEqual([...names]);
  });

  it("suit the club whose academy a youth player came from, and step past a name already taken", () => {
    const from = (competition: "Indian Premier League" | "Big Bash League") => new Set(layer.createdNames.filter((g) => g.competitions.includes(competition)).flatMap((g) => g.given.flatMap((x) => g.family.map((y) => `${x} ${y}`))));
    const [ipl, bbl] = [from("Indian Premier League"), from("Big Bash League")];
    for (const e of ledger) if (e.reason === "YOUTH_PROSPECT") expect((e.sourceTeamId === "team-09" ? ipl : bbl).has(names.get(e.playerId)!)).toBe(true);
    const first = names.get("py-1")!;
    expect(tieredCreatedPlayerNames(layer, ledger.slice(0, 2), "seed-a", [first.toUpperCase()]).get("py-1")).not.toBe(first);
  });
});

describe("saving and exporting", () => {
  it("keeps the names and the star players, and exports as V23, which imports byte for byte; a V21 career still exports as V22", async () => {
    const OWNER = "owner-names";
    for (const [made, version] of [[starred, PERSISTENT_WORLD_PORTABLE_V23_ARCHIVE_VERSION], [v21, PERSISTENT_WORLD_PORTABLE_V22_ARCHIVE_VERSION]] as const) {
      const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
      expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
      await repo.commit({ saveId: "s", kind: "AUTO", title: "Names", expectedRevision: null, state: made.state, ownerId: OWNER, now: 1_000, updatedAt: AT, rosterPacks: [made.seasonPack] });
      const step = day(made.state as TieredCareerSaveState);
      await repo.commit({ saveId: "s", kind: "AUTO", title: "Names", expectedRevision: made.state.revision, state: step.state, ownerId: OWNER, now: 2_000, updatedAt: AT, archives: step.archives, rosterPacks: step.rosterPacks });
      expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(step.state));
      const file = await exportPortableCurrentStreamed(repo, "s", AT);
      expect(portableArchiveVersion(file)).toBe(version);
      const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
      const imported = await importPortableStreamed(fresh, file, { saveId: "s", title: "Names", ownerId: OWNER, now: 3_000, updatedAt: AT, checkWashouts });
      expect(canonicalJson(imported.state)).toBe(canonicalJson(step.state));
      expect(tieredSaveNameLayer(imported.state)).toEqual(made === starred ? tieredNameLayerV2Ref() : null);
    }
    await validateTieredWorldState(JSON.parse(JSON.stringify(starred.state)));
  }, 300_000);
});

describe("the career page's runtime", () => {
  // A new career has the third layer: the second with Brighton Dads and Lads (tiered-brighton.test.ts).
  const layer = verifyTieredNameLayerV3Bytes(new Uint8Array(read("packages/data/worlds/australian-indian-names-24-03.json")), world);
  const generated = new Map(world.players.map((p) => [p.playerId, p.name]));
  let id = 0;
  const store = new MemoryTieredWorldStore();
  const runtime = createTieredRuntime({
    worldBytes, manifest, nationBytes, store, ownerId: "page", now: () => 3_000, isoNow: () => AT, newId: () => `names${++id}`,
    turn, nameLayerBytes: async (id) => new Uint8Array(read(`packages/data/worlds/${id}.json`)),
    realNationBytes: async () => new Uint8Array(read("packages/data/worlds/real-nations-08-01.json")),
    abilitiesBytes: async () => new Uint8Array(read("packages/data/worlds/namesake-abilities-24-01.json")),
  });

  it("shows the default names and the club's star player, and gives the match screen every player's name by id", async () => {
    expect((await runtime.layerClubs()).map((c) => c.name)).toEqual((await runtime.layerClubs()).map((c) => layer.clubs.find((x) => x.teamId === c.teamId)!.name));
    const view = await runtime.create("team-24", "DEFAULT");
    // The first career's id is names1, and its seed alone places the three guests and the thirteen named cricketers. The career's own reference says who is where.
    const { stars, guests, cast } = TIERED_FEATURED_PACK_V3, seed = "lcxxvi-tiered-names1";
    const placed = ((await new TieredWorldRepository(store).load(view.saveId))!.state as unknown as PersistentWorldStateV27).featuredPlayers!.players;
    expect(placed).toEqual([...stars.map(({ featuredId, playerId }) => ({ featuredId, playerId })), ...tieredGuestPlaces(seed, () => true), ...tieredCastPlaces(seed, () => true)]);
    expect(new Set(placed.map((p) => p.playerId)).size).toBe(6 + 3 + 13);
    const featuredName = new Map([...stars, ...guests, ...cast].map((p) => [p.featuredId, p.name]));
    const shownName = new Map([
      ...layer.players.map((p) => [p.playerId, p.name] as const), ...Object.entries(TIERED_ABILITIES.names),
      ...placed.map((p) => [p.playerId, featuredName.get(p.featuredId)!] as const),
    ]);
    expect([...shownName].filter(([, name]) => name === "Julian Penwright").map(([playerId]) => playerId)).toEqual(["p465"]);
    expect(view.players.map((p) => p.name)).toEqual(view.players.map((p) => shownName.get(p.playerId)));
    // A star or a named cricketer is not the listed player whose place they took. The club has one of each.
    const own = placed.filter((p) => view.players.some((x) => x.playerId === p.playerId)).map((p) => p.playerId);
    expect(own).toContain("p465");
    expect(own.filter((x) => cast.some((c) => c.featuredId === placed.find((p) => p.playerId === x)!.featuredId))).toHaveLength(1);
    for (const playerId of own) {
      expect(view.nameLayer!.players.map((p) => p.playerId)).not.toContain(playerId);
      expect((await runtime.player(playerId, () => {})).listed).toBeFalsy();
    }
    const prepared = await runtime.prepareMatch(view.userMatch!.suggested);
    if ("abandoned" in prepared) throw new Error("the fixture was washed out");
    const inMatch = (prepared.launch as unknown as { selections: { playerIds: string[] }[] }).selections.flatMap((s) => s.playerIds);
    expect(inMatch).toHaveLength(22);
    for (const playerId of inMatch) expect(prepared.displayNames!.ids[playerId]).toBe(shownName.get(playerId));
  }, 300_000);

  it("without them, starts with the invented names and no star player", async () => {
    const view = await runtime.create("team-03");
    expect(view.players.map((p) => p.name)).toEqual(view.players.map((p) => generated.get(p.playerId)));
    expect(view.nameLayer).toBeNull();
    expect(await runtime.prepareMatch(view.userMatch!.suggested)).toMatchObject({ displayNames: null });
  }, 300_000);
});

describe("the match worker's own text", () => {
  it("names players by the id-keyed names it was given, for that match only", () => {
    const eight = new Uint8Array(read("packages/data/worlds/fictional-eight-01.json"));
    const eightWorld = JSON.parse(Buffer.from(eight).toString("utf8")) as WorldPack;
    const selection = (index: number) => {
      const team = eightWorld.teams[index]!;
      const squad = team.squadIds.map((id) => eightWorld.players.find((p) => p.playerId === id)!);
      const keeper = squad.find((p) => p.role === "KEEPER")!;
      const bowlers = squad.filter((p) => p !== keeper && p.bowlingStyle !== null).slice(0, 5);
      const batters = squad.filter((p) => p !== keeper && !bowlers.includes(p)).slice(0, 5);
      return { teamId: team.teamId, playerIds: [...batters, keeper, ...bowlers].map((p) => p.playerId), captainId: batters[0]!.playerId, keeperId: keeper.playerId };
    };
    const sides = [selection(0), selection(1)] as const;
    const ids = sides.flatMap((s) => s.playerIds);
    const given = Object.fromEntries(ids.map((id) => [id, `Shown ${id}`]));
    const namesOf = (forGame: string) => {
      const controller = createMatchController(
        eight, JSON.parse(read("packages/data/worlds/fictional-eight-01.manifest.json").toString("utf8")), () => "ab".repeat(16),
        () => ({ gameId: "game-names-v2", matchId: "match-names-v2" }), { shownNames: (gameId) => (gameId === forGame ? given : null) },
      );
      const reply = controller.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20", selections: [...sides], groundId: eightWorld.grounds[0]!.groundId });
      expect(reply.error).toBeFalsy();
      return reply.view!.names;
    };
    expect(((shown) => ids.map((id) => shown[id]))(namesOf("game-names-v2"))).toEqual(ids.map((id) => given[id]));
    expect(((shown) => ids.map((id) => shown[id]))(namesOf("another-game"))).toEqual(ids.map((id) => eightWorld.players.find((p) => p.playerId === id)!.name));
  });
});
