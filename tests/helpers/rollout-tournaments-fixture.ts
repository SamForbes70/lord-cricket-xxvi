/**
 * Shared by scripts/rollout/tournament-fixtures-from-main.ts (which wrote tests/fixtures/rollout-tournaments on main
 * before the tournaments rollout) and tests/unit/rollout-tournaments-compat.test.ts (which carries the same stored
 * tournaments on with the current build). Only data and functions that exist unchanged on both builds live here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { UserCompetitionSchema, UserTourSchema, type Competition, type TournamentResult, type UserCompetition, type UserTour, type WorldPack } from "@lcxxvi/contracts";
import { competitionById } from "@lcxxvi/data";
import { viewTournament } from "@lcxxvi/projections";
import { auctionSquads, createAuction, decideLot, awaitingPlayer, type AuctionDecision } from "../../apps/web/src/tournament/auction.js";
import { tourCompetition } from "../../apps/web/src/tournament/generated-roster.js";

const root = resolve(import.meta.dirname, "../..");
export const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
export const worldManifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8")) as unknown;
export const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack;
export const FIXTURE_EXPORTED_AT = "2026-11-30T00:00:00.000Z";

const userCompetition = (over: Partial<UserCompetition>): UserCompetition =>
  UserCompetitionSchema.parse({
    sourceType: "USER_AUTHORED",
    worldPackId: "fictional-eight-01",
    points: { win: 2, tie: 1, loss: 0 },
    ...over,
  });

export const FIXTURE_USER_T20 = userCompetition({
  competitionId: "user-rollout5-t20",
  title: "Rollout Five Cup",
  format: "T20",
  teamIds: ["team-01", "team-02", "team-05", "team-07"],
  groundIds: ["ground-01", "ground-05"],
  structure: { kind: "ROUND_ROBIN", legs: 1, finalTopTwo: true },
  summary: "A T20 round robin for 4 teams, then a final between the top two.",
});
export const FIXTURE_AUCTION_T20 = userCompetition({
  competitionId: "user-rollout5-auction",
  title: "Rollout Five Auction Cup",
  format: "T20",
  teamIds: ["team-02", "team-03", "team-06"],
  groundIds: ["ground-02", "ground-06"],
  structure: { kind: "ROUND_ROBIN", legs: 1, finalTopTwo: true },
  summary: "A T20 round robin for 3 teams, then a final between the top two.",
});
export const FIXTURE_USER_ODI = userCompetition({
  competitionId: "user-rollout5-odi",
  title: "Rollout Five One-Day Series",
  format: "ODI",
  teamIds: ["team-04", "team-08"],
  groundIds: ["ground-04"],
  structure: { kind: "SERIES", matches: 3 },
  summary: "A 3-match one-day series.",
});
export const FIXTURE_TOUR: UserTour = UserTourSchema.parse({
  tourId: "user-tour-rollout5",
  title: "Rollout Five Tour",
  format: "T20",
  hostTeamId: "team-04",
  touringName: "Rollout Wanderers",
  matches: 5,
  groundIds: ["ground-04", "ground-08"],
});
/** The player's auction decisions: bid on the first lots they may take, pass on one, then hand the rest to the AI. */
export const FIXTURE_AUCTION = { seed: "auction-rollout5", playerTeamId: "team-03", opening: [{ kind: "BID", max: 9 }, { kind: "PASS" }, { kind: "BID", max: 6 }, { kind: "BID", max: 5 }] as AuctionDecision[] };

export function fixtureAuctionState() {
  let state = createAuction(world, FIXTURE_AUCTION_T20, FIXTURE_AUCTION.seed, FIXTURE_AUCTION.playerTeamId);
  for (const decision of FIXTURE_AUCTION.opening) if (awaitingPlayer(world, state)) state = decideLot(world, state, decision);
  if (awaitingPlayer(world, state)) state = decideLot(world, state, { kind: "AUTO" });
  if (!state.complete) throw new Error("fixture auction did not complete");
  return { state, squads: auctionSquads(world, state) };
}

