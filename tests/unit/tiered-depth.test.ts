/**
 * Plan step 5, stage 3B part 2 (docs/pavilion/step5/STAGE3B2_DEPTH_AND_FIVE_SEASONS.md): the owner's layered fix for
 * nation depth and the weakest-first free-agent pick order (owner decisions 25 and 26 of 9 December 2026). The free
 * agent target of 20 and the pick order run on one synthetic rollover; the call-up search and the short squad run on a
 * constructed world; the nationality lean runs on its pure rule. Five played seasons are scripts/step5/tiered-career-run.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Player, WorldPack } from "@lcxxvi/contracts";
import type { NationId, NationPack } from "@lcxxvi/contracts/tiered";
import { validateDefaultWorld } from "@lcxxvi/data";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import {
  advanceLifecycleAndEconomyAtSeasonClose, createInitialPlayerLifecycleState, createInitialSquadEconomyState, createStateHasher, derivePersistentWorldIdentity,
} from "@lcxxvi/simulation";
import {
  advanceTieredCareerAtRollover, appendNationalityEntries, createInitialTieredEconomyState, createInitialTieredLifecycleState, generateInternationalCalendar,
  leanedPlayerNation, ledgerNationality, NATION_POOL_TARGET, nameWindowSquads, nationPoolCounts, TIERED_FREE_AGENT_SIGNING_TARGET, tieredFreeAgentPickOrder,
  tieredWorldIdentity, verifyTieredWorldBytes, type NameWindowInput, type SeasonEndResult, type TieredTiers,
} from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const hash = createStateHasher().hash;
const SEED = "lcxxvi-step5-stage3b2-unit-v1";
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;
const NATIONS = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"] as const;
const INITIAL_TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;

/** A synthetic season end: each tier finishes in the given order (two up and two down at each boundary). */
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

/** One synthetic rollover from a new 24-club career, the tiers finishing in a hashed order. */
function oneRollover() {
  const identity = tieredWorldIdentity("world-stage3b2-unit", SEED, world);
  const lifecycle = createInitialTieredLifecycleState({ worldIdentity: identity, baseWorld: world, calendarYear: 2027 });
  const economy = createInitialTieredEconomyState({ worldIdentity: identity, lifecycle, tiers: INITIAL_TIERS, calendarYear: 2027, currentDate: "2027-03-01" });
  const order = INITIAL_TIERS.map((tier) => [...tier].sort((a, b) => (hash({ s: 1, a }) < hash({ s: 1, a: b }) ? -1 : 1))) as unknown as TieredTiers;
  const stats = lifecycle.activeWorld.players.map((p, i) => ({
    playerId: p.playerId, matches: 10, runs: p.role === "BOWLER" ? 40 : 150 + (i % 7) * 20, wickets: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 8 + (i % 5) : 0,
    ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0,
  }));
  const rolled = advanceTieredCareerAtRollover({
    lifecycle, economy, worldIdentity: identity, fromSeasonNumber: 1, toSeasonNumber: 2, closedCalendarYear: 2027, nextCalendarYear: 2028,
    rolloverDate: "2028-03-01", seasonTiers: INITIAL_TIERS, end: syntheticEnd(order), finalTables: order, seasonPlayerStats: stats, managedTeamId: "team-17",
  });
  return { order, rolled, economyBefore: economy };
}

