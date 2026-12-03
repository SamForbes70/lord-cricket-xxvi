/**
 * Stage D, calibrated-odi-01 release: byte-identity evidence for existing one-day matches.
 *
 * For each of the frozen 100 corpus seeds (tests/fixtures/t20/seed_corpus.json) on the one-day template
 * (tests/fixtures/world/odi-valid-setup.json, an LC_ODI_SETUP_V1 request on synthetic-alpha-01), suggested ODI elevens,
 * it plays the match to the end with each driver and writes one row per match and driver: the event count, the final
 * event hash, the revision and the SHA-256 of the canonical scorecard. Run it on two revisions and compare the files;
 * equal files mean every one-day V1 match played the same, event for event.
 *
 * Drivers: the fixture autopilot V1 (runFixtureODI, both sides), the one-day autopilot V2 (both sides) and the
 * tactical captain LC_ODI_TACTICAL_CAPTAIN_V2 (apps/batch tacticalODIStep, both sides).
 *
 *   node --import tsx scripts/stage-d/d1-odi-identity.ts <output.json> [seeds=100]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { canonicalJson, type WorldPack } from "@lcxxvi/contracts";
import { suggestedEleven } from "@lcxxvi/data";
import {
  createODISession, executeODICommand, odiFixtureAutopilotStepV2, projectODIScorecard, runFixtureODI, validateODIMatchSetup,
  type ODISession,
} from "@lcxxvi/simulation";
import { runTacticalODI } from "../../apps/batch/src/tactical-match.js";

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const template = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8"));
const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: { caseId: string; seed: string; teamIds: string[]; groundId: string }[] };
const byId = new Map(world.players.map((p) => [p.playerId, p]));
const sha = (v: unknown) => createHash("sha256").update(canonicalJson(v)).digest("hex");

function setupFor(c: { caseId: string; seed: string; teamIds: string[]; groundId: string }) {
  const request = structuredClone(template);
  request.setup = { ...request.setup, gameId: `g-odi-${c.caseId}`, matchId: `m-odi-${c.caseId}`, seed: c.seed, teamIds: c.teamIds, groundId: c.groundId };
  request.selectedTeams = c.teamIds.map((teamId) => ({
    teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "ODI"),
  }));
  return validateODIMatchSetup(request, bytes, manifest);
}
function runV2(setup: ReturnType<typeof setupFor>): ODISession {
  let s = createODISession(setup);
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 8000) throw new Error("NO_PROGRESS");
    s = executeODICommand(s, odiFixtureAutopilotStepV2(s)).session;
  }
  return s;
}
const row = (caseId: string, driver: string, s: ODISession) => ({
  caseId, driver, model: s.setup.versions.model, revision: s.revision, eventCount: s.events.length,
  lastEventHash: s.lastEventHash, scorecardSha256: sha(projectODIScorecard(s)),
});

const out = process.argv[2];
const seeds = Number(process.argv[3] ?? corpus.cases.length);
if (!out) throw new Error("usage: d1-odi-identity.ts <output.json> [seeds]");
const rows = [];
for (const c of corpus.cases.slice(0, seeds)) {
  const setup = setupFor(c);
  rows.push(row(c.caseId, "autopilot-v1", runFixtureODI(setup, 2000)));
  rows.push(row(c.caseId, "autopilot-v2", runV2(setup)));
  rows.push(row(c.caseId, "captain", runTacticalODI(setup, 9000)));
}
writeFileSync(out, JSON.stringify({ version: "LC_D1_ODI_IDENTITY_V1", matches: rows.length, rowsSha256: sha(rows), rows }, null, 1) + "\n");
console.log(`${out}: ${rows.length} rows, SHA-256 ${sha(rows)}`);
