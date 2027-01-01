import {
  canonicalJson,
  appendDelegationChange,
  replayDelegationJournal,
  type DelegationJournal,
  replayDirectiveJournal,
  directiveJournalAtRevision,
  type DirectiveJournal,
  StagedRosterPackSchema,
  ScenarioRecordLedgerSchema,
  type ScenarioRecordLedger,
  AnySuperOverRecordSchema,
  type AnySuperOverRecord,
  AnyTournamentRunSchema,
  type AnyTournamentRun,
  UserCompetitionRecordSchema,
  USER_COMPETITION_SCHEMA_ID,
  type UserCompetition,
  UserTourRecordSchema,
  USER_TOUR_SCHEMA_ID,
  type UserTour,
  TournamentAuctionRecordSchema,
  type TournamentAuctionRecord,
  AnyExhibitionRulesRecordSchema,
  type AnyExhibitionRulesRecord,
  type StagedRosterPack,
  type ID,
  type MatchState,
  type EventEnvelope,
  type CommandReceipt,
  type NewGameWorldCopy,
} from "@lcxxvi/contracts";
import { validateStoredWorldCopy } from "./season.js";

/** Legacy generic persistence contract retained for compatibility with earlier passes. */
export interface CommitBatch {
  readonly gameId: ID;
  readonly expectedRevision: number;
  readonly snapshot: MatchState;
  readonly events: readonly EventEnvelope[];
  readonly receipt: CommandReceipt;
}
export interface MatchRepository {
  load(gameId: ID): Promise<MatchState | null>;
  receipt(gameId: ID, commandId: ID): Promise<CommandReceipt | null>;
  commit(batch: CommitBatch): Promise<void>;
}
export interface SchemaMigration {
  readonly from: string;
  readonly to: string;
  migrate(source: unknown): unknown;
}

export const SAVE_SCHEMA_VERSION = "LC_SAVE_V1" as const;
export const PRESENTATION_SAVE_SCHEMA_VERSION = "LC_SAVE_V2_PRESENTATION" as const;
export const ROSTER_SAVE_SCHEMA_VERSION = "LC_SAVE_V3_ROSTER" as const;
export const DELEGATION_SAVE_SCHEMA_VERSION = "LC_SAVE_V4_DELEGATION" as const;
export const DB_NAME = "lord-cricket-xxvi";
export const DB_VERSION = 1;
export const WRITER_LEASE_MS = 12_000;
/** Projections row holding the Stage 12 scenario record ledger. */
export const SCENARIO_RECORDS_SCOPE = "SCENARIO_RECORDS_V1";
const SCENARIO_LEDGER_KEY = ["lcxxvi-scenarios", SCENARIO_RECORDS_SCOPE, "ledger"] as const;
/** Projections scope holding Stage 14 super-over records, one row per tied game (key: the game id). */
export const SUPER_OVER_SCOPE = "SUPER_OVER_V1";
const SUPER_OVER_OWNER = "lcxxvi-super-overs";
/** Projections scope holding Stage 15 tournament runs, one row per run (key: the run id). */
export const TOURNAMENT_RUNS_SCOPE = "TOURNAMENT_RUNS_V1";
const TOURNAMENT_OWNER = "lcxxvi-tournaments";
export const USER_COMPETITIONS_SCOPE = "USER_COMPETITIONS_V1";
export const USER_TOURS_SCOPE = "USER_TOURS_V1";
export const TOURNAMENT_AUCTIONS_SCOPE = "TOURNAMENT_AUCTIONS_V1";
export const RAIN_MATCHES_SCOPE = "RAIN_MATCHES_V1";
const RAIN_OWNER = "lcxxvi-rain-matches";

export type SaveKind = "AUTO" | "MANUAL" | "IMPORTED";
export type SaveSummary = {
  saveId: string;
  kind: SaveKind;
  title: string;
  matchGameId: string;
  matchId: string;
  teams: [string, string];
  ground: string;
  phase: string;
  revision: number;
  eventCount: number;
  lastEventHash: string;
  updatedAt: string;
  completed: boolean;
};

export type DurableCommand = {
  commandId: string;
  requestCanonical: string;
  responseJson: string;
  committedRevision: number;
};

export type DurableCommit = {
  saveId: string;
  kind: SaveKind;
  title: string;
  expectedRevision: number | null;
  session: unknown;
  revision: number;
  events: readonly { sequence: number; [key: string]: unknown }[];
  command: DurableCommand | null;
  historyCommands?: readonly DurableCommand[];
  delegationJournal?: DelegationJournal;
  /**
   * LC_DIRECTIVE_JOURNAL_V1 (docs/design/TACTICAL_DIRECTIVES.md, stage 1), stored beside the save under its own key in
   * the same transaction. It may only grow: the stored journal (as of the durable revision) must be a prefix of it. It
   * is not part of the save schema, so an older build loads the save and ignores it.
   */
  directiveJournal?: DirectiveJournal | null;
  setActive?: boolean;
  worldCopy?: NewGameWorldCopy | null;
  rosterPack?: StagedRosterPack | null;
  metadata: Omit<
    SaveSummary,
    | "saveId"
    | "kind"
    | "title"
    | "revision"
    | "eventCount"
    | "lastEventHash"
    | "updatedAt"
  >;
  ownerId: string;
  now: number;
  updatedAt: string;
  /** Verification-only fault injection. Production callers must omit. */
  testAbortAfterWrites?: boolean;
};

export type LoadResult = {
  summary: SaveSummary;
  session: unknown;
  recovered: boolean;
  recoveredFromGeneration: number | null;
  worldCopy?: NewGameWorldCopy | null;
  rosterPack?: StagedRosterPack | null;
  delegationJournal?: DelegationJournal;
  /** The match's directive journal as of the loaded revision, when it has one. */
  directiveJournal?: DirectiveJournal;
};

type BaseSaveSchema = typeof SAVE_SCHEMA_VERSION | typeof PRESENTATION_SAVE_SCHEMA_VERSION | typeof ROSTER_SAVE_SCHEMA_VERSION;
type GameRecord = SaveSummary & {
  schemaVersion: BaseSaveSchema | typeof DELEGATION_SAVE_SCHEMA_VERSION;
  baseSchemaVersion?: BaseSaveSchema;
  worldCopySha256?: string;
  rosterPackSha256?: string;
  checkpointSerial: number;
  checkpointGeneration: number;
};
function baseSaveSchema(game: GameRecord): BaseSaveSchema {
  const base = game.schemaVersion === DELEGATION_SAVE_SCHEMA_VERSION ? game.baseSchemaVersion : game.schemaVersion;
  if (![SAVE_SCHEMA_VERSION, PRESENTATION_SAVE_SCHEMA_VERSION, ROSTER_SAVE_SCHEMA_VERSION].includes(base as BaseSaveSchema)) throw new Error("SAVE_SCHEMA_UNSUPPORTED");
  if (game.schemaVersion !== DELEGATION_SAVE_SCHEMA_VERSION && game.baseSchemaVersion !== undefined) throw new Error("SAVE_SCHEMA_UNSUPPORTED");
  return base as BaseSaveSchema;
}
type SnapshotRecord = {
  saveId: string;
  generation: number;
  checkpointSerial: number;
  revision: number;
  payload: string;
  sha256: string;
  createdAt: string;
  delegationTracked?: boolean;
};
export type EventRecord = {
  saveId: string;
  sequence: number;
  payload: string;
  sha256: string;
};
type CommandRecord = DurableCommand & { saveId: string };
type SettingRecord = { key: string; value: unknown };
type LeaseRecord = {
  key: string;
  saveId: string;
  ownerId: string;
  expiresAt: number;
};

function req<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed"));
  });
}
function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    tx.onerror = () =>
      reject(tx.error ?? new Error("IndexedDB transaction failed"));
  });
}
function bytesHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function sha256Bytes(
  bytes: Readonly<Uint8Array>,
): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return bytesHex(new Uint8Array(digest));
}
/**
 * Rollout step 5 (ADR 038): two stored runs have the same version and, for V2, the same model and hash. ADR 046: for V3,
 * also the same one-day autopilot.
 */
