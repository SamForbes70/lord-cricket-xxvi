import type { StagedRosterPack, TournamentFixture, WorldPack } from "@lcxxvi/contracts";
import { RULE_MANIFESTS, SYNTHETIC_ALPHA_PACK } from "@lcxxvi/data";
import { createStagedRosterPack } from "@lcxxvi/simulation";
import type { generatedSelections } from "./generated-roster.js";

/** What the page needs of the tournaments before their own screen is opened, and the roster pack that generated sides share with the all-time greats. No match engine is imported here, because the page loads this at the start. */

/** sessionStorage key the match screen reads once to start the player's tournament fixture. */
export const TOURNAMENT_LAUNCH_KEY = "lcxxvi-tournament-launch";
/** `roster` is set for a tour or auctioned run: the match is played on its generated roster with these XIs. */
export type TournamentLaunch = {
  format: "T20" | "ODI";
  runId: string;
  runSeed: string;
  fixture: TournamentFixture;
  playerTeamId: string;
  roster?: { pack: StagedRosterPack; selections: ReturnType<typeof generatedSelections> };
  /** Rollout step 5 (ADR 038): the run's gameplay model (a V2 or, ADR 046, V3 run); absent for a synthetic-alpha-01 run. */
  model?: { modelId: string; modelHash: string };
};

/** The player's team in a run: a per-browser preference, not part of the stored run. */
export const teamKey = (runId: string) => `lcxxvi-tournament-team:${runId}`;
export function readPlayerTeam(runId: string): string | null {
  try {
    return localStorage.getItem(teamKey(runId));
  } catch {
    return null;
  }
}

export type GeneratedSquad = { teamId: string; name: string; colours: [string, string]; squadIds: string[] };
/** A roster pack holding just these squads, built from the fictional world through the normal roster checks. */
export function generatedRosterPack(world: WorldPack, sourceId: string, squads: readonly GeneratedSquad[]): StagedRosterPack {
  const ids = new Set(squads.flatMap((s) => s.squadIds));
  const players = world.players
    .filter((p) => ids.has(p.playerId))
    .map((p) => {
      const copy: Partial<WorldPack["players"][number]> = { ...p };
      delete copy.provenance;
      return copy;
    });
  const source = {
    version: "LC_ROSTER_IMPORT_V1",
    sourceId,
    world: {
      packId: world.packId,
      schemaVersion: world.schemaVersion,
      provenance: world.provenance,
      rulesIds: world.rulesIds,
      grounds: world.grounds,
      teams: squads.map((s) => ({ teamId: s.teamId, name: s.name, squadIds: s.squadIds, colours: s.colours })),
      players,
    },
  };
  return createStagedRosterPack(
    JSON.stringify(source),
    RULE_MANIFESTS.map((r) => r.rulesId),
    SYNTHETIC_ALPHA_PACK.manifest.variationIds,
  );
}
