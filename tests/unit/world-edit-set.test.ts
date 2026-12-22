/**
 * Player Editor stage E2b (docs/pavilion/editor/STAGE_E2B_BUILD.md; stage 10A, docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md;
 * owner items 174, 175 and 188 to 197): `LC_WORLD_EDIT_SET_V1` in Zod and in its generated JSON Schema, the seal, the
 * wrap of a player set, `applyWorldEditSet` (player edits first, swaps last), the refusals this stage checks, the
 * season-close ceiling (86 today; 95 or 100 in a career from an edit set; the floor 18 either way), and three-tier
 * careers on world state V19: an unedited one is today's career with a new label, an edited one starts from the
 * effective world on lifecycle V4, saves, loads, refuses a changed set and exports as V20.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { canonicalJson, WorldPackSchema, type FormatSkills, type WorldPack } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_IDENTITY_V3_VERSION, PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V18_VERSION, PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION,
  PERSISTENT_WORLD_STATE_V19_VERSION, PLAYER_LIFECYCLE_MODEL_V2_VERSION, PLAYER_LIFECYCLE_STATE_V4_VERSION, WORLD_EDIT_REALISM_PITCH_RANGE_V1, WorldEditSetV1Schema,
  type PersistentWorldStateV18, type PersistentWorldStateV19, type WorldEditSetV1, type WorldEditSetV1Core,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import {
  advancePlayerLifecycleAtSeasonClose, clonePlayerIntoSquad, createInitialPlayerLifecycleState, createStateHasher, newPlayerEditSet, PLAYER_EDIT_FORMATS,
  PLAYER_EDIT_SKILL_KEYS, setPlayerEditField, setPlayerEditTraits, type PlayerEditPath,
} from "@lcxxvi/simulation";
import {
  advanceTieredCareerAtRollover, createInitialTieredEconomyState, createInitialTieredLifecycleState, fictionalLifecycleModelV2, tieredWorldIdentity, type TieredTiers,
  applyWorldEditSet, checkWorldEditSet, createNewTieredWorldState, lifecycleIdentityOf, migrateTieredWorldStateV18ToV19, playTieredWorldToNextMatchDaySteps,
  sealWorldEditSet, verifyTieredWorldBytes, verifyWorldEditCareer, verifyWorldEditSet, worldEditDevelopmentLine, worldEditDevelopmentNote, worldEditSeasonCloseCeiling,
  worldEditSetCore, wrapPlayerEditSet,
  type TieredCareerSaveState,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";
import { TRAIT_NAMES, TRAIT_WORDS } from "../../apps/web/src/tiered/tiered-traits-view.js";
import { EDITOR_TRAIT_NAMES, EDITOR_TRAIT_WORDS } from "../../apps/web/src/editor/editor-fields.js";
import { describeTieredProblem } from "../../apps/web/src/tiered/tiered-problem.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const eight: WorldPack = WorldPackSchema.parse(JSON.parse(read("packages/data/worlds/fictional-eight-01.json").toString("utf8")));
const hasher = createStateHasher();
const AT = "2026-12-18T00:00:00.000Z";
const LATER = "2026-12-18T01:00:00.000Z";
const ajv = new Ajv2020.default({ strict: true, allErrors: true });
addFormats.default(ajv);
const jsonSchema = ajv.compile(JSON.parse(read("packages/contracts/schemas/WorldEditSetV1Schema.json").toString("utf8")));

const players = (mode: "NAME_CORRECTION" | "REALISM" | "UNRESTRICTED" = "REALISM") =>
  newPlayerEditSet({ editSetId: "es-00000000000e2b01", label: "E2b unit set", base: world, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, mode, now: AT });
/** The same rating in all three formats. */
function rating(set: ReturnType<typeof players>, id: string, key: string, value: number) {
  let next = set;
  for (const format of PLAYER_EDIT_FORMATS) next = setPlayerEditField(next, world, id, `skills.${format}.${key}` as PlayerEditPath, value, LATER);
  return next;
}
const withWorld = (set: WorldEditSetV1, patch: Partial<WorldEditSetV1Core>): WorldEditSetV1 => sealWorldEditSet({ ...worldEditSetCore(set), ...patch });
const codes = (set: WorldEditSetV1Core) => checkWorldEditSet(world, set, nationPack).errors.map((issue) => issue.code);