export function sameTournamentRunModel(a: AnyTournamentRun, b: AnyTournamentRun): boolean {
  if (a.schemaId !== b.schemaId) return false;
  if (a.schemaId === "LC_TOURNAMENT_RUN_V1") return true;
  if (a.schemaId === "LC_TOURNAMENT_RUN_V2") return b.schemaId === "LC_TOURNAMENT_RUN_V2" && a.modelId === b.modelId && a.modelHash === b.modelHash;
  return b.schemaId === "LC_TOURNAMENT_RUN_V3" && a.modelId === b.modelId && a.modelHash === b.modelHash && a.odiAutopilotPolicyId === b.odiAutopilotPolicyId;
}
/**
 * The event rows a commit writes: one per event with a sequence after `storedCount`, each holding the event's canonical
 * JSON and its SHA-256. Events at or before `storedCount` are already stored and are not touched.
 */
export async function eventRowsAfter(
  saveId: string,
  events: readonly { sequence: number }[],
  storedCount: number,
): Promise<EventRecord[]> {
  return Promise.all(
    events
      .filter((event) => event.sequence > storedCount)
      .map(async (event) => {
        const eventPayload = canonicalJson(event);
        return {
          saveId,
          sequence: event.sequence,
          payload: eventPayload,
          sha256: await sha256Text(eventPayload),
        } satisfies EventRecord;
      }),
  );
}
export async function sha256Text(text: string): Promise<string> {
  return sha256Bytes(new TextEncoder().encode(text));
}
function settingKey(key: string) {
  return key;
}
function leaseKey(saveId: string) {
  return `lease:${saveId}`;
}
function delegationKey(saveId: string) {
  return `delegation:${saveId}`;
}
function directiveKey(saveId: string) {
  return `directives:${saveId}`;
}
/** The journals one match can go through: a V1 journal may become V2; the one-day V3 and captain V8's V4 stay as they are. */
const directiveJournalKind = (journal: DirectiveJournal) => journal.version === "LC_DIRECTIVE_JOURNAL_V3" || journal.version === "LC_DIRECTIVE_JOURNAL_V4" || journal.version === "LC_DIRECTIVE_JOURNAL_V5" ? journal.version : "T20";
/** True when `prefix`'s entries are the first entries of `journal` (append-only) and both are of the same kind. */
function directiveJournalExtends(journal: DirectiveJournal, prefix: DirectiveJournal): boolean {
  return directiveJournalKind(journal) === directiveJournalKind(prefix) && journal.entries.length >= prefix.entries.length &&
    canonicalJson(journal.entries.slice(0, prefix.entries.length)) === canonicalJson(prefix.entries);
}
function delegationCheckpointKey(saveId: string, generation: number) {
  return `delegation-checkpoint:${saveId}:${generation}`;
}
async function delegationRecord(saveId: string, journal: DelegationJournal) {
  const content = { saveId, journal };
  return { ...content, sha256: await sha256Text(canonicalJson(content)) };
}
async function readDelegationRecord(value: unknown, saveId: string): Promise<DelegationJournal> {
  const row = objectRecord(value);
  const journal = replayDelegationJournal(row.journal);
  const expected = await delegationRecord(saveId, journal);
  if (row.saveId !== saveId || row.sha256 !== expected.sha256) throw new Error("DELEGATION_CHECKPOINT_DAMAGED");
  return journal;
}
function summaryFromGame(row: GameRecord): SaveSummary {
  return {
    saveId: row.saveId,
    kind: row.kind,
    title: row.title,
    matchGameId: row.matchGameId,
    matchId: row.matchId,
    teams: row.teams,
    ground: row.ground,
    phase: row.phase,
    revision: row.revision,
    eventCount: row.eventCount,
    lastEventHash: row.lastEventHash,
    updatedAt: row.updatedAt,
    completed: row.completed,
  };
}
function objectRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function recoveredSummary(
  game: GameRecord,
  session: unknown,
  snapshot: SnapshotRecord,
): SaveSummary {
  const record = objectRecord(session);
  const setup = objectRecord(record.setup);
  const core = objectRecord(record.core);
  const ground = objectRecord(setup.ground);
  const teams = Array.isArray(setup.teams) ? setup.teams.map(objectRecord) : [];
  const events = Array.isArray(record.events) ? record.events : [];
  return {
    ...summaryFromGame(game),
    matchGameId: String(setup.gameId ?? game.matchGameId),
    matchId: String(setup.matchId ?? game.matchId),
    teams: [
      String(teams[0]?.name ?? game.teams[0]),
      String(teams[1]?.name ?? game.teams[1]),
    ],
    ground: String(ground.name ?? game.ground),
    phase: String(core.phase ?? game.phase),
    revision: Number(record.revision ?? snapshot.revision),
    eventCount: events.length,
    lastEventHash: String(record.lastEventHash ?? ""),
    updatedAt: snapshot.createdAt,
    completed: core.phase === "COMPLETE",
  };
}

