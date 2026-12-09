/**
 * Plan step 5, stage 3 part B (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, sections 8.5 and 13): a headless
 * multi-season run of the three-tier world with the tiered economy, club cash, the player lifecycle and the nationality
 * ledger. Not a game path; nothing is persisted. Reports: docs/pavilion/step5/STAGE3B_ECONOMY_AND_LIFECYCLE.md and, with
 * the owner's nation-depth fix and pick order of 9 December, docs/pavilion/step5/STAGE3B2_DEPTH_AND_FIVE_SEASONS.md.
 *
 *   node --import tsx scripts/step5/tiered-career-run.ts [--seasons 5] [--seed <base seed>] [--managed team-17]
 *     [--output <summary.json>] [--final-world <world.json>]
 *
 * `--final-world` also writes the last season's squads as a world pack, with a manifest beside it naming the tiers of
 * the season after, so `scripts/step5/tier-gradient-round-robin.ts --world <world.json>` can measure the tier gaps.
 * Exit 1 if any invariant fails. The output is a small JSON summary; raw outputs are not committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_SQUAD_ECONOMY_MODEL_V1 } from "@lcxxvi/data/tiered";
import { createStateHasher, selectSeasonXIV2, verifyEconomyLedgerChain } from "@lcxxvi/simulation";
import {
  ledgerNationality, nationPoolCounts, tieredCareerRunSteps, validateTieredEconomyState, validateTieredLifecycleState, verifyClubCashLedger, verifyTieredWorldBytes,
  type TieredCareerSeason, type TieredTiers,
} from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const seasons = Number(argValue("--seasons") ?? "5");
const baseSeed = argValue("--seed") ?? "lcxxvi-step5-stage3b-run-v1";
const managed = argValue("--managed") ?? "team-17";
const outputPath = argValue("--output");
const finalWorldPath = argValue("--final-world");
const MODEL_SHA256 = "8c3dda70c5c5e8ada5d4cb76aa709729c707567557c737d493c74e1608afb94b";

const worldBytes = readFileSync("packages/data/worlds/fictional-tiers-24-01.json");
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-tiers-24-01.manifest.json", "utf8"));
const nationBytes = readFileSync("packages/data/worlds/fictional-nations-08-01.json");
const { world, nationPack } = verifyTieredWorldBytes(new Uint8Array(worldBytes), manifest, new Uint8Array(nationBytes));
const hash = createStateHasher().hash;

const failures: string[] = [];
const check = (ok: boolean, message: string) => { if (!ok) failures.push(message); };
const TIERS = ["tier-1", "tier-2", "tier-3"] as const;
const mean = (xs: readonly number[]) => (xs.length === 0 ? 0 : Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10);
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const countBy = (xs: readonly string[]) => { const out: Record<string, number> = {}; for (const x of [...xs].sort()) out[x] = (out[x] ?? 0) + 1; return out; };
const byTier = <T>(tiers: TieredTiers, f: (teamIds: readonly string[], tierId: string) => T) => Object.fromEntries(TIERS.map((t, i) => [t, f(tiers[i]!, t)]));

/**
 * A descriptive strength index only (not a game rule): a player's T20 batting mean (defence, timing, power, rotation,
 * against pace, against spin) or, for a bowler, the bowling mean (control, movement, variation) if higher.
 */
function playerIndex(p: Player): number {
  const s = p.skills.T20!;
  const bat = (s.defence + s.timing + s.power + s.rotation + s.vsPace + s.vsSpin) / 6;
  const bowl = p.bowlingStyle === null ? 0 : (s.control + s.movement + s.variation) / 3;
  return Math.max(bat, bowl);
}

function clubStrength(c: TieredCareerSeason, teamId: string) {
  const w = c.lifecycleDuring.activeWorld;
  const team = w.teams.find((t) => t.teamId === teamId)!;
  const players = team.squadIds.map((id) => w.players.find((p) => p.playerId === id)!);
  const xi = selectSeasonXIV2(teamId, players.map((player) => ({ player, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } })));
  const xiIds = new Set(xi.playerIds);
  return { squadSize: players.length, squadIndex: mean(players.map(playerIndex)), xiIndex: mean(players.filter((p) => xiIds.has(p.playerId)).map(playerIndex)) };
}

