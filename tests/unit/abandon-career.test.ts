/**
 * "Abandon career" (owner request 14 of 26 December 2026): one career is deleted and nothing else changes by a byte. The
 * game's own repositories write two careers of each kind, matches and shared rows into one in-memory IndexedDB.
 */
import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createManagedMatchBindings, IndexedDbPersistentWorldRepository, IndexedDbSaveRepository, IndexedDbSeasonRepository, PERSISTENT_WORLD_RECORD_TYPE,
  type AnyPersistentWorldState,
} from "@lcxxvi/persistence";
import { AbandonCareerError, abandonCareer, CAREER_RECORD_TYPES, ownedSetting, savedCareerRows } from "@lcxxvi/persistence/abandon-career";
import { settingOwner } from "@lcxxvi/persistence/save-bundle";
import { IndexedDbTieredWorldStore, TIERED_WORLD_RECORD_TYPE, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { createNewTieredWorldState, verifyTieredWorldBytes } from "@lcxxvi/simulation/tiered";
import { createRosterSeason } from "../../apps/web/src/career/roster-season.js";
import { CareerApplicationService, careerWorld } from "../../apps/web/src/career/service.js";
import { forgetAbandonedCareer, tabWriterNames } from "../../apps/web/src/career/abandon-page-notes.js";
import { fixtureRosterPack } from "../helpers/rollout-rosters-fixture.js";
import { installFakeIndexedDb } from "../helpers/fake-indexed-db.js";

const AT = "2026-12-26T00:00:00.000Z";
const LATER = Date.parse(AT);
/** Well after every lease the set-up took. */
const AFTER = Date.now() + 3_600_000;
const H = "ab".repeat(32);
const read = (path: string) => new Uint8Array(readFileSync(new URL(`../../${path}`, import.meta.url)));

let db: ReturnType<typeof installFakeIndexedDb>;
type Dump = Record<string, string>;
const raw = async (run: (tx: IDBTransaction) => void) => {
  const open = await new Promise<IDBDatabase>((resolve) => { const r = indexedDB.open("lord-cricket-xxvi", 1); r.onsuccess = () => resolve(r.result); });
  const tx = open.transaction(["games", "snapshots", "projections", "settings", "events", "commands", "worldPacks"], "readwrite");
  await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); run(tx); });
};

type Kind = "PERSISTENT_WORLD" | "SEASON" | "ROSTER_SEASON" | "PERSISTENT_TIERED_WORLD";
const POINTER: Record<Kind, string> = { PERSISTENT_WORLD: "activeSeasonSaveId", SEASON: "activeSeasonSaveId", ROSTER_SEASON: "activeRosterSeasonSaveId", PERSISTENT_TIERED_WORLD: "activeTieredWorldSaveId" };
const tieredWorld = verifyTieredWorldBytes(
  read("packages/data/worlds/fictional-tiers-24-01.json"), JSON.parse(new TextDecoder().decode(read("packages/data/worlds/fictional-tiers-24-01.manifest.json"))),
  read("packages/data/worlds/fictional-nations-08-01.json"),
);
const pack = fixtureRosterPack();
let tiered: ReturnType<typeof createNewTieredWorldState>[];
beforeAll(() => {
  tiered = ["one", "two"].map((n) => createNewTieredWorldState({ worldId: `world-${n}`, careerId: `career-${n}`, baseSeed: `abandon-${n}`, startDate: "2027-03-01", world: tieredWorld.world, nationPack: tieredWorld.nationPack, controlledTeamId: "team-17" }));
});

