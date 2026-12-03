/**
 * Rollout step 2 (docs/GAMEPLAY_MODEL_V2_2026-11-29.md, "Rollout"; docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md):
 * a standalone T20 exhibition started with the gameplay model is set up through LC_T20_SETUP_V2 and records
 * calibrated-t20-03; everything else, and every match that already exists, keeps synthetic-alpha-01 (V1). An export of a
 * calibrated match is LC_ARCHIVE_V6_GAMEPLAY_MODEL, and files written by the build before this change still load.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, WorldPackSchema } from "@lcxxvi/contracts";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import {
  GAMEPLAY_T20_MODEL_HASH,
  GAMEPLAY_T20_MODEL_ID,
  createStagedRosterPack,
  executeT20Command,
  fixtureAutopilotStep,
  rehydrateT20Session,
  createT20SuperOver,
  executeSuperOverCommand,
  superOverAutopilotCommand,
  superOverRecord,
  superOverStateSha256,
  summariseSuperOver,
  verifySuperOverRecord,
  type T20Session,
} from "@lcxxvi/simulation";
import type { SuperOverCommand } from "@lcxxvi/contracts";
import { scenarioPackEleven } from "../../apps/web/src/match/scenario-runtime.js";
import { MODEL_PACK_SHA256 } from "@lcxxvi/data";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { createDiagnostic } from "../../apps/web/src/match/diagnostic-export.js";
import { superOverEligible } from "../../apps/web/src/match/super-over-runtime.js";
import { scorecardRows } from "../../apps/web/src/match/scorecard-export.js";
import { matchEngineLabel } from "../../apps/web/src/match/model-label.js";
import { createNewGameWorldCopy } from "../../apps/web/src/world/new-game-world.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import {
  ARCHIVE_PINS,
  GAMEPLAY_ARCHIVE_PINS,
  ODI_ARCHIVE_PINS,
  PINS,
  RED5_ARCHIVE_PINS,
  RequestSchema,
  UI_VERSION,
  t20ArchivePinsFor,
  type Response,
} from "../../apps/web/src/match/protocol.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
/** What the worker accepts on import (match.worker.ts, IMPORT_SAVE), less the roster policies this file does not need. */
const IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS];

type Ctl = ReturnType<typeof createMatchController>;
function controller(seed = "rollout2-seed", gameId = "game-rollout2"): Ctl {
  return createMatchController(worldBytes, manifest, () => seed, () => ({ gameId, matchId: "human-t20" }));
}
/** Starts a T20 exhibition as the match screen does; `model` as Quick match, Guided first match and Custom match send it. */
function start(ctl: Ctl, model: boolean, extra: Record<string, unknown> = {}): Response {
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  return ctl.handle({
    version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id,
    ...(model ? { model: GAMEPLAY_T20_MODEL_ID } : {}), ...extra,
  });
}
/** Plays `n` more engine commands with the fixture autopilot, then restores the result as a reload would. */
function play(ctl: Ctl, n: number): T20Session {
  let s = ctl.snapshot()!;
  for (let i = 0; i < n && s.core.phase !== "COMPLETE"; i++) s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  ctl.restore(s);
  return ctl.snapshot()!;
}
function summaryFor(s: T20Session): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Rollout step 2", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-11-29T00:00:00.000Z", completed: s.core.phase === "COMPLETE",
  };
}

/**
 * A tied T20 exhibition played to the end by the fixture autopilot with the Stage 14 / scenario eleven at ground-03:
 * seed lc-tie-469 ties on synthetic-alpha-01 (tests/unit/super-over-stage14.test.ts) and lc-tie-c03-86 ties on
 * calibrated-t20-03 (scripts/rollout/tie-seed-search.ts).
 */
