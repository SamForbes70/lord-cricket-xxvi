/**
 * Shared by scripts/stage-d/odi-tournament-fixtures-from-main.ts (which wrote tests/fixtures/odi-tournaments/main-2e2b98e
 * on main before the one-day tournament rollout, ADR 046) and tests/unit/rollout-odi-tournaments-compat.test.ts (which
 * carries the same stored one-day runs on with the current build). Only data and functions that exist unchanged on both
 * builds live here.
 */
import { UserCompetitionSchema, UserTourSchema, type Competition, type UserCompetition, type UserTour } from "@lcxxvi/contracts";
import { competitionById } from "@lcxxvi/data";
import { auctionSquads, createAuction, decideLot, awaitingPlayer, type AuctionDecision } from "../../apps/web/src/tournament/auction.js";
import { tourCompetition } from "../../apps/web/src/tournament/generated-roster.js";
import { world } from "./rollout-tournaments-fixture.js";

export { world, worldBytes, worldManifest } from "./rollout-tournaments-fixture.js";
export const ODI_FIXTURE_EXPORTED_AT = "2026-12-03T00:00:00.000Z";

export const ODI_FIXTURE_AUCTION_COMPETITION: UserCompetition = UserCompetitionSchema.parse({
  competitionId: "user-oditour-auction",
  title: "One-Day Auction Cup",
  format: "ODI",
  sourceType: "USER_AUTHORED",
  worldPackId: "fictional-eight-01",
  teamIds: ["team-01", "team-05", "team-07"],
  groundIds: ["ground-01", "ground-07"],
  structure: { kind: "ROUND_ROBIN", legs: 1, finalTopTwo: true },
  points: { win: 2, tie: 1, loss: 0 },
  summary: "A one-day round robin for 3 teams, then a final between the top two.",
});
export const ODI_FIXTURE_TOUR: UserTour = UserTourSchema.parse({
  tourId: "user-tour-oditour",
  title: "One-Day Tour",
  format: "ODI",
  hostTeamId: "team-06",
  touringName: "One-Day Wanderers",
  matches: 3,
  groundIds: ["ground-06", "ground-02"],
});
/** The player's auction decisions: bid on the first lots they may take, pass on one, then hand the rest to the AI. */
export const ODI_FIXTURE_AUCTION = { seed: "auction-oditour", playerTeamId: "team-05", opening: [{ kind: "BID", max: 8 }, { kind: "PASS" }, { kind: "BID", max: 6 }] as AuctionDecision[] };

export function odiFixtureAuctionState() {
  let state = createAuction(world, ODI_FIXTURE_AUCTION_COMPETITION, ODI_FIXTURE_AUCTION.seed, ODI_FIXTURE_AUCTION.playerTeamId);
  for (const decision of ODI_FIXTURE_AUCTION.opening) if (awaitingPlayer(world, state)) state = decideLot(world, state, decision);
  if (awaitingPlayer(world, state)) state = decideLot(world, state, { kind: "AUTO" });
  if (!state.complete) throw new Error("fixture auction did not complete");
  return { state, squads: auctionSquads(world, state) };
}

export type OdiFixtureRunKind = "CURATED" | "TOUR" | "AUCTION";
export type OdiFixtureRun = {
  name: string;
  kind: OdiFixtureRunKind;
  runId: string;
  seed: string;
  /** Results stored before the fixture was written (part-way through). */
  playedBefore: number;
  /** When set, the next fixture is played as the player would on the match screen, exported part-way through. */
  playedByUser?: { commandsBeforeExport: number };
};

export const ODI_FIXTURE_RUNS: readonly OdiFixtureRun[] = [
  { name: "curated-odi", kind: "CURATED", runId: "run-oditour-curated", seed: "tour-oditour-curated", playedBefore: 1, playedByUser: { commandsBeforeExport: 70 } },
  { name: "tour-odi", kind: "TOUR", runId: "run-oditour-tour", seed: "tour-oditour-tour", playedBefore: 1, playedByUser: { commandsBeforeExport: 70 } },
  { name: "auction-odi", kind: "AUCTION", runId: "run-oditour-auction", seed: "tour-oditour-auction", playedBefore: 1 },
];

/** The competition a fixture run plays. */
export function odiFixtureCompetition(run: OdiFixtureRun): Competition {
  if (run.kind === "CURATED") return competitionById("larchwood-westmere-series")!;
  if (run.kind === "TOUR") return tourCompetition(ODI_FIXTURE_TOUR);
  return ODI_FIXTURE_AUCTION_COMPETITION;
}

const worldTeamNames = Object.fromEntries(world.teams.map((t) => [t.teamId, t.name]));
/** Team names as the Tournaments screen shows them (a touring side by its tour's name). */
export function odiFixtureTeamName(id: string): string {
  return worldTeamNames[id] ?? (id === `xi-${ODI_FIXTURE_TOUR.tourId.slice("user-tour-".length)}` ? ODI_FIXTURE_TOUR.touringName : id);
}
