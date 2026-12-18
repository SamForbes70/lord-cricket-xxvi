/**
 * Player Editor stage E2a (docs/pavilion/editor/STAGE_E2A_BUILD.md): `LC_PLAYER_EDIT_SET_V1` bounds in each mode
 * (owner items 174 and 175: Realism ratings 10 to 95 with the design's other Realism limits; Unrestricted 0 to 100;
 * Name Correction names and identity text only), restore, identifier stability, the contract in Zod and in its
 * generated JSON Schema (strict AJV 2020-12), tamper refusal and the store's backups. No engine path is touched here;
 * the exhibition determinism check is in player-edit-exhibition.test.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { canonicalJson, FormatSkillsSchema, PlayerEditSetV1Schema, WorldPackSchema, type PlayerEditSetV1, type WorldPack } from "@lcxxvi/contracts";
import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import {
  applyPlayerEditSet, checkPlayerEditSet, clonePlayerIntoSquad, createdPlayerEditId, createStateHasher, isPlayerEditSetEmpty, newPlayerEditSet,
  PLAYER_EDIT_FORMATS, PLAYER_EDIT_RULES, PLAYER_EDIT_SKILL_KEYS, playerEditDerived, playerEditSetCore, removeCreatedPlayer, requiredPlayerEditMode,
  restorePlayerEditAll, restorePlayerEditFields, scaleSkillGroup, sealPlayerEditSet, setPlayerEditField, setPlayerEditIdentity, setPlayerEditMode,
  verifyPlayerEditSet, type PlayerEditPath,
} from "@lcxxvi/simulation";
import { MemoryPlayerEditSetKv, PLAYER_EDIT_SET_BACKUPS_KEPT, PlayerEditSetStore, validateStoredPlayerEditSet } from "@lcxxvi/persistence";

const base: WorldPack = WorldPackSchema.parse(JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.json", "utf8")));
const hasher = createStateHasher();
const AT = "2026-12-18T00:00:00.000Z";
const LATER = "2026-12-18T01:00:00.000Z";
const BATTER = "p035"; // the BATTER with the lowest T20 total in the eight-team world (596)
const KEEPER = "p001";

const ajv = new Ajv2020.default({ strict: true, allErrors: true });
addFormats.default(ajv);
const jsonSchema = ajv.compile(JSON.parse(readFileSync("packages/contracts/schemas/PlayerEditSetV1Schema.json", "utf8")));

function fresh(mode: PlayerEditSetV1["mode"] = "REALISM", editSetId = "es-0123456789abcdef"): PlayerEditSetV1 {
  return newPlayerEditSet({ editSetId, label: "Unit test set", base, baseWorldCanonicalSha256: FROZEN_WORLD_PINS.worldCanonicalSha256, mode, now: AT });
}
const set1 = (set: PlayerEditSetV1, id: string, path: PlayerEditPath, value: string | number | null) => setPlayerEditField(set, base, id, path, value, LATER);
/** The same rating in all three formats, so the Realism cross-format spread is never what refuses it. */
function rating(set: PlayerEditSetV1, id: string, key: string, value: number): PlayerEditSetV1 {
  let next = set;
  for (const format of PLAYER_EDIT_FORMATS) next = set1(next, id, `skills.${format}.${key}` as PlayerEditPath, value);
  return next;
}
const errorsOf = (set: PlayerEditSetV1, mode = set.mode) => checkPlayerEditSet(base, set, mode).errors;
const fieldsOf = (set: PlayerEditSetV1, mode = set.mode) => errorsOf(set, mode).map(issue => `${issue.playerId} ${issue.field}`);