function tiedMatch(calibrated: boolean): T20Session {
  const ctl = createMatchController(worldBytes, manifest, () => (calibrated ? "lc-tie-c03-86" : "lc-tie-469"),
    () => ({ gameId: calibrated ? "game-tie-c03" : "game-rollout2-old-super-over", matchId: "human-t20" }));
  const catalog = ctl.currentResponse("ui-0").catalog!;
  const eleven = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20",
    selections: [eleven("team-03"), eleven("team-06")], groundId: "ground-03", ...(calibrated ? { model: GAMEPLAY_T20_MODEL_ID } : {}) });
  if (r.error) throw new Error(r.error);
  let s = ctl.snapshot()!;
  while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  expect(s.core.result?.kind).toBe("TIE");
  return s;
}
function autopilotSuperOvers(s: T20Session) {
  let state = createT20SuperOver(s);
  const commands: SuperOverCommand[] = [];
  for (let c = superOverAutopilotCommand(s, state); c; c = superOverAutopilotCommand(s, state)) {
    commands.push(c);
    state = executeSuperOverCommand(s, state, c);
  }
  return { state, commands };
}

describe("rollout step 2: new standalone T20 exhibitions use calibrated-t20-03", () => {
  it("a quick match records calibrated-t20-03 through an LC_T20_SETUP_V2 request, and plays", () => {
    const ctl = controller();
    const r = start(ctl, true);
    expect(r.error).toBeNull();
    const s = ctl.snapshot()!;
    expect(s.setup.versions.model).toBe("calibrated-t20-03");
    expect(s.setup.versions.modelHash).toBe(GAMEPLAY_T20_MODEL_HASH);
    expect(s.executionManifest.modelHash).toBe(GAMEPLAY_T20_MODEL_HASH);
    // Everything else in the build identity is the shared one.
    for (const [key, value] of Object.entries(PINS)) if (key !== "modelHash") expect(s.executionManifest[key as keyof typeof s.executionManifest]).toBe(value);
    expect(r.view!.modelId).toBe("calibrated-t20-03");
    // The save rebuilds it from a V2 request (rehydrateT20Session reads the recorded model).
    const played = play(ctl, 40);
    expect(played.events.length).toBeGreaterThan(10);
    expect(canonicalJson(rehydrateT20Session(structuredClone(played), worldBytes, manifest))).toBe(canonicalJson(played));
  });

  it("without the model a START is synthetic-alpha-01 (V1), exactly as before", () => {
    const ctl = controller();
    expect(start(ctl, false).error).toBeNull();
    const s = ctl.snapshot()!;
    expect([s.setup.versions.model, s.setup.versions.modelHash, s.executionManifest.modelHash]).toEqual(["synthetic-alpha-01", MODEL_PACK_SHA256, MODEL_PACK_SHA256]);
    // The same seed and teams give a different match on the other model: the request decides, nothing else.
    const calibrated = controller();
    start(calibrated, true);
    expect(play(calibrated, 30).lastEventHash).not.toBe(play(ctl, 30).lastEventHash);
  });

  it("takes the model for an imported roster; refuses it for one-day, red-ball and any model other than the gameplay one", () => {
    const world = JSON.parse(new TextDecoder().decode(worldBytes));
    const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
    const roster = createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "test", world: { ...world, players } }), world.rulesIds, ["stock"]);
    const rosterCtl = controller();
    const boot = rosterCtl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
    const teams = boot.catalog!.teams;
    // Rollout step 5, slice 3 (ADR 040): an imported roster now takes the model (tests/unit/rollout-rosters.test.ts);
    // before, this START was refused.
    const accepted = rosterCtl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
      selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id, rosterPack: roster, model: GAMEPLAY_T20_MODEL_ID });
    expect(accepted.error).toBeNull();
    expect(rosterCtl.snapshot()!.setup.versions.model).toBe(GAMEPLAY_T20_MODEL_ID);

    for (const [make, format] of [[createODIMatchController, "ODI"], [createRed5MatchController, "RED_BALL"]] as const) {
      const ctl = make(worldBytes, manifest, () => "rollout2-seed", () => ({ gameId: "game-rollout2", matchId: "m" }));
      const b = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
      const teams = b.catalog!.teams;
      const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format,
        selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: b.catalog!.grounds[0]!.id, model: GAMEPLAY_T20_MODEL_ID });
      // ADR 045: the one-day controller now takes the one-day model, and refuses the T20 one by name.
      expect(r.error).toMatch(format === "ODI" ? /cannot use the T20 match engine/ : /use the synthetic match engine only/);
      expect(ctl.snapshot()).toBeNull();
    }
    // Only the gameplay model's id is a valid request; calibrated-t20-01 and research models are refused by the schema.
    for (const model of ["calibrated-t20-01", "calibrated-t20-02", "synthetic-alpha-01"])
      expect(RequestSchema.safeParse({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
        selections: [], groundId: "g", model }).success).toBe(false);
  });

  it("a resumed match never changes model: calibrated stays calibrated and V1 stays V1", () => {
    for (const model of [true, false]) {
      const first = controller();
      start(first, model);
      const saved = structuredClone(play(first, 25));
      // A reload: a fresh controller restores the save and plays on.
      const resumed = controller("a different private seed that must not matter", "game-rollout2");
      resumed.restore(saved);
      const after = play(resumed, 25);
      expect(after.setup.versions.model).toBe(model ? "calibrated-t20-03" : "synthetic-alpha-01");
      expect(after.setup.seed).toBe(saved.setup.seed);
      // Identical to playing on without the reload.
      expect(after.lastEventHash).toBe(play(first, 25).lastEventHash);
    }
  });
});