/** Two careers of a kind, oldest first, made and played on by the code that makes them in the game. */
async function twoCareers(kind: Kind): Promise<string[]> {
  const ids: string[] = [];
  for (const n of [0, 1]) {
    if (kind === "PERSISTENT_WORLD" || kind === "SEASON") {
      const service = new CareerApplicationService(`owner-${kind}`, new IndexedDbSeasonRepository(), undefined, kind === "SEASON" ? null : new IndexedDbPersistentWorldRepository());
      const state = await service.createCareer(careerWorld.teams[n]!.teamId, null, { seed: `s${n}`, careerId: `career-${kind.toLowerCase()}-${n}` });
      const world = service.getPersistentState();
      ids.push(service.getSaveId()!);
      await (world ? new IndexedDbPersistentWorldRepository() : new IndexedDbSeasonRepository()).releaseLease(ids[n]!, `owner-${kind}`);
      expect(state.revision).toBe(0);
    } else if (kind === "ROSTER_SEASON") {
      const repo = new IndexedDbSeasonRepository(), saveId = `roster-career-${n}`;
      const state = createRosterSeason(pack, { careerId: `career-${n}`, controlledTeamId: pack.world.teams[n]!.teamId, seasonId: `season-${n}`, gameId: "game", seasonSeed: `seed-${n}`, startDate: "2027-01-03" });
      await repo.acquireLease(saveId, "owner-roster", LATER);
      await repo.commitRoster({ saveId, kind: "AUTO", title: `Roster ${n}`, expectedRevision: null, state, rosterPack: pack, command: null, ownerId: "owner-roster", now: LATER, updatedAt: AT });
      ids.push(saveId);
    } else {
      const repo = new TieredWorldRepository(new IndexedDbTieredWorldStore()), saveId = `tiered-${n}`;
      await repo.acquireLease(saveId, "owner-tiered", LATER);
      await repo.commit({ saveId, kind: "AUTO", title: `Tiered ${n}`, expectedRevision: null, state: tiered[n]!.state, ownerId: "owner-tiered", now: LATER, updatedAt: AT, rosterPacks: [tiered[n]!.seasonPack] });
      ids.push(saveId);
    }
  }
  return ids;
}

async function match(gameId: string, saveId = `auto:${gameId}`) {
  const repo = new IndexedDbSaveRepository();
  await repo.acquireLease(saveId, "owner-match", LATER);
  await repo.commit({
    saveId, kind: "AUTO", title: `Match ${gameId}`, expectedRevision: null, session: { revision: 1, gameId }, revision: 1, events: [{ sequence: 1, eventHash: H }],
    command: { commandId: "ui-1", requestCanonical: "{}", responseJson: "{}", committedRevision: 1 } as never,
    metadata: { matchGameId: gameId, matchId: `match-${gameId}`, teams: ["A", "B"], ground: "G", phase: "READY", completed: false }, ownerId: "owner-match", now: LATER, updatedAt: AT,
  });
  return saveId;
}
const bindings = () => createManagedMatchBindings(() => AT);
const bind = (careerSaveId: string, matchGameId: string, kind: "STANDARD" | "ROSTER" = "STANDARD") => bindings().create({
  careerKind: kind, careerSaveId, matchGameId, matchId: `match-${matchGameId}`, fixtureId: matchGameId, seasonId: "s", scheduleSha256: H, careerStateSha256: H, launch: { saveId: careerSaveId },
});

/** Everything one browser may hold: two careers of every kind, their matches, a plain match and shared rows. */
async function everything() {
  const careers = {} as Record<Kind, string[]>;
  await new IndexedDbSaveRepository().list();
  for (const kind of ["PERSISTENT_WORLD", "SEASON", "ROSTER_SEASON", "PERSISTENT_TIERED_WORLD"] as const) careers[kind] = await twoCareers(kind);
  await match("plain");
  for (const [kind, ids] of Object.entries(careers)) {
    for (const [n, id] of ids.entries()) {
      const bound = kind === "ROSTER_SEASON" ? "ROSTER" : "STANDARD";
      for (const which of ["done", "aside", "now"]) { await match(`cm-${kind}-${n}-${which}`); await bind(id, `cm-${kind}-${n}-${which}`, bound); }
      await bindings().resolve(`cm-${kind}-${n}-done`, "APPLIED", "RESULT_APPLIED");
      await bindings().resolve(`cm-${kind}-${n}-aside`, "ABANDONED", "ABANDONED_BY_PLAYER");
    }
  }
  await raw((tx) => {
    const settings = tx.objectStore("settings");
    for (const id of Object.values(careers).flat()) {
      // Rows of every shape the game keeps by a save, now or later.
      for (const key of [`tieredAuctionProgress:${id}`, `tieredRenewalProgress:${id}`, `delegation:${id}`, `directives:${id}`, `delegation-checkpoint:${id}:2`]) settings.put({ key, value: { saveId: id } });
      tx.objectStore("events").put({ saveId: id, sequence: 1 });
      tx.objectStore("commands").put({ saveId: id, commandId: "c" });
      // A save whose name begins with this one's is another save.
      tx.objectStore("games").put({ saveId: `${id}-longer`, recordType: "SEASON", title: "Another" });
      tx.objectStore("projections").put({ saveId: `${id}-longer`, scope: "X", key: "k", payload: "{}" });
      settings.put({ key: `delegation:${id}-longer`, value: 1 });
    }
    settings.put({ key: "playerEditSet:shared", value: { label: "My edits" } });
    settings.put({ key: "careerScreenChoice", value: "HOME" });
    tx.objectStore("worldPacks").put({ hash: "shared", payload: "{}" });
    tx.objectStore("projections").put({ saveId: "lcxxvi-tournaments", scope: "TOURNAMENT_RUNS_V1", key: "run", payload: "{}" });
  });
  return careers;
}

