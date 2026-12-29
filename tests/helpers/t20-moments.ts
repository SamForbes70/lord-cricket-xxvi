import { suggestedEleven } from "@lcxxvi/data";
import { consequenceOf, singleMatchMoment } from "@lcxxvi/data/moments";
import type { MatchMomentId, PlannedMoment, WorldPack } from "@lcxxvi/contracts";
import { createT20CorpusRequest, createT20Session, validateT20MatchSetup, validateT20MomentResearchSetup, type T20Session } from "@lcxxvi/simulation";
import { readFileSync } from "node:fs";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { seededCase } from "../../scripts/tactical-directives/td-game.js";
import { playOn, T2005, worldBytes, worldManifest } from "./t20-05.js";

/** Matches on LC_T20_MATCH_V5 for tests (ADR 052). */
const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack, base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const byId = new Map(world.players.map((p) => [p.playerId, p]));

/** The request for one of the frozen set-ups, under the given match name if any. */
export function momentRequest(index: number, repeat: number, matchId?: string) {
  const request = createT20CorpusRequest(seededCase(index, repeat), base, world as never) as unknown as { setupVersion: string; modelHash: string; setup: { matchId: string; teamIds: string[]; groundId: string; modelId: string }; selectedTeams: { teamId: string }[] };
  request.selectedTeams = request.selectedTeams.map(({ teamId }) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "T20") }));
  const setup = { ...request.setup, modelId: T2005.modelId, ...(matchId ? { matchId } : {}) };
  return { ...request, setupVersion: "LC_T20_SETUP_V5", setup, modelHash: T2005.modelHash,
    moment: singleMatchMoment({ matchId: setup.matchId, format: "T20", ground: setup.groundId, teams: setup.teamIds.map((id) => ({ id })) }) };
}
export const plan = (id: MatchMomentId, innings: 0 | 1, over: number): PlannedMoment => ({ id, innings, over, consequence: consequenceOf(id, "T20") });
/** A match that has the moment a trial gives it, or none. */
export const trial = (index: number, repeat: number, planned: PlannedMoment | null): T20Session => createT20Session(validateT20MomentResearchSetup(momentRequest(index, repeat), worldBytes, worldManifest, planned));
/** A match whose own name gives it its moment, as a real one's does. */
export const named = (index: number, matchId: string): T20Session => createT20Session(validateT20MatchSetup(momentRequest(index, 0, matchId), worldBytes, worldManifest));
/** Both sides captained by the computer the player meets. */
export const captains = (at: T20Session, team: string) => proposeOpponentT20Command(at, team, undefined, false, false, { version: "V9" }) as unknown as Record<string, unknown> | null;
export const playOut = (s: T20Session, until: (s: T20Session) => boolean = () => false): T20Session => playOn(s, captains, until);
