/**
 * Rollout step 5, slice 3 (docs/decisions/ADR-040-GAMEPLAY-MODEL-IMPORTED-ROSTERS.md): an existing imported-roster match
 * keeps synthetic-alpha-01 for ever. tests/fixtures/rollout-rosters holds an imported-roster T20 and one-day exhibition
 * exported part-way through by main at c3371dc (LC_ARCHIVE_V3_ROSTER), and what that build produced when it finished
 * them (expected.json, written by scripts/rollout/roster-fixtures-from-main.ts). This build must import them as the
 * worker does, re-export them to the same bytes, and finish them to the same events and result.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createPortableArchive, readPortableArchive } from "@lcxxvi/persistence";
import { executeODICommand, executeT20Command, fixtureAutopilotStep, odiFixtureAutopilotStep, type ODISession, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { ARCHIVE_PINS, GAMEPLAY_ARCHIVE_PINS, ODI_ARCHIVE_PINS } from "../../apps/web/src/match/protocol.js";
import { FIXTURE_ROSTER_MATCHES, worldBytes, worldManifest } from "../helpers/rollout-rosters-fixture.js";

const DIR = "tests/fixtures/rollout-rosters";
// JSON: line endings do not matter to the parser (Windows checkouts may hold CRLF).
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, {
  archiveSha256: string;
  mid: { revision: number; lastEventHash: string; model: string; engine: string };
  final: { revision: number; lastEventHash: string; result: unknown; innings: unknown[] };
}>;
/** The roster policies match.worker.ts accepts on import. */
const ROSTER = { engine: "LC_T20_MATCH_ROSTER_V2", eventChain: ARCHIVE_PINS.eventChain, random: ARCHIVE_PINS.random, model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash, rules: ARCHIVE_PINS.rules, rulesHash: ARCHIVE_PINS.rulesHash };
const ROSTER_ODI = { engine: "LC_ODI_MATCH_ROSTER_V2", eventChain: ODI_ARCHIVE_PINS.eventChain, random: ODI_ARCHIVE_PINS.random, model: ODI_ARCHIVE_PINS.model, modelHash: ODI_ARCHIVE_PINS.modelHash, rules: ODI_ARCHIVE_PINS.rules, rulesHash: ODI_ARCHIVE_PINS.rulesHash };
const IMPORT = [ROSTER, ...GAMEPLAY_ARCHIVE_PINS.map((p) => ({ ...ROSTER, engine: "LC_T20_MATCH_ROSTER_V3", model: p.model, modelHash: p.modelHash })), ROSTER_ODI];
type Session = T20Session | ODISession;
const step = (s: Session): Session =>
  s.setup.format === "T20" ? executeT20Command(s as T20Session, fixtureAutopilotStep(s as T20Session)).session : executeODICommand(s as ODISession, odiFixtureAutopilotStep(s as ODISession)).session;

describe.each(FIXTURE_ROSTER_MATCHES.map((m) => [m.name, m] as const))("%s exported by main stays on synthetic-alpha-01", (name, fixture) => {
  it("imports, re-exports to the same bytes, and finishes exactly as main did", async () => {
    const want = expected[name]!;
    const bytes = new Uint8Array(readFileSync(`${DIR}/${name}.lcxxvi`));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(want.archiveSha256);
    const read = await readPortableArchive(bytes, IMPORT);
    expect(read.manifest.archiveVersion).toBe("LC_ARCHIVE_V3_ROSTER");
    const again = await createPortableArchive(read.session, read.summary, read.manifest.pins, read.manifest.exportedAt, null, read.rosterPack, null, null);
    expect(Buffer.from(again).equals(Buffer.from(bytes))).toBe(true);
    // Restored as the worker restores an import, on the roster engine and the model its set-up records.
    const ctl = fixture.format === "T20"
      ? createMatchController(worldBytes, worldManifest, () => "unused")
      : createODIMatchController(worldBytes, worldManifest, () => "unused");
    ctl.restore(read.session, read.rosterPack);
    let s = ctl.snapshot() as Session;
    expect([s.revision, s.lastEventHash, s.setup.versions.model, s.executionManifest.engine]).toEqual([want.mid.revision, want.mid.lastEventHash, want.mid.model, want.mid.engine]);
    while (s.core.phase !== "COMPLETE") s = step(s);
    expect(s.setup.versions.model).toBe("synthetic-alpha-01");
    expect(s.revision).toBe(want.final.revision);
    expect(s.lastEventHash).toBe(want.final.lastEventHash);
    expect(s.core.result).toEqual(want.final.result);
    expect(s.core.innings.map((l) => ({ battingTeamId: l.innings.battingTeamId, runs: l.innings.runs, wickets: l.innings.wickets, legalBalls: l.innings.legalBalls }))).toEqual(want.final.innings);
  }, 120_000);
});