describe("LC_PLAYER_EDIT_SET_V1: the shipped world and an empty set", () => {
  it("an empty set is the base world exactly, and every shipped player passes Realism", () => {
    const set = fresh();
    expect(isPlayerEditSetEmpty(set)).toBe(true);
    expect(hasher.hash(applyPlayerEditSet(base, set))).toBe(FROZEN_WORLD_PINS.worldCanonicalSha256);
    expect(canonicalJson(applyPlayerEditSet(base, set))).toBe(canonicalJson(base));
    expect(errorsOf(set, "REALISM")).toEqual([]);
    expect(errorsOf(set, "UNRESTRICTED")).toEqual([]);
    expect(requiredPlayerEditMode(base, set)).toBe("NAME_CORRECTION");
  });
  it("a set for another base world is refused", () => {
    expect(() => newPlayerEditSet({ editSetId: "es-0123456789abcdef", label: "x", base, baseWorldCanonicalSha256: "0".repeat(64), mode: "REALISM", now: AT })).toThrow("PLAYER_EDIT_BASE_HASH_MISMATCH");
    const other = sealPlayerEditSet({ ...playerEditSetCore(fresh()), baseWorldCanonicalSha256: "1".repeat(64) });
    expect(fieldsOf(other)).toContain("world base");
  });
});

describe("Realism bounds (owner item 174: 10 to 95; the design's other limits as proposed)", () => {
  for (const format of PLAYER_EDIT_FORMATS) {
    for (const key of PLAYER_EDIT_SKILL_KEYS) {
      it(`${format} ${key}: 10 and 95 accepted, 9 and 96 refused`, () => {
        const path = `skills.${format}.${key}`;
        // Other formats sit at the edge value too, so the 37-point spread never decides it.
        const at = (value: number) => {
          let set = fresh();
          for (const other of PLAYER_EDIT_FORMATS) set = set1(set, BATTER, `skills.${other}.${key}` as PlayerEditPath, other === format ? value : Math.min(95, Math.max(10, value)));
          return set;
        };
        expect(errorsOf(at(10))).toEqual([]);
        expect(errorsOf(at(95))).toEqual([]);
        expect(fieldsOf(at(9))).toContain(`${BATTER} ${path}`);
        expect(fieldsOf(at(96))).toContain(`${BATTER} ${path}`);
      });
    }
  }
  it("a rating's three formats within 37: 37 accepted, 38 refused", () => {
    const spread = (gap: number) => set1(set1(set1(fresh(), BATTER, "skills.T20.power", 40), BATTER, "skills.ODI.power", 40), BATTER, "skills.RED_BALL.power", 40 + gap);
    expect(errorsOf(spread(37))).toEqual([]);
    expect(fieldsOf(spread(38))).toContain(`${BATTER} skills.power`);
  });
  it("the T20 total: 810 accepted, 811 refused", () => {
    const total = (target: number) => {
      let set = fresh();
      let sum = PLAYER_EDIT_SKILL_KEYS.reduce((acc, key) => acc + base.players.find(p => p.playerId === BATTER)!.skills.T20![key], 0);
      for (const key of PLAYER_EDIT_SKILL_KEYS) {
        if (sum === target) break;
        const current = applyPlayerEditSet(base, set).players.find(p => p.playerId === BATTER)!.skills.T20![key];
        const value = Math.min(95, current + (target - sum));
        set = rating(set, BATTER, key, value);
        sum += value - current;
      }
      expect(sum).toBe(target);
      return set;
    };
    expect(errorsOf(total(810))).toEqual([]);
    expect(fieldsOf(total(811))).toContain(`${BATTER} skills.T20`);
  });
  it("a keeper's T20 keeping: 55 accepted, 54 refused", () => {
    expect(errorsOf(rating(fresh(), KEEPER, "keeping", 55))).toEqual([]);
    expect(fieldsOf(rating(fresh(), KEEPER, "keeping", 54))).toContain(`${KEEPER} skills.T20.keeping`);
    expect(errorsOf(rating(fresh(), KEEPER, "keeping", 54), "UNRESTRICTED")).toEqual([]);
  });
  it("an edited birth date: ages 17 and 39 accepted, 16 and 40 refused (against 2027)", () => {
    expect(errorsOf(set1(fresh(), BATTER, "birthDate", "2010-06-01"))).toEqual([]);
    expect(errorsOf(set1(fresh(), BATTER, "birthDate", "1988-06-01"))).toEqual([]);
    expect(fieldsOf(set1(fresh(), BATTER, "birthDate", "2011-06-01"))).toContain(`${BATTER} birthDate`);
    expect(fieldsOf(set1(fresh(), BATTER, "birthDate", "1987-06-01"))).toContain(`${BATTER} birthDate`);
  });
  it("shot directions: 200 and 1000 accepted, 199 refused, 1001 refused by the schema", () => {
    expect(errorsOf(set1(fresh(), BATTER, "shotSectorWeights.0", 200))).toEqual([]);
    expect(errorsOf(set1(fresh(), BATTER, "shotSectorWeights.0", 1000))).toEqual([]);
    expect(fieldsOf(set1(fresh(), BATTER, "shotSectorWeights.0", 199))).toContain(`${BATTER} shotSectorWeights.0`);
    expect(() => set1(fresh(), BATTER, "shotSectorWeights.0", 1001)).toThrow();
  });
  it("role and style stay coherent in every mode", () => {
    for (const mode of ["REALISM", "UNRESTRICTED"] as const) {
      expect(fieldsOf(set1(fresh(mode), BATTER, "role", "BOWLER"))).toContain(`${BATTER} bowlingStyle`);
      expect(fieldsOf(set1(fresh(mode), BATTER, "bowlingStyle", "OFF_SPIN"))).toContain(`${BATTER} bowlingStyle`);
      expect(errorsOf(set1(set1(fresh(mode), BATTER, "role", "BOWLER"), BATTER, "bowlingStyle", "OFF_SPIN"))).toEqual([]);
    }
  });
  it("squad rules: both bowling arms are a Realism rule and an Unrestricted warning", () => {
    const set = set1(set1(fresh(), "p005", "bowlHand", "R"), "p009", "bowlHand", "R");
    expect(fieldsOf(set)).toContain("team-01 squad");
    const unrestricted = checkPlayerEditSet(base, set, "UNRESTRICTED");
    expect(unrestricted.errors).toEqual([]);
    expect(unrestricted.issues.some(issue => issue.severity === "warning" && issue.field === "squad")).toBe(true);
    expect(fieldsOf(set1(fresh(), "p001", "role", "BATTER"))).toContain("team-01 squad");
  });
});