// An edited Realism set: p020 (team-01, a batter of 25) raised to 90 timing, p002 replaced by a copy of p001, p004's traits set, and
// team-01 (tier 1, nation-01) swapped with team-11 (tier 2, nation-01).
const editedPlayers = setPlayerEditTraits(clonePlayerIntoSquad(rating(players(), "p020", "timing", 90), world, "p001", "p002", LATER), "p004", "22222", LATER);
const edited = withWorld(wrapPlayerEditSet(editedPlayers), { tierSwaps: [{ teamIdA: "team-01", teamIdB: "team-11" }] });
const createdId = editedPlayers.created[0]!.player.playerId;

describe("stage E2b: the format, its seal and the wrap (stage 10A sections 1 and 3.5)", () => {
  it("a wrapped set passes Zod and the generated JSON Schema; wrapping is deterministic; the seal refuses a change", () => {
    const wrapped = wrapPlayerEditSet(editedPlayers);
    expect(WorldEditSetV1Schema.parse(JSON.parse(JSON.stringify(edited)))).toEqual(edited);
    expect(jsonSchema(JSON.parse(JSON.stringify(edited))), JSON.stringify(jsonSchema.errors)).toBe(true);
    expect(canonicalJson(wrapPlayerEditSet(editedPlayers))).toBe(canonicalJson(wrapped));
    expect(wrapped.worldEditSetId).toMatch(/^ws-[0-9a-f]{16}$/);
    expect(wrapped.origin).toBe("PLAYER_SET_WRAP");
    expect(verifyWorldEditSet(JSON.parse(JSON.stringify(edited)), world, nationPack).set).toEqual(edited);
    expect(() => verifyWorldEditSet({ ...edited, label: "Changed" }, world, nationPack)).toThrow(/WORLD_EDIT_SET_SEAL_MISMATCH/);
    expect(() => verifyWorldEditSet({ ...edited, extra: 1 }, world, nationPack)).toThrow();
  });

  it("the Realism pitch range is the shipped three-tier grounds' range", () => {
    for (const key of ["seamBp", "turnBp", "variabilityBp", "moistureBp"] as const) {
      const values = world.grounds.map((g) => g.pitchPrior[key]);
      expect([Math.min(...values), Math.max(...values)]).toEqual(WORLD_EDIT_REALISM_PITCH_RANGE_V1[key]);
    }
  });
});

