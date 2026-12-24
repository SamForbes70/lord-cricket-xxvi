/**
 * Plan step 5, stage 3 part A: one full headless multi-tier season (168 tier fixtures and 24 internationals) and its
 * invariants (docs/pavilion/step5/STAGE3A_SEASON_SIMULATION.md). About 90 s on a Linux container; the season awaits a
 * real timer after each day, so the worker's event loop turns (tests/unit/event-loop-turns.ts).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seasonTableAfter } from "@lcxxvi/projections";
import {
  appliedMatchFromResult, playTieredSeasonAsync, tieredSeasonResultBytes, tieredSeasonSteps, verifyTieredWorldBytes,
  type TieredSeasonInput, type TieredSeasonProgress, type TieredSeasonResult,
} from "@lcxxvi/simulation/tiered";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import type { T20TierMatchCompletion } from "@lcxxvi/contracts/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
const INPUT: TieredSeasonInput = {
  worldId: "world-stage3a-test", careerId: "career-stage3a-test", seasonNumber: 1, seasonSeed: "lcxxvi-step5-stage3a-season-test-v1",
  startDate: "2027-03-01", world, nationPack, tiers: T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredSeasonInput["tiers"],
  managedTeamId: "team-17",
};
/** The season this input produces, pinned: same seed, same season, byte for byte, on every machine. */
const EXPECTED_RESULT_SHA256 = "326409e6e24ad5fc43975329f4856ef3bc0cb5706d561b48b300942e9e091b53";
const CHECKPOINT_DAY = 13;