function checkSeason(c: TieredCareerSeason, previous: TieredCareerSeason | undefined) {
  const s = `season ${c.seasonNumber}`;
  const { economyDuring, rollover } = c;
  const after = rollover.economy;
  // Fresh validation of both states (no fast path): hashes, ledger chains, budgets and cash.
  for (const [label, econ, seasonNumber, lifecycle] of [["during", economyDuring, c.seasonNumber, c.lifecycleDuring], ["after", after, c.seasonNumber + 1, rollover.lifecycle]] as const) {
    try {
      validateTieredEconomyState(JSON.parse(JSON.stringify(econ)), lifecycle, seasonNumber);
      verifyEconomyLedgerChain(econ.ledger);
      verifyClubCashLedger(econ.cash);
    } catch (error) { failures.push(`${s} ${label}: economy invalid: ${(error as Error).message}`); }
    check(econ.cash.balances.every((b) => b.balanceK >= 0), `${s} ${label}: a cash balance below 0`);
    check(hash(econ.model) === MODEL_SHA256 && canonicalJson(econ.model) === canonicalJson(TIERED_SQUAD_ECONOMY_MODEL_V1), `${s} ${label}: the economy model changed`);
    check(econ.freeAgents.length >= 48 && econ.freeAgents.length <= 120, `${s} ${label}: free-agent pool ${econ.freeAgents.length} outside 48 to 120`);
    for (const b of econ.clubBudgets) {
      const owed = sum(econ.contracts.filter((k) => k.teamId === b.teamId && k.startsSeasonNumber <= seasonNumber && k.expiresAfterSeasonNumber >= seasonNumber).map((k) => k.annualWageK));
      check(owed <= b.annualWageBudgetK, `${s} ${label}: ${b.teamId} overspent (${owed} > ${b.annualWageBudgetK})`);
      check(b.cashTopUpK <= TIERED_SQUAD_ECONOMY_MODEL_V1.tierBudgetsK[Number(b.tierId.slice(5)) - 1]! / 4 + 1, `${s} ${label}: ${b.teamId} top-up over the limit`);
    }
  }
  try { validateTieredLifecycleState(JSON.parse(JSON.stringify(rollover.lifecycle))); } catch (error) { failures.push(`${s}: lifecycle invalid: ${(error as Error).message}`); }
  // Money at the rollover: three title bonuses and eight assisting fees.
  const newEntries = after.cash.ledger.slice(economyDuring.cash.ledger.length);
  check(economyDuring.cash.ledger.every((e, i) => canonicalJson(e) === canonicalJson(after.cash.ledger[i])), `${s}: the cash ledger was rewritten`);
  check(newEntries.filter((e) => e.type === "TITLE_BONUS").length === 3 && newEntries.filter((e) => e.type === "TITLE_BONUS").every((e) => e.creditK === 3000), `${s}: three title bonuses of 3,000k`);
  check(newEntries.filter((e) => e.type === "ASSISTING_FEE").length === 8 && newEntries.filter((e) => e.type === "ASSISTING_FEE").every((e) => e.creditK === 1500), `${s}: eight assisting fees of 1,500k`);
  // Every active player has a nationality (nation pack or ledger), and the ledger stays under its cap.
  const ledgerIds = new Set(c.nationalityLedger.map((e) => e.playerId));
  const missing = rollover.lifecycle.activeWorld.players.filter((p) => nationPack.nationality[p.playerId] === undefined && !ledgerIds.has(p.playerId));
  check(missing.length === 0, `${s}: ${missing.length} players without a nationality`);
  check(c.nationalityLedger.length <= 20000, `${s}: nationality ledger over 20,000`);
  check(!previous || c.nationalityLedger.slice(0, previous.nationalityLedger.length).every((e, i) => canonicalJson(e) === canonicalJson(previous.nationalityLedger[i])), `${s}: the nationality ledger was rewritten`);
  // Squads within the lifecycle rules, every player in one squad.
  const squads = rollover.lifecycle.activeWorld.teams.map((t) => t.squadIds.length);
  check(squads.every((n) => n >= 18 && n <= 22), `${s}: a squad outside 18 to 22`);
  check(new Set(rollover.lifecycle.activeWorld.teams.flatMap((t) => t.squadIds)).size === sum(squads), `${s}: a player in two squads`);
}

