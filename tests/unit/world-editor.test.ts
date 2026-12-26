/**
 * Plan step 10, stage 10C (docs/pavilion/step10/STAGE10C_WORLD_EDITOR_EXHIBITIONS.md; the format is stage 10A's, owner
 * items 182 and 190 to 197): authoring `LC_WORLD_EDIT_SET_V1`, its settings rows, and what a saved set means for an
 * exhibition (the original world, a names and colours copy, or an imported roster; tier swaps never reach one).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, StagedRosterPackSchema, WorldPackSchema, type WorldPack } from "@lcxxvi/contracts";
import { WORLD_EDIT_MAX_HISTORY, type WorldEditSetV1 } from "@lcxxvi/contracts/tiered";
import { MemoryPlayerEditSetKv, PlayerEditSetStore, WORLD_EDIT_SET_KEY_PREFIX } from "@lcxxvi/persistence";
import { WorldEditSetStore } from "@lcxxvi/persistence/world-edit";
import { newPlayerEditSet, prepareRosterMatch, setPlayerEditField } from "@lcxxvi/simulation";
import {
  applyWorldEditSet, checkWorldEditSet, fitWorldEditSet, newWorldEditSet, sealWorldEditSet, setWorldEditClub, setWorldEditGround, setWorldEditLabel, setWorldEditMode, setWorldEditPlayers,
  setWorldEditTierSwap, verifyTieredWorldBytes, verifyWorldEditSet, worldEditSetCore,
} from "@lcxxvi/simulation/tiered";
import { stageWorldEditSetForExhibition } from "../../apps/web/src/world/world-edit-staging.js";

const read = (path: string) => readFileSync(new URL(`../../packages/data/worlds/${path}`, import.meta.url));
const { world: tiers, nationPack } = verifyTieredWorldBytes(new Uint8Array(read("fictional-tiers-24-01.json")), JSON.parse(read("fictional-tiers-24-01.manifest.json").toString("utf8")), new Uint8Array(read("fictional-nations-08-01.json")));
const eight: WorldPack = WorldPackSchema.parse(JSON.parse(read("fictional-eight-01.json").toString("utf8")));
const at = (second: number) => new Date(Date.UTC(2026, 11, 24, 0, 0, second)).toISOString();
const fresh = (base: WorldPack, mode: "NAME_CORRECTION" | "REALISM" | "UNRESTRICTED" = "REALISM") => newWorldEditSet({ worldEditSetId: "ws-00000000000010c0", label: "Unit world", base, mode, now: at(0) });
const errors = (set: WorldEditSetV1, base = tiers) => checkWorldEditSet(base, set, base === tiers ? nationPack : null).errors.map((issue) => `${issue.code} ${issue.targetId}`);
const playersOf = (base: WorldPack, edit = true) => {
  const set = newPlayerEditSet({ editSetId: "es-00000000000010c1", label: "Unit players", base, baseWorldCanonicalSha256: fresh(base).baseWorldCanonicalSha256, mode: "REALISM", now: at(0) });
  return edit ? setPlayerEditField(set, base, "p001", "skills.T20.defence", 75, at(1)) : set;
};

describe("authoring a world edit set", () => {
  it("a new set is empty, sealed and the base world, over either base and in every mode", () => {
    for (const base of [eight, tiers]) for (const mode of ["NAME_CORRECTION", "REALISM", "UNRESTRICTED"] as const) {
      const set = fresh(base, mode);
      expect(set).toMatchObject({ origin: "EDITOR", mode, clubs: [], grounds: [], tierSwaps: [], players: { mode: "NAME_CORRECTION", overrides: [] } });
      expect(canonicalJson(verifyWorldEditSet(set, base, base === tiers ? nationPack : null).world)).toBe(canonicalJson(base));
    }
  });

  it("keeps only real changes, one sorted entry a club or ground, and never writes the base", () => {
    const before = canonicalJson(tiers);
    let set = setWorldEditClub(fresh(tiers), tiers, "team-09", { name: "Brindle Harbour" }, at(1));
    set = setWorldEditClub(set, tiers, "team-02", { colours: ["#123abc", "#FFFFFF"] }, at(2));
    set = setWorldEditGround(set, tiers, "ground-02", { name: "Copper Oval", turnBp: 7000 }, at(3));
    expect(set.clubs).toEqual([{ teamId: "team-02", colours: ["#123ABC", "#FFFFFF"] }, { teamId: "team-09", name: "Brindle Harbour" }]);
    expect(set.grounds).toEqual([{ groundId: "ground-02", name: "Copper Oval", pitchPrior: { turnBp: 7000 } }]);
    expect(set.history.map((entry) => [entry.seq, entry.targetId, entry.path, entry.after])).toEqual([
      [1, "team-09", "name", "Brindle Harbour"], [2, "team-02", "colours.0", "#123ABC"], [3, "team-02", "colours.1", "#FFFFFF"], [4, "ground-02", "name", "Copper Oval"], [5, "ground-02", "pitchPrior.turnBp", 7000],
    ]);
    expect(errors(set)).toEqual([]);
    const ground = tiers.grounds.find((g) => g.groundId === "ground-02")!;
    const team = tiers.teams.find((t) => t.teamId === "team-02")!;
    set = setWorldEditGround(set, tiers, "ground-02", { name: ground.name, turnBp: ground.pitchPrior.turnBp }, at(60));
    set = setWorldEditClub(set, tiers, "team-02", { colours: [team.colours[0]!, team.colours[1]!] }, at(61));
    expect([set.grounds, set.clubs.map((club) => club.teamId)]).toEqual([[], ["team-09"]]);
    expect(canonicalJson(tiers)).toBe(before);
    expect(() => setWorldEditClub(set, tiers, "team-99", { name: "Nobody" }, at(62))).toThrow(/WORLD_EDIT_UNKNOWN_TEAM/);
    expect(() => setWorldEditGround(set, tiers, "ground-99", { name: "Nowhere" }, at(62))).toThrow(/WORLD_EDIT_UNKNOWN_GROUND/);
  });

  it("joins quick changes to one field in the log, and drops the oldest entries at the limits", () => {
    let set = setWorldEditClub(fresh(tiers), tiers, "team-01", { name: "A" }, at(1));
    set = setWorldEditClub(set, tiers, "team-01", { name: "Ab" }, at(2));
    expect(set.history).toEqual([{ seq: 1, at: at(2), targetId: "team-01", path: "name", before: "Aster Harbour", after: "Ab" }]);
    set = setWorldEditClub(set, tiers, "team-01", { name: "Abc" }, at(120));
    expect(set.history.map((entry) => entry.after)).toEqual(["Ab", "Abc"]);
    const filled = sealWorldEditSet({ ...worldEditSetCore(set), history: Array.from({ length: WORLD_EDIT_MAX_HISTORY }, (_, i) => ({ seq: i + 1, at: at(3), targetId: "team-02", path: "name", before: "x".repeat(80), after: "y".repeat(80) })) });
    const next = setWorldEditClub(filled, tiers, "team-01", { name: "Abcd" }, at(300));
    expect([next.history.length, next.history[0]!.seq, next.history.at(-1)!.seq]).toEqual([WORLD_EDIT_MAX_HISTORY, 2, WORLD_EDIT_MAX_HISTORY + 1]);
    const fitted = fitWorldEditSet(next, 100_000);
    expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(100_000);
    expect(fitted.history.at(-1)).toEqual(next.history.at(-1));
    expect(fitted.clubs).toEqual(next.clubs);
    // A name of 80 characters outside the basic plane is allowed; the log's own 80-unit limit does not refuse it.
    expect(errors(setWorldEditClub(set, tiers, "team-03", { name: "\u{1F3CF}".repeat(80) }, at(130)))).toEqual([]);
  });

  it("holds one swap a nation, and a change of swap replaces it", () => {
    let set = setWorldEditTierSwap(fresh(tiers), nationPack, "nation-05", ["team-13", "team-05"], at(1));
    expect(set.tierSwaps).toEqual([{ teamIdA: "team-05", teamIdB: "team-13" }]);
    set = setWorldEditTierSwap(set, nationPack, "nation-01", ["team-11", "team-20"], at(2));
    set = setWorldEditTierSwap(set, nationPack, "nation-05", ["team-13", "team-17"], at(3));
    expect(set.tierSwaps).toEqual([{ teamIdA: "team-11", teamIdB: "team-20" }, { teamIdA: "team-13", teamIdB: "team-17" }]);
    expect(errors(set)).toEqual([]);
    expect(() => setWorldEditTierSwap(set, nationPack, "nation-05", ["team-13", "team-11"], at(4))).toThrow(/WORLD_EDIT_SWAP_NATION/);
    expect(setWorldEditTierSwap(set, nationPack, "nation-05", null, at(5)).tierSwaps).toHaveLength(1);
  });

  it("carries a player edit set byte for byte, and takes it out again", () => {
    const players = playersOf(tiers);
    const set = setWorldEditPlayers(fresh(tiers), players, at(2));
    expect(canonicalJson(set.players)).toBe(canonicalJson(players));
    expect(errors(set)).toEqual([]);
    expect(errors(setWorldEditMode(set, "NAME_CORRECTION", at(3)))).toContain("R9 world");
    expect(setWorldEditPlayers(set, null, at(4)).players).toEqual({ ...fresh(tiers).players, createdAt: at(0), modifiedAt: at(0) });
    expect(() => setWorldEditPlayers(fresh(tiers), playersOf(eight), at(2))).toThrow(/WORLD_EDIT_PLAYERS_BASE/);
  });

  it("refuses by mode, name and duplicate, naming the club or ground", () => {
    const pitch = setWorldEditGround(fresh(tiers), tiers, "ground-04", { seamBp: 9000 }, at(1));
    expect(errors(pitch)).toContain("R10 ground-04");
    expect(errors(setWorldEditMode(pitch, "NAME_CORRECTION", at(2)))).toContain("R9 ground-04");
    const free = checkWorldEditSet(tiers, setWorldEditMode(pitch, "UNRESTRICTED", at(2)), nationPack);
    expect([free.errors, free.issues.filter((issue) => issue.code === "W1").map((issue) => issue.targetId)]).toEqual([[], ["ground-04"]]);
    expect(errors(setWorldEditClub(fresh(eight), eight, "team-02", { name: "Aster Harbour" }, at(1)), eight)).toEqual(["R7 team-02"]);
    expect(errors(setWorldEditClub(fresh(eight), eight, "team-02", { name: "Copper " }, at(1)), eight)).toEqual(["R6 team-02"]);
    expect(setWorldEditLabel(pitch, "Renamed", at(3)).label).toBe("Renamed");
  });
});

describe("storage: settings rows, five backups, damaged rows reported", () => {
  it("saves, lists, backs up and removes beside player sets without touching them", async () => {
    const kv = new MemoryPlayerEditSetKv();
    const store = new WorldEditSetStore(kv);
    const players = playersOf(eight);
    await new PlayerEditSetStore(kv).put(players);
    let set = fresh(eight);
    await store.put(set);
    for (let i = 1; i <= 7; i += 1) { set = setWorldEditClub(set, eight, "team-01", { name: `Club ${i}` }, at(i)); await store.put(set); }
    expect(await store.get(set.worldEditSetId)).toEqual(set);
    expect((await store.backups(set.worldEditSetId)).map((backup) => backup.clubs[0]!.name)).toEqual(["Club 6", "Club 5", "Club 4", "Club 3", "Club 2"]);
    expect([...kv.rows.keys()].filter((key) => key.startsWith("world-edit-set")).every((key) => /^world-edit-set(-backup)?:v1:ws-00000000000010c0(:[0-9a-f]{64})?$/.test(key))).toBe(true);
    await expect(store.put({ ...set, label: "Tampered" })).rejects.toThrow("WORLD_EDIT_SET_SEAL_MISMATCH");
    await expect(store.put({ ...set, players: { ...set.players, label: "Tampered" } })).rejects.toThrow("WORLD_EDIT_PLAYER_SET_SEAL_MISMATCH");
    kv.rows.set(`${WORLD_EDIT_SET_KEY_PREFIX}ws-ffffffffffffffff`, set);
    const listing = await store.list();
    expect([listing.sets.length, listing.damaged.map((row) => row.key)]).toEqual([1, [`${WORLD_EDIT_SET_KEY_PREFIX}ws-ffffffffffffffff`]]);
    await store.remove(set.worldEditSetId);
    expect([await store.get(set.worldEditSetId), await store.backups(set.worldEditSetId)]).toEqual([null, []]);
    expect((await new PlayerEditSetStore(kv).list()).sets).toEqual([players]);
  });
});

describe("a saved world in an exhibition", () => {
  const named = setWorldEditGround(setWorldEditClub(fresh(eight), eight, "team-01", { name: "Aster Town", colours: ["#000000", "#FFFFFF"] }, at(1)), eight, "ground-01", { name: "Town Oval" }, at(2));

  it("eight-team world: nothing changed is the original; names and colours are a world copy; pitches and ratings a roster", () => {
    expect(stageWorldEditSetForExhibition(fresh(eight), eight, null)).toEqual({ kind: "ORIGINAL" });
    const copy = stageWorldEditSetForExhibition(named, eight, null);
    if (copy.kind !== "WORLD_COPY") throw new Error(copy.kind);
    expect(copy.copy.world.teams[0]).toMatchObject({ name: "Aster Town", colours: ["#000000", "#FFFFFF"] });
    expect(copy.copy.world.grounds[0]!.name).toBe("Town Oval");
    const pitched = stageWorldEditSetForExhibition(setWorldEditGround(named, eight, "ground-01", { turnBp: 7300 }, at(3)), eight, null);
    if (pitched.kind !== "ROSTER") throw new Error(pitched.kind);
    expect(StagedRosterPackSchema.safeParse(pitched.pack).success).toBe(true);
    expect(pitched.pack.priorFields).toEqual([]);
    expect(pitched.pack.world.grounds[0]).toMatchObject({ name: "Town Oval", pitchPrior: { ...eight.grounds[0]!.pitchPrior, turnBp: 7300 } });
    expect(new Set(pitched.pack.world.players.map((player) => player.provenance.kind))).toEqual(new Set(["USER_SUPPLIED"]));
    expect(stageWorldEditSetForExhibition(setWorldEditPlayers(fresh(eight), playersOf(eight), at(2)), eight, null).kind).toBe("ROSTER");
  });

  it("three-tier world: the 24 clubs are a roster, the edited pitch reaches the match, and a tier swap changes nothing", () => {
    const set = setWorldEditGround(setWorldEditClub(fresh(tiers), tiers, "team-13", { name: "Glasswick Town" }, at(1)), tiers, "ground-13", { seamBp: 3600 }, at(2));
    const staged = stageWorldEditSetForExhibition(set, tiers, nationPack);
    const swappedSet = setWorldEditTierSwap(set, nationPack, "nation-05", ["team-05", "team-13"], at(3));
    const swapped = stageWorldEditSetForExhibition(swappedSet, tiers, nationPack);
    if (staged.kind !== "ROSTER" || swapped.kind !== "ROSTER") throw new Error("roster expected");
    expect(staged.pack.world.teams).toHaveLength(24);
    expect(canonicalJson(swapped.pack)).toBe(canonicalJson(staged.pack));
    // The swap is in the set all the same: the effective world a career would use has Glasswick Town in tier 1.
    expect(applyWorldEditSet(tiers, swappedSet).teams.find((team) => team.teamId === "team-05")!.name).toBe("Glasswick Town");
    const eleven = (teamId: string) => {
      const squad = staged.pack.world.teams.find((team) => team.teamId === teamId)!.squadIds.map((id) => staged.pack.world.players.find((player) => player.playerId === id)!);
      const keeper = squad.find((player) => player.role === "KEEPER")!;
      const bowlers = squad.filter((player) => player.bowlingStyle !== null && ["BOWLER", "ALLROUNDER"].includes(player.role)).slice(0, 5);
      const rest = squad.filter((player) => player !== keeper && !bowlers.includes(player)).slice(0, 5);
      const playerIds = [keeper, ...bowlers, ...rest].map((player) => player.playerId);
      return { teamId, playerIds, captainId: playerIds[0]!, keeperId: keeper.playerId };
    };
    const match = prepareRosterMatch(staged.pack, { gameId: "game-10c", matchId: "match-10c", seed: "seed-10c", format: "T20", selection: { groundId: "ground-13", teams: [eleven("team-13"), eleven("team-05")] } });
    expect([match.ground.pitchPrior.seamBp, match.teams[0]!.name]).toEqual([3600, "Glasswick Town"]);
  });

  it("refuses a tampered or invalid set", () => {
    expect(() => stageWorldEditSetForExhibition({ ...named, label: "Changed" }, eight, null)).toThrow(/SEAL_MISMATCH/);
    expect(() => stageWorldEditSetForExhibition(setWorldEditClub(fresh(eight), eight, "team-02", { name: "Aster Harbour" }, at(1)), eight, null)).toThrow(/WORLD_EDIT_SET_INVALID/);
  });
});
