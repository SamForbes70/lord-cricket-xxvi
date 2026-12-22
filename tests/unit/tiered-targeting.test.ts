/**
 * Plan step 7, stage 7D (docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md; owner items 93 to 96): targeted scouting
 * for the three-tier career, without playing a season. The new config V2 numbers (slots, fee, narrowing and floors),
 * the narrowing inside the old range (item 64) and the fresh range once development moves the true value out (item 96),
 * the computer club's 10% rule over level and targets and its choice on believed ratings only, the checks of a scouting
 * state V2, the V12 to V13 upgrade at a season opening, the user's targets bought at an opening, an export V14 that
 * imports byte-stable, and one synthetic rollover of a new world state V13 career with the auction, run twice. About 20 s.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import { canonicalStateBytes, sha256Hex } from "@lcxxvi/simulation";
import {
  CLUB_CASH_LEDGER_ENTRY_V3_VERSION, PERSISTENT_WORLD_PORTABLE_V14_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, PERSISTENT_WORLD_STATE_V13_VERSION, TIERED_SCOUTING_STATE_V2_VERSION,
  type PersistentWorldStateV12, type PersistentWorldStateV13, type ScoutingKnowledgeEntry, type TieredAuctionDecision, type TieredScoutingStateV2,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_AUCTION_CONFIG_PROPOSED_V1, TIERED_SCOUTING_CONFIG_V1, TIERED_SCOUTING_CONFIG_V2 } from "@lcxxvi/data/tiered";
import { runTieredAuction, type TieredAuctionSetup } from "@lcxxvi/simulation/auction";
import {
  SCOUTED_RATINGS, advanceTieredCareerAtRollover, buyTieredUserScoutingTargets, chooseComputerTargets, computerScoutingTargetCount, createNewTieredWorldState,
  knowledgeOf, lifecycleIdentityOf, livePlayersOf, migrateTieredWorldStateV12ToV13, nextKnowledgeEntry, nextTieredScoutingState, rangesOfEntry,
  scoutingRangeWidth, sealTieredEconomyState, sealTieredOpeningState, sealTieredScoutingState, targetedRangeWidth, trueScoutedRatings, validateTieredScoutingState, verifyTieredWorldBytes,
  type RatingRange, type SeasonEndResult, type TieredTiers,
} from "@lcxxvi/simulation/tiered";
import { parseZip } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const CONFIG = TIERED_SCOUTING_CONFIG_V2;
const MANAGED = "team-17";
const CAREER = {
  worldId: "world-stage7d-unit", careerId: "career-stage7d-unit", baseSeed: "lcxxvi-stage7d-targets-unit-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED,
} as const;
const BIG = 1024 * 1024 * 1024;
const ROUNDS = T20_TIERED_LEAGUE_COMPETITION.tierLeague.rounds;
const inside = (inner: RatingRange, outer: RatingRange) => outer[0] <= inner[0] && inner[1] <= outer[1];
const holds = (r: RatingRange, v: number) => r[0] <= v && v <= r[1];
const scoutingFees = (state: { economy: { cash: { ledger: readonly { type: string; seasonNumber: number; teamId: string; debitK: number }[] } } }, seasonNumber: number) => {
  const fees = new Map<string, number>();
  for (const e of state.economy.cash.ledger) if (e.type === "SCOUTING_FEE" && e.seasonNumber === seasonNumber) fees.set(e.teamId, (fees.get(e.teamId) ?? 0) + e.debitK);
  return fees;
};
const squadsOf = (state: { lifecycle: { activeWorld: { teams: readonly { teamId: string; squadIds: readonly string[] }[] } } }) => new Map(state.lifecycle.activeWorld.teams.map((t) => [t.teamId, new Set(t.squadIds)]));

describe("owner items 93 and 94: the config V2 numbers", () => {
  it("keeps every item 63 number and adds slots 1, 2, 4, 50k a target, 1 point a round and floors 4, 3, 2", () => {
    const { configVersion: _a, targetFeeK, targetNarrowPointsPerRound, targets, ...rest } = CONFIG;
    const { configVersion: _b, ...v1 } = TIERED_SCOUTING_CONFIG_V1;
    void _a; void _b;
    expect(canonicalJson(rest)).toBe(canonicalJson(v1));
    expect(CONFIG.configVersion).toBe("LC_TIERED_SCOUTING_CONFIG_V2");
    expect([targetFeeK, targetNarrowPointsPerRound, ROUNDS]).toEqual([50, 1, 14]);
    expect(targets.map((t) => [t.level, t.slots, t.floorWidth])).toEqual([["BASIC", 1, 4], ["GOOD", 2, 3], ["ELITE", 4, 2]]);
  });

  it("narrows 1 point a round assigned, to the floor of the level bought at, and never widens", () => {
    expect([0, 1, 5, 14].map((rounds) => targetedRangeWidth(CONFIG, { rounds, level: "BASIC" }, 20))).toEqual([20, 19, 15, 6]);
    expect([0, 3, 14].map((rounds) => targetedRangeWidth(CONFIG, { rounds, level: "GOOD" }, 14))).toEqual([14, 11, 3]);
    expect([0, 4, 6, 14].map((rounds) => targetedRangeWidth(CONFIG, { rounds, level: "ELITE" }, 8))).toEqual([8, 4, 2, 2]);
    // A range already at or below the floor stays as it is.
    expect(targetedRangeWidth(CONFIG, { rounds: 14, level: "BASIC" }, 3)).toBe(3);
  });

  it("a computer club's targets: its level and targets within 10% of its cash, within its slots and its cash now", () => {
    const cases: [level: "BASIC" | "GOOD" | "ELITE", feeK: number, cashBeforeK: number, cashNowK: number, count: number][] = [
      ["BASIC", 0, 0, 0, 0], ["BASIC", 0, 499, 499, 0], ["BASIC", 0, 500, 500, 1], ["BASIC", 0, 50_000, 50_000, 1],
      ["GOOD", 300, 3_000, 2_700, 0], ["GOOD", 300, 3_500, 3_200, 1], ["GOOD", 300, 4_000, 3_700, 2], ["GOOD", 300, 9_000, 8_700, 2],
      ["ELITE", 750, 7_500, 6_750, 0], ["ELITE", 750, 8_500, 7_750, 2], ["ELITE", 750, 9_500, 8_750, 4], ["ELITE", 750, 9_500, 120, 2],
    ];
    for (const [level, feeK, cashBeforeK, cashNowK, count] of cases) {
      expect([level, cashBeforeK, cashNowK, computerScoutingTargetCount(CONFIG, { level, feeK, cashBeforeK }, cashNowK)]).toEqual([level, cashBeforeK, cashNowK, count]);
    }
  });
});

describe("owner items 64, 94 and 96: a target's range at the rollover", () => {
  const players = world.players.slice(0, 80) as readonly Player[];
  const first = (player: Player) => nextKnowledgeEntry({ config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: 1, teamId: "team-01", level: "BASIC", previous: null, seenAdded: 0, player });

  it("narrows inside the old range, holding the true value, to the targeted width, the same every time", () => {
    for (const level of ["BASIC", "GOOD", "ELITE"] as const) {
      for (const player of players) {
        const previous = first(player);
        const input = { config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: 2, teamId: "team-01", level, previous, seenAdded: 2, player, target: { rounds: ROUNDS, level } };
        const entry = nextKnowledgeEntry(input);
        expect(nextKnowledgeEntry(input)).toEqual(entry);
        const plain = nextKnowledgeEntry({ ...input, target: null });
        const truth = trueScoutedRatings(player);
        const before = rangesOfEntry(previous), after = rangesOfEntry(entry), untargeted = rangesOfEntry(plain);
        for (const rating of SCOUTED_RATINGS) {
          const r = after[rating];
          const base = Math.min(before[rating][1] - before[rating][0], scoutingRangeWidth(CONFIG, level, 2));
          expect(holds(r, truth[rating]) && inside(r, before[rating])).toBe(true);
          expect(r[1] - r[0]).toBe(targetedRangeWidth(CONFIG, { rounds: ROUNDS, level }, base));
          expect(r[1] - r[0]).toBeLessThanOrEqual(untargeted[rating][1] - untargeted[rating][0]);
        }
      }
    }
  });

  it("a target holds a range at its floor season after season; one the true value has left is fresh at the level's width", () => {
    const player = players[0]!;
    const truth = trueScoutedRatings(player);
    let previous: ScoutingKnowledgeEntry = first(player);
    for (let s = 2; s <= 6; s += 1) {
      previous = nextKnowledgeEntry({ config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: s, teamId: "team-01", level: "ELITE", previous, seenAdded: 0, player, target: { rounds: ROUNDS, level: "ELITE" } });
      for (const rating of SCOUTED_RATINGS) expect(rangesOfEntry(previous)[rating][1] - rangesOfEntry(previous)[rating][0]).toBe(2);
    }
    // Development moves the true value out of the held range (modelled by a held range that no longer holds it): a
    // fresh range at the level's width for that rating, targeted or not (item 96), and no narrower.
    const moved: ScoutingKnowledgeEntry = [player.playerId, 0, ...SCOUTED_RATINGS.flatMap((rating) => {
      const t = truth[rating];
      return (t >= 50 ? [t - 10, t - 8] : [t + 8, t + 10]) as [number, number];
    })] as unknown as ScoutingKnowledgeEntry;
    const fresh = nextKnowledgeEntry({ config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: 7, teamId: "team-01", level: "GOOD", previous: moved, seenAdded: 0, player, target: { rounds: ROUNDS, level: "GOOD" } });
    for (const rating of SCOUTED_RATINGS) {
      const r = rangesOfEntry(fresh)[rating];
      expect(holds(r, truth[rating])).toBe(true);
      expect(r[1] - r[0]).toBe(14);
    }
  });

  it("refuses a target on config V1", () => {
    expect(() => nextKnowledgeEntry({ config: TIERED_SCOUTING_CONFIG_V1, baseSeed: "x", seasonNumber: 2, teamId: "team-01", level: "BASIC", previous: null, seenAdded: 0, player: players[0]!, target: { rounds: 1, level: "BASIC" } }))
      .toThrow(/TARGET_NEEDS_CONFIG_V2/);
  });
});

describe("owner item 93: a computer club chooses targets by what it believes, never by true ratings", () => {
  it("ranks by the middle of its ranges, leaves out its own squad and players already at its floor, ties by player id", () => {
    const batters = (world.players as readonly Player[]).filter((p) => p.role === "BATTER").slice(0, 6);
    // Beliefs set against the truth: the truly best batter is believed the worst.
    const byTruth = [...batters].sort((a, b) => trueScoutedRatings(b).batting - trueScoutedRatings(a).batting);
    const entryOf = (p: Player): ScoutingKnowledgeEntry => {
      const i = byTruth.indexOf(p);
      const mid = 20 + i * 10;
      // The fifth is already at the BASIC floor of 4 in every rating: a target would add nothing.
      const w = i === 4 ? 4 : 12;
      return [p.playerId, 0, mid - w / 2, mid + w / 2, 40, 40 + w, 40, 40 + w, 40, 40 + w];
    };
    const chosen = chooseComputerTargets({ config: CONFIG, level: "BASIC", count: 3, ownSquadIds: new Set([byTruth[5]!.playerId]), candidates: batters, entryOf });
    expect(chosen).toEqual([byTruth[3]!.playerId, byTruth[2]!.playerId, byTruth[1]!.playerId]);
    expect(chooseComputerTargets({ config: CONFIG, level: "BASIC", count: 0, ownSquadIds: new Set(), candidates: batters, entryOf })).toEqual([]);
  });
});

// ----- A new world state V13 career, its opening, and one synthetic rollover ----------------------------------------

const created = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V13_VERSION });
const fresh13 = created.state as PersistentWorldStateV13;

/**
 * Every club starts a career with no cash, so a target can first be bought at season 2's opening. To check the opening
 * purchase without playing a season, the managed club is given cash here by a hand-made title bonus entry (cash ledger
 * entry V3) on the season 1 opening, sealed as the rollover seals one.
 */