function seasonSummary(c: TieredCareerSeason, wallMs: number, rolloverMs: number) {
  const tiers = c.season.end.nextTiers;
  const seasonTiers = TIERS.map((t) => c.season.tables[TIERS.indexOf(t)]!.map((r) => r.teamId)) as unknown as TieredTiers;
  const budgetsDuring = new Map(c.economyDuring.clubBudgets.map((b) => [b.teamId, b]));
  const budgetsAfter = new Map(c.rollover.economy.clubBudgets.map((b) => [b.teamId, b]));
  const balanceDuring = new Map(c.economyDuring.cash.balances.map((b) => [b.teamId, b.balanceK]));
  const money = new Map(c.rollover.money.map((m) => [m.teamId, m]));
  const strength = new Map(seasonTiers.flat().map((id) => [id, clubStrength(c, id)]));
  const winners = TIERS.map((_, i) => c.season.tables[i]![0]!.teamId);
  return {
    seasonNumber: c.seasonNumber, seasonWallMs: wallMs, rolloverWallMs: rolloverMs, withinBudget150000Ms: wallMs + rolloverMs <= 150_000,
    heapUsedMiBAfter: Math.round(process.memoryUsage().heapUsed / 2 ** 20),
    tierWinners: winners, champion: c.season.end.championTeamId,
    movements: c.season.end.movements.map((m) => `${m.teamId} ${m.fromTierId}->${m.toTierId}`),
    duringSeason: byTier(seasonTiers, (ids) => ({
      budgetsK: ids.map((id) => budgetsDuring.get(id)!.annualWageBudgetK), meanBudgetK: mean(ids.map((id) => budgetsDuring.get(id)!.annualWageBudgetK)),
      committedK: ids.map((id) => budgetsDuring.get(id)!.committedWagesK), meanCommittedK: mean(ids.map((id) => budgetsDuring.get(id)!.committedWagesK)),
      basis: Object.fromEntries(["TIER", "TIER_WITH_CUSHION", "TIER_WITH_CASH", "HELD_AT_WAGES_OWED"].map((b) => [b, ids.filter((id) => budgetsDuring.get(id)!.basis === b).length])),
      cashK: ids.map((id) => balanceDuring.get(id)!), totalCashK: sum(ids.map((id) => balanceDuring.get(id)!)),
      squadSizes: ids.map((id) => strength.get(id)!.squadSize), meanSquadIndex: mean(ids.map((id) => strength.get(id)!.squadIndex)), meanXiIndex: mean(ids.map((id) => strength.get(id)!.xiIndex)),
      callUps: sum(ids.map((id) => c.season.callUpsByClub[id] ?? 0)),
    })),
    rollover: byTier(tiers, (ids) => ({
      titleBonusesK: sum(ids.map((id) => money.get(id)!.titleBonusK)), assistingFeesK: sum(ids.map((id) => money.get(id)!.assistingFeeK)),
      topUpsK: sum(ids.map((id) => money.get(id)!.plan.cashTopUpK)), chargedK: sum(ids.map((id) => money.get(id)!.plan.cashChargedK)),
      cushionsK: sum(ids.map((id) => money.get(id)!.plan.cushionK)),
      wagesOwedK: ids.map((id) => money.get(id)!.plan.wagesOwedK), budgetsK: ids.map((id) => budgetsAfter.get(id)!.annualWageBudgetK),
      heldAtWagesOwed: ids.filter((id) => budgetsAfter.get(id)!.basis === "HELD_AT_WAGES_OWED"),
      cashAfterK: ids.map((id) => c.rollover.economy.cash.balances.find((b) => b.teamId === id)!.balanceK),
    })),
    callUpsByClub: c.season.callUpsByClub,
    callUps: c.season.callUps.entries.length, protectionHits: c.season.protectionHits.length,
    callUpsByNation: countBy(c.season.callUps.entries.map((e) => e.nationId)),
    protectionHitsByClub: countBy(c.season.protectionHits.map((h) => h.clubTeamId)),
    protectionHitsByReason: countBy(c.season.protectionHits.map((h) => h.reason)),
    squadSizes: c.season.squads.map((q) => ({ nationId: q.nationId, windowIndex: q.windowIndex, size: q.playerIds.length })),
    shortSquads: c.season.squads.filter((q) => q.playerIds.length < 13).map((q) => ({ nationId: q.nationId, windowIndex: q.windowIndex, size: q.playerIds.length })),
    fullerSearches: c.season.squads.filter((q) => q.fullerSearch).map((q) => ({ nationId: q.nationId, windowIndex: q.windowIndex, elevensTried: q.fullerSearch!.elevensTried })),
    // Each nation's pool: club players by nation (pack, then ledger), in the season's squads and after the rollover.
    nationPoolsDuring: nationPoolCounts(c.lifecycleDuring.activeWorld.players, nationPack, ledgerNationality(c.nationalityLedger)),
    nationPoolsAfterRollover: nationPoolCounts(c.rollover.lifecycle.activeWorld.players, nationPack, ledgerNationality(c.nationalityLedger)),
    createdNationalities: countBy(c.nationalityLedger.filter((e) => e.seasonNumber === c.seasonNumber + 1).map((e) => e.nationId)),
    cashByClubAfterK: Object.fromEntries(c.rollover.economy.cash.balances.map((b) => [b.teamId, b.balanceK])),
    squadSizesAfterRollover: Object.fromEntries(c.rollover.lifecycle.activeWorld.teams.map((t) => [t.teamId, t.squadIds.length])),
    transition: {
      aiRenewed: c.rollover.transitionSummary.aiRenewedCount, expiredToFreeAgency: c.rollover.transitionSummary.expiredToFreeAgencyIds.length,
      retiredContracts: c.rollover.transitionSummary.retiredContractClosedIds.length, youthSigned: c.rollover.transitionSummary.youthContractsSignedIds.length,
      freeAgentSignings: c.rollover.transitionSummary.aiOffseasonFreeAgentSigningsIds.length, minimumTopUps: c.rollover.transitionSummary.minimumTopupSignedIds.length,
      createdPlayers: Object.fromEntries(["YOUTH_PROSPECT", "EMERGENCY_YOUTH", "GENERATED_FREE_AGENT", "MINIMUM_TOP_UP"].map((k) => [k, c.rollover.createdPlayers.filter((p) => p.source === k).length])),
      retiredPlayersTotal: c.rollover.lifecycle.retiredPlayers.length,
    },
    freeAgentPool: c.rollover.economy.freeAgents.length, nationalityLedgerEntries: c.nationalityLedger.length,
    cashLedgerEntries: c.rollover.economy.cash.ledger.length, economyLedgerEntries: c.rollover.economy.ledger.length,
    careerSeasonSha256: c.careerSeasonSha256, resultSha256: c.season.resultSha256,
  };
}

