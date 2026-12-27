/**
 * Long-career soak (Stage 16 part 4, docs/STAGE16_OWNER_CHECKLIST.md): a deterministic career on the default model for
 * new careers, played season by season with every fixture computer-run, and after every season exported, imported
 * into fresh storage, reloaded and checked. It measures; it changes no engine, model or persisted format.
 *
 * Storage: `memory` uses the in-memory repositories (tests/helpers/career-memory-repos.ts), which validate every
 * commit and load with the persistence package; `indexeddb` uses the production IndexedDB repositories on a
 * fake-indexeddb factory supplied by the caller, a fresh factory for each imported copy.
 *
 * The CLI is scripts/soak-long-career.ts; a two-season run is in tests/unit/long-career-soak.test.ts.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  canonicalJson,
  PERSISTENT_WORLD_STATE_V23_VERSION,
  seasonGameplayModel,
  type Player,
} from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import {
  careerMatchEventArchiveByteLength,
  IndexedDbPersistentWorldRepository,
  storedArchivePayloadBytes,
  storedCareerMatchEventArchivePayload,
  type AnyCareerMatchEventArchive,
  validateAnyPersistentWorldState,
  type AnyPersistentWorldState,
} from "@lcxxvi/persistence";
import { CareerApplicationService, careerWorld } from "../apps/web/src/career/service.js";
import { InMemoryPersistentWorldRepo, InMemorySeasonRepo } from "../tests/helpers/career-memory-repos.js";

export const LONG_CAREER_SOAK_VERSION = "LC_LONG_CAREER_SOAK_V1" as const;

export type SoakStore = "memory" | "indexeddb";

export interface LongCareerSoakOptions {
  seed: string;
  seasons: number;
  /** Index into careerWorld.teams of the managed team. */
  teamIndex?: number;
  store: SoakStore;
  /** For `indexeddb`: returns a fresh, empty IDBFactory (fake-indexeddb in Node). */
  newIndexedDbFactory?: () => unknown;
  /** Season numbers whose replay check covers every fixture (the rest check a sample). */
  fullReplaySeasons?: readonly number[];
  onSeason?: (row: SoakSeasonRow) => void;
  /** When set, each season's export file is written here as `season-NN.lcxxvi` (for measuring export and import apart). */
  keepExportsDir?: string;
  /**
   * `fresh-import` (default): after every season, export, import into a fresh profile and reload there.
   * `same-profile`: no export; reload on the same profile, as a player who never exports would.
   */
  profileMode?: "fresh-import" | "same-profile";
}

export interface SoakSeasonRow {
  seasonNumber: number;
  calendarYear: number;
  seasonId: string;
  /** Wall time to play the season's 56 fixtures (managed fixtures computer-run). */
  playMs: number;
  rolloverMs: number;
  exportMs: number;
  importMs: number;
  reloadMs: number;
  replayMs: number;
  checkMs: number;
  commits: number;
  exportBytes: number;
  exportSha256: string;
  /** The export's error message when it failed; the season then reloads on the same profile instead of importing. */
  exportError: string | null;
  /** Canonical JSON bytes of every archive the career's archive list returned (0 when the list came back empty). */
  archiveRawBytes: number;
  /** The same archives as this build stores them (base64 gzip), the quantity the 128 MB ceiling limits (ADR 042). */
  archiveStoredBytes: number;
  /** Canonical JSON bytes of the world state after rollover (finished seasons in full). */
  worldStateJsonBytes: number;
  finalSeasonStateSha256: string;
  worldStateSha256AfterRollover: string;
  roundTrip: {
    /** null when there was no export to import. */
    importedStateMatches: boolean | null;
    reloadedStateMatches: boolean;
    archiveCountSource: number;
    archiveCountImported: number;
    rosterPackCountSource: number;
    rosterPackCountImported: number;
    checkpointCorruptedGenerations: number;
  };
  replay: { checked: number; ready: number; failures: string[] };
  competition: {
    fixtures: number;
    championTeamId: string;
    runnerUpTeamId: string;
    controlledTeamRank: number;
    totalWins: number;
    totalLosses: number;
    totalTies: number;
    totalNoResults: number;
    totalPoints: number;
  };
  lifecycle: {
    activePlayers: number;
    squadSizeMin: number;
    squadSizeMax: number;
    ageMin: number;
    ageMax: number;
    ageMean: number;
    t20RatingMin: number;
    t20RatingMax: number;
    t20RatingMean: number;
    retiredThisRollover: number;
    retiredTotal: number;
    retiredAgeMax: number;
    promotedYouthThisRollover: number;
    generatedYouthThisRollover: number;
    youthAcademySize: number;
    freeAgents: number;
    contracts: number;
    ledgerEntries: number;
    distinctPlayersEver: number;
  };
  memory: { rssMiB: number; heapUsedMiB: number; heapTotalMiB: number; externalMiB: number; arrayBuffersMiB: number };
  /**
   * Memory while the export and the import ran: the baseline after a forced collection just before the step, and the
   * highest heap used and RSS sampled every 20 ms during it (a long synchronous stretch can hide a short peak, so the
   * peaks are lower bounds). null when the step did not run.
   */
  exportMemory: StepMemory | null;
  importMemory: StepMemory | null;
  /** For `indexeddb`: rows and JSON bytes per object store of the profile the career is on, after the season. */
  storage: Record<string, { rows: number; jsonBytes: number }> | null;
  invariantBreaks: string[];
  /** Soft targets the game aims for but does not guarantee; recorded, not counted as breaks. */
  softTargetMisses: string[];
}

