/**
 * The remembered batting order (docs/pavilion/step5/TIER_SAVED_ORDER_STAGE2.md): two checks kept outside CI.
 *
 * Without `--upgrade` it plays paired seasons, every match left to the computer: a world state V20 career, and the same
 * career as V21 with an order, a keeper and a stand-in captain remembered. After every match day the progress, archives
 * and press must be equal and the save hashes different; at every close the season's hash, record and digests must be
 * equal, and the next openings must differ in the version and the order alone. Exit 1 on any difference.
 *
 *   node --import tsx scripts/step5/tiered-saved-order-check.ts [--seasons 3] [--seed <seed>] [--managed team-12]
 *
 * With `--upgrade` it imports a V20 career at a season opening through every check, adds the remembered order with one
 * set, and writes its export V22, for `scripts/step5/tiered-proof-browser-import.ts`.
 *
 *   node --import tsx scripts/step5/tiered-saved-order-check.ts --upgrade <v20 export> --output <file.lcxxvi-world>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_STATE_V20_VERSION, TIERED_USER_ORDER_VERSION, tierFixturePlayed,
  type PersistentWorldStateV20, type PersistentWorldStateV21, type TieredAuctionDecision, type TieredMatchDayState, type TieredSeasonCompletion, type TieredUserOrderV1,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const pressOfficer = adviseTieredPressV1;
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));

/** The V21 career with the whole squad remembered back to front, its last keeper first choice and its last player the stand-in. */
function withOrder(v20: PersistentWorldStateV20): PersistentWorldStateV21 {
  const { stateSha256: _h, ...core } = sim.migrateTieredWorldStateV20ToV21(v20); void _h;
  const { teams, players } = v20.lifecycle.activeWorld;
  const battingOrder = [...teams.find((t) => t.teamId === v20.controlledTeamId)!.squadIds].reverse();
  const keeperId = battingOrder.find((id) => players.find((p) => p.playerId === id)!.role === "KEEPER")!;
  const userOrder: TieredUserOrderV1 = { orderVersion: TIERED_USER_ORDER_VERSION, battingOrder, keeperId, standInCaptainId: battingOrder[0]! };
  return sim.sealTieredOpeningState({ ...core, userOrder } as never) as unknown as PersistentWorldStateV21;
}

async function upgrade(from: string, to: string) {
  const at = "2027-03-01T00:00:00.000Z";
  const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
  const input = { saveId: "s", title: "Remembered order", ownerId: "owner", now: 1_000, updatedAt: at, checkWorldEdit: () => undefined, checkWashouts: { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts } };
  const { state } = await importPortableStreamed(repo, new Uint8Array(readFileSync(from)), input);
  if (state.worldStateVersion !== PERSISTENT_WORLD_STATE_V20_VERSION) throw new Error(`the export holds ${state.worldStateVersion}, not a V20 opening`);
  const next = withOrder(state as PersistentWorldStateV20);
  await repo.commit({ saveId: "s", kind: "AUTO", title: input.title, expectedRevision: state.revision, state: next, ownerId: "owner", now: 1_001, updatedAt: at });
  const bytes = await exportPortableCurrentStreamed(repo, "s", at);
  writeFileSync(to, bytes);
  console.log(JSON.stringify({ season: next.currentSeasonNumber, bytes: bytes.byteLength, userOrder: next.userOrder?.battingOrder?.length }));
}

function close(state: TieredMatchDayState) {
  const setup = sim.previewTieredRenewals({ state, nationPack, pressOfficer });
  const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [];
  while (!sim.previewTieredAuction({ state, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer }).run.complete) decisions.push("D");
  return sim.closeTieredWorldSeason({ state, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer });
}

async function pair(seasons: number) {
  let failed = false;
  const text = (value: unknown) => canonicalJson(JSON.parse(JSON.stringify(value)));
  const same = (what: string, a: unknown, b: unknown) => { if (text(a) !== text(b)) { failed = true; console.error(`DIFFERENT: ${what}`); } };
  const body = (state: object) => { const { worldStateVersion: _v, stateSha256: _s, userOrder: _o, ...rest } = state as Record<string, unknown>; void _v; void _s; void _o; return rest; };
  type Day = Awaited<ReturnType<typeof sim.playTieredWorldToNextMatchDayAsync>>;
  const pressOf = (state: TieredCareerSaveState) => ("press" in state ? state.press : null);
  const seed = argValue("--seed") ?? "lcxxvi-saved-order-pair";
  let plain = sim.createNewTieredWorldState({
    worldId: "world-saved-order", careerId: "career-saved-order", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: argValue("--managed") ?? "team-12", worldStateVersion: PERSISTENT_WORLD_STATE_V20_VERSION,
  } as never).state as unknown as PersistentWorldStateV20;
  let kept = withOrder(plain);
  for (let number = 1; number <= seasons; number += 1) {
    let [a, b]: [TieredCareerSaveState, TieredCareerSaveState] = [plain, kept];
    let days = 0;
    while (!sim.isTieredSeasonFinished(a)) {
      const [x, y]: [Day, Day] = [await sim.playTieredWorldToNextMatchDayAsync({ state: a, nationPack, pressOfficer }, turn), await sim.playTieredWorldToNextMatchDayAsync({ state: b, nationPack, pressOfficer }, turn)];
      days += 1;
      const where = `season ${number}, match day ${days}`;
      same(`${where}: progress`, x.state.progress, y.state.progress);
      same(`${where}: archives`, x.archives, y.archives);
      same(`${where}: press`, pressOf(x.state), pressOf(y.state));
      same(`${where}: the order`, sim.tieredSaveUserOrder(y.state), kept.userOrder);
      if (x.state.stateSha256 === y.state.stateSha256) { failed = true; console.error(`${where}: the save hashes are equal`); }
      [a, b] = [x.state, y.state];
    }
    const [x, y] = [close(a as TieredMatchDayState), close(b as TieredMatchDayState)];
    same(`season ${number}: season`, x.careerSeason, y.careerSeason);
    same(`season ${number}: record`, x.completedRecord, y.completedRecord);
    same(`season ${number}: digests`, x.digestSet, y.digestSet);
    same(`season ${number}: next opening`, body(x.state), body(y.state));
    const before = kept.userOrder!;
    [plain, kept] = [x.state as unknown as PersistentWorldStateV20, y.state as unknown as PersistentWorldStateV21];
    const squad = kept.lifecycle.activeWorld.teams.find((t) => t.teamId === kept.controlledTeamId)!.squadIds as readonly string[];
    same(`season ${number}: the order after the rollover`, kept.userOrder?.battingOrder ?? [], before.battingOrder!.filter((id) => squad.includes(id)));
    const all = x.completedRecord.tiers.flatMap((t) => t.completedMatches) as readonly TieredSeasonCompletion[];
    const wet = all.filter((c) => !tierFixturePlayed(c));
    const own = wet.filter((c) => [c.homeTeamId, c.awayTeamId].includes(plain.controlledTeamId!)).length;
    console.log(JSON.stringify({ season: number, days, washouts: wet.length, ownWashouts: own, remembered: [before.battingOrder!.length, kept.userOrder?.battingOrder?.length ?? 0], careerSeasonSha256: x.careerSeason.careerSeasonSha256, failed }));
  }
  process.exit(failed ? 1 : 0);
}

const from = argValue("--upgrade");
if (from) await upgrade(from, argValue("--output")!);
else await pair(Number(argValue("--seasons") ?? "3"));
