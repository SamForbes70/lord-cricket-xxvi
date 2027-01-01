/**
 * Plan step 5, stage 5B: the proof run of the three-tier world (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md,
 * section 10, row "5 Proof", and section 13.7; owner items 27, 32, 36, 37 and 42 in
 * docs/decisions/OWNER_DECISIONS_2026-12-07.md). Report: docs/pavilion/step5/STAGE5B_PROOF.md.
 *
 * A fresh 24-club career (world state V9, user matches allowed) on a new seed, played for `--seasons` seasons match day
 * by match day, as the web app plays it:
 *
 * - Persisted path: every match day is played from the save loaded back from an on-disk store, committed, and loaded
 *   again; each season is closed from the loaded save and its opening committed and loaded again.
 * - Unpersisted twin: the same career played in memory with the same inputs, never saved or loaded. Every match day's
 *   state hash, and each season's `careerSeasonSha256`, finished-season record and next opening, must equal the
 *   persisted path's.
 * - At every season opening: export V10 (streamed), import into a fresh store (a fresh profile), load it there, and
 *   check the state hash; the import exported again must give the same file apart from the summary's kind.
 * - In the `--user-seasons` seasons the user plays every tier fixture of the managed club through the stage 4C store
 *   path (`prepareTieredUserMatch`, the match played to its end by the fixture autopilot, then applied with
 *   `playTieredWorldToNextMatchDayAsync`): odd rounds with a changed eleven, even rounds with the policy's eleven. After
 *   match day `--mid-day` the career is exported V10, imported into a fresh store and played on there to the season's
 *   end with the same inputs: its `careerSeasonSha256`, record and next opening must equal the uninterrupted twin's
 *   (owner item 42, the check stage 4C deviation 12 removed from the unit test).
 *
 * Invariants each season (FAIL on any breach): call-up protection for every club in every window; every nation names
 * a legal squad every window; tier sizes; every club's budget, the economy ledger and the cash ledger validate, no
 * balance below 0; persisted and unpersisted hashes equal. Measurements: money, cash, budgets, committed wages and squad
 * strength by tier; title concentration; match-day save size and time (item 36); history kept inside the save
 * (item 32); stored bytes; export and import size, time and Node heap. The season `--keep-export-season` export is
 * written to the work directory for the browser import measurement (scripts/step5/tiered-proof-browser-import.ts).
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node --expose-gc --import tsx scripts/step5/tiered-proof-soak.ts \
 *     --work-dir <dir> [--seasons 20] [--seed lcxxvi-step5-proof-v1] [--managed team-12] [--user-seasons 3,8,14,20] \
 *     [--mid-day 10] [--keep-export-season 20] [--resume]
 *
 * The work directory holds the store, `seasons.jsonl` (one row a season), `match-days.jsonl` (one row a match day),
 * `twin-opening.json` (the twin's opening, read only by `--resume`) and the kept export. None of it is committed.
 * `--resume` continues after the last season in `seasons.jsonl`: the persisted path from its store, the twin from its
 * file. Exit 1 if any check fails.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, release, totalmem } from "node:os";
import { join } from "node:path";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V10_VERSION, PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION, TIER_MATCH_COMPLETION_V2_VERSION, type TieredMatchDayState, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_SQUAD_ECONOMY_MODEL_V1 } from "@lcxxvi/data/tiered";
import { parseZip } from "@lcxxvi/persistence";
import { TieredWorldRepository, type TieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed } from "@lcxxvi/persistence/tiered-portable";
import { createRosterT20Session, createStateHasher, executeRosterT20Command, fixtureAutopilotStepV2, selectSeasonXIV2, verifyEconomyLedgerChain } from "@lcxxvi/simulation";
import {
  closeTieredWorldSeason, createNewTieredWorldState, isTieredMatchDayState, isTieredSeasonFinished, ledgerNationality, openingOfTieredSave,
  playTieredWorldToNextMatchDayAsync, prepareTieredUserMatch, tieredUserMatchFixtureId, validateTieredEconomyState, validateTieredLifecycleState,
  verifyClubCashLedger, verifyTieredWorldBytes, type TieredCareerSeason, type TieredUserMatch,
  type TieredUserMatchSetup, type TieredWorldSeasonAdvance,
} from "@lcxxvi/simulation/tiered";
import { DiskTieredWorldStore } from "./disk-tiered-store.js";

// ----- Arguments and set-up --------------------------------------------------------------------------------------------

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const workDir = argValue("--work-dir");
if (!workDir) throw new Error("--work-dir is required");
const SEASONS = Number(argValue("--seasons") ?? "20");
const BASE_SEED = argValue("--seed") ?? "lcxxvi-step5-proof-v1";
const MANAGED = argValue("--managed") ?? "team-12";
const USER_SEASONS = new Set((argValue("--user-seasons") ?? "3,8,14,20").split(",").filter(Boolean).map(Number));
const MID_DAY = Number(argValue("--mid-day") ?? "10");
const KEEP_EXPORT_SEASON = Number(argValue("--keep-export-season") ?? String(SEASONS));
const RESUME = process.argv.includes("--resume");
/** Stage 5E: the new career's world state, V9 (stages 5B and 5D) or V10 (the smaller save, as the app now starts). */
const WORLD_STATE = argValue("--world-state") ?? "v9";
if (WORLD_STATE !== "v9" && WORLD_STATE !== "v10") throw new Error("--world-state is v9 or v10");
const SAVE_ID = "tiered-proof";
const OWNER = "stage5b-proof";
const TITLE = "Stage 5B proof";
const CAREER_IDS = { worldId: "world-step5-proof", careerId: "career-step5-proof" } as const;
const START_DATE = "2027-03-01";
const MODEL_SHA256 = "8c3dda70c5c5e8ada5d4cb76aa709729c707567557c737d493c74e1608afb94b";
const TIERS = ["tier-1", "tier-2", "tier-3"] as const;
const RULES = T20_TIERED_LEAGUE_COMPETITION.internationals;
const BIG = 1 << 30;

mkdirSync(workDir, { recursive: true });
const storeDir = join(workDir, "store");
const seasonsFile = join(workDir, "seasons.jsonl");
const daysFile = join(workDir, "match-days.jsonl");
const twinFile = join(workDir, "twin-opening.json");
const logFile = join(workDir, "progress.log");
const log = (line: string) => { const text = `${new Date().toISOString()} ${line}\n`; process.stderr.write(text); appendFileSync(logFile, text); };

