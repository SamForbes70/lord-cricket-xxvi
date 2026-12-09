/**
 * Plan step 5, stage 2: the committed three-tier world `fictional-tiers-24-01`, its nation pack, the tiered competition
 * constant and the tiered economy constant. The eight-team world and its pins are untouched; clubs team-01 to team-08 and
 * players p001 to p160 are carried over unchanged. No game path loads any of this yet.
 */
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { FROZEN_WORLD_PINS, T20_LEAGUE_COMPETITION, validateDefaultWorld } from "@lcxxvi/data";
import {
  cashTopUpLimitK,
  relegationCushionBudgetK,
  T20_TIERED_LEAGUE_COMPETITION,
  TIERED_SQUAD_ECONOMY_MODEL_V1,
  TIERED_WORLD_PINS,
  tierWageBudgetK,
  validateTieredWorld,
} from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "@lcxxvi/simulation";
import { verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";

const DIR = "packages/data/worlds/";
const bytes = (name: string) => readFileSync(DIR + name);
const json = (name: string) => JSON.parse(bytes(name).toString("utf8"));
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const worldBytes = bytes("fictional-tiers-24-01.json");
const nationBytes = bytes("fictional-nations-08-01.json");
const manifest = json("fictional-tiers-24-01.manifest.json");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const world = (): Any => json("fictional-tiers-24-01.json");
const nations = (): Any => json("fictional-nations-08-01.json");
const eight = json("fictional-eight-01.json");

describe("tiered world pins", () => {
  it("match the committed bytes, canonical hashes and manifest", () => {
    expect(sha(worldBytes)).toBe(TIERED_WORLD_PINS.worldFileSha256);
    expect(worldBytes.byteLength).toBe(TIERED_WORLD_PINS.worldByteLength);
    expect(sha(nationBytes)).toBe(TIERED_WORLD_PINS.nationPackFileSha256);
    expect(nationBytes.byteLength).toBe(TIERED_WORLD_PINS.nationPackByteLength);
    expect(sha256Hex(canonicalStateBytes(world()))).toBe(TIERED_WORLD_PINS.worldCanonicalSha256);
    expect(sha256Hex(canonicalStateBytes(nations()))).toBe(TIERED_WORLD_PINS.nationPackCanonicalSha256);
    for (const [key, value] of Object.entries(TIERED_WORLD_PINS)) expect(manifest[key], key).toBe(value);
    expect(sha(readFileSync("scripts/generate-fictional-world-v2.py"))).toBe(TIERED_WORLD_PINS.generatorSourceSha256);
  });
  it("leave the eight-team pins and world as they were", () => {
    expect(FROZEN_WORLD_PINS.worldPackId).toBe("fictional-eight-01");
    expect(sha(bytes("fictional-eight-01.json"))).toBe(FROZEN_WORLD_PINS.worldFileSha256);
    expect(manifest.sourceWorldFileSha256).toBe(FROZEN_WORLD_PINS.worldFileSha256);
    expect(() => validateDefaultWorld(world(), manifest)).toThrow();
    expect(T20_LEAGUE_COMPETITION.teamCount).toBe(8);
  });
  it("verify through the byte checker", () => {
    const { world: w, nationPack } = verifyTieredWorldBytes(worldBytes, manifest, nationBytes);
    expect(w.teams).toHaveLength(24);
    expect(nationPack.nations).toHaveLength(8);
    const changed = Uint8Array.from(worldBytes);
    changed[changed.length - 2] = 0x20;
    expect(() => verifyTieredWorldBytes(changed, manifest, nationBytes)).toThrow(/pinned tiered world/);
    expect(() => verifyTieredWorldBytes(worldBytes, manifest, bytes("fictional-eight-01.json"))).toThrow(/nation pack/);
  });
});

describe("tiered world pack invariants", () => {
  const w = world();
  it("carries team-01 to team-08, their grounds and p001 to p160 unchanged from the eight-team world", () => {
    expect(w.teams.slice(0, 8)).toEqual(eight.teams);
    expect(w.grounds.slice(0, 8)).toEqual(eight.grounds);
    expect(w.players.slice(0, 160)).toEqual(eight.players);
    for (let i = 0; i < 8; i += 1) expect(JSON.stringify(w.teams[i])).toBe(JSON.stringify(eight.teams[i]));
    expect(JSON.stringify(w.players.slice(0, 160))).toBe(JSON.stringify(eight.players));
  });
  it("has 24 clubs in three tiers of eight, 480 players and the stated skill offsets", () => {
    expect(w.teams).toHaveLength(24);
    expect(w.players).toHaveLength(480);
    expect(manifest.initialTiers.map((t: Any) => t.teamIds)).toEqual([0, 1, 2].map((t) => w.teams.slice(t * 8, t * 8 + 8).map((x: Any) => x.teamId)));
    expect(manifest.tierSkillOffsets.map((t: Any) => t.skillOffset)).toEqual([0, 1, 3]);
    const mean = (tier: number) => {
      const ids = new Set(w.teams.slice(tier * 8, tier * 8 + 8).flatMap((t: Any) => t.squadIds));
      const ps = w.players.filter((p: Any) => ids.has(p.playerId));
      const values = ps.flatMap((p: Any) => Object.values(p.skills.T20) as number[]);
      return values.reduce((sum: number, v: number) => sum + v, 0) / values.length;
    };
    expect(mean(0)).toBeGreaterThan(mean(1));
    expect(mean(1)).toBeGreaterThan(mean(2));
  });
  it("passes validateTieredWorld", () => {
    const result = validateTieredWorld(w, manifest, nations());
    expect(result.world.packId).toBe("fictional-tiers-24-01");
  });
  it.each([
    ["a shared squad member", (x: Any) => { x.teams[9].squadIds[0] = x.teams[8].squadIds[0]; }],
    ["a squad without two keepers", (x: Any) => { for (const id of x.teams[10].squadIds) { const p = x.players.find((q: Any) => q.playerId === id); if (p.role === "KEEPER") p.role = "BATTER"; } }],
    ["a carried player without the eight-team provenance", (x: Any) => { x.players[0].provenance.sourceId = "fictional-tiers-24-01"; }],
    ["a duplicate club name", (x: Any) => { x.teams[23].name = x.teams[0].name; }],
    ["a missing club", (x: Any) => { x.teams.pop(); }],
  ])("refuses %s", (_label, change) => {
    const x = world();
    change(x);
    expect(() => validateTieredWorld(x, manifest, nations())).toThrow();
  });
  it.each([
    ["a club with no home nation", (n: Any) => { delete n.clubHomeNation["team-24"]; }],
    ["two tier 1 clubs for one nation", (n: Any) => { n.clubHomeNation["team-02"] = n.clubHomeNation["team-01"]; }],
    ["a player with no nation", (n: Any) => { delete n.nationality.p480; }],
    ["seven foreign players at a club", (n: Any) => { n.nationality.p001 = n.clubHomeNation["team-01"] === "nation-08" ? "nation-07" : "nation-08"; }],
    ["a world it is not bound to", (n: Any) => { n.worldCanonicalSha256 = FROZEN_WORLD_PINS.worldCanonicalSha256; }],
  ])("refuses a nation pack with %s", (_label, change) => {
    const n = nations();
    change(n);
    expect(() => validateTieredWorld(world(), manifest, n)).toThrow();
  });
  it("refuses a manifest that differs from the pins", () => {
    expect(() => validateTieredWorld(world(), { ...manifest, worldSeed: "other" }, nations())).toThrow(/worldSeed/);
  });
  it("gives each nation three clubs (one a tier), 60 players, at least two keepers and six bowlers", () => {
    const n = nations();
    const byId = new Map(w.players.map((p: Any) => [p.playerId, p]));
    for (const nation of n.nations) {
      const players = Object.entries(n.nationality).filter(([, id]) => id === nation.nationId).map(([pid]) => byId.get(pid) as Any);
      expect(players).toHaveLength(60);
      expect(players.filter((p) => p.role === "KEEPER").length).toBeGreaterThanOrEqual(2);
      expect(players.filter((p) => p.role !== "BATTER" && p.role !== "KEEPER" || p.bowlingStyle !== "NONE").length).toBeGreaterThanOrEqual(6);
      const clubs = Object.entries(n.clubHomeNation).filter(([, id]) => id === nation.nationId).map(([t]) => Number(t.slice(5)));
      expect(clubs.map((x) => Math.ceil(x / 8)).sort()).toEqual([1, 2, 3]);
    }
  });
});

describe("tiered competition constant", () => {
  const c = T20_TIERED_LEAGUE_COMPETITION;
  it("binds the pinned world and nation pack and copies the eight-team league rules per tier", () => {
    expect(c.worldCanonicalSha256).toBe(TIERED_WORLD_PINS.worldCanonicalSha256);
    expect(c.nationPackCanonicalSha256).toBe(TIERED_WORLD_PINS.nationPackCanonicalSha256);
    const league: Any = structuredClone(T20_LEAGUE_COMPETITION);
    for (const key of ["competitionVersion", "competitionId", "format", "worldPackId", "worldCanonicalSha256", "teamIds", "groundIds", "homeGroundIds"]) delete league[key];
    expect({ ...c.tierLeague, sourceCompetitionId: undefined }).toEqual({ ...league, sourceCompetitionId: undefined });
    expect(c.totalLeagueFixtures).toBe(3 * c.tierLeague.totalFixtures);
    expect(c.movement).toMatchObject({ promotedPerTier: 2, relegatedPerTier: 2, playoff: false });
  });
  it("places both international windows between whole club rounds", () => {
    const roundDay = (r: number) => 3 * (r - 1);
    for (const w of c.internationals.windows) {
      expect(w.namingDayOffset).toBe(roundDay(w.squadsNamedAfterRound));
      expect(w.clubRoundsMissed).toEqual([w.squadsNamedAfterRound + 1, w.squadsNamedAfterRound + 2]);
      expect(w.unavailableFromDayOffset).toBe(roundDay(w.clubRoundsMissed[0]));
      expect(w.unavailableToDayOffset).toBe(w.matchDayOffsets[2]);
      expect(w.matchDayOffsets[0]).toBeGreaterThan(w.unavailableFromDayOffset);
      expect(roundDay(w.returnRound)).toBeGreaterThan(w.unavailableToDayOffset);
      expect(w.returnRound).toBe(w.clubRoundsMissed[1] + 1);
    }
    expect(c.internationals.matchesPerSeason).toBe(24);
  });
});

describe("tiered economy model constant", () => {
  const m = TIERED_SQUAD_ECONOMY_MODEL_V1;
  it("holds the owner's figures", () => {
    expect(m.tierBudgetsK).toEqual([2500, 2100, 1750]);
    expect(m.relegationCushionPercent).toBe(50);
    expect(m.titleBonusK).toBe(3000);
    expect(m.assistingFeeK).toBe(1500);
    expect(m.cashTopUpLimitPercent).toBe(25);
    expect([m.minFreeAgentPoolSize, m.maxFreeAgentPoolSize]).toEqual([48, 120]);
    expect([m.minAnnualWageK, m.maxAnnualWageK, m.youthRookieAnnualWageK, m.releaseBuyoutPercent]).toEqual([35, 450, 40, 50]);
  });
  it("derives the cushion and the cash limit", () => {
    expect([1, 2, 3].map((t) => tierWageBudgetK(t))).toEqual([2500, 2100, 1750]);
    expect([2, 3].map((t) => relegationCushionBudgetK(t))).toEqual([2300, 1925]);
    expect([1, 2, 3].map((t) => cashTopUpLimitK(t))).toEqual([625, 525, 437]);
    expect(() => relegationCushionBudgetK(1)).toThrow();
    expect(() => tierWageBudgetK(4)).toThrow();
  });
  it("is pinned by its canonical hash", () => {
    expect(sha256Hex(canonicalStateBytes(m))).toBe(TIERED_ECONOMY_MODEL_SHA256);
  });
});

/** Pinned: any change to the tiered economy constant must change this hash on purpose. */
const TIERED_ECONOMY_MODEL_SHA256 = "8c3dda70c5c5e8ada5d4cb76aa709729c707567557c737d493c74e1608afb94b";
