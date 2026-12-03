/**
 * Writes the one-day tournament compatibility fixtures (tests/fixtures/odi-tournaments/main-2e2b98e/). Run once, on main
 * at 2e2b98e (before the one-day tournament rollout, ADR 046), with:
 *   npx vitest run --config scripts/stage-d/odi-tournament-fixtures.vitest.config.ts
 *
 * As for the T20 rollout (scripts/rollout/tournament-fixtures-from-main.ts), a run, a user tournament, a tour and an
 * auction are IndexedDB rows, and the only file a tournament produces is the single-match export of a fixture the player
 * plays on the match screen. So this writes:
 * - stored-rows.json: the rows exactly as IndexedDbSaveRepository writes them (canonical payload and its SHA-256) for
 *   three one-day runs part-way through (a curated series between the world's clubs, a one-day tour and an auctioned
 *   one-day tournament), with their user tournament, tour and auction rows;
 * - <run>-played-match.lcxxvi: for the curated run and the tour, the next fixture played as the match screen plays it
 *   (fixture autopilot on both sides), exported part-way through (LC_ARCHIVE_V1 and LC_ARCHIVE_V3_ROSTER);
 * - expected.json: what that build produced when it carried every run on to its end.
 * tests/unit/rollout-odi-tournaments-compat.test.ts repeats the continuation on the current build and requires the same.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import {
  canonicalJson,
  TOURNAMENT_AUCTION_SCHEMA_ID,
  TOURNAMENT_RUN_SCHEMA_ID,
  USER_COMPETITION_SCHEMA_ID,
  USER_TOUR_SCHEMA_ID,
  type Competition,
  type StagedRosterPack,
  type TournamentFixture,
  type TournamentResult,
  type TournamentRun,
} from "@lcxxvi/contracts";
import { viewTournament } from "@lcxxvi/projections";
import {
  createPortableArchive,
  sha256Text,
  TOURNAMENT_AUCTIONS_SCOPE,
  TOURNAMENT_RUNS_SCOPE,
  USER_COMPETITIONS_SCOPE,
  USER_TOURS_SCOPE,
  type SaveSummary,
} from "@lcxxvi/persistence";
import { executeODICommand, odiFixtureAutopilotStep, rehydrateODISession, rehydrateRosterODISession, type ODISession } from "@lcxxvi/simulation";
import { auctionSquadsSha256 } from "../../apps/web/src/tournament/auction.js";
import { generatedRunRoster, generatedSelections, playGeneratedFixture, type GeneratedSquad } from "../../apps/web/src/tournament/generated-roster.js";
import { fixtureSeed, playTournamentFixture, tournamentMatchIdentity, tournamentResultFromSession } from "../../apps/web/src/tournament/runner.js";
import { createODIMatchController } from "../../apps/web/src/match/controller-odi.js";
import { ODI_ARCHIVE_PINS, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import {
  ODI_FIXTURE_AUCTION,
  ODI_FIXTURE_AUCTION_COMPETITION,
  ODI_FIXTURE_EXPORTED_AT,
  ODI_FIXTURE_RUNS,
  ODI_FIXTURE_TOUR,
  odiFixtureAuctionState,
  odiFixtureCompetition,
  odiFixtureTeamName,
  world,
  worldBytes,
  worldManifest,
  type OdiFixtureRun,
} from "../../tests/helpers/odi-tournament-fixture.js";

const OUT = process.env.ODI_TOURNAMENT_FIXTURES_OUT ?? "tests/fixtures/odi-tournaments/main-2e2b98e";
const OWNER = "lcxxvi-tournaments";
type Row = { saveId: string; scope: string; key: string; payload: string; sha256: string };
async function row(scope: string, key: string, record: unknown): Promise<Row> {
  const payload = canonicalJson(record);
  return { saveId: OWNER, scope, key, payload, sha256: await sha256Text(payload) };
}

function roster(run: OdiFixtureRun): { pack: StagedRosterPack; squads: GeneratedSquad[] } | null {
  if (run.kind === "TOUR") return generatedRunRoster(world, { tour: ODI_FIXTURE_TOUR });
  if (run.kind === "AUCTION") return generatedRunRoster(world, { runId: run.runId, squads: odiFixtureAuctionState().squads });
  return null;
}

/** The next fixture simulated exactly as tournament.worker.ts does on this build. */
function simulate(run: OdiFixtureRun, competition: Competition, results: TournamentResult[]): TournamentResult {
  const next = viewTournament(competition, results).next!;
  const generated = roster(run);
  if (generated)
    return playGeneratedFixture({ world, pack: generated.pack, squads: generated.squads, competition, fixture: next, runId: run.runId, runSeed: run.seed, teamName: odiFixtureTeamName });
  return playTournamentFixture({ competition, fixture: next, runId: run.runId, runSeed: run.seed, worldBytes, worldManifest, teamName: odiFixtureTeamName });
}

function summaryFor(s: ODISession): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Tournament match", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: ODI_FIXTURE_EXPORTED_AT, completed: s.core.phase === "COMPLETE",
  };
}

/**
 * Starts the fixture as match.worker.ts (TOURNAMENT_START) does on this build, plays `commands` engine commands with the
 * fixture autopilot, and returns the controller's session (what the save stores) and its roster.
 */