function withCash(state: PersistentWorldStateV13, teamId: string, creditK: number): PersistentWorldStateV13 {
  const cash = state.economy.cash;
  const before = cash.balances.find((b) => b.teamId === teamId)!.balanceK;
  const sequence = cash.ledger.length + 1;
  const tierIndex = T20_TIERED_LEAGUE_COMPETITION.initialTiers.findIndex((t) => (t.teamIds as readonly string[]).includes(teamId));
  const core = {
    ledgerEntryVersion: CLUB_CASH_LEDGER_ENTRY_V3_VERSION, sequence, entryId: `cash-s001-${String(sequence).padStart(5, "0")}`, seasonNumber: 1,
    date: state.currentSeason.careerState.startDate, teamId, tierId: `tier-${tierIndex + 1}`, type: "TITLE_BONUS", creditK, debitK: 0, balanceAfterK: before + creditK,
    summary: "Hand-made cash for the stage 7D unit test", prevEntrySha256: cash.ledger.at(-1)?.entrySha256 ?? null,
  };
  const entry = { ...core, entrySha256: sha256Hex(canonicalStateBytes(core)) };
  const { economySha256: _e, ...economyCore } = state.economy;
  void _e;
  const economy = sealTieredEconomyState({
    ...economyCore, cash: { ...cash, balances: cash.balances.map((b) => (b.teamId === teamId ? { ...b, balanceK: before + creditK } : b)), ledger: [...cash.ledger, entry] },
  } as Parameters<typeof sealTieredEconomyState>[0]) as PersistentWorldStateV13["economy"];
  const { stateSha256: _s, ...rest } = state;
  void _s;
  return sealTieredOpeningState({ ...rest, economy }) as PersistentWorldStateV13;
}
const v13 = withCash(fresh13, MANAGED, 1_000);
const own = new Set(v13.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)!.squadIds);
const outside = v13.lifecycle.activeWorld.players.filter((p) => !own.has(p.playerId)).sort((a, b) => (a.birthDate > b.birthDate ? -1 : a.birthDate < b.birthDate ? 1 : a.playerId < b.playerId ? -1 : 1));
const pickedId = outside[0]!.playerId;
const bought = buyTieredUserScoutingTargets(v13, [pickedId]);