export interface LongCareerSoakResult {
  soakVersion: typeof LONG_CAREER_SOAK_VERSION;
  seed: string;
  store: SoakStore;
  seasonsRequested: number;
  seasonsCompleted: number;
  controlledTeamId: string;
  worldStateVersion: string;
  gameplayModel: { modelId: string; modelHash: string } | null;
  rows: SoakSeasonRow[];
  invariantBreakCount: number;
  /** Set when the run stopped early: the error message and the season it happened in. */
  aborted: { seasonNumber: number; message: string } | null;
}

const MiB = 1024 * 1024;
const GUARANTEED_KEEPERS = 1;
const GUARANTEED_BOWLING_CAPABLE = 6;
const T20_SKILL_KEYS = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin", "control", "movement"] as const;

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function ageOn(birthDate: string, onDate: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number) as [number, number, number];
  const [y, m, d] = onDate.split("-").map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

export interface StepMemory {
  baselineHeapUsedMiB: number;
  baselineRssMiB: number;
  peakHeapUsedMiB: number;
  peakRssMiB: number;
  peakExternalMiB: number;
  samples: number;
}

/**
 * Runs one step and samples memory every 20 ms while it runs. The baseline is taken after a forced collection when
 * `--expose-gc` is on. Peaks are lower bounds: a synchronous stretch longer than the interval is sampled only at its ends.
 */
export async function measureStep<T>(step: () => Promise<T>): Promise<{ value: T; memory: StepMemory }> {
  const gc = (globalThis as { gc?: () => void }).gc;
  if (gc) gc();
  const round = (n: number) => Math.round((n / MiB) * 10) / 10;
  const base = process.memoryUsage();
  let peakHeap = base.heapUsed;
  let peakRss = base.rss;
  let peakExternal = base.external;
  let samples = 0;
  const sample = () => {
    const usage = process.memoryUsage();
    samples += 1;
    if (usage.heapUsed > peakHeap) peakHeap = usage.heapUsed;
    if (usage.rss > peakRss) peakRss = usage.rss;
    if (usage.external > peakExternal) peakExternal = usage.external;
  };
  const timer = setInterval(sample, 20);
  try {
    const value = await step();
    sample();
    return {
      value,
      memory: {
        baselineHeapUsedMiB: round(base.heapUsed),
        baselineRssMiB: round(base.rss),
        peakHeapUsedMiB: round(peakHeap),
        peakRssMiB: round(peakRss),
        peakExternalMiB: round(peakExternal),
        samples,
      },
    };
  } finally {
    clearInterval(timer);
  }
}

function memorySnapshot() {
  const gc = (globalThis as { gc?: () => void }).gc;
  if (gc) gc();
  const usage = process.memoryUsage();
  const round = (n: number) => Math.round((n / MiB) * 10) / 10;
  return {
    rssMiB: round(usage.rss),
    heapUsedMiB: round(usage.heapUsed),
    heapTotalMiB: round(usage.heapTotal),
    externalMiB: round(usage.external),
    arrayBuffersMiB: round(usage.arrayBuffers),
  };
}

interface Session {
  svc: CareerApplicationService;
  /** For `memory`, the repositories; a reload builds a new service on the same ones. */
  memory?: { seasonRepo: InMemorySeasonRepo; repo: InMemoryPersistentWorldRepo };
  counter: number;
}

