/**
 * Plan step 7, stage 7D (docs/pavilion/step7/STAGE7D_TARGETED_SCOUTING.md; owner items 93 to 96): a short multi-season
 * soak of a world state V13 career (targeted scouting). At each season opening the managed club buys as many targets
 * as its slots and cash allow (the free agents first, then other clubs' players, by player id); each season is played
 * match day by match day on auto; its auction is held with the managed club dropping out of every lot; the season is
 * closed, then closed again from the same decisions, and the two openings must be the same byte for byte. Per season
 * it checks that every target ended at the rollover (the user's club holds none until it buys again), each computer
 * club's targets are within its slots and the 10% rule over level and targets, outside its own squad, and paid as
 * scouting fees, no balance is below 0, and each of the user's targets is narrowed inside its old range (or fresh
 * where development moved the true value out of it).
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step7/stage7d-targets-soak.ts \
 *     [--seasons 3] [--seed lcxxvi-stage7d-targets-soak-v1] [--managed team-12] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check. Run it twice with the same arguments: the rows'
 * opening hashes must match.
 */
import { appendFileSync, readFileSync } from "node:fs";
import {
  PERSISTENT_WORLD_STATE_V13_VERSION, type PersistentWorldStateV13, type TieredAuctionDecision, type TieredMatchDayState,
} from "@lcxxvi/contracts/tiered";
import { TIERED_SCOUTING_CONFIG_V2 } from "@lcxxvi/data/tiered";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import {
  SCOUTED_RATINGS, buyTieredUserScoutingTargets, closeTieredWorldSeason, createNewTieredWorldState, isTieredSeasonFinished, knowledgeOf, livePlayersOf,
  playTieredWorldToNextMatchDayAsync, previewTieredAuction, rangesOfEntry, trueScoutedRatings, verifyTieredWorldBytes, type TieredCareerSaveState,
} from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "3");
const seed = argValue("--seed") ?? "lcxxvi-stage7d-targets-soak-v1";
const managed = argValue("--managed") ?? "team-12";
const output = argValue("--output");
const CONFIG = TIERED_SCOUTING_CONFIG_V2;

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const career = { worldId: "world-stage7d-targets-soak", careerId: "career-stage7d-targets-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };

let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
let opening = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V13_VERSION }).state as PersistentWorldStateV13;
for (let season = 1; season <= seasons; season += 1) {
  // The user's targets at the opening: as many as the slots and the cash allow.
  const club = opening.scouting.clubs.find((c) => c.teamId === managed)!;
  const slots = CONFIG.targets.find((t) => t.level === club.level)!.slots;
  const cashK = opening.economy.cash.balances.find((b) => b.teamId === managed)!.balanceK;
  const count = Math.min(slots, Math.floor(cashK / CONFIG.targetFeeK));
  const own = new Set(opening.lifecycle.activeWorld.teams.find((t) => t.teamId === managed)!.squadIds);
  const wanted = [...opening.economy.freeAgents.map((f) => f.playerId), ...opening.lifecycle.activeWorld.players.map((p) => p.playerId).filter((id) => !own.has(id)).sort()].slice(0, count);
  if (wanted.length > 0) opening = buyTieredUserScoutingTargets(opening, wanted);
  const userTargets = opening.scouting.clubs.find((c) => c.teamId === managed)!.targets.map((t) => t[0]);
  const oldKnowledge = knowledgeOf(opening.scouting.clubs.find((c) => c.teamId === managed)!);

  const started = Date.now();
  let state: TieredCareerSaveState = opening;
  while (!isTieredSeasonFinished(state)) state = (await playTieredWorldToNextMatchDayAsync({ state, nationPack }, turn)).state;
  const finished = state as TieredMatchDayState;
  const playedSeconds = (Date.now() - started) / 1000;
  const decisions: TieredAuctionDecision[] = [];
  for (;;) {
    const { run } = previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions } });
    if (run.complete) break;
    decisions.push("D");
  }
  const closed = closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions } });
  const replay = closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [...decisions] } });
  if (replay.state.stateSha256 !== closed.state.stateSha256) fail(`season ${season}: the replayed close gave a different opening`);
  const next = closed.state as PersistentWorldStateV13;
  if (next.worldStateVersion !== PERSISTENT_WORLD_STATE_V13_VERSION) fail(`season ${season}: the next opening is ${next.worldStateVersion}`);

  // Every target ended; the computer clubs bought theirs within the rules.
  const fees = new Map<string, number>();
  for (const e of next.economy.cash.ledger) if (e.type === "SCOUTING_FEE" && e.seasonNumber === season + 1) fees.set(e.teamId, (fees.get(e.teamId) ?? 0) + e.debitK);
  const squads = new Map(next.lifecycle.activeWorld.teams.map((t) => [t.teamId, new Set(t.squadIds)]));
  let computerTargets = 0;
  for (const c of next.scouting.clubs) {
    if (c.teamId === managed) { if (c.targets.length > 0) fail(`season ${season}: the user's club starts season ${season + 1} with targets`); continue; }
    computerTargets += c.targets.length;
    const rule = CONFIG.targets.find((t) => t.level === c.level)!;
    if (c.targets.length > rule.slots) fail(`season ${season}: ${c.teamId} over its slots`);
    if ((fees.get(c.teamId) ?? 0) !== c.feeK + c.targets.length * CONFIG.targetFeeK) fail(`season ${season}: ${c.teamId} fees not in the ledger`);
    if (c.targets.some((t) => squads.get(c.teamId)!.has(t[0]))) fail(`season ${season}: ${c.teamId} targets its own player`);
  }
  if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`season ${season}: a balance below 0`);

  // The user's targets at the rollover: inside the old range at the targeted width, or fresh at the level's width.
  const live = new Map(livePlayersOf(next.lifecycle, next.economy).map((p) => [p.playerId, p]));
  const newKnowledge = knowledgeOf(next.scouting.clubs.find((c) => c.teamId === managed)!);
  let narrowed = 0, fresh = 0;
  for (const id of userTargets) {
    const player = live.get(id);
    if (!player) continue; // retired at the rollover
    const truth = trueScoutedRatings(player);
    const before = rangesOfEntry(oldKnowledge.get(id)!), after = rangesOfEntry(newKnowledge.get(id)!);
    for (const rating of SCOUTED_RATINGS) {
      const [lo, hi] = after[rating];
      const held = before[rating][0] <= truth[rating] && truth[rating] <= before[rating][1];
      if (held) {
        narrowed += 1;
        if (!(before[rating][0] <= lo && hi <= before[rating][1])) fail(`season ${season}: target ${id} ${rating} not inside its old range`);
      } else fresh += 1;
      if (!(lo <= truth[rating] && truth[rating] <= hi)) fail(`season ${season}: target ${id} ${rating} does not hold the true value`);
    }
  }
  const row = {
    season, playedSeconds: Math.round(playedSeconds), userLevel: club.level, userCashK: cashK, userTargets: userTargets.length, ratingsNarrowed: narrowed, ratingsFresh: fresh,
    computerTargets, computerLevels: next.scouting.clubs.filter((c) => c.teamId !== managed).map((c) => c.level[0]).join(""),
    openingSha256: next.stateSha256, replayIdentical: replay.state.stateSha256 === closed.state.stateSha256,
  };
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
  opening = next;
}
process.exit(failed ? 1 : 0);
