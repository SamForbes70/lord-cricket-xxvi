/**
 * Usage: node --import tsx scripts/stage-d/odi-fixtures-from-main.ts <out-dir>, from the root of a build of main.
 * Run in a build of main bbf6b0e (git archive into a scratch directory, then npx tsc -b): writes one-day V1 exports and a part-way save as that build makes them, for tests/fixtures/calibrated-odi-01/main-bbf6b0e. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import { createT20SuperOver, executeODICommand, executeSuperOverCommand, odiFixtureAutopilotStep, projectODIScorecard, superOverAutopilotCommand, superOverRecord, canonicalStateBytes, sha256Hex, type ODISession } from "@lcxxvi/simulation";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { ODI_ARCHIVE_PINS, UI_VERSION } from "../../apps/web/src/match/protocol.js";
const out = process.argv[2]!;
mkdirSync(out, { recursive: true });
const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const stage14Eleven = (team: { id: string; players: readonly { id: string; role: string; canBowl: boolean }[] }) => {
  const keeper = team.players.find((p) => p.role === "KEEPER")!;
  const bowlers = team.players.filter((p) => p.id !== keeper.id && p.canBowl).slice(0, 6);
  const xi = [keeper, ...bowlers, ...team.players.filter((p) => p !== keeper && !bowlers.includes(p))].slice(0, 11);
  return { teamId: team.id, playerIds: xi.map((p) => p.id), captainId: keeper.id, keeperId: keeper.id };
};
function start(seed: string, gameId: string, tie: boolean) {
  const ctl = createODIMatchController(worldBytes, manifest, () => seed, () => ({ gameId, matchId: "human-odi" }));
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "BOOT" });
  const t = boot.catalog!.teams;
  const sel = tie ? [stage14Eleven(t.find((x) => x.id === "team-01")!), stage14Eleven(t.find((x) => x.id === "team-02")!)] : [t[2]!.suggested, t[5]!.suggested];
  const r = ctl.handle({ version: UI_VERSION, requestId: "ui-2", expectedRevision: 0, type: "START", format: "ODI", selections: sel, groundId: tie ? "ground-01" : "ground-06" });
  if (r.error) throw new Error(r.error);
  return ctl.snapshot() as ODISession;
}
const summary = (s: ODISession, title: string): SaveSummary => ({ saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title, matchGameId: s.setup.gameId, matchId: s.setup.matchId,
  teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length,
  lastEventHash: s.lastEventHash, updatedAt: "2026-12-03T00:00:00.000Z", completed: s.core.phase === "COMPLETE" });
const sha = (v: unknown) => sha256Hex(canonicalStateBytes(v));
// 1. A part-way one-day exhibition (first innings, over 22), exported; expected.json records how main finishes it.
let s = start("odi-main-bbf6b0e-0001", "game-odi-main-partway", false);
while (!(s.core.innings.length === 1 && s.core.innings[0]!.innings.legalBalls >= 132)) s = executeODICommand(s, odiFixtureAutopilotStep(s)).session;
writeFileSync(`${out}/odi-v1-partway.lcxxvi`, await createPortableArchive(s, summary(s, "One-day part-way, main bbf6b0e"), ODI_ARCHIVE_PINS, "2026-12-03T00:00:00.000Z"));
let done = s;
while (done.core.phase !== "COMPLETE") done = executeODICommand(done, odiFixtureAutopilotStep(done)).session;
// 2. A tied one-day exhibition with its super overs (LC_ARCHIVE_V5_SUPER_OVER, LC_ODI_SUPER_OVER_RECORD_V1).
let t = start("lc-odi-tie-8", "game-odi-main-tie", true);
while (t.core.phase !== "COMPLETE") t = executeODICommand(t, odiFixtureAutopilotStep(t)).session;
if (t.core.result?.kind !== "TIE") throw new Error("not tied");
let state = createT20SuperOver(t); const commands = [];
for (let c = superOverAutopilotCommand(t, state); c; c = superOverAutopilotCommand(t, state)) { commands.push(c); state = executeSuperOverCommand(t, state, c); }
const record = superOverRecord(state, commands);
writeFileSync(`${out}/odi-v5-super-over.lcxxvi`, await createPortableArchive(t, summary(t, "One-day tie, main bbf6b0e"), ODI_ARCHIVE_PINS, "2026-12-03T00:00:00.000Z", null, null, null, record));
writeFileSync(`${out}/expected.json`, JSON.stringify({
  version: "LC_ODI_MAIN_FIXTURES_V1",
  note: "Written by main at bbf6b0e (before calibrated-odi-01). The part-way save is carried on with the fixture autopilot V1 to its end; each export must load and re-export to the same bytes on later builds.",
  partway: { revision: s.revision, lastEventHash: s.lastEventHash, finishedLastEventHash: done.lastEventHash, finishedScorecardSha256: sha(projectODIScorecard(done)), finishedEventCount: done.events.length },
  tie: { lastEventHash: t.lastEventHash, superOverRecord: record },
}, null, 2) + "\n");
console.log("written", s.revision, done.lastEventHash, record.schemaId);