describe("a full multi-tier season", () => {
  let result: TieredSeasonResult;
  const progress: TieredSeasonProgress[] = [];

  it("plays 168 tier fixtures and 24 internationals end to end", async () => {
    result = await playTieredSeasonAsync(INPUT, async (step) => { progress.push(step); await turn(); });
    expect(result.tierCompletions.map((list) => list.length)).toEqual([56, 56, 56]);
    expect(result.internationalCompletions).toHaveLength(24);
    expect(result.careerState.appliedMatchConditions).toHaveLength(192);
    expect(progress).toHaveLength(40);
    expect(result.modelId).toBe("calibrated-t20-03");
  }, 900_000);

  it("is the pinned season, byte for byte, and a second run reproduces its days exactly", async () => {
    expect(result.resultSha256).toBe(EXPECTED_RESULT_SHA256);
    expect(tieredSeasonResultBytes(result).length).toBeGreaterThan(1_000_000);
    // A second run from the same input, to the end of the first international day.
    const steps = tieredSeasonSteps(INPUT);
    let step = steps.next();
    for (; !step.done && step.value.dayOffset < CHECKPOINT_DAY; step = steps.next()) await turn();
    expect(step.done).toBe(false);
    expect(step.value).toEqual(progress[CHECKPOINT_DAY]);
    expect((step.value as TieredSeasonProgress).internationalsPlayed).toBe(4);
  }, 900_000);

  it("never leaves a club with fewer than 11 available players, and keeps every id unique", () => {
    expect(result.minimumAvailableForAnyFixture).toBeGreaterThanOrEqual(11);
    expect(Object.keys(result.minimumAvailableByClub)).toHaveLength(24);
    const ids = [...result.schedules.flatMap((s) => s.fixtures.flatMap((f) => [f.fixtureId, f.matchId])), ...result.calendar.fixtures.flatMap((f) => [f.internationalFixtureId, f.matchId])];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(384);
  });

  it("keeps called-up players out of their clubs' fixtures in the window, and protects every club", () => {
    const byId = new Map(world.players.map((p) => [p.playerId, p]));
    for (const entry of result.callUps.entries) {
      const tier = result.tierCompletions.flat().filter((c) => c.matchDayDate >= entry.startDate && c.matchDayDate <= entry.endDate);
      expect(tier.length).toBe(24);
      for (const c of tier) expect((c as T20TierMatchCompletion).selectedTeams.flatMap((t) => t.playerIds)).not.toContain(entry.playerId);
    }
    for (const w of [1, 2] as const) {
      expect(result.squads.filter((q) => q.windowIndex === w)).toHaveLength(8);
      for (const team of world.teams) {
        const called = new Set(result.callUps.entries.filter((e) => e.windowIndex === w && e.clubTeamId === team.teamId).map((e) => e.playerId));
        const left = team.squadIds.filter((id) => !called.has(id)).map((id) => byId.get(id)!);
        expect(left.length).toBeGreaterThanOrEqual(14);
        expect(left.some((p) => p.role === "KEEPER")).toBe(true);
        expect(left.filter((p) => p.bowlingStyle !== null && (p.role === "BOWLER" || p.role === "ALLROUNDER")).length).toBeGreaterThanOrEqual(6);
      }
    }
    // Internationals pick only from their nation's named squad.
    for (const c of result.internationalCompletions) {
      for (const side of c.selectedTeams) {
        const squad = result.squads.find((q) => q.windowIndex === c.windowIndex && q.nationId === side.teamId)!;
        expect(side.playerIds.every((id) => squad.playerIds.includes(id))).toBe(true);
      }
    }
  });

  it("ranks each tier exactly as the projections package does, crowns the tier 1 winner and moves 2 and 2", () => {
    result.tables.forEach((table, i) => {
      expect(table).toEqual(seasonTableAfter(result.schedules[i]!.teamIds, (result.tierCompletions[i]! as readonly T20TierMatchCompletion[]).map(appliedMatchFromResult)));
      expect(table.every((row) => row.played === 14)).toBe(true);
    });
    expect(result.end.championTeamId).toBe(result.tables[0][0]!.teamId);
    const count = (from: string, to: string) => result.end.movements.filter((m) => m.fromTierId === from && m.toTierId === to).length;
    expect([count("tier-1", "tier-2"), count("tier-2", "tier-1"), count("tier-2", "tier-3"), count("tier-3", "tier-2")]).toEqual([2, 2, 2, 2]);
    expect(new Set(result.end.nextTiers.flat()).size).toBe(24);
    expect(result.nationsTable.reduce((n, row) => n + row.played, 0)).toBe(48);
  });

  it("keeps international statistics apart from club statistics", () => {
    const clubAppearances = result.tierCompletions.flat().length * 22;
    expect(result.clubStatistics.reduce((n, p) => n + p.matches, 0)).toBe(clubAppearances);
    expect(result.internationalStatistics.reduce((n, p) => n + p.matches, 0)).toBe(24 * 22);
    const clubRuns = (result.tierCompletions.flat() as readonly T20TierMatchCompletion[]).reduce((n, c) => n + c.scorecard.innings.reduce((m, i) => m + Object.values(i.batting).reduce((k, l) => k + l.runs, 0), 0), 0);
    expect(result.clubStatistics.reduce((n, p) => n + p.runs, 0)).toBe(clubRuns);
  });

  it("classifies archives by the keep rule and writes a digest for every match that does not keep one", () => {
    const keptClub = result.keepRecords.filter((k) => k.kind === "CLUB" && k.keepsArchive);
    expect(keptClub).toHaveLength(56);
    expect(keptClub.every((k) => k.tierId === result.managedTierId)).toBe(true);
    expect(result.managedTierId).toBe("tier-3");
    const keptInternationals = result.keepRecords.filter((k) => k.kind === "INTERNATIONAL" && k.keepsArchive).map((k) => k.fixtureId);
    for (const f of result.calendar.fixtures) {
      const nations = result.callUps.entries.filter((e) => e.windowIndex === f.windowIndex && e.clubTeamId === "team-17").map((e) => e.nationId);
      expect(keptInternationals.includes(f.internationalFixtureId)).toBe(nations.includes(f.hostNationId) || nations.includes(f.awayNationId));
    }
    const digested = new Set(result.digests.map((d) => d.fixtureId));
    for (const k of result.keepRecords) expect(digested.has(k.fixtureId)).toBe(!k.keepsArchive);
    expect(result.digests).toHaveLength(192 - result.keepRecords.filter((k) => k.keepsArchive).length);
  });
});
