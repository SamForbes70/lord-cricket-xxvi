import worldText from "../../../../packages/data/worlds/fictional-eight-01.json?raw";
import worldManifest from "../../../../packages/data/worlds/fictional-eight-01.manifest.json" with { type: "json" };
import type { StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import type { GeneratedSquad } from "./generated-roster.js";
import { simulateNextTournamentFixture, type TournamentWorkerRequest, type TournamentWorkerResponse } from "./simulate-next.js";

/**
 * Stage 15 (owner decision 11a): simulates tournament fixtures off the page's main thread, so the screen stays
 * responsive. The page sends the competition (curated or user-authored; checked here against its schema), the run's id,
 * seed and model, and the results so far; the worker plays the next fixture and replies with its result. It keeps no
 * state between messages that could change a result (simulate-next.ts).
 */
export type { TournamentWorkerRequest, TournamentWorkerResponse };

const worldBytes = new TextEncoder().encode(worldText);
const world = JSON.parse(worldText) as WorldPack;
/** Generated rosters are rebuilt from the world and a tour's choices; the last one is kept for the next fixture. */
const cache: { current: { key: string; pack: StagedRosterPack; squads: GeneratedSquad[] } | null } = { current: null };

self.onmessage = (event: MessageEvent<TournamentWorkerRequest>) => {
  const request = event.data;
  let response: TournamentWorkerResponse;
  try {
    response = { id: request.id, result: simulateNextTournamentFixture(world, worldBytes, worldManifest, request, cache), error: null };
  } catch (error) {
    response = { id: request.id, result: null, error: error instanceof Error ? error.message : "The match could not be played." };
  }
  (self as unknown as Worker).postMessage(response);
};
