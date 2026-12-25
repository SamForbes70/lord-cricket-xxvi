import { canonicalJson, type StagedRosterPack, type WorldPack } from "@lcxxvi/contracts";
import type { NationPack } from "@lcxxvi/contracts/tiered";
import { RULE_MANIFESTS, SYNTHETIC_ALPHA_PACK } from "@lcxxvi/data";
import { playerEditRosterSourceId, rosterSourceFromWorld } from "./player-edit-roster.js";
import { createStagedRosterPack } from "./roster-import.js";
import { applyWorldEditSet, verifyWorldEditSet } from "./world-edit-set.js";

/**
 * A saved world as an imported roster for an exhibition (stage 10A section 1.12; owner items 182 and 193): player,
 * club and ground edits, whole grounds with their pitches. Tier swaps are for careers and are left out, so a swap never
 * changes an exhibition. The whole set is verified first.
 */
export function stageWorldEditSetAsRoster(raw: unknown, base: WorldPack, nationPack: NationPack | null): StagedRosterPack {
  const { set } = verifyWorldEditSet(raw, base, nationPack);
  const world = applyWorldEditSet(base, { ...set, tierSwaps: [] });
  const source = rosterSourceFromWorld(world, playerEditRosterSourceId(set.worldEditSetId));
  return createStagedRosterPack(canonicalJson(source), RULE_MANIFESTS.map((rule) => rule.rulesId), SYNTHETIC_ALPHA_PACK.manifest.variationIds);
}