describe("Unrestricted bounds: 0 to 100", () => {
  for (const format of PLAYER_EDIT_FORMATS) {
    for (const key of PLAYER_EDIT_SKILL_KEYS) {
      it(`${format} ${key}: 0 and 100 accepted, 101 refused by the schema; needs Unrestricted above 95`, () => {
        const path = `skills.${format}.${key}` as PlayerEditPath;
        const low = set1(fresh("UNRESTRICTED"), BATTER, path, 0);
        const high = set1(fresh("UNRESTRICTED"), BATTER, path, 100);
        expect(errorsOf(low)).toEqual([]);
        expect(errorsOf(high)).toEqual([]);
        expect(requiredPlayerEditMode(base, high)).toBe("UNRESTRICTED");
        expect(fieldsOf(high, "REALISM")).toContain(`${BATTER} ${path}`);
        expect(checkPlayerEditSet(base, high).issues.some(issue => issue.severity === "warning" && issue.field === "skills")).toBe(true);
        expect(() => set1(fresh("UNRESTRICTED"), BATTER, path, 101)).toThrow();
      });
    }
  }
  it("shot directions: 0 accepted, all eight at 0 refused", () => {
    expect(errorsOf(set1(fresh("UNRESTRICTED"), BATTER, "shotSectorWeights.3", 0))).toEqual([]);
    let all = fresh("UNRESTRICTED");
    for (let index = 0; index < 8; index += 1) all = set1(all, BATTER, `shotSectorWeights.${index}` as PlayerEditPath, 0);
    expect(errorsOf(all).map(issue => issue.message).join(" ")).toMatch(/shot|sector/i);
  });
  it("the proportional overall slider keeps proportions and stores the ratings", () => {
    const skills = base.players.find(p => p.playerId === BATTER)!.skills.T20!;
    const keys = ["timing", "power", "defence", "rotation"] as const;
    const scaled = scaleSkillGroup(skills, keys, 360);
    expect(Math.abs(keys.reduce((sum, key) => sum + scaled[key], 0) - 360)).toBeLessThanOrEqual(2);
    expect(scaled.control).toBe(skills.control);
    expect(FormatSkillsSchema.parse(scaleSkillGroup(skills, keys, 1000))).toBeTruthy();
  });
});