function openSession(options: LongCareerSoakOptions, label: string, reuse?: Session): Session {
  const owner = `soak-${label}`;
  if (options.store === "memory") {
    const memory = reuse?.memory ?? (() => {
      const seasonRepo = new InMemorySeasonRepo();
      return { seasonRepo, repo: new InMemoryPersistentWorldRepo(seasonRepo) };
    })();
    return { svc: new CareerApplicationService(owner, memory.seasonRepo, undefined, memory.repo), memory, counter: 0 };
  }
  if (!reuse) {
    if (!options.newIndexedDbFactory) throw new Error("SOAK_INDEXEDDB_FACTORY_REQUIRED");
    // The repositories open `indexedDB` lazily and keep the connection, so a new global factory is a new, empty browser
    // profile for every service built after this point.
    (globalThis as { indexedDB?: unknown }).indexedDB = options.newIndexedDbFactory();
  }
  return { svc: new CareerApplicationService(owner), counter: 0 };
}

function persistent(svc: CareerApplicationService): AnyPersistentWorldState {
  const state = svc.getPersistentState();
  if (!state) throw new Error("SOAK_NO_PERSISTENT_STATE");
  return state;
}

async function playSeason(svc: CareerApplicationService): Promise<number> {
  let commits = 0;
  for (let guard = 0; guard < 800 && svc.getState()!.phase !== "COMPLETE"; guard += 1) {
    const state = svc.getState()!;
    const next = svc.nextManagedFixture();
    // As the Home screen's simulate control does: computer-run the managed fixture once it is due.
    if (next && state.careerState.currentDate >= next.matchDayDate) await svc.simulateManagedFixture();
    else await svc.advanceDay();
    commits += 1;
  }
  if (svc.getState()!.phase !== "COMPLETE") throw new Error("SOAK_SEASON_DID_NOT_COMPLETE");
  return commits;
}

function competitionChecks(world: AnyPersistentWorldState, controlledTeamId: string, breaks: string[]) {
  const record = world.completedSeasons.at(-1)!;
  const matches = record.completedMatches;
  const ids = new Set(matches.map((m) => m.fixtureId));
  if (matches.length !== 56 || ids.size !== 56) breaks.push(`COMPETITION_FIXTURE_COUNT:${matches.length}/${ids.size}`);
  const recomputed = new Map<string, { played: number; wins: number; losses: number; ties: number; nr: number; points: number }>();
  const row = (teamId: string) => {
    let r = recomputed.get(teamId);
    if (!r) recomputed.set(teamId, (r = { played: 0, wins: 0, losses: 0, ties: 0, nr: 0, points: 0 }));
    return r;
  };
  for (const m of matches) {
    const home = row(m.homeTeamId);
    const away = row(m.awayTeamId);
    home.played += 1;
    away.played += 1;
    const result = m.scorecard.result;
    if (result.kind === "WIN") {
      const [w, l] = result.winnerTeamId === m.homeTeamId ? [home, away] : [away, home];
      if (result.winnerTeamId !== m.homeTeamId && result.winnerTeamId !== m.awayTeamId) breaks.push(`COMPETITION_WINNER_NOT_IN_FIXTURE:${m.fixtureId}`);
      w.wins += 1;
      w.points += 2;
      l.losses += 1;
    } else if (result.kind === "TIE") {
      home.ties += 1;
      away.ties += 1;
      home.points += 1;
      away.points += 1;
    } else {
      home.nr += 1;
      away.nr += 1;
      home.points += 1;
      away.points += 1;
    }
  }
  const table = record.table;
  const ranks = new Set(table.map((t) => t.rank));
  if (table.length !== 8 || ranks.size !== 8) breaks.push("COMPETITION_TABLE_SHAPE");
  for (const t of table) {
    const r = recomputed.get(t.teamId);
    if (!r || r.played !== t.played || r.wins !== t.wins || r.losses !== t.losses || r.ties !== t.ties || r.nr !== t.noResults || r.points !== t.points) {
      breaks.push(`COMPETITION_TABLE_MISMATCH:${t.teamId}`);
    }
    if (t.played !== 14) breaks.push(`COMPETITION_PLAYED_NOT_14:${t.teamId}:${t.played}`);
  }
  const sorted = [...table].sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i]!.points > sorted[i - 1]!.points) breaks.push(`COMPETITION_RANK_ORDER:${sorted[i]!.teamId}`);
  }
  if (record.championTeamId !== sorted[0]!.teamId) breaks.push("COMPETITION_CHAMPION_NOT_RANK_1");
  if (record.runnerUpTeamId !== sorted[1]!.teamId) breaks.push("COMPETITION_RUNNER_UP_NOT_RANK_2");
  const sum = (k: "wins" | "losses" | "ties" | "noResults" | "points") => table.reduce((s, t) => s + t[k], 0);
  if (sum("wins") !== sum("losses")) breaks.push("COMPETITION_WINS_LOSSES_UNBALANCED");
  if (sum("points") !== 112) breaks.push(`COMPETITION_POINTS_TOTAL:${sum("points")}`);
  return {
    fixtures: matches.length,
    championTeamId: record.championTeamId,
    runnerUpTeamId: record.runnerUpTeamId,
    controlledTeamRank: table.find((t) => t.teamId === controlledTeamId)?.rank ?? 0,
    totalWins: sum("wins"),
    totalLosses: sum("losses"),
    totalTies: sum("ties"),
    totalNoResults: sum("noResults"),
    totalPoints: sum("points"),
  };
}

