/**
 * Plan step 8, stage 8B (docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md section 10; owner items 154 to 165): a
 * multi-season soak of a three-tier career with personality traits (world state V17), or of a world state V15 career
 * for comparison (`--version 15`). It plays as `stage8a-morale-soak.ts` does: each season match day by match day on
 * auto; the managed club keeps the players the computer's rule would keep; the auction is held with the managed club
 * dropping out of every lot; the season is closed, then closed again from the same decisions, and the two openings must
 * be the same byte for byte. Per season it records:
 *
 * - item 153: refusals at the tier 1 champion and at the tier 1 bottom four (the last four rows of the final tier 1
 *   table), and the champions (most titles, repeats, distinct champions, longest run, team-05's share);
 * - refusals at every club, renewals, auction lots and lots sold, squad sizes and clubs below the floor;
 * - morale at the season end and the next opening, bonds and their caps, captain changes;
 * - with traits (V17): each trait's spread at the next opening, trait changes by rule (and that no player changed more
 *   than one trait by more than one level), friendships soured and rivalries mended with the pairs eligible for each,
 *   "Wants to play at a higher level", "Looked after by the captain" and how many captains are Natural leaders.
 *
 * `--layer` plays a V17 career with the name layer; its rows carry each opening's morale hash, which must equal the
 * fictional career's on the same seed (the layer changes names only). With `--version 15` or `--version 16` and
 * `--upgrade-at N` the career is upgraded to V17 at season N's opening (twice, which must give the same state, with
 * the old state unchanged and every player's traits the career-start draw); with `--version 14` it first takes the 8A
 * upgrade at the same opening. It then plays on as V17.
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --import tsx scripts/step8/stage8b-traits-soak.ts \
 *     [--version 17] [--layer] [--seasons 20] [--seed lcxxvi-stage8a-soak-a] [--managed team-12] [--upgrade-at N] [--output <rows.jsonl>]
 *
 * Nothing is written to the repository. Exit 1 on any failed check.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_STATE_V14_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, PERSISTENT_WORLD_STATE_V16_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION,
  type CompletedTieredSeasonRecord, type PersistentWorldStateV14, type PersistentWorldStateV15, type PersistentWorldStateV16, type TieredAuctionDecision,
  type TieredMatchDayState, type TieredOpeningState,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { buildLifecycleRosterPack } from "@lcxxvi/simulation";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState, TieredMoraleState } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const version = Number(argValue("--version") ?? "17");
const layer = process.argv.includes("--layer");
const seasons = Number(argValue("--seasons") ?? "20");
const seed = argValue("--seed") ?? "lcxxvi-stage8a-soak-a";
const managed = argValue("--managed") ?? "team-12";
const upgradeAt = argValue("--upgrade-at") ? Number(argValue("--upgrade-at")) : null;
const output = argValue("--output");
const worldStateVersion = { 14: PERSISTENT_WORLD_STATE_V14_VERSION, 15: PERSISTENT_WORLD_STATE_V15_VERSION, 16: PERSISTENT_WORLD_STATE_V16_VERSION, 17: PERSISTENT_WORLD_STATE_V17_VERSION }[version];
if (!worldStateVersion || (layer && version !== 17) || (upgradeAt !== null && version === 17)) throw new Error("usage: --version 14, 15, 16 or 17; --layer with 17 only; --upgrade-at with 14 to 16 only");

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const career = { worldId: "world-stage8a-soak", careerId: "career-stage8a-soak", baseSeed: seed, startDate: "2027-03-01", world, nationPack, controlledTeamId: managed };

let failed = false;
const fail = (message: string) => { failed = true; console.error(message); };
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };
const TRAITS = ["temperament", "ambition", "loyalty", "leadership", "sociability"] as const;
const level = (traits: string, t: number) => traits.charCodeAt(t) - 48;
const ageOf = (p: Player, year: number) => year - Number.parseInt(p.birthDate.slice(0, 4), 10);
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const moraleOf = (s: TieredOpeningState): TieredMoraleState | null => ("morale" in s ? (s as unknown as { morale: TieredMoraleState }).morale : null);
const traitsOf = (m: TieredMoraleState | null) => (m ? sim.tieredMoraleTraits(m) : null);
const stats = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b);
  const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))]!;
  const bands = [0, 0, 0, 0, 0];
  for (const x of v) bands[Math.min(4, Math.floor(x / 20))]! += 1;
  return { mean: Math.round((v.reduce((t, x) => t + x, 0) / v.length) * 10) / 10, p10: at(0.1), median: at(0.5), p90: at(0.9), min: v[0], max: v.at(-1), bands, mid40to59: v.filter((x) => x >= 40 && x < 60).length };
};

let opening = sim.createNewTieredWorldState({ ...career, worldStateVersion, ...(layer ? { nameLayer: true } : {}) } as never).state as TieredOpeningState;
let lastRecord: CompletedTieredSeasonRecord | null = null;
let lastOpening: TieredOpeningState | null = null;
const champions: string[] = [];
const totals = { refusals: 0, managedRefusals: 0, championRefusals: 0, bottomFourRefusals: 0, renewed: 0, lots: 0, sold: 0, squadFloorBreaks: 0, soured: 0, sourEligible: 0, mended: 0, mendEligible: 0, wants: 0, lookedAfter: 0, traitChanges: 0 };
const changesByRule: Record<string, number> = {};
const squadSizes: number[] = [];

function upgradeTo17(season: number): void {
  // Stage 8A first for a V14 career (item 135), then 8B at the same opening (item 161).
  if (opening.worldStateVersion === PERSISTENT_WORLD_STATE_V14_VERSION) {
    const seasonPack = buildLifecycleRosterPack(lastOpening!.lifecycle.activeWorld, career.worldId, season - 1, 0);
    opening = sim.migrateTieredWorldStateV14ToV15(opening as PersistentWorldStateV14, nationPack, { record: lastRecord!, seasonPack });
  }
  const before = canonicalJson(opening);
  const old = opening as PersistentWorldStateV15 | PersistentWorldStateV16;
  const started = Date.now();
  const up = sim.migrateTieredWorldStateV15OrV16ToV17(old);
  const again = sim.migrateTieredWorldStateV15OrV16ToV17(old);
  if (canonicalJson(up) !== canonicalJson(again)) fail(`upgrade at ${season}: two upgrades differ`);
  if (canonicalJson(opening) !== before) fail(`upgrade at ${season}: the old state changed`);
  const drawn = up.morale.players.every((p) => p[6] === sim.tieredInitialTraits(seed, p[0]));
  if (!drawn) fail(`upgrade at ${season}: traits are not the career-start draws`);
  const kept = canonicalJson(up.morale.players.map((p) => p.slice(0, 6))) === canonicalJson(old.morale.players) && canonicalJson(up.morale.captains) === canonicalJson(old.morale.captains) &&
    canonicalJson(up.morale.bonds) === canonicalJson(old.morale.bonds);
  if (!kept) fail(`upgrade at ${season}: morale, captains or bonds changed`);
  const layerKept = canonicalJson(up.nameLayer) === canonicalJson(old.worldStateVersion === PERSISTENT_WORLD_STATE_V16_VERSION ? (old as PersistentWorldStateV16).nameLayer : null);
  if (!layerKept) fail(`upgrade at ${season}: the name layer was not kept`);
  console.log(JSON.stringify({ upgradedAt: season, from: old.worldStateVersion, upgradeMs: Date.now() - started, identical: canonicalJson(up) === canonicalJson(again), oldUnchanged: canonicalJson(opening) === before, drawn, kept, layerKept, stateSha256: up.stateSha256 }));
  opening = up;
}

for (let season = 1; season <= seasons; season += 1) {
  if (upgradeAt !== null && season === upgradeAt) upgradeTo17(season);
  const started = Date.now();
  let state: TieredCareerSaveState = opening;
  while (!sim.isTieredSeasonFinished(state)) state = (await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack }, turn)).state;
  const finished = state as TieredMatchDayState;
  const playedSeconds = (Date.now() - started) / 1000;
  const tracker = sim.tieredSaveMorale(finished);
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
  const tier1 = [...record.tiers[0].table].sort((a, b) => a.rank - b.rank);
  const bottomFour = tier1.slice(-4).map((r) => r.teamId);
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
  squadSizes.push(...sizes);
  if (next.economy.cash.balances.some((b) => b.balanceK < 0)) fail(`season ${season}: a balance below 0`);
  if (next.worldStateVersion !== opening.worldStateVersion) fail(`season ${season}: the opening is ${next.worldStateVersion}`);
  if (layer && canonicalJson(sim.tieredSaveNameLayer(next)) !== canonicalJson(sim.tieredNameLayerRef())) fail(`season ${season}: the name layer reference was not kept`);

  let morale: Record<string, unknown> | null = null;
  let traits: Record<string, unknown> | null = null;
  const mOpen = moraleOf(opening), mNext = moraleOf(next);
  if (mOpen && mNext && tracker) {
    const capsHold = sim.tieredBondCapsHold(mNext);
    if (!capsHold) fail(`season ${season}: bond caps broken`);
    morale = {
      seasonEnd: stats(finished.opening.lifecycle.activeWorld.players.map((p) => tracker.moraleOf(p.playerId))), opening: stats(mNext.players.map((p) => p[1])),
      friends: mNext.bonds.filter((b) => b[2] === "FRIEND").length, rivals: mNext.bonds.filter((b) => b[2] === "RIVAL").length, capsHold,
      captainChanges: mNext.captains.filter((c) => c[2] !== null && c[2] !== c[1]).length, moraleSha256: mNext.moraleSha256,
    };
  }
  const tOpen = traitsOf(mOpen), tNext = traitsOf(mNext);
  if (tOpen && tNext && tracker && mOpen && mNext) {
    const year = opening.currentCalendarYear;
    const playersOpen = new Map(finished.opening.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
    const clubOf = new Map<string, string>();
    for (const t of finished.opening.lifecycle.activeWorld.teams) for (const id of t.squadIds) clubOf.set(id, t.teamId);
    // Spread of each trait at the next opening.
    const spread = TRAITS.map((_, t) => { const n = [0, 0, 0]; for (const x of tNext.values()) n[level(x, t)]! += 1; return n; });
    // Changes this rollover, by rule, and the cap: at most one trait by one level a player.
    const changes = (mNext as Extract<TieredMoraleState, { traitChanges: unknown }>).traitChanges.filter((c) => c[4] === season);
    for (const c of changes) changesByRule[c[5]] = (changesByRule[c[5]] ?? 0) + 1;
    let capHolds = true;
    for (const [id, after] of tNext) {
      const before = tOpen.get(id);
      if (before === undefined) continue;
      const diffs = TRAITS.map((_, t) => Math.abs(level(after, t) - level(before, t))).filter((d) => d > 0);
      const recorded = changes.find((c) => c[0] === id);
      if (diffs.length > 1 || diffs.some((d) => d > 1) || (diffs.length === 1) !== (recorded !== undefined)) capHolds = false;
    }
    if (!capHolds) fail(`season ${season}: a trait changed outside the rules`);
    // Friendships that sour at the season end (item 159, 4.1), and the pairs eligible.
    const rivalsOpen = new Set(mOpen.bonds.filter((b) => b[2] === "RIVAL").flatMap((b) => [b[0], b[1]]));
    let sourEligible = 0;
    const soured = new Set<string>();
    for (const [a, b, kind] of mOpen.bonds) {
      if (kind !== "FRIEND" || !clubOf.has(a) || clubOf.get(a) !== clubOf.get(b)) continue;
      const pa = playersOpen.get(a)!, pb = playersOpen.get(b)!;
      if (pa.role !== pb.role || tracker.regulars.has(a) === tracker.regulars.has(b)) continue;
      const [reg, squad] = tracker.regulars.has(a) ? [a, b] : [b, a];
      if (ageOf(playersOpen.get(squad)!, year) < 23 || (tracker.played.get(reg) ?? 0) - (tracker.played.get(squad) ?? 0) < 4) continue;
      if (rivalsOpen.has(a) || rivalsOpen.has(b)) continue;
      sourEligible += 1;
      if (sim.tieredBondFlipDraw(seed, season, "SOUR", a, b) < sim.tieredSourChance(tOpen.get(squad)!)) { soured.add(pairKey(a, b)); rivalsOpen.add(a); rivalsOpen.add(b); }
    }
    // A pair that soured at this season's end may mend at the next opening (a different season), so a friendship dated the next season is allowed.
    for (const [a, b, kind, since] of mNext.bonds) if (kind === "FRIEND" && soured.has(pairKey(a, b)) && since !== season + 1) fail(`season ${season}: ${a} and ${b} soured but are friends`);
    // Rivalries that mend at the next opening (4.2): rivals at the season end, both regulars at one club at the opening.
    const nextClub = new Map<string, string>();
    const nextRegulars = new Set<string>();
    for (const t of next.lifecycle.activeWorld.teams) {
      for (const id of t.squadIds) nextClub.set(id, t.teamId);
      for (const id of sim.tieredRegulars(t.teamId, t.squadIds.map((id) => byId.get(id)!))) nextRegulars.add(id);
    }
    const rivalPairs = [...mOpen.bonds.filter((b) => b[2] === "RIVAL").map((b) => pairKey(b[0], b[1])), ...soured];
    const mendEligible = rivalPairs.filter((k) => { const [a, b] = k.split("|") as [string, string]; return nextClub.has(a) && nextClub.get(a) === nextClub.get(b) && nextRegulars.has(a) && nextRegulars.has(b); });
    const mended = mNext.bonds.filter((b) => b[2] === "FRIEND" && b[3] === season + 1 && mendEligible.includes(pairKey(b[0], b[1]))).length;
    // "Wants to play at a higher level": Ambitious regulars of tier 2 and 3 clubs not promoted.
    const promoted = new Set(next.lastRolloverReceipt?.promotedTeamIds ?? []);
    const lower = finished.opening.currentSeason.tiers.slice(1).flatMap((t) => t.teamIds).filter((id) => !promoted.has(id));
    let wants = 0;
    for (const t of finished.opening.lifecycle.activeWorld.teams) if (lower.includes(t.teamId)) for (const id of t.squadIds) if (tracker.regulars.has(id) && level(tOpen.get(id)!, 1) === 2) wants += 1;
    // At the next opening: "Looked after" and Natural leader captains.
    let lookedAfter = 0, leaderCaptains = 0;
    for (const [teamId, captainId] of mNext.captains) {
      if (level(tNext.get(captainId)!, 3) !== 2) continue;
      leaderCaptains += 1;
      for (const id of next.lifecycle.activeWorld.teams.find((t) => t.teamId === teamId)!.squadIds) if (id !== captainId && ageOf(byId.get(id)!, next.currentCalendarYear) <= 22) lookedAfter += 1;
    }
    traits = { spread, changes: changes.length, byRule: Object.fromEntries(changes.map((c) => c[5]).sort().map((code, _, all) => [code, all.filter((x) => x === code).length])), capHolds, soured: soured.size, sourEligible, mended, mendEligible: mendEligible.length, wants, lookedAfter, leaderCaptains };
    totals.soured += soured.size; totals.sourEligible += sourEligible; totals.mended += mended; totals.mendEligible += mendEligible.length; totals.wants += wants; totals.lookedAfter += lookedAfter; totals.traitChanges += changes.length;
  }
  const championRefusals = refused.filter((e) => e.teamId === record.championTeamId).length;
  const bottomFourRefusals = refused.filter((e) => bottomFour.includes(e.teamId)).length;
  totals.refusals += refused.length;
  totals.managedRefusals += refused.filter((e) => e.teamId === managed).length;
  totals.championRefusals += championRefusals;
  totals.bottomFourRefusals += bottomFourRefusals;
  totals.renewed += renewed.length;
  totals.lots += auction?.lots.length ?? 0;
  totals.sold += auction?.lots.filter((l) => l.winnerTeamId !== null).length ?? 0;
  totals.squadFloorBreaks += floorBreaks;
  const row = {
    season, version: opening.worldStateVersion, playedSeconds: Math.round(playedSeconds), refusals: refused.length, managedRefusals: refused.filter((e) => e.teamId === managed).length,
    championRefusals, bottomFourRefusals, bottomFour, renewed: renewed.length, lots: auction?.lots.length ?? 0, sold: auction?.lots.filter((l) => l.winnerTeamId !== null).length ?? 0,
    squadSizes: { min: Math.min(...sizes), max: Math.max(...sizes) }, floorBreaks, champion: record.championTeamId, tierWinners: record.tiers.map((t) => t.championTeamId),
    repeatChampion: champions.length > 1 && champions.at(-2) === record.championTeamId, morale, traits, openingSha256: next.stateSha256,
    replayIdentical: replay.state.stateSha256 === closed.state.stateSha256,
  };
  console.log(JSON.stringify(row));
  if (output) appendFileSync(output, `${JSON.stringify(row)}\n`);
  lastRecord = record;
  lastOpening = opening;
  opening = next;
}
const titles: Record<string, number> = {};
for (const c of champions) titles[c] = (titles[c] ?? 0) + 1;
const repeats = champions.filter((c, i) => i > 0 && champions[i - 1] === c).length;
let streak = 1, longest = 1;
for (let i = 1; i < champions.length; i += 1) { streak = champions[i] === champions[i - 1] ? streak + 1 : 1; longest = Math.max(longest, streak); }
const summary = {
  summary: true, seed, version, layer, upgradeAt, seasons, ...totals, changesByRule, champions, titles, mostTitles: Math.max(...Object.values(titles)), team05Titles: titles["team-05"] ?? 0,
  repeatChampions: repeats, distinctChampions: new Set(champions).size, longestStreak: longest, squadMin: Math.min(...squadSizes), squadMax: Math.max(...squadSizes), failed,
};
console.log(JSON.stringify(summary));
if (output) appendFileSync(output, `${JSON.stringify(summary)}\n`);
process.exit(failed ? 1 : 0);
