/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md): a short multi-season soak of a world state V12 career (the
 * pre-season auction). Each season is played match day by match day on auto, then its auction is held: the managed
 * club follows a scripted user (it bids while the next legal bid is at most `--user-limit` thousand and its believed
 * rating of the player is at least 55, otherwise drops out), and every other club is computer-run. The auction is
 * then replayed from its recorded decisions and must give the same next opening, byte for byte. Per season it records
 * cash, fees, the lots sold and unsold, and each club's squad: it fails if a balance is below 0, a squad breaks the
 * squad floor or B4a (a keeper and five bowling-capable players), the cash ledger's fees differ from the auction
 * record, or the replay differs.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step6/stage6-auction-soak.ts \
 *     [--seasons 4] [--seed lcxxvi-step6-auction-soak-v1] [--managed team-12] [--user-limit 400] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { isBowlingCapable } from "@lcxxvi/data";
import { PERSISTENT_WORLD_STATE_V12_VERSION, type PersistentWorldStateV12, type TieredAuctionDecision, type TieredMatchDayState } from "@lcxxvi/contracts/tiered";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import {
  closeTieredWorldSeason, createNewTieredWorldState, isTieredSeasonFinished, playTieredWorldToNextMatchDayAsync, previewTieredAuction, verifyTieredWorldBytes,
  type TieredCareerSaveState,
} from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "4");
const seed = argValue("--seed") ?? "lcxxvi-step6-auction-soak-v1";
const managed = argValue("--managed") ?? "team-12";
const userLimitK = Number(argValue("--user-limit") ?? "400");
const output = argValue("--output");

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const career = { worldId: "world-step6-auction-soak", careerId: "career-step6-auction-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };

let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
let state: TieredCareerSaveState = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V12_VERSION }).state;
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
for (let season = 1; season <= seasons; season += 1) {
  const started = Date.now();
  while (!isTieredSeasonFinished(state)) state = (await playTieredWorldToNextMatchDayAsync({ state, nationPack }, turn)).state;
  const finished = state as TieredMatchDayState;
  const playedSeconds = (Date.now() - started) / 1000;
  // The scripted user: bid while the next bid is within the limit and the club believes the player rated 55 or more.
  const decisions: TieredAuctionDecision[] = [];
  const auctionStarted = Date.now();
  let previews = 0;
  for (;;) {
    const { setup, run } = previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions } });
    previews += 1;
    if (run.complete) break;
    const live = run.live!;
    const userIndex = setup.clubs.findIndex((c) => c.teamId === managed);
    const believed = setup.lots[live.lotIndex]!.believed[userIndex]!;
    decisions.push(live.nextK <= userLimitK && believed >= 55 ? "B" : "D");
  }
  const auctionSeconds = (Date.now() - auctionStarted) / 1000;
  const closed = closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions } });
  const replay = closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [...decisions] } });
  if (replay.state.stateSha256 !== closed.state.stateSha256) fail(`season ${season}: the replayed auction gave a different opening`);
  const next = closed.state as PersistentWorldStateV12;
  const record = next.lastAuction!;
  const feeEntries = next.economy.cash.ledger.filter((e) => e.type === "AUCTION_SIGNING_FEE" && e.seasonNumber === season + 1);
  const feesK = feeEntries.reduce((t, e) => t + e.debitK, 0);
  const recordFeesK = record.lots.reduce((t, l) => t + l.feeK, 0);
  if (feesK !== recordFeesK) fail(`season ${season}: ledger fees ${feesK} != record fees ${recordFeesK}`);
  const balances = next.economy.cash.balances.map((b) => b.balanceK).sort((a, b) => a - b);
  if (balances[0]! < 0) fail(`season ${season}: a balance below 0`);
  const byId = new Map(next.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  const squads = next.lifecycle.activeWorld.teams.map((t) => {
    const players = t.squadIds.map((id) => byId.get(id)!);
    const keepers = players.filter((p) => p.role === "KEEPER").length;
    const bowlers = players.filter(isBowlingCapable).length;
    if (players.length < 18 || players.length > 22 || keepers < 1 || bowlers < 5) fail(`season ${season}: ${t.teamId} squad ${players.length}, keepers ${keepers}, bowlers ${bowlers}`);
    return { teamId: t.teamId, size: players.length, keepers, bowlers };
  });
  const sold = record.lots.filter((l) => l.winnerTeamId !== null);
  const userLots = record.lots.filter((l) => l.user.length > 0);
  const row = {
    auctionBeforeSeason: season + 1, playedSeconds: Math.round(playedSeconds), auctionSeconds: Math.round(auctionSeconds * 10) / 10, previews,
    lots: record.lots.length, sold: sold.length, unsold: record.lots.length - sold.length, soldForFee: sold.filter((l) => l.feeK > 0).length,
    feesK, topFeeK: Math.max(0, ...record.lots.map((l) => l.feeK)), userDecisions: decisions.length, userLots: userLots.length,
    userWon: sold.filter((l) => l.winnerTeamId === managed).length,
    cash: { min: balances[0], median: balances[12], max: balances.at(-1), total: balances.reduce((t, b) => t + b, 0) },
    squadSizes: { min: Math.min(...squads.map((s) => s.size)), max: Math.max(...squads.map((s) => s.size)) },
    minimumTopUps: next.economy.transitions.at(-1)!.minimumTopupSignedIds.length,
    openingSha256: next.stateSha256, replayIdentical: replay.state.stateSha256 === closed.state.stateSha256,
  };
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
  state = closed.state;
}
process.exit(failed ? 1 : 0);