describe("free agents in the 24-club world: signed to 20, weakest club first (owner decisions 25.1 and 26)", () => {
  const { order, rolled, economyBefore } = oneRollover();
  const signed = rolled.economy.ledger.slice(economyBefore.ledger.length).filter((e) => e.type === "FREE_AGENT_SIGNED");
  const squadSize = new Map(rolled.lifecycle.activeWorld.teams.map((t) => [t.teamId, t.squadIds.length]));

  it("orders the turns from the bottom of tier 3 to the tier 1 champion", () => {
    const pickOrder = tieredFreeAgentPickOrder(order);
    expect(pickOrder).toHaveLength(24);
    expect(pickOrder[0]).toBe(order[2]![7]);
    expect(pickOrder.slice(0, 8)).toEqual([...order[2]!].reverse());
    expect(pickOrder.slice(8, 16)).toEqual([...order[1]!].reverse());
    expect(pickOrder.slice(16)).toEqual([...order[0]!].reverse());
    expect(pickOrder[23]).toBe(order[0]![0]);
    expect(() => tieredFreeAgentPickOrder([order[0]!, order[1]!, order[1]!] as unknown as TieredTiers)).toThrow(/PICK_ORDER_TABLES/);
  });

  it("signs in that order at the rollover, and refuses tables that do not match the season's tiers", () => {
    const pickOrder = tieredFreeAgentPickOrder(order);
    const firstTurn = [...new Set(signed.map((e) => e.teamId))];
    expect(firstTurn.length).toBeGreaterThan(1);
    // The clubs that signed did so in pick order: each club's signings come before the next club's.
    expect(firstTurn).toEqual(pickOrder.filter((id) => firstTurn.includes(id)));
    expect(signed.map((e) => e.teamId)).toEqual([...signed.map((e) => e.teamId)].sort((a, b) => pickOrder.indexOf(a) - pickOrder.indexOf(b)));
    // The squads come back in team id order, as the season driver requires.
    expect(rolled.lifecycle.activeWorld.teams.map((t) => t.teamId)).toEqual(T20_TIERED_LEAGUE_COMPETITION.teamIds);
    // Tier 2's and tier 3's winners swapped: the tables no longer match the season's tiers.
    const swapped = [order[0]!, [order[2]![0]!, ...order[1]!.slice(1)], [order[1]![0]!, ...order[2]!.slice(1)]] as unknown as TieredTiers;
    expect(() => advanceTieredCareerAtRollover({
      lifecycle: createInitialTieredLifecycleState({ worldIdentity: tieredWorldIdentity("w", SEED, world), baseWorld: world, calendarYear: 2027 }),
      economy: economyBefore, worldIdentity: tieredWorldIdentity("w", SEED, world), fromSeasonNumber: 1, toSeasonNumber: 2, closedCalendarYear: 2027, nextCalendarYear: 2028,
      rolloverDate: "2028-03-01", seasonTiers: INITIAL_TIERS, end: syntheticEnd(order), finalTables: swapped, seasonPlayerStats: [], managedTeamId: null,
    })).toThrow(/FINAL_TABLE/);
  });

  it("signs computer clubs up to 20 in the 24-club world", () => {
    expect(TIERED_FREE_AGENT_SIGNING_TARGET).toBe(20);
    const signingClubs = [...new Set(signed.map((e) => e.teamId))];
    expect(signingClubs.length).toBeGreaterThan(0);
    for (const id of signingClubs) expect(squadSize.get(id)!).toBeLessThanOrEqual(20);
    expect(signingClubs.filter((id) => squadSize.get(id) === 20).length).toBeGreaterThan(0);
  });

  it("leaves the eight-team world's season close at 19", () => {
    const eightTeam = validateDefaultWorld(JSON.parse(read("packages/data/worlds/fictional-eight-01.json").toString("utf8")),
      JSON.parse(read("packages/data/worlds/fictional-eight-01.manifest.json").toString("utf8"))).world;
    const worldIdentity = derivePersistentWorldIdentity({ worldId: "stage3b2-eight", baseSeed: "stage3b2-eight", originKind: "NEW_PERSISTENT_CAREER" });
    const lifecycle = createInitialPlayerLifecycleState({ worldIdentity, baseWorld: eightTeam as WorldPack, worldCopy: null, seasonNumber: 1, calendarYear: 2026, useRosterPackImmediately: true });
    const economy = createInitialSquadEconomyState({ worldIdentity, lifecycle, seasonNumber: 1, calendarYear: 2026, currentDate: "2026-04-04" });
    const closed = advanceLifecycleAndEconomyAtSeasonClose({
      lifecycle, economy, worldIdentity, fromSeasonNumber: 1, toSeasonNumber: 2, closedCalendarYear: 2026, nextCalendarYear: 2027, rolloverDate: "2027-04-04",
      seasonPlayerStats: lifecycle.activeWorld.players.map((p) => ({ playerId: p.playerId, matches: 10, runs: 150, wickets: p.role === "BOWLER" ? 8 : 0, ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0 })),
      controlledTeamId: null,
    });
    const signedIds = new Set(closed.economy.transitions.at(-1)!.aiOffseasonFreeAgentSigningsIds);
    const signingClubs = closed.lifecycle.activeWorld.teams.filter((t) => t.squadIds.some((id) => signedIds.has(id)));
    expect(signingClubs.length).toBeGreaterThan(0);
    for (const t of signingClubs) expect(t.squadIds.length).toBeLessThanOrEqual(19);
    expect(signingClubs.some((t) => t.squadIds.length === 19)).toBe(true);
  }, 120_000);
});