function lifecycleChecks(
  world: AnyPersistentWorldState,
  seasonStartDate: string,
  everSeen: Set<string>,
  breaks: string[],
  softTargetMisses: string[],
) {
  if (!("lifecycle" in world) || !("economy" in world)) throw new Error("SOAK_REQUIRES_ECONOMY_WORLD");
  const lifecycle = world.lifecycle;
  const economy = world.economy;
  const model = lifecycle.model;
  const players = lifecycle.activeWorld.players;
  const byId = new Map(players.map((p) => [p.playerId, p] as const));
  if (byId.size !== players.length) breaks.push("LIFECYCLE_DUPLICATE_PLAYER_ID");
  const retiredIds = new Set(lifecycle.retiredPlayers.map((r) => r.playerId));
  const freeAgentIds = new Set(economy.freeAgents.map((f) => f.playerId));
  const contractByPlayer = new Map<string, string>();
  for (const c of economy.contracts) {
    if (contractByPlayer.has(c.playerId)) breaks.push(`ECONOMY_DUPLICATE_CONTRACT:${c.playerId}`);
    contractByPlayer.set(c.playerId, c.teamId);
    if (c.expiresAfterSeasonNumber < world.currentSeasonNumber) breaks.push(`ECONOMY_EXPIRED_CONTRACT_ACTIVE:${c.playerId}`);
  }
  const squadOf = new Map<string, string>();
  const sizes: number[] = [];
  for (const team of lifecycle.activeWorld.teams) {
    sizes.push(team.squadIds.length);
    if (team.squadIds.length < 18 || team.squadIds.length > 22) breaks.push(`SQUAD_SIZE_OUT_OF_RANGE:${team.teamId}:${team.squadIds.length}`);
    const squad: Player[] = [];
    for (const id of team.squadIds) {
      if (squadOf.has(id)) breaks.push(`PLAYER_IN_TWO_SQUADS:${id}`);
      squadOf.set(id, team.teamId);
      const p = byId.get(id);
      if (!p) breaks.push(`SQUAD_PLAYER_MISSING:${team.teamId}:${id}`);
      else squad.push(p);
      if (retiredIds.has(id)) breaks.push(`RETIRED_PLAYER_IN_SQUAD:${id}`);
      if (freeAgentIds.has(id)) breaks.push(`FREE_AGENT_IN_SQUAD:${id}`);
      if (contractByPlayer.get(id) !== team.teamId) breaks.push(`SQUAD_CONTRACT_MISMATCH:${team.teamId}:${id}`);
    }
    // The season rollover guarantees at least 18 players, one keeper and six bowling-capable players (the economy's
    // minimum top-up, packages/simulation/src/squad-economy.ts) and aims for the lifecycle model's two keepers and
    // seven bowlers "when available" (packages/simulation/src/player-lifecycle.ts). Below a guarantee is a break; below
    // a target is recorded as a soft-target miss.
    const keepers = squad.filter((p) => p.role === "KEEPER").length;
    if (keepers < GUARANTEED_KEEPERS) breaks.push(`SQUAD_TOO_FEW_KEEPERS:${team.teamId}:${keepers}`);
    else if (keepers < model.minSquadKeepers) softTargetMisses.push(`SQUAD_KEEPERS_BELOW_TARGET:${team.teamId}:${keepers}`);
    const bowlers = squad.filter((p) => isBowlingCapable(p)).length;
    if (bowlers < GUARANTEED_BOWLING_CAPABLE) breaks.push(`SQUAD_TOO_FEW_BOWLERS:${team.teamId}:${bowlers}`);
    else if (bowlers < model.minSquadBowlingCapable) softTargetMisses.push(`SQUAD_BOWLERS_BELOW_TARGET:${team.teamId}:${bowlers}`);
  }
  if (squadOf.size !== players.length) breaks.push(`ACTIVE_PLAYERS_NOT_IN_SQUADS:${players.length - squadOf.size}`);
  const ages: number[] = [];
  const ratings: number[] = [];
  for (const p of players) {
    everSeen.add(p.playerId);
    const age = ageOn(p.birthDate, seasonStartDate);
    ages.push(age);
    if (age < 15 || age > model.mandatoryRetirementAgeYears) breaks.push(`AGE_OUT_OF_RANGE:${p.playerId}:${age}`);
    const t20 = p.skills.T20;
    if (!t20) breaks.push(`NO_T20_SKILLS:${p.playerId}`);
    else for (const k of T20_SKILL_KEYS) {
      const v = t20[k];
      ratings.push(v);
      if (!Number.isInteger(v) || v < 0 || v > 100) breaks.push(`RATING_OUT_OF_RANGE:${p.playerId}:${k}:${v}`);
    }
  }
  for (const r of lifecycle.retiredPlayers) {
    // ageAtRetirement is recorded in the next calendar year (playerAgeInSeason), one more than the age the rule tested.
    if (r.ageAtRetirement > model.mandatoryRetirementAgeYears + 1) breaks.push(`RETIRED_PAST_MANDATORY_AGE:${r.playerId}:${r.ageAtRetirement}`);
    if (byId.has(r.playerId)) breaks.push(`RETIRED_PLAYER_ACTIVE:${r.playerId}`);
  }
  const transition = lifecycle.transitions.at(-1);
  const mean = (xs: number[]) => Math.round((xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)) * 100) / 100;
  return {
    activePlayers: players.length,
    squadSizeMin: Math.min(...sizes),
    squadSizeMax: Math.max(...sizes),
    ageMin: Math.min(...ages),
    ageMax: Math.max(...ages),
    ageMean: mean(ages),
    t20RatingMin: Math.min(...ratings),
    t20RatingMax: Math.max(...ratings),
    t20RatingMean: mean(ratings),
    retiredThisRollover: transition?.retiredPlayerIds.length ?? 0,
    retiredTotal: lifecycle.retiredPlayers.length,
    retiredAgeMax: Math.max(0, ...lifecycle.retiredPlayers.map((r) => r.ageAtRetirement)),
    promotedYouthThisRollover: transition?.promotedYouthIds.length ?? 0,
    generatedYouthThisRollover: transition?.generatedYouthIds.length ?? 0,
    youthAcademySize: lifecycle.youthAcademy.length,
    freeAgents: economy.freeAgents.length,
    contracts: economy.contracts.length,
    ledgerEntries: economy.ledger.length,
    distinctPlayersEver: everSeen.size,
  };
}

