/**
 * Calibrated one-day model release, exhibitions (docs/decisions/ADR-045-GAMEPLAY-MODEL-ONE-DAY.md): a standalone one-day
 * exhibition with the world's clubs started with the one-day gameplay model is set up through LC_ODI_SETUP_V2 and records
 * calibrated-odi-01; an imported-roster one-day match and every existing one-day match keep synthetic-alpha-01 (V1). An
 * export of a calibrated one-day match is LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL, and files written by main at bbf6b0e still
 * load, continue and re-export unchanged. Since ADR 052 a new exhibition starts through LC_ODI_SETUP_V3 on LC_ODI_MATCH_V2
 * (odi-moments-page.test.ts); a scenario still starts as every older match did, and `OLDER` below starts one that way.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { canonicalJson, WorldPackSchema, type SuperOverCommand } from "@lcxxvi/contracts";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import {
  GAMEPLAY_ODI_MODEL_HASH, GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_T20_MODEL_ID, canonicalStateBytes, createStagedRosterPack, createT20SuperOver,
  executeODICommand, executeSuperOverCommand, odiFixtureAutopilotStep, projectODIScorecard, rehydrateODISession, sha256Hex,
  superOverAutopilotCommand, superOverRecord, verifySuperOverRecord, type ODISession,
} from "@lcxxvi/simulation";
import { MODEL_PACK_SHA256 } from "@lcxxvi/data";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { createDiagnostic } from "../../apps/web/src/match/diagnostic-export.js";
import { superOverEligible } from "../../apps/web/src/match/super-over-runtime.js";
import { scorecardRows } from "../../apps/web/src/match/scorecard-export.js";
import { matchEngineLabel } from "../../apps/web/src/match/model-label.js";
import { modelLabel } from "../../apps/web/src/match/delivery-inspector-text.js";
import { createNewGameWorldCopy } from "../../apps/web/src/world/new-game-world.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import {
  ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, ODI_GAMEPLAY_ARCHIVE_PINS, ODI_MOMENT_ARCHIVE_PINS, ODI_PINS, RED5_ARCHIVE_PINS, RequestSchema, UI_VERSION,
  odiArchivePinsFor, type Response,
} from "../../apps/web/src/match/protocol.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
/** What the worker accepts on import (match.worker.ts, IMPORT_SAVE), less the roster policies this file does not need. */
const IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, ...ODI_GAMEPLAY_ARCHIVE_PINS, RED5_ARCHIVE_PINS];
/** The reader of main at bbf6b0e: no one-day gameplay pins. */
const MAIN_IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS];
/** The LC_ODI_SETUP_V2 match every one-day exhibition was before ADR 052. */
const OLDER = { scenario: true };
const sha = (v: unknown) => sha256Hex(canonicalStateBytes(v));

type Ctl = ReturnType<typeof createODIMatchController>;
function controller(seed = "odi-rollout-seed", gameId = "game-odi-rollout"): Ctl {
  return createODIMatchController(worldBytes, manifest, () => seed, () => ({ gameId, matchId: "human-odi" }));
}
function start(ctl: Ctl, model: boolean, extra: Record<string, unknown> = {}): Response {
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  return ctl.handle({
    version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id,
    ...(model ? { model: GAMEPLAY_ODI_MODEL_ID } : {}), ...extra,
  });
}
/** Plays `n` more engine commands with the fixture autopilot, then restores the result as a reload would. */
function play(ctl: Ctl, n: number): ODISession {
  let s = ctl.snapshot()!;
  for (let i = 0; i < n && s.core.phase !== "COMPLETE"; i++) s = executeODICommand(s, odiFixtureAutopilotStep(s)).session;
  ctl.restore(s);
  return ctl.snapshot()!;
}
function summaryFor(s: ODISession): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "One-day rollout", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: "2026-12-03T00:00:00.000Z", completed: s.core.phase === "COMPLETE",
  };
}

