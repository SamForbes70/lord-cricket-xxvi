/**
 * Writes the rollout step 5 tournament compatibility fixtures (tests/fixtures/rollout-tournaments/). Run once, on main
 * before the tournaments rollout (recorded revision in tests/fixtures/rollout-tournaments/README.md), with:
 *   npx vitest run --config scripts/rollout/tournament-fixtures.vitest.config.ts
 *
 * There is no file export of a whole tournament run: a run, a user tournament, a tour and an auction are IndexedDB rows
 * (`projections` store), and the only file a tournament produces is the single-match export (`.lcxxvi`) of a fixture
 * the player plays on the match screen. So this writes:
 * - stored-rows.json: the rows exactly as IndexedDbSaveRepository writes them (canonical payload and its SHA-256) for
 *   five runs part-way through (a curated T20 tournament between the world's clubs, a user T20 tournament, a T20 tour,
 *   an auctioned T20 tournament and a user one-day series), with their user tournament, tour and auction rows;
 * - <run>-played-match.lcxxvi: for the curated run and the tour, the next fixture played as the match screen plays it
 *   (fixture autopilot on both sides), exported part-way through;
 * - expected.json: what that build produced when it carried every run on to its end (the played match finished and
 *   recorded as the Tournaments screen records it, every other fixture simulated as the tournament worker does).
 * tests/unit/rollout-tournaments-compat.test.ts repeats the continuation on the current build and requires the same.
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
import { executeT20Command, fixtureAutopilotStep, rehydrateRosterT20Session, rehydrateT20Session, type T20Session } from "@lcxxvi/simulation";
import { auctionSquadsSha256 } from "../../apps/web/src/tournament/auction.js";
import { generatedRunRoster, generatedSelections, playGeneratedFixture, type GeneratedSquad } from "../../apps/web/src/tournament/generated-roster.js";
import { fixtureSeed, playTournamentFixture, tournamentMatchIdentity, tournamentResultFromSession } from "../../apps/web/src/tournament/runner.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { ARCHIVE_PINS, UI_VERSION } from "../../apps/web/src/match/protocol.js";
import {
  FIXTURE_AUCTION,
  FIXTURE_AUCTION_T20,
  FIXTURE_EXPORTED_AT,
  FIXTURE_RUNS,
  FIXTURE_TOUR,
  FIXTURE_USER_ODI,
  FIXTURE_USER_T20,
  fixtureAuctionState,
  fixtureCompetition,
  fixtureTeamName,
  world,
  worldBytes,
  worldManifest,
  type FixtureRun,
} from "../../tests/helpers/rollout-tournaments-fixture.js";

const OUT = "tests/fixtures/rollout-tournaments";
const OWNER = "lcxxvi-tournaments";
type Row = { saveId: string; scope: string; key: string; payload: string; sha256: string };
async function row(scope: string, key: string, record: unknown): Promise<Row> {
  const payload = canonicalJson(record);
  return { saveId: OWNER, scope, key, payload, sha256: await sha256Text(payload) };
}

function roster(run: FixtureRun): { pack: StagedRosterPack; squads: GeneratedSquad[] } | null {
  if (run.kind === "TOUR") return generatedRunRoster(world, { tour: FIXTURE_TOUR });
  if (run.kind === "AUCTION") return generatedRunRoster(world, { runId: run.runId, squads: fixtureAuctionState().squads });
  return null;
}

/** The next fixture simulated exactly as tournament.worker.ts does on this build. */
function simulate(run: FixtureRun, competition: Competition, results: TournamentResult[]): TournamentResult {
  const next = viewTournament(competition, results).next!;
  const generated = roster(run);
  if (generated)
    return playGeneratedFixture({ world, pack: generated.pack, squads: generated.squads, competition, fixture: next, runId: run.runId, runSeed: run.seed, teamName: fixtureTeamName });
  return playTournamentFixture({ competition, fixture: next, runId: run.runId, runSeed: run.seed, worldBytes, worldManifest, teamName: fixtureTeamName });
}

function summaryFor(s: T20Session): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Tournament match", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0].name, s.setup.teams[1].name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: FIXTURE_EXPORTED_AT, completed: s.core.phase === "COMPLETE",
  };
}

/**
 * Starts the fixture as match.worker.ts (TOURNAMENT_START) does on this build, plays `commands` engine commands with the
 * fixture autopilot, and returns the controller's session (what the save stores) and its roster.
 */