async function rosterPackCount(session: Session): Promise<number> {
  const saveId = session.svc.getSaveId()!;
  // The memory store's repository, or a second production repository on the same IndexedDB factory.
  const repo = session.memory?.repo ?? new IndexedDbPersistentWorldRepository();
  return (await repo.loadLifecycleRosterPacks(saveId)).size;
}

/** Copies every database, store, index and row of the current global factory into a new one and makes it global. */
async function copyIndexedDbProfile(options: LongCareerSoakOptions): Promise<void> {
  if (!options.newIndexedDbFactory) throw new Error("SOAK_INDEXEDDB_FACTORY_REQUIRED");
  const g = globalThis as unknown as { indexedDB: IDBFactory };
  const from = g.indexedDB;
  const to = options.newIndexedDbFactory() as IDBFactory;
  const done = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  for (const info of await from.databases()) {
    const source = await done(from.open(info.name!));
    const names = Array.from({ length: source.objectStoreNames.length }, (_, i) => source.objectStoreNames.item(i)!);
    const read = source.transaction(names, "readonly");
    const stores = await Promise.all(names.map(async (name) => {
      const store = read.objectStore(name);
      const indexes = Array.from({ length: store.indexNames.length }, (_, i) => store.index(store.indexNames.item(i)!));
      return {
        name,
        keyPath: store.keyPath,
        autoIncrement: store.autoIncrement,
        indexes: indexes.map((ix) => ({ name: ix.name, keyPath: ix.keyPath, unique: ix.unique, multiEntry: ix.multiEntry })),
        keys: await done(store.getAllKeys()),
        values: await done(store.getAll()),
      };
    }));
    source.close();
    const request = to.open(info.name!, info.version);
    request.onupgradeneeded = () => {
      for (const st of stores) {
        const created = request.result.createObjectStore(st.name, { keyPath: st.keyPath, autoIncrement: st.autoIncrement });
        for (const ix of st.indexes) created.createIndex(ix.name, ix.keyPath, { unique: ix.unique, multiEntry: ix.multiEntry });
      }
    };
    const target = await done(request);
    // fake-indexeddb keeps the open request, so drop the closure that holds the rows and the old factory.
    request.onupgradeneeded = null;
    request.onsuccess = null;
    request.onerror = null;
    const write = target.transaction(names, "readwrite");
    for (const st of stores) {
      const store = write.objectStore(st.name);
      st.values.forEach((value, i) => (st.keyPath === null ? store.put(value, st.keys[i]) : store.put(value)));
      st.values = [];
      st.keys = [];
    }
    await new Promise<void>((resolve, reject) => {
      write.oncomplete = () => resolve();
      write.onerror = () => reject(write.error);
    });
    // fake-indexeddb keeps every transaction of a database, so its handlers must not reach the old factory either.
    write.oncomplete = null;
    write.onerror = null;
    target.close();
  }
  g.indexedDB = to;
}