describe("rollout step 2: exports", () => {
  it("a calibrated match exports as LC_ARCHIVE_V6_GAMEPLAY_MODEL and imports on its own model", async () => {
    const ctl = controller();
    start(ctl, true);
    const s = play(ctl, 30);
    const pins = t20ArchivePinsFor(s.setup.versions);
    expect(pins).toEqual({ ...ARCHIVE_PINS, model: "calibrated-t20-03", modelHash: GAMEPLAY_T20_MODEL_HASH });
    const journal = { version: "LC_DELEGATION_JOURNAL_V1", changes: [{ commandId: "delegate-1", expectedRevision: 0,
      matchRevision: s.revision, teamId: s.setup.teams[0].teamId, categories: ["BOWLER"] }] };
    const base = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
    const draft = structuredClone(base);
    draft.players[0]!.name = "A new name";
    const copy = createNewGameWorldCopy(draft, base);
    for (const [world, delegation] of [[null, null], [copy, null], [null, journal], [copy, journal]] as const) {
      const bytes = await createPortableArchive(s, summaryFor(s), pins, "2026-11-29T00:00:00.000Z", world, null, delegation);
      const read = await readPortableArchive(bytes, IMPORT_PINS);
      expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
      expect(read.manifest.saveSchema).toBe(world ? "LC_SAVE_V2_PRESENTATION" : "LC_SAVE_V1");
      expect(read.manifest.pins).toEqual(pins);
      expect(read.worldCopy).toEqual(world);
      expect(read.delegationJournal).toEqual(delegation);
      const imported = controller("unused", "game-imported");
      imported.restore(read.session);
      expect(imported.snapshot()!.setup.versions.model).toBe("calibrated-t20-03");
      expect(canonicalJson(imported.snapshot())).toBe(canonicalJson(s));
    }
  });

  it("neither version can carry the other's matches", async () => {
    const calibrated = controller();
    start(calibrated, true);
    const c = play(calibrated, 20);
    const synthetic = controller();
    start(synthetic, false);
    const v = play(synthetic, 20);
    await expect(createPortableArchive(c, summaryFor(c), ARCHIVE_PINS, "2026-11-29T00:00:00.000Z")).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    await expect(createPortableArchive(v, summaryFor(v), GAMEPLAY_ARCHIVE_PINS.find((p) => p.model === "calibrated-t20-03")!, "2026-11-29T00:00:00.000Z")).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    await expect(createPortableArchive(c, summaryFor(c), GAMEPLAY_ARCHIVE_PINS.find((p) => p.model === "calibrated-t20-01")!, "2026-11-29T00:00:00.000Z")).rejects.toThrow("ARCHIVE_MODEL_PINS_MISMATCH");

    const v6 = await createPortableArchive(c, summaryFor(c), t20ArchivePinsFor(c.setup.versions), "2026-11-29T00:00:00.000Z");
    // A V6 file relabelled V1 is refused (the version and the model must agree), as is a V1 file relabelled V6.
    // (The zip rewrite keeps each entry's length, so the shorter name is padded with JSON whitespace, and the longer one
    // is paid for by a shorter, equally valid, export time.)
    await expect(readPortableArchive(rewriteZipEntryText(v6, "manifest.json", '"LC_ARCHIVE_V6_GAMEPLAY_MODEL"', `"LC_ARCHIVE_V1"${" ".repeat(15)}`), IMPORT_PINS)).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    const v1 = await createPortableArchive(v, summaryFor(v), ARCHIVE_PINS, "2026-11-29T00:00:00.0000Z");
    expect((await readPortableArchive(v1, IMPORT_PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V1");
    await expect(readPortableArchive(rewriteZipEntryText(v1, "manifest.json", '"LC_ARCHIVE_V1","embeddedPacks":[],"exportedAt":"2026-11-29T00:00:00.0000Z"',
      '"LC_ARCHIVE_V6_GAMEPLAY_MODEL","embeddedPacks":[],"exportedAt":"2026-11-29"'), IMPORT_PINS)).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    // A V6 file whose pins name another registered gameplay model than its match records is refused.
    await expect(readPortableArchive(rewriteZipEntryText(v6, "manifest.json", "calibrated-t20-03", "calibrated-t20-01"), IMPORT_PINS)).rejects.toThrow(/ARCHIVE_PINS_UNSUPPORTED|ARCHIVE_MODEL_PINS_MISMATCH/);
    // The reader of the build before this change (pins list without the gameplay pins) refuses a V6 file.
    await expect(readPortableArchive(v6, [ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS])).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
  });

  it("exports written by the build before this change (47f0a9b) load exactly as before and stay synthetic-alpha-01", async () => {
    // tests/fixtures/rollout-step2/*.lcxxvi were written by main at 47f0a9b: a mid-match quick match, without and with a
    // world copy. SHA-256 pinned so the fixtures cannot be regenerated by this build unnoticed.
    const expected: Record<string, [string, string]> = {
      "t20-v1": ["072fe75caecd70ade19979fbcccfbeb67cdaa82a2f43d1efed28f10f497b351f", "LC_ARCHIVE_V1"],
      "t20-v2-presentation": ["d703d1f2ea790773463b732702b9fed87a8d660c097de8bed2652bab7632afc6", "LC_ARCHIVE_V2_PRESENTATION"],
    };
    for (const [name, [sha, version]] of Object.entries(expected)) {
      const bytes = new Uint8Array(readFileSync(`tests/fixtures/rollout-step2/${name}.lcxxvi`));
      const { createHash } = await import("node:crypto");
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(sha);
      const read = await readPortableArchive(bytes, IMPORT_PINS);
      expect(read.manifest.archiveVersion).toBe(version);
      expect(read.manifest.pins).toEqual(ARCHIVE_PINS);
      const ctl = controller("unused", "game-imported");
      ctl.restore(read.session);
      expect(canonicalJson(ctl.snapshot())).toBe(canonicalJson(read.session));
      // A resumed V1 match stays V1 as it is played on, and re-exports as the same version.
      const after = play(ctl, 30);
      expect(after.setup.versions.model).toBe("synthetic-alpha-01");
      expect(after.revision).toBeGreaterThan((read.session as T20Session).revision);
      const again = await readPortableArchive(await createPortableArchive(after, summaryFor(after), t20ArchivePinsFor(after.setup.versions), "2026-11-29T00:00:00.000Z", read.worldCopy), IMPORT_PINS);
      expect(again.manifest.archiveVersion).toBe(version);
    }
  });
});

describe("rollout step 2: diagnostics, labels and super overs", () => {
  it("a calibrated match's diagnostic is V2 naming its model; a synthetic-alpha-01 match's is V1, unchanged", async () => {
    const calibrated = controller();
    start(calibrated, true);
    const c = await createDiagnostic(play(calibrated, 10), null);
    const cReport = JSON.parse(new TextDecoder().decode(c.bytes));
    expect(cReport).toMatchObject({ version: "LC_MATCH_DIAGNOSTIC_V2", model: "calibrated-t20-03", format: "T20" });
    expect(cReport).not.toHaveProperty("modelStatus");
    expect(c.preview).toMatchObject({ fileVersion: "LC_MATCH_DIAGNOSTIC_V2", model: "calibrated-t20-03", modelHash: GAMEPLAY_T20_MODEL_HASH });
    const synthetic = controller();
    start(synthetic, false);
    const v = await createDiagnostic(play(synthetic, 10), null);
    const vReport = JSON.parse(new TextDecoder().decode(v.bytes));
    expect(Object.keys(vReport).sort()).toEqual(["events", "failure", "format", "gameId", "lastEventHash", "manifest", "matchId", "modelStatus", "revision", "seed", "version"]);
    expect(vReport).toMatchObject({ version: "LC_MATCH_DIAGNOSTIC_V1", modelStatus: "SYNTHETIC_ALPHA" });
    const none = JSON.parse(new TextDecoder().decode((await createDiagnostic(null, null)).bytes));
    expect(none).toMatchObject({ version: "LC_MATCH_DIAGNOSTIC_V1", modelStatus: "SYNTHETIC_ALPHA" });
  });

  it("labels the match engine plainly", () => {
    expect(matchEngineLabel("calibrated-t20-03")).toBe("calibrated 2026 (calibrated-t20-03)");
    expect(matchEngineLabel("synthetic-alpha-01")).toBe("synthetic alpha (synthetic-alpha-01)");
    expect(matchEngineLabel(undefined)).toBe("not recorded");
    const ctl = controller();
    start(ctl, true);
    let s = ctl.snapshot()!;
    while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
    ctl.restore(s);
    const view = ctl.currentResponse("ui-9").view!;
    expect(scorecardRows(view)[0]).toEqual(["Match", "Format", "T20", "Rules", "LC_T20_01", "Model", "calibrated 2026 (calibrated-t20-03)"]);
    expect(scorecardRows({ ...view, modelId: "synthetic-alpha-01" })[0]![6]).toBe("synthetic-alpha-01 (SYNTHETIC_ALPHA)");
  });

  it("a tied calibrated match plays its super overs on calibrated-t20-03 (record V2) and travels in archive V6", async () => {
    const s = tiedMatch(true);
    expect(s.setup.versions.model).toBe("calibrated-t20-03");
    expect(superOverEligible(s, false)).toBe(true);
    const { state, commands } = autopilotSuperOvers(s);
    expect(state.phase).toBe("COMPLETE");
    expect(state.gameplayModel).toEqual({ modelId: "calibrated-t20-03", modelHash: GAMEPLAY_T20_MODEL_HASH });
    const record = superOverRecord(state, commands);
    expect(record).toMatchObject({ schemaId: "LC_T20_SUPER_OVER_RECORD_V2", rulesId: "LC_T20_SUPER_OVER_01", modelId: "calibrated-t20-03", modelHash: GAMEPLAY_T20_MODEL_HASH });
    expect(superOverStateSha256(verifySuperOverRecord(s, record))).toBe(record.stateSha256);
    // The record only belongs to this model: on the same match relabelled synthetic-alpha-01 it is refused.
    const relabelled = { ...s, setup: { ...s.setup, versions: { ...s.setup.versions, model: "synthetic-alpha-01", modelHash: MODEL_PACK_SHA256 } } } as T20Session;
    expect(() => verifySuperOverRecord(relabelled, record)).toThrow("RECORD_MODEL_MISMATCH");
    // A V1 record cannot claim a calibrated match.
    const v1Shaped = { schemaId: "LC_T20_SUPER_OVER_RECORD_V1", rulesId: record.rulesId, gameId: record.gameId, baseLastEventHash: record.baseLastEventHash, commands: record.commands, stateSha256: record.stateSha256 };
    expect(() => verifySuperOverRecord(s, v1Shaped)).toThrow("RECORD_MODEL_MISMATCH");
    // Export and import: V6 carries the V2 record, and a V1-shaped record is refused for this match.
    const bytes = await createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(s.setup.versions), "2026-11-29T00:00:00.000Z", null, null, null, record);
    const read = await readPortableArchive(bytes, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
    expect(Object.keys(read.manifest.files).sort()).toEqual(["events.ndjson", "game.json", "super-over.json"]);
    expect(read.superOverRecord).toEqual(record);
    expect(superOverStateSha256(verifySuperOverRecord(read.session as T20Session, read.superOverRecord))).toBe(record.stateSha256);
    await expect(createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(s.setup.versions), "2026-11-29T00:00:00.000Z", null, null, null, v1Shaped)).rejects.toThrow("ARCHIVE_SUPER_OVER_MODEL_MISMATCH");
  }, 60_000);

  it("a synthetic-alpha-01 tie still gets a V1 record, and an old V5 super-over export replays identically", async () => {
    const s = tiedMatch(false);
    const { state, commands } = autopilotSuperOvers(s);
    expect(state).not.toHaveProperty("gameplayModel");
    expect(superOverRecord(state, commands).schemaId).toBe("LC_T20_SUPER_OVER_RECORD_V1");
    // tests/fixtures/rollout-step2/t20-v5-super-over.lcxxvi: the same tied match (seed lc-tie-469) with super overs played
    // to a result by the super-over autopilot, written by main at 47f0a9b. Its stored state hash and the rounds that
    // build printed are reproduced exactly by this build's engine.
    const bytes = new Uint8Array(readFileSync("tests/fixtures/rollout-step2/t20-v5-super-over.lcxxvi"));
    const { createHash } = await import("node:crypto");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe("8e36c3e310fbcf2555a19494186df71afb91fac2513b1846e4dd89d9f76e8ffe");
    const read = await readPortableArchive(bytes, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V5_SUPER_OVER");
    expect(read.superOverRecord).toMatchObject({ schemaId: "LC_T20_SUPER_OVER_RECORD_V1", stateSha256: "14cd83dc272a0be26a9710738a38cc438f14a3ee73f342028ea27799c629d166" });
    const ctl = controller("unused", "game-imported");
    ctl.restore(read.session);
    const session = ctl.snapshot()!;
    expect(session.setup.versions.model).toBe("synthetic-alpha-01");
    const replayed = verifySuperOverRecord(session, read.superOverRecord);
    expect(superOverStateSha256(replayed)).toBe("14cd83dc272a0be26a9710738a38cc438f14a3ee73f342028ea27799c629d166");
    expect(replayed.winnerTeamId).toBe("team-06");
    expect(summariseSuperOver(replayed)).toEqual([
      { roundNumber: 1, innings: [{ battingTeamId: "team-06", runs: 2, wickets: 0, legalBalls: 6 }, { battingTeamId: "team-03", runs: 2, wickets: 1, legalBalls: 6 }] },
      { roundNumber: 2, innings: [{ battingTeamId: "team-03", runs: 0, wickets: 1, legalBalls: 6 }, { battingTeamId: "team-06", runs: 1, wickets: 0, legalBalls: 1 }] },
    ]);
    // It re-exports as V5, unchanged.
    const again = await createPortableArchive(session, read.summary, t20ArchivePinsFor(session.setup.versions), read.manifest.exportedAt, null, null, null, read.superOverRecord);
    expect((await readPortableArchive(again, IMPORT_PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V5_SUPER_OVER");
  }, 60_000);
});
