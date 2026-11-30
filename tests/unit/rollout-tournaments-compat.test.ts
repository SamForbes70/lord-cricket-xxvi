/**
 * Rollout step 5 (docs/decisions/ADR-038-GAMEPLAY-MODEL-TOURNAMENTS.md): an existing tournament keeps synthetic-alpha-01
 * for ever. tests/fixtures/rollout-tournaments holds five LC_TOURNAMENT_RUN_V1 runs part-way through with their user
 * tournament, tour and auction rows, as main at c3371dc stored them, two single-match exports of a player-played
 * fixture, and what that build produced when it carried every run on to its end (expected.json, written by
 * scripts/rollout/tournament-fixtures-from-main.ts). This build must read the rows, store them back byte for byte, finish
 * and record the played matches, simulate every other fixture through the tournament worker's code, and reach the same
 * results, tables, champion and stored run; the match exports must re-export to the same bytes.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AnyTournamentRunSchema,
  canonicalJson,
  TournamentAuctionRecordSchema,
  tournamentRunGameplayModel,
  UserCompetitionRecordSchema,
  UserTourRecordSchema,
  type AnyTournamentRun,
  type TournamentResult,
} from "@lcxxvi/contracts";
import { viewTournament } from "@lcxxvi/projections";
import { createPortableArchive, readPortableArchive, sha256Text, TOURNAMENT_RUNS_SCOPE } from "@lcxxvi/persistence";
import { executeT20Command, fixtureAutopilotStep, GAMEPLAY_T20_MODEL_HASH, GAMEPLAY_T20_MODEL_ID, rehydrateRosterT20Session, rehydrateT20Session, type T20Session } from "@lcxxvi/simulation";
import { auctionSquads, auctionSquadsSha256, replayAuction } from "../../apps/web/src/tournament/auction.js";
import { generatedRunRoster } from "../../apps/web/src/tournament/generated-roster.js";
import { tournamentResultFromSession } from "../../apps/web/src/tournament/runner.js";
import { simulateNextTournamentFixture } from "../../apps/web/src/tournament/simulate-next.js";
import { findTournamentBinding } from "../../apps/web/src/tournament/tournament-binding.js";
import { createMatchController } from "../../apps/web/src/match/controller.js";
import { ARCHIVE_PINS } from "../../apps/web/src/match/protocol.js";
import { FIXTURE_RUNS, FIXTURE_TOUR, fixtureCompetition, fixtureTeamName, world, worldBytes, worldManifest, type FixtureRun } from "../helpers/rollout-tournaments-fixture.js";

const DIR = "tests/fixtures/rollout-tournaments";
type Row = { saveId: string; scope: string; key: string; payload: string; sha256: string };
// JSON files: line endings do not matter to the parser (Windows checkouts may hold CRLF). Payloads are JSON strings.
const rows = JSON.parse(readFileSync(`${DIR}/stored-rows.json`, "utf8")) as Row[];
const expected = JSON.parse(readFileSync(`${DIR}/expected.json`, "utf8")) as Record<string, {
  storedRowSha256: string;
  storedResults: number;
  played: { fixtureId: string; archiveSha256: string; archiveBytes: number; midRevision: number; midLastEventHash: string; model: string; result: TournamentResult } | null;
  finalResults: TournamentResult[];
  outcome: unknown;
  finalRowSha256: string;
}>;
const rowFor = (scope: string, key: string) => rows.find((r) => r.scope === scope && r.key === key)!;
const ROSTER_V2_PINS = { engine: "LC_T20_MATCH_ROSTER_V2", eventChain: ARCHIVE_PINS.eventChain, random: ARCHIVE_PINS.random, model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash, rules: ARCHIVE_PINS.rules, rulesHash: ARCHIVE_PINS.rulesHash };

/** The squads the Tournaments screen finds for an auctioned run: its stored auction, run again and checked. */
function auctionSquadsFromRows(run: AnyTournamentRun) {
  const record = TournamentAuctionRecordSchema.parse(JSON.parse(rowFor("TOURNAMENT_AUCTIONS_V1", run.runId).payload));
  const competition = fixtureCompetition(FIXTURE_RUNS.find((r) => r.runId === run.runId)!);
  const squads = auctionSquads(world, replayAuction(world, competition, record.seed, record.playerTeamId, record.decisions));
  expect(auctionSquadsSha256(squads)).toBe(record.squadsSha256);
  return squads;
}

function storedRun(fixture: FixtureRun): AnyTournamentRun {
  const row = rowFor(TOURNAMENT_RUNS_SCOPE, fixture.runId);
  return AnyTournamentRunSchema.parse(JSON.parse(row.payload));
}