/** Rows and JSON bytes per object store in every database of the current global IndexedDB factory. */
async function indexedDbStorage(): Promise<Record<string, { rows: number; jsonBytes: number }>> {
  const factory = (globalThis as unknown as { indexedDB: IDBFactory }).indexedDB;
  const out: Record<string, { rows: number; jsonBytes: number }> = {};
  const done = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  for (const info of await factory.databases()) {
    const db = await done(factory.open(info.name!));
    for (const name of Array.from({ length: db.objectStoreNames.length }, (_, i) => db.objectStoreNames.item(i)!)) {
      const tx = db.transaction(name, "readonly");
      const rows = (await done(tx.objectStore(name).getAll())) as unknown[];
      out[`${info.name}/${name}`] = { rows: rows.length, jsonBytes: rows.reduce<number>((sum, row) => sum + JSON.stringify(row).length, 0) };
    }
    db.close();
  }
  return out;
}

function pickReplayFixtures(world: AnyPersistentWorldState, full: boolean): string[] {
  const record = world.completedSeasons.at(-1)!;
  const ids = record.completedMatches.map((m) => m.fixtureId);
  const sample = full ? ids : [ids[0]!, ids[27]!, ids[55]!];
  // One fixture from the first season too, so old roster packs are read back after every import.
  const first = world.completedSeasons[0]!.completedMatches[13]!.fixtureId;
  return [...new Set([...sample, first])];
}