describe("Name Correction: identity only", () => {
  it("names and identity text are accepted; any rating, role or created player is refused", () => {
    const named = setPlayerEditIdentity(set1(fresh("NAME_CORRECTION"), BATTER, "name", "Wally Wall"), BATTER, "nickname", "The Wall", LATER);
    expect(errorsOf(named)).toEqual([]);
    expect(requiredPlayerEditMode(base, named)).toBe("NAME_CORRECTION");
    expect(fieldsOf(set1(fresh("NAME_CORRECTION"), BATTER, "skills.T20.defence", 90))).toContain(`${BATTER} override`);
    expect(fieldsOf(set1(fresh("NAME_CORRECTION"), BATTER, "role", "KEEPER"))).toContain(`${BATTER} override`);
    expect(fieldsOf(clonePlayerIntoSquad(fresh("NAME_CORRECTION"), base, BATTER, "p036", LATER))).toContain("world created");
  });
  it("names: 80 characters accepted; spaces around, control characters and 81 characters refused", () => {
    expect(errorsOf(set1(fresh("NAME_CORRECTION"), BATTER, "name", "x".repeat(80)))).toEqual([]);
    expect(fieldsOf(set1(fresh("NAME_CORRECTION"), BATTER, "name", " Padded"))).toContain(`${BATTER} name`);
    expect(fieldsOf(set1(fresh("NAME_CORRECTION"), BATTER, "name", "Bell\u0007"))).toContain(`${BATTER} name`);
    expect(() => set1(fresh("NAME_CORRECTION"), BATTER, "name", "x".repeat(81))).toThrow();
  });
  it("identity text bounds come from the schema", () => {
    const at = (field: "heightCm" | "weightKg" | "shirtNumber" | "firstName", value: string | number) => setPlayerEditIdentity(fresh(), BATTER, field, value, LATER);
    for (const [field, ok, bad] of [["heightCm", [120, 230], [119, 231]], ["weightKg", [35, 180], [34, 181]], ["shirtNumber", [0, 999], [-1, 1000]], ["firstName", ["A", "x".repeat(40)], ["x".repeat(41)]]] as const) {
      for (const value of ok) expect(errorsOf(at(field, value))).toEqual([]);
      for (const value of bad) expect(() => at(field, value)).toThrow();
    }
    expect(isPlayerEditSetEmpty(at("heightCm", 180))).toBe(true);
  });
});

describe("restore", () => {
  const edited = () => {
    let set = rating(fresh(), BATTER, "defence", 90);
    set = set1(set, BATTER, "skills.T20.power", 80);
    set = set1(set, BATTER, "name", "Edited Batter");
    set = set1(set, "p036", "skills.ODI.timing", 70);
    return set;
  };
  it("restoring a field to its base value removes the override key", () => {
    const original = base.players.find(p => p.playerId === BATTER)!.skills.T20!.power;
    const set = set1(edited(), BATTER, "skills.T20.power", original);
    expect(set.overrides.find(o => o.playerId === BATTER)!.skills!.T20).toEqual({ defence: 90 });
  });
  it("selected attributes, one player and everything restore the base values exactly", () => {
    const selected = restorePlayerEditFields(edited(), base, BATTER, ["skills.T20.defence", "skills.ODI.defence", "skills.RED_BALL.defence"], LATER);
    const after = applyPlayerEditSet(base, selected).players.find(p => p.playerId === BATTER)!;
    const before = base.players.find(p => p.playerId === BATTER)!;
    expect(after.skills.T20!.defence).toBe(before.skills.T20!.defence);
    expect(after.name).toBe("Edited Batter");
    const onePlayer = restorePlayerEditFields(edited(), base, BATTER, null, LATER);
    expect(canonicalJson(applyPlayerEditSet(base, onePlayer).players.find(p => p.playerId === BATTER))).toBe(canonicalJson(before));
    expect(onePlayer.overrides.map(o => o.playerId)).toEqual(["p036"]);
    const all = restorePlayerEditAll(clonePlayerIntoSquad(edited(), base, BATTER, "p036", LATER), LATER);
    expect(hasher.hash(applyPlayerEditSet(base, all))).toBe(FROZEN_WORLD_PINS.worldCanonicalSha256);
    expect(all.history.length).toBeGreaterThan(edited().history.length);
  });
});