function playAsUser(run: OdiFixtureRun, fixture: TournamentFixture, commands: number) {
  const identity = tournamentMatchIdentity(run.runId, fixture.matchNumber);
  const seed = fixtureSeed(run.seed, fixture.fixtureId);
  const ctl = createODIMatchController(worldBytes, worldManifest, () => seed, () => identity);
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-0", expectedRevision: 0, type: "BOOT" });
  const generated = roster(run);
  const selections = generated
    ? generatedSelections(world, generated.squads, fixture, "ODI")
    : (() => {
        const pick = (id: string) => boot.catalog!.teams.find((t) => t.id === id)!.suggested;
        return [pick(fixture.homeTeamId), pick(fixture.awayTeamId)];
      })();
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "ODI", selections, groundId: fixture.groundId, ...(generated ? { rosterPack: generated.pack } : {}) });
  if (started.error) throw new Error(started.error);
  let s = ctl.snapshot() as ODISession;
  for (let i = 0; i < commands && s.core.phase !== "COMPLETE"; i++) s = executeODICommand(s, odiFixtureAutopilotStep(s)).session;
  return { session: JSON.parse(JSON.stringify(s)) as ODISession, pack: generated?.pack ?? null };
}

function rosterPins(s: ODISession) {
  const v = s.setup.versions;
  return { engine: s.executionManifest.engine, eventChain: s.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
}

it("writes the one-day tournament fixtures", async () => {
  mkdirSync(OUT, { recursive: true });
  const rows: Row[] = [
    await row(USER_COMPETITIONS_SCOPE, ODI_FIXTURE_AUCTION_COMPETITION.competitionId, { schemaId: USER_COMPETITION_SCHEMA_ID, competition: ODI_FIXTURE_AUCTION_COMPETITION }),
    await row(USER_TOURS_SCOPE, ODI_FIXTURE_TOUR.tourId, { schemaId: USER_TOUR_SCHEMA_ID, tour: ODI_FIXTURE_TOUR }),
  ];
  const auction = odiFixtureAuctionState();
  rows.push(
    await row(TOURNAMENT_AUCTIONS_SCOPE, "run-oditour-auction", {
      schemaId: TOURNAMENT_AUCTION_SCHEMA_ID, runId: "run-oditour-auction", competitionId: ODI_FIXTURE_AUCTION_COMPETITION.competitionId, seed: ODI_FIXTURE_AUCTION.seed,
      playerTeamId: auction.state.playerTeamId, decisions: auction.state.decisions, squadsSha256: auctionSquadsSha256(auction.squads),
    }),
  );
  const expected: Record<string, unknown> = {};
  for (const run of ODI_FIXTURE_RUNS) {
    const competition = odiFixtureCompetition(run);
    const results: TournamentResult[] = [];
    for (let i = 0; i < run.playedBefore; i += 1) results.push(simulate(run, competition, results));
    const stored: TournamentRun = {
      schemaId: TOURNAMENT_RUN_SCHEMA_ID, runId: run.runId, competitionId: competition.competitionId,
      competitionSha256: await sha256Text(canonicalJson(competition)), seed: run.seed, results: [...results],
    };
    const storedRow = await row(TOURNAMENT_RUNS_SCOPE, run.runId, stored);
    rows.push(storedRow);
    let played: unknown = null;
    if (run.playedByUser) {
      const fixture = viewTournament(competition, results).next!;
      const mid = playAsUser(run, fixture, run.playedByUser.commandsBeforeExport);
      const pins = mid.pack ? rosterPins(mid.session) : ODI_ARCHIVE_PINS;
      const archive = await createPortableArchive(mid.session, summaryFor(mid.session), pins, ODI_FIXTURE_EXPORTED_AT, null, mid.pack, null, null);
      writeFileSync(`${OUT}/${run.name}-played-match.lcxxvi`, archive);
      // Finished as the player would (the same autopilot), then recorded as TournamentsApp.recordPlayed does.
      const full = playAsUser(run, fixture, 100_000);
      const session = mid.pack ? (rehydrateRosterODISession(full.session, mid.pack) as unknown as ODISession) : rehydrateODISession(full.session, worldBytes, worldManifest);
      const result = tournamentResultFromSession({ competition, fixture, runId: run.runId, runSeed: run.seed, session, superOverWinnerTeamId: null, teamName: odiFixtureTeamName });
      results.push(result);
      played = {
        fixtureId: fixture.fixtureId,
        archiveSha256: createHash("sha256").update(archive).digest("hex"),
        archiveBytes: archive.length,
        midRevision: mid.session.revision,
        midLastEventHash: mid.session.lastEventHash,
        midPhase: mid.session.core.phase,
        midInnings: mid.session.core.innings.length,
        finishedLastEventHash: full.session.lastEventHash,
        model: mid.session.setup.versions.model,
        result,
      };
    }
    while (viewTournament(competition, results).next) results.push(simulate(run, competition, results));
    const finalRun: TournamentRun = { ...stored, results };
    const view = viewTournament(competition, results);
    expected[run.name] = {
      storedRowSha256: storedRow.sha256,
      storedResults: run.playedBefore,
      played,
      finalResults: results,
      outcome: view.outcome,
      finalRowSha256: await sha256Text(canonicalJson(finalRun)),
    };
  }
  writeFileSync(`${OUT}/stored-rows.json`, `${JSON.stringify(rows, null, 2)}\n`);
  writeFileSync(`${OUT}/expected.json`, `${JSON.stringify(expected, null, 2)}\n`);
}, 1_200_000);