export type FixtureRunKind = "CURATED" | "USER" | "TOUR" | "AUCTION";
export type FixtureRun = {
  name: string;
  kind: FixtureRunKind;
  runId: string;
  seed: string;
  /** Results stored before the fixture was written (mid-competition). */
  playedBefore: number;
  /** When set, the next fixture is played as the player would on the match screen, exported part-way through. */
  playedByUser?: { commandsBeforeExport: number };
};

export const FIXTURE_RUNS: readonly FixtureRun[] = [
  { name: "curated-t20", kind: "CURATED", runId: "run-rollout5-curated", seed: "tour-rollout5-curated", playedBefore: 7, playedByUser: { commandsBeforeExport: 120 } },
  { name: "user-t20", kind: "USER", runId: "run-rollout5-user", seed: "tour-rollout5-user", playedBefore: 3 },
  { name: "tour-t20", kind: "TOUR", runId: "run-rollout5-tour", seed: "tour-rollout5-tour", playedBefore: 2, playedByUser: { commandsBeforeExport: 90 } },
  { name: "auction-t20", kind: "AUCTION", runId: "run-rollout5-auction", seed: "tour-rollout5-auction", playedBefore: 2 },
  { name: "user-odi", kind: "USER", runId: "run-rollout5-odi", seed: "tour-rollout5-odi", playedBefore: 1 },
];

/** The competition a fixture run plays. */
export function fixtureCompetition(run: FixtureRun): Competition {
  if (run.kind === "CURATED") return competitionById("eight-nations-cup")!;
  if (run.kind === "TOUR") return tourCompetition(FIXTURE_TOUR);
  if (run.kind === "AUCTION") return FIXTURE_AUCTION_T20;
  return run.name === "user-odi" ? FIXTURE_USER_ODI : FIXTURE_USER_T20;
}

const worldTeamNames = Object.fromEntries(world.teams.map((t) => [t.teamId, t.name]));
/** Team names as the Tournaments screen shows them (a touring side by its tour's name). */
export function fixtureTeamName(id: string): string {
  return worldTeamNames[id] ?? (id === `xi-${FIXTURE_TOUR.tourId.slice("user-tour-".length)}` ? FIXTURE_TOUR.touringName : id);
}

/** Rollout step 5 only (added after the fixtures were written): the knockout of scripts/rollout/tournament-tie-seed-search.ts. */
export const TIE_SEARCH_COMPETITION = UserCompetitionSchema.parse({
  competitionId: "user-rollout5-knockout",
  title: "Rollout Five Knockout",
  format: "T20",
  sourceType: "USER_AUTHORED",
  worldPackId: "fictional-eight-01",
  teamIds: ["team-01", "team-03", "team-06"],
  groundIds: ["ground-03"],
  structure: { kind: "ROUND_ROBIN", legs: 1, finalTopTwo: true },
  points: { win: 2, tie: 1, loss: 0 },
  summary: "A T20 round robin for 3 teams, then a final between the top two.",
});
/** Fixed league results (team-01 beats both, team-03 beats team-06), so the final is team-01 v team-03. */
export function tieSearchLeague(): TournamentResult[] {
  const fixtures = viewTournament(TIE_SEARCH_COMPETITION, []).fixtures;
  const win = (i: number, winner: string): TournamentResult => {
    const f = fixtures[i]!;
    const homeWins = f.homeTeamId === winner;
    return {
      fixtureId: f.fixtureId, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId, resultKind: "WIN", winnerTeamId: winner, superOverWinnerTeamId: null,
      homeRuns: homeWins ? 150 : 120, homeWickets: 5, homeLegalBalls: 120, awayRuns: homeWins ? 120 : 151, awayWickets: homeWins ? 9 : 4, awayLegalBalls: homeWins ? 120 : 110,
      resultText: "Fixed league result for the tie search.", lastEventHash: "0".repeat(64),
    };
  };
  const results: TournamentResult[] = [];
  for (let i = 0; i < fixtures.length; i += 1) {
    const f = fixtures[i]!;
    const teams = [f.homeTeamId, f.awayTeamId];
    results.push(win(i, teams.includes("team-01") ? "team-01" : "team-03"));
  }
  return results;
}

