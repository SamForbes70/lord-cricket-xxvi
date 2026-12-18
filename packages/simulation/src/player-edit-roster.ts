import { canonicalJson, type PlayerEditSetV1, type StagedRosterPack, type WorldPack } from "@lcxxvi/contracts";
import { RULE_MANIFESTS, SYNTHETIC_ALPHA_PACK } from "@lcxxvi/data";
import { verifyPlayerEditSet } from "./player-edit-set.js";
import { createStagedRosterPack } from "./roster-import.js";

/**
 * Owner item 182 (docs/decisions/OWNER_DECISIONS_2026-12-07.md): edited abilities reach exhibition matches through the
 * existing roster import path. A verified `LC_PLAYER_EDIT_SET_V1` and its pinned base world become an
 * `LC_ROSTER_IMPORT_V1` source, which the unchanged roster import (`createStagedRosterPack`) validates and stages exactly
 * as it does a file the user imports. No new save, match or roster format: the result is an ordinary
 * `LC_STAGED_ROSTER_PACK_V1`, every player in it carries the roster import's `USER_SUPPLIED` provenance, and T20 plays
 * it on the roster calibration as any imported roster does.
 *
 * Pure: no clock, randomness or storage. The same set and base world always give the same bytes.
 */

export type PlayerEditRosterSource = {
  version: "LC_ROSTER_IMPORT_V1";
  sourceId: string;
  world: Omit<WorldPack, "players"> & { players: Omit<WorldPack["players"][number], "provenance">[] };
};

/** The roster import's `sourceId` for an edit set (an `IDSchema` value: the set id is already one). */
export function playerEditRosterSourceId(editSetId: string): string {
  return `edit-set-${editSetId}`.slice(0, 128);
}

/**
 * An effective world as a roster import source: every player with every rating and exposure count supplied (so no
 * declared prior of 50 is used), and the world's own provenance dropped, because the roster import stamps its own.
 * Exported for tests that feed the roster validation a world the edit set checks would never produce.
 */
export function rosterSourceFromWorld(world: WorldPack, sourceId: string): PlayerEditRosterSource {
  return {
    version: "LC_ROSTER_IMPORT_V1",
    sourceId,
    world: {
      packId: world.packId,
      schemaVersion: world.schemaVersion,
      provenance: world.provenance,
      rulesIds: [...world.rulesIds],
      grounds: structuredClone(world.grounds),
      teams: structuredClone(world.teams),
      players: world.players.map(player => {
        const copy: Partial<WorldPack["players"][number]> = structuredClone(player);
        delete copy.provenance;
        return copy as Omit<WorldPack["players"][number], "provenance">;
      }),
    },
  };
}

/** A stored edit set and its base world as a roster import source. Refuses a set that does not verify. */
export function playerEditSetToRosterSource(raw: PlayerEditSetV1 | unknown, base: WorldPack): PlayerEditRosterSource {
  const { set, world } = verifyPlayerEditSet(raw, base);
  return rosterSourceFromWorld(world, playerEditRosterSourceId(set.editSetId));
}

/**
 * A stored edit set as a staged roster pack, through the existing roster import and its validation (rules and
 * variations as the exhibition screen's own "Import roster" uses them).
 */
export function stagePlayerEditSetAsRoster(raw: PlayerEditSetV1 | unknown, base: WorldPack): StagedRosterPack {
  const source = playerEditSetToRosterSource(raw, base);
  return createStagedRosterPack(canonicalJson(source), RULE_MANIFESTS.map(rule => rule.rulesId), SYNTHETIC_ALPHA_PACK.manifest.variationIds);
}