export class IndexedDbSaveRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;
  constructor(private readonly databaseName = DB_NAME) {}

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const games = db.createObjectStore("games", { keyPath: "saveId" });
        games.createIndex("updatedAt", "updatedAt");
        games.createIndex("matchGameId", "matchGameId");
        const snapshots = db.createObjectStore("snapshots", {
          keyPath: ["saveId", "generation"],
        });
        snapshots.createIndex("saveId", "saveId");
        const events = db.createObjectStore("events", {
          keyPath: ["saveId", "sequence"],
        });
        events.createIndex("saveId", "saveId");
        const commands = db.createObjectStore("commands", {
          keyPath: ["saveId", "commandId"],
        });
        commands.createIndex("saveId", "saveId");
        db.createObjectStore("worldPacks", { keyPath: "hash" });
        db.createObjectStore("modelPacks", { keyPath: "hash" });
        db.createObjectStore("rulePacks", { keyPath: "hash" });
        db.createObjectStore("projections", {
          keyPath: ["saveId", "scope", "key"],
        });
        db.createObjectStore("settings", { keyPath: "key" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Unable to open IndexedDB"));
      request.onblocked = () =>
        reject(new Error("IndexedDB upgrade blocked by another tab"));
    });
    return this.dbPromise;
  }

  async list(): Promise<SaveSummary[]> {
    const db = await this.open();
    const tx = db.transaction("games", "readonly");
    const rows = (await req(tx.objectStore("games").getAll())) as GameRecord[];
    await txDone(tx);
    return rows
      .filter((row) => {
        // Match saves carry no recordType; every career kind (SEASON, ROSTER_SEASON, PERSISTENT_WORLD and
        // any future kind) does, so an unknown career kind can never appear here as a deletable match save.
        return (row as GameRecord & { recordType?: string }).recordType === undefined;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(summaryFromGame);
  }

  /** Stage 12: scenario personal bests. One row, outside every save, so no career or match save carries it. */
  async loadScenarioLedger(): Promise<ScenarioRecordLedger | null> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const row = (await req(tx.objectStore("projections").get([...SCENARIO_LEDGER_KEY]))) as
      | { payload: string; sha256: string }
      | undefined;
    await txDone(tx);
    if (!row) return null;
    if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("SCENARIO_LEDGER_DAMAGED");
    return ScenarioRecordLedgerSchema.parse(JSON.parse(row.payload));
  }

  async saveScenarioLedger(ledgerRaw: ScenarioRecordLedger): Promise<ScenarioRecordLedger> {
    const ledger = ScenarioRecordLedgerSchema.parse(ledgerRaw);
    const payload = canonicalJson(ledger);
    const sha256 = await sha256Text(payload);
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const [saveId, scope, key] = SCENARIO_LEDGER_KEY;
    tx.objectStore("projections").put({ saveId, scope, key, payload, sha256 });
    await txDone(tx);
    return ledger;
  }

  /** Stage 14: the super-over record for a tied game, or null when none has started. */
  async loadSuperOverRecord(gameId: string): Promise<AnySuperOverRecord | null> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const row = (await req(tx.objectStore("projections").get([SUPER_OVER_OWNER, SUPER_OVER_SCOPE, gameId]))) as
      | { payload: string; sha256: string }
      | undefined;
    await txDone(tx);
    if (!row) return null;
    if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("SUPER_OVER_RECORD_DAMAGED");
    const record = AnySuperOverRecordSchema.parse(JSON.parse(row.payload));
    if (record.gameId !== gameId) throw new Error("SUPER_OVER_RECORD_DAMAGED");
    return record;
  }

  /**
   * Writes the record only if the stored one still has `expectedCommands` commands (0 when none is stored), so two tabs
   * cannot interleave commands. Commands are append-only: the stored commands must be a prefix of the new ones.
   */
  async saveSuperOverRecord(recordRaw: AnySuperOverRecord, expectedCommands: number): Promise<AnySuperOverRecord> {
    const record = AnySuperOverRecordSchema.parse(recordRaw);
    const payload = canonicalJson(record);
    const sha256 = await sha256Text(payload);
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const store = tx.objectStore("projections");
    const existing = (await req(store.get([SUPER_OVER_OWNER, SUPER_OVER_SCOPE, record.gameId]))) as { payload: string } | undefined;
    const stored = existing ? AnySuperOverRecordSchema.parse(JSON.parse(existing.payload)) : null;
    const storedCount = stored?.commands.length ?? 0;
    const prefixOk = !stored || (stored.schemaId === record.schemaId && stored.baseLastEventHash === record.baseLastEventHash &&
      canonicalJson(stored.commands) === canonicalJson(record.commands.slice(0, storedCount)));
    if (storedCount !== expectedCommands || !prefixOk) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected abort */ }
      throw new Error("SUPER_OVER_STALE");
    }
    store.put({ saveId: SUPER_OVER_OWNER, scope: SUPER_OVER_SCOPE, key: record.gameId, payload, sha256 });
    await txDone(tx);
    return record;
  }

  /** Stage 15: every stored tournament run. A damaged row is skipped and reported by id. */
  async listTournamentRuns(): Promise<{ runs: AnyTournamentRun[]; damaged: string[] }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = (await req(
      tx.objectStore("projections").getAll(IDBKeyRange.bound([TOURNAMENT_OWNER, TOURNAMENT_RUNS_SCOPE, ""], [TOURNAMENT_OWNER, TOURNAMENT_RUNS_SCOPE, "\uffff"])),
    )) as { key: string; payload: string; sha256: string }[];
    await txDone(tx);
    const runs: AnyTournamentRun[] = [];
    const damaged: string[] = [];
    for (const row of rows) {
      try {
        if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("hash");
        const run = AnyTournamentRunSchema.parse(JSON.parse(row.payload));
        if (run.runId !== row.key) throw new Error("key");
        runs.push(run);
      } catch {
        damaged.push(row.key);
      }
    }
    return { runs, damaged };
  }

  /**
   * Writes a run only if the stored one still has `expectedResults` results; results are append-only. A run never
   * changes version or model (rollout step 5, ADR 038): a V1 run is written back as V1.
   */
  async saveTournamentRun(runRaw: AnyTournamentRun, expectedResults: number): Promise<AnyTournamentRun> {
    const run = AnyTournamentRunSchema.parse(runRaw);
    const payload = canonicalJson(run);
    const sha256 = await sha256Text(payload);
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const store = tx.objectStore("projections");
    const existing = (await req(store.get([TOURNAMENT_OWNER, TOURNAMENT_RUNS_SCOPE, run.runId]))) as { payload: string } | undefined;
    const stored = existing ? AnyTournamentRunSchema.parse(JSON.parse(existing.payload)) : null;
    const ok = stored
      ? stored.results.length === expectedResults && stored.competitionSha256 === run.competitionSha256 && stored.seed === run.seed &&
        sameTournamentRunModel(stored, run) &&
        canonicalJson(stored.results) === canonicalJson(run.results.slice(0, expectedResults))
      : expectedResults === 0;
    if (!ok) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected abort */ }
      throw new Error("TOURNAMENT_RUN_STALE");
    }
    store.put({ saveId: TOURNAMENT_OWNER, scope: TOURNAMENT_RUNS_SCOPE, key: run.runId, payload, sha256 });
    await txDone(tx);
    return run;
  }

  async deleteTournamentRun(runId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    tx.objectStore("projections").delete([TOURNAMENT_OWNER, TOURNAMENT_RUNS_SCOPE, runId]);
    await txDone(tx);
  }

  /** Stage 14: every stored rain or player-review exhibition. A damaged row is skipped and reported by game id. */
  async listRainMatches(): Promise<{ records: AnyExhibitionRulesRecord[]; damaged: string[] }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = (await req(
      tx.objectStore("projections").getAll(IDBKeyRange.bound([RAIN_OWNER, RAIN_MATCHES_SCOPE, ""], [RAIN_OWNER, RAIN_MATCHES_SCOPE, "\uffff"])),
    )) as { key: string; payload: string; sha256: string }[];
    await txDone(tx);
    const records: AnyExhibitionRulesRecord[] = [];
    const damaged: string[] = [];
    for (const row of rows) {
      try {
        if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("hash");
        const record = AnyExhibitionRulesRecordSchema.parse(JSON.parse(row.payload));
        if (record.gameId !== row.key) throw new Error("key");
        records.push(record);
      } catch {
        damaged.push(row.key);
      }
    }
    return { records, damaged };
  }

  /**
   * Writes a rain match record only if the stored one still has `expectedCommands` commands and the same setup:
   * commands are append-only, so a stale tab cannot overwrite newer play. The version and model are part of the setup
   * (rollout step 5, slice 2; one-day V3, ADR 047): a record is never rewritten on another version or model.
   */
  async saveRainMatch(recordRaw: AnyExhibitionRulesRecord, expectedCommands: number): Promise<AnyExhibitionRulesRecord> {
    const record = AnyExhibitionRulesRecordSchema.parse(recordRaw);
    const payload = canonicalJson(record);
    const sha256 = await sha256Text(payload);
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const store = tx.objectStore("projections");
    const existing = (await req(store.get([RAIN_OWNER, RAIN_MATCHES_SCOPE, record.gameId]))) as { payload: string } | undefined;
    const stored = existing ? AnyExhibitionRulesRecordSchema.parse(JSON.parse(existing.payload)) : null;
    const setupOf = (a: AnyExhibitionRulesRecord) =>
      canonicalJson([a.schemaId, a.rulesId, a.matchId, a.seed, a.groundId, a.selectedTeams, a.schemaId === "LC_RAIN_MATCH_RECORD_V1" ? null : [a.rain, a.reviewRulesId],
        ...(a.schemaId === "LC_EXTRA_RULES_RECORD_V2" || a.schemaId === "LC_EXTRA_RULES_RECORD_V3" ? [[a.modelId, a.modelHash]] : [])]);
    const sameSetup = (a: AnyExhibitionRulesRecord) => setupOf(a) === setupOf(record);
    const ok = stored
      ? stored.commands.length === expectedCommands && sameSetup(stored) && canonicalJson(stored.commands) === canonicalJson(record.commands.slice(0, expectedCommands))
      : expectedCommands === 0;
    if (!ok) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected abort */ }
      throw new Error("RAIN_MATCH_STALE");
    }
    store.put({ saveId: RAIN_OWNER, scope: RAIN_MATCHES_SCOPE, key: record.gameId, payload, sha256 });
    await txDone(tx);
    return record;
  }

  async deleteRainMatch(gameId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    tx.objectStore("projections").delete([RAIN_OWNER, RAIN_MATCHES_SCOPE, gameId]);
    await txDone(tx);
  }

  /** Stage 15: every user-authored competition. A damaged row is skipped and reported by id. */
  async listUserCompetitions(): Promise<{ competitions: UserCompetition[]; damaged: string[] }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = (await req(
      tx.objectStore("projections").getAll(IDBKeyRange.bound([TOURNAMENT_OWNER, USER_COMPETITIONS_SCOPE, ""], [TOURNAMENT_OWNER, USER_COMPETITIONS_SCOPE, "\uffff"])),
    )) as { key: string; payload: string; sha256: string }[];
    await txDone(tx);
    const competitions: UserCompetition[] = [];
    const damaged: string[] = [];
    for (const row of rows) {
      try {
        if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("hash");
        const record = UserCompetitionRecordSchema.parse(JSON.parse(row.payload));
        if (record.competition.competitionId !== row.key) throw new Error("key");
        competitions.push(record.competition);
      } catch {
        damaged.push(row.key);
      }
    }
    return { competitions, damaged };
  }

  /** Adds a user-authored competition. It never replaces one: a competition that runs refer to must not change. */
  async addUserCompetition(competitionRaw: UserCompetition): Promise<UserCompetition> {
    const record = UserCompetitionRecordSchema.parse({ schemaId: USER_COMPETITION_SCHEMA_ID, competition: competitionRaw });
    const payload = canonicalJson(record);
    const sha256 = await sha256Text(payload);
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const store = tx.objectStore("projections");
    const key = record.competition.competitionId;
    const existing = await req(store.get([TOURNAMENT_OWNER, USER_COMPETITIONS_SCOPE, key]));
    if (existing) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected abort */ }
      throw new Error("USER_COMPETITION_EXISTS");
    }
    store.put({ saveId: TOURNAMENT_OWNER, scope: USER_COMPETITIONS_SCOPE, key, payload, sha256 });
    await txDone(tx);
    return record.competition;
  }

  /** Removes a user-authored competition, refusing while any stored tournament run plays it. */
  async deleteUserCompetition(competitionId: string): Promise<void> {
    const { runs } = await this.listTournamentRuns();
    if (runs.some((r) => r.competitionId === competitionId)) throw new Error("USER_COMPETITION_IN_USE");
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    tx.objectStore("projections").delete([TOURNAMENT_OWNER, USER_COMPETITIONS_SCOPE, competitionId]);
    await txDone(tx);
  }

  /** Stage 15 tours (owner decision A1a). A damaged row is skipped and reported by id. */
  async listUserTours(): Promise<{ tours: UserTour[]; damaged: string[] }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = (await req(
      tx.objectStore("projections").getAll(IDBKeyRange.bound([TOURNAMENT_OWNER, USER_TOURS_SCOPE, ""], [TOURNAMENT_OWNER, USER_TOURS_SCOPE, "\uffff"])),
    )) as { key: string; payload: string; sha256: string }[];
    await txDone(tx);
    const tours: UserTour[] = [];
    const damaged: string[] = [];
    for (const row of rows) {
      try {
        if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("hash");
        const record = UserTourRecordSchema.parse(JSON.parse(row.payload));
        if (record.tour.tourId !== row.key) throw new Error("key");
        tours.push(record.tour);
      } catch {
        damaged.push(row.key);
      }
    }
    return { tours, damaged };
  }

  /** Adds a tour. It never replaces one: a tour that runs refer to must not change. */
  async addUserTour(tourRaw: UserTour): Promise<UserTour> {
    const record = UserTourRecordSchema.parse({ schemaId: USER_TOUR_SCHEMA_ID, tour: tourRaw });
    const payload = canonicalJson(record);
    const sha256 = await sha256Text(payload);
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const store = tx.objectStore("projections");
    const key = record.tour.tourId;
    if (await req(store.get([TOURNAMENT_OWNER, USER_TOURS_SCOPE, key]))) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected abort */ }
      throw new Error("USER_TOUR_EXISTS");
    }
    store.put({ saveId: TOURNAMENT_OWNER, scope: USER_TOURS_SCOPE, key, payload, sha256 });
    await txDone(tx);
    return record.tour;
  }

  /** Removes a tour, refusing while any stored tournament run plays it. */
  async deleteUserTour(tourId: string): Promise<void> {
    const { runs } = await this.listTournamentRuns();
    if (runs.some((r) => r.competitionId === tourId)) throw new Error("USER_TOUR_IN_USE");
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    tx.objectStore("projections").delete([TOURNAMENT_OWNER, USER_TOURS_SCOPE, tourId]);
    await txDone(tx);
  }

  /** Stage 15 tournament auctions (owner decision B2b), keyed by run id. A damaged row is skipped and reported. */
  async listTournamentAuctions(): Promise<{ auctions: TournamentAuctionRecord[]; damaged: string[] }> {
    const db = await this.open();
    const tx = db.transaction("projections", "readonly");
    const rows = (await req(
      tx.objectStore("projections").getAll(IDBKeyRange.bound([TOURNAMENT_OWNER, TOURNAMENT_AUCTIONS_SCOPE, ""], [TOURNAMENT_OWNER, TOURNAMENT_AUCTIONS_SCOPE, "\uffff"])),
    )) as { key: string; payload: string; sha256: string }[];
    await txDone(tx);
    const auctions: TournamentAuctionRecord[] = [];
    const damaged: string[] = [];
    for (const row of rows) {
      try {
        if ((await sha256Text(row.payload)) !== row.sha256) throw new Error("hash");
        const record = TournamentAuctionRecordSchema.parse(JSON.parse(row.payload));
        if (record.runId !== row.key) throw new Error("key");
        auctions.push(record);
      } catch {
        damaged.push(row.key);
      }
    }
    return { auctions, damaged };
  }

  /**
   * Stores a finished auction and the run that plays with its squads, together: the run is never stored without its
   * auction. Neither may replace an existing row.
   */
  async addAuctionedTournamentRun(auctionRaw: TournamentAuctionRecord, runRaw: AnyTournamentRun): Promise<void> {
    const auction = TournamentAuctionRecordSchema.parse(auctionRaw);
    const run = AnyTournamentRunSchema.parse(runRaw);
    if (auction.runId !== run.runId || auction.competitionId !== run.competitionId || run.results.length !== 0) throw new Error("TOURNAMENT_AUCTION_RUN_MISMATCH");
    const auctionPayload = canonicalJson(auction);
    const runPayload = canonicalJson(run);
    const [auctionSha, runSha] = [await sha256Text(auctionPayload), await sha256Text(runPayload)];
    const db = await this.open();
    const tx = db.transaction("projections", "readwrite");
    const store = tx.objectStore("projections");
    const existing = [
      await req(store.get([TOURNAMENT_OWNER, TOURNAMENT_AUCTIONS_SCOPE, auction.runId])),
      await req(store.get([TOURNAMENT_OWNER, TOURNAMENT_RUNS_SCOPE, run.runId])),
    ];
    if (existing.some(Boolean)) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected abort */ }
      throw new Error("TOURNAMENT_RUN_STALE");
    }
    store.put({ saveId: TOURNAMENT_OWNER, scope: TOURNAMENT_AUCTIONS_SCOPE, key: auction.runId, payload: auctionPayload, sha256: auctionSha });
    store.put({ saveId: TOURNAMENT_OWNER, scope: TOURNAMENT_RUNS_SCOPE, key: run.runId, payload: runPayload, sha256: runSha });
    await txDone(tx);
  }

  async activeSaveId(): Promise<string | null> {
    const db = await this.open();
    const tx = db.transaction("settings", "readonly");
    const row = (await req(
      tx.objectStore("settings").get(settingKey("activeSaveId")),
    )) as SettingRecord | undefined;
    await txDone(tx);
    return typeof row?.value === "string" ? row.value : null;
  }

  async setActiveSaveId(saveId: string | null): Promise<void> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    if (saveId === null) store.delete(settingKey("activeSaveId"));
    else
      store.put({
        key: settingKey("activeSaveId"),
        value: saveId,
      } satisfies SettingRecord);
    await txDone(tx);
  }

  async acquireLease(
    saveId: string,
    ownerId: string,
    now: number,
  ): Promise<boolean> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    const key = leaseKey(saveId);
    const current = (await req(store.get(key))) as LeaseRecord | undefined;
    if (current && current.ownerId !== ownerId && current.expiresAt > now) {
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected abort */
      }
      return false;
    }
    store.put({
      key,
      saveId,
      ownerId,
      expiresAt: now + WRITER_LEASE_MS,
    } satisfies LeaseRecord);
    await txDone(tx);
    return true;
  }

  async renewLease(
    saveId: string,
    ownerId: string,
    now: number,
  ): Promise<boolean> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    const key = leaseKey(saveId);
    const current = (await req(store.get(key))) as LeaseRecord | undefined;
    if (!current || current.ownerId !== ownerId || current.expiresAt <= now) {
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected abort */
      }
      return false;
    }
    store.put({ ...current, expiresAt: now + WRITER_LEASE_MS });
    await txDone(tx);
    return true;
  }

  async releaseLease(saveId: string, ownerId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction("settings", "readwrite");
    const store = tx.objectStore("settings");
    const key = leaseKey(saveId);
    const current = (await req(store.get(key))) as LeaseRecord | undefined;
    if (current?.ownerId === ownerId) store.delete(key);
    await txDone(tx);
  }

  async loadDelegationJournal(saveId: string): Promise<DelegationJournal> {
    const db = await this.open();
    const tx = db.transaction(["games", "settings"], "readonly");
    const game = await req(tx.objectStore("games").get(saveId)) as GameRecord | undefined;
    const row = await req(tx.objectStore("settings").get(delegationKey(saveId))) as SettingRecord | undefined;
    await txDone(tx);
    if (!game) throw new Error("SAVE_NOT_FOUND");
    if (game.schemaVersion === DELEGATION_SAVE_SCHEMA_VERSION && !row) throw new Error("DELEGATION_ACTIVE_MISSING");
    const journal = row ? await readDelegationRecord(row.value, saveId) : { version: "LC_DELEGATION_JOURNAL_V1" as const, changes: [] };
    if (journal.changes.some(change => change.matchRevision > game.revision)) throw new Error("DELEGATION_AHEAD_OF_SAVE");
    return journal;
  }

  async appendDelegation(saveId: string, ownerId: string, now: number, input: unknown): Promise<DelegationJournal> {
    const previous = await this.loadDelegationJournal(saveId);
    const expectedRecord = previous.changes.length ? await delegationRecord(saveId, previous) : null;
    const journal = appendDelegationChange(previous, input);
    const nextRecord = await delegationRecord(saveId, journal);
    const db = await this.open();
    const tx = db.transaction(["games", "snapshots", "settings"], "readwrite");
    try {
      const settings = tx.objectStore("settings");
      const game = await req(tx.objectStore("games").get(saveId)) as GameRecord | undefined;
      const lease = await req(settings.get(leaseKey(saveId))) as LeaseRecord | undefined;
      const row = await req(settings.get(delegationKey(saveId))) as SettingRecord | undefined;
      if (!game) throw new Error("SAVE_NOT_FOUND");
      if (!lease || lease.ownerId !== ownerId || lease.expiresAt <= now) throw new Error("SAVE_READ_ONLY");
      const baseSchemaVersion = baseSaveSchema(game);
      if (canonicalJson(row?.value ?? null) !== canonicalJson(expectedRecord)) throw new Error("DELEGATION_STALE_REVISION");
      if (journal.changes.at(-1)?.matchRevision !== game.revision) throw new Error("DELEGATION_STALE_MATCH");
      const snapshots = tx.objectStore("snapshots");
      const snapshot = await req(snapshots.get([saveId, game.checkpointGeneration])) as SnapshotRecord | undefined;
      if (!snapshot || snapshot.checkpointSerial !== game.checkpointSerial) throw new Error("DELEGATION_CHECKPOINT_MISSING");
      settings.put({ key: delegationKey(saveId), value: nextRecord } satisfies SettingRecord);
      settings.put({ key: delegationCheckpointKey(saveId, snapshot.generation), value: { checkpointSerial: snapshot.checkpointSerial, record: nextRecord } } satisfies SettingRecord);
      snapshots.put({ ...snapshot, delegationTracked: true } satisfies SnapshotRecord);
      tx.objectStore("games").put({ ...game, schemaVersion: DELEGATION_SAVE_SCHEMA_VERSION, baseSchemaVersion } satisfies GameRecord);
      await txDone(tx);
      return journal;
    } catch (error) {
      try { tx.abort(); } catch { /* transaction already closed */ }
      throw error;
    }
  }

  /**
   * Stores a grown directive journal for a save that already has one (a side's new standing orders). The writer lease
   * must be held; the journal may not run ahead of the save's revision and must extend the stored one.
   */
  async saveDirectiveJournal(saveId: string, ownerId: string, now: number, input: DirectiveJournal): Promise<DirectiveJournal> {
    const journal = replayDirectiveJournal(input);
    const db = await this.open();
    const tx = db.transaction(["games", "settings"], "readwrite");
    const settings = tx.objectStore("settings");
    const game = await req(tx.objectStore("games").get(saveId)) as GameRecord | undefined;
    const lease = await req(settings.get(leaseKey(saveId))) as LeaseRecord | undefined;
    const stored = await req(settings.get(directiveKey(saveId))) as SettingRecord | undefined;
    let problem: string | null = null;
    if (!lease || lease.ownerId !== ownerId || lease.expiresAt <= now) problem = "SAVE_READ_ONLY: writer lease is not held";
    else if (!game) problem = "SAVE_NOT_FOUND";
    else if (!stored) problem = "DIRECTIVE_JOURNAL_NOT_ON_SAVE";
    else if (journal.entries.some(entry => entry.matchRevision > game.revision)) problem = "DIRECTIVE_JOURNAL_AHEAD_OF_SAVE";
    else {
      try {
        const prefix = directiveJournalAtRevision(stored.value, game.revision);
        // ADR 049: a journal may become V2 (LC_DIRECTIVE_JOURNAL_V2) but never go back to V1.
        if (prefix.version === "LC_DIRECTIVE_JOURNAL_V2" && journal.version !== "LC_DIRECTIVE_JOURNAL_V2") problem = "DIRECTIVE_JOURNAL_VERSION_DOWNGRADE";
        else if (!directiveJournalExtends(journal, prefix)) problem = "DIRECTIVE_JOURNAL_NOT_APPEND_ONLY";
      } catch { problem = "DIRECTIVE_JOURNAL_DAMAGED"; }
    }
    if (problem) {
      tx.abort();
      try { await txDone(tx); } catch { /* expected */ }
      throw new Error(problem);
    }
    settings.put({ key: directiveKey(saveId), value: journal } satisfies SettingRecord);
    await txDone(tx);
    return journal;
  }

  async historyCommands(
    saveId: string,
    maxRevision = Number.MAX_SAFE_INTEGER,
  ): Promise<DurableCommand[]> {
    const db = await this.open();
    const tx = db.transaction("commands", "readonly");
    const rows = (await req(
      tx.objectStore("commands").index("saveId").getAll(saveId),
    )) as CommandRecord[];
    await txDone(tx);
    return rows
      .filter((row) => row.committedRevision <= maxRevision)
      .sort(
        (a, b) =>
          a.committedRevision - b.committedRevision ||
          a.commandId.localeCompare(b.commandId),
      )
      .map(
        ({ commandId, requestCanonical, responseJson, committedRevision }) => ({
          commandId,
          requestCanonical,
          responseJson,
          committedRevision,
        }),
      );
  }

  /** How many events the save holds, from its game record (0 when there is none). */
  private async storedEventCount(saveId: string): Promise<number> {
    const db = await this.open();
    const tx = db.transaction("games", "readonly");
    const row = (await req(tx.objectStore("games").get(saveId))) as GameRecord | undefined;
    await txDone(tx);
    return row?.eventCount ?? 0;
  }

  async command(
    saveId: string,
    commandId: string,
  ): Promise<DurableCommand | null> {
    const db = await this.open();
    const tx = db.transaction("commands", "readonly");
    const row = (await req(
      tx.objectStore("commands").get([saveId, commandId]),
    )) as CommandRecord | undefined;
    await txDone(tx);
    if (!row) return null;
    return {
      commandId: row.commandId,
      requestCanonical: row.requestCanonical,
      responseJson: row.responseJson,
      committedRevision: row.committedRevision,
    };
  }

  async commit(input: DurableCommit): Promise<SaveSummary> {
    const db = await this.open();
    const now = input.now;
    const delegation = input.delegationJournal ? replayDelegationJournal(input.delegationJournal) : null;
    if (delegation?.changes.some(change => change.matchRevision > input.revision)) throw new Error("DELEGATION_AHEAD_OF_SAVE");
    const directives = input.directiveJournal ? replayDirectiveJournal(input.directiveJournal) : null;
    if (directives?.entries.some(entry => entry.matchRevision > input.revision)) throw new Error("DIRECTIVE_JOURNAL_AHEAD_OF_SAVE");
    const existingJournal = input.expectedRevision !== null ? await this.loadDelegationJournal(input.saveId) : null;
    const expectedDelegation = existingJournal?.changes.length ? await delegationRecord(input.saveId, existingJournal) : null;
    const suppliedDelegation = delegation?.changes.length ? await delegationRecord(input.saveId, delegation) : null;
    const payload = canonicalJson(input.session);
    const snapshotHash = await sha256Text(payload);
    const worldCopy = input.worldCopy ? await validateStoredWorldCopy(input.worldCopy) : null;
    const worldCopyPayload = worldCopy ? canonicalJson(worldCopy) : null;
    const suppliedCopyHash = worldCopyPayload ? await sha256Text(worldCopyPayload) : null;
    const rosterPack = input.rosterPack ? StagedRosterPackSchema.parse(input.rosterPack) : null;
    if (rosterPack && worldCopy) throw new Error("SAVE_WORLD_TYPE_CONFLICT");
    if (ROSTER_SAVE_SETUP_VERSIONS.includes(String(objectRecord(objectRecord(input.session).setup).setupVersion)) && !rosterPack) throw new Error("SAVE_ROSTER_REQUIRED");
    const rosterPayload = rosterPack ? canonicalJson(rosterPack) : null;
    const suppliedRosterHash = rosterPayload ? await sha256Text(rosterPayload) : null;
    if (rosterPack) {
      const setup = objectRecord(objectRecord(input.session).setup);
      if (!ROSTER_SAVE_SETUP_VERSIONS.includes(String(setup.setupVersion)) || setup.rosterPackHash !== suppliedRosterHash ||
          objectRecord(setup.versions).worldHash !== await sha256Text(canonicalJson(rosterPack.world))) throw new Error("SAVE_ROSTER_SESSION_MISMATCH");
    }
    // Only events after the ones already stored are written (below), so only they are serialised and hashed. Hashing
    // every event of the match on every commit made each commit's cost grow with the match
    // (docs/pavilion/RED_BALL_FINISH_OVER_FIREFOX.md). The stored count is read first, because hashing cannot wait
    // inside the write transaction; the transaction checks it has not gone down since.
    const storedEventCount = await this.storedEventCount(input.saveId);
    const eventRows = await eventRowsAfter(input.saveId, input.events, storedEventCount);
    const tx = db.transaction(
      ["games", "snapshots", "events", "commands", "settings", "projections", "worldPacks"],
      "readwrite",
    );
    const games = tx.objectStore("games"),
      snapshots = tx.objectStore("snapshots"),
      events = tx.objectStore("events"),
      commands = tx.objectStore("commands"),
      settings = tx.objectStore("settings");
    const existing = (await req(games.get(input.saveId))) as
      | GameRecord
      | undefined;
    let existingBase: BaseSaveSchema | null = null;
    try { if (existing) existingBase = baseSaveSchema(existing); }
    catch (error) { tx.abort(); throw error; }
    if (existing && suppliedCopyHash && suppliedCopyHash !== existing.worldCopySha256) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_WORLD_COPY_IMMUTABLE");
    }
    if (existingBase === PRESENTATION_SAVE_SCHEMA_VERSION && !existing?.worldCopySha256) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_WORLD_COPY_MISSING");
    }
    if (existingBase === PRESENTATION_SAVE_SCHEMA_VERSION && !suppliedCopyHash) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_WORLD_COPY_REQUIRED");
    }
    if (existing && existingBase !== PRESENTATION_SAVE_SCHEMA_VERSION && existing.worldCopySha256) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_WORLD_COPY_VERSION_MISMATCH");
    }
    if (existing && suppliedRosterHash && (existingBase !== ROSTER_SAVE_SCHEMA_VERSION || existing.rosterPackSha256 !== suppliedRosterHash)) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_ROSTER_IMMUTABLE");
    }
    if (existingBase === ROSTER_SAVE_SCHEMA_VERSION && (!existing?.rosterPackSha256 || !suppliedRosterHash)) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_ROSTER_REQUIRED");
    }
    if (existing && existingBase !== ROSTER_SAVE_SCHEMA_VERSION && existing.rosterPackSha256) {
      tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_ROSTER_VERSION_MISMATCH");
    }
    const lease = (await req(settings.get(leaseKey(input.saveId)))) as
      | LeaseRecord
      | undefined;
    if (!lease || lease.ownerId !== input.ownerId || lease.expiresAt <= now) {
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected */
      }
      throw new Error("SAVE_READ_ONLY: writer lease is not held");
    }
    const durableRevision = existing?.revision ?? 0;
    if (input.expectedRevision === null && existing) {
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected */
      }
      throw new Error(
        `SAVE_ALREADY_EXISTS: ${input.saveId} already holds revision ${durableRevision}; refusing to replace it`,
      );
    }
    if (
      input.expectedRevision !== null &&
      durableRevision !== input.expectedRevision
    ) {
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected */
      }
      throw new Error(
        `SAVE_STALE_REVISION: expected ${input.expectedRevision}, durable ${durableRevision}`,
      );
    }
    const initialHistory = input.historyCommands ?? [];
    if ((initialHistory.length || delegation) && existing) {
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected */
      }
      throw new Error("SAVE_HISTORY_ONLY_ALLOWED_ON_NEW_SAVE");
    }
    const historyIds = new Set<string>();
    for (const historical of initialHistory) {
      if (
        historyIds.has(historical.commandId) ||
        (input.command && historical.commandId === input.command.commandId)
      ) {
        tx.abort();
        try {
          await txDone(tx);
        } catch {
          /* expected */
        }
        throw new Error("SAVE_DUPLICATE_HISTORY_COMMAND");
      }
      historyIds.add(historical.commandId);
    }
    if (input.command) {
      const prior = (await req(
        commands.get([input.saveId, input.command.commandId]),
      )) as CommandRecord | undefined;
      if (prior) {
        if (prior.requestCanonical !== input.command.requestCanonical) {
          tx.abort();
          try {
            await txDone(tx);
          } catch {
            /* expected */
          }
          throw new Error("SAVE_DUPLICATE_COMMAND_CONFLICT");
        }
        tx.abort();
        try {
          await txDone(tx);
        } catch {
          /* expected */
        }
        throw new Error("SAVE_DUPLICATE_COMMAND_ALREADY_COMMITTED");
      }
    }
    if (directives) {
      const stored = existing ? await req(settings.get(directiveKey(input.saveId))) as SettingRecord | undefined : undefined;
      let problem: string | null = null;
      if (existing && !stored) problem = "DIRECTIVE_JOURNAL_NOT_ON_SAVE";
      else if (stored) {
        try {
          if (!directiveJournalExtends(directives, directiveJournalAtRevision(stored.value, durableRevision))) problem = "DIRECTIVE_JOURNAL_NOT_APPEND_ONLY";
        } catch { problem = "DIRECTIVE_JOURNAL_DAMAGED"; }
      }
      if (problem) {
        tx.abort();
        try { await txDone(tx); } catch { /* expected */ }
        throw new Error(problem);
      }
      settings.put({ key: directiveKey(input.saveId), value: directives } satisfies SettingRecord);
    }
    const activeDelegation = existing ? await req(settings.get(delegationKey(input.saveId))) as SettingRecord | undefined : undefined;
    if (canonicalJson(activeDelegation?.value ?? null) !== canonicalJson(expectedDelegation)) {
      tx.abort();
      throw new Error("DELEGATION_STALE_REVISION");
    }
    if (existing?.schemaVersion === DELEGATION_SAVE_SCHEMA_VERSION && !expectedDelegation) { tx.abort(); throw new Error("DELEGATION_ACTIVE_MISSING"); }
    const checkpointJournal = delegation ?? existingJournal;
    const checkpointRecord = suppliedDelegation ?? expectedDelegation;
    if (checkpointJournal?.changes.some(change => change.matchRevision > input.revision)) {
      tx.abort();
      throw new Error("DELEGATION_AHEAD_OF_SAVE");
    }
    const serial = (existing?.checkpointSerial ?? -1) + 1;
    const generation = serial % 3;
    const createdAt = input.updatedAt;
    snapshots.put({
      saveId: input.saveId,
      generation,
      checkpointSerial: serial,
      revision: input.revision,
      payload,
      sha256: snapshotHash,
      createdAt,
      ...(checkpointJournal?.changes.length ? { delegationTracked: true } : {}),
    } satisfies SnapshotRecord);
    if (checkpointJournal?.changes.length) {
      settings.put({ key: delegationCheckpointKey(input.saveId, generation), value: { checkpointSerial: serial, record: checkpointRecord } } satisfies SettingRecord);
    } else settings.delete(delegationCheckpointKey(input.saveId, generation));
    const priorEventCount = existing?.eventCount ?? 0;
    if (priorEventCount < storedEventCount) {
      // Another writer replaced the save between the count and this transaction; nothing has been written.
      tx.abort();
      try {
        await txDone(tx);
      } catch {
        /* expected */
      }
      throw new Error(`SAVE_STALE_REVISION: stored events went from ${storedEventCount} to ${priorEventCount}`);
    }
    for (const row of eventRows)
      if (row.sequence > priorEventCount) events.put(row);
    for (const historical of initialHistory)
      commands.put({
        saveId: input.saveId,
        ...historical,
      } satisfies CommandRecord);
    if (input.command)
      commands.put({
        saveId: input.saveId,
        ...input.command,
      } satisfies CommandRecord);
    if (suppliedDelegation) settings.put({ key: delegationKey(input.saveId), value: suppliedDelegation } satisfies SettingRecord);
    const summary: SaveSummary = {
      saveId: input.saveId,
      kind: input.kind,
      title: input.title,
      matchGameId: input.metadata.matchGameId,
      matchId: input.metadata.matchId,
      teams: input.metadata.teams,
      ground: input.metadata.ground,
      phase: input.metadata.phase,
      revision: input.revision,
      eventCount: input.events.length,
      lastEventHash: input.events.length
        ? String(input.events[input.events.length - 1]!.eventHash ?? "")
        : "",
      updatedAt: createdAt,
      completed: input.metadata.completed,
    };
    const copyHash = existing?.worldCopySha256 ?? suppliedCopyHash;
    if (worldCopyPayload && suppliedCopyHash) {
      const packs = tx.objectStore("worldPacks");
      const previous = await req(packs.get(suppliedCopyHash)) as { hash: string; payload: string } | undefined;
      if (!previous && existing) { tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_WORLD_COPY_MISSING"); }
      if (previous && previous.payload !== worldCopyPayload) { tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_WORLD_COPY_CONFLICT"); }
      if (!previous) packs.add({ hash: suppliedCopyHash, payload: worldCopyPayload });
    }
    if (rosterPayload && suppliedRosterHash) {
      const packs = tx.objectStore("worldPacks");
      const previous = await req(packs.get(suppliedRosterHash)) as { hash: string; payload: string } | undefined;
      if (!previous && existing) { tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_ROSTER_MISSING"); }
      if (previous && previous.payload !== rosterPayload) { tx.abort(); try { await txDone(tx); } catch { /* expected abort */ } throw new Error("SAVE_ROSTER_CONFLICT"); }
      if (!previous) packs.add({ hash: suppliedRosterHash, payload: rosterPayload });
    }
    games.put({
      ...summary,
      schemaVersion: checkpointJournal?.changes.length ? DELEGATION_SAVE_SCHEMA_VERSION : suppliedRosterHash ? ROSTER_SAVE_SCHEMA_VERSION : copyHash ? PRESENTATION_SAVE_SCHEMA_VERSION : SAVE_SCHEMA_VERSION,
      ...(checkpointJournal?.changes.length ? { baseSchemaVersion: suppliedRosterHash ? ROSTER_SAVE_SCHEMA_VERSION : copyHash ? PRESENTATION_SAVE_SCHEMA_VERSION : SAVE_SCHEMA_VERSION } : {}),
      ...(suppliedRosterHash ? { rosterPackSha256: suppliedRosterHash } : {}),
      ...(copyHash ? { worldCopySha256: copyHash } : {}),
      checkpointSerial: serial,
      checkpointGeneration: generation,
    } satisfies GameRecord);
    if (input.setActive !== false)
      settings.put({
        key: settingKey("activeSaveId"),
        value: input.saveId,
      } satisfies SettingRecord);
    settings.put({
      ...lease,
      expiresAt: now + WRITER_LEASE_MS,
    } satisfies LeaseRecord);
    if (input.testAbortAfterWrites) {
      const done = txDone(tx);
      tx.abort();
      try {
        await done;
      } catch {
        /* injected abort is expected */
      }
      throw new Error("SAVE_INJECTED_ABORT");
    }
    await txDone(tx);
    return summary;
  }

  async cloneSave(
    sourceSaveId: string,
    targetSaveId: string,
    kind: SaveKind,
    title: string,
    ownerId: string,
    now: number,
    updatedAt: string,
  ): Promise<SaveSummary> {
    const loaded = await this.load(sourceSaveId);
    if (!loaded) throw new Error("SAVE_NOT_FOUND");
    const acquired = await this.acquireLease(targetSaveId, ownerId, now);
    if (!acquired) throw new Error("SAVE_READ_ONLY: target slot is locked");
    const session = objectRecord(loaded.session);
    const setup = objectRecord(session.setup);
    const core = objectRecord(session.core);
    const teams = Array.isArray(setup.teams)
      ? setup.teams.map(objectRecord)
      : [];
    const ground = objectRecord(setup.ground);
    const eventValue = session.events;
    const eventRows = Array.isArray(eventValue)
      ? eventValue.filter(
          (event): event is { sequence: number; [key: string]: unknown } =>
            objectRecord(event).sequence !== undefined &&
            typeof objectRecord(event).sequence === "number",
        )
      : [];
    const historyCommands = await this.historyCommands(
      sourceSaveId,
      Number(session.revision ?? 0),
    );
    const delegationJournal = loaded.delegationJournal;
    return this.commit({
      saveId: targetSaveId,
      kind,
      title,
      expectedRevision: null,
      session,
      revision: Number(session.revision ?? 0),
      events: eventRows,
      command: null,
      historyCommands,
      ...(delegationJournal?.changes.length ? { delegationJournal } : {}),
      ...(loaded.directiveJournal ? { directiveJournal: loaded.directiveJournal } : {}),
      worldCopy: loaded.worldCopy ?? null,
      rosterPack: loaded.rosterPack ?? null,
      setActive: false,
      ownerId,
      now,
      updatedAt,
      metadata: {
        matchGameId: String(setup?.gameId ?? loaded.summary.matchGameId),
        matchId: String(setup?.matchId ?? loaded.summary.matchId),
        teams: [
          loaded.worldCopy ? loaded.summary.teams[0] : String(teams[0]?.name ?? loaded.summary.teams[0]),
          loaded.worldCopy ? loaded.summary.teams[1] : String(teams[1]?.name ?? loaded.summary.teams[1]),
        ],
        ground: loaded.worldCopy ? loaded.summary.ground : String(ground.name ?? loaded.summary.ground),
        phase: String(core.phase ?? loaded.summary.phase),
        completed: core.phase === "COMPLETE",
      },
    });
  }

  async load(saveId: string): Promise<LoadResult | null> {
    const db = await this.open();
    const tx = db.transaction(["games", "snapshots", "worldPacks", "settings"], "readonly");
    const game = (await req(tx.objectStore("games").get(saveId))) as
      | GameRecord
      | undefined;
    if (!game) {
      await txDone(tx);
      return null;
    }
    let base: BaseSaveSchema;
    try { base = baseSaveSchema(game); }
    catch { await txDone(tx); throw new Error(`SAVE_SCHEMA_UNSUPPORTED: ${String(game.schemaVersion)}`); }
    if (base !== PRESENTATION_SAVE_SCHEMA_VERSION && game.worldCopySha256) { await txDone(tx); throw new Error("SAVE_WORLD_COPY_VERSION_MISMATCH"); }
    const rows = (await req(
      tx.objectStore("snapshots").index("saveId").getAll(saveId),
    )) as SnapshotRecord[];
    const delegationRows = await Promise.all([0, 1, 2].map(generation => req(tx.objectStore("settings").get(delegationCheckpointKey(saveId, generation))))) as (SettingRecord | undefined)[];
    const activeDelegation = await req(tx.objectStore("settings").get(delegationKey(saveId))) as SettingRecord | undefined;
    const directiveRow = await req(tx.objectStore("settings").get(directiveKey(saveId))) as SettingRecord | undefined;
    const rosterRow = base === ROSTER_SAVE_SCHEMA_VERSION && game.rosterPackSha256
      ? await req(tx.objectStore("worldPacks").get(game.rosterPackSha256)) as { hash: string; payload: string } | undefined : undefined;
    const worldRow = base === PRESENTATION_SAVE_SCHEMA_VERSION && game.worldCopySha256
      ? await req(tx.objectStore("worldPacks").get(game.worldCopySha256)) as { hash: string; payload: string } | undefined : undefined;
    await txDone(tx);
    let activeJournal: DelegationJournal | null = null;
    let activeJournalDamaged = false;
    if (game.schemaVersion === DELEGATION_SAVE_SCHEMA_VERSION) {
      try {
        if (!activeDelegation) throw new Error("DELEGATION_ACTIVE_MISSING");
        activeJournal = await readDelegationRecord(activeDelegation.value, saveId);
      } catch { activeJournalDamaged = true; }
    }
    let rosterPack: StagedRosterPack | null = null;
    if (base === ROSTER_SAVE_SCHEMA_VERSION) {
      if (!rosterRow || !game.rosterPackSha256 || await sha256Text(rosterRow.payload) !== game.rosterPackSha256) throw new Error("SAVE_ROSTER_MISSING_OR_DAMAGED");
      rosterPack = StagedRosterPackSchema.parse(JSON.parse(rosterRow.payload));
    } else if (game.rosterPackSha256) throw new Error("SAVE_ROSTER_VERSION_MISMATCH");
    let worldCopy: NewGameWorldCopy | null = null;
    if (base === PRESENTATION_SAVE_SCHEMA_VERSION) {
      if (!worldRow || !game.worldCopySha256 || await sha256Text(worldRow.payload) !== game.worldCopySha256) throw new Error("SAVE_WORLD_COPY_MISSING_OR_DAMAGED");
      worldCopy = await validateStoredWorldCopy(JSON.parse(worldRow.payload));
    }
    const rosterWorldHash = rosterPack ? await sha256Text(canonicalJson(rosterPack.world)) : null;
    const ordered = rows.sort(
      (a, b) => b.checkpointSerial - a.checkpointSerial,
    );
    for (const row of ordered) {
      if ((await sha256Text(row.payload)) !== row.sha256) continue;
      try {
        const session = JSON.parse(row.payload);
        const setup = objectRecord(objectRecord(session).setup);
        if (rosterPack && (!ROSTER_SAVE_SETUP_VERSIONS.includes(String(setup.setupVersion)) || setup.rosterPackHash !== game.rosterPackSha256 || objectRecord(setup.versions).worldHash !== rosterWorldHash)) continue;
        if (!rosterPack && ROSTER_SAVE_SETUP_VERSIONS.includes(String(setup.setupVersion))) continue;
        let delegationJournal: DelegationJournal | undefined;
        const checkpoint = delegationRows[row.generation]?.value as { checkpointSerial?: unknown; record?: unknown } | undefined;
        if (row.delegationTracked) {
          if (!checkpoint || checkpoint.checkpointSerial !== row.checkpointSerial) continue;
          delegationJournal = await readDelegationRecord(checkpoint.record, saveId);
          if (delegationJournal.changes.some(change => change.matchRevision > row.revision)) continue;
        } else if (checkpoint?.checkpointSerial === row.checkpointSerial) continue;
        // The directive journal only explains the match: a damaged one is left out rather than failing the load, and a
        // checkpoint older than the journal keeps only the entries up to its revision.
        let directiveJournal: DirectiveJournal | null = null;
        if (directiveRow) {
          try { directiveJournal = directiveJournalAtRevision(directiveRow.value, row.revision); } catch { directiveJournal = null; }
        }
        const recovered = row.checkpointSerial !== game.checkpointSerial || (game.schemaVersion === DELEGATION_SAVE_SCHEMA_VERSION &&
          (activeJournalDamaged || !delegationJournal || canonicalJson(activeJournal) !== canonicalJson(delegationJournal)));
        return {
          summary: recovered
            ? recoveredSummary(game, session, row)
            : summaryFromGame(game),
          session,
          recovered,
          recoveredFromGeneration: recovered ? row.generation : null,
          worldCopy,
          rosterPack,
          ...(delegationJournal ? { delegationJournal } : {}),
          ...(directiveJournal ? { directiveJournal } : {}),
        };
      } catch {
        /* try older generation */
      }
    }
    throw new Error("SAVE_CORRUPT: no valid checkpoint generation");
  }

  async delete(saveId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction(
      ["games", "snapshots", "events", "commands", "projections", "settings"],
      "readwrite",
    );
    tx.objectStore("games").delete(saveId);
    for (const storeName of ["snapshots", "events", "commands"] as const) {
      const store = tx.objectStore(storeName);
      const index = store.index("saveId");
      const range = IDBKeyRange.only(saveId);
      await new Promise<void>((resolve, reject) => {
        const cursor = index.openKeyCursor(range);
        cursor.onerror = () => reject(cursor.error);
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (!c) return resolve();
          store.delete(c.primaryKey);
          c.continue();
        };
      });
    }
    const active = (await req(
      tx.objectStore("settings").get(settingKey("activeSaveId")),
    )) as SettingRecord | undefined;
    if (active?.value === saveId)
      tx.objectStore("settings").delete(settingKey("activeSaveId"));
    tx.objectStore("settings").delete(leaseKey(saveId));
    tx.objectStore("settings").delete(delegationKey(saveId));
    tx.objectStore("settings").delete(directiveKey(saveId));
    for (const generation of [0, 1, 2]) tx.objectStore("settings").delete(delegationCheckpointKey(saveId, generation));
    await txDone(tx);
  }

  /** Test/recovery hook used only by browser verification to simulate damaged storage. */
  async corruptCurrentCheckpoint(saveId: string): Promise<void> {
    const db = await this.open();
    const tx = db.transaction(["games", "snapshots"], "readwrite");
    const game = (await req(tx.objectStore("games").get(saveId))) as
      | GameRecord
      | undefined;
    if (!game) throw new Error("SAVE_NOT_FOUND");
    const key: [string, number] = [saveId, game.checkpointGeneration];
    const row = (await req(
      tx.objectStore("snapshots").get(key),
    )) as SnapshotRecord;
    tx.objectStore("snapshots").put({ ...row, payload: `${row.payload} ` });
    await txDone(tx);
  }
}

