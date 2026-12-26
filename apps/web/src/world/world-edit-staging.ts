import type { WorldPack } from "@lcxxvi/contracts";
import type { NationPack, WorldEditSetV1 } from "@lcxxvi/contracts/tiered";
import { isPlayerEditSetEmpty, playerEditSetChangesNamesOnly } from "@lcxxvi/simulation";
import { stageWorldEditSetAsRoster, verifyWorldEditSet } from "@lcxxvi/simulation/tiered";
import { createNewGameWorldCopy } from "./new-game-world.js";
import type { ExhibitionEditStaging } from "./player-edit-staging.js";

/**
 * Plan step 10, stage 10C: what a saved world edit set means for a new exhibition (stage 10A section 1.12), as
 * `stageEditSetForExhibition` does for a player edit set. No exhibition format changes.
 *
 * - Eight-team world: a set that changes nothing a match uses is the original world; one that changes only names and
 *   colours is an existing world copy.
 * - Any pitch, rating or other player edit, and any set over the three-tier world, is an existing roster import.
 */
export function stageWorldEditSetForExhibition(raw: WorldEditSetV1, base: WorldPack, nationPack: NationPack | null): ExhibitionEditStaging {
  const { set, world } = verifyWorldEditSet(raw, base, nationPack);
  if (set.baseWorldPackId === "fictional-eight-01") {
    if (set.clubs.length + set.grounds.length === 0 && isPlayerEditSetEmpty(set.players)) return { kind: "ORIGINAL" };
    if (playerEditSetChangesNamesOnly(set.players) && set.grounds.every(ground => ground.pitchPrior === undefined)) return { kind: "WORLD_COPY", copy: createNewGameWorldCopy(world, base) };
  }
  return { kind: "ROSTER", pack: stageWorldEditSetAsRoster(set, base, nationPack), namesOnly: null };
}
