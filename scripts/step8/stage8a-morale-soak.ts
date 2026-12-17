/**
 * Plan step 8, stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md; owner items 127 to 137): a multi-season soak of a
 * three-tier career with morale (world state V15), or of a world state V14 career for comparison (`--version 14`, the
 * same script run on the revision before stage 8A). Each season is played match day by match day on auto; the managed
 * club keeps the players the computer's rule would keep; the auction is held with the managed club dropping out of every
 * lot; the season is closed, then closed again from the same decisions, and the two openings must be the same byte for
 * byte. Per season it records the refusals (every club's), the renewals, the auction's size, the squads (the floor of
 * 18, a keeper and five bowling-capable players), the tier 1 champion (item 84: how often a champion repeats) and, with
 * morale, its spread, bands, bonds (the caps of item 131) and captains.
 *
 * With `--version 16` the career is a world state V16 career with the optional name layer (owner decisions of 17 December
 * 2026): it plays as V15, and each opening must keep the pinned layer's reference, and no layer name may be shown for two
 * players (the layer's names against each other and against the names of players made during the career). Repeats among
 * the generated players' own names, which any career can have, are counted (`generatedRepeats`) and do not fail.
 *
 * With `--upgrade-at N` (V14 only) the career is upgraded to V15 at season N's opening from season N - 1's record and
 * squads (item 135): twice, which must give the same state, with the V14 state unchanged; it then plays on as V15.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step8/stage8a-morale-soak.ts \
 *     [--version 15] [--seasons 20] [--seed lcxxvi-stage8a-soak-a] [--managed team-12] [--upgrade-at N] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { canonicalJson } from "@lcxxvi/contracts";
import * as contracts from "@lcxxvi/contracts/tiered";
import type { CompletedTieredSeasonRecord, TieredAuctionDecision, TieredMatchDayState, TieredOpeningState } from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { buildLifecycleRosterPack } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const version = Number(argValue("--version") ?? "15");
const seasons = Number(argValue("--seasons") ?? "20");
const seed = argValue("--seed") ?? "lcxxvi-stage8a-soak-a";
const managed = argValue("--managed") ?? "team-12";
const upgradeAt = argValue("--upgrade-at") ? Number(argValue("--upgrade-at")) : null;
const output = argValue("--output");
// Read by name so that the same script runs on the revision before stage 8A, which has no V15.
const C = contracts as unknown as Record<string, string>;
const S = sim as unknown as Record<string, (...args: never[]) => unknown>;
const worldStateVersion = version === 16 ? C.PERSISTENT_WORLD_STATE_V16_VERSION! : version === 15 ? C.PERSISTENT_WORLD_STATE_V15_VERSION! : C.PERSISTENT_WORLD_STATE_V14_VERSION!;

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const layerNames = version === 16
  ? new Map((S.verifyTieredNameLayerBytes as unknown as (b: Uint8Array, w: unknown) => { players: { playerId: string; name: string }[] })(
    new Uint8Array(read("packages/data/worlds/australian-domestic-names-24-01.json")), world).players.map((p) => [p.playerId, p.name]))
  : null;
const career = { worldId: "world-stage8a-soak", careerId: "career-stage8a-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };

let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
let opening = sim.createNewTieredWorldState({ ...career, worldStateVersion } as never).state as TieredOpeningState;
let lastRecord: CompletedTieredSeasonRecord | null = null;
let lastOpening: TieredOpeningState | null = null;
const champions: string[] = [];
const totals = { refusals: 0, managedRefusals: 0, renewed: 0, lots: 0, sold: 0, squadFloorBreaks: 0 };
for (let season = 1; season <= seasons; season += 1) {
  if (upgradeAt !== null && season === upgradeAt && opening.worldStateVersion === C.PERSISTENT_WORLD_STATE_V14_VERSION) {
    const before = canonicalJson(opening);
    const prev = lastOpening!;
    const seasonPack = buildLifecycleRosterPack(prev.lifecycle.activeWorld, career.worldId, season - 1, 0);
    const migrate = S.migrateTieredWorldStateV14ToV15 as unknown as (s: unknown, n: unknown, l: unknown) => TieredOpeningState;
    const started = Date.now();
    const up = migrate(opening, nationPack, { record: lastRecord!, seasonPack });
    const again = migrate(opening, nationPack, { record: lastRecord!, seasonPack });
    if (canonicalJson(up) !== canonicalJson(again)) fail(`upgrade at ${season}: two upgrades differ`);
    if (canonicalJson(opening) !== before) fail(`upgrade at ${season}: the V14 state changed`);
    let refusedWithout = false;
    try { migrate(opening, nationPack, null); } catch { refusedWithout = true; }
    if (!refusedWithout) fail(`upgrade at ${season}: not refused without last season`);
    console.log(JSON.stringify({ upgradedAt: season, upgradeMs: Date.now() - started, identical: canonicalJson(up) === canonicalJson(again), refusedWithoutRecord: refusedWithout, stateSha256: up.stateSha256 }));
    opening = up;
  }
  const started = Date.now();
  let state: TieredCareerSaveState = opening;
  while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack }, turn)).state;
  const finished = state as TieredMatchDayState;
  const playedSeconds = (Date.now() - started) / 1000;
  const v15 = "morale" in opening;
  const moraleNow = v15 ? (S.tieredSaveMorale as unknown as (s: unknown) => { moraleOf: (id: string) => number })(finished) : null;
  // The managed club keeps whom the computer's rule would keep, each for his preferred term.
  const setup = sim.previewTieredRenewals({ state: finished, nationPack });
  const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
  const decisions: TieredAuctionDecision[] = [];
  for (;;) {
    const { run } = sim.previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals });
    if (run.complete) break;
    decisions.push("D");
  }
  const closed = sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals });
  const replay = sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions: [...decisions] }, renewals });
  if (replay.state.stateSha256 !== closed.state.stateSha256) fail(`season ${season}: the replayed close gave a different opening`);
  const next = closed.state;
  const record = closed.completedRecord;
  champions.push(record.championTeamId);
  const lines = next.economy.ledger.filter((e) => e.seasonNumber === season + 1);
  const refused = lines.filter((e) => e.summary.includes("refused a renewal"));
  const renewed = lines.filter((e) => e.type === "CONTRACT_RENEWED");
  const auction = (next as { lastAuction?: { lots: { winnerTeamId: string | null }[] } | null }).lastAuction ?? null;
  const byId = new Map(next.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  let floorBreaks = 0;
  const sizes = next.lifecycle.activeWorld.teams.map((t) => {
    const players = t.squadIds.map((id) => byId.get(id)!);
    const keepers = players.filter((p) => p.role === "KEEPER").length;
    const bowlers = players.filter(isBowlingCapable).length;
    if (players.length < 18 || players.length > 22 || keepers < 1 || bowlers < 5) { floorBreaks += 1; fail(`season ${season}: ${t.teamId} squad ${players.length}, keepers ${keepers}, bowlers ${bowlers}`); }
    return players.length;
  });
  if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`season ${season}: a balance below 0`);
  let shownNamesUnique: boolean | null = null;
  let generatedRepeats: number | null = null;
  if (layerNames) {
    const ref = (S.tieredSaveNameLayer as unknown as (x: unknown) => unknown)(next);
    if (canonicalJson(ref) !== canonicalJson((S.tieredNameLayerRef as unknown as () => unknown)())) fail(`season ${season}: the name layer reference was not kept`);
    if (next.worldStateVersion !== worldStateVersion) fail(`season ${season}: the opening is ${next.worldStateVersion}`);
    const shown = new Map<string, string>();
    for (const p of next.lifecycle.activeWorld.players) shown.set(p.playerId, layerNames.get(p.playerId) ?? p.name);
    for (const f of next.economy.freeAgents) shown.set(f.playerId, layerNames.get(f.playerId) ?? f.player.name);
    const seen = new Map<string, string>();
    const repeats: string[] = [];
    for (const [id, name] of shown) {
      const other = seen.get(name.toLowerCase());
      if (other !== undefined) repeats.push(`${other} and ${id}`);
      else seen.set(name.toLowerCase(), id);
    }
    // Players made during the career (youth, new free agents) keep the generator's names, which can repeat in any
    // career; only a repeat involving a layer name is a failure of the layer.
    const layerRepeats = repeats.filter((pair) => pair.split(" and ").some((id) => layerNames.has(id)));
    shownNamesUnique = layerRepeats.length === 0;
    generatedRepeats = repeats.length - layerRepeats.length;
    if (!shownNamesUnique) fail(`season ${season}: a layer name shown twice: ${layerRepeats.join("; ")}`);
  }
  let morale: Record<string, unknown> | null = null;
  if ("morale" in next) {
    const m = (next as unknown as { morale: { players: [string, number][]; bonds: [string, string, string][]; captains: [string, string, string | null][] } }).morale;
    const values = m.players.map((p) => p[1]).sort((a, b) => a - b);
    const bands = [0, 0, 0, 0, 0];
    for (const v of values) bands[Math.min(4, Math.floor(v / 20))]! += 1;
    const capsHold = (S.tieredBondCapsHold as unknown as (x: unknown) => boolean)(m);
    if (!capsHold) fail(`season ${season}: bond caps broken`);
    const ended = moraleNow ? finished.opening.lifecycle.activeWorld.players.map((p) => moraleNow.moraleOf(p.playerId)).sort((a, b) => a - b) : [];
    morale = {
      seasonEnd: ended.length ? { min: ended[0], median: ended[Math.floor(ended.length / 2)], max: ended.at(-1), mean: Math.round((ended.reduce((t, v) => t + v, 0) / ended.length) * 10) / 10 } : null,
      opening: { min: values[0], median: values[Math.floor(values.length / 2)], max: values.at(-1) }, bands,
      friends: m.bonds.filter((b) => b[2] === "FRIEND").length, rivals: m.bonds.filter((b) => b[2] === "RIVAL").length, capsHold,
      captainChanges: m.captains.filter((c) => c[2] !== null && c[2] !== c[1]).length,
    };
  }
  totals.refusals += refused.length;
  totals.managedRefusals += refused.filter((e) => e.teamId === managed).length;
  totals.renewed += renewed.length;
  totals.lots += auction?.lots.length ?? 0;
  totals.sold += auction?.lots.filter((l) => l.winnerTeamId !== null).length ?? 0;
  totals.squadFloorBreaks += floorBreaks;
  const row = {
    season, version: opening.worldStateVersion, playedSeconds: Math.round(playedSeconds), refusals: refused.length, managedRefusals: refused.filter((e) => e.teamId === managed).length,
    renewed: renewed.length, lots: auction?.lots.length ?? 0, sold: auction?.lots.filter((l) => l.winnerTeamId !== null).length ?? 0,
    squadSizes: { min: Math.min(...sizes), max: Math.max(...sizes) }, floorBreaks, champion: record.championTeamId,
    repeatChampion: champions.length > 1 && champions.at(-2) === record.championTeamId, morale, openingSha256: next.stateSha256,
    replayIdentical: replay.state.stateSha256 === closed.state.stateSha256, ...(layerNames ? { shownNamesUnique, generatedRepeats } : {}),
  };
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
  lastRecord = record;
  lastOpening = opening;
  opening = next;
}
const repeats = champions.filter((c, i) => i > 0 && champions[i - 1] === c).length;
let streak = 1, longest = 1;
for (let i = 1; i < champions.length; i += 1) { streak = champions[i] === champions[i - 1] ? streak + 1 : 1; longest = Math.max(longest, streak); }
const summary = { summary: true, seed, version, seasons, ...totals, champions, repeatChampions: repeats, distinctChampions: new Set(champions).size, longestStreak: longest };
console.log(JSON.stringify(summary));
if (output) appendFileSync(output, `${JSON.stringify(summary)}\n`);
process.exit(failed ? 1 : 0);
