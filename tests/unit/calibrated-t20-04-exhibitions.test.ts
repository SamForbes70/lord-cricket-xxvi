/**
 * calibrated-t20-04 release (docs/decisions/ADR-048-GAMEPLAY-MODEL-T20-04.md): a new standalone T20 exhibition with the
 * world's clubs is set up through LC_T20_SETUP_V3 on calibrated-t20-04; an imported-roster exhibition, a T20 scenario
 * challenge and every career, tournament, rain or player-review path keep calibrated-t20-03. Its super overs write
 * LC_T20_SUPER_OVER_RECORD_V3, and its export is LC_ARCHIVE_V11_T20_EXHIBITION_MODEL, which no older version carries.
 * Its likely total and win chance read its own measured tables (release record, section 5).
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
import {
  likelyT20Total, matchSituation, t20ChaseWinChance, t20ExpectationTableFor, t20LikelyTotalTableFor, t20WinChanceTableFor, T20_EXPECTATION_TABLE,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_03, T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN, T20_EXPECTATION_TABLE_CALIBRATED_T20_04,
  T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN,
} from "@lcxxvi/projections";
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

  it("reads its own measured tables: the captain table for the likely total, the autopilot table for the win chance", () => {
    expect(t20ExpectationTableFor("calibrated-t20-04")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_04);
    expect(t20LikelyTotalTableFor("calibrated-t20-04")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN);
    expect(t20WinChanceTableFor("calibrated-t20-04")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_04);
    // calibrated-t20-03 and synthetic-alpha-01 read exactly what they read before.
    expect(t20LikelyTotalTableFor("calibrated-t20-03")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN);
    expect(t20WinChanceTableFor("calibrated-t20-03")).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03);
    expect(t20LikelyTotalTableFor("synthetic-alpha-01")).toBe(T20_EXPECTATION_TABLE);
    const input = { format: "T20" as const, runs: 45, wickets: 1, legalBalls: 36, targetToWin: null, lastWicket: null, partnershipKnown: false, matchComplete: false };
    const situation = matchSituation({ ...input, modelId: "calibrated-t20-04" })!;
    expect(situation.projectedTotal).toBe(likelyT20Total(45, 1, 36, T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN));
    expect(situation.facts).toContain(`Likely total about ${situation.projectedTotal}`);
  });

  it("its tables are generated data with their provenance: model, hash, the corpus, 100 innings", () => {
    for (const [table, version, file, flags] of [
      [T20_EXPECTATION_TABLE_CALIBRATED_T20_04, "LC_T20_EXPECTATION_TABLE_C04_V1", "calibrated-t20-04", "--model=calibrated-t20-04\\."],
      [T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN, "LC_T20_EXPECTATION_TABLE_C04_CAPTAIN_V1", "calibrated-t20-04-captain", "--model=calibrated-t20-04 --driver=captain\\."],
    ] as const) {
      expect(table.version).toBe(version);
      expect(table.modelId).toBe("calibrated-t20-04");
      expect(table.modelHash).toBe(EXHIBITION_T20_MODEL_HASH);
      expect(table.inputCorpusSha256).toBe(T20_EXPECTATION_TABLE.inputCorpusSha256);
      expect(table.innings).toBe(100);
      expect(table.rows).toHaveLength(20);
      expect(table.rows[0]![0]!.n).toBe(100);
      expect(readFileSync(`packages/projections/src/t20-expectation-table-${file}.ts`, "utf8"))
        .toMatch(new RegExp(`^/\\*\\*\\r?\\n \\* GENERATED by scripts/pavilion-t20-expectation\\.ts ${flags}`));
    }
    expect(T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN.captain).toBe("LC_T20_TACTICAL_CAPTAIN_V6");
    // Mean first innings: 137.7 under the autopilot, 152.1 under the computer captain.
    expect(T20_EXPECTATION_TABLE_CALIBRATED_T20_04.rows[0]![0]!.meanX10).toBe(1377);
    expect(T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN.rows[0]![0]!.meanX10).toBe(1521);
  });

  it("the win chance ships the table with the best recorded Brier score on both sets of chases, unrecalibrated", () => {
    const file = (name: string) => JSON.parse(readFileSync(`docs/pavilion/b9/win-chance-evaluation-calibrated-t20-04${name}.json`, "utf8"));
    for (const chases of ["", "-captain-chases"]) {
      const own = file(chases), captain = file(`${chases}-captain-table`), c03 = file(`${chases}-c03-table`);
      for (const e of [own, captain, c03]) {
        expect(e.model).toBe("calibrated-t20-04");
        expect(e.modelHash).toBe(EXHIBITION_T20_MODEL_HASH);
        expect(e.chases).toBe(100);
      }
      expect(own.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_04.version);
      expect(captain.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN.version);
      expect(c03.table).toBe(T20_EXPECTATION_TABLE_CALIBRATED_T20_03.version);
      expect(own.brier.raw).toBeLessThan(own.brier.baseRate);
      expect(own.brier.raw).toBeLessThan(captain.brier.raw);
      expect(own.brier.raw).toBeLessThan(c03.brier.raw);
      // B9's rule: ship a recalibration only if it improves the held-out score in both folds. Here it worsens both.
      for (const fold of own.crossValidation) expect(fold.recalibrated).toBeGreaterThan(fold.raw);
    }
  });

  it("the recorded fixed-state comparison is what the committed tables give", () => {
    const compare = JSON.parse(readFileSync("docs/pavilion/stage-c/c6-t2004-release/projection-compare.json", "utf8"));
    expect(compare.version).toBe("LC_C6_T2004_PROJECTION_COMPARE_V1");
    const tables = {
      "calibrated-t20-03": T20_EXPECTATION_TABLE_CALIBRATED_T20_03, "calibrated-t20-03-captain": T20_EXPECTATION_TABLE_CALIBRATED_T20_03_CAPTAIN,
      "calibrated-t20-04": T20_EXPECTATION_TABLE_CALIBRATED_T20_04, "calibrated-t20-04-captain": T20_EXPECTATION_TABLE_CALIBRATED_T20_04_CAPTAIN,
    } as const;
    for (const row of compare.likelyTotal)
      for (const [model, table] of Object.entries(tables)) expect(row.byModel[model].likelyTotal).toBe(likelyT20Total(row.runs, row.wickets, row.legalBalls, table));
    for (const row of compare.chaseWinChance)
      for (const [model, table] of Object.entries(tables)) expect(row.byModel[model].shownPercent).toBe(t20ChaseWinChance(row.runsNeeded, row.wickets, row.legalBalls, table));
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