describe("the nationality lean toward short nations (owner decision 25.3)", () => {
  const counts: Record<string, number> = { "nation-01": 60, "nation-02": 60, "nation-03": 67, "nation-04": 60, "nation-05": 62, "nation-06": 60, "nation-07": 51, "nation-08": 61 };

  it("keeps the design's nation unless it is full while another nation is short", () => {
    expect(NATION_POOL_TARGET).toBe(60);
    // nation-07 is the only nation below 60: a player from a full nation goes to it.
    expect(leanedPlayerNation("nation-03", counts, SEED, 2, "py-test-1")).toBe("nation-07");
    // A player whose own nation is short keeps it.
    expect(leanedPlayerNation("nation-07", counts, SEED, 2, "py-test-1")).toBe("nation-07");
    // No nation short: nobody moves.
    const even = Object.fromEntries(NATIONS.map((n) => [n, 60]));
    expect(leanedPlayerNation("nation-03", even, SEED, 2, "py-test-1")).toBe("nation-03");
  });

  it("draws among short nations by their shortfall, the same for the same seed", () => {
    const twoShort = { ...counts, "nation-02": 58 };
    const draws = Array.from({ length: 400 }, (_, i) => leanedPlayerNation("nation-03", twoShort, SEED, 2, `py-draw-${i}`));
    expect(new Set(draws)).toEqual(new Set(["nation-02", "nation-07"]));
    // nation-07 is 9 short and nation-02 is 2 short: nation-07 is drawn far more often.
    expect(draws.filter((n) => n === "nation-07").length).toBeGreaterThan(draws.filter((n) => n === "nation-02").length * 2);
    expect(Array.from({ length: 400 }, (_, i) => leanedPlayerNation("nation-03", twoShort, SEED, 2, `py-draw-${i}`))).toEqual(draws);
  });

  it("moves a short nation's pool upward at a rollover, and only by created players", () => {
    // A rollover's academy class: three prospects for each of the 24 clubs.
    const created = T20_TIERED_LEAGUE_COMPETITION.teamIds.flatMap((teamId) => [1, 2, 3].map((k) => ({ playerId: `py-s002-${teamId}-${k}`, source: "YOUTH_PROSPECT" as const, teamId })));
    const without = appendNationalityEntries([], created, { nationPack, baseSeed: SEED, seasonNumber: 2 });
    const withLean = appendNationalityEntries([], created, { nationPack, baseSeed: SEED, seasonNumber: 2, poolCounts: counts });
    const per = (ledger: typeof without, n: string) => ledger.filter((e) => e.nationId === n).length;
    expect(per(without, "nation-07")).toBe(9);
    expect(51 + per(withLean, "nation-07")).toBeGreaterThanOrEqual(NATION_POOL_TARGET);
    expect(per(withLean, "nation-07")).toBeGreaterThan(per(without, "nation-07"));
    expect(per(withLean, "nation-03")).toBeLessThan(per(without, "nation-03"));
    expect(withLean).toHaveLength(72);
    // Repeatable byte for byte; the reasons and the academy club stay as recorded.
    expect(appendNationalityEntries([], created, { nationPack, baseSeed: SEED, seasonNumber: 2, poolCounts: counts })).toEqual(withLean);
    expect(withLean.every((e) => e.reason === "YOUTH_PROSPECT" && e.sourceTeamId !== null)).toBe(true);
    // Counting the pools: pack players by the pack, created players by the ledger.
    const poolNow = nationPoolCounts(world.players, nationPack, ledgerNationality(withLean));
    expect(Object.values(poolNow)).toEqual(NATIONS.map(() => 60));
  });
});

// ----- The call-up search and the short squad, on a constructed world --------------------------------------------

const template = (role: Player["role"]) => world.players.find((p) => p.role === role)!;
function makePlayer(playerId: string, role: Player["role"], batting: number, bowling: number): Player {
  const base = structuredClone(template(role));
  const t20 = base.skills.T20;
  Object.assign(t20, { timing: batting, power: batting, defence: batting, rotation: batting, control: bowling, movement: bowling, variation: bowling });
  return { ...base, playerId, name: `Test ${playerId}` };
}

/**
 * Nation-01 draws on two clubs. Club A (`team-01`) can release one player in all: A1, the nation's best batter, and A2,
 * one of its only five bowlers. Policy V2 bats A1 first, so the pass-over rule leaves out A2 and is then a bowler
 * short; the fuller search leaves out A1 instead. Every other nation has a deep club of its own.
 */
