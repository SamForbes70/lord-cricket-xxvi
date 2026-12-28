/**
 * Owner item 343 (docs/pavilion/step13/TIERED_CAPTAIN_SEASONS.md): whole three-tier careers with fixture captain V3 in the
 * club matches the computer plays, against today's V2, from the same base seeds.
 *
 *   git apply scripts/step13/tiered-captain/club-captain-v3.patch && npx tsc -b     (a scratch checkout only)
 *   LC_MEASURE_CLUB_CAPTAIN=<V2|V3> node --import tsx scripts/step13/tiered-captain/tiered-seasons-measure.ts <seed group> <n> <seasons> <rows.jsonl>
 *
 * The captain is chosen by a measuring patch that is never committed to the simulation package. Every season is the game's own:
 * new careers as the game starts them (world state V25, abilities list, star players), played day by day with weather,
 * morale, press and internationals, then closed with the computer's renewals. The managed club takes no part in the auction.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { PERSISTENT_WORLD_STATE_V25_VERSION, tierFixturePlayed, type PersistentWorldStateV25, type TieredAuctionDecision, type TieredMatchDayState, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import type { Player } from "@lcxxvi/contracts";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { isBowlingCapable } from "@lcxxvi/data";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";

export type SeasonRow = {
  arm: "V2" | "V3"; seed: string; season: number;
  /** Seconds to play the season's days, and to run the auction and close it; and the managed club's auction decisions. */
  playSeconds: number; closeSeconds: number; decisions: number;
  /** Each tier's clubs from first to last. */ finish: string[][];
  /** The clubs of each tier next season. */ next: string[][];
  /** Each tier: played matches, first-innings runs, second innings all out, and the points spread (standard deviation). */
  tiers: { played: number; firstRuns: number; secondAllOut: number; pointsSpread: number }[];
  /** Mean rating of the best seven batters and five bowlers of each tier's clubs, at the season's start. */ level: { batting: number; bowling: number }[];
  /** The rank by that rating, inside its tier, of the club that won it. */ championStrengthRank: number[];
  lowestBalanceK: number; highestOrdinary: number;
};
const [group, index, seasons, out] = process.argv.slice(2);
const arm = process.env.LC_MEASURE_CLUB_CAPTAIN;
if (!group || !index || !seasons || !out || (arm !== "V2" && arm !== "V3")) throw new Error("usage: LC_MEASURE_CLUB_CAPTAIN=V2|V3 ... <seed group> <n> <seasons> <rows.jsonl>");
const seed = `lcxxvi-tiered-seasons-${group}-${index.padStart(2, "0")}`;
const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../../packages/data/worlds/${name}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")), read("fictional-nations-08-01.json"),
);
const abilities = sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), world);
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const spread = (v: readonly number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));
const r = (x: number) => Math.round(x * 100) / 100;
const batting = (p: Player) => { const k = p.skills.T20; return (k.timing + k.power + k.defence + k.rotation) / 4; };
const bowling = (p: Player) => { const k = p.skills.T20; return (k.control + k.movement + k.variation) / 3; };
const top = (v: number[], n: number) => mean(v.sort((a, b) => b - a).slice(0, n));
const best = (p: Player) => Math.max(...Object.values(p.skills).flatMap((s) => Object.values(s as Record<string, number>)));
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
const officer = adviseTieredPressV1;

let opening = sim.createNewTieredWorldState({
  worldId: "world-tiered-seasons", careerId: "career-tiered-seasons", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-12",
  worldStateVersion: PERSISTENT_WORLD_STATE_V25_VERSION, nameLayer: "V2", abilities,
}).state as unknown as PersistentWorldStateV25;
for (let season = 1; season <= Number(seasons); season += 1) {
  const began = Date.now(), players = new Map(opening.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  const strength = new Map(opening.lifecycle.activeWorld.teams.map((t) => {
    const squad = t.squadIds.map((id) => players.get(id)!);
    return [t.teamId, { batting: top(squad.map(batting), 7), bowling: top(squad.filter(isBowlingCapable).map(bowling), 5) }];
  }));
  let state = opening as unknown as sim.TieredCareerSaveState;
  while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, pressOfficer: officer }, turn)).state;
  const played = Date.now();
  const finished = state as TieredMatchDayState;
  const setup = sim.previewTieredRenewals({ state: finished, nationPack, pressOfficer: officer });
  const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [];
  // The auction's set-up does not depend on its decisions, so it is worked out once.
  const auction = sim.previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer }).setup;
  while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
  const closed = sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer });
  const record = closed.completedRecord, next = closed.state as unknown as PersistentWorldStateV25;
  const finish = record.tiers.map((t) => [...t.table].sort((a, b) => a.rank - b.rank).map((x) => x.teamId));
  const stars = new Set((next.featuredPlayers?.players ?? []).map((p) => p.playerId));
  const row: SeasonRow = {
    arm, seed, season, playSeconds: Math.round((played - began) / 1000), closeSeconds: Math.round((Date.now() - played) / 1000), decisions: decisions.length, finish,
    next: next.currentSeason.tiers.map((t) => [...new Set(t.schedule.fixtures.map((f) => f.homeTeamId))].sort()),
    tiers: record.tiers.map((t) => {
      const matches = (t.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed);
      return { played: matches.length, firstRuns: r(mean(matches.map((m) => m.scorecard.innings[0]!.runs))), secondAllOut: matches.filter((m) => m.scorecard.innings[1]?.wickets === 10).length, pointsSpread: r(spread(t.table.map((x) => x.points))) };
    }),
    level: finish.map((clubs) => ({ batting: r(mean(clubs.map((c) => strength.get(c)!.batting))), bowling: r(mean(clubs.map((c) => strength.get(c)!.bowling))) })),
    championStrengthRank: finish.map((clubs) => { const s = (c: string) => strength.get(c)!.batting + strength.get(c)!.bowling; return clubs.filter((c) => s(c) > s(clubs[0]!)).length + 1; }),
    lowestBalanceK: Math.min(...next.economy.cash.balances.map((b) => b.balanceK)),
    highestOrdinary: Math.max(...next.lifecycle.activeWorld.players.filter((p) => !stars.has(p.playerId)).map(best)),
  };
  appendFileSync(out, `${JSON.stringify(row)}\n`);
  console.error(`${arm} ${seed} season ${season}: play ${row.playSeconds} s, close ${row.closeSeconds} s, ${row.decisions} decisions`);
  opening = next;
}