const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(readFileSync("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(readFileSync("packages/data/worlds/fictional-tiers-24-01.manifest.json", "utf8")),
  new Uint8Array(readFileSync("packages/data/worlds/fictional-nations-08-01.json")),
);
const hash = createStateHasher().hash;
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const failures: string[] = [];
const check = (ok: boolean, message: string) => { if (!ok) { failures.push(message); log(`CHECK FAILED: ${message}`); } };
const gc = (globalThis as { gc?: () => void }).gc;
const heapMb = () => { gc?.(); gc?.(); return Math.round(process.memoryUsage().heapUsed / 1048576); };
const ms = (start: number) => Math.round(performance.now() - start);
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));
const mean = (xs: readonly number[]) => (xs.length === 0 ? 0 : Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10);
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const countBy = (xs: readonly string[]) => { const out: Record<string, number> = {}; for (const x of [...xs].sort()) out[x] = (out[x] ?? 0) + 1; return out; };

async function measured<T>(work: () => Promise<T>): Promise<{ value: T; ms: number; peakHeapMb: number }> {
  gc?.(); gc?.();
  let peak = process.memoryUsage().heapUsed;
  const timer = setInterval(() => { peak = Math.max(peak, process.memoryUsage().heapUsed); }, 20);
  const t = performance.now();
  try {
    const value = await work();
    peak = Math.max(peak, process.memoryUsage().heapUsed);
    return { value, ms: ms(t), peakHeapMb: Math.round(peak / 1048576) };
  } finally {
    clearInterval(timer);
  }
}

let now = RESUME ? Date.now() : 1_000;
const lease = async (target: TieredWorldRepository) => { now += 1_000; check(await target.acquireLease(SAVE_ID, OWNER, now), "lease refused"); };

// ----- User matches (the stage 4C path from the store) -------------------------------------------------------------------

/** The user's match as it leaves the match screen: played to its end by the fixture autopilot (as the stage 4C test does). */
function playUserSession(setup: TieredUserMatchSetup): unknown {
  let session = createRosterT20Session(setup.rosterPack, {
    gameId: setup.gameId, matchId: setup.matchId, seed: setup.matchSeed, format: "T20", selection: { groundId: setup.groundId, teams: setup.selections },
  }, { modelId: setup.modelId, modelHash: setup.modelHash } as never);
  while (session.core.phase !== "COMPLETE") session = executeRosterT20Command(session, fixtureAutopilotStepV2(session as never)).session;
  return JSON.parse(JSON.stringify(session));
}

/**
 * The eleven the user picks: the policy's in even rounds ("Pick for me"); in odd rounds the policy's with one
 * like-for-like change (the last non-keeper in the policy's order out, the first available squad player of the same
 * kind, keeper or not and bowling-capable or not, in). Only the save decides it, so every path picks the same.
 */
function userPick(state: TieredCareerSaveState, fixtureId: string): { setup: TieredUserMatchSetup; changed: boolean; note: string } {
  const policy = prepareTieredUserMatch({ state, nationPack });
  if (policy === null) throw new Error(`no user match setup for ${fixtureId}`);
  const round = Number(fixtureId.match(/-r(\d\d)-/)?.[1] ?? "0");
  if (round % 2 === 0) return { setup: policy, changed: false, note: "policy eleven" };
  const opening = openingOfTieredSave(state);
  const players = new Map(opening.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
  const squad = opening.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)?.squadIds ?? [];
  const xi = policy.suggested.playerIds;
  const unavailable = new Set(policy.unavailableIds);
  const bench = [...squad].filter((id) => !xi.includes(id) && !unavailable.has(id)).sort();
  const kind = (id: string) => { const p = players.get(id)!; return `${p.role === "KEEPER"}-${isBowlingCapable(p)}`; };
  for (const out of [...xi].reverse()) {
    if (players.get(out)?.role === "KEEPER") continue;
    const into = bench.find((id) => kind(id) === kind(out));
    if (into === undefined) continue;
    try {
      const changed = prepareTieredUserMatch({ state, nationPack, playerIds: [...xi.filter((id) => id !== out), into] });
      if (changed !== null) return { setup: changed, changed: true, note: `${out} out, ${into} in` };
    } catch (error) {
      return { setup: policy, changed: false, note: `changed eleven refused (${(error as Error).message}); policy eleven` };
    }
  }
  return { setup: policy, changed: false, note: "no like-for-like change available; policy eleven" };
}

type DayInput = { userMatch?: TieredUserMatch; pick?: { fixtureId: string; changed: boolean; note: string; selectionsSha256: string } };
function dayInput(state: TieredCareerSaveState, userSeason: boolean): DayInput {
  if (!userSeason) return {};
  const fixtureId = tieredUserMatchFixtureId(state);
  if (fixtureId === null) return {};
  const pick = userPick(state, fixtureId);
  return {
    userMatch: { fixtureId, session: playUserSession(pick.setup) },
    pick: { fixtureId, changed: pick.changed, note: pick.note, selectionsSha256: sha256(canonicalJson(pick.setup.selections)) },
  };
}

// ----- Invariants ------------------------------------------------------------------------------------------------------

/** A descriptive strength index only, as stage 3B reported it (not a game rule). */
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

type InvariantResult = Record<"callUpProtection" | "legalNationalSquads" | "tierSizes" | "economyAndCash" | "stage3bDriverChecks", { pass: boolean; detail: string }>;