describe("stage E2b: applyWorldEditSet and the checks (stage 10A section 2; item 197)", () => {
  it("an empty set gives the base world exactly", () => {
    const empty = wrapPlayerEditSet(players());
    expect(hasher.hash(applyWorldEditSet(world, empty))).toBe(TIERED_WORLD_PINS.worldCanonicalSha256);
    expect(codes(empty)).toEqual([]);
  });

  it("player edits first, tier swap last: the edited and created players move with their squad; ids stay", () => {
    const effective = applyWorldEditSet(world, edited);
    const t01 = effective.teams.find((t) => t.teamId === "team-01")!;
    const t11 = effective.teams.find((t) => t.teamId === "team-11")!;
    const base01 = world.teams.find((t) => t.teamId === "team-01")!;
    const base11 = world.teams.find((t) => t.teamId === "team-11")!;
    expect(t11.name).toBe(base01.name);
    expect(t01.name).toBe(base11.name);
    expect(t11.squadIds).toContain(createdId);
    expect(t11.squadIds).toContain("p020");
    expect(t11.squadIds).not.toContain("p002");
    expect(effective.players.find((p) => p.playerId === "p020")!.skills.T20!.timing).toBe(90);
    expect(effective.grounds.find((g) => g.groundId === "ground-11")!.name).toBe(world.grounds.find((g) => g.groundId === "ground-01")!.name);
    expect(effective.teams.map((t) => t.teamId)).toEqual(world.teams.map((t) => t.teamId));
    expect(codes(edited)).toEqual([]);
    // The created player takes the replaced player's nation (item 197).
    expect(checkWorldEditSet(world, edited, nationPack).issues.find((i) => i.code === "W7")!.message).toBe(worldEditDevelopmentLine("REALISM"));
  });

  it("refusals: same-tier swap, different nations, Name Correction swap, out-of-range Realism pitch, duplicate player names, a created player's foreign nation", () => {
    expect(codes(withWorld(edited, { tierSwaps: [{ teamIdA: "team-01", teamIdB: "team-02" }] }))).toContain("R14");
    expect(codes(withWorld(edited, { tierSwaps: [{ teamIdA: "team-01", teamIdB: "team-10" }] }))).toContain("R14");
    expect(codes(withWorld(wrapPlayerEditSet(players("NAME_CORRECTION")), { tierSwaps: [{ teamIdA: "team-01", teamIdB: "team-11" }] }))).toContain("R9");
    expect(codes(withWorld(edited, { grounds: [{ groundId: "ground-02", pitchPrior: { seamBp: 9000 } }] }))).toContain("R10");
    const unrestricted = withWorld(wrapPlayerEditSet(players("UNRESTRICTED")), { mode: "UNRESTRICTED", grounds: [{ groundId: "ground-02", pitchPrior: { seamBp: 9000 } }] });
    expect(codes(unrestricted)).toEqual([]);
    expect(checkWorldEditSet(world, unrestricted, nationPack).issues.map((i) => i.code)).toEqual(expect.arrayContaining(["W1", "W5"]));
    const dup = setPlayerEditField(players(), world, "p003", "name", world.players.find((p) => p.playerId === "p004")!.name, LATER);
    expect(codes(wrapPlayerEditSet(dup))).toContain("R7");
    expect(codes(withWorld(edited, { createdNationality: [{ playerId: createdId, nationId: "nation-02" }] }))).toContain("R17");
    expect(codes(withWorld(edited, { clubs: [{ teamId: "team-02", name: world.teams[2]!.name }] }))).toContain("R7");
  });
});

