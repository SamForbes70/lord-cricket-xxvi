/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md; owner items 54 and 58 to 65): scouted
 * estimates for the three-tier career.
 *
 * The first part checks the pure rules without playing: the widths of owner item 63, the range placement of item 64
 * (seeded, deterministic, always holding the true value, each narrower range inside the one before, so the intersection
 * of every range so far is the current one), the own squad known exactly (item 61), the computer club's level and the
 * 10% rule (items 58 and 63), and the V10 to V11 migration.
 *
 * The second part plays season 1 of a new world state V11 career (stage 3 part B's world, seed and club) and checks the
 * pre-season of season 2: the scouting fees in the cash ledger (entry V2, `SCOUTING_FEE`), each computer club's level
 * from its cash, the knowledge carried forward (matches seen, ranges nested or fresh), and the export V12 round trip.
 * The match screen's and replay's redaction (item 65) is checked on one of the season's kept matches. About 110 s on a
 * Linux container, most of it the one season; each match day awaits a real timer (tests/unit/event-loop-turns.ts).
 *
 * Import of V9, V10 and V11 files stays covered by tests/unit/tiered-persistence.test.ts (V9) and
 * tests/unit/tiered-user-match.test.ts (V10 and V11).
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import {
  CLUB_CASH_LEDGER_ENTRY_V2_VERSION, PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V10_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION,
  TieredScoutingStateV1Schema, type ScoutingKnowledgeEntry, type ScoutingLevel, type TieredScoutingStateV1, type PersistentWorldStateV10, type PersistentWorldStateV11,
} from "@lcxxvi/contracts/tiered";
import { TIERED_SCOUTING_CONFIG_V1 } from "@lcxxvi/data/tiered";
import { parseZip } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { inspectDelivery, replayCompletedLifecycleMatchEventArchive, type T20Session } from "@lcxxvi/simulation";
import {
  SCOUTED_RATINGS, advanceTieredWorldSeasonAsync, computerScoutingLevel, createInitialTieredScoutingState, createNewTieredWorldState, estimatedRoleRating,
  knowledgeOf, livePlayersOf, migrateTieredWorldStateV10ToV11, nextKnowledgeEntry, placeScoutedRange, rangesOfEntry, scoutPlayerForClub, scoutingRangeWidth,
  sealTieredScoutingState, trueScoutedRatings, userScoutingLevel, validateTieredScoutingState, verifyTieredWorldBytes, type RatingRange, type TieredWorldSeasonAdvance,
} from "@lcxxvi/simulation/tiered";
import { hideInspectionRatings } from "../../apps/web/src/match/scouted-inspection.js";
import { scoutMatchReply, tieredHiddenPlayerIds } from "../../apps/web/src/match/scouted-match-view.js";
import { CAREER_LAUNCH_V6_TIERED } from "../../apps/web/src/match/protocol.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));

/** Stage 3 part B's pinned run: the same world, career, seed, date and club, started as world state V11. */
const CAREER = {
  worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed: "lcxxvi-step5-stage3b-run-v1", startDate: "2027-03-01",
  world, nationPack, controlledTeamId: "team-17",
} as const;
const CONFIG = TIERED_SCOUTING_CONFIG_V1;
const OWNER = "owner-a";
const BIG = 1024 * 1024 * 1024;
const EXPORTED_AT = "2028-02-01T00:00:00.000Z";

/** A small seeded generator for the property checks (mulberry32), so every run checks the same cases. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
const inside = (inner: RatingRange, outer: RatingRange) => outer[0] <= inner[0] && inner[1] <= outer[1];
const holds = (r: RatingRange, v: number) => r[0] <= v && v <= r[1];

describe("owner item 63: the levels, widths and the computer club's rule", () => {
  it("is the owner-approved config: BASIC 0k (20, floor 8), GOOD 300k (14, 6), ELITE 750k (8, 4), 0.5 a match to 24, 10% of cash", () => {
    expect(CONFIG.levels.map((l) => [l.level, l.feeK, l.baseWidth, l.floorWidth])).toEqual([["BASIC", 0, 20, 8], ["GOOD", 300, 14, 6], ["ELITE", 750, 8, 4]]);
    expect(CONFIG.narrowTenthsPerMatchSeen).toBe(5);
    expect(CONFIG.matchesSeenCap).toBe(24);
    expect(CONFIG.computerFeeShareOfCashPercent).toBe(10);
  });

  it("narrows half a point a match seen, to the floor, and no further after 24 matches", () => {
    expect([0, 1, 2, 10, 23, 24, 40].map((n) => scoutingRangeWidth(CONFIG, "BASIC", n))).toEqual([20, 20, 19, 15, 9, 8, 8]);
    expect([0, 2, 10, 16, 24, 40].map((n) => scoutingRangeWidth(CONFIG, "GOOD", n))).toEqual([14, 13, 9, 6, 6, 6]);
    expect([0, 2, 8, 24].map((n) => scoutingRangeWidth(CONFIG, "ELITE", n))).toEqual([8, 7, 4, 4]);
  });

  it("a computer club buys the dearest level costing at most 10% of its cash", () => {
    const cases: [number, ScoutingLevel][] = [[0, "BASIC"], [2_999, "BASIC"], [3_000, "GOOD"], [7_499, "GOOD"], [7_500, "ELITE"], [100_000, "ELITE"]];
    for (const [cashK, level] of cases) expect([cashK, computerScoutingLevel(CONFIG, cashK)]).toEqual([cashK, level]);
  });

  it("the user's club buys its standing order, or the dearest level its cash covers below it", () => {
    expect(userScoutingLevel(CONFIG, "ELITE", 10_000)).toBe("ELITE");
    expect(userScoutingLevel(CONFIG, "ELITE", 749)).toBe("GOOD");
    expect(userScoutingLevel(CONFIG, "ELITE", 299)).toBe("BASIC");
    expect(userScoutingLevel(CONFIG, "GOOD", 10_000)).toBe("GOOD");
    expect(userScoutingLevel(CONFIG, "BASIC", 10_000)).toBe("BASIC");
  });
});

describe("owner item 64: each range is placed at random inside the one before and always holds the true value", () => {
  it("is deterministic, the target width, and holds the true value, from no range and from any range that holds it", () => {
    const next = prng(64);
    for (let i = 0; i < 20_000; i += 1) {
      const truth = next() % 101;
      const width = 1 + (next() % 20);
      const draw = next();
      const fresh = placeScoutedRange(null, truth, width, draw);
      expect(placeScoutedRange(null, truth, width, draw)).toEqual(fresh);
      expect(fresh[1] - fresh[0]).toBe(width);
      expect(holds(fresh, truth) && fresh[0] >= 0 && fresh[1] <= 100).toBe(true);
      const narrower = placeScoutedRange(fresh, truth, Math.max(1, width - 1 - (next() % 4)), next());
      expect(inside(narrower, fresh) && holds(narrower, truth)).toBe(true);
    }
  });

  it("keeps a range that holds the true value and is no wider than the target; starts afresh when the value has left it", () => {
    expect(placeScoutedRange([40, 48], 44, 8, 123)).toEqual([40, 48]);
    expect(placeScoutedRange([40, 46], 44, 8, 123)).toEqual([40, 46]);
    const fresh = placeScoutedRange([40, 48], 60, 8, 0x8000_0000);
    expect(holds(fresh, 60) && fresh[1] - fresh[0] === 8).toBe(true);
  });

  it("draws every placement that holds the true value, evenly, and no other", () => {
    // Previous [30, 50], true 41, width 6: the low can be 35 to 41 (7 places); each a seventh of the draws.
    const counts = new Map<number, number>();
    for (let k = 0; k < 7_000; k += 1) {
      const r = placeScoutedRange([30, 50], 41, 6, Math.floor((k + 0.5) * (0x1_0000_0000 / 7_000)));
      counts.set(r[0], (counts.get(r[0]) ?? 0) + 1);
    }
    expect([...counts.keys()].sort((a, b) => a - b)).toEqual([35, 36, 37, 38, 39, 40, 41]);
    for (const n of counts.values()) expect(n).toBe(1_000);
  });

  it("a club's knowledge of a player, season after season: nested, holding the true value, and the intersection of every past range is the current one", () => {
    const players = world.players.slice(0, 60) as readonly Player[];
    const levels: ScoutingLevel[] = ["BASIC", "BASIC", "GOOD", "GOOD", "ELITE", "GOOD", "ELITE", "ELITE", "ELITE", "ELITE"];
    let nested = 0;
    for (const teamId of ["team-01", "team-17"]) {
      for (const player of players) {
        const truth = trueScoutedRatings(player);
        let previous: ScoutingKnowledgeEntry | null = null;
        const past: Record<string, RatingRange[]> = { batting: [], bowling: [], fielding: [], keeping: [] };
        levels.forEach((level, s) => {
          const input = { config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: s + 1, teamId, level, previous, seenAdded: 3, player };
          const entry = nextKnowledgeEntry(input);
          expect(nextKnowledgeEntry(input)).toEqual(entry);
          expect(entry[1]).toBe(Math.min(24, 3 * (s + 1)));
          const ranges = rangesOfEntry(entry);
          for (const rating of SCOUTED_RATINGS) {
            const r = ranges[rating];
            expect(holds(r, truth[rating])).toBe(true);
            expect(r[1] - r[0]).toBeLessThanOrEqual(scoutingRangeWidth(CONFIG, level, entry[1]));
            const before = past[rating]!.at(-1);
            if (before) { expect(inside(r, before)).toBe(true); if (r[1] - r[0] < before[1] - before[0]) nested += 1; }
            past[rating]!.push(r);
            const meet = past[rating]!.reduce<RatingRange>((a, b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])], [0, 100]);
            expect(meet).toEqual(r);
          }
          previous = entry;
        });
      }
    }
    expect(nested).toBeGreaterThan(1_000);
  });

  it("is drawn for each club, so two clubs at the same level hold different ranges for the same player", () => {
    const players = world.players.slice(0, 40) as readonly Player[];
    const a = players.map((player) => nextKnowledgeEntry({ config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: 1, teamId: "team-01", level: "BASIC", previous: null, seenAdded: 0, player }));
    const b = players.map((player) => nextKnowledgeEntry({ config: CONFIG, baseSeed: CAREER.baseSeed, seasonNumber: 1, teamId: "team-02", level: "BASIC", previous: null, seenAdded: 0, player }));
    expect(a.filter((e, i) => canonicalJson(e) !== canonicalJson(b[i])).length).toBeGreaterThan(30);
  });
});

describe("owner items 61 and 54: the own squad exactly, every other player as ranges", () => {
  it("a club sees its own players exactly, others by its stored ranges, and a player it holds nothing for as unknown", () => {
    const team = world.teams.find((t) => t.teamId === "team-17")!;
    const players = world.players as readonly Player[];
    const scouting = createInitialTieredScoutingState({ teamIds: world.teams.map((t) => t.teamId), seasonNumber: 1, basis: "CAREER_START", baseSeed: CAREER.baseSeed, players });
    const knowledge = knowledgeOf(scouting.clubs.find((c) => c.teamId === "team-17")!);
    const own = new Set(team.squadIds);
    for (const player of players) {
      const seen = scoutPlayerForClub({ player, ownSquadIds: own, knowledge })!;
      const truth = trueScoutedRatings(player);
      for (const rating of SCOUTED_RATINGS) {
        if (own.has(player.playerId)) expect(seen.ratings[rating]).toEqual([truth[rating], truth[rating]]);
        else { expect(holds(seen.ratings[rating], truth[rating])).toBe(true); expect(seen.ratings[rating][1] - seen.ratings[rating][0]).toBe(20); }
      }
      expect(seen.exact).toBe(own.has(player.playerId));
    }
    expect(scoutPlayerForClub({ player: { ...players[0]!, playerId: "p-new" }, ownSquadIds: own, knowledge })).toBeNull();
    // The computer's belief is the middle of its ranges: within half a range of the truth, never the truth read directly.
    const other = players.find((p) => !own.has(p.playerId))!;
    const belief = estimatedRoleRating(other.role, scoutPlayerForClub({ player: other, ownSquadIds: own, knowledge })!);
    expect(Number.isInteger(belief)).toBe(true);
  });

  it("refuses a stored range that does not hold the true value, or is wider than the level allows", () => {
    const players = world.players as readonly Player[];
    const teamIds = world.teams.map((t) => t.teamId);
    const scouting = createInitialTieredScoutingState({ teamIds, seasonNumber: 1, basis: "CAREER_START", baseSeed: CAREER.baseSeed, players });
    const fees = new Map<string, number>();
    expect(validateTieredScoutingState(scouting, { seasonNumber: 1, teamIds, seasonFeesK: fees, players })).toEqual(scouting);
    const change = (edit: (e: ScoutingKnowledgeEntry) => ScoutingKnowledgeEntry): TieredScoutingStateV1 => {
      const { scoutingSha256: _h, ...core } = scouting;
      void _h;
      return sealTieredScoutingState({ ...core, clubs: core.clubs.map((c, i) => (i === 0 ? { ...c, known: c.known.map((e, j) => (j === 0 ? edit(e) : e)) } : c)) });
    };
    const truth = trueScoutedRatings([...players].sort((a, b) => (a.playerId < b.playerId ? -1 : 1))[0]!).batting;
    const missing = change((e) => [e[0], e[1], truth + 1, Math.min(100, truth + 9), e[4], e[5], e[6], e[7], e[8], e[9]]);
    expect(() => validateTieredScoutingState(missing, { seasonNumber: 1, teamIds, seasonFeesK: fees, players })).toThrow(/LC_TIERED_SCOUTING_RANGE/);
    const wide = change((e) => [e[0], e[1], Math.max(0, truth - 15), Math.min(100, truth + 15), e[4], e[5], e[6], e[7], e[8], e[9]]);
    expect(() => validateTieredScoutingState(wide, { seasonNumber: 1, teamIds, seasonFeesK: fees, players })).toThrow(/LC_TIERED_SCOUTING_RANGE/);
  });
});

describe("the V10 to V11 migration", () => {
  it("keeps every field, makes the economy V3 with the same balances, and starts every club at BASIC with fresh ranges", () => {
    const v10 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V10_VERSION }).state as PersistentWorldStateV10;
    const v11 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION }).state as PersistentWorldStateV11;
    const migrated = migrateTieredWorldStateV10ToV11(v10);
    expect(migrated.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V11_VERSION);
    expect(canonicalJson(migrateTieredWorldStateV10ToV11(v10))).toBe(canonicalJson(migrated));
    const { scouting, economy, stateSha256: _a, worldStateVersion: _b, ...rest } = migrated;
    const { economy: economy10, stateSha256: _c, worldStateVersion: _d, ...rest10 } = v10;
    void _a; void _b; void _c; void _d;
    expect(canonicalJson(rest)).toBe(canonicalJson(rest10));
    expect(canonicalJson(economy.cash.balances)).toBe(canonicalJson(economy10.cash.balances));
    expect(canonicalJson(economy.cash.ledger)).toBe(canonicalJson(economy10.cash.ledger));
    expect(scouting.clubs.every((c) => c.level === "BASIC" && c.feeK === 0 && c.basis === "MIGRATION")).toBe(true);
    // The ranges are those a new V11 career of the same seed starts with.
    expect(canonicalJson(scouting.clubs.map((c) => c.known))).toBe(canonicalJson(v11.scouting.clubs.map((c) => c.known)));
    expect(scouting.clubs[0]!.known.length).toBe(livePlayersOf(v10.lifecycle, v10.economy).length);
  });
});

let initial: ReturnType<typeof createNewTieredWorldState>;
let advance: TieredWorldSeasonAdvance;

describe("a world state V11 career plays season 1 and buys its scouting for season 2", () => {
  beforeAll(async () => {
    initial = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION });
    advance = await advanceTieredWorldSeasonAsync({ state: initial.state, nationPack }, async () => { await turn(); });
  }, 900_000);

  it("charges each club's scouting fee as a V2 cash entry, at the level the 10% rule gives a computer club", () => {
    const s1 = initial.state as PersistentWorldStateV11;
    const s2 = advance.state as PersistentWorldStateV11;
    expect(s2.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V11_VERSION);
    expect(s2.currentSeasonNumber).toBe(2);
    expect(s1.scouting.clubs.every((c) => c.level === "BASIC" && c.basis === "CAREER_START")).toBe(true);
    const scouting = s2.scouting;
    expect(scouting.seasonNumber).toBe(2);
    const fees = s2.economy.cash.ledger.filter((e) => e.type === "SCOUTING_FEE");
    expect(fees.every((e) => e.ledgerEntryVersion === CLUB_CASH_LEDGER_ENTRY_V2_VERSION && e.seasonNumber === 2 && e.creditK === 0)).toBe(true);
    const balance = new Map(s2.economy.cash.balances.map((b) => [b.teamId, b.balanceK]));
    const levels: Record<string, number> = {};
    for (const club of scouting.clubs) {
      const charged = fees.filter((e) => e.teamId === club.teamId);
      expect(charged.reduce((t, e) => t + e.debitK, 0)).toBe(club.feeK);
      expect(charged.length).toBe(club.feeK > 0 ? 1 : 0);
      const cashBefore = balance.get(club.teamId)! + club.feeK;
      if (club.teamId === CAREER.controlledTeamId) {
        expect(club.basis).toBe("USER_SETTING");
        expect(club.level).toBe(userScoutingLevel(CONFIG, scouting.userLevelSetting, cashBefore));
      } else {
        expect(club.basis).toBe("COMPUTER_POLICY");
        expect(club.level).toBe(computerScoutingLevel(CONFIG, cashBefore));
      }
      levels[club.level] = (levels[club.level] ?? 0) + 1;
    }
    // Reported in the stage report: how many clubs bought each level for season 2.
    console.log(`stage 7A season 2 levels: ${JSON.stringify(levels)}; fees ${fees.length}, total ${fees.reduce((t, e) => t + e.debitK, 0)}k`);
    // The V1 entries are kept as they were: the season 1 ledger is a prefix of the season 2 one.
    const v1 = s1.economy.cash.ledger;
    expect(canonicalJson(s2.economy.cash.ledger.slice(0, v1.length).filter((e) => e.seasonNumber === 1))).toBe(canonicalJson(v1.filter((e) => e.seasonNumber === 1)));
  });

  it("carries each club's knowledge forward: matches seen added, ranges nested inside the last or fresh where the true value moved", () => {
    const s1 = initial.state as PersistentWorldStateV11;
    const s2 = advance.state as PersistentWorldStateV11;
    const players2 = livePlayersOf(s2.lifecycle, s2.economy);
    expect(validateTieredScoutingState(s2.scouting, {
      seasonNumber: 2, teamIds: s2.scouting.clubs.map((c) => c.teamId),
      seasonFeesK: new Map(s2.scouting.clubs.map((c) => [c.teamId, c.feeK])), players: players2,
    })).toEqual(s2.scouting);
    const byId2 = new Map(players2.map((p) => [p.playerId, p]));
    let nested = 0, fresh = 0, kept = 0, seenSome = 0;
    for (const club of s2.scouting.clubs) {
      const before = knowledgeOf(s1.scouting.clubs.find((c) => c.teamId === club.teamId)!);
      for (const entry of club.known) {
        const prev = before.get(entry[0]);
        if (!prev) continue;
        expect(entry[1]).toBeGreaterThanOrEqual(prev[1]);
        if (entry[1] > 0) seenSome += 1;
        const truth = trueScoutedRatings(byId2.get(entry[0])!);
        const now = rangesOfEntry(entry), then = rangesOfEntry(prev);
        for (const rating of SCOUTED_RATINGS) {
          if (holds(then[rating], truth[rating])) {
            expect(inside(now[rating], then[rating])).toBe(true);
            if (canonicalJson(now[rating]) === canonicalJson(then[rating])) kept += 1; else nested += 1;
          } else {
            fresh += 1;
          }
        }
      }
    }
    console.log(`stage 7A season 2 ranges: nested ${nested}, kept ${kept}, fresh (true value moved) ${fresh}; entries with matches seen ${seenSome}`);
    expect(nested).toBeGreaterThan(0);
    expect(seenSome).toBeGreaterThan(1_000);
    // Size of the scouting state in the save.
    console.log(`stage 7A scouting state: ${canonicalJson(s2.scouting).length} bytes canonical, ${s2.scouting.clubs[0]!.known.length} players a club`);
    expect(TieredScoutingStateV1Schema.parse(s2.scouting)).toEqual(s2.scouting);
  });

  it("exports V12 and imports it byte-stable; V11 export refuses a V11 career", async () => {
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("v11", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "v11", kind: "MANUAL", title: "Stage 7A", expectedRevision: null, state: initial.state, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [initial.seasonPack] });
    await repo.commit({
      saveId: "v11", kind: "MANUAL", title: "Stage 7A", expectedRevision: 0, state: advance.state, ownerId: OWNER, now: 2_000, updatedAt: "2028-03-01T00:00:00.000Z",
      completedRecords: [advance.completedRecord], digestSets: [advance.digestSet], archives: advance.archives, rosterPacks: advance.rosterPacks,
    });
    const v12 = await repo.exportPortableCurrentStreamed("v11", EXPORTED_AT);
    const manifest = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(parseZip(bytes, BIG, BIG).get("manifest.json")!));
    expect(manifest(v12).archiveVersion).toBe(PERSISTENT_WORLD_PORTABLE_V12_ARCHIVE_VERSION);
    expect(manifest(v12).stateVersion).toBe(PERSISTENT_WORLD_STATE_V11_VERSION);
    await expect(repo.exportPortableV11Streamed("v11", EXPORTED_AT)).rejects.toThrow(TIERED_EXPORT_V11_REQUIRES_WORLD_STATE_V10);
    await expect(TieredWorldRepository.readPortableV11Prepared(v12)).rejects.toThrow(/IMPORT_ARCHIVE_VERSION/);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await fresh.importPortableStreamed(v12, { saveId: "v11", title: "Stage 7A", ownerId: OWNER, now: 3_000, updatedAt: "2028-03-01T00:00:00.000Z" });
    expect(imported.summary.stateSha256).toBe(advance.state.stateSha256);
    expect(canonicalJson((await fresh.load("v11"))!.state)).toBe(canonicalJson(advance.state));
    const entries = (bytes: Uint8Array) => [...parseZip(bytes, BIG, BIG).entries()].filter(([name]) => name !== "manifest.json");
    expect(entries(await fresh.exportPortableV12Streamed("v11", EXPORTED_AT))).toEqual(entries(v12));
  }, 300_000);

  it("item 65: no true rating of another club's player leaves the match worker or the replay's inspector", () => {
    const archive = advance.archives.find((a) => "rosterPackSha256" in a)!;
    let session: T20Session | null = null;
    for (const pack of advance.rosterPacks) {
      try { session = replayCompletedLifecycleMatchEventArchive(archive, pack).session as T20Session; break; } catch { /* another pack */ }
    }
    expect(session).not.toBeNull();
    const teams = (session as unknown as { setup: { teams: { teamId: string; playerIds: string[] }[] } }).setup.teams;
    const [own, other] = teams as unknown as { teamId: string; playerIds: string[] }[];
    const fixture = { launchVersion: CAREER_LAUNCH_V6_TIERED, managedTeamId: own!.teamId, selections: [own, other] } as never;
    const hidden = tieredHiddenPlayerIds(fixture)!;
    expect([...hidden].sort()).toEqual([...other!.playerIds].sort());
    const RATING_KEYS = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement", "variation", "effectiveMovementBp", "keeping"];
    const deliveries = session!.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.sequence);
    expect(deliveries.length).toBeGreaterThan(200);
    for (const sequence of deliveries.filter((_, i) => i % 5 === 0)) {
      const raw = inspectDelivery(session!, sequence);
      const reply = scoutMatchReply({ type: "INSPECTION", deliveryInspection: raw } as never, fixture) as { deliveryInspection: ReturnType<typeof hideInspectionRatings> };
      const shown = reply.deliveryInspection;
      if (shown.status !== "VERIFIED") continue;
      const f = shown.factors as unknown as Record<string, Record<string, unknown>>;
      const leaks = [
        ...(hidden.has(String(f.batter!.playerId)) ? RATING_KEYS.filter((k) => k in f.batter!) : []),
        ...(hidden.has(String(f.bowler!.playerId)) ? RATING_KEYS.filter((k) => k in f.bowler! || k in f.conditions!) : []),
        ...(hidden.has(String(f.field!.keeperId)) ? RATING_KEYS.filter((k) => k in f.field!) : []),
      ];
      expect(leaks).toEqual([]);
      // Every ball has a player of the other club in it, so every inspection is flagged.
      expect(shown.hidden?.batter || shown.hidden?.bowler).toBe(true);
      // The chances and draws the engine used stay, and so does the own side's ratings.
      expect(canonicalJson((shown as { outcomes?: unknown }).outcomes)).toBe(canonicalJson((raw as { outcomes?: unknown }).outcomes));
      if (!hidden.has(String(f.batter!.playerId))) expect("defence" in f.batter!).toBe(true);
    }
    // A view: the other club's batting ratings and styles go, the own side's stay; a finished match loses its session.
    const view = {
      candidates: [{ id: own!.playerIds[0], batting: { power: 1, rotation: 2, defence: 3 } }, { id: other!.playerIds[0], batting: { power: 4, rotation: 5, defence: 6 } }],
      playingStyles: { [own!.playerIds[0]!]: { batting: "A" }, [other!.playerIds[0]!]: { batting: "B" } },
    };
    const out = scoutMatchReply({ type: "STATE", view, careerResult: { completedSession: { x: 1 }, other: 2 } } as never, fixture) as unknown as {
      view: typeof view; careerResult: Record<string, unknown>;
    };
    expect(out.view.candidates[0]).toEqual(view.candidates[0]);
    expect("batting" in out.view.candidates[1]!).toBe(false);
    expect(Object.keys(out.view.playingStyles)).toEqual([own!.playerIds[0]]);
    expect(out.careerResult).toEqual({ other: 2 });
    // A match that is not a three-tier fixture passes unchanged.
    expect(scoutMatchReply({ type: "STATE", view } as never, null)).toEqual({ type: "STATE", view });
  });
});