const machine = { cpu: cpus()[0]?.model ?? "unknown", logicalCpus: cpus().length, memoryGiB: Math.round(totalmem() / 2 ** 30), node: process.version, platform: process.platform };
const steps = tieredCareerRunSteps({ worldId: "world-step5-stage3b", careerId: "career-step5-stage3b", baseSeed, seasons, startDate: "2027-03-01", world, nationPack, managedTeamId: managed });
const summaries = [];
const done: TieredCareerSeason[] = [];
let seasonStarted = performance.now();
let lastProgress = seasonStarted;
let runSha256 = "";
let stoppedBy: string | null = null;
for (;;) {
  let step: ReturnType<typeof steps.next>;
  try { step = steps.next(); } catch (error) {
    // An invariant the engine enforces (for example a nation that cannot name a legal squad) stops the run: report it.
    stoppedBy = (error as Error).message;
    failures.push(`season ${done.length + 1}: run stopped: ${stoppedBy}`);
    break;
  }
  if (step.done) { runSha256 = step.value.runSha256; break; }
  const value = step.value;
  if (!("careerSeasonVersion" in value)) { lastProgress = performance.now(); continue; }
  const now = performance.now();
  checkSeason(value, done.at(-1));
  summaries.push(seasonSummary(value, Math.round(lastProgress - seasonStarted), Math.round(now - lastProgress)));
  done.push(value);
  console.error(`season ${value.seasonNumber}: ${Math.round(lastProgress - seasonStarted)} ms + rollover ${Math.round(now - lastProgress)} ms, champion ${value.season.end.championTeamId}, ${value.careerSeasonSha256.slice(0, 12)}`);
  seasonStarted = performance.now();
  lastProgress = seasonStarted;
}

// Title concentration across the run.
const tierWinners = summaries.map((s) => s.tierWinners);
const concentration = Object.fromEntries(TIERS.map((t, i) => {
  const w = tierWinners.map((x) => x[i]!);
  return [t, { winners: w, distinct: new Set(w).size, repeatWinners: [...new Set(w)].filter((id) => w.filter((x) => x === id).length > 1) }];
}));
const promoted = done.map((c) => c.season.end.movements.filter((m) => m.toTierId < m.fromTierId).map((m) => m.teamId));
const relegated = done.map((c) => c.season.end.movements.filter((m) => m.toTierId > m.fromTierId).map((m) => m.teamId));
const yoYo = done.slice(1).map((c, i) => ({ seasonNumber: c.seasonNumber, promotedLastSeasonRelegatedNow: relegated[i + 1]!.filter((id) => promoted[i]!.includes(id)) }));
// Tier 3 winners who went on to win tier 2 the season after.
const t3ThenT2 = done.slice(1).map((c, i) => ({ seasonNumber: c.seasonNumber, team: tierWinners[i]![2]!, wonTier2: tierWinners[i + 1]![1] === tierWinners[i]![2] }));
const callUpsTotalsByClub: Record<string, number[]> = {};
for (const s of summaries) for (const [id, n] of Object.entries(s.callUpsByClub)) (callUpsTotalsByClub[id] ??= []).push(n);
const finalTiers = done.at(-1)?.season.end.nextTiers ?? null;
// Each club's tier in every season played, and in the season after the last.
const tierOf = (tiers: TieredTiers, id: string) => tiers.findIndex((t) => t.includes(id)) + 1;
const tierHistory = Object.fromEntries(T20_TIERED_LEAGUE_COMPETITION.teamIds.map((id) => [id, [
  ...done.map((c) => tierOf(c.season.tiers as TieredTiers, id)), ...(finalTiers ? [tierOf(finalTiers as TieredTiers, id)] : []),
]]));

if (finalWorldPath && done.length > 0 && finalTiers) {
  const last = done.at(-1)!;
  writeFileSync(finalWorldPath, JSON.stringify(last.rollover.lifecycle.activeWorld));
  writeFileSync(finalWorldPath.replace(/\.json$/, ".manifest.json"), JSON.stringify({
    worldCanonicalSha256: hash(last.rollover.lifecycle.activeWorld), tierSkillOffsets: manifest.tierSkillOffsets, homeGroundIds: manifest.homeGroundIds,
    initialTiers: TIERS.map((tierId, i) => ({ tierId, teamIds: [...finalTiers[i]!] })),
  }));
}

const summary = {
  reportVersion: "LC_STEP5_STAGE3B_TIERED_CAREER_RUN_V2", baseSeed, seasons, managedTeamId: managed, startDate: "2027-03-01",
  competitionId: T20_TIERED_LEAGUE_COMPETITION.competitionId, machine, modelSha256: MODEL_SHA256, invariantsPassed: failures.length === 0, failures,
  seasonsCompleted: done.length, stoppedBy, runSha256, titleConcentration: concentration, promotedRelegatedStraightBack: yoYo, tier3WinnerThenTier2: t3ThenT2,
  callUpsByClubBySeason: callUpsTotalsByClub, finalTiers, tierHistory, seasons_: summaries,
};
const text = JSON.stringify(summary, null, 2) + "\n";
if (outputPath) writeFileSync(outputPath, text);
process.stdout.write(text);
if (failures.length > 0) process.exit(1);