describe("new standalone one-day exhibitions use calibrated-odi-01", () => {
  it("a one-day exhibition records calibrated-odi-01 through an LC_ODI_SETUP_V3 request, and plays", () => {
    const ctl = controller();
    const r = start(ctl, true);
    expect(r.error).toBeNull();
    const s = ctl.snapshot()!;
    expect([s.setup.versions.model, s.setup.versions.modelHash, s.executionManifest.modelHash]).toEqual([GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_ODI_MODEL_HASH, GAMEPLAY_ODI_MODEL_HASH]);
    for (const [key, value] of Object.entries(ODI_PINS)) if (key !== "modelHash") expect(s.executionManifest[key as keyof typeof s.executionManifest]).toBe(key === "engine" ? "LC_ODI_MATCH_V2" : value);
    expect(s.setup.setupVersion).toBe("LC_ODI_SETUP_V3");
    expect(r.view!.modelId).toBe(GAMEPLAY_ODI_MODEL_ID);
    const played = play(ctl, 60);
    expect(played.events.length).toBeGreaterThan(20);
    expect(canonicalJson(rehydrateODISession(structuredClone(played), worldBytes, manifest))).toBe(canonicalJson(played));
  });

  it("without the model a START is synthetic-alpha-01 (V1), exactly as before", () => {
    const ctl = controller();
    expect(start(ctl, false).error).toBeNull();
    const s = ctl.snapshot()!;
    expect([s.setup.versions.model, s.setup.versions.modelHash, s.executionManifest.modelHash]).toEqual(["synthetic-alpha-01", MODEL_PACK_SHA256, MODEL_PACK_SHA256]);
    const calibrated = controller();
    start(calibrated, true);
    expect(play(calibrated, 40).lastEventHash).not.toBe(play(ctl, 40).lastEventHash);
  });

  it("an edited world copy and (ADR 047) an imported roster take the model; the T20 controller and red-ball refuse it", () => {
    const base = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
    const draft = structuredClone(base);
    draft.players[0]!.name = "A new name";
    const copy = createNewGameWorldCopy(draft, base);
    const edited = controller();
    expect(start(edited, true, { worldCopy: copy }).error).toBeNull();
    expect(edited.snapshot()!.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);

    const world = JSON.parse(new TextDecoder().decode(worldBytes));
    const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
    const roster = createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "test", world: { ...world, players } }), world.rulesIds, ["stock"]);
    const rosterCtl = controller();
    // ADR 047: an imported-roster one-day exhibition now takes the model (tests/unit/rollout-odi-remaining.test.ts);
    // before, this START was refused.
    expect(start(rosterCtl, true, { rosterPack: roster }).error).toBeNull();
    expect(rosterCtl.snapshot()!.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
    // Without the model an imported-roster one-day match starts on synthetic-alpha-01, as before.
    const rosterV1 = controller();
    expect(start(rosterV1, false, { rosterPack: roster }).error).toBeNull();
    expect(rosterV1.snapshot()!.setup.versions.model).toBe("synthetic-alpha-01");

    const odiWithT20 = controller();
    expect(start(odiWithT20, false, { model: GAMEPLAY_T20_MODEL_ID }).error).toMatch(/cannot use the T20 match engine/);
    const t20 = createMatchController(worldBytes, manifest, () => "s", () => ({ gameId: "g", matchId: "m" }));
    const tb = t20.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
    expect(t20.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
      selections: [tb.catalog!.teams[0]!.suggested, tb.catalog!.teams[1]!.suggested], groundId: "ground-01", model: GAMEPLAY_ODI_MODEL_ID }).error)
      .toMatch(/cannot use the one-day match engine/);
    const red = createRed5MatchController(worldBytes, manifest, () => "s", () => ({ gameId: "g", matchId: "m" }));
    const rb = red.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
    expect(red.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "RED_BALL",
      selections: [rb.catalog!.teams[0]!.suggested, rb.catalog!.teams[1]!.suggested], groundId: "ground-01", model: GAMEPLAY_ODI_MODEL_ID }).error)
      .toMatch(/synthetic match engine only/);
    // Only the two gameplay models' ids are valid in a START; anything else is refused by the schema.
    for (const model of ["calibrated-t20-01", "calibrated-t20-02", "synthetic-alpha-01", "calibrated-odi-02"])
      expect(RequestSchema.safeParse({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI",
        selections: [], groundId: "g", model }).success).toBe(false);
  });

  it("a resumed match never changes model: calibrated stays calibrated and V1 stays V1", () => {
    for (const model of [true, false]) {
      const first = controller();
      start(first, model);
      const saved = structuredClone(play(first, 30));
      const resumed = controller("another-seed", "game-other");
      resumed.restore(saved);
      expect(resumed.snapshot()!.setup.versions.model).toBe(model ? GAMEPLAY_ODI_MODEL_ID : "synthetic-alpha-01");
      expect(play(resumed, 20).lastEventHash).toBe(play(first, 20).lastEventHash);
    }
  });
});

