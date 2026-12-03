import { viewTournament } from "@lcxxvi/projections";
import { CompetitionSchema, TournamentResultSchema, UserTourSchema, type StagedRosterPack, type TournamentResult, type WorldPack } from "@lcxxvi/contracts";
import { registeredModel } from "@lcxxvi/simulation";
import { playTournamentFixture, tournamentModelFitsFormat, type TournamentModel, type TournamentOdiAutopilot } from "./runner.js";
import { generatedRunRoster, playGeneratedFixture, tourCompetition, type GeneratedSquad } from "./generated-roster.js";

/**
 * What the Tournaments screen sends the tournament worker for one fixture. For a tour (owner decision A1a), `tour`
 * holds its choices and `competition` is ignored: the series is derived from it. For an auctioned run (owner decision
 * B2b), `squads` are the auction's squads (already checked by the page). `model` is the run's gameplay model (rollout
 * step 4, ADR 038): absent or null for a synthetic-alpha-01 run (V1). `odiAutopilot` is a one-day run's autopilot
 * (ADR 046): the one-day autopilot V2 for a V3 run, absent otherwise. Neither is persisted here.
 */
export type TournamentWorkerRequest = {
  id: number;
  competition: unknown;
  tour?: unknown;
  squads?: GeneratedSquad[];
  runId: string;
  runSeed: string;
  results: TournamentResult[];
  model?: TournamentModel;
  odiAutopilot?: TournamentOdiAutopilot;
};
export type TournamentWorkerResponse = { id: number; result: TournamentResult | null; error: string | null };

/**
 * A run's model as sent by the page: a registered model other than synthetic-alpha-01 that may play the format (a T20
 * gameplay model for T20, ADR 038; the one-day gameplay model for ODI, ADR 046).
 */
export function checkedTournamentModel(raw: unknown, format: "T20" | "ODI"): TournamentModel {
  if (raw === undefined || raw === null) return null;
  const { modelId, modelHash } = raw as { modelId?: unknown; modelHash?: unknown };
  const entry = registeredModel(modelId, modelHash);
  if (!entry || entry.modelId === "synthetic-alpha-01") throw new Error("TOURNAMENT_MODEL_UNSUPPORTED");
  const model = { modelId: entry.modelId, modelHash: entry.modelHash };
  if (!tournamentModelFitsFormat(model, format)) throw new Error("TOURNAMENT_MODEL_UNSUPPORTED");
  return model;
}

/**
 * Plays the next fixture of a run (the tournament worker's whole job, kept here so it can be tested without a worker).
 * `cache` keeps the last generated roster between calls; it holds nothing that changes a result.
 */
export function simulateNextTournamentFixture(
  world: WorldPack,
  worldBytes: Uint8Array,
  worldManifest: unknown,
  request: Omit<TournamentWorkerRequest, "id">,
  cache: { current: { key: string; pack: StagedRosterPack; squads: GeneratedSquad[] } | null } = { current: null },
): TournamentResult {
  const teamNames = Object.fromEntries(world.teams.map((t) => [t.teamId, t.name]));
  const results = request.results.map((r) => TournamentResultSchema.parse(r));
  if (request.tour !== undefined) {
    const tour = UserTourSchema.parse(request.tour);
    const competition = tourCompetition(tour);
    const model = checkedTournamentModel(request.model, competition.format);
    const next = viewTournament(competition, results).next;
    if (!next) throw new Error("The tour is already finished.");
    const key = JSON.stringify(tour);
    if (cache.current?.key !== key) cache.current = { key, ...generatedRunRoster(world, { tour }) };
    const squads = cache.current.squads;
    return playGeneratedFixture({
      world,
      pack: cache.current.pack,
      squads,
      competition,
      fixture: next,
      runId: request.runId,
      runSeed: request.runSeed,
      teamName: (id) => squads.find((s) => s.teamId === id)?.name ?? teamNames[id] ?? id,
      model,
      odiAutopilot: request.odiAutopilot ?? null,
    });
  }
  const parsed = CompetitionSchema.safeParse(request.competition);
  if (!parsed.success) throw new Error("Unknown tournament.");
  const competition = parsed.data;
  const model = checkedTournamentModel(request.model, competition.format);
  const next = viewTournament(competition, results).next;
  if (!next) throw new Error("The tournament is already finished.");
  if (request.squads !== undefined) {
    const key = JSON.stringify(["auction", request.runId, request.squads]);
    if (cache.current?.key !== key) cache.current = { key, ...generatedRunRoster(world, { runId: request.runId, squads: request.squads }) };
    return playGeneratedFixture({
      world,
      pack: cache.current.pack,
      squads: cache.current.squads,
      competition,
      fixture: next,
      runId: request.runId,
      runSeed: request.runSeed,
      teamName: (id) => teamNames[id] ?? id,
      model,
      odiAutopilot: request.odiAutopilot ?? null,
    });
  }
  return playTournamentFixture({
    competition,
    fixture: next,
    runId: request.runId,
    runSeed: request.runSeed,
    worldBytes,
    worldManifest,
    teamName: (id) => teamNames[id] ?? id,
    model,
    odiAutopilot: request.odiAutopilot ?? null,
  });
}