describe("stage E2b: the season-close ceiling (item 194) and the floor (item 197)", () => {
  // An eight-team lifecycle, enough to run one close: one player with every rating at the top (or the bottom).
  const identity = lifecycleIdentityOf(createNewTieredWorldState({ worldId: "world-e2b-ceiling", careerId: "career-e2b-ceiling", baseSeed: "lcxxvi-e2b-ceiling", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-12", worldStateVersion: PERSISTENT_WORLD_STATE_V18_VERSION }).state.worldIdentity);
  const ID = eight.players[0]!.playerId;
  function closeWith(value: number, ceiling?: number): FormatSkills {
    const base = structuredClone(eight);
    const p = base.players.find((q) => q.playerId === ID)!;
    for (const format of PLAYER_EDIT_FORMATS) for (const key of PLAYER_EDIT_SKILL_KEYS) (p.skills[format] as Record<string, number>)[key] = value;
    const lifecycle = createInitialPlayerLifecycleState({ worldIdentity: { ...identity, worldPackId: base.packId }, baseWorld: base, calendarYear: 2027 });
    const next = advancePlayerLifecycleAtSeasonClose({
      lifecycle, worldIdentity: identity, fromSeasonNumber: 1, toSeasonNumber: 2, closedCalendarYear: 2027, nextCalendarYear: 2028, seasonPlayerStats: [], controlledTeamId: null,
      ...(ceiling === undefined ? {} : { seasonCloseCeiling: ceiling }),
    });
    return next.activeWorld.players.find((q) => q.playerId === ID)!.skills.T20!;
  }
  const max = (s: FormatSkills) => Math.max(...PLAYER_EDIT_SKILL_KEYS.map((k) => s[k]));
  const min = (s: FormatSkills) => Math.min(...PLAYER_EDIT_SKILL_KEYS.map((k) => s[k]));

  it("today's rule (no ceiling): a rating above 86 comes down to 86 at the close", () => {
    expect(max(closeWith(95))).toBe(86);
    expect(max(closeWith(87))).toBe(86);
  });
  it("Realism (95) and Unrestricted (100): ratings above 86 are kept up to the mode's maximum", () => {
    const r = closeWith(95, 95);
    expect(max(r)).toBeLessThanOrEqual(95);
    expect(min(r)).toBeGreaterThan(86);
    const u = closeWith(100, 100);
    expect(max(u)).toBeLessThanOrEqual(100);
    expect(min(u)).toBeGreaterThan(95);
  });
  it("the floor stays 18 in every career", () => {
    for (const ceiling of [undefined, 95, 100]) expect(min(closeWith(10, ceiling))).toBeGreaterThanOrEqual(18);
  });
});

describe("stage E2b: the ceiling reaches the three-tier season close (item 194)", () => {
  it("one rollover of the effective world: lifecycle V4 keeps an edited 90 above 86, V3 takes it to 86; other players differ only above 86", () => {
    const effective = applyWorldEditSet(world, edited);
    const identity = tieredWorldIdentity("world-e2b-roll", "lcxxvi-e2b-roll", world);
    const tiers = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;
    const [t1, t2, t3] = tiers as unknown as [string[], string[], string[]];
    const sort = (list: string[]) => [...list].sort();
    const move = (ids: string[], ranks: number[], from: number, to: number, direction: "PROMOTED" | "RELEGATED") =>
      ids.map((teamId, i) => ({ teamId, fromTierId: `tier-${from + 1}`, toTierId: `tier-${to + 1}`, direction, finalRank: ranks[i]! }));
    const end = {
      championTeamId: t1[0]!, tierWinners: [t1[0]!, t2[0]!, t3[0]!],
      movements: [move(t1.slice(6), [7, 8], 0, 1, "RELEGATED"), move(t2.slice(0, 2), [1, 2], 1, 0, "PROMOTED"), move(t2.slice(6), [7, 8], 1, 2, "RELEGATED"), move(t3.slice(0, 2), [1, 2], 2, 1, "PROMOTED")].flat(),
      nextTiers: [sort([...t1.slice(0, 6), ...t2.slice(0, 2)]), sort([...t1.slice(6), ...t2.slice(2, 6), ...t3.slice(0, 2)]), sort([...t2.slice(6), ...t3.slice(2)])],
    };
    const roll = (modelV2: ReturnType<typeof fictionalLifecycleModelV2> | null) => {
      const lifecycle = createInitialTieredLifecycleState({ worldIdentity: identity, baseWorld: effective, calendarYear: 2027, modelV2 });
      const economy = createInitialTieredEconomyState({ worldIdentity: identity, lifecycle, tiers, calendarYear: 2027, currentDate: "2027-03-01" });
      const stats = lifecycle.activeWorld.players.map((p) => ({ playerId: p.playerId, matches: 10, runs: 150, wickets: 4, ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0 }));
      return advanceTieredCareerAtRollover({
        lifecycle, economy, worldIdentity: identity, fromSeasonNumber: 1, toSeasonNumber: 2, closedCalendarYear: 2027, nextCalendarYear: 2028, rolloverDate: "2028-03-01",
        seasonTiers: tiers, end: end as never, finalTables: tiers, seasonPlayerStats: stats, managedTeamId: "team-12",
      } as never).lifecycle;
    };
    const v4 = roll(fictionalLifecycleModelV2(95, [createdId, "p020"]));
    const v3 = roll(null);
    expect(v4.lifecycleVersion).toBe(PLAYER_LIFECYCLE_STATE_V4_VERSION);
    const timing = (l: typeof v3) => l.activeWorld.players.find((p) => p.playerId === "p020")!.skills.T20!.timing;
    expect(timing(v4)).toBeGreaterThan(86);
    expect(timing(v3)).toBe(86);
    // Every other player (item 194: unedited ones too) differs only where today's rule stops at 86.
    const v3ById = new Map(v3.activeWorld.players.map((p) => [p.playerId, p]));
    let atCeiling = 0;
    for (const p of v4.activeWorld.players) {
      if (p.playerId === "p020" || p.playerId === createdId) continue;
      const q = v3ById.get(p.playerId)!;
      for (const format of PLAYER_EDIT_FORMATS) for (const key of PLAYER_EDIT_SKILL_KEYS) {
        const [a, b] = [p.skills[format]![key], q.skills[format]![key]];
        if (a !== b) { expect([b, a > 86]).toEqual([86, true]); atCeiling += 1; }
      }
    }
    expect(atCeiling).toBeGreaterThan(0);
  });
});

describe("stage E2b: three-tier careers on world state V19 (items 194 to 196)", () => {
  const CAREER = { worldId: "world-e2b-unit", careerId: "career-e2b-unit", baseSeed: "lcxxvi-e2b-unit-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-12" } as const;
  const v18 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V18_VERSION });
  const v19 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION });
  const ed = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION, worldEditSet: edited });
  const nextDay = (state: TieredCareerSaveState) => {
    const steps = playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1 });
    for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
  };

  it("an unedited V19 career is the V18 career with a new label (the one-way upgrade gives the same bytes)", () => {
    expect(v19.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V19_VERSION);
    const up = migrateTieredWorldStateV18ToV19(v18.state as PersistentWorldStateV18);
    expect(canonicalJson(up)).toBe(canonicalJson(v19.state));
    const strip = (s: object) => { const { stateSha256: _a, worldStateVersion: _b, ...rest } = s as Record<string, unknown>; void _a; void _b; return canonicalJson(rest); };
    expect(strip(v19.state)).toBe(strip(v18.state));
    expect(canonicalJson(v19.seasonPack)).toBe(canonicalJson(v18.seasonPack));
    const started = { ...v18.state, currentSeason: { ...(v18.state as PersistentWorldStateV18).currentSeason, revision: 1 } } as PersistentWorldStateV18;
    expect(() => migrateTieredWorldStateV18ToV19(started)).toThrow(/MIGRATION_NOT_AT_SEASON_OPENING/);
  });

  it("an edited career: identity V3, lifecycle V4 at 95 with the edited players, the effective world, the set's traits", () => {
    const state = ed.state as PersistentWorldStateV19;
    expect(state.worldIdentity.worldIdentityVersion).toBe(PERSISTENT_WORLD_IDENTITY_V3_VERSION);
    if (state.worldIdentity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) throw new Error("identity");
    expect(state.worldIdentity.worldEdit.worldEditSetSha256).toBe(edited.worldEditSetSha256);
    expect(state.worldIdentity.worldEdit.ratingEdited).toBe(true);
    expect(state.worldIdentity.worldEdit.createdNationality).toEqual([{ playerId: createdId, nationId: nationPack.nationality["p002"] }]);
    expect(state.lifecycle.lifecycleVersion).toBe(PLAYER_LIFECYCLE_STATE_V4_VERSION);
    if (state.lifecycle.lifecycleVersion !== PLAYER_LIFECYCLE_STATE_V4_VERSION) throw new Error("lifecycle");
    expect(state.lifecycle.model.modelVersion).toBe(PLAYER_LIFECYCLE_MODEL_V2_VERSION);
    expect(state.lifecycle.model.seasonCloseCeiling).toBe(95);
    expect(state.lifecycle.model.editedPlayerIds).toEqual([createdId, "p020"].sort());
    // The lifecycle's world is the effective world as a roster import (which keeps no provenance), so compare contents.
    const effective = applyWorldEditSet(world, edited);
    expect(hasher.hash(effective)).toBe(state.worldIdentity.worldEdit.effectiveWorldCanonicalSha256);
    expect(state.lifecycle.activeWorld.teams.map((t) => [t.teamId, t.name, t.squadIds])).toEqual(effective.teams.map((t) => [t.teamId, t.name, t.squadIds]));
    expect(state.lifecycle.activeWorld.players.map((p) => [p.playerId, p.name, p.skills])).toEqual(effective.players.map((p) => [p.playerId, p.name, p.skills]));
    expect(state.lifecycle.activeWorld.players.some((p) => p.playerId === "p002")).toBe(false);
    const traitsOf = new Map(state.morale!.players.map((p) => [p[0], (p as unknown as unknown[])[6]]));
    expect(traitsOf.get("p004")).toBe("22222");
    // Verified again from the stored set; a set changed and resealed is refused.
    expect(verifyWorldEditCareer(state.worldIdentity, state.lifecycle, edited, world, nationPack)).toEqual(edited);
    const other = withWorld(edited, { label: "Another set" });
    expect(() => verifyWorldEditCareer(state.worldIdentity, state.lifecycle, other, world, nationPack)).toThrow(/WORLD_EDIT_SET_HASH/);
    // A set may start a V19 career only.
    expect(() => createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V18_VERSION, worldEditSet: edited })).toThrow(/WORLD_EDIT_SET_ONLY_FOR_WORLD_STATE_V19/);
  });

  it("a Name Correction set: identity V3 on lifecycle V3 (today's rule)", () => {
    const names = wrapPlayerEditSet(setPlayerEditField(players("NAME_CORRECTION"), world, "p005", "name", "Unit Renamed", LATER));
    const nc = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION, worldEditSet: names }).state as PersistentWorldStateV19;
    expect(nc.worldIdentity.worldIdentityVersion).toBe(PERSISTENT_WORLD_IDENTITY_V3_VERSION);
    expect(nc.lifecycle.lifecycleVersion).not.toBe(PLAYER_LIFECYCLE_STATE_V4_VERSION);
  });

  it("item 194 as narrowed by the owner's Q1 answer: only a set that changes a rating or adds a player gets the ceiling", () => {
    expect(worldEditSeasonCloseCeiling({ mode: "REALISM", ratingEdited: true })).toBe(95);
    expect(worldEditSeasonCloseCeiling({ mode: "UNRESTRICTED", ratingEdited: true })).toBe(100);
    expect(worldEditSeasonCloseCeiling({ mode: "REALISM", ratingEdited: false })).toBeNull();
    expect(worldEditSeasonCloseCeiling({ mode: "UNRESTRICTED", ratingEdited: false })).toBeNull();
    expect(worldEditSeasonCloseCeiling({ mode: "NAME_CORRECTION", ratingEdited: false })).toBeNull();
    expect(worldEditDevelopmentNote({ mode: "REALISM", ratingEdited: true })).toBe(worldEditDevelopmentLine("REALISM"));
    expect(worldEditDevelopmentNote({ mode: "REALISM", ratingEdited: false })).toMatch(/rise to 86 .*below 18 rise to 18\. Changing a rating or adding a player raises the limit to 95/);
    const careerOf = (set: WorldEditSetV1) => createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION, worldEditSet: set }).state as PersistentWorldStateV19;
    // No rating changed: an empty set, and one that only renames a player and sets traits. The lifecycle is the one a
    // career from the game's world has (V3, model V1, 86); the career is still identity V3, marked, and verified.
    const empty = wrapPlayerEditSet(players());
    const namesAndTraits = wrapPlayerEditSet(setPlayerEditTraits(setPlayerEditField(players(), world, "p005", "name", "Unit Renamed", LATER), "p004", "22222", LATER));
    for (const set of [empty, namesAndTraits]) {
      const state = careerOf(set);
      if (state.worldIdentity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) throw new Error("identity");
      expect(state.worldIdentity.worldEdit.ratingEdited).toBe(false);
      expect(state.lifecycle.lifecycleVersion).toBe(v19.state.lifecycle.lifecycleVersion);
      expect(state.lifecycle.lifecycleVersion).not.toBe(PLAYER_LIFECYCLE_STATE_V4_VERSION);
      expect(canonicalJson(state.lifecycle.model)).toBe(canonicalJson(v19.state.lifecycle.model));
      expect(state.lifecycle.model.maxPermanentSkill).toBe(86);
      expect(verifyWorldEditCareer(state.worldIdentity, state.lifecycle, set, world, nationPack)).toEqual(set);
      expect(checkWorldEditSet(world, set, nationPack).issues.find((i) => i.code === "W7")!.message).toBe(worldEditDevelopmentNote({ mode: "REALISM", ratingEdited: false }));
    }
    // One rating changed, or one player created (and nothing else): lifecycle V4 at the mode's maximum.
    const rated = wrapPlayerEditSet(rating(players(), "p020", "timing", 90));
    const created = clonePlayerIntoSquad(players(), world, "p001", "p002", LATER);
    const ratedUnrestricted = wrapPlayerEditSet(rating(players("UNRESTRICTED"), "p020", "timing", 90));
    for (const [set, ceiling, ids] of [[rated, 95, ["p020"]], [wrapPlayerEditSet(created), 95, [created.created[0]!.player.playerId]], [ratedUnrestricted, 100, ["p020"]]] as const) {
      const state = careerOf(set);
      if (state.lifecycle.lifecycleVersion !== PLAYER_LIFECYCLE_STATE_V4_VERSION) throw new Error("lifecycle V4 expected");
      expect(state.lifecycle.model.seasonCloseCeiling).toBe(ceiling);
      expect(state.lifecycle.model.editedPlayerIds).toEqual(ids);
      expect(verifyWorldEditCareer(state.worldIdentity, state.lifecycle, set, world, nationPack)).toEqual(set);
    }
  }, 120_000);

  it("saved with its set, loaded, played a day, exported as V20 and imported unchanged; a commit without the set is refused", async () => {
    const OWNER = "owner-e2b";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    const commit = { saveId: "s", kind: "AUTO" as const, title: "Stage E2b", expectedRevision: null, state: ed.state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [ed.seasonPack] };
    await expect(repo.commit(commit)).rejects.toThrow(/WORLD_EDIT_SET_ROW_MISSING/);
    await repo.commit({ ...commit, worldEditSet: edited });
    const loaded = (await repo.load("s"))!;
    expect(canonicalJson(loaded.state)).toBe(canonicalJson(ed.state));
    expect(await repo.loadWorldEditSet("s", loaded.state)).toEqual(edited);
    await validateTieredCareerSaveState(JSON.parse(JSON.stringify(ed.state)));

    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V20_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Stage E2b", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(ed.state));
    expect(await fresh.loadWorldEditSet("s", imported.state)).toEqual(edited);
    // Byte-stable from the first import on (the first export's summary says AUTO, every later one IMPORTED).
    const again = await exportPortableCurrentStreamed(fresh, "s", "2027-03-01T00:00:00.000Z");
    const third = new TieredWorldRepository(new MemoryTieredWorldStore());
    await importPortableStreamed(third, again, { saveId: "s", title: "Stage E2b", ownerId: OWNER, now: 3_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(Buffer.from(await exportPortableCurrentStreamed(third, "s", "2027-03-01T00:00:00.000Z")).equals(Buffer.from(again))).toBe(true);

    const step = nextDay(ed.state);
    expect(step.state.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V19_MATCH_DAY_VERSION);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage E2b", expectedRevision: ed.state.revision, state: step.state, ownerId: OWNER, now: 1_001, updatedAt: "2027-03-01T00:00:00.000Z", archives: step.archives, rosterPacks: step.rosterPacks });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(step.state));
  }, 600_000);
});

