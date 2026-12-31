/**
 * ADR 053: matches of every version as they were before LC_ODI_MATCH_V3, one SHA-256 of the whole session and one of its export.
 * Written once at 478a70b, before any engine, set-up or archive code changed; tests/unit/odi-review-goldens.test.ts plays the same
 * matches again and compares. LC_ODI_MATCH_V1 has four more in tests/fixtures/odi/moments-baseline-6a51149.json.
 *
 *   node --import tsx scripts/step13/umpires/odi-review-baseline.ts tests/fixtures/odi/reviews-baseline-478a70b.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { emptyDirectiveJournalV5, type DirectiveJournal } from "@lcxxvi/contracts";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { createPortableArchive, readPortableArchive, type ArchivePins, type SaveSummary } from "@lcxxvi/persistence";
import { canonicalStateBytes, runFixtureRed5, sha256Hex, validateRed5MatchSetup } from "@lcxxvi/simulation";
import { odiArchivePinsFor, RED5_ARCHIVE_PINS, RED5_MOMENT_ARCHIVE_PINS, t20ArchivePinsFor } from "../../../apps/web/src/match/protocol.js";
import { named, nameWith, playOut } from "../../../tests/helpers/odi-moments.js";
import { newT2005, playOn } from "../../../tests/helpers/t20-05.js";
import { playV5, playV6, startV5, startV6, worldBytes, worldManifest } from "./t20-review-game.js";

type Any = { setup: { gameId: string; matchId: string; teams: readonly { name: string }[]; ground: { name: string } }; core: { phase: string; moment?: unknown }; revision: number; events: readonly unknown[]; lastEventHash: string };
type Made = Readonly<{ s: Any; pins: ArchivePins; journal: DirectiveJournal | null }>;
const red = JSON.parse(readFileSync("tests/fixtures/world/red5-valid-setup.json", "utf8")) as { setup: { matchId: string; groundId: string; teamIds: string[] } };
const redMoment = (matchId: string) => singleMatchMoment({ matchId, format: "RED_BALL", ground: red.setup.groundId, teams: red.setup.teamIds.map((id) => ({ id })) });
const redName = () => { for (let i = 0; i < 60_000; i += 1) { const id = `match-${i.toString(16).padStart(24, "0")}`, p = redMoment(id).planned; if (p && p.innings === 0 && p.over <= 25) return id; } throw new Error("NO_NAME"); };
const t20 = (s: { setup: { versions: { model: string; modelHash: string }; setupVersion: string } }): Made => ({ s: s as never, pins: t20ArchivePinsFor(s.setup.versions, s.setup.setupVersion), journal: emptyDirectiveJournalV5() });
const odi = (s: ReturnType<typeof named>): Made => ({ s: s as never, pins: odiArchivePinsFor(s.setup.versions, s.setup.setupVersion), journal: null });

/** Each is a whole match. The T20 repeats are tuning ones, never the result's. */
export const REVIEW_BASELINE: Readonly<Record<string, () => Made>> = {
  LC_ODI_MATCH_V1: () => odi(playOut(named(nameWith((p) => p.id === "lights"), "LC_ODI_SETUP_V2"))),
  LC_ODI_MATCH_V2: () => odi(playOut(named(nameWith((p) => p.id === "lights")))),
  LC_T20_MATCH_V4: () => t20(playOn(newT2005(7, 0), () => null, () => false) as never),
  LC_T20_MATCH_V5: () => t20(playV5(startV5(3, 540)) as never),
  LC_T20_MATCH_V6: () => t20(playV6(startV6(3, 540)) as never),
  LC_RED5_MATCH_V1: () => ({ s: runFixtureRed5(validateRed5MatchSetup(red, worldBytes, worldManifest)) as never, pins: RED5_ARCHIVE_PINS, journal: null }),
  LC_RED5_MATCH_V2: () => { const matchId = redName(); return { s: runFixtureRed5(validateRed5MatchSetup({ ...red, setup: { ...red.setup, matchId }, setupVersion: "LC_RED5_SETUP_V2", moment: redMoment(matchId) }, worldBytes, worldManifest)) as never, pins: RED5_MOMENT_ARCHIVE_PINS, journal: null }; },
};
const AT = "2026-12-30T00:00:00.000Z";
export async function reviewPrint({ s, pins, journal }: Made) {
  const summary = { saveId: "auto:golden", kind: "AUTO", title: "Golden", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0]!.name, s.setup.teams[1]!.name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: true } as SaveSummary;
  const file = await createPortableArchive(s as never, summary, pins, AT, null, null, null, null, journal), session = sha256Hex(canonicalStateBytes(s));
  // The export is opened again as well: a reader that refuses an older file is as bad as a writer that changes it.
  if (sha256Hex(canonicalStateBytes((await readPortableArchive(file, [pins])).session)) !== session) throw new Error("NOT_READ_BACK");
  return { engine: pins.engine, events: s.events.length, session, archive: sha256Hex(file) };
}
if (process.argv[1]?.endsWith("odi-review-baseline.ts")) {
  const out: Record<string, unknown> = {};
  for (const [name, make] of Object.entries(REVIEW_BASELINE)) { const at = Date.now(), made = make(); out[name] = await reviewPrint(made); console.log(name, made.s.core.moment != null, Date.now() - at, "ms"); }
  writeFileSync(process.argv[2]!, `${JSON.stringify(out, null, 2)}\n`);
}