/** The rows of the dump that belong to the career, by where the game keeps them; `matches` are its match ids. */
function expectedGone(before: Dump, id: string, prefix: string): string[] {
  const own = JSON.stringify(id);
  return Object.keys(before).filter((where) => {
    const [, store, key] = /^lord-cricket-xxvi\/(\w+)\/(.*)$/s.exec(where)!;
    if (store === "games") return key === own;
    if (["snapshots", "events", "commands", "projections"].includes(store!)) return key!.startsWith(`[${own},`);
    if (store !== "settings") return false;
    const name = JSON.parse(key!) as string;
    return ["lease", "tieredAuctionProgress", "tieredRenewalProgress", "delegation", "directives"].some((word) => name === `${word}:${id}`)
      || name === `delegation-checkpoint:${id}:2` || name.startsWith(`managed-binding:${prefix}`)
      || (name.startsWith("active") && name !== "activeSaveId" && (JSON.parse(before[where]!) as { value: unknown }).value === id);
  }).sort();
}
const goneFrom = (before: Dump, after: Dump) => Object.keys(before).filter((k) => !(k in after)).sort();

beforeEach(() => { db = installFakeIndexedDb(); });

describe("abandoning a career", () => {
  it.each(["PERSISTENT_WORLD", "SEASON", "ROSTER_SEASON", "PERSISTENT_TIERED_WORLD"] as const)("deletes one %s career and leaves every other record as it was, byte for byte", async (kind) => {
    const careers = await everything();
    // The second career of each kind is the one last open; the other pointers name other careers.
    const id = careers[kind][1]!, prefix = `cm-${kind}-1-`;
    await raw((tx) => tx.objectStore("settings").put({ key: POINTER[kind], value: id }));
    await new IndexedDbSaveRepository().setActiveSaveId("auto:plain");
    const before = db.dump();
    const { matchGameIds } = await abandonCareer({ saveId: id, ownerIds: [], now: AFTER });
    const after = db.dump();
    expect(matchGameIds.sort()).toEqual([`${prefix}aside`, `${prefix}done`, `${prefix}now`]);
    const gone = goneFrom(before, after);
    expect(gone).toEqual(expectedGone(before, id, prefix));
    for (const store of ["games", "snapshots", "events", "commands", "settings"]) expect(gone.some((k) => k.includes(`/${store}/`)), store).toBe(true);
    expect(gone).toContain(`lord-cricket-xxvi/settings/"${POINTER[kind]}"`);
    // Nothing added, nothing rewritten.
    for (const [key, value] of Object.entries(after)) expect(value, key).toBe(before[key]);
    // No row anywhere still names it, but for the kept matches, which never did.
    expect(Object.entries(after).filter(([k, v]) => `${k}${v}`.includes(`"${id}"`))).toEqual([]);
    // The kept matches still open, and the other career of the kind too.
    expect((await new IndexedDbSaveRepository().load(`auto:${prefix}now`))?.summary.title).toBe(`Match ${prefix}now`);
    expect((await savedCareerRows([kind])).map((r) => r.saveId)).toContain(careers[kind][0]);
    // Again: already gone, and nothing changes.
    await abandonCareer({ saveId: id, ownerIds: [], now: AFTER });
    expect(db.dump()).toEqual(after);
  }, 120_000);

  it("moves Continue off the career's own unfinished match, and only off that", async () => {
    const [first, second] = await twoCareers("ROSTER_SEASON") as [string, string];
    await match("cm-now");
    await bind(first, "cm-now", "ROSTER");
    const matches = new IndexedDbSaveRepository();
    await matches.setActiveSaveId("auto:cm-now");
    await abandonCareer({ saveId: second, ownerIds: [], now: AFTER });
    expect(await matches.activeSaveId()).toBe("auto:cm-now");
    await abandonCareer({ saveId: first, ownerIds: [], now: AFTER });
    expect(await matches.activeSaveId()).toBeNull();
    expect((await matches.list()).map((s) => s.saveId)).toEqual(["auto:cm-now"]);
  });

  it("changes nothing at all when the deletion is interrupted", async () => {
    const careers = await everything();
    const before = db.dump();
    for (const ids of Object.values(careers)) {
      await expect(abandonCareer({ saveId: ids[0]!, ownerIds: [], now: AFTER, testBeforeCommit: () => { throw new Error("power cut"); } })).rejects.toThrow("power cut");
    }
    expect(db.dump()).toEqual(before);
  }, 60_000);

  it("refuses a match, a career open in another tab and a career whose match is open in another tab", async () => {
    const [id] = await twoCareers("ROSTER_SEASON") as [string];
    await match("cm-now");
    await bind(id, "cm-now", "ROSTER");
    const refusal = async (input: Parameters<typeof abandonCareer>[0]) => {
      const before = db.dump();
      const error = await abandonCareer(input).then(() => null, (e: unknown) => e);
      expect(db.dump()).toEqual(before);
      return error instanceof AbandonCareerError ? error.code : error;
    };
    expect(await refusal({ saveId: "auto:cm-now", ownerIds: [], now: AFTER })).toBe("NOT_A_CAREER");
    expect(await refusal({ saveId: id, ownerIds: ["someone"], now: LATER + 1_000 })).toBe("OPEN_ELSEWHERE");
    expect(await refusal({ saveId: id, ownerIds: ["owner-roster"], now: LATER + 1_000 })).toBe("MATCH_OPEN_ELSEWHERE");
    // This tab's own leases do not stand in the way.
    expect(await refusal({ saveId: id, ownerIds: ["owner-roster", "owner-match"], now: LATER + 1_000 }).catch(() => "DELETED")).toBe("DELETED");
    expect((await savedCareerRows(["ROSTER_SEASON"])).map((r) => r.saveId)).toEqual(["roster-career-1"]);
  });

  it("does not create a database that was not there", async () => {
    expect(await abandonCareer({ saveId: "x", ownerIds: [], now: AFTER })).toEqual({ matchGameIds: [] });
    expect(await savedCareerRows(["SEASON"])).toEqual([]);
    expect(db.exists("lord-cricket-xxvi")).toBe(false);
  });
});