describe("identifiers", () => {
  it("a created player's id depends only on the set id and creation number, never on name or team", () => {
    const one = clonePlayerIntoSquad(fresh(), base, BATTER, "p036", LATER);
    const created = one.created[0]!;
    expect(created.player.playerId).toBe(createdPlayerEditId("es-0123456789abcdef", 1));
    expect(created.player.playerId).toMatch(/^ed-[a-f0-9]{12}$/);
    const renamed = set1(one, created.player.playerId, "name", "Someone Else");
    expect(renamed.created[0]!.player.playerId).toBe(created.player.playerId);
    expect(clonePlayerIntoSquad(fresh(), base, "p012", "p100", LATER).created[0]!.player.playerId).toBe(created.player.playerId);
    expect(clonePlayerIntoSquad(fresh("REALISM", "es-fedcba9876543210"), base, BATTER, "p036", LATER).created[0]!.player.playerId).not.toBe(created.player.playerId);
  });
  it("a created player takes the replaced player's squad place; removing him puts the player back; ids are never reused", () => {
    const one = clonePlayerIntoSquad(fresh(), base, BATTER, "p036", LATER);
    const id = one.created[0]!.player.playerId;
    const world = applyPlayerEditSet(base, one);
    const team = world.teams.find(t => t.squadIds.includes(id))!;
    expect(team.squadIds).toHaveLength(20);
    expect(team.squadIds).not.toContain("p036");
    expect(world.players.some(p => p.playerId === "p036")).toBe(false);
    expect(errorsOf(one)).toEqual([]);
    const removed = removeCreatedPlayer(one, id, LATER);
    expect(hasher.hash(applyPlayerEditSet(base, removed))).toBe(FROZEN_WORLD_PINS.worldCanonicalSha256);
    const again = clonePlayerIntoSquad(removed, base, BATTER, "p036", LATER);
    expect(again.created[0]!.player.playerId).toBe(createdPlayerEditId("es-0123456789abcdef", 2));
    expect(again.created[0]!.player.playerId).not.toBe(id);
  });
  it("renaming a shipped player keeps his id, team and every other field", () => {
    const world = applyPlayerEditSet(base, set1(fresh("NAME_CORRECTION"), BATTER, "name", "New Name"));
    const before = base.players.find(p => p.playerId === BATTER)!;
    expect({ ...world.players.find(p => p.playerId === BATTER)!, name: before.name }).toEqual(before);
    expect(world.teams.map(t => t.squadIds)).toEqual(base.teams.map(t => t.squadIds));
  });
  it("a forged created id is refused", () => {
    const one = clonePlayerIntoSquad(fresh(), base, BATTER, "p036", LATER);
    const core = playerEditSetCore(one);
    core.created[0]!.ordinal = 1;
    core.created[0]!.player.playerId = "ed-000000000000";
    expect(fieldsOf(sealPlayerEditSet(core))).toContain("ed-000000000000 playerId");
  });
});

describe("derived overall numbers (read-only)", () => {
  it("shows the role rating and the selection sums with their own formulas", () => {
    const player = base.players.find(p => p.playerId === BATTER)!;
    const derived = playerEditDerived(player);
    const s = player.skills.T20!;
    expect(derived.selection.T20.batting).toBe(s.timing + s.power + s.defence + s.rotation);
    expect(derived.selection.T20.bowling).toBe(s.control + s.movement + s.variation);
    expect(derived.roleRating).toBe(Math.round(derived.summary.batting * 0.8 + derived.summary.fielding * 0.2));
  });
});

