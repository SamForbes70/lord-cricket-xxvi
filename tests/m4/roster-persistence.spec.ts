import { expect, test } from "@playwright/test";
import path from "node:path";

test("roster match saves commit atomically and recover with their original pack", async ({ page }) => {
  await page.goto("/#exhibition");
  const paths = {
    persistence: `/@fs/${path.resolve("packages/persistence/src/index.ts")}`,
    contracts: `/@fs/${path.resolve("packages/contracts/src/index.ts")}`,
    simulation: `/@fs/${path.resolve("packages/simulation/src/index.ts")}`,
    world: `/@fs/${path.resolve("packages/data/worlds/fictional-eight-01.json")}`,
  };
  const result = await page.evaluate(async urls => {
    const persistence = await import(urls.persistence) as typeof import("../../packages/persistence/src/index.js");
    const contracts = await import(urls.contracts) as typeof import("../../packages/contracts/src/index.js");
    const simulation = await import(urls.simulation) as typeof import("../../packages/simulation/src/index.js");
    const world = contracts.WorldPackSchema.parse(await fetch(urls.world).then(response => response.json()));
    const players = world.players.map(player => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
    const pack = simulation.createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "test", world: { ...world, players } }), world.rulesIds, ["stock"]);
    const teams = pack.world.teams.slice(0, 2).map(team => {
      const squad = team.squadIds.map(id => pack.world.players.find(player => player.playerId === id)!);
      const keeper = squad.find(player => player.role === "KEEPER")!;
      const bowlers = squad.filter(player => player.bowlingStyle && ["BOWLER", "ALLROUNDER"].includes(player.role)).slice(0, 5);
      const xi = [keeper, ...bowlers, ...squad.filter(player => player !== keeper && !bowlers.includes(player))].slice(0, 11);
      return { teamId: team.teamId, playerIds: xi.map(player => player.playerId), captainId: keeper.playerId, keeperId: keeper.playerId };
    });
    const first = simulation.createRosterT20Session(pack, { gameId: "roster-game", matchId: "roster-match", seed: "seed", format: "T20", selection: { groundId: pack.world.grounds[0]!.groundId, teams } });
    const name = `roster-save-${crypto.randomUUID()}`;
    const repo = new persistence.IndexedDbSaveRepository(name);
    const now = Date.now();
    await repo.acquireLease("match", "owner", now);
    const base = { saveId: "match", kind: "AUTO" as const, title: "Roster match", expectedRevision: null, session: first, revision: 0, events: first.events, command: null,
      metadata: { matchGameId: first.setup.gameId, matchId: first.setup.matchId, teams: [first.setup.teams[0].name, first.setup.teams[1].name] as [string, string], ground: first.setup.ground.name, phase: first.core.phase, completed: false },
      rosterPack: pack, ownerId: "owner", now, updatedAt: "2026-10-30T00:00:00.000Z" };
    let abort = "";
    try { await repo.commit({ ...base, testAbortAfterWrites: true }); } catch (error) { abort = String(error); }
    const empty = await repo.load("match");
    const checkDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    const orphan = await new Promise<unknown>((resolve, reject) => {
      const request = checkDb.transaction("worldPacks", "readonly").objectStore("worldPacks").get(first.setup.rosterPackHash);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    checkDb.close();
    await repo.commit(base);
    const second = simulation.executeRosterT20Command(first, { commandId: "confirm", expectedRevision: 0, actorId: "SYSTEM", kind: "CONFIRM_TEAMS", payload: {} }).session;
    const saved = await repo.commit({ ...base, expectedRevision: 0, revision: second.revision, events: second.events, session: second });
    const pins = { engine: second.executionManifest.engine, eventChain: second.executionManifest.eventChain,
      random: second.setup.versions.random, model: second.setup.versions.model, modelHash: second.setup.versions.modelHash,
      rules: second.setup.versions.rules, rulesHash: second.setup.versions.rulesHash, worldHash: second.setup.versions.worldHash };
    const archiveBytes = await persistence.createPortableArchive(second, saved, pins, base.updatedAt, null, pack);
    const imported = await persistence.readPortableArchive(archiveBytes, pins);
    const journal = { version: "LC_DELEGATION_JOURNAL_V1", changes: [{ commandId: "delegate", expectedRevision: 0, matchRevision: second.revision, teamId: second.setup.teams[0].teamId, categories: ["BOWLER"] }] };
    const withDelegation = await persistence.readPortableArchive(await persistence.createPortableArchive(second, saved, pins, base.updatedAt, null, pack, journal), pins);
    const importedSession = simulation.rehydrateRosterT20Session(imported.session, imported.rosterPack!);
    const target = new persistence.IndexedDbSaveRepository(`${name}-import`);
    await target.acquireLease("import", "owner", now);
    await target.commit({ ...base, saveId: "import", kind: "IMPORTED", session: importedSession,
      revision: importedSession.revision, events: importedSession.events, rosterPack: imported.rosterPack, delegationJournal: withDelegation.delegationJournal! });
    const importedDelegation = await target.loadDelegationJournal("import");
    const reopened = await target.load("import");
    const reopenedSession = simulation.rehydrateRosterT20Session(reopened!.session, reopened!.rosterPack!);
    let missing = "";
    try { await repo.commit({ ...base, expectedRevision: 1, revision: 2, rosterPack: null }); } catch (error) { missing = String(error); }
    await repo.corruptCurrentCheckpoint("match");
    const recovered = await repo.load("match");
    const restored = simulation.rehydrateRosterT20Session(recovered!.session, recovered!.rosterPack!);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction("worldPacks", "readwrite");
    transaction.objectStore("worldPacks").delete(first.setup.rosterPackHash);
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    db.close();
    let damaged = "";
    try { await repo.load("match"); } catch (error) { damaged = String(error); }
    let damagedWrite = "";
    try { await repo.commit({ ...base, expectedRevision: 1, revision: 2, session: second, events: second.events }); } catch (error) { damagedWrite = String(error); }
    return { abort, empty, orphan: orphan ?? null, importedRevision: reopenedSession.revision, importedHash: reopenedSession.lastEventHash, expectedHash: second.lastEventHash, missing, recovered: recovered?.recovered, revision: restored.revision, damaged, damagedWrite, delegationMatches: JSON.stringify(importedDelegation) === JSON.stringify(journal), delegationVersion: withDelegation.manifest.archiveVersion };
  }, paths);
  expect(result.abort).toContain("SAVE_INJECTED_ABORT");
  expect(result.empty).toBeNull();
  expect(result.orphan).toBeNull();
  expect(result.importedRevision).toBe(1);
  expect(result.delegationMatches).toBe(true);
  expect(result.delegationVersion).toBe("LC_ARCHIVE_V4_DELEGATION");
  expect(result.importedHash).toBe(result.expectedHash);
  expect(result.missing).toContain("SAVE_ROSTER_REQUIRED");
  expect(result.recovered).toBe(true);
  expect(result.revision).toBe(0);
  expect(result.damaged).toContain("SAVE_ROSTER_MISSING_OR_DAMAGED");
  expect(result.damagedWrite).toContain("SAVE_ROSTER_MISSING");
});