function playAsUser(run: FixtureRun, fixture: TournamentFixture, commands: number) {
  const identity = tournamentMatchIdentity(run.runId, fixture.matchNumber);
  const seed = fixtureSeed(run.seed, fixture.fixtureId);
  const ctl = createMatchController(worldBytes, worldManifest, () => seed, () => identity);
  const boot = ctl.handle({ version: UI_VERSION, requestId: "ui-0", expectedRevision: 0, type: "BOOT" });
  const generated = roster(run);
  const selections = generated
    ? generatedSelections(world, generated.squads, fixture, "T20")
    : (() => {
        const pick = (id: string) => boot.catalog!.teams.find((t) => t.id === id)!.suggested;
        return [pick(fixture.homeTeamId), pick(fixture.awayTeamId)];
      })();
  const started = ctl.handle({ version: UI_VERSION, requestId: "ui-1", expectedRevision: 0, type: "START", format: "T20", selections, groundId: fixture.groundId, ...(generated ? { rosterPack: generated.pack } : {}) });
  if (started.error) throw new Error(started.error);
  let s = ctl.snapshot()!;
  for (let i = 0; i < commands && s.core.phase !== "COMPLETE"; i++) s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  return { session: JSON.parse(JSON.stringify(s)) as T20Session, pack: generated?.pack ?? null };
}

function rosterPins(s: T20Session) {
  const v = s.setup.versions;
  return { engine: s.executionManifest.engine, eventChain: s.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
}

it("writes the rollout step 5 tournament fixtures", async () => {
  mkdirSync(OUT, { recursive: true });
  const rows: Row[] = [
    await row(USER_COMPETITIONS_SCOPE, FIXTURE_USER_T20.competitionId, { schemaId: USER_COMPETITION_SCHEMA_ID, competition: FIXTURE_USER_T20 }),
    await row(USER_COMPETITIONS_SCOPE, FIXTURE_AUCTION_T20.competitionId, { schemaId: USER_COMPETITION_SCHEMA_ID, competition: FIXTURE_AUCTION_T20 }),
    await row(USER_COMPETITIONS_SCOPE, FIXTURE_USER_ODI.competitionId, { schemaId: USER_COMPETITION_SCHEMA_ID, competition: FIXTURE_USER_ODI }),
    await row(USER_TOURS_SCOPE, FIXTURE_TOUR.tourId, { schemaId: USER_TOUR_SCHEMA_ID, tour: FIXTURE_TOUR }),
  ];
  const auction = fixtureAuctionState();
  rows.push(
    await row(TOURNAMENT_AUCTIONS_SCOPE, "run-rollout5-auction", {
      schemaId: TOURNAMENT_AUCTION_SCHEMA_ID, runId: "run-rollout5-auction", competitionId: FIXTURE_AUCTION_T20.competitionId, seed: FIXTURE_AUCTION.seed,
      playerTeamId: auction.state.playerTeamId, decisions: auction.state.decisions, squadsSha256: auctionSquadsSha256(auction.squads),
    }),
  );
  const expected: Record<string, unknown> = {};
  for (const run of FIXTURE_RUNS) {
    const competition = fixtureCompetition(run);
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
      const pins = mid.pack ? rosterPins(mid.session) : ARCHIVE_PINS;
      const archive = await createPortableArchive(mid.session, summaryFor(mid.session), pins, FIXTURE_EXPORTED_AT, null, mid.pack, null, null);
      writeFileSync(`${OUT}/${run.name}-played-match.lcxxvi`, archive);
      // Finished as the player would (the same autopilot), then recorded as TournamentsApp.recordPlayed does: the save
      // is rehydrated on the engine and checked against the fixture.
      const full = playAsUser(run, fixture, 100_000);
      const session = mid.pack ? (rehydrateRosterT20Session(full.session, mid.pack) as unknown as T20Session) : rehydrateT20Session(full.session, worldBytes, worldManifest);
      const result = tournamentResultFromSession({ competition, fixture, runId: run.runId, runSeed: run.seed, session, superOverWinnerTeamId: null, teamName: fixtureTeamName });
      results.push(result);
      played = {
        fixtureId: fixture.fixtureId,
        archiveSha256: createHash("sha256").update(archive).digest("hex"),
        archiveBytes: archive.length,
        midRevision: mid.session.revision,
        midLastEventHash: mid.session.lastEventHash,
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
}, 600_000);