describe("exports: LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL", () => {
  it("a calibrated one-day match exports as V9 (plain, edited world, delegation) and imports on its own model", async () => {
    const ctl = controller();
    start(ctl, true, OLDER);
    const s = play(ctl, 40);
    const pins = odiArchivePinsFor(s.setup.versions);
    expect(pins).toEqual({ ...ODI_ARCHIVE_PINS, model: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH });
    const journal = { version: "LC_DELEGATION_JOURNAL_V1", changes: [{ commandId: "delegate-1", expectedRevision: 0,
      matchRevision: s.revision, teamId: s.setup.teams[0].teamId, categories: ["BOWLER"] }] };
    const base = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
    const draft = structuredClone(base);
    draft.players[0]!.name = "A new name";
    const copy = createNewGameWorldCopy(draft, base);
    for (const [world, delegation] of [[null, null], [copy, null], [null, journal], [copy, journal]] as const) {
      const bytes = await createPortableArchive(s, summaryFor(s), pins, "2026-12-03T00:00:00.000Z", world, null, delegation);
      const read = await readPortableArchive(bytes, IMPORT_PINS);
      expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL");
      expect(read.manifest.saveSchema).toBe(world ? "LC_SAVE_V2_PRESENTATION" : "LC_SAVE_V1");
      expect(read.manifest.pins).toEqual(pins);
      expect(read.worldCopy).toEqual(world);
      expect(read.delegationJournal).toEqual(delegation);
      const imported = controller("unused", "game-imported");
      imported.restore(read.session);
      expect(imported.snapshot()!.setup.versions.model).toBe(GAMEPLAY_ODI_MODEL_ID);
      expect(canonicalJson(imported.snapshot())).toBe(canonicalJson(s));
      // Re-exported, it is the same file.
      expect(await createPortableArchive(imported.snapshot(), summaryFor(s), pins, "2026-12-03T00:00:00.000Z", world, null, delegation)).toEqual(bytes);
    }
  });

  it("no version can carry another's matches, and the reader of main refuses V9", async () => {
    const calibrated = controller();
    start(calibrated, true, OLDER);
    const c = play(calibrated, 30);
    const synthetic = controller();
    start(synthetic, false);
    const v = play(synthetic, 30);
    await expect(createPortableArchive(c, summaryFor(c), ODI_ARCHIVE_PINS, "2026-12-03T00:00:00.000Z")).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    await expect(createPortableArchive(v, summaryFor(v), ODI_GAMEPLAY_ARCHIVE_PINS[0]!, "2026-12-03T00:00:00.000Z")).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    // A one-day match under the T20 gameplay pins (V6 is T20 only) is refused.
    await expect(createPortableArchive(c, summaryFor(c), { ...ODI_ARCHIVE_PINS, model: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_ARCHIVE_PINS.find((p) => p.model === GAMEPLAY_T20_MODEL_ID)!.modelHash }, "2026-12-03T00:00:00.000Z"))
      .rejects.toThrow("ARCHIVE_MODEL_PINS_MISMATCH");
    const v9 = await createPortableArchive(c, summaryFor(c), odiArchivePinsFor(c.setup.versions), "2026-12-03T00:00:00.000Z");
    // V9 relabelled V6 (same length) is refused: V6 holds T20 matches only. V9 relabelled V1 is refused too.
    await expect(readPortableArchive(rewriteZipEntryText(v9, "manifest.json", '"LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL"', '"LC_ARCHIVE_V6_GAMEPLAY_MODEL"    '), IMPORT_PINS))
      .rejects.toThrow(/ARCHIVE_MODEL_PINS_MISMATCH|ARCHIVE_PINS_UNSUPPORTED/);
    await expect(readPortableArchive(rewriteZipEntryText(v9, "manifest.json", '"LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL"', `"LC_ARCHIVE_V1"${" ".repeat(19)}`), IMPORT_PINS))
      .rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    const v1 = await createPortableArchive(v, summaryFor(v), ODI_ARCHIVE_PINS, "2026-12-03T00:00:00.000Z");
    expect((await readPortableArchive(v1, IMPORT_PINS)).manifest.archiveVersion).toBe("LC_ARCHIVE_V1");
    // The reader of main at bbf6b0e has no one-day gameplay pins, so it refuses a V9 file.
    await expect(readPortableArchive(v9, MAIN_IMPORT_PINS)).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
  });

  it("exports written by main at bbf6b0e load, continue and re-export exactly as before, on synthetic-alpha-01", async () => {
    const dir = "tests/fixtures/calibrated-odi-01/main-bbf6b0e";
    const expected = JSON.parse(readFileSync(`${dir}/expected.json`, "utf8"));
    const pinned: Record<string, [string, string]> = {
      "odi-v1-partway": ["1d31b8dae95bb26b541d17f54438e59fc2aa6fd43c6c8a7825b5e870d36f5840", "LC_ARCHIVE_V1"],
      "odi-v5-super-over": ["852f36310bab24e73dad27fbe796bb894bb7b0266d4334caf2d3610e2e4c10c8", "LC_ARCHIVE_V5_SUPER_OVER"],
    };
    for (const [name, [fileSha, version]] of Object.entries(pinned)) {
      const bytes = new Uint8Array(readFileSync(`${dir}/${name}.lcxxvi`));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(fileSha);
      const read = await readPortableArchive(bytes, IMPORT_PINS);
      expect(read.manifest.archiveVersion).toBe(version);
      expect(read.manifest.pins).toEqual(ODI_ARCHIVE_PINS);
      const ctl = controller("unused", "game-imported");
      ctl.restore(read.session);
      expect(canonicalJson(ctl.snapshot())).toBe(canonicalJson(read.session));
      // Re-exported with the same summary and time, it is byte for byte the same file.
      const again = await createPortableArchive(ctl.snapshot(), read.summary, odiArchivePinsFor((read.session as ODISession).setup.versions), read.manifest.exportedAt,
        read.worldCopy, null, read.delegationJournal, read.superOverRecord);
      expect(again).toEqual(bytes);
      if (name === "odi-v1-partway") {
        // Carried on to the end with the fixture autopilot V1, it finishes exactly as main finished it.
        const finished = play(ctl, 2000);
        expect(finished.setup.versions.model).toBe("synthetic-alpha-01");
        expect([finished.lastEventHash, finished.events.length, sha(projectODIScorecard(finished))])
          .toEqual([expected.partway.finishedLastEventHash, expected.partway.finishedEventCount, expected.partway.finishedScorecardSha256]);
      } else {
        expect(read.superOverRecord).toEqual(expected.tie.superOverRecord);
        expect(read.superOverRecord!.schemaId).toBe("LC_ODI_SUPER_OVER_RECORD_V1");
        verifySuperOverRecord(ctl.snapshot()!, read.superOverRecord);
      }
    }
  }, 120_000);
});