describe("owner items 93 and 95: the user's targets at a season opening", () => {
  it("a new career is world state V13 with scouting state V2 and no targets, and no cash for one in season 1", () => {
    expect(() => buyTieredUserScoutingTargets(fresh13, [pickedId])).toThrow(/TARGET_CASH/);
    expect(v13.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V13_VERSION);
    expect(v13.scouting.scoutingVersion).toBe(TIERED_SCOUTING_STATE_V2_VERSION);
    expect(v13.scouting.clubs.every((c) => c.targets.length === 0)).toBe(true);
  });

  it("charges 50k from club cash as a scouting fee, holds the target for the season's 14 rounds, and keeps the revision", () => {
    const balance = (s: PersistentWorldStateV13) => s.economy.cash.balances.find((b) => b.teamId === MANAGED)!.balanceK;
    expect(balance(v13) - balance(bought)).toBe(50);
    expect(bought.scouting.clubs.find((c) => c.teamId === MANAGED)!.targets).toEqual([[pickedId, ROUNDS]]);
    expect(bought.currentSeason.revision).toBe(v13.currentSeason.revision);
    expect(scoutingFees(bought, 1).get(MANAGED)).toBe(50);
    expect(canonicalJson(buyTieredUserScoutingTargets(v13, [pickedId]))).toBe(canonicalJson(bought));
    validateTieredScoutingState(bought.scouting, {
      seasonNumber: 1, teamIds: [...squadsOf(bought).keys()], seasonFeesK: scoutingFees(bought, 1), players: livePlayersOf(bought.lifecycle, bought.economy), config: CONFIG,
      targeting: { ownSquads: squadsOf(bought), seasonRounds: ROUNDS },
    });
  });

  it("any player outside the squad in any tier or the free agent pool; never its own, twice or beyond the slots", () => {
    const fa = v13.economy.freeAgents[0]!.playerId;
    const tier1 = v13.lifecycle.activeWorld.teams.find((t) => t.teamId !== MANAGED && T20_TIERED_LEAGUE_COMPETITION.initialTiers[0].teamIds.includes(t.teamId))!.squadIds[0]!;
    expect(buyTieredUserScoutingTargets(v13, [fa]).scouting.clubs.find((c) => c.teamId === MANAGED)!.targets).toEqual([[fa, ROUNDS]]);
    expect(buyTieredUserScoutingTargets(v13, [tier1]).scouting.clubs.find((c) => c.teamId === MANAGED)!.targets).toEqual([[tier1, ROUNDS]]);
    expect(() => buyTieredUserScoutingTargets(v13, [[...own][0]!])).toThrow(/TARGET_NOT_ALLOWED/);
    expect(() => buyTieredUserScoutingTargets(bought, [pickedId])).toThrow(/TARGET_NOT_ALLOWED/);
    expect(() => buyTieredUserScoutingTargets(v13, [fa, fa])).toThrow(/TARGET_TWICE/);
    expect(() => buyTieredUserScoutingTargets(v13, [fa, tier1])).toThrow(/TARGET_SLOTS/); // BASIC: one slot
    expect(() => buyTieredUserScoutingTargets(bought, [fa])).toThrow(/TARGET_SLOTS/);
  });

  it("a scouting state V2 is refused with a target over the slots, in its own squad, of other rounds, unpaid, or a range below the lowest floor", () => {
    const base = bought.scouting;
    const input = {
      seasonNumber: 1, teamIds: [...squadsOf(bought).keys()], seasonFeesK: scoutingFees(bought, 1), players: livePlayersOf(bought.lifecycle, bought.economy), config: CONFIG,
      targeting: { ownSquads: squadsOf(bought), seasonRounds: ROUNDS },
    };
    const change = (edit: (c: TieredScoutingStateV2["clubs"][number]) => TieredScoutingStateV2["clubs"][number]): TieredScoutingStateV2 => {
      const { scoutingSha256: _h, ...core } = base;
      void _h;
      return sealTieredScoutingState({ ...core, clubs: core.clubs.map((c) => (c.teamId === MANAGED ? edit(c) : c)) });
    };
    const fa = bought.economy.freeAgents[0]!.playerId;
    expect(() => validateTieredScoutingState(change((c) => ({ ...c, targets: [...c.targets, [fa, ROUNDS]] })), input)).toThrow(/TARGET_SLOTS/);
    expect(() => validateTieredScoutingState(change((c) => ({ ...c, targets: [[[...own][0]!, ROUNDS]] })), input)).toThrow(/LC_TIERED_SCOUTING_TARGET/);
    expect(() => validateTieredScoutingState(change((c) => ({ ...c, targets: [[pickedId, ROUNDS - 1]] })), input)).toThrow(/LC_TIERED_SCOUTING_TARGET/);
    expect(() => validateTieredScoutingState(base, { ...input, seasonFeesK: scoutingFees(v13, 1) })).toThrow(/FEE_NOT_IN_CASH_LEDGER/);
    // A range 1 wide that holds the true value: narrower than any rule gives (the lowest floor is 2).
    const truth = trueScoutedRatings(livePlayersOf(bought.lifecycle, bought.economy).sort((a, b) => (a.playerId < b.playerId ? -1 : 1))[0]!).batting;
    const low = Math.min(truth, 99);
    const narrow = change((c) => ({ ...c, known: c.known.map((e, i) => (i === 0 ? [e[0], e[1], low, low + 1, e[4], e[5], e[6], e[7], e[8], e[9]] as ScoutingKnowledgeEntry : e)) }));
    expect(() => validateTieredScoutingState(narrow, input)).toThrow(/LC_TIERED_SCOUTING_RANGE/);
    expect(validateTieredScoutingState(base, input)).toEqual(base);
  });

  it("exports as V14 and imports byte-stable", async () => {
    const OWNER = "owner-a";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 7D", expectedRevision: null, state: bought, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [created.seasonPack] });
    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V14_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Stage 7D", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(bought));
    // The same file again, but for the summary's kind (IMPORTED, where the first save was AUTO).
    const strip = (bytes: Uint8Array) => {
      const zip = parseZip(bytes, BIG, BIG);
      const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
      return { manifest: { ...manifest, summary: { ...manifest.summary, kind: null } }, entries: [...zip.entries()].filter(([name]) => name !== "manifest.json") };
    };
    expect(strip(await exportPortableCurrentStreamed(fresh, "s", "2027-03-01T00:00:00.000Z"))).toEqual(strip(exported));
  });
});

