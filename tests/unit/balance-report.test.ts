/**
 * Plan step 10, stage 10B (docs/pavilion/step10/STAGE10B_BALANCE_REPORT.md): the strength and age report. The shipped
 * worlds give the options page's published figures (section 1.5); each flag is tested at its threshold and either side;
 * an edited set and a tier swap change the report; and the "five seasons on" steps match a real season close.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WorldPackSchema, type WorldPack } from "@lcxxvi/contracts";
import { TIERED_WORLD_INITIAL_TIER_TEAM_IDS, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import {
  advancePlayerLifecycleAtSeasonClose, applyPlayerEditSet, newPlayerEditSet, playerAgeInSeason, setPlayerEditField, summarizeT20SkillAverages, type PlayerEditPath,
} from "@lcxxvi/simulation";
import { BALANCE_SKILL_KEYS, balanceSkillSum, expectedRatingStep, expectedSkillSum, strengthAndAgeReport as reportOf } from "@lcxxvi/simulation/balance";
import { applyWorldEditSet, createInitialTieredLifecycleState, recordTieredSeasonTraining, tieredLifecycleV2View, tieredWorldIdentity, worldEditSetCore, wrapPlayerEditSet } from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const pack = (id: string): WorldPack => WorldPackSchema.parse(JSON.parse(read(`packages/data/worlds/${id}.json`)));
const tiers = pack("fictional-tiers-24-01");
const eight = pack("fictional-eight-01");
/** The report, with the three-tier base's starting tiers for a 24-club world. */
const strengthAndAgeReport = (world: WorldPack, options: Parameters<typeof reportOf>[1] = {}) => reportOf(world, { ...(world.teams.length > 8 ? { tiers: TIERED_WORLD_INITIAL_TIER_TEAM_IDS } : {}), ...options });
const codes = (world: WorldPack) => strengthAndAgeReport(world).flags.map((flag) => `${flag.code}:${flag.teamId}`);

/**
 * A world with every club equal: eight clubs a tier, each player 60 in every rating less `drop` a tier, aged 28. Each
 * test then moves one club by a known amount.
 */
function level(base: WorldPack, drop = 1): WorldPack {
  const world = structuredClone(base);
  const tierOf = new Map(world.teams.flatMap((team, index) => team.squadIds.map((id) => [id, Math.floor(index / 8)] as const)));
  for (const player of world.players) {
    player.birthDate = "1999-01-01";
    player.role = "BATTER";
    for (const key of Object.keys(player.skills.T20!) as (keyof NonNullable<typeof player.skills.T20>)[]) player.skills.T20![key] = 60 - drop * (tierOf.get(player.playerId) ?? 0);
  }
  return world;
}
const squad = (world: WorldPack, teamId: string) => world.teams.find((team) => team.teamId === teamId)!.squadIds.map((id) => world.players.find((p) => p.playerId === id)!);
/** Adds `points` to a club's top 11 sum. */
function strengthen(world: WorldPack, teamId: string, points: number): WorldPack {
  const players = squad(world, teamId).slice(0, 11);
  for (let i = 0; i < points; i += 1) players[i % 11]!.skills.T20![BALANCE_SKILL_KEYS[Math.floor(i / 11) % 7]!] += 1;
  return world;
}
/** Takes `years` off the club's top 15 in total, one year at a time. */
function younger(world: WorldPack, teamId: string, years: number): WorldPack {
  const top = squad(world, teamId).sort((a, b) => balanceSkillSum(b) - balanceSkillSum(a) || (a.playerId < b.playerId ? -1 : 1)).slice(0, 15);
  for (let i = 0; i < years; i += 1) top[i % 15]!.birthDate = `${Number(top[i % 15]!.birthDate.slice(0, 4)) + 1}-01-01`;
  return world;
}