test("a match save takes roster set-up V4 (ADR 054) as it takes V3, and a set-up it does not know is refused and kept", async ({ page }) => {
  await page.goto("/#exhibition");
  const source = (file: string) => `/@fs/${path.resolve(file)}`;
  const result = await page.evaluate(async (urls) => {
    const persistence = await import(urls.persistence) as typeof import("../../packages/persistence/src/index.js");
    const contracts = await import(urls.contracts) as typeof import("../../packages/contracts/src/index.js");
    const simulation = await import(urls.simulation) as typeof import("../../packages/simulation/src/index.js");
    const reviews = await import(urls.reviews) as typeof import("../../packages/simulation/src/roster-t20-review.js");
    const world = contracts.WorldPackSchema.parse(await fetch(urls.world).then((response) => response.json()));
    const players = world.players.map((player) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
    const pack = simulation.createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "test", world: { ...world, players } }), world.rulesIds, ["stock"]);
    const teams = pack.world.teams.slice(0, 2).map((team) => {
      const squad = team.squadIds.map((id) => pack.world.players.find((player) => player.playerId === id)!);
      const keeper = squad.find((player) => player.role === "KEEPER")!;
      const bowlers = squad.filter((player) => player.bowlingStyle && ["BOWLER", "ALLROUNDER"].includes(player.role)).slice(0, 5);
      const xi = [keeper, ...bowlers, ...squad.filter((player) => player !== keeper && !bowlers.includes(player))].slice(0, 11);
      return { teamId: team.teamId, playerIds: xi.map((player) => player.playerId), captainId: keeper.playerId, keeperId: keeper.playerId };
    });
    const request = { gameId: "set-up-game", matchId: "set-up-match", seed: "seed", format: "T20", selection: { groundId: pack.world.grounds[0]!.groundId, teams } };
    const moment = { version: "LC_MATCH_MOMENT_V1", draw: "LC_UNUSUAL_MOMENT_DRAW_V2", consequences: "LC_MOMENT_CONSEQUENCES_V2", exempt: null, planned: null };
    const v3 = simulation.createRosterT20Session(pack, request, { modelId: simulation.GAMEPLAY_T20_MODEL_ID, modelHash: simulation.GAMEPLAY_T20_MODEL_HASH } as never);
    const v4 = reviews.createRosterT20ReviewSession(pack, { ...request, setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId: "calibrated-t20-06", moment, startingTiredness: {} });
    const name = `roster-set-ups-${crypto.randomUUID()}`, repo = new persistence.IndexedDbSaveRepository(name), now = Date.now();
    const out: { setup: string; same: boolean; recovered: boolean }[] = [];
    for (const session of [v3, v4]) {
      const saveId = session.setup.setupVersion;
      await repo.acquireLease(saveId, "owner", now);
      await repo.commit({ saveId, kind: "AUTO", title: "Roster match", expectedRevision: null, session, revision: 0, events: session.events as never, command: null,
        metadata: { matchGameId: session.setup.gameId, matchId: session.setup.matchId, teams: [session.setup.teams[0].name, session.setup.teams[1].name], ground: session.setup.ground.name, phase: session.core.phase, completed: false },
        rosterPack: pack, ownerId: "owner", now, updatedAt: "2026-12-30T00:00:00.000Z" });
      const loaded = (await repo.load(saveId))!;
      const rebuilt = session === v4 ? reviews.rehydrateRosterT20ReviewSession(loaded.session, loaded.rosterPack!) : simulation.rehydrateRosterT20Session(loaded.session, loaded.rosterPack!);
      out.push({ setup: saveId, same: contracts.canonicalJson(rebuilt) === contracts.canonicalJson(session), recovered: loaded.recovered });
    }
    // What a build that does not know a set-up sees: the V4 save under a name no build has. Nothing is changed or removed.
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    const rows = () => new Promise<{ saveId: string; payload: string; sha256: string }[]>((resolve) => { const r = db.transaction("snapshots").objectStore("snapshots").index("saveId").getAll("LC_T20_ROSTER_SETUP_V4"); r.onsuccess = () => resolve(r.result); });
    const row = (await rows())[0]!, payload = row.payload.replace("LC_T20_ROSTER_SETUP_V4", "LC_T20_ROSTER_SETUP_V99");
    const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload))), (b) => b.toString(16).padStart(2, "0")).join("");
    const tx = db.transaction("snapshots", "readwrite"); tx.objectStore("snapshots").put({ ...row, payload, sha256 });
    await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); });
    let refused = "";
    try { refused = `loaded: ${JSON.stringify(await repo.load("LC_T20_ROSTER_SETUP_V4"))?.slice(0, 60)}`; } catch (error) { refused = String(error); }
    const kept = (await rows())[0]!.payload === payload, other = (await repo.load("LC_T20_ROSTER_SETUP_V3")) !== null;
    db.close();
    return { out, refused, kept, other };
  }, { persistence: source("packages/persistence/src/index.ts"), contracts: source("packages/contracts/src/index.ts"), simulation: source("packages/simulation/src/index.ts"), reviews: source("packages/simulation/src/roster-t20-review.ts"), world: source("packages/data/worlds/fictional-eight-01.json") });
  expect(result.out).toEqual([{ setup: "LC_T20_ROSTER_SETUP_V3", same: true, recovered: false }, { setup: "LC_T20_ROSTER_SETUP_V4", same: true, recovered: false }]);
  expect(result.refused).toMatch(/^Error: SAVE_/);
  expect([result.kept, result.other]).toEqual([true, true]);
});