describe("the V12 to V13 upgrade at a season opening (as item 78)", () => {
  it("keeps every field and range, adds no target, is the same every time and leaves the V12 state as it was", () => {
    const v12 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V12_VERSION }).state as PersistentWorldStateV12;
    const before = canonicalJson(v12);
    const up = migrateTieredWorldStateV12ToV13(v12);
    expect(canonicalJson(v12)).toBe(before);
    expect(canonicalJson(migrateTieredWorldStateV12ToV13(v12))).toBe(canonicalJson(up));
    expect(up.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V13_VERSION);
    const { scouting, stateSha256: _a, worldStateVersion: _b, ...rest } = up;
    const { scouting: scouting12, stateSha256: _c, worldStateVersion: _d, ...rest12 } = v12;
    void _a; void _b; void _c; void _d;
    expect(canonicalJson(rest)).toBe(canonicalJson(rest12));
    expect(canonicalJson(scouting.clubs.map((c) => { const { targets, ...rest } = c; expect(targets).toEqual([]); return rest; }))).toBe(canonicalJson(scouting12.clubs));
    expect(scouting.clubs.every((c) => c.targets.length === 0)).toBe(true);
    expect(scouting.userLevelSetting).toBe(scouting12.userLevelSetting);
    // A new V13 career of the same seed starts with the same ranges.
    expect(canonicalJson(scouting.clubs.map((c) => c.known))).toBe(canonicalJson(fresh13.scouting.clubs.map((c) => c.known)));
  });
});

