import { describe, expect, it } from "vitest";
import { appendDirectiveEntry, canonicalJson, emptyDirectiveJournalV5, emptyODIDirectiveJournal, type DirectiveJournal } from "@lcxxvi/contracts";
import { createPortableArchive, ODI_REVIEWS_MATCH_ARCHIVE_VERSION, readPortableArchive, type ArchivePins, type SaveSummary } from "@lcxxvi/persistence";
import type { ODISession } from "@lcxxvi/simulation";
import { rehydrateODIReviewSession, type ODISessionV3 } from "@lcxxvi/simulation/odi-review";
import { ODI_GAMEPLAY_ARCHIVE_PINS, odiArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { playV2, playV3, startV2, startV3, worldBytes, worldManifest } from "../../scripts/step13/umpires/odi-review-game.js";
import { rewriteZipEntryText } from "../helpers/rewrite-zip-entry.js";

/** ADR 053: the one export that holds a one-day match with reviews. No page writes one yet, so its pins are made here. */
const AT = "2026-12-30T00:00:00.000Z", V9 = "LC_ARCHIVE_V9_ODI_GAMEPLAY_MODEL", V13 = "LC_ARCHIVE_V13_ODI_DIRECTIVES", V17 = "LC_ARCHIVE_V17_ODI_MOMENTS", V20 = ODI_REVIEWS_MATCH_ARCHIVE_VERSION, SLOW = 60_000;
const V1_PINS = ODI_GAMEPLAY_ARCHIVE_PINS[0]!, V2_PINS = odiArchivePinsFor(V1_PINS, "LC_ODI_SETUP_V3"), V3_PINS: ArchivePins = { ...V2_PINS, engine: "LC_ODI_MATCH_V3" }, PINS = [V1_PINS, V2_PINS, V3_PINS];
type Either = ODISessionV3 | ODISession;
const summary = (s: Either): SaveSummary => ({
  saveId: "auto:reviews", kind: "AUTO", title: "A one-day match with reviews", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const archive = (s: Either, journal: DirectiveJournal | null = null, pins: ArchivePins = V3_PINS) => createPortableArchive(s as never, summary(s), pins, AT, null, null, null, null, journal);
const ordersFor = (s: Either) => appendDirectiveEntry(emptyODIDirectiveJournal(), { kind: "SHEET", matchRevision: s.revision, teamId: s.setup.teams[0].teamId, sheet: { batters: {}, target: null, seeOff: null } });
/** The same file with another label and another engine named, the title cut or padded so that the manifest keeps its length. */
async function relabel(bytes: Uint8Array, to: string, engine: string) {
  const { manifest: m } = await readPortableArchive(bytes, PINS), longer = to.length - m.archiveVersion.length, title = longer > 0 ? m.summary.title.slice(0, -longer) : m.summary.title + "x".repeat(-longer);
  return rewriteZipEntryText(bytes, "manifest.json", canonicalJson(m), canonicalJson({ ...m, archiveVersion: to, summary: { ...m.summary, title }, pins: { ...m.pins, engine } }));
}
const waiting = (s: ODISessionV3) => s.core.reviews.pending !== null, early = (s: ODISessionV3) => s.revision > 8 && !waiting(s);

describe(V20, () => {
  it("holds a match early, waiting for an answer and finished, with standing orders and without, and the match reopens from it", async () => {
    const first = playV3(startV3(0, 520), { until: early }), asked = playV3(first, { until: waiting }), done = playV3(asked);
    expect([first.core.reviews.pending, asked.core.reviews.pending?.type, done.core.phase]).toEqual([null, "APPEAL_DECIDED", "COMPLETE"]);
    for (const s of [first, asked, done]) for (const journal of [null, ordersFor(s)]) {
      const bytes = await archive(s, journal), read = await readPortableArchive(bytes, PINS);
      expect(read.manifest).toMatchObject({ archiveVersion: V20, pins: { engine: "LC_ODI_MATCH_V3" } });
      expect(read.directiveJournal).toEqual(journal);
      const again = rehydrateODIReviewSession(read.session, worldBytes, worldManifest);
      expect(canonicalJson(again)).toBe(canonicalJson(s));
      expect(Buffer.from(await archive(again, read.directiveJournal)).equals(bytes)).toBe(true);
    }
  }, SLOW);
  it("no older version holds such a match, whichever engine the file names, and a build that does not know the engine refuses it", async () => {
    const s = playV3(startV3(0, 520), { until: early }), plain = await archive(s), orders = await archive(s, ordersFor(s));
    for (const [bytes, to] of [[plain, V9], [orders, V13], [plain, V17], [orders, V17]] as const) {
      await expect(readPortableArchive(bytes, [V1_PINS, V2_PINS])).rejects.toThrow("ARCHIVE_PINS_UNSUPPORTED");
      for (const engine of ["LC_ODI_MATCH_V1", "LC_ODI_MATCH_V2", "LC_ODI_MATCH_V3"]) await expect(relabel(bytes, to, engine).then((b) => readPortableArchive(b, PINS)), `${to} ${engine}`).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    }
    for (const pins of [V1_PINS, V2_PINS]) await expect(archive(s, null, pins)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(archive(s, emptyDirectiveJournalV5())).rejects.toThrow("ARCHIVE_DIRECTIVES");
  }, SLOW);
  it("holds no older match, and a match with a moment is still V17", async () => {
    const s = playV2(startV2(0, 520)), bytes = await archive(s, null, V2_PINS);
    expect((await readPortableArchive(bytes, PINS)).manifest.archiveVersion).toBe(V17);
    for (const engine of ["LC_ODI_MATCH_V1", "LC_ODI_MATCH_V2", "LC_ODI_MATCH_V3"]) await expect(relabel(bytes, V20, engine).then((b) => readPortableArchive(b, PINS)), engine).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
    await expect(archive(s)).rejects.toThrow("ARCHIVE_VERSION_PINS_MISMATCH");
  }, SLOW);
  it("a decision or an umpire changed inside a file is refused when the match is opened", async () => {
    const s = playV3(startV3(0, 520), { until: (x) => x.events.some((e) => e.type === "REVIEW_DECIDED") }), read = await readPortableArchive(await archive(s), PINS);
    const forged = structuredClone(read.session) as ODISessionV3, at = forged.events.findIndex((e) => e.type === "REVIEW_DECIDED");
    (forged.events[at]!.payload as { outcome: string }).outcome = "STRUCK_DOWN";
    expect(() => rehydrateODIReviewSession(forged, worldBytes, worldManifest)).toThrow("LC_ODI_SAVE_EVENTS");
    const other = structuredClone(read.session) as { setup: { umpires: { ends: unknown[] } } }; other.setup.umpires.ends.reverse();
    expect(() => rehydrateODIReviewSession(other, worldBytes, worldManifest)).toThrow("LC_ODI_UMPIRES_ARE_NOT_THIS_MATCHS");
  }, SLOW);
});