describe("the shipped worlds", () => {
  it("give the options page's figures for all three tiers, and flag team-05 as young and well ahead", () => {
    const report = strengthAndAgeReport(tiers);
    const rows = report.tiers.map((tier) => {
      const club = (id: string) => tier.clubs.find((item) => item.teamId === id)!;
      return [Math.round(tier.top11Mean), Math.round(tier.top11Sd), tier.leaderTeamId, club(tier.leaderTeamId).top11, tier.lead, Number((tier.leadOverMean / tier.top11Sd).toFixed(2)), Number(tier.meanAge.toFixed(1)), Number(club(tier.leaderTeamId).top15MeanAge.toFixed(1))];
    });
    // The page prints 4,002 for a mean of exactly 4,002.5 (the team-05 note prints 4,003).
    expect(report.tiers[0]!.top11Mean).toBe(4002.5);
    expect(rows).toEqual([
      [4003, 87, "team-05", 4145, 90, 1.63, 29.2, 25.1],
      [3939, 63, "team-16", 4040, 51, 1.59, 30.6, 29.1],
      [3804, 64, "team-17", 3903, 37, 1.54, 30.7, 32.3],
    ]);
    expect(report.tiers[0]!.clubs.find((club) => club.teamId === "team-05")).toMatchObject({ top15: 5509, aged25OrUnder: 9, aged31OrOver: 2 });
    expect(report.flags.filter((flag) => flag.code === "B1").map((flag) => flag.teamId)).toEqual(["team-05"]);
    expect(report.flags.find((flag) => flag.code === "B1")!.message).toContain("by 90 on the top 11, and its top 15 is 4.1 years younger");
    expect(report.flags.some((flag) => flag.code === "B3")).toBe(false);
  });

  it("raise B2 for team-05 and, just over the line, team-14; the eight-team world is one tier with team-05's flags", () => {
    expect(codes(tiers)).toEqual(["B1:team-05", "B2:team-05", "B2:team-14"]);
    expect(strengthAndAgeReport(tiers).tiers.map((tier) => tier.fiveSeasonsLead)).toEqual([245, 104, 34]);
    const report = strengthAndAgeReport(eight);
    expect(report.tiers).toHaveLength(1);
    expect(report.tiers[0]!.clubs).toEqual(strengthAndAgeReport(tiers).tiers[0]!.clubs);
    expect(codes(eight)).toEqual(["B1:team-05", "B2:team-05"]);
  });
});

it("refuses a 24-club world without its tiers, and a tier naming an unknown club", () => {
  expect(() => reportOf(tiers)).toThrow("BALANCE_TIERS_NEEDED");
  expect(() => reportOf(eight, { tiers: [["team-01", "team-99"]] })).toThrow("BALANCE_UNKNOWN_TEAM");
});

describe("the flags at and either side of their thresholds", () => {
  const b1 = (lead: number, years: number) => strengthAndAgeReport(younger(strengthen(level(eight), "team-03", lead), "team-03", years)).flags.some((flag) => flag.code === "B1");
  it("B1 needs a lead of more than 75 and a top 15 more than 3 years younger than the tier's mean", () => {
    // One club of eight, `y` years younger in total over its top 15: the gap is (y / 15) x (7 / 8), so 3 years is y = 51.43.
    expect(b1(76, 52)).toBe(true);
    expect(b1(75, 52)).toBe(false);
    expect(b1(76, 51)).toBe(false);
    expect(b1(200, 0)).toBe(false);
  });
  it("B1 is not raised by a gap of exactly 3 years", () => {
    // Two clubs a tier: the gap is (y / 15) x (1 / 2), so 90 years in total is exactly 3.
    const world = (years: number) => younger(strengthen(level(eight), "team-03", 80), "team-03", years);
    const raised = (years: number) => strengthAndAgeReport(world(years), { tiers: [["team-03", "team-04"]] }).flags.some((flag) => flag.code === "B1");
    expect([raised(89), raised(90), raised(91)]).toEqual([false, false, true]);
  });
  it("B2 needs an expected lead of more than 100 five seasons on", () => {
    // Everyone is 28 with the same ratings, so growth is the same for every club and today's lead is the lead in five seasons,
    // as long as no batting average crosses 76.
    const b2 = (lead: number) => strengthAndAgeReport(strengthen(level(eight), "team-03", lead)).flags.filter((flag) => flag.code === "B2").map((flag) => flag.teamId);
    expect([b2(99), b2(100), b2(101)]).toEqual([[], [], ["team-03"]]);
  });
  it("B3 needs a tier mean that is not above the next tier's", () => {
    const b3 = (points: number) => {
      const world = level(tiers);
      // Tier 1's mean is 77 above tier 2's; the points are spread over tier 2's eight clubs.
      for (let i = 0; i < 8; i += 1) strengthen(world, `team-${String(9 + i).padStart(2, "0")}`, points);
      return strengthAndAgeReport(world).flags.filter((flag) => flag.code === "B3").map((flag) => flag.message);
    };
    expect(b3(76)).toEqual([]);
    expect(b3(77)).toHaveLength(1);
    expect(b3(78)[0]).toContain("tier 1's average top 11 (4620.0) is not above tier 2's (4621.0)");
  });
});