// The synthetic season end of tests/unit/tiered-auction.test.ts.
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
function syntheticEnd(order: TieredTiers): SeasonEndResult {
  const [t1, t2, t3] = order as [string[], string[], string[]];
  const sort = (list: string[]) => [...list].sort();
  const move = (ids: string[], ranks: number[], from: number, to: number, direction: "PROMOTED" | "RELEGATED") =>
    ids.map((teamId, i) => ({ teamId, fromTierId: TIER_IDS[from]!, toTierId: TIER_IDS[to]!, direction, finalRank: ranks[i]! }));
  return {
    championTeamId: t1[0]!, tierWinners: [t1[0]!, t2[0]!, t3[0]!],
    movements: [move(t1.slice(6), [7, 8], 0, 1, "RELEGATED"), move(t2.slice(0, 2), [1, 2], 1, 0, "PROMOTED"), move(t2.slice(6), [7, 8], 1, 2, "RELEGATED"), move(t3.slice(0, 2), [1, 2], 2, 1, "PROMOTED")].flat(),
    nextTiers: [sort([...t1.slice(0, 6), ...t2.slice(0, 2)]), sort([...t1.slice(6), ...t2.slice(2, 6), ...t3.slice(0, 2)]), sort([...t2.slice(6), ...t3.slice(2)])],
  };
}
const stats = bought.lifecycle.activeWorld.players.map((p, i) => ({
  playerId: p.playerId, matches: 10, runs: p.role === "BOWLER" ? 40 : 150 + (i % 7) * 20, wickets: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 8 + (i % 5) : 0,
  ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0,
}));
function rollover(decisions: TieredAuctionDecision[], run: typeof runTieredAuction = runTieredAuction) {
  return advanceTieredCareerAtRollover({
    lifecycle: bought.lifecycle, economy: bought.economy, worldIdentity: lifecycleIdentityOf(bought.worldIdentity), fromSeasonNumber: 1, toSeasonNumber: 2,
    closedCalendarYear: 2027, nextCalendarYear: 2028, rolloverDate: "2028-03-01", seasonTiers: TIERS, end: syntheticEnd(TIERS), finalTables: TIERS,
    seasonPlayerStats: stats, managedTeamId: MANAGED, scouting: { state: bought.scouting, seasonSeen: new Map(), seasonRounds: ROUNDS },
    auction: { run, config: TIERED_AUCTION_CONFIG_PROPOSED_V1, decisions },
  });
}

