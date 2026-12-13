/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md): a short multi-season soak of a world state
 * V11 career (scouted estimates) beside its world state V10 twin (no scouting), same world, seed and club. Each season
 * is played in one go (`advanceTieredWorldSeasonAsync`, every match on auto) and its next opening checked. Per season it
 * records each club's cash, the scouting levels bought and the fees, and the size of the scouting state; it fails if a
 * V11 opening's scouting state does not validate against its live players, or if any balance is below 0.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step7/stage7a-scouting-soak.ts \
 *     [--seasons 5] [--seed lcxxvi-step7-stage7a-soak-v1] [--managed team-12] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V10_VERSION, PERSISTENT_WORLD_STATE_V11_VERSION, type PersistentWorldStateV11, type TieredOpeningState } from "@lcxxvi/contracts/tiered";
import {
  advanceTieredWorldSeasonAsync, createNewTieredWorldState, livePlayersOf, validateTieredScoutingState, verifyTieredWorldBytes,
} from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "5");
const seed = argValue("--seed") ?? "lcxxvi-step7-stage7a-soak-v1";
const managed = argValue("--managed") ?? "team-12";
const output = argValue("--output");

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const career = { worldId: "world-step7-stage7a-soak", careerId: "career-step7-stage7a-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };

const cashOf = (state: TieredOpeningState): number[] => (state.economy.cash.balances as readonly { balanceK: number }[]).map((b) => b.balanceK).sort((a: number, b: number) => a - b);
const summary = (xs: number[]) => ({ min: xs[0]!, median: xs[Math.floor(xs.length / 2)]!, max: xs.at(-1)!, total: xs.reduce((t, x) => t + x, 0) });
let failed = false;

let v11 = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V11_VERSION }).state;
let v10 = createNewTieredWorldState({ ...career, worldStateVersion: PERSISTENT_WORLD_STATE_V10_VERSION }).state;
const yieldNow = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
for (let season = 1; season <= seasons; season += 1) {
  const started = Date.now();
  v11 = (await advanceTieredWorldSeasonAsync({ state: v11, nationPack }, yieldNow)).state;
  v10 = (await advanceTieredWorldSeasonAsync({ state: v10, nationPack }, yieldNow)).state;
  const s = v11 as PersistentWorldStateV11;
  const players = livePlayersOf(s.lifecycle, s.economy);
  try {
    validateTieredScoutingState(s.scouting, {
      seasonNumber: s.currentSeasonNumber, teamIds: s.scouting.clubs.map((c) => c.teamId), seasonFeesK: new Map(s.scouting.clubs.map((c) => [c.teamId, c.feeK])), players,
    });
  } catch (e) { failed = true; console.error(`season ${season + 1} scouting: ${(e as Error).message}`); }
  const fees = s.economy.cash.ledger.filter((e) => e.type === "SCOUTING_FEE");
  const levels: Record<string, number> = {};
  for (const c of s.scouting.clubs) levels[c.level] = (levels[c.level] ?? 0) + 1;
  const cash11 = cashOf(v11), cash10 = cashOf(v10);
  if (cash11[0]! < 0) { failed = true; console.error(`season ${season + 1}: a balance below 0`); }
  const row = {
    openingOfSeason: season + 1, seconds: Math.round((Date.now() - started) / 1000), levels,
    feesThisPreSeasonK: fees.filter((e) => e.seasonNumber === season + 1).reduce((t, e) => t + e.debitK, 0), feesToDateK: fees.reduce((t, e) => t + e.debitK, 0),
    managedLevel: s.scouting.clubs.find((c) => c.teamId === managed)!.level,
    cashV11: summary(cash11), cashV10: summary(cash10), scoutingStateBytes: canonicalJson(s.scouting).length, playersKnown: players.length,
    v11StateSha256: s.stateSha256,
  };
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
}
process.exit(failed ? 1 : 0);
