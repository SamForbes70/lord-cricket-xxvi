import { describe, expect, it } from "vitest";
import {
  appendDirectiveEntry, canonicalJson, EMPTY_DIRECTIVE_SHEET, emptyDirectiveJournal, emptyDirectiveJournalV4, emptyDirectiveJournalV5, upgradeDirectiveJournalToV2, type DirectiveJournal,
} from "@lcxxvi/contracts";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { createT20SuperOver, executeSuperOverCommand, MODEL_REGISTRY, rehydrateT20Session, superOverAutopilotCommand, superOverRecord, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, RequestSchema, t20ArchivePinsFor, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { RETAINED_SUPPORTED_ENGINES } from "../../apps/web/src/offline-update.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import { ballsBowled, newT2005, playOn, T2005, worldBytes, worldManifest } from "../helpers/t20-05.js";

/** ADR 051, step 6: saving, reopening and exporting a calibrated-t20-05 match, and the one rule for which archive holds it. */
const AT = "2026-12-26T00:00:00.000Z", PINS = [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS], V15 = "LC_ARCHIVE_V15_T20_SPEED_AND_BALLS";
const summaryFor = (s: T20Session): SaveSummary => ({
  saveId: "auto:t2005", kind: "AUTO", title: "T2005", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const archive = (s: T20Session, journal: DirectiveJournal | null, superOver: unknown = null) =>
  createPortableArchive(s, summaryFor(s), t20ArchivePinsFor(s.setup.versions), AT, null, null, null, superOver as never, journal);
const four = (): T20Session => {
  const ctl = createMatchController(worldBytes, worldManifest, () => "t2005-saves", () => ({ gameId: "game-four", matchId: "human-t20" }));
  const catalog = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model: "calibrated-t20-04" });
  if (r.error) throw new Error(r.error);
  return ctl.snapshot() as T20Session;
};
const part = playOn(newT2005(5, 0), () => null, (s) => ballsBowled(s) === 15);

describe("nothing can start one yet", () => {
  it("the page's start request cannot name it, and its pins follow the registry", () => {
    const catalog = createMatchController(worldBytes, worldManifest, () => "x", () => ({ gameId: "g", matchId: "m" })).handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
    const start = (model: string) => RequestSchema.safeParse({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model }).success;
    expect(start("calibrated-t20-04")).toBe(true);
    expect(start("calibrated-t20-05")).toBe(false);
    expect(GAMEPLAY_ARCHIVE_PINS.filter((p) => p.engine === "LC_T20_MATCH_V4").map((p) => [p.model, p.modelHash])).toEqual([[T2005.modelId, T2005.modelHash]]);
    expect(GAMEPLAY_ARCHIVE_PINS.filter((p) => p.model !== T2005.modelId).every((p) => p.engine === ARCHIVE_PINS.engine)).toBe(true);
    expect(RETAINED_SUPPORTED_ENGINES).toContain("LC_T20_MATCH_V4");
  });
  it("a saved one reopens only where a test or developer says so", () => {
    expect(() => rehydrateT20Session(part, worldBytes, worldManifest)).toThrow("not released");
    const again = rehydrateT20Session(structuredClone(part), worldBytes, worldManifest, { unreleased: true });
    expect(canonicalJson(again)).toBe(canonicalJson(part));
    const ball = part.events.findIndex((e) => e.type === "BALL_RECORDED"), forged = structuredClone(part);
    (forged.events[ball]!.payload as { speedTenths: number }).speedTenths += 1;
    expect(() => rehydrateT20Session(forged, worldBytes, worldManifest, { unreleased: true })).toThrow();
  });
});

describe(V15, () => {
  it("holds the match and its journal, with or without orders, and the match reopens from it", async () => {
    const teamId = part.setup.teams[0].teamId;
    const ordered = appendDirectiveEntry(emptyDirectiveJournalV5(), { kind: "SHEET", matchRevision: part.revision, teamId, sheet: { ...EMPTY_DIRECTIVE_SHEET, line: "OFF" } });
    for (const journal of [emptyDirectiveJournalV5(), ordered]) {
      const read = await readPortableArchive(await archive(part, journal), PINS);
      expect(read.manifest.archiveVersion).toBe(V15);
      expect(read.directiveJournal).toEqual(journal);
      expect(canonicalJson(read.session)).toBe(canonicalJson(part));
      expect(rehydrateT20Session(read.session, worldBytes, worldManifest, { unreleased: true }).lastEventHash).toBe(part.lastEventHash);
    }
  });
  it("holds a super over", async () => {
    const whole = playOn(newT2005(5, 0), () => null, () => false);
    const tied = { ...whole, core: { ...whole.core, result: { ...whole.core.result!, kind: "TIE" } } } as unknown as T20Session;
    let state = createT20SuperOver(tied);
    const commands = [];
    for (let c = superOverAutopilotCommand(tied, state); c; c = superOverAutopilotCommand(tied, state)) { state = executeSuperOverCommand(tied, state, c); commands.push(c); }
    const record = superOverRecord(state, commands), read = await readPortableArchive(await archive(tied, emptyDirectiveJournalV5(), record), PINS);
    expect(read.manifest.archiveVersion).toBe(V15);
    expect(read.superOverRecord).toEqual(record);
  });
  it("is the only version for one, and holds nothing else: one rule, both ways", async () => {
    const old = four();
    const JOURNALS = { none: null, v1: emptyDirectiveJournal(), v2: upgradeDirectiveJournalToV2(emptyDirectiveJournal()), v4: emptyDirectiveJournalV4(true), v5: emptyDirectiveJournalV5() };
    const order = (j: DirectiveJournal, s: T20Session) => appendDirectiveEntry(j, { kind: "SHEET", matchRevision: s.revision, teamId: s.setup.teams[0].teamId, sheet: { ...EMPTY_DIRECTIVE_SHEET, target: { bowler: "FIFTH_BOWLER", boost: 1 } } as never });
    const versionOf = async (s: T20Session, j: DirectiveJournal | null) => {
      try { return (await readPortableArchive(await archive(s, j && order(j, s)), PINS)).manifest.archiveVersion; } catch (e) { return (e as Error).message; }
    };
    const table = async (s: T20Session) => Object.fromEntries(await Promise.all(Object.entries(JOURNALS).map(async ([k, j]) => [k, await versionOf(s, j)] as const)));
    expect(await table(old)).toEqual({ none: "LC_ARCHIVE_V11_T20_EXHIBITION_MODEL", v1: "LC_ARCHIVE_V11_T20_EXHIBITION_MODEL", v2: "LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES", v4: "LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8", v5: "ARCHIVE_DIRECTIVES_VERSION_MISMATCH" });
    expect(await table(part)).toEqual({ none: "ARCHIVE_DIRECTIVES_VERSION_MISMATCH", v1: "ARCHIVE_DIRECTIVES_VERSION_MISMATCH", v2: "ARCHIVE_DIRECTIVES_VERSION_MISMATCH", v4: "ARCHIVE_DIRECTIVES_VERSION_MISMATCH", v5: V15 });
  });
  it("is refused under any older label, and an older archive under this one", async () => {
    const bytes = await archive(part, emptyDirectiveJournalV5()), old = four(), label = (v: string) => `"${v}"`;
    const relabel = (from: Uint8Array, a: string, b: string) => { const w = Math.max(a.length, b.length) + 2; if (b.length > a.length) throw new Error("label too long"); return rewriteZipEntryText(from, "manifest.json", label(a), label(b).padEnd(w)); };
    for (const other of ["LC_ARCHIVE_V1", "LC_ARCHIVE_V8_DIRECTIVES"]) await expect(readPortableArchive(relabel(bytes, V15, other), PINS)).rejects.toThrow();
    const eight = await archive(old, appendDirectiveEntry(emptyDirectiveJournalV4(true), { kind: "SHEET", matchRevision: old.revision, teamId: old.setup.teams[0].teamId, sheet: { ...EMPTY_DIRECTIVE_SHEET, line: "OFF" } }));
    await expect(readPortableArchive(relabel(eight, "LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8", V15), PINS)).rejects.toThrow("ARCHIVE_DIRECTIVES_VERSION_MISMATCH");
    await expect(readPortableArchive(bytes, [ARCHIVE_PINS, ...GAMEPLAY_ARCHIVE_PINS.filter((p) => p.model !== T2005.modelId)])).rejects.toThrow();
  });
});

it("changes nothing about calibrated-t20-04's registration", () => {
  expect(MODEL_REGISTRY["calibrated-t20-04"]).toMatchObject({ unreleased: false, bowlingPack: null, t20ExhibitionGameplay: true });
});