describe("a write that comes after the career was abandoned", () => {
  it.each(["PERSISTENT_WORLD", "SEASON"] as const)("never brings an eight-team career back (%s), even one still at revision 0", async (kind) => {
    const service = new CareerApplicationService("tab-b", new IndexedDbSeasonRepository(), undefined, kind === "SEASON" ? null : new IndexedDbPersistentWorldRepository());
    await service.createCareer(careerWorld.teams[0]!.teamId, null, { seed: "late", careerId: "career-late" });
    const id = service.getSaveId()!;
    await abandonCareer({ saveId: id, ownerIds: ["tab-b"], now: Date.now() });
    const after = db.dump();
    const repo = kind === "SEASON" ? new IndexedDbSeasonRepository() : new IndexedDbPersistentWorldRepository();
    // Another tab that still shows it takes the free lease, as the career does before every save, then saves.
    await repo.acquireLease(id, "tab-b", AFTER);
    const commit = { saveId: id, kind: "AUTO" as const, title: "Back", expectedRevision: 0, command: null, ownerId: "tab-b", now: AFTER, updatedAt: AT };
    const saved = kind === "SEASON" ? (repo as IndexedDbSeasonRepository).commit({ ...commit, state: service.getState() as never })
      : (repo as IndexedDbPersistentWorldRepository).commit({ ...commit, state: service.getPersistentState() as AnyPersistentWorldState });
    await expect(saved).rejects.toThrow("SEASON_SAVE_STALE_REVISION");
    await repo.saveAwardsLedger(id, { ledgerVersion: "x" } as never).catch(() => undefined);
    await repo.releaseLease(id, "tab-b");
    expect(db.dump()).toEqual(after);
    if (kind === "PERSISTENT_WORLD") expect(await service.isGone()).toBe(true);
  }, 60_000);

  it("is refused for imported squads and for the three-tier career", async () => {
    const [roster] = await twoCareers("ROSTER_SEASON") as [string], [tier] = await twoCareers("PERSISTENT_TIERED_WORLD") as [string];
    for (const saveId of [roster, tier]) await abandonCareer({ saveId, ownerIds: [], now: AFTER });
    const after = db.dump();
    const rosters = new IndexedDbSeasonRepository(), tiers = new TieredWorldRepository(new IndexedDbTieredWorldStore());
    const state = createRosterSeason(pack, { careerId: "career-0", controlledTeamId: pack.world.teams[0]!.teamId, seasonId: "season-0", gameId: "game", seasonSeed: "seed-0", startDate: "2027-01-03" });
    await rosters.acquireLease(roster, "late", AFTER);
    await expect(rosters.commitRoster({ saveId: roster, kind: "AUTO", title: "Back", expectedRevision: 0, state, rosterPack: pack, command: null, ownerId: "late", now: AFTER, updatedAt: AT })).rejects.toThrow("ROSTER_SEASON_STALE_REVISION");
    await rosters.releaseLease(roster, "late");
    await tiers.acquireLease(tier, "late", AFTER);
    await expect(tiers.commit({ saveId: tier, kind: "AUTO", title: "Back", expectedRevision: 0, state: tiered[0]!.state, ownerId: "late", now: AFTER, updatedAt: AT })).rejects.toThrow();
    await tiers.releaseLease(tier, "late");
    expect(db.dump()).toEqual(after);
  }, 60_000);

  it("writes no awards ledger and no match digest for a career that is gone, and does for one that is there", async () => {
    const [gone, kept] = await twoCareers("PERSISTENT_WORLD") as [string, string];
    await abandonCareer({ saveId: gone, ownerIds: [], now: AFTER });
    const after = db.dump();
    const contracts = await import("@lcxxvi/contracts");
    const ledger = vi.spyOn(contracts.CareerAwardsLedgerSchema, "parse").mockImplementation((v) => v as never);
    const digest = vi.spyOn(contracts.CareerMatchDigestSchema, "parse").mockImplementation((v) => v as never);
    try {
      for (const repo of [new IndexedDbSeasonRepository(), new IndexedDbPersistentWorldRepository()]) await repo.saveAwardsLedger(gone, { a: 1 } as never);
      await new IndexedDbPersistentWorldRepository().saveMatchDigests(gone, [{ fixtureId: "f" } as never]);
      expect(db.dump()).toEqual(after);
      await new IndexedDbPersistentWorldRepository().saveAwardsLedger(kept, { a: 1 } as never);
      await new IndexedDbPersistentWorldRepository().saveMatchDigests(kept, [{ fixtureId: "f" } as never]);
      expect(Object.keys(db.dump()).length).toBe(Object.keys(after).length + 2);
    } finally {
      ledger.mockRestore();
      digest.mockRestore();
    }
  }, 60_000);
});

