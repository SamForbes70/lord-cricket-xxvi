import { describe, expect, it } from "vitest";
import { appendDirectiveEntry, canonicalJson, emptyODIDirectiveJournal, emptyDirectiveJournalV5, type DirectiveJournal } from "@lcxxvi/contracts";
import { createPortableArchive, readPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { createT20SuperOver, executeSuperOverCommand, rehydrateODISession, superOverAutopilotCommand, superOverRecord, type ODISession } from "@lcxxvi/simulation";
import { ODI_GAMEPLAY_ARCHIVE_PINS, odiArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";
import { named, nameWith, playOut, worldBytes, worldManifest } from "../helpers/odi-moments.js";

/** ADR 052: the one export that holds a one-day match whose unusual moment counts, and the two older ones that must not. */
const AT = "2026-12-29T00:00:00.000Z", V9 = "LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL", V13 = "LC_ARCHIVE_V13_ODI_DIRECTIVES", V17 = "LC_ARCHIVE_V17_ODI_MOMENTS", SLOW = 60_000;
const OLD = ODI_GAMEPLAY_ARCHIVE_PINS[0]!, NEW = odiArchivePinsFor(OLD, "LC_ODI_SETUP_V3"), PINS = [OLD, NEW];
const summary = (s: ODISession): SaveSummary => ({
  saveId: "auto:moments", kind: "AUTO", title: "A one-day match with a moment", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const archive = (s: ODISession, journal: DirectiveJournal | null = null, pins = NEW, superOver: unknown = null) => createPortableArchive(s, summary(s), pins, AT, null, null, null, superOver as never, journal);
const ordersFor = (s: ODISession) => appendDirectiveEntry(emptyODIDirectiveJournal(), { kind: "SHEET", matchRevision: s.revision, teamId: s.setup.teams[0].teamId, sheet: { batters: {}, target: null, seeOff: null } });
/** The same file with another label, and if asked another engine named, the title cut or padded so that the manifest keeps its length. */
async function relabel(bytes: Uint8Array, to: string, engine?: string) {
  const { manifest: m } = await readPortableArchive(bytes, PINS), longer = to.length - m.archiveVersion.length;
  const title = longer > 0 ? m.summary.title.slice(0, -longer) : m.summary.title + "x".repeat(-longer);
  return rewriteZipEntryText(bytes, "manifest.json", canonicalJson(m), canonicalJson({ ...m, archiveVersion: to, summary: { ...m.summary, title }, pins: { ...m.pins, ...(engine ? { engine } : {}) } }));
}
const LOST = nameWith((p) => p.id === "lights"), early = (s: ODISession) => s.revision > 8;

describe(V17, () => {
  it("holds the match before, during and after its moment, with standing orders and without, and the match reopens from it", async () => {
    const before = playOut(named(LOST), early), during = playOut(before, (s) => s.core.moment != null), after = playOut(during);
    expect([before.core.moment, during.core.moment?.id, after.core.phase]).toEqual([null, "lights", "COMPLETE"]);
    for (const s of [before, during, after]) for (const journal of [null, ordersFor(s)]) {
      const bytes = await archive(s, journal), read = await readPortableArchive(bytes, PINS);
      expect(read.manifest).toMatchObject({ archiveVersion: V17, pins: { engine: "LC_ODI_MATCH_V2" } });
      expect(read.directiveJournal).toEqual(journal);
      const again = rehydrateODISession(read.session, worldBytes, worldManifest);
      expect(canonicalJson(again)).toBe(canonicalJson(s));
      expect(Buffer.from(await archive(again, read.directiveJournal)).equals(bytes)).toBe(true);
    }
  }, SLOW);
  it("holds the super over of a tie", async () => {
    const whole = playOut(named(LOST)), tied = { ...whole, core: { ...whole.core, result: { ...whole.core.result!, kind: "TIE" } } } as unknown as ODISession;
    let state = createT20SuperOver(tied);
    const commands = [];
    for (let c = superOverAutopilotCommand(tied, state); c; c = superOverAutopilotCommand(tied, state)) { state = executeSuperOverCommand(tied, state, c); commands.push(c); }
    const record = superOverRecord(state, commands), read = await readPortableArchive(await archive(tied, null, NEW, record), PINS);
    expect(read.manifest.archiveVersion).toBe(V17);
    expect(read.superOverRecord).toEqual(record);
  }, SLOW);
  it("V9 and V13 refuse such a match, whichever engine the file names, and so does a build that does not know the engine", async () => {
    const s = playOut(named(LOST), early), plain = await archive(s), orders = await archive(s, ordersFor(s));
    for (const [bytes, to] of [[plain, V9], [orders, V13]] as const) {
      await expect(readPortableArchive(bytes, [OLD])).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
      for (const engine of ["LC_ODI_MATCH_V1", "LC_ODI_MATCH_V2"]) await expect(relabel(bytes, to, engine).then((b) => readPortableArchive(b, PINS)), `${to} ${engine}`).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    }
    await expect(archive(s, null, OLD)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(archive(s, emptyDirectiveJournalV5())).rejects.toThrow("ARCHIVE_DIRECTIVES");
  }, SLOW);
  it("refuses every other match, and an older match is still V9, or V13 with orders", async () => {
    const s = playOut(named(LOST, "LC_ODI_SETUP_V2"), early), plain = await archive(s, null, OLD), orders = await archive(s, ordersFor(s), OLD);
    expect([(await readPortableArchive(plain, PINS)).manifest.archiveVersion, (await readPortableArchive(orders, PINS)).manifest.archiveVersion]).toEqual([V9, V13]);
    for (const bytes of [plain, orders]) for (const engine of ["LC_ODI_MATCH_V1", "LC_ODI_MATCH_V2"])
      await expect(relabel(bytes, V17, engine).then((b) => readPortableArchive(b, PINS)), engine).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(archive(s, null, NEW)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
  }, SLOW);
  it("a moment changed inside a file is refused when the match is opened", async () => {
    const s = playOut(named(LOST), (x) => x.core.moment != null), read = await readPortableArchive(await archive(s), PINS);
    const forged = structuredClone(read.session) as { setup: { moment: { planned: unknown } } }; forged.setup.moment.planned = null;
    expect(() => rehydrateODISession(forged, worldBytes, worldManifest)).toThrow();
  }, SLOW);
});
