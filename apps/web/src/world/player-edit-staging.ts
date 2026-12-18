import type { PlayerEditSetV1, StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import { isPlayerEditSetEmpty, playerEditSetChangesNamesOnly, stagePlayerEditSetAsRoster, verifyPlayerEditSet } from "@lcxxvi/simulation";
import { createNewGameWorldCopy, type NewGameWorldCopy } from "./new-game-world.js";

/**
 * Player Editor: what a saved edit set means for a new exhibition (docs/pavilion/editor/STAGE_E2A_BUILD.md and
 * docs/pavilion/editor/STAGE_E2A_ROSTER_PATH.md).
 *
 * - An empty set (or identity text only) is the original world: the exhibition starts exactly as it does today.
 * - A set that changes names only becomes an existing `LC_NEW_GAME_WORLD_COPY_V1` (names and colours only), so no
 *   save, export or engine format changes.
 * - A set with edited ratings, roles, styles, hands, shot directions or created players becomes an existing roster
 *   import (owner item 182): `LC_ROSTER_IMPORT_V1`, staged and validated by the unchanged roster import, so the match
 *   plays the edited players exactly as it plays an imported roster (players marked user supplied, T20 on the roster
 *   calibration). Its names can still be used on their own instead.
 */
export type ExhibitionEditStaging =
  | { kind: "ORIGINAL" }
  | { kind: "WORLD_COPY"; copy: NewGameWorldCopy }
  | { kind: "ROSTER"; pack: StagedRosterPack; namesOnly: NewGameWorldCopy | null };

/** Only the names of the base world's own players, taken from the effective world. */
function namesOnlyWorld(base: WorldPack, effective: WorldPack): WorldPack {
  const names = new Map(effective.players.map(player => [player.playerId, player.name]));
  const world = structuredClone(base);
  for (const player of world.players) player.name = names.get(player.playerId) ?? player.name;
  return world;
}

export function stageEditSetForExhibition(raw: PlayerEditSetV1, base: WorldPack): ExhibitionEditStaging {
  const { set, world } = verifyPlayerEditSet(raw, base);
  if (isPlayerEditSetEmpty(set)) return { kind: "ORIGINAL" };
  if (playerEditSetChangesNamesOnly(set)) return { kind: "WORLD_COPY", copy: createNewGameWorldCopy(world, base) };
  const pack = stagePlayerEditSetAsRoster(set, base);
  const names = namesOnlyWorld(base, world);
  const renamed = names.players.some((player, index) => player.name !== base.players[index]!.name);
  return { kind: "ROSTER", pack, namesOnly: renamed ? createNewGameWorldCopy(names, base) : null };
}