describe("a damaged career", () => {
  it.each(["PERSISTENT_WORLD", "SEASON", "ROSTER_SEASON", "PERSISTENT_TIERED_WORLD"] as const)("can be abandoned and does not hide the others (%s)", async (kind) => {
    const [good, bad] = await twoCareers(kind) as [string, string];
    await raw((tx) => {
      const games = tx.objectStore("games");
      const request = games.get(bad);
      request.onsuccess = () => games.put({ saveId: bad, recordType: (request.result as { recordType: string }).recordType, title: 7 });
      for (const generation of [0, 1, 2]) tx.objectStore("snapshots").put({ saveId: bad, generation, payload: "{", sha256: "no" });
      // A damaged link still says whose it is.
      tx.objectStore("settings").put({ key: "managed-binding:cm-torn", value: { careerSaveId: bad } });
    });
    if (kind !== "PERSISTENT_TIERED_WORLD") {
      const list = kind === "PERSISTENT_WORLD" ? new IndexedDbPersistentWorldRepository().list() : kind === "SEASON" ? new IndexedDbSeasonRepository().list() : new IndexedDbSeasonRepository().listRoster();
      expect((await list).map((s) => s.saveId)).toEqual([good]);
    }
    expect((await savedCareerRows([kind])).find((r) => r.saveId === bad)).toEqual({ saveId: bad, title: null });
    expect((await abandonCareer({ saveId: bad, ownerIds: [], now: AFTER })).matchGameIds).toEqual(["cm-torn"]);
    expect((await savedCareerRows([kind])).map((r) => r.saveId)).toEqual([good]);
    expect(Object.entries(db.dump()).filter(([k, v]) => `${k}${v}`.includes(`"${bad}"`))).toEqual([]);
  }, 60_000);
});