describe("edited worlds", () => {
  const at = "2026-12-24T00:00:00.000Z";
  it("follow a player edit set and a tier swap, and leave the inputs alone", () => {
    const before = JSON.stringify(tiers);
    let set = newPlayerEditSet({ editSetId: "es-00000000000010b1", label: "10B", base: tiers, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, mode: "UNRESTRICTED", now: at });
    // team-05's best player loses 40 points of timing: its lead falls from 90 to 50 or less, and B1 goes.
    const best = squad(tiers, "team-05").sort((a, b) => balanceSkillSum(b) - balanceSkillSum(a))[0]!;
    set = setPlayerEditField(set, tiers, best.playerId, "skills.T20.timing" as PlayerEditPath, best.skills.T20!.timing - 40, at);
    const edited = strengthAndAgeReport(applyPlayerEditSet(tiers, set));
    expect(edited.tiers[0]!.lead).toBeLessThanOrEqual(75);
    expect(edited.flags.some((flag) => flag.code === "B1")).toBe(false);
    // 10C's form: a world edit set with a swap. The clubs keep their ids' tiers and exchange squads.
    const swapped = applyWorldEditSet(tiers, { ...worldEditSetCore(wrapPlayerEditSet(set)), players: newPlayerEditSet({ editSetId: set.editSetId, label: "10B", base: tiers, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, mode: "REALISM", now: at }), tierSwaps: [{ teamIdA: "team-05", teamIdB: "team-17" }] });
    const report = strengthAndAgeReport(swapped);
    expect(report.tiers[2]!.clubs.find((club) => club.teamId === "team-17")!.top11).toBe(4145);
    expect(report.tiers[2]!.leaderTeamId).toBe("team-17");
    expect(JSON.stringify(tiers)).toBe(before);
  });
});

describe("five seasons on", () => {
  it("matches a real season close by age band, for a regular on a computer club's training", () => {
    const identity = tieredWorldIdentity("balance-unit", "balance-unit-seed", tiers);
    const trained = recordTieredSeasonTraining(createInitialTieredLifecycleState({ worldIdentity: identity, baseWorld: tiers, calendarYear: 2027 }), 60);
    const next = advancePlayerLifecycleAtSeasonClose({
      lifecycle: tieredLifecycleV2View(trained), worldIdentity: identity, fromSeasonNumber: 1, toSeasonNumber: 2, closedCalendarYear: 2027, nextCalendarYear: 2028, controlledTeamId: null,
      seasonPlayerStats: tiers.players.map((p) => ({ playerId: p.playerId, matches: 14, ballsFaced: p.role === "BOWLER" ? 0 : 100, bowlingLegalBalls: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 100 : 0 })),
    });
    const after = new Map(next.activeWorld.players.map((p) => [p.playerId, p]));
    const bands = new Map<string, { n: number; real: number; expected: number }>();
    for (const player of tiers.players) {
      const developed = after.get(player.playerId);
      if (!developed) continue; // retired at the close
      const age = playerAgeInSeason(player.birthDate, 2028);
      const band = age <= 21 ? "21 or under" : age <= 25 ? "22 to 25" : age <= 30 ? "26 to 30" : age <= 32 ? "31 to 32" : age <= 35 ? "33 to 35" : "36 or over";
      const row = bands.get(band) ?? { n: 0, real: 0, expected: 0 };
      row.n += 1;
      row.real += balanceSkillSum(developed) - balanceSkillSum(player);
      row.expected += expectedSkillSum(player, 1) / 10_000 - balanceSkillSum(player);
      bands.set(band, row);
    }
    expect(bands.size).toBe(6);
    // Seven ratings a player: the band's mean change a player is within 1.5 points of the expectation.
    for (const [band, row] of bands) expect(Math.abs(row.real - row.expected) / row.n, `${band}: real ${row.real / row.n}, expected ${row.expected / row.n}, n ${row.n}`).toBeLessThan(1.5);
  });
  it("grows the young, holds the prime and lowers the old, and stops growth at the lifecycle's own averages", () => {
    expect([21, 25, 28, 30, 32, 35, 36].map((age) => expectedRatingStep(age, true, 60))).toEqual([26_600, 15_800, 3_200, 3_000, -4_400, -13_500, -24_000]);
    expect([expectedRatingStep(21, true, 80), expectedRatingStep(25, true, 79), expectedRatingStep(28, true, 77), expectedRatingStep(30, true, 76)]).toEqual([0, 0, 0, -1_000]);
    const player = structuredClone(tiers.players[0]!);
    expect(summarizeT20SkillAverages(player.skills.T20!).batting).toBeGreaterThan(0);
    player.skills.T20!.timing = 95;
    expect(expectedSkillSum(player, 1, 95)).toBeGreaterThan(expectedSkillSum(player, 1));
  });
});

it("is read by the player and world editors only: no career, match or worker file imports it (items 59, 65 and 85)", () => {
  const root = new URL("../../apps/web/src/", import.meta.url);
  const importers = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && /simulation\/balance|BalanceReport/.test(readFileSync(new URL(file.replace(/\\/g, "/"), root), "utf8")));
  expect(importers.map((file) => file.replace(/\\/g, "/")).sort()).toEqual(["editor/BalanceReport.tsx", "editor/PlayerEditorApp.tsx", "editor/WorldEditorApp.tsx"]);
});