describe("stage E2b: the page's runtime starts, marks, reopens, exports and imports a career from a saved set", () => {
  const realSetTimeout = globalThis.setTimeout;
  const runtimeOn = (store: MemoryTieredWorldStore, id: string) => createTieredRuntime({
    worldBytes: new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
    manifest: JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
    nationBytes: new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
    store, ownerId: "owner-e2b", now: () => 1_000, isoNow: () => "2027-03-01T00:00:00.000Z", newId: () => id,
    turn: () => new Promise<void>((resolve) => realSetTimeout(resolve, 0)),
    nameLayerBytes: async () => new Uint8Array(read("packages/data/worlds/australian-domestic-names-24-01.json")),
    editSets: async () => [editedPlayers, newPlayerEditSet({ editSetId: "es-00000000000e2b02", label: "Exhibition set", base: eight, baseWorldCanonicalSha256: hasher.hash(eight), mode: "REALISM", now: AT })],
  });

  it("offers three-tier sets only; the club choice follows the swap, with the layer too; the career is marked and verified on reopening", async () => {
    const store = new MemoryTieredWorldStore();
    const rt = runtimeOn(store, "e2b0000000000001");
    const choices = await rt.worldChoices();
    expect(choices.map((c) => [c.editSetId, c.problems])).toEqual([[editedPlayers.editSetId, []]]);
    expect(choices[0]!.development).toBe(worldEditDevelopmentLine("REALISM"));
    // The wrap of a saved player set has no swaps; the club choice has the set's names.
    const clubs = await rt.worldClubs(editedPlayers.editSetId);
    expect(clubs.find((c) => c.teamId === "team-01")!.name).toBe(world.teams.find((t) => t.teamId === "team-01")!.name);
    const layered = await rt.worldClubs(editedPlayers.editSetId, "AUSTRALIAN_DOMESTIC");
    expect(layered.map((c) => c.name)).toEqual((await rt.layerClubs()).map((c) => c.name));

    const view = await rt.create("team-12", undefined, editedPlayers.editSetId);
    expect(view.worldEdit).toEqual({ label: editedPlayers.label, mode: "REALISM", ratingEdited: true, marking: "Custom world", development: worldEditDevelopmentLine("REALISM") });
    const reopened = await runtimeOn(store, "e2b0000000000002").current();
    expect(reopened!.worldEdit!.marking).toBe("Custom world");
    // Pull request 355's saved list opens a career by its id; an edited one is verified and marked the same way.
    const opened = await runtimeOn(store, "e2b0000000000007").openCareer(view.saveId);
    expect(opened.worldEdit!.marking).toBe("Custom world");
    // A career from the shipped world is V19 and unmarked.
    const plain = await runtimeOn(new MemoryTieredWorldStore(), "e2b0000000000003").create("team-12");
    expect(plain.worldEdit).toBeNull();

    const file = await rt.exportCareer(() => undefined);
    const other = runtimeOn(new MemoryTieredWorldStore(), "e2b0000000000004");
    const imported = await other.importCareer(file.bytes, () => undefined);
    expect(imported.worldEdit!.marking).toBe("Custom world");
  }, 300_000);

  it("the layer's club entries swap with the clubs; the set's own names win (items 175 Q13 and 197)", async () => {
    const swapped = withWorld(wrapPlayerEditSet(setPlayerEditField(players(), world, "p005", "name", "Unit Renamed", LATER)), { tierSwaps: [{ teamIdA: "team-01", teamIdB: "team-11" }] });
    const rt = runtimeOn(new MemoryTieredWorldStore(), "e2b0000000000005");
    const layer = await rt.layerClubs();
    // worldClubs takes saved player sets; a swap needs a world set, so the layer's swap is checked through a career.
    const state = createNewTieredWorldState({ worldId: "world-e2b-layer", careerId: "career-e2b-layer", baseSeed: "lcxxvi-e2b-layer", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-11", worldStateVersion: PERSISTENT_WORLD_STATE_V19_VERSION, worldEditSet: swapped, nameLayer: true });
    const store = new MemoryTieredWorldStore();
    const repo = new TieredWorldRepository(store);
    await repo.acquireLease("tiered-layer", "owner-e2b", 1_000);
    await repo.commit({ saveId: "tiered-layer", kind: "AUTO", title: "t", expectedRevision: null, state: state.state, ownerId: "owner-e2b", now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [state.seasonPack], worldEditSet: swapped });
    const view = (await runtimeOn(store, "e2b0000000000006").current())!;
    expect(view.clubName).toBe(layer.find((c) => c.teamId === "team-01")!.name);
    expect(view.players.find((p) => p.playerId === "p005")!.name).toBe("Unit Renamed");
    expect(view.worldEdit!.marking).toBe("Custom world (no ratings changed)");
  }, 300_000);

  it("an edit set error a player can meet has plain words, with its code kept (tiered-problem.ts)", () => {
    const mismatch = "WORLD_EDIT_CAREER_MISMATCH: WORLD_EDIT_SET_HASH";
    for (const step of ["OPEN", "OPEN_SAVE"]) {
      const problem = describeTieredProblem(mismatch, step);
      expect(problem.code).toBe(mismatch);
      expect(problem.message).toMatch(/^This career was started from an edit set.*cannot be opened\. The game has not changed or deleted it\./);
    }
    expect(describeTieredProblem(mismatch, "IMPORT").message).toMatch(/Nothing was imported, and your saved careers are unchanged\./);
    expect(describeTieredProblem("PLAYER_EDIT_SET_SEAL_MISMATCH", "CREATE").message).toMatch(/no career was started/);
  });

  it("the editor's trait names and words are the career's", () => {
    expect(EDITOR_TRAIT_NAMES).toEqual(TRAIT_NAMES);
    expect(EDITOR_TRAIT_WORDS).toEqual(TRAIT_WORDS);
  });
});
