/**
 * Plan step 5, stage 3 part A (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, sections 5, 6 and 8.5): a headless
 * multi-tier run of the committed three-tier world, with its invariants checked and its wall time measured. Not a game
 * path; nothing is persisted. Report: docs/pavilion/step5/STAGE3A_SEASON_SIMULATION.md.
 *
 *   node --import tsx scripts/step5/tiered-season-run.ts [--seasons 3] [--seed <base seed>] [--managed team-17] [--output <file>]
 *
 * Exit 1 if any invariant fails. The output is a small JSON summary (no match records); raw outputs are not committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import { tieredRunSteps, verifyTieredWorldBytes, type TieredSeasonResult } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "3");
const baseSeed = argValue("--seed") ?? "lcxxvi-step5-stage3a-run-v1";
const managed = argValue("--managed") ?? "team-17";
const outputPath = argValue("--output");

const worldBytes = readFileSync("packages/data/worlds/fictional-tiers-24-01.json");
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-tiers-24-01.manifest.json", "utf8"));
const nationBytes = readFileSync("packages/data/worlds/fictional-nations-08-01.json");
const { world, nationPack } = verifyTieredWorldBytes(new Uint8Array(worldBytes), manifest, new Uint8Array(nationBytes));

const failures: string[] = [];
const check = (ok: boolean, message: string) => { if (!ok) failures.push(message); };
const seenIds = new Set<string>();

function checkSeason(r: TieredSeasonResult) {
  const s = `season ${r.seasonNumber}`;
  const club = r.tierCompletions.flat();
  check(club.length === 168 && r.internationalCompletions.length === 24, `${s}: 168 club and 24 international matches`);
  check(r.careerState.appliedMatchConditions.length === 192, `${s}: 192 match conditions`);
  for (const id of [...r.schedules.flatMap((x) => x.fixtures.flatMap((f) => [f.fixtureId, f.matchId])), ...r.calendar.fixtures.flatMap((f) => [f.internationalFixtureId, f.matchId])]) {
    check(!seenIds.has(id), `${s}: fixture or match id repeated: ${id}`);
    seenIds.add(id);
  }
  check(r.minimumAvailableForAnyFixture >= 11, `${s}: a club had fewer than 11 available players`);
  for (const w of [1, 2] as const) {
    const squads = r.squads.filter((q) => q.windowIndex === w);
    check(squads.length === 8 && squads.every((q) => q.playerIds.length >= 11 && q.playerIds.length <= 13), `${s}: window ${w} squads of 11 to 13`);
    // Club protection: during the window every club keeps at least 14 players, a keeper and six who can bowl.
    for (const team of world.teams) {
      const called = new Set(r.callUps.entries.filter((e) => e.windowIndex === w && e.clubTeamId === team.teamId).map((e) => e.playerId));
      const left = team.squadIds.filter((id) => !called.has(id)).map((id) => world.players.find((p) => p.playerId === id)!);
      check(left.length >= 14 && left.some((p) => p.role === "KEEPER") && left.filter((p) => p.bowlingStyle !== null && (p.role === "BOWLER" || p.role === "ALLROUNDER")).length >= 6, `${s}: window ${w} protection for ${team.teamId}`);
    }
  }
  const moves = r.end.movements;
  const count = (from: string, to: string) => moves.filter((m) => m.fromTierId === from && m.toTierId === to).length;
  check(count("tier-1", "tier-2") === 2 && count("tier-2", "tier-1") === 2 && count("tier-2", "tier-3") === 2 && count("tier-3", "tier-2") === 2 && moves.length === 8, `${s}: exactly 2 up and 2 down per boundary`);
  check(new Set(r.end.nextTiers.flat()).size === 24 && r.end.nextTiers.every((t) => t.length === 8), `${s}: next tiers partition the 24 clubs`);
  check(r.end.championTeamId === r.tables[0][0]!.teamId, `${s}: champion is the tier 1 winner`);
  const kept = r.keepRecords.filter((k) => k.keepsArchive).length;
  check(r.digests.length === 192 - kept, `${s}: a digest for every match without a kept archive`);
  check(r.keepRecords.filter((k) => k.kind === "CLUB" && k.keepsArchive).length === (r.managedTierId ? 56 : 0), `${s}: the managed tier's 56 fixtures keep archives`);
  const clubMatches = new Map(r.clubStatistics.map((p) => [p.playerId, p.matches]));
  const appearances = club.flatMap((c) => ("selectedTeams" in c ? c.selectedTeams : []).flatMap((t) => t.playerIds)).length;
  check([...clubMatches.values()].reduce((a, b) => a + b, 0) === appearances, `${s}: club statistics count club fixtures only`);
  check(r.internationalStatistics.reduce((a, p) => a + p.matches, 0) === r.internationalCompletions.length * 22, `${s}: international statistics count internationals only`);
}

const machine = { cpu: cpus()[0]?.model ?? "unknown", logicalCpus: cpus().length, memoryGiB: Math.round(totalmem() / 2 ** 30), node: process.version, platform: process.platform };
const steps = tieredRunSteps({ worldId: "world-step5-stage3a", careerId: "career-step5-stage3a", baseSeed, seasons, startDate: "2027-03-01", world, nationPack, managedTeamId: managed });
const seasonSummaries = [];
let started = performance.now();
const heapMiB = () => Math.round(process.memoryUsage().heapUsed / 2 ** 20);
for (let step = steps.next(); !step.done; step = steps.next()) {
  const value = step.value;
  if (!("resultVersion" in value)) continue;
  const wallMs = Math.round(performance.now() - started);
  checkSeason(value);
  const managedTier = value.managedTierId;
  seasonSummaries.push({
    seasonNumber: value.seasonNumber, wallMs, withinBudget150000Ms: wallMs <= 150_000, heapUsedMiBAfter: heapMiB(),
    clubMatches: value.tierCompletions.flat().length, internationalMatches: value.internationalCompletions.length,
    managedTeamId: value.managedTeamId, managedTierId: managedTier,
    keptArchives: value.keepRecords.filter((k) => k.keepsArchive).length, digestsWritten: value.digests.length,
    keptInternationals: value.keepRecords.filter((k) => k.kind === "INTERNATIONAL" && k.keepsArchive).length,
    callUps: value.callUps.entries.length, callUpsByWindow: [1, 2].map((w) => value.callUps.entries.filter((e) => e.windowIndex === w).length),
    squadSizes: value.squads.map((q) => `${q.nationId}/w${q.windowIndex}:${q.playerIds.length}`),
    callUpsByClub: value.callUpsByClub,
    protectionHits: value.protectionHits,
    minimumAvailableForAnyFixture: value.minimumAvailableForAnyFixture, minimumAvailableByClub: value.minimumAvailableByClub,
    champion: value.end.championTeamId, tierWinners: value.end.tierWinners, movements: value.end.movements,
    tables: value.tables.map((t) => t.map((row) => `${row.rank}. ${row.teamId} ${row.points} pts`)),
    nationsTable: value.nationsTable.map((row) => `${row.rank}. ${row.teamId} P${row.played} W${row.wins} L${row.losses} T${row.ties} NR${row.noResults}`),
    nextTiers: value.end.nextTiers, resultSha256: value.resultSha256,
  });
  console.error(`season ${value.seasonNumber}: ${wallMs} ms, champion ${value.end.championTeamId}, result ${value.resultSha256.slice(0, 12)}`);
  started = performance.now();
}
const summary = {
  reportVersion: "LC_STEP5_STAGE3A_TIERED_RUN_V1", baseSeed, seasons, managedTeamId: managed, startDate: "2027-03-01",
  competitionId: T20_TIERED_LEAGUE_COMPETITION.competitionId, machine, invariantsPassed: failures.length === 0, failures, seasons_: seasonSummaries,
};
const text = JSON.stringify(summary, null, 2) + "\n";
if (outputPath) writeFileSync(outputPath, text);
process.stdout.write(text);
if (failures.length > 0) process.exit(1);
