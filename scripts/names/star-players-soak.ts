/**
 * The star players of a new three-tier career (docs/pavilion/step5/TIER_NAMES_V2_BUILD.md, "What the star players do to
 * results"): the same career played with and without them, from the same base seed. World state V22 with the default
 * names both times, so the star players are the only difference.
 *
 * Each season is played match day by match day on auto, the managed club keeps the players the computer's rule keeps and
 * drops out of every auction lot, and the season is closed twice from the same decisions, which must give the same
 * opening byte for byte. Recorded, not tuned: their clubs' place, wins and points in their tier; the star players' own
 * figures, club, wage and best rating. Checked (exit 1): no other player above the usual limit when developed, every
 * player made during the career has an ordinary name of their own that never changes, and no balance is below 0.
 *
 *   NODE_OPTIONS=--max-old-space-size=4096 node --import tsx scripts/names/star-players-soak.ts \
 *     [--seeds lcxxvi-stars-a,lcxxvi-stars-b] [--seasons 1] [--managed team-12] [--only stars|none] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { PERSISTENT_WORLD_STATE_V22_VERSION, tierFixturePlayed, type PersistentWorldStateV22, type TieredAuctionDecision, type TieredMatchDayState, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { TIERED_FEATURED_PACK } from "@lcxxvi/data/tiered";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seeds = (argValue("--seeds") ?? "lcxxvi-stars-a,lcxxvi-stars-b").split(",");
const seasons = Number(argValue("--seasons") ?? "1");
const managed = argValue("--managed") ?? "team-12";
const only = argValue("--only");
const output = argValue("--output");
const read = (path: string) => new Uint8Array(readFileSync(new URL(`../../${path}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("packages/data/worlds/fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("packages/data/worlds/fictional-tiers-24-01.manifest.json")).toString("utf8")),
  read("packages/data/worlds/fictional-nations-08-01.json"),
);
const layer = sim.verifyTieredNameLayerV2Bytes(read("packages/data/worlds/australian-indian-names-24-02.json"), world);
const officer = adviseTieredPressV1;
const CLUBS: Record<string, string> = Object.fromEntries(TIERED_FEATURED_PACK.players.map((p) => [p.teamId, p.playerId]));
let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const emit = (row: unknown) => { console.log(JSON.stringify(row)); if (output) appendFileSync(output, `${JSON.stringify(row)}\n`); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
const best = (p: { skills: Record<string, unknown> }) => Math.max(...Object.values(p.skills).flatMap((s) => Object.values(s as Record<string, number>)));

async function career(seed: string, stars: boolean) {
  const made = sim.createNewTieredWorldState({
    worldId: "world-stars-soak", careerId: "career-stars-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed,
    worldStateVersion: PERSISTENT_WORLD_STATE_V22_VERSION, nameLayer: "V2", featuredPlayers: stars,
  });
  let opening = made.state as unknown as PersistentWorldStateV22;
  const names = new Map<string, string>();
  for (let number = 1; number <= seasons; number += 1) {
    const started = Date.now();
    const wages = Object.fromEntries(Object.values(CLUBS).map((id) => [id, opening.economy.contracts.find((c) => c.playerId === id)?.annualWageK ?? null]));
    const clubOf = (id: string) => opening.lifecycle.activeWorld.teams.find((t) => t.squadIds.includes(id))?.teamId ?? null;
    const bestAt = Object.fromEntries(Object.values(CLUBS).map((id) => [id, best(opening.lifecycle.activeWorld.players.find((p) => p.playerId === id) ?? { skills: { none: { none: 0 } } })]));
    let state = opening as unknown as TieredCareerSaveState;
    while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, pressOfficer: officer }, turn)).state;
    const finished = state as TieredMatchDayState;
    const setup = sim.previewTieredRenewals({ state: finished, nationPack, pressOfficer: officer });
    const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
    const decisions: TieredAuctionDecision[] = [];
    while (!sim.previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer }).run.complete) decisions.push("D");
    const close = () => sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [...decisions] }, renewals, pressOfficer: officer });
    const closed = close();
    if (close().state.stateSha256 !== closed.state.stateSha256) fail(`${seed} season ${number}: the replayed close gave a different opening`);
    const record = closed.completedRecord;
    const clubs = Object.fromEntries(Object.keys(CLUBS).map((teamId) => {
      const tier = record.tiers.findIndex((t) => t.table.some((r) => r.teamId === teamId));
      const row = record.tiers[tier]!.table.find((r) => r.teamId === teamId)!;
      return [teamId, { tier: tier + 1, rank: row.rank, wins: row.wins, losses: row.losses, noResults: row.noResults, points: row.points, nrrX1000: row.nrrX1000 }];
    }));
    const all = record.tiers.flatMap((t) => t.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed);
    const figures = sim.tierSeasonPlayers(all).filter((p) => (Object.values(CLUBS) as string[]).includes(p.playerId));
    const next = closed.state as unknown as PersistentWorldStateV22;
    if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`${seed} season ${number}: a balance below 0`);
    const starIds = new Set(next.featuredPlayers?.playerIds ?? []);
    const highest = Math.max(...next.lifecycle.activeWorld.players.filter((p) => !starIds.has(p.playerId)).map(best));
    if (highest > 90) fail(`${seed} season ${number}: another player reached ${highest}`);
    const created = sim.tieredCreatedPlayerNames(layer, next.nationalityLedger, seed, []);
    for (const [id, name] of names) if (created.get(id) !== name) fail(`${seed} season ${number}: ${id} changed name`);
    for (const [id, name] of created) names.set(id, name);
    if (new Set(names.values()).size !== names.size) fail(`${seed} season ${number}: a name shared by two players`);
    const listed = new Set(layer.players.map((p) => p.playerId));
    for (const p of [...next.lifecycle.activeWorld.players, ...next.economy.freeAgents]) if (!listed.has(p.playerId) && !names.has(p.playerId)) fail(`${seed} season ${number}: ${p.playerId} has no name`);
    emit({ seed, stars, season: number, champion: record.championTeamId, clubs, starClub: Object.fromEntries(Object.values(CLUBS).map((id) => [id, clubOf(id)])), wages, bestAt, highestOther: highest, created: created.size, figures, seconds: Math.round((Date.now() - started) / 1000) });
    opening = next;
  }
}
for (const seed of seeds) for (const stars of only === undefined ? [true, false] : [only === "stars"]) await career(seed, stars);
process.exit(failed ? 1 : 0);