/**
 * Roster set-ups a match save may hold with its roster pack. `LC_T20_ROSTER_SETUP_V3` (rollout step 3, ADR 037) is a
 * gameplay-model career fixture: the save layout does not pin a model, the session records its own (as for the
 * frozen-world LC_T20_SETUP_V2 matches of rollout step 2), and it is rebuilt on that model. `LC_ODI_ROSTER_SETUP_V3`
 * (ADR 046) is the player's fixture of a one-day tour or auctioned tournament on the one-day gameplay model, saved the
 * same way. `LC_T20_ROSTER_SETUP_V4` (ADR 054) is a world state V27 career's match, with its moment and umpires in the set-up;
 * the layout does not change, and an older build finds no roster set-up it knows and refuses the save.
 */
const ROSTER_SAVE_SETUP_VERSIONS: readonly string[] = ["LC_T20_ROSTER_SETUP_V2", "LC_T20_ROSTER_SETUP_V3", "LC_T20_ROSTER_SETUP_V4", "LC_ODI_ROSTER_SETUP_V2", "LC_ODI_ROSTER_SETUP_V3", "LC_RED5_ROSTER_SETUP_V2"];

export * from "./archive.js";
export * from "./season.js";
export * from "./persistent-world.js";
export * from "./binding.js";
export * from "./player-edit-sets.js";
export * from "./streaming.js";