function checkSeasonInvariants(c: TieredCareerSeason, nextOpening: TieredCareerSaveState): InvariantResult {
  const s = `season ${c.seasonNumber}`;
  const mark = () => failures.length;
  const season = c.season;
  const w = c.lifecycleDuring.activeWorld;
  const players = new Map(w.players.map((p) => [p.playerId, p]));
  const nationality = ledgerNationality(c.nationalityLedger);
  const nationOf = (id: string) => nationPack.nationality[id] ?? nationality[id];

  // 1. Call-up protection: in each window every club keeps 14 available players, a keeper and 6 bowling-capable players.
  // (The tiered world has no manual unavailability, so a club's available players are its squad less its call-ups.)
  let m = mark();
  let worstAvailable = Infinity;
  for (const windowIndex of [1, 2] as const) {
    for (const team of w.teams) {
      const away = new Set(season.callUps.entries.filter((e) => e.windowIndex === windowIndex && e.clubTeamId === team.teamId).map((e) => e.playerId));
      const left = team.squadIds.filter((id) => !away.has(id)).map((id) => players.get(id)!);
      worstAvailable = Math.min(worstAvailable, left.length);
      check(left.length >= RULES.clubProtection.minAvailablePlayers, `${s} window ${windowIndex}: ${team.teamId} has ${left.length} available`);
      check(left.filter((p) => p.role === "KEEPER").length >= RULES.clubProtection.minAvailableKeepers, `${s} window ${windowIndex}: ${team.teamId} has no available keeper`);
      check(left.filter(isBowlingCapable).length >= RULES.clubProtection.minBowlingCapable, `${s} window ${windowIndex}: ${team.teamId} has under 6 bowling-capable players`);
    }
  }
  for (const e of season.callUps.entries) check(w.teams.find((t) => t.teamId === e.clubTeamId)?.squadIds.includes(e.playerId) === true, `${s}: call-up ${e.playerId} is not in ${e.clubTeamId}'s squad`);
  check(season.minimumAvailableForAnyFixture >= 11, `${s}: a club had ${season.minimumAvailableForAnyFixture} available for a fixture`);
  const protection = { pass: failures.length === m, detail: `fewest available in a window ${worstAvailable}; fewest for a fixture ${season.minimumAvailableForAnyFixture}; ${season.callUps.entries.length} call-ups, ${season.protectionHits.length} protection hits` };

  // 2. Every nation names a legal squad every window: 11 to 13 players of that nation, a keeper, five bowling-capable.
  m = mark();
  for (const nationId of ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"]) {
    for (const windowIndex of [1, 2] as const) {
      const squad = season.squads.find((q) => q.nationId === nationId && q.windowIndex === windowIndex);
      check(squad !== undefined, `${s}: ${nationId} named no squad in window ${windowIndex}`);
      if (!squad) continue;
      const ps = squad.playerIds.map((id) => players.get(id));
      check(ps.every((p) => p !== undefined), `${s}: ${nationId} window ${windowIndex} names a player not in a club squad`);
      check(squad.playerIds.length >= RULES.nationMinimum.players && squad.playerIds.length <= 13, `${s}: ${nationId} window ${windowIndex} squad of ${squad.playerIds.length}`);
      check(ps.filter((p) => p?.role === "KEEPER").length >= RULES.nationMinimum.keepers, `${s}: ${nationId} window ${windowIndex} has no keeper`);
      check(ps.filter((p) => p !== undefined && isBowlingCapable(p)).length >= RULES.nationMinimum.bowlingCapable, `${s}: ${nationId} window ${windowIndex} under five bowling-capable`);
      check(squad.playerIds.every((id) => nationOf(id) === nationId), `${s}: ${nationId} window ${windowIndex} names a player of another nation`);
    }
  }
  check(season.squads.length === 16, `${s}: ${season.squads.length} national squads named, not 16`);
  check(season.internationalCompletions.length === 24, `${s}: ${season.internationalCompletions.length} internationals, not 24`);
  const squadSizes = season.squads.map((q) => q.playerIds.length);
  const legal = { pass: failures.length === m, detail: `16 squads, sizes ${Math.min(...squadSizes)} to ${Math.max(...squadSizes)}; ${season.squads.filter((q) => q.fullerSearch).length} fuller searches` };

  // 3. Tier sizes: three tiers of eight, all 24 clubs once, 56 fixtures each, eight moves, the next opening on the next tiers.
  m = mark();
  const all = [...T20_TIERED_LEAGUE_COMPETITION.teamIds].sort();
  for (const [label, tiers] of [["season", season.tiers], ["next", season.end.nextTiers]] as const) {
    check(tiers.length === 3 && tiers.every((t) => t.length === 8), `${s}: ${label} tiers are not three of eight`);
    check(canonicalJson([...tiers.flat()].sort()) === canonicalJson(all), `${s}: ${label} tiers do not hold the 24 clubs once each`);
  }
  season.tierCompletions.forEach((t, i) => check(t.length === 56, `${s}: tier ${i + 1} completed ${t.length} matches, not 56`));
  season.tables.forEach((t, i) => check(t.length === 8, `${s}: tier ${i + 1} table has ${t.length} rows`));
  check(season.end.movements.length === 8, `${s}: ${season.end.movements.length} tier moves, not 8`);
  const nextTiers = openingOfTieredSave(nextOpening).currentSeason.tiers.map((b) => [...b.teamIds]);
  check(canonicalJson(nextTiers) === canonicalJson(season.end.nextTiers.map((t) => [...t])), `${s}: the next opening's tiers are not the season's next tiers`);
  const tierSizes = { pass: failures.length === m, detail: `tiers ${season.tiers.map((t) => t.length).join("/")}, next ${season.end.nextTiers.map((t) => t.length).join("/")}, ${season.end.movements.length} moves` };

  // 4. Economy and cash: both states validate from scratch (hashes, budgets, ledger chains, cash rebuilt from its
  // ledger), no balance below 0, wages within each budget, top-ups within the 25% limit, the payments at rollover.
  m = mark();
  const after = c.rollover.economy;
  const opening = openingOfTieredSave(nextOpening);
  for (const [label, econ, seasonNumber, lifecycle] of [["during", c.economyDuring, c.seasonNumber, c.lifecycleDuring], ["after", after, c.seasonNumber + 1, c.rollover.lifecycle], ["next opening as reloaded", opening.economy, c.seasonNumber + 1, opening.lifecycle]] as const) {
    try {
      validateTieredEconomyState(JSON.parse(JSON.stringify(econ)), lifecycle, seasonNumber);
      verifyEconomyLedgerChain(econ.ledger);
      verifyClubCashLedger(econ.cash);
    } catch (error) { check(false, `${s} ${label}: economy invalid: ${(error as Error).message}`); }
    check(econ.cash.balances.length === 24 && econ.cash.balances.every((b) => b.balanceK >= 0), `${s} ${label}: a cash balance below 0 (or not 24 balances)`);
    check(econ.clubBudgets.length === 24, `${s} ${label}: ${econ.clubBudgets.length} club budgets, not 24`);
    check(hash(econ.model) === MODEL_SHA256 && canonicalJson(econ.model) === canonicalJson(TIERED_SQUAD_ECONOMY_MODEL_V1), `${s} ${label}: the economy model changed`);
    for (const b of econ.clubBudgets) {
      const owed = sum(econ.contracts.filter((k) => k.teamId === b.teamId && k.startsSeasonNumber <= seasonNumber && k.expiresAfterSeasonNumber >= seasonNumber).map((k) => k.annualWageK));
      check(owed <= b.annualWageBudgetK, `${s} ${label}: ${b.teamId} owes ${owed} over its budget ${b.annualWageBudgetK}`);
      check(b.cashTopUpK <= Math.floor(TIERED_SQUAD_ECONOMY_MODEL_V1.tierBudgetsK[Number(b.tierId.slice(5)) - 1]! / 4), `${s} ${label}: ${b.teamId} top-up ${b.cashTopUpK} over the limit`);
    }
  }
  check(canonicalJson(opening.economy) === canonicalJson(after), `${s}: the next opening's economy is not the rollover's`);
  const newEntries = after.cash.ledger.slice(c.economyDuring.cash.ledger.length);
  check(c.economyDuring.cash.ledger.every((e, i) => canonicalJson(e) === canonicalJson(after.cash.ledger[i])), `${s}: the cash ledger was rewritten`);
  const bonuses = newEntries.filter((e) => e.type === "TITLE_BONUS");
  const fees = newEntries.filter((e) => e.type === "ASSISTING_FEE");
  check(bonuses.length === 3 && bonuses.every((e) => e.creditK === 3000), `${s}: not three title bonuses of 3,000k`);
  check(fees.length === 8 && fees.every((e) => e.creditK === 1500), `${s}: not eight assisting fees of 1,500k`);
  const minBalance = Math.min(...after.cash.balances.map((b) => b.balanceK));
  const economy = { pass: failures.length === m, detail: `3 states validated; lowest balance after rollover ${minBalance}k; ${newEntries.length} cash ledger entries this rollover` };

  // 5. Stage 3B's other driver checks: lifecycle validates, nationalities, squads 18 to 22, free-agent pool 48 to 120.
  m = mark();
  try { validateTieredLifecycleState(JSON.parse(JSON.stringify(c.rollover.lifecycle))); } catch (error) { check(false, `${s}: lifecycle invalid: ${(error as Error).message}`); }
  const ledgerIds = new Set(c.nationalityLedger.map((e) => e.playerId));
  const missing = c.rollover.lifecycle.activeWorld.players.filter((p) => nationPack.nationality[p.playerId] === undefined && !ledgerIds.has(p.playerId));
  check(missing.length === 0, `${s}: ${missing.length} players without a nationality`);
  const squads = c.rollover.lifecycle.activeWorld.teams.map((t) => t.squadIds.length);
  check(squads.every((n) => n >= 18 && n <= 22), `${s}: a squad outside 18 to 22 (${Math.min(...squads)} to ${Math.max(...squads)})`);
  check(new Set(c.rollover.lifecycle.activeWorld.teams.flatMap((t) => t.squadIds)).size === sum(squads), `${s}: a player in two squads`);
  check(after.freeAgents.length >= 48 && after.freeAgents.length <= 120, `${s}: free-agent pool ${after.freeAgents.length} outside 48 to 120`);
  const driver = { pass: failures.length === m, detail: `squads ${Math.min(...squads)} to ${Math.max(...squads)}; free agents ${after.freeAgents.length}` };
  return { callUpProtection: protection, legalNationalSquads: legal, tierSizes, economyAndCash: economy, stage3bDriverChecks: driver };
}