describe("one synthetic rollover of a world state V13 career (items 93 to 96)", () => {
  // The user drops out of every lot the auction asks about.
  let setup: TieredAuctionSetup | null = null;
  try {
    rollover([], (s) => { setup = s; throw new Error("SEEN"); });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "SEEN") throw error;
  }
  const decisions: TieredAuctionDecision[] = [];
  while (!runTieredAuction(setup!, decisions).complete) decisions.push("D");
  const r = rollover(decisions);
  const again = rollover(decisions);
  const next = nextTieredScoutingState({
    scouting: bought.scouting, seasonNumber: 2, purchases: r.scoutingPurchases!, knowledge: r.scoutingKnowledge!, players: livePlayersOf(r.lifecycle, r.economy), targets: r.scoutingTargets!,
  }) as TieredScoutingStateV2;

  it("is the same rollover when run again with the same decisions", () => {
    expect(canonicalJson(again.economy)).toBe(canonicalJson(r.economy));
    expect(canonicalJson([...again.scoutingTargets!])).toBe(canonicalJson([...r.scoutingTargets!]));
  });

  it("the user's target narrows inside the old range to the BASIC floor path (20 less 14 rounds, 6 wide), or is fresh where development moved the truth", () => {
    const player = livePlayersOf(r.lifecycle, r.economy).find((p) => p.playerId === pickedId)!;
    const truth = trueScoutedRatings(player);
    const old = rangesOfEntry(knowledgeOf(bought.scouting.clubs.find((c) => c.teamId === MANAGED)!).get(pickedId)!);
    const now = rangesOfEntry(knowledgeOf(next.clubs.find((c) => c.teamId === MANAGED)!).get(pickedId)!);
    for (const rating of SCOUTED_RATINGS) {
      const n = now[rating];
      expect(holds(n, truth[rating])).toBe(true);
      if (holds(old[rating], truth[rating])) expect([inside(n, old[rating]), n[1] - n[0]]).toEqual([true, 6]);
      else expect(n[1] - n[0]).toBe(20);
    }
  });

  it("every target ends at the rollover: the user's club holds none until it buys again", () => {
    expect(next.clubs.find((c) => c.teamId === MANAGED)!.targets).toEqual([]);
    expect(r.scoutingTargets!.has(MANAGED)).toBe(false);
  });

  it("each computer club's targets: within its slots and the 10% rule, outside its squad, paid as scouting fees, chosen on its own ranges", () => {
    const fees = scoutingFees(r, 2);
    const squads = squadsOf(r);
    let total = 0;
    for (const p of r.scoutingPurchases!) {
      if (p.teamId === MANAGED) continue;
      const ids = (r.scoutingTargets!.get(p.teamId) ?? []).map((t) => t[0]);
      total += ids.length;
      expect(ids.length).toBeLessThanOrEqual(CONFIG.targets.find((t) => t.level === p.level)!.slots);
      expect((p.feeK + ids.length * CONFIG.targetFeeK) * 100).toBeLessThanOrEqual(p.cashBeforeK * CONFIG.computerFeeShareOfCashPercent);
      expect(ids.some((id) => squads.get(p.teamId)!.has(id))).toBe(false);
      expect(fees.get(p.teamId) ?? 0).toBe(p.feeK + ids.length * CONFIG.targetFeeK);
      expect(r.scoutingTargets!.get(p.teamId)!.every((t) => t[1] === ROUNDS)).toBe(true);
      const candidates = livePlayersOf(r.lifecycle, r.economy);
      const believed = chooseComputerTargets({
        config: CONFIG, level: p.level, count: ids.length, ownSquadIds: squads.get(p.teamId)!, candidates, entryOf: (player) => r.scoutingKnowledge!(p.teamId, player),
      });
      expect(ids).toEqual(believed);
    }
    expect(total).toBeGreaterThan(0);
    validateTieredScoutingState(next, {
      seasonNumber: 2, teamIds: [...squads.keys()], seasonFeesK: fees, players: livePlayersOf(r.lifecycle, r.economy), config: CONFIG,
      targeting: { ownSquads: squads, seasonRounds: ROUNDS },
    });
  });
});
