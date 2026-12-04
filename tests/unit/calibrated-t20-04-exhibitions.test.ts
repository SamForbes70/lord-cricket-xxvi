/**
 * calibrated-t20-04 release (docs/decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md): a new standalone T20 exhibition with the
 * world's clubs is set up through LC_T20_SETUP_V3 on calibrated-t20-04; an imported-roster exhibition, a T20 scenario
 * challenge and every career, tournament, rain or player-review path keep calibrated-t20-03. Its super overs write
 * LC_T20_SUPER_OVER_RECORD_V3, and its export is LC_ARCHIVE_V11_T20_EXHIBITION_MODEL, which no older version carries.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  appendDirectiveEntry, canonicalJson, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournal, WorldPackSchema, type SuperOverCommand,
} from "@lcxxvi/contracts";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { CALIBRATED_T20_04_MODEL_HASH } from "@lcxxvi/data";
import {
  EXHIBITION_T20_MODEL_HASH, EXHIBITION_T20_MODEL_ID, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, MODEL_REGISTRY, createStagedRosterPack,
  createT20SuperOver, executeSuperOverCommand, executeT20Command, fixtureAutopilotStep, rehydrateT20Session, superOverAutopilotCommand,
  superOverRecord, superOverStateSha256, validateT20MatchSetup, verifySuperOverRecord, type T20Session,
} from "@lcxxvi/simulation";
import { t20ExpectationTableFor, t20LikelyTotalTableFor, t20WinChanceTableFor } from "@lcxxvi/projections";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { scenarioPackEleven } from "../../apps/web/src/match/scenario-runtime.js";
import { superOverEligible } from "../../apps/web/src/match/super-over-runtime.js";
import { matchEngineLabel } from "../../apps/web/src/match/model-label.js";
import { createNewGameWorldCopy } from "../../apps/web/src/world/new-game-world.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import {
  ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS, RequestSchema, UI_VERSION, t20ArchivePinsFor, type Response,
} from "../../apps/web/src/match/protocol.js";

const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const IMPORT_PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS, RED5_ARCHIVE_PINS];
const AT = "2026-12-04T00:00:00.000Z";

type Ctl = ReturnType<typeof createMatchController>;
function controller(seed = "t2004-release-seed", gameId = "game-t2004-release"): Ctl {
  return createMatchController(worldBytes, manifest, () => seed, () => ({ gameId, matchId: "human-t20" }));
}
function start(ctl: Ctl, model: string | null, extra: Record<string, unknown> = {}): Response {
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  return ctl.handle({
    version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id, ...(model ? { model } : {}), ...extra,
  });
}
function play(ctl: Ctl, n: number): T20Session {
  let s = ctl.snapshot()!;
  for (let i = 0; i < n && s.core.phase !== "COMPLETE"; i++) s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  ctl.restore(s);
  return ctl.snapshot()!;
}
function summaryFor(s: T20Session): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "calibrated-t20-04", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
  };
}
/** Seed lc-tie-c04-45: the fixture autopilot finishes this calibrated-t20-04 exhibition (scenario elevens, ground-03) tied. */
function tiedMatch(): T20Session {
  const ctl = createMatchController(worldBytes, manifest, () => "lc-tie-c04-45", () => ({ gameId: "game-calibrated-tie-spec", matchId: "human-t20" }));
  const catalog = ctl.currentResponse("ui-0").catalog!;
  const eleven = (id: string) => scenarioPackEleven(catalog.teams.find((t) => t.id === id)!);
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20",
    selections: [eleven("team-03"), eleven("team-06")], groundId: "ground-03", model: EXHIBITION_T20_MODEL_ID });
  if (r.error) throw new Error(r.error);
  let s = ctl.snapshot()!;
  while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  expect(s.core.result?.kind).toBe("TIE");
  return s;
}