describe("what the module takes for granted", () => {
  it("knows the kinds of career and whose settings row is whose as the rest of the game does", () => {
    expect(CAREER_RECORD_TYPES).toContain(PERSISTENT_WORLD_RECORD_TYPE);
    expect(CAREER_RECORD_TYPES).toContain(TIERED_WORLD_RECORD_TYPE);
    const saves = new Set(["a", "a:1", "auto:g", "tiered-1"]);
    const isSave = (id: string) => saves.has(id);
    for (const key of ["lease:a", "lease:a:1", "lease:a:2", "x:auto:g", "x:auto:g:3", "delegation-checkpoint:tiered-1:0", "activeSaveId", "managed-binding:g", "tieredAuctionProgress:tiered-1", ":a", "x:", "1:a"]) {
      expect(ownedSetting(key, isSave), key).toBe(settingOwner(key, isSave));
    }
    expect(ownedSetting(["lease:a"], isSave)).toBeNull();
  });

  it("clears the page's notes about the career and no others", () => {
    const storage = (entries: Record<string, string>) => {
      const map = new Map(Object.entries(entries));
      return { map, getItem: (k: string) => map.get(k) ?? null, removeItem: (k: string) => { map.delete(k); }, key: (i: number) => [...map.keys()][i] ?? null, get length() { return map.size; } };
    };
    const local = storage({ '["lcxxvi-season-finale-seen","gone","s1"]': "1", '["lcxxvi-contract-warning","gone","s1"]': "1", '["lcxxvi-contract-warning","kept","s1"]': "1", '["lcxxvi-broken': "1", "lcxxvi-career-scale": "150" });
    const session = storage({
      "lcxxvi-career-match-launch": JSON.stringify({ saveId: "gone", matchGameId: "g", fixtureId: "f", matchId: "m" }), "lcxxvi-career-match-result": JSON.stringify({ fixtureId: "f", matchId: "m" }),
      "lcxxvi-roster-career-match-result": "{}", "lcxxvi-writer-owner": "tab-1", "lcxxvi-roster-career-owner": "tab-2",
    });
    expect(tabWriterNames(session)).toEqual(["tab-2", "tab-1"]);
    forgetAbandonedCareer("other", [], local, session);
    expect([local.map.size, session.map.size]).toEqual([5, 5]);
    forgetAbandonedCareer("gone", ["g"], local, session);
    expect([...local.map.keys()]).toEqual(['["lcxxvi-contract-warning","kept","s1"]', '["lcxxvi-broken', "lcxxvi-career-scale"]);
    expect([...session.map.keys()]).toEqual(["lcxxvi-writer-owner", "lcxxvi-roster-career-owner"]);
  });
});