describe("contract: Zod, generated JSON Schema and tamper refusal", () => {
  const full = () => {
    let set = rating(fresh(), BATTER, "defence", 90);
    set = setPlayerEditIdentity(set, BATTER, "surname", "Wall", LATER);
    return clonePlayerIntoSquad(set, base, BATTER, "p036", LATER);
  };
  it("a sealed set round-trips through JSON, Zod, AJV, verification and the store check", async () => {
    const set = full();
    const round = JSON.parse(JSON.stringify(set));
    expect(PlayerEditSetV1Schema.parse(round)).toEqual(set);
    expect(jsonSchema(round)).toBe(true);
    expect(verifyPlayerEditSet(round, base).set).toEqual(set);
    expect(await validateStoredPlayerEditSet(round)).toEqual(set);
  });
  it("a tampered value, an unknown key, a bad id and a 101 rating are refused", async () => {
    const tampered = structuredClone(full());
    tampered.overrides[0]!.skills!.T20!.defence = 91;
    expect(() => verifyPlayerEditSet(tampered, base)).toThrow("PLAYER_EDIT_SET_SEAL_MISMATCH");
    await expect(validateStoredPlayerEditSet(tampered)).rejects.toThrow("PLAYER_EDIT_SET_SEAL_MISMATCH");
    for (const breaker of [
      (set: PlayerEditSetV1) => Object.assign(set, { extra: true }),
      (set: PlayerEditSetV1) => Object.assign(set, { editSetId: "es-NOTHEX" }),
      (set: PlayerEditSetV1) => { set.overrides[0]!.skills!.T20!.defence = 101; },
      (set: PlayerEditSetV1) => Object.assign(set, { editSetVersion: "LC_PLAYER_EDIT_SET_V2" }),
      (set: PlayerEditSetV1) => { set.created[0]!.player.playerId = "p999"; },
    ]) {
      const broken = structuredClone(full());
      breaker(broken);
      expect(PlayerEditSetV1Schema.safeParse(broken).success).toBe(false);
      expect(jsonSchema(broken)).toBe(false);
    }
  });
  it("a set saved outside its declared mode is refused on verification", () => {
    const realismWithHundred = sealPlayerEditSet({ ...playerEditSetCore(set1(fresh("UNRESTRICTED"), BATTER, "skills.T20.power", 100)), mode: "REALISM" });
    expect(() => verifyPlayerEditSet(realismWithHundred, base)).toThrow("PLAYER_EDIT_SET_INVALID");
    expect(verifyPlayerEditSet(setPlayerEditMode(realismWithHundred, "UNRESTRICTED", LATER), base).set.mode).toBe("UNRESTRICTED");
  });
});

describe("the store: settings rows, five backups, damaged rows reported", () => {
  it("saves, lists, keeps the newest five earlier versions and removes", async () => {
    const kv = new MemoryPlayerEditSetKv();
    const store = new PlayerEditSetStore(kv);
    let set = fresh();
    await store.put(set);
    for (let value = 60; value < 68; value += 1) {
      set = setPlayerEditField(set, base, BATTER, "skills.T20.defence", value, `2026-12-18T02:${String(value - 50).padStart(2, "0")}:00.000Z`);
      await store.put(set);
    }
    expect((await store.get(set.editSetId))!.editSetSha256).toBe(set.editSetSha256);
    const backups = await store.backups(set.editSetId);
    expect(backups).toHaveLength(PLAYER_EDIT_SET_BACKUPS_KEPT);
    expect(backups[0]!.overrides[0]!.skills!.T20!.defence).toBe(66);
    expect((await store.list()).sets.map(s => s.editSetId)).toEqual([set.editSetId]);
    kv.rows.set("player-edit-set:v1:es-ffffffffffffffff", { editSetVersion: "LC_PLAYER_EDIT_SET_V1" });
    expect((await store.list()).damaged.map(d => d.key)).toEqual(["player-edit-set:v1:es-ffffffffffffffff"]);
    await store.remove(set.editSetId);
    expect(await store.get(set.editSetId)).toBeNull();
    expect(await store.backups(set.editSetId)).toEqual([]);
  });
});