describe("stored tournament rows written by main", () => {
  it("every row reads on this build, hashes as stored, and is written back byte for byte", async () => {
    for (const row of rows) {
      expect(await sha256Text(row.payload)).toBe(row.sha256);
      const raw = JSON.parse(row.payload);
      const parsed =
        row.scope === TOURNAMENT_RUNS_SCOPE ? AnyTournamentRunSchema.parse(raw)
        : row.scope === "USER_COMPETITIONS_V1" ? UserCompetitionRecordSchema.parse(raw)
        : row.scope === "USER_TOURS_V1" ? UserTourRecordSchema.parse(raw)
        : TournamentAuctionRecordSchema.parse(raw);
      expect(canonicalJson(parsed)).toBe(row.payload);
    }
    for (const fixture of FIXTURE_RUNS) {
      const run = storedRun(fixture);
      expect(run.schemaId).toBe("LC_TOURNAMENT_RUN_V1");
      expect(tournamentRunGameplayModel(run)).toBeNull();
      expect(run.results).toHaveLength(expected[fixture.name]!.storedResults);
      expect(rowFor(TOURNAMENT_RUNS_SCOPE, fixture.runId).sha256).toBe(expected[fixture.name]!.storedRowSha256);
    }
  });
});

describe.each(FIXTURE_RUNS.map((r) => [r.name, r] as const))("%s from main stays on synthetic-alpha-01", (name, fixture) => {
  it("carries on to main's results, tables and champion (a played match finished and recorded first)", async () => {
    const want = expected[name]!;
    const run = storedRun(fixture);
    const competition = fixtureCompetition(fixture);
    const model = tournamentRunGameplayModel(run);
    const results = [...run.results];
    const squads = fixture.kind === "AUCTION" ? auctionSquadsFromRows(run) : undefined;
    if (fixture.playedByUser) {
      const bytes = new Uint8Array(readFileSync(`${DIR}/${name}-played-match.lcxxvi`));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(want.played!.archiveSha256);
      const read = await readPortableArchive(bytes, [ARCHIVE_PINS, ROSTER_V2_PINS]);
      expect(read.manifest.archiveVersion).toBe(fixture.kind === "TOUR" ? "LC_ARCHIVE_V3_ROSTER" : "LC_ARCHIVE_V1");
      // It re-exports to exactly the same bytes.
      const again = await createPortableArchive(read.session, read.summary, read.manifest.pins, read.manifest.exportedAt, null, read.rosterPack, null, null);
      expect(Buffer.from(again).equals(Buffer.from(bytes))).toBe(true);
      // Resumed as the match screen resumes it, it stays synthetic-alpha-01 and finishes as main finished it.
      const ctl = createMatchController(worldBytes, worldManifest, () => "unused", () => ({ gameId: "unused", matchId: "unused" }));
      ctl.restore(read.session, read.rosterPack);
      let s = ctl.snapshot()!;
      expect(s.revision).toBe(want.played!.midRevision);
      expect(s.lastEventHash).toBe(want.played!.midLastEventHash);
      while (s.core.phase !== "COMPLETE") s = executeT20Command(s, fixtureAutopilotStep(s)).session;
      expect(s.setup.versions.model).toBe("synthetic-alpha-01");
      const saved = JSON.parse(JSON.stringify(s));
      const session = read.rosterPack ? (rehydrateRosterT20Session(saved, read.rosterPack) as unknown as T20Session) : rehydrateT20Session(saved, worldBytes, worldManifest);
      const next = viewTournament(competition, results).next!;
      expect(next.fixtureId).toBe(want.played!.fixtureId);
      if (fixture.kind === "TOUR") expect(canonicalJson(read.rosterPack)).toBe(canonicalJson(generatedRunRoster(world, { tour: FIXTURE_TOUR }).pack));
      // The worker finds the stored run for it on its own model only.
      const setup = { format: "T20", gameId: String(s.setup.gameId), matchId: String(s.setup.matchId), seed: String(s.setup.seed), teamIds: s.setup.teams.map((t) => t.teamId), groundId: s.setup.ground.groundId };
      const lookup = (c: string) => (c === competition.competitionId ? competition : null);
      expect(findTournamentBinding({ ...setup, modelId: "synthetic-alpha-01", modelHash: s.setup.versions.modelHash }, [run], lookup, () => null)?.fixtureId).toBe(next.fixtureId);
      expect(findTournamentBinding({ ...setup, modelId: GAMEPLAY_T20_MODEL_ID, modelHash: GAMEPLAY_T20_MODEL_HASH }, [run], lookup, () => null)).toBeNull();
      const result = tournamentResultFromSession({ competition, fixture: next, runId: run.runId, runSeed: run.seed, session, superOverWinnerTeamId: null, teamName: fixtureTeamName, model });
      expect(result).toEqual(want.played!.result);
      results.push(result);
    }
    const cache = { current: null };
    while (viewTournament(competition, results).next) {
      results.push(
        simulateNextTournamentFixture(world, worldBytes, worldManifest, {
          competition,
          ...(fixture.kind === "TOUR" ? { tour: FIXTURE_TOUR } : {}),
          ...(squads ? { squads } : {}),
          runId: run.runId,
          runSeed: run.seed,
          results,
          ...(model ? { model } : {}),
        }, cache),
      );
    }
    expect(results).toEqual(want.finalResults);
    expect(viewTournament(competition, results).outcome).toEqual(want.outcome);
    const finalRun = AnyTournamentRunSchema.parse({ ...run, results });
    expect(finalRun.schemaId).toBe("LC_TOURNAMENT_RUN_V1");
    expect(await sha256Text(canonicalJson(finalRun))).toBe(want.finalRowSha256);
  }, 120_000);
});