describe("calibrated-t20-04: new standalone T20 exhibitions", () => {
  it("a new exhibition with the world's clubs records calibrated-t20-04 through LC_T20_SETUP_V3, plays and reloads", () => {
    const ctl = controller();
    expect(start(ctl, EXHIBITION_T20_MODEL_ID).error ?? null).toBeNull();
    const s = play(ctl, 60);
    expect(s.setup.versions.model).toBe("calibrated-t20-04");
    expect(s.setup.versions.modelHash).toBe(CALIBRATED_T20_04_MODEL_HASH);
    expect(s.executionManifest.modelHash).toBe(EXHIBITION_T20_MODEL_HASH);
    // A reload rebuilds it from its own record, on its own model.
    const again = rehydrateT20Session(JSON.parse(JSON.stringify(s)), worldBytes, manifest);
    expect(canonicalJson(again)).toBe(canonicalJson(s));
    expect(matchEngineLabel("calibrated-t20-04")).toBe("calibrated 2026, fourth version (calibrated-t20-04)");
  });

  it("shows no likely total or win chance until its own tables are measured, as C8 decided for any unmeasured model", () => {
    for (const table of [t20ExpectationTableFor, t20LikelyTotalTableFor, t20WinChanceTableFor]) {
      expect(table("calibrated-t20-04")).toBeNull();
      expect(table("calibrated-t20-03")?.version).toMatch(/^LC_T20_EXPECTATION_TABLE_C03/);
    }
  });

  it("calibrated-t20-03 is still accepted for scenarios and imported rosters; calibrated-t20-04 is refused with a roster", () => {
    const ctl = controller();
    start(ctl, GAMEPLAY_T20_MODEL_ID);
    expect(ctl.snapshot()!.setup.versions.model).toBe("calibrated-t20-03");
    const world = JSON.parse(new TextDecoder().decode(worldBytes));
    const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
    const roster = createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "test", world: { ...world, players } }), world.rulesIds, ["stock"]);
    const rosterCtl = controller();
    const refused = start(rosterCtl, EXHIBITION_T20_MODEL_ID, { rosterPack: roster });
    expect(refused.error).toMatch(/imported-roster match keeps/);
    expect(rosterCtl.snapshot()).toBeNull();
    // Only registered gameplay ids are valid requests; research ids are refused by the schema.
    expect(RequestSchema.safeParse({ version: UI_VERSION, requestId: "x", expectedRevision: 0, type: "START", format: "T20",
      selections: [{}, {}], groundId: "g", model: "calibrated-t20-04-c4" }).success).toBe(false);
  });

  it("each set-up version names only its own models", () => {
    const ctl = controller();
    start(ctl, EXHIBITION_T20_MODEL_ID);
    const setupBase = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
    const v3 = { ...setupBase, setupVersion: "LC_T20_SETUP_V3", setup: { ...setupBase.setup, modelId: "calibrated-t20-04" }, modelHash: EXHIBITION_T20_MODEL_HASH };
    expect(validateT20MatchSetup(v3, worldBytes, manifest).versions.model).toBe("calibrated-t20-04");
    // V2 never names calibrated-t20-04, and V3 never names another model.
    expect(() => validateT20MatchSetup({ ...v3, setupVersion: "LC_T20_SETUP_V2" }, worldBytes, manifest)).toThrow();
    expect(() => validateT20MatchSetup({ ...v3, setup: { ...v3.setup, modelId: "calibrated-t20-03" }, modelHash: GAMEPLAY_T20_MODEL_HASH }, worldBytes, manifest)).toThrow();
    expect(() => validateT20MatchSetup({ ...v3, setup: { ...v3.setup, modelId: "synthetic-alpha-01" }, modelHash: MODEL_REGISTRY["synthetic-alpha-01"].modelHash }, worldBytes, manifest)).toThrow();
  });
});