/** Spearman rank correlation (ties averaged). */
function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  const rank = (v: readonly number[]) => { const order = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]); const r = new Array<number>(v.length); for (let i = 0; i < order.length;) { let j = i; while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j += 1; for (let k = i; k <= j; k += 1) r[order[k]![1]] = (i + j) / 2; i = j + 1; } return r; };
  const rx = rank(xs), ry = rank(ys);
  const mx = mean(rx), my = mean(ry);
  const cov = sum(rx.map((x, i) => (x - mx) * (ry[i]! - my)));
  const vx = Math.sqrt(sum(rx.map((x) => (x - mx) ** 2))), vy = Math.sqrt(sum(ry.map((y) => (y - my) ** 2)));
  return vx === 0 || vy === 0 ? null : Math.round((1000 * cov) / (vx * vy)) / 1000;
}

function moneyByTier(c: TieredCareerSeason) {
  const seasonTiers = TIERS.map((_, i) => c.season.tables[i]!.map((r) => r.teamId));
  const budgetsDuring = new Map(c.economyDuring.clubBudgets.map((b) => [b.teamId, b]));
  const balanceDuring = new Map(c.economyDuring.cash.balances.map((b) => [b.teamId, b.balanceK]));
  const money = new Map(c.rollover.money.map((m) => [m.teamId, m]));
  const after = new Map(c.rollover.economy.cash.balances.map((b) => [b.teamId, b.balanceK]));
  const budgetsAfter = new Map(c.rollover.economy.clubBudgets.map((b) => [b.teamId, b]));
  return Object.fromEntries(TIERS.map((t, i) => {
    const ids = seasonTiers[i]!;
    const strength = ids.map((id) => clubStrength(c, id));
    const budgets = ids.map((id) => budgetsDuring.get(id)!.annualWageBudgetK);
    const nextIds = c.season.end.nextTiers[i]!;
    return [t, {
      clubsInFinishingOrder: ids,
      budgetsK: budgets, meanBudgetK: mean(budgets), committedK: ids.map((id) => budgetsDuring.get(id)!.committedWagesK), meanCommittedK: mean(ids.map((id) => budgetsDuring.get(id)!.committedWagesK)),
      topUpsK: ids.map((id) => budgetsDuring.get(id)!.cashTopUpK), chargedK: ids.map((id) => budgetsDuring.get(id)!.cashChargedK),
      basis: countBy(ids.map((id) => budgetsDuring.get(id)!.basis)),
      cashDuringK: ids.map((id) => balanceDuring.get(id)!), totalCashDuringK: sum(ids.map((id) => balanceDuring.get(id)!)),
      squadSizes: strength.map((x) => x.squadSize), squadIndex: strength.map((x) => x.squadIndex), xiIndex: strength.map((x) => x.xiIndex),
      meanSquadIndex: mean(strength.map((x) => x.squadIndex)), meanXiIndex: mean(strength.map((x) => x.xiIndex)),
      budgetVsXiSpearman: spearman(budgets, strength.map((x) => x.xiIndex)), xiVsFinishSpearman: spearman(strength.map((x) => x.xiIndex), ids.map((_, k) => 8 - k)),
      callUps: sum(ids.map((id) => c.season.callUpsByClub[id] ?? 0)),
      rollover: {
        tierAfter: nextIds, titleBonusesK: sum(nextIds.map((id) => money.get(id)!.titleBonusK)), assistingFeesK: sum(nextIds.map((id) => money.get(id)!.assistingFeeK)),
        topUpsK: sum(nextIds.map((id) => money.get(id)!.plan.cashTopUpK)), chargedK: sum(nextIds.map((id) => money.get(id)!.plan.cashChargedK)),
        cushionsK: sum(nextIds.map((id) => money.get(id)!.plan.cushionK)), budgetsK: nextIds.map((id) => budgetsAfter.get(id)!.annualWageBudgetK),
        heldAtWagesOwed: nextIds.filter((id) => budgetsAfter.get(id)!.basis === "HELD_AT_WAGES_OWED"),
        cashAfterK: nextIds.map((id) => after.get(id)!), totalCashAfterK: sum(nextIds.map((id) => after.get(id)!)),
      },
    }];
  }));
}