describe("diagnostics, labels and super overs", () => {
  it("a calibrated one-day match's diagnostic is V2 naming its model; a synthetic-alpha-01 match's is V1, unchanged", async () => {
    const calibrated = controller();
    start(calibrated, true);
    const report = JSON.parse(new TextDecoder().decode((await createDiagnostic(play(calibrated, 10), null)).bytes));
    expect(report).toMatchObject({ version: "LC_MATCH_DIAGNOSTIC_V2", model: GAMEPLAY_ODI_MODEL_ID, format: "ODI" });
    expect(report).not.toHaveProperty("modelStatus");
    const synthetic = controller();
    start(synthetic, false);
    expect(JSON.parse(new TextDecoder().decode((await createDiagnostic(play(synthetic, 10), null)).bytes)))
      .toMatchObject({ version: "LC_MATCH_DIAGNOSTIC_V1", modelStatus: "SYNTHETIC_ALPHA", format: "ODI" });
  });

  it("labels the one-day match engine plainly, in the scorecard and the delivery inspector", () => {
    expect(matchEngineLabel(GAMEPLAY_ODI_MODEL_ID)).toBe("calibrated one-day 2026 (calibrated-odi-01)");
    expect(modelLabel(GAMEPLAY_ODI_MODEL_ID)).toBe("Calibrated one-day model (calibrated-odi-01)");
    const ctl = controller();
    start(ctl, true);
    play(ctl, 4000);
    const view = ctl.currentResponse("ui-9").view!;
    expect(scorecardRows(view)[0]).toEqual(["Match", "Format", "ODI", "Rules", "LC_ODI_01", "Model", "calibrated one-day 2026 (calibrated-odi-01)"]);
  }, 60_000);

  it("a tied calibrated one-day match plays its super overs on calibrated-odi-01 (record V2) and travels in its archive", async () => {
    for (const [extra, version, pins] of [[OLDER, "LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL", IMPORT_PINS], [{}, "LC_ARCHIVE_V17_ODI_MOMENTS", ODI_MOMENT_ARCHIVE_PINS]] as const) {
      // TIE_SEED ties with the fixture autopilot on calibrated-odi-01 (default identity, suggested elevens, ground-01).
      const ctl = controller(TIE_SEED, "game-odi-c01-tie");
      expect(start(ctl, true, extra).error).toBeNull();
      const s = play(ctl, 4000);
      expect(s.core.result?.kind).toBe("TIE");
      expect(superOverEligible(s, false)).toBe(true);
      let state = createT20SuperOver(s);
      expect(state.gameplayModel).toEqual({ modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH });
      const commands: SuperOverCommand[] = [];
      for (let c = superOverAutopilotCommand(s, state); c; c = superOverAutopilotCommand(s, state)) { commands.push(c); state = executeSuperOverCommand(s, state, c); }
      expect(state.phase).toBe("COMPLETE");
      const record = superOverRecord(state, commands);
      expect(record).toMatchObject({ schemaId: "LC_ODI_SUPER_OVER_RECORD_V2", modelId: GAMEPLAY_ODI_MODEL_ID, modelHash: GAMEPLAY_ODI_MODEL_HASH });
      expect(verifySuperOverRecord(s, record)).toEqual(state);
      // A V1 record for this match, or a V2 record naming another model, is refused.
      expect(() => verifySuperOverRecord(s, { ...record, schemaId: "LC_ODI_SUPER_OVER_RECORD_V1", modelId: undefined, modelHash: undefined })).toThrow();
      const archive = await createPortableArchive(s, summaryFor(s), odiArchivePinsFor(s.setup.versions, s.setup.setupVersion), "2026-12-03T00:00:00.000Z", null, null, null, record);
      const read = await readPortableArchive(archive, pins);
      expect(read.manifest.archiveVersion).toBe(version);
      expect(read.superOverRecord).toEqual(record);
    }
  }, 120_000);
});

const TIE_SEED = "lc-odi-c01-tie-105";