describe("calibrated-t20-04: exports (LC_ARCHIVE_V11_T20_EXHIBITION_MODEL)", () => {
  it("exports as V11 with each optional file, and imports on its own model", async () => {
    const ctl = controller();
    start(ctl, EXHIBITION_T20_MODEL_ID);
    const s = play(ctl, 40);
    const pins = t20ArchivePinsFor(s.setup.versions);
    expect(pins).toEqual({ ...ARCHIVE_PINS, model: "calibrated-t20-04", modelHash: EXHIBITION_T20_MODEL_HASH });
    const delegation = { version: "LC_DELEGATION_JOURNAL_V1", changes: [{ commandId: "delegate-1", expectedRevision: 0,
      matchRevision: s.revision, teamId: s.setup.teams[0].teamId, categories: ["BOWLER"] }] };
    const journal = appendDirectiveEntry(emptyDirectiveJournal(), { kind: "SHEET", matchRevision: s.revision, teamId: s.setup.teams[0].teamId, sheet: EMPTY_DIRECTIVE_SHEET });
    const base = WorldPackSchema.parse(JSON.parse(new TextDecoder().decode(worldBytes)));
    const draft = structuredClone(base);
    draft.players[0]!.name = "A new name";
    const copy = createNewGameWorldCopy(draft, base);
    for (const [world, deleg, directives] of [[null, null, null], [copy, delegation, null], [null, null, journal], [copy, delegation, journal]] as const) {
      const bytes = await createPortableArchive(s, summaryFor(s), pins, AT, world, null, deleg, null, directives);
      const read = await readPortableArchive(bytes, IMPORT_PINS);
      expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V11_T20_EXHIBITION_MODEL");
      expect(read.manifest.saveSchema).toBe(world ? "LC_SAVE_V2_PRESENTATION" : "LC_SAVE_V1");
      expect(read.manifest.pins).toEqual(pins);
      expect(read.worldCopy).toEqual(world);
      expect(read.delegationJournal).toEqual(deleg);
      expect(read.directiveJournal).toEqual(directives);
      const imported = controller("unused", "game-imported");
      imported.restore(read.session);
      expect(imported.snapshot()!.setup.versions.model).toBe("calibrated-t20-04");
      expect(canonicalJson(imported.snapshot())).toBe(canonicalJson(s));
    }
  });

  it("no older version carries a calibrated-t20-04 match, and V11 carries nothing else", async () => {
    const c04 = controller();
    start(c04, EXHIBITION_T20_MODEL_ID);
    const s = play(c04, 20);
    const c03 = controller();
    start(c03, GAMEPLAY_T20_MODEL_ID);
    const t = play(c03, 20);
    // calibrated-t20-03 exhibitions still export as V6.
    expect((await readPortableArchive(await createPortableArchive(t, summaryFor(t), t20ArchivePinsFor(t.setup.versions), AT), IMPORT_PINS)).manifest.archiveVersion)
      .toBe("LC_ARCHIVE_V6_GAMEPLAY_MODEL");
    await expect(createPortableArchive(s, summaryFor(s), ARCHIVE_PINS, AT)).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    await expect(createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(t.setup.versions), AT)).rejects.toThrow("ARCHIVE_MODEL_PINS_MISMATCH");
    const v11 = await createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(s.setup.versions), AT);
    const v6 = await createPortableArchive(t, summaryFor(t), t20ArchivePinsFor(t.setup.versions), AT);
    // Relabelled V6 or V8 (padded with JSON whitespace, as the zip rewrite keeps each entry's length): refused.
    const label = '"LC_ARCHIVE_V11_T20_EXHIBITION_MODEL"';
    await expect(readPortableArchive(rewriteZipEntryText(v11, "manifest.json", label, `"LC_ARCHIVE_V6_GAMEPLAY_MODEL"${" ".repeat(7)}`), IMPORT_PINS)).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    await expect(readPortableArchive(rewriteZipEntryText(v11, "manifest.json", label, `"LC_ARCHIVE_V8_DIRECTIVES"${" ".repeat(11)}`), IMPORT_PINS)).rejects.toThrow(/ARCHIVE_MODEL_VERSION_MISMATCH|ARCHIVE_DIRECTIVES_FILE_MISMATCH/);
    // A calibrated-t20-03 V6 file relabelled V11 is refused.
    await expect(readPortableArchive(rewriteZipEntryText(v6, "manifest.json", '"LC_ARCHIVE_V6_GAMEPLAY_MODEL","embeddedPacks":[],"exportedAt":"2026-12-04T00:00:00.000Z"',
      '"LC_ARCHIVE_V11_T20_EXHIBITION_MODEL","embeddedPacks":[],"exportedAt":"2026-12-04T00:00Z"'), IMPORT_PINS)).rejects.toThrow("ARCHIVE_MODEL_VERSION_MISMATCH");
    // The reader of the build before this change (no calibrated-t20-04 pins) refuses a V11 file.
    await expect(readPortableArchive(v11, IMPORT_PINS.filter((p) => p.model !== "calibrated-t20-04"))).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
  });

  it("a tied calibrated-t20-04 match plays its super overs on its own model (record V3) and travels in V11", async () => {
    const s = tiedMatch();
    expect(s.setup.versions.model).toBe("calibrated-t20-04");
    expect(superOverEligible(s, false)).toBe(true);
    let state = createT20SuperOver(s);
    const commands: SuperOverCommand[] = [];
    for (let c = superOverAutopilotCommand(s, state); c; c = superOverAutopilotCommand(s, state)) {
      commands.push(c);
      state = executeSuperOverCommand(s, state, c);
    }
    expect(state.phase).toBe("COMPLETE");
    expect(state.gameplayModel).toEqual({ modelId: "calibrated-t20-04", modelHash: EXHIBITION_T20_MODEL_HASH });
    const record = superOverRecord(state, commands);
    expect(record).toMatchObject({ schemaId: "LC_T20_SUPER_OVER_RECORD_V3", modelId: "calibrated-t20-04", modelHash: EXHIBITION_T20_MODEL_HASH });
    expect(superOverStateSha256(verifySuperOverRecord(s, record))).toBe(record.stateSha256);
    // A V2-shaped record cannot claim a calibrated-t20-04 match.
    expect(() => verifySuperOverRecord(s, { ...record, schemaId: "LC_T20_SUPER_OVER_RECORD_V2" } as never)).toThrow();
    const bytes = await createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(s.setup.versions), AT, null, null, null, record);
    const read = await readPortableArchive(bytes, IMPORT_PINS);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V11_T20_EXHIBITION_MODEL");
    expect(Object.keys(read.manifest.files).sort()).toEqual(["events.ndjson", "game.json", "super-over.json"]);
    expect(read.superOverRecord).toEqual(record);
    expect(superOverStateSha256(verifySuperOverRecord(read.session as T20Session, read.superOverRecord))).toBe(record.stateSha256);
  }, 120_000);
});