/** Bytes of each part of a season opening (owner item 32: history kept inside the save). */
function stateParts(state: TieredCareerSaveState) {
  const opening = openingOfTieredSave(state) as unknown as Record<string, unknown>;
  const size = (v: unknown) => Buffer.byteLength(JSON.stringify(v) ?? "");
  const top = Object.fromEntries(Object.keys(opening).sort().map((k) => [k, size(opening[k])]));
  const sub = (k: string) => { const v = opening[k] as Record<string, unknown>; return Object.fromEntries(Object.keys(v).sort().map((kk) => [kk, size(v[kk])])); };
  const economy = opening.economy as { cash: Record<string, unknown> };
  return {
    totalCanonicalBytes: Buffer.byteLength(canonicalJson(opening)), top, lifecycle: sub("lifecycle"), economy: sub("economy"),
    cash: Object.fromEntries(Object.keys(economy.cash).sort().map((k) => [k, size(economy.cash[k])])),
    counts: {
      retiredPlayers: (opening.lifecycle as { retiredPlayers: unknown[] }).retiredPlayers.length,
      economyLedgerEntries: (opening.economy as { ledger: unknown[] }).ledger.length,
      cashLedgerEntries: (economy.cash.ledger as unknown[]).length,
      nationalityLedgerEntries: (opening.nationalityLedger as unknown[]).length,
    },
  };
}

// ----- Export and import ---------------------------------------------------------------------------------------------------

const zipParts = (bytes: Uint8Array) => {
  const zip = parseZip(bytes, BIG, BIG);
  const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!)) as { summary: Record<string, unknown> };
  return { zip, manifest };
};
/** Two exports are the same file apart from the summary's kind (and title, which the import keeps). */
function sameExceptKind(a: Uint8Array, b: Uint8Array): boolean {
  const pa = zipParts(a), pb = zipParts(b);
  const strip = (m: { summary: Record<string, unknown> }) => canonicalJson({ ...m, summary: { ...m.summary, kind: null, title: null } });
  if (strip(pa.manifest) !== strip(pb.manifest)) return false;
  const names = [...pa.zip.keys()].filter((n) => n !== "manifest.json").sort();
  if (canonicalJson(names) !== canonicalJson([...pb.zip.keys()].filter((n) => n !== "manifest.json").sort())) return false;
  return names.every((n) => Buffer.compare(Buffer.from(pa.zip.get(n)!), Buffer.from(pb.zip.get(n)!)) === 0);
}

let freshCount = 0;
function freshRepo(label: string) {
  freshCount += 1;
  const dir = join(workDir!, `fresh-${label}-${freshCount}`);
  rmSync(dir, { recursive: true, force: true });
  return { dir, repo: new TieredWorldRepository(new DiskTieredWorldStore(dir)) };
}

/** The bytes the newest checkpoint stores (stage 5E: a V10 match day stores its progress, a V10 opening a reference). */
async function storedCheckpointBytes(target: TieredWorldRepository): Promise<number> {
  return target.store.readOnly(["games", "snapshots"], async (tx) => {
    const game = (await tx.get("games", SAVE_ID)) as { checkpointGeneration: number };
    return Buffer.byteLength(((await tx.get("snapshots", [SAVE_ID, game.checkpointGeneration])) as { payload: string }).payload);
  });
}

/** Export V10 (V11 for world state V10, stage 5E; streamed), import into a fresh store (streamed), load it there, and export it again. */
async function exportImportReload(repo: TieredWorldRepository, expected: TieredCareerSaveState, label: string, exportedAt: string, keep = false) {
  const exported = await measured(() => exportPortableCurrentStreamed(repo, SAVE_ID, exportedAt));
  const { manifest } = zipParts(exported.value);
  const summary = manifest.summary as { title: string; updatedAt: string };
  const fresh = freshRepo(label);
  const imported = await measured(() => importPortableStreamed(fresh.repo, exported.value, { saveId: SAVE_ID, title: summary.title, ownerId: OWNER, now, updatedAt: summary.updatedAt }));
  const reload = await measured(() => fresh.repo.load(SAVE_ID));
  const reloadedState = reload.value?.state;
  const sameState = imported.value.summary.stateSha256 === expected.stateSha256 && reloadedState?.stateSha256 === expected.stateSha256 && reload.value?.recovered === false;
  check(sameState, `${label}: the imported and reloaded state is not the saved state`);
  const again = await exportPortableCurrentStreamed(fresh.repo, SAVE_ID, exportedAt);
  const reExportSame = sameExceptKind(exported.value, again);
  check(reExportSame, `${label}: the import does not export the same file apart from its kind`);
  if (keep) writeFileSync(join(workDir!, `${label.replace(/[^a-z0-9]+/gi, "-")}.lcxxvi`), exported.value);
  const row = {
    at: label, stateVersion: expected.worldStateVersion, bytes: exported.value.byteLength, exportMs: exported.ms, exportPeakHeapMb: exported.peakHeapMb,
    importMs: imported.ms, importPeakHeapMb: imported.peakHeapMb, reloadMs: reload.ms, importedStateSha256Equal: sameState, reExportSameExceptKind: reExportSame,
    exportSha256: createHash("sha256").update(exported.value).digest("hex"),
  };
  return { row, fresh };
}