export async function runLongCareerSoak(options: LongCareerSoakOptions): Promise<LongCareerSoakResult> {
  const teamIndex = options.teamIndex ?? 3;
  const controlledTeamId = careerWorld.teams[teamIndex]!.teamId;
  const rows: SoakSeasonRow[] = [];
  const everSeen = new Set<string>();
  let session = openSession(options, "gen0");
  await session.svc.boot();
  // Default options: a new career gets the default world state and model, exactly as the new-career screen makes it.
  await session.svc.createCareer(controlledTeamId, null, {
    seed: options.seed,
    worldId: `world-${options.seed}`,
    careerId: `career-${options.seed}`,
  });
  const initial = persistent(session.svc);
  const result: LongCareerSoakResult = {
    soakVersion: LONG_CAREER_SOAK_VERSION,
    seed: options.seed,
    store: options.store,
    seasonsRequested: options.seasons,
    seasonsCompleted: 0,
    controlledTeamId,
    worldStateVersion: initial.worldStateVersion,
    gameplayModel: initial.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION ? seasonGameplayModel(initial.currentSeason) : null,
    rows,
    invariantBreakCount: 0,
    aborted: null,
  };
  for (let seasonNumber = 1; seasonNumber <= options.seasons; seasonNumber += 1) {
    try {
      const breaks: string[] = [];
      const softTargetMisses: string[] = [];
      const before = persistent(session.svc);
      if (before.currentSeasonNumber !== seasonNumber) breaks.push(`SEASON_NUMBER_MISMATCH:${before.currentSeasonNumber}`);
      const model = before.worldStateVersion === PERSISTENT_WORLD_STATE_V23_VERSION ? seasonGameplayModel(before.currentSeason) : null;
      if (canonicalJson(model) !== canonicalJson(result.gameplayModel)) breaks.push("GAMEPLAY_MODEL_CHANGED");

      let t = performance.now();
      const commits = await playSeason(session.svc);
      const playMs = performance.now() - t;
      const closing = persistent(session.svc);
      const finalSeasonStateSha256 = closing.currentSeason.stateSha256;
      const seasonId = closing.currentSeason.seasonId;
      const calendarYear = closing.currentCalendarYear;

      t = performance.now();
      await session.svc.closeSeasonAndAdvance();
      const rolloverMs = performance.now() - t;
      const source = persistent(session.svc);
      if (source.completedSeasons.length !== seasonNumber) breaks.push(`COMPLETED_SEASONS_COUNT:${source.completedSeasons.length}`);
      if (source.completedSeasons.at(-1)!.finalSeasonStateSha256 !== finalSeasonStateSha256) breaks.push("COMPLETED_RECORD_NOT_BOUND_TO_FINAL_STATE");
      if (source.worldStateVersion !== result.worldStateVersion) breaks.push(`WORLD_STATE_VERSION_CHANGED:${source.worldStateVersion}`);
      const sourceCanonical = canonicalJson(source);
      const sourcePacks = await rosterPackCount(session);
      // What the statistics and awards screens read: every archive of the career. A failed read throws
      // LC_CAREER_ARCHIVE_LIST_UNAVAILABLE (before ADR 042 it returned an empty list), recorded as a break.
      let sourceArchiveList: readonly AnyCareerMatchEventArchive[] = [];
      try {
        sourceArchiveList = await session.svc.loadCareerEventArchives();
      } catch (error) {
        breaks.push(`ARCHIVE_LIST_ERROR:${error instanceof Error ? error.message : String(error)}`);
      }
      const sourceArchives = sourceArchiveList.length;
      const archiveRawBytes = sourceArchiveList.reduce((sum, a) => sum + careerMatchEventArchiveByteLength(a), 0);
      let archiveStoredBytes = 0;
      for (const archive of sourceArchiveList) {
        archiveStoredBytes += storedArchivePayloadBytes(await storedCareerMatchEventArchivePayload(archive));
      }
      if (sourceArchives !== seasonNumber * 56) breaks.push(`ARCHIVE_LIST_COUNT:${sourceArchives}/${seasonNumber * 56}`);
      // Let go of the parsed archive list (the soak's own copy and the service's statistics cache) before the export,
      // so the export and import figures below measure those steps and not the list the statistics screens hold.
      sourceArchiveList = [];
      (session.svc as unknown as { resetArchiveAndAwardsCaches(): void }).resetArchiveAndAwardsCaches();

      let bytes: Uint8Array | null = null;
      let exportError: string | null = null;
      let exportMemory: StepMemory | null = null;
      t = performance.now();
      if ((options.profileMode ?? "fresh-import") === "fresh-import") {
        try {
          const measured = await measureStep(() => session.svc.exportCareer());
          bytes = measured.value;
          exportMemory = measured.memory;
        } catch (error) {
          exportError = error instanceof Error ? error.message : String(error);
          breaks.push(`EXPORT_FAILED:${exportError}`);
        }
      }
      const exportMs = performance.now() - t;
      if (bytes && options.keepExportsDir) {
        writeFileSync(join(options.keepExportsDir, `season-${String(seasonNumber).padStart(2, "0")}.lcxxvi`), bytes);
      }

      let importMs = 0;
      let importMemory: StepMemory | null = null;
      let importedStateMatches: boolean | null = null;
      let reloadSource: Session | null;
      let expectedSaveId: string;
      if (bytes) {
        // Import into a fresh profile, as on another machine.
        const imported = openSession(options, `gen${seasonNumber}`);
        const importBytes = bytes;
        t = performance.now();
        importMemory = (await measureStep(() => imported.svc.importCareer(importBytes))).memory;
        importMs = performance.now() - t;
        const importedState = persistent(imported.svc);
        importedStateMatches = importedState.stateSha256 === source.stateSha256 && canonicalJson(importedState) === sourceCanonical;
        if (!importedStateMatches) breaks.push("IMPORT_STATE_MISMATCH");
        expectedSaveId = imported.svc.getSaveId()!;
        await imported.svc.releaseWriter();
        reloadSource = imported;
      } else {
        // No export: keep the same profile, so the career goes on and the reload checks still run.
        expectedSaveId = session.svc.getSaveId()!;
        await session.svc.releaseWriter();
        if (options.store === "indexeddb") {
          // fake-indexeddb keeps every overwritten value in memory for the life of its factory (a test-double artefact,
          // about 400 MB a season here). Copy the stored rows into a fresh factory, as copying a browser profile
          // would, so the next season starts from exactly the same stored data without that garbage.
          await copyIndexedDbProfile(options);
        }
        reloadSource = session;
      }

      // Close the tab and open the game again on the same profile: a new service boots and loads the active career.
      const reloaded = openSession(options, `gen${seasonNumber}-reload`, reloadSource);
      // Nothing of the closed tab may stay reachable, so the memory figures below are the reloaded game's.
      reloadSource = null;
      t = performance.now();
      await reloaded.svc.boot();
      const reloadMs = performance.now() - t;
      if (reloaded.svc.getSaveId() !== expectedSaveId) breaks.push("RELOAD_ACTIVE_SAVE_MISMATCH");
      const reloadedState = persistent(reloaded.svc);
      const revalidated = await validateAnyPersistentWorldState(JSON.parse(canonicalJson(reloadedState)));
      const reloadedStateMatches = reloadedState.stateSha256 === source.stateSha256 && canonicalJson(revalidated) === sourceCanonical;
      if (!reloadedStateMatches) breaks.push("RELOAD_STATE_MISMATCH");
      const checkpoints = await reloaded.svc.inspectCareerCheckpoints(expectedSaveId);
      if (checkpoints.corruptedGenerations.length > 0) breaks.push(`CHECKPOINT_CORRUPTED:${checkpoints.corruptedGenerations.length}`);
      let importedArchives = 0;
      try {
        importedArchives = (await reloaded.svc.loadCareerEventArchives()).length;
      } catch (error) {
        breaks.push(`RELOAD_ARCHIVE_LIST_ERROR:${error instanceof Error ? error.message : String(error)}`);
      }
      if (importedArchives !== sourceArchives) breaks.push(`ROUND_TRIP_ARCHIVE_COUNT:${importedArchives}/${sourceArchives}`);
      const importedPacks = await rosterPackCount(reloaded);
      if (importedPacks !== sourcePacks) breaks.push(`ROUND_TRIP_ROSTER_PACK_COUNT:${importedPacks}/${sourcePacks}`);
      if (reloaded.svc.isReadOnly()) breaks.push("RELOAD_READ_ONLY");

      t = performance.now();
      const replayIds = pickReplayFixtures(reloadedState, options.fullReplaySeasons?.includes(seasonNumber) ?? false);
      const failures: string[] = [];
      let ready = 0;
      for (const fixtureId of replayIds) {
        const outcome = await reloaded.svc.replayFixtureArchive(fixtureId);
        if (outcome.status === "READY") ready += 1;
        else failures.push(`${fixtureId}:${outcome.status}${"message" in outcome ? `:${outcome.message}` : ""}`);
      }
      const replayMs = performance.now() - t;
      for (const f of failures) breaks.push(`REPLAY_FAILED:${f}`);

      t = performance.now();
      const competition = competitionChecks(reloadedState, controlledTeamId, breaks);
      const nextSeasonStart = reloadedState.currentSeason.careerState.currentDate;
      const lifecycle = lifecycleChecks(reloadedState, nextSeasonStart, everSeen, breaks, softTargetMisses);
      const checkMs = performance.now() - t;

      // The next season is played on the round-tripped copy; the original is dropped.
      session = reloaded;
      const exportBytes = bytes?.byteLength ?? 0;
      const exportSha256 = bytes ? sha256Hex(bytes) : "";
      bytes = null;
      const row: SoakSeasonRow = {
        seasonNumber,
        calendarYear,
        seasonId,
        playMs: Math.round(playMs),
        rolloverMs: Math.round(rolloverMs),
        exportMs: Math.round(exportMs),
        importMs: Math.round(importMs),
        reloadMs: Math.round(reloadMs),
        replayMs: Math.round(replayMs),
        checkMs: Math.round(checkMs),
        commits,
        exportBytes,
        exportSha256,
        exportError,
        archiveRawBytes,
        archiveStoredBytes,
        worldStateJsonBytes: Buffer.byteLength(sourceCanonical),
        finalSeasonStateSha256,
        worldStateSha256AfterRollover: source.stateSha256,
        roundTrip: {
          importedStateMatches,
          reloadedStateMatches,
          archiveCountSource: sourceArchives,
          archiveCountImported: importedArchives,
          rosterPackCountSource: sourcePacks,
          rosterPackCountImported: importedPacks,
          checkpointCorruptedGenerations: checkpoints.corruptedGenerations.length,
        },
        replay: { checked: replayIds.length, ready, failures },
        competition,
        lifecycle,
        memory: memorySnapshot(),
        exportMemory,
        importMemory,
        storage: options.store === "indexeddb" ? await indexedDbStorage() : null,
        invariantBreaks: breaks,
        softTargetMisses,
      };
      rows.push(row);
      result.seasonsCompleted = seasonNumber;
      result.invariantBreakCount += breaks.length;
      options.onSeason?.(row);
    } catch (error) {
      result.aborted = { seasonNumber, message: error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error) };
      break;
    }
  }
  return result;
}