function constructedWorld(clubASize: 14 | 15) {
  const players: Player[] = [];
  const nationality: Record<string, NationId> = {};
  const teams: { teamId: string; squadIds: string[] }[] = [];
  const add = (teamId: string, p: Player, nation: NationId | null) => {
    players.push(p);
    if (nation) nationality[p.playerId] = nation;
    let team = teams.find((t) => t.teamId === teamId);
    if (!team) { team = { teamId, squadIds: [] }; teams.push(team); }
    team.squadIds.push(p.playerId);
  };
  add("team-01", makePlayer("a1", "BATTER", 90, 10), "nation-01");
  add("team-01", makePlayer("a2", "BOWLER", 20, 80), "nation-01");
  const aFillers = clubASize - 2;
  for (let i = 0; i < aFillers; i += 1) add("team-01", makePlayer(`af${i}`, i < 2 ? "KEEPER" : i < 9 ? "BOWLER" : "BATTER", 40, 40), null);
  add("team-02", makePlayer("k1", "KEEPER", 60, 10), "nation-01");
  for (let i = 1; i <= 4; i += 1) add("team-02", makePlayer(`b${i}`, "BOWLER", 20, 70 - i), "nation-01");
  for (let i = 5; i <= 12; i += 1) add("team-02", makePlayer(`b${i}`, "BATTER", 70 - i, 10), "nation-01");
  for (let i = 0; i < 17; i += 1) add("team-02", makePlayer(`bf${i}`, i < 2 ? "KEEPER" : i < 10 ? "BOWLER" : "BATTER", 40, 40), null);
  NATIONS.slice(1).forEach((nation, n) => {
    const teamId = `team-${String(n + 3).padStart(2, "0")}`;
    for (let i = 0; i < 32; i += 1) add(teamId, makePlayer(`n${n + 2}-${i}`, i < 3 ? "KEEPER" : i < 17 ? "BOWLER" : "BATTER", 50 + (i % 7), 50 + (i % 5)), nation);
  });
  const fakePack = { ...nationPack, nationality } as NationPack;
  const calendar = generateInternationalCalendar({ seasonId: "s-test", gameId: "g-test", seasonNumber: 1, seasonSeed: SEED, startDate: "2027-03-01", nationPack });
  const input: NameWindowInput = {
    world: { teams: teams as unknown as WorldPack["teams"], players }, nationPack: fakePack, calendar, windowIndex: 1,
    careerState: { currentDate: calendar.windows[0]!.namingDate, playerConditions: [], playerReadiness: [] },
  };
  return input;
}

describe("the call-up search and the short squad (owner decisions 25.2 and 25.4)", () => {
  it("finds a legal squad where the pass-over rule fails, and names a short squad of 11", () => {
    const named = nameWindowSquads(constructedWorld(15));
    const n1 = named.squads.find((s) => s.nationId === "nation-01")!;
    expect(n1.fullerSearch).toBeDefined();
    expect(n1.fullerSearch!.elevensTried).toBeGreaterThan(1);
    expect(n1.playerIds).toContain("a2");
    expect(n1.playerIds).not.toContain("a1");
    // No second keeper and no spare bowler can be found: the short squad of 11.
    expect(n1.playerIds).toHaveLength(11);
    expect([n1.keeperCoverId, n1.bowlerCoverId]).toEqual([null, null]);
    // The player the search left out is recorded as a protection hit, against club A.
    expect(named.protectionHits.filter((h) => h.nationId === "nation-01")).toEqual([
      { windowIndex: 1, nationId: "nation-01", playerId: "a1", clubTeamId: "team-01", reason: "MIN_AVAILABLE_PLAYERS", stage: "ELEVEN" },
    ]);
    // Club A keeps 14 players.
    const called = new Set(named.entries.map((e) => e.playerId));
    expect(constructedWorld(15).world.teams[0]!.squadIds.filter((id) => !called.has(id))).toHaveLength(14);
  });

  it("keeps the pass-over rule's squad wherever that rule succeeds, with no search recorded", () => {
    const named = nameWindowSquads(constructedWorld(15));
    for (const squad of named.squads.filter((s) => s.nationId !== "nation-01")) {
      expect(squad.fullerSearch).toBeUndefined();
      expect("fullerSearch" in squad).toBe(false);
      expect(squad.playerIds).toHaveLength(13);
    }
  });

  it("stops with a clear error when not even 11 can be named", () => {
    // Club A has 14 players, so it can release nobody: nation-01 has four available bowlers.
    expect(() => nameWindowSquads(constructedWorld(14))).toThrow(/INTERNATIONAL_SQUAD_BELOW_MINIMUM:nation-01:window-1: no legal eleven under club protection/);
  });

  it("is deterministic: the same input names the same squads, byte for byte", () => {
    expect(hash(nameWindowSquads(constructedWorld(15)))).toBe(hash(nameWindowSquads(constructedWorld(15))));
  });
});