// ----- One match day, persisted and in the twin ----------------------------------------------------------------------------

async function playPersistedDay(repo: TieredWorldRepository, userSeason: boolean, label: string) {
  const loadT = performance.now();
  const loaded = (await repo.load(SAVE_ID))!;
  const loadMs = ms(loadT);
  check(!loaded.recovered, `${label}: the save loaded from a recovered checkpoint`);
  const input = dayInput(loaded.state, userSeason);
  let t = performance.now();
  const step = await playTieredWorldToNextMatchDayAsync({ state: loaded.state, nationPack, ...(input.userMatch ? { userMatch: input.userMatch } : {}) }, async () => { await turn(); });
  const playMs = ms(t);
  await lease(repo);
  t = performance.now();
  await repo.commit({
    saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: loaded.state.revision, state: step.state, ownerId: OWNER, now,
    updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`, archives: step.archives, rosterPacks: step.rosterPacks,
  });
  const saveMs = ms(t);
  t = performance.now();
  const reloaded = (await repo.load(SAVE_ID))!;
  const reloadMs = ms(t);
  check(reloaded.state.stateSha256 === step.state.stateSha256 && !reloaded.recovered, `${label}: the reloaded match-day save is not the committed one`);
  return { step, input, loadMs, playMs, saveMs, reloadMs, storedBytes: await storedCheckpointBytes(repo) };
}

async function playTwinDay(state: TieredCareerSaveState, userSeason: boolean) {
  const input = dayInput(state, userSeason);
  const step = await playTieredWorldToNextMatchDayAsync({ state, nationPack, ...(input.userMatch ? { userMatch: input.userMatch } : {}) }, async () => { await turn(); });
  return { step, input };
}

/** Owner item 42: after a mid-season export and import, play on in the fresh store to the season's end and close it. */
async function resumeToSeasonEnd(target: TieredWorldRepository, userSeason: boolean, label: string) {
  for (let day = 0; ; day += 1) {
    const loaded = (await target.load(SAVE_ID))!;
    if (isTieredSeasonFinished(loaded.state)) break;
    const input = dayInput(loaded.state, userSeason);
    const step = await playTieredWorldToNextMatchDayAsync({ state: loaded.state, nationPack, ...(input.userMatch ? { userMatch: input.userMatch } : {}) }, async () => { await turn(); });
    await lease(target);
    await target.commit({
      saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: loaded.state.revision, state: step.state, ownerId: OWNER, now,
      updatedAt: `${step.state.progress.lastPlayedDate}T00:00:00.000Z`, archives: step.archives, rosterPacks: step.rosterPacks,
    });
    if (day > 40) throw new Error(`${label}: season did not finish`);
  }
  return closeAndCommit(target);
}

async function closeAndCommit(target: TieredWorldRepository) {
  const last = (await target.load(SAVE_ID))!.state;
  if (!isTieredMatchDayState(last)) throw new Error("the last save is not a match-day save");
  let t = performance.now();
  const closed = closeTieredWorldSeason({ state: last, nationPack });
  const closeMs = ms(t);
  await lease(target);
  t = performance.now();
  await target.commit({
    saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: last.revision, state: closed.state, ownerId: OWNER, now,
    updatedAt: `${closed.state.currentSeason.careerState.startDate}T00:00:00.000Z`, completedRecords: [closed.completedRecord], digestSets: [closed.digestSet],
  });
  const saveMs = ms(t);
  t = performance.now();
  const reloaded = (await target.load(SAVE_ID))!;
  const reloadMs = ms(t);
  check(reloaded.state.stateSha256 === closed.state.stateSha256 && !reloaded.recovered, "the reloaded season opening is not the committed one");
  return { closed, closeMs, saveMs, reloadMs, reloaded: reloaded.state };
}

const recordDigest = (advance: TieredWorldSeasonAdvance) => ({
  careerSeasonSha256: advance.careerSeason.careerSeasonSha256, recordSha256: advance.completedRecord.recordSha256,
  recordCanonicalSha256: sha256(canonicalJson(advance.completedRecord)), nextOpeningStateSha256: advance.state.stateSha256,
  digestSetSha256: hash(advance.digestSet),
});

// ----- The run -----------------------------------------------------------------------------------------------------------------

const machine = { platform: platform(), release: release(), cpus: cpus().length, cpuModel: cpus()[0]?.model ?? null, totalMemoryGb: Math.round(totalmem() / 1e9), node: process.version, gcExposed: gc !== undefined };
const store = new DiskTieredWorldStore(storeDir);
const repo = new TieredWorldRepository(store);
let twin: TieredCareerSaveState;
let firstSeason = 1;
const started = performance.now();

if (!RESUME) {
  for (const f of [seasonsFile, daysFile, twinFile]) rmSync(f, { force: true });
  const version = WORLD_STATE === "v10" ? PERSISTENT_WORLD_STATE_V10_VERSION : PERSISTENT_WORLD_STATE_V9_USER_MATCHES_VERSION;
  const initial = createNewTieredWorldState({ ...CAREER_IDS, baseSeed: BASE_SEED, startDate: START_DATE, world, nationPack, controlledTeamId: MANAGED, worldStateVersion: version });
  check(initial.state.worldStateVersion === version, `the new career is not ${version}`);
  await lease(repo);
  await repo.commit({ saveId: SAVE_ID, kind: "AUTO", title: TITLE, expectedRevision: null, state: initial.state, ownerId: OWNER, now, updatedAt: `${START_DATE}T00:00:00.000Z`, rosterPacks: [initial.seasonPack] });
  const reloaded = (await repo.load(SAVE_ID))!;
  check(reloaded.state.stateSha256 === initial.state.stateSha256, "the new career does not reload as committed");
  twin = initial.state;
  writeFileSync(twinFile, JSON.stringify(twin));
  appendFileSync(join(workDir, "run.json"), `${JSON.stringify({ startedAt: new Date().toISOString(), machine, seed: BASE_SEED, managed: MANAGED, seasons: SEASONS, userSeasons: [...USER_SEASONS], midDay: MID_DAY, worldState: WORLD_STATE, openingStateSha256: initial.state.stateSha256 })}\n`);
  log(`new career ${initial.state.stateSha256.slice(0, 12)} seed ${BASE_SEED} club ${MANAGED}`);
} else {
  const done = existsSync(seasonsFile) ? readFileSync(seasonsFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as { season: number }) : [];
  firstSeason = (done.at(-1)?.season ?? 0) + 1;
  twin = JSON.parse(readFileSync(twinFile, "utf8")) as TieredCareerSaveState;
  const loaded = (await repo.load(SAVE_ID))!;
  check(openingOfTieredSave(loaded.state).currentSeasonNumber === firstSeason, `resume: the store is not in season ${firstSeason}`);
  check(openingOfTieredSave(twin).stateSha256 === openingOfTieredSave(loaded.state).stateSha256, "resume: the twin's opening is not the store's");
  appendFileSync(join(workDir, "run.json"), `${JSON.stringify({ resumedAt: new Date().toISOString(), firstSeason, storeState: loaded.state.worldStateVersion, storeRevision: loaded.state.revision })}\n`);
  log(`resume at season ${firstSeason} (store ${loaded.state.worldStateVersion} revision ${loaded.state.revision})`);
}

let stoppedBy: { season: number; message: string; stack: string | null } | null = null;
for (let season = firstSeason; season <= SEASONS && stoppedBy === null; season += 1) {
 try {
  const userSeason = USER_SEASONS.has(season);
  const seasonStart = performance.now();
  const failuresBefore = failures.length;
  const dayRows: Record<string, unknown>[] = [];
  let mid: { row: Record<string, unknown>; resumed: ReturnType<typeof recordDigest> } | null = null;
  const userPicks: { fixtureId: string; changed: boolean; note: string }[] = [];
  let persistedPlayMs = 0, twinPlayMs = 0;

  // Twin: back to the season's opening when the store resumes inside a season.
  twin = openingOfTieredSave(twin);
  for (let day = 1; ; day += 1) {
    const current = (await repo.load(SAVE_ID))!.state;
    if (isTieredSeasonFinished(current)) break;
    const label = `season ${season} match day ${day}`;
    const p = await playPersistedDay(repo, userSeason, label);
    persistedPlayMs += p.playMs;
    const t = performance.now();
    // The twin catches up when the store resumed mid-season (its days before the store's last are replayed here).
    let tw = await playTwinDay(twin, userSeason);
    while (tw.step.state.progress.lastPlayedDate < p.step.state.progress.lastPlayedDate) { twin = tw.step.state; tw = await playTwinDay(twin, userSeason); }
    twinPlayMs += ms(t);
    twin = tw.step.state;
    check(tw.step.state.stateSha256 === p.step.state.stateSha256, `${label}: the persisted state ${p.step.state.stateSha256.slice(0, 12)} is not the unpersisted ${tw.step.state.stateSha256.slice(0, 12)}`);
    check(canonicalJson(tw.input.pick ?? null) === canonicalJson(p.input.pick ?? null), `${label}: the user's pick differs between the paths`);
    if (p.input.pick) userPicks.push({ fixtureId: p.input.pick.fixtureId, changed: p.input.pick.changed, note: p.input.pick.note });
    const userCompletions = p.step.state.progress.tierCompletions.flat().filter((c) => c.completionVersion === TIER_MATCH_COMPLETION_V2_VERSION).length;
    const dayRow = {
      season, day, date: p.step.state.progress.lastPlayedDate, dayOffset: p.step.state.progress.dayOffset, userMatch: p.input.pick?.fixtureId ?? null,
      checkpointBytes: Buffer.byteLength(canonicalJson(p.step.state)), progressBytes: Buffer.byteLength(canonicalJson(p.step.state.progress)),
      openingBytes: Buffer.byteLength(canonicalJson((p.step.state as TieredMatchDayState).opening)), storedCheckpointBytes: p.storedBytes,
      playMs: p.playMs, saveMs: p.saveMs, loadMs: p.loadMs, reloadMs: p.reloadMs, keptArchives: p.step.archives.length, userCompletionsSoFar: userCompletions,
      stateSha256: p.step.state.stateSha256,
    };
    dayRows.push(dayRow);
    appendFileSync(daysFile, `${JSON.stringify(dayRow)}\n`);
    log(`${label} ${dayRow.date}${dayRow.userMatch ? ` user ${dayRow.userMatch}` : ""}: play ${p.playMs} ms, save ${p.saveMs} ms, checkpoint ${(dayRow.checkpointBytes / 1e6).toFixed(2)} MB, stored ${(p.storedBytes / 1e6).toFixed(2)} MB`);
    if (userSeason && day === MID_DAY) {
      const x = await exportImportReload(repo, p.step.state, `season ${season} mid-season`, `${dayRow.date}T12:00:00.000Z`);
      log(`season ${season} mid-season export ${x.row.bytes} bytes, import ${x.row.importMs} ms`);
      const resumed = await resumeToSeasonEnd(x.fresh.repo, userSeason, `season ${season} resumed`);
      mid = { row: x.row, resumed: recordDigest(resumed.closed) };
      rmSync(x.fresh.dir, { recursive: true, force: true });
    }
  }

  // Close: persisted from the loaded save, twin in memory.
  const p = await closeAndCommit(repo);
  if (!isTieredMatchDayState(twin)) throw new Error("the twin is not at a match day");
  const twinClosed = closeTieredWorldSeason({ state: twin, nationPack });
  twin = twinClosed.state;
  writeFileSync(twinFile, JSON.stringify(twin));
  const persistedDigest = recordDigest(p.closed);
  const twinDigest = recordDigest(twinClosed);
  check(canonicalJson(persistedDigest) === canonicalJson(twinDigest), `season ${season}: persisted ${canonicalJson(persistedDigest)} is not unpersisted ${canonicalJson(twinDigest)}`);
  check(p.reloaded.stateSha256 === twinClosed.state.stateSha256, `season ${season}: the reloaded opening is not the unpersisted one`);
  if (mid) check(canonicalJson(mid.resumed) === canonicalJson(twinDigest), `season ${season}: the season resumed after a mid-season import ${canonicalJson(mid.resumed)} is not the uninterrupted ${canonicalJson(twinDigest)}`);
  const recordUserMatches = p.closed.completedRecord.tiers.flatMap((t) => t.completedMatches as readonly TieredSeasonCompletion[]).filter((c) => "source" in c && c.source === "USER_MATCH").length;
  if (userSeason) check(recordUserMatches >= 1 && recordUserMatches === userPicks.length, `season ${season}: ${recordUserMatches} user matches in the record, ${userPicks.length} played`);
  else check(recordUserMatches === 0, `season ${season}: user matches in an auto season`);

  const invariants = checkSeasonInvariants(p.closed.careerSeason, p.reloaded);

  // Export at the opening, import into a fresh store, reload there.
  const transfer = await exportImportReload(repo, p.reloaded, `season ${season + 1} opening`, `${openingOfTieredSave(p.reloaded).currentSeason.careerState.startDate}T12:00:00.000Z`, season === KEEP_EXPORT_SEASON);
  rmSync(transfer.fresh.dir, { recursive: true, force: true });

  const sizes = store.sizeReport();
  const storedTotal = Object.values(sizes).reduce((n, e) => n + e.bytes, 0);
  const c = p.closed.careerSeason;
  const row = {
    season, calendarYear: openingOfTieredSave(p.reloaded).currentCalendarYear - 1, userSeason, wallMs: ms(seasonStart), persistedPlayMs, twinPlayMs,
    closeMs: p.closeMs, openingSaveMs: p.saveMs, openingReloadMs: p.reloadMs, matchDays: dayRows.length,
    persisted: persistedDigest, unpersisted: twinDigest, hashesEqual: canonicalJson(persistedDigest) === canonicalJson(twinDigest), midSeason: mid,
    userPicks, recordUserMatches, recordVersion: p.closed.completedRecord.completedSeasonVersion,
    invariants, failuresThisSeason: failures.slice(failuresBefore),
    managedTier: c.season.managedTierId, managedFinish: c.season.tables.flat().findIndex((r) => r.teamId === MANAGED) % 8 + 1,
    tierWinners: TIERS.map((_, i) => c.season.tables[i]![0]!.teamId), champion: c.season.end.championTeamId,
    movements: c.season.end.movements.map((m) => `${m.teamId} ${m.fromTierId}->${m.toTierId}`),
    moneyByTier: moneyByTier(c),
    cashByClubAfterK: Object.fromEntries(c.rollover.economy.cash.balances.map((b) => [b.teamId, b.balanceK])),
    callUps: c.season.callUps.entries.length, protectionHits: c.season.protectionHits.length, protectionHitsByReason: countBy(c.season.protectionHits.map((h) => h.reason)),
    minimumAvailableForAnyFixture: c.season.minimumAvailableForAnyFixture,
    nationalSquadSizes: c.season.squads.map((q) => q.playerIds.length), fullerSearches: c.season.squads.filter((q) => q.fullerSearch).length,
    keptArchives: c.season.keepRecords.filter((r) => r.keepsArchive).length, digests: c.season.digests.length,
    freeAgentPool: c.rollover.economy.freeAgents.length, retiredPlayersTotal: c.rollover.lifecycle.retiredPlayers.length,
    matchDaySaves: {
      count: dayRows.length, checkpointBytesMin: Math.min(...dayRows.map((d) => d.checkpointBytes as number)), checkpointBytesMax: Math.max(...dayRows.map((d) => d.checkpointBytes as number)),
      progressBytesMax: Math.max(...dayRows.map((d) => d.progressBytes as number)),
      storedCheckpointBytesMin: Math.min(...dayRows.map((d) => d.storedCheckpointBytes as number)), storedCheckpointBytesMax: Math.max(...dayRows.map((d) => d.storedCheckpointBytes as number)),
      saveMsMean: Math.round(mean(dayRows.map((d) => d.saveMs as number))), saveMsMax: Math.max(...dayRows.map((d) => d.saveMs as number)), saveMsTotal: sum(dayRows.map((d) => d.saveMs as number)),
      loadMsMean: Math.round(mean(dayRows.map((d) => d.reloadMs as number))), loadMsMax: Math.max(...dayRows.map((d) => d.reloadMs as number)),
    },
    openingState: stateParts(p.reloaded),
    openingStoredCheckpointBytes: await storedCheckpointBytes(repo),
    stored: { totalBytes: storedTotal, byScope: sizes, diskBytes: store.diskBytes() },
    transfer: transfer.row,
    heapAfterOpeningLoadMb: heapMb(),
  };
  appendFileSync(seasonsFile, `${JSON.stringify(row)}\n`);
  log(`season ${season} done in ${row.wallMs} ms: ${persistedDigest.careerSeasonSha256.slice(0, 12)} equal ${row.hashesEqual}, champion ${row.champion}, export ${(transfer.row.bytes / 1e6).toFixed(1)} MB import ${transfer.row.importMs} ms, stored ${(storedTotal / 1e6).toFixed(1)} MB, heap ${row.heapAfterOpeningLoadMb} MB, failures ${row.failuresThisSeason.length}`);
 } catch (error) {
  // An error the engine raises (for example a nation that cannot name a legal squad) stops the run: record it as a FAIL.
  const message = (error as Error).message;
  stoppedBy = { season, message, stack: (error as Error).stack ?? null };
  check(false, `season ${season}: run stopped: ${message}`);
 }
}

const final = { finishedAt: new Date().toISOString(), totalMs: ms(started), stoppedBy, failures };
appendFileSync(join(workDir, "run.json"), `${JSON.stringify(final)}\n`);
log(`finished: ${failures.length} failures`);
if (failures.length > 0) { process.stderr.write(`FAIL\n${failures.join("\n")}\n`); process.exitCode = 1; }