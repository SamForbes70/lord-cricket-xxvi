import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { canonicalJson, emptyDirectiveJournalV5, type DirectiveJournal } from "@lcxxvi/contracts";
import { createPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { projectT20Scorecard, rehydrateT20Session, type T20Session } from "@lcxxvi/simulation";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { t20ArchivePinsFor, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import { newT2005, playOn, worldBytes, worldManifest } from "../helpers/t20-05.js";

/** ADR 052: a T20 match without the new set-up plays, projects and exports to the same bytes as before it. The hashes were made by the code before the change (d98e7d3). */
const AT = "2026-12-28T00:00:00.000Z", sha = (x: unknown) => createHash("sha256").update(x instanceof Uint8Array ? x : canonicalJson(x)).digest("hex");
const summary = (s: T20Session): SaveSummary => ({
  saveId: "auto:golden", kind: "AUTO", title: "Golden", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
  ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: s.core.phase === "COMPLETE",
});
const prints = async (s: T20Session, journal: DirectiveJournal | null) => {
  const again = rehydrateT20Session(structuredClone(s), worldBytes, worldManifest);
  expect(canonicalJson(again)).toBe(canonicalJson(s));
  return { last: s.lastEventHash, session: sha(s), scorecard: sha(projectT20Scorecard(s)), archive: sha(await createPortableArchive(s, summary(s), t20ArchivePinsFor(s.setup.versions), AT, null, null, null, null, journal)) };
};
const V1_PRINTS = {
  last: "d7e3112cbbcee25d6fb044ccc7f98eca47b4a0848c61410c8d68e5f018d4c0da", session: "3c65e2a862b149684b1756508bc09447e452a2a0f9aebcce1e45ecf97aa91b24",
  scorecard: "ceffa40fe5b31488f9ca1fdcf1ff7c6ab2ed322ac7ef2cd1ed47b6f7caebdaa9", archive: "43414cd4a2d1ffc724bc204ed8fe2e10a24a44f6db7ed7ba06743cbd6d89b85e",
}, V4_PRINTS = {
  last: "2dafc08ddd0c8132bb7d50d805fde8c9bbe405096027e24a7cf3a2f4d07b2bd9", session: "e39d0c787aa54f5d2a6edad71f89da187e568c8678c5c59f871803bafc0dca48",
  scorecard: "970fc9ba8f62fbf1a12d05a6f3ccb1d151c14fc395be57b39d00561459d0917e", archive: "1ab680a30138374ee74b752544bc3fa53ac3e04c9b4198b4fb1e9a77aa6d5987",
}, CAPTAINS_LAST = "402760bf00e3b6d51b88d1c164a0887d8d3dc41cc2ec54f8173657cd4bf2f0f1";

it("a V1 match keeps its bytes", async () => {
  const ctl = createMatchController(worldBytes, worldManifest, () => "golden-v1", () => ({ gameId: "game-golden", matchId: "match-golden" }));
  const catalog = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" }).catalog!;
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "T20", selections: [catalog.teams[0]!.suggested, catalog.teams[1]!.suggested], groundId: catalog.grounds[0]!.id, model: "calibrated-t20-04" });
  expect(r.error).toBeFalsy();
  const s = playOn(ctl.snapshot() as T20Session, () => null, () => false);
  expect(s.executionManifest.engine).toBe("LC_T20_MATCH_V1");
  expect(await prints(s, null)).toEqual(V1_PRINTS);
}, 60_000);
it("a V4 match keeps its bytes", async () => {
  const s = playOn(newT2005(7, 0), () => null, () => false);
  expect(s.executionManifest.engine).toBe("LC_T20_MATCH_V4");
  expect(await prints(s, emptyDirectiveJournalV5())).toEqual(V4_PRINTS);
}, 60_000);
it("and so does one the computer captains play", () => {
  const s = playOn(newT2005(9, 0), (at, team) => proposeOpponentT20Command(at, team, undefined, false, false, { version: "V9" }) as unknown as Record<string, unknown> | null, () => false);
  expect(s.lastEventHash).toBe(CAPTAINS_LAST);
}, 60_000);
