import worldUrl from "../../../../packages/data/worlds/fictional-tiers-24-01.json?url";
import nationsUrl from "../../../../packages/data/worlds/fictional-nations-08-01.json?url";
import worldManifest from "../../../../packages/data/worlds/fictional-tiers-24-01.manifest.json" with { type: "json" };
import type { PlayerEditSetV1, WorldPack } from "@lcxxvi/contracts";
import type { NationPack } from "@lcxxvi/contracts/tiered";
import { TIERED_WORLD_INITIAL_TIER_TEAM_IDS, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { checkWorldEditSet, ratingEditedPlayerIds, verifyTieredWorldBytes, verifyWorldEditSet, worldEditDevelopmentNote, worldEditSeasonCloseCeiling, wrapPlayerEditSet, type WorldEditIssue } from "@lcxxvi/simulation/tiered";

/** Stage 10C: the world editor and the exhibition picker share this chunk, so the saved worlds' store sits in it too. */
export { WorldEditSetStore } from "@lcxxvi/persistence/world-edit";

/**
 * Player Editor stage E2b (docs/pavilion/editor/STAGE_E2B_BUILD.md): the three-tier world as an edit set's base, loaded
 * the first time a three-tier set is opened or made, so the editor's first download does not grow. A player set on
 * this base is checked as the world edit set a new career wraps it in (stage 10A section 2): the player checks of
 * stage E2a, then the three-tier ones (duplicate names refused, each club's 14 home and 6 foreign players, the
 * nations' 60 each) and the editor's one line on development (W7).
 */
export type TieredEditBase = Readonly<{
  world: WorldPack;
  nationPack: NationPack;
  baseWorldCanonicalSha256: string;
  /** Stage 10B: the starting tiers' club ids. */
  tiers: readonly (readonly string[])[];
  /** Every issue of the wrapped set, refusals first. */
  check: (draft: PlayerEditSetV1) => WorldEditIssue[];
  /** Throws as a new career would refuse the set. */
  verify: (draft: PlayerEditSetV1) => void;
  /** The one line on development for the set as it stands: the raised limit only once it changes a rating or adds a player. */
  developmentLine: (draft: PlayerEditSetV1) => string;
  /** Stage 10B: the season-close ceiling a career from the set would have, for the report's "five seasons on"; null for today's 86. */
  ratingCeiling: (draft: PlayerEditSetV1) => number | null;
}>;

async function bytesOf(url: string, what: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The ${what} could not be loaded.`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function loadTieredEditBase(): Promise<TieredEditBase> {
  const [worldBytes, nationBytes] = await Promise.all([bytesOf(worldUrl, "three-tier world"), bytesOf(nationsUrl, "nation pack")]);
  const { world, nationPack } = verifyTieredWorldBytes(worldBytes, worldManifest, nationBytes);
  return {
    world, nationPack, baseWorldCanonicalSha256: TIERED_WORLD_PINS.worldCanonicalSha256, tiers: TIERED_WORLD_INITIAL_TIER_TEAM_IDS,
    check: (draft) => {
      const { issues } = checkWorldEditSet(world, wrapPlayerEditSet(draft), nationPack);
      return [...issues.filter((i) => i.severity === "error"), ...issues.filter((i) => i.severity !== "error")];
    },
    verify: (draft) => { verifyWorldEditSet(wrapPlayerEditSet(draft), world, nationPack); },
    developmentLine: (draft) => worldEditDevelopmentNote({ mode: draft.mode, ratingEdited: ratingEditedPlayerIds(world, draft).length > 0 }),
    ratingCeiling: (draft) => worldEditSeasonCloseCeiling({ mode: draft.mode, ratingEdited: ratingEditedPlayerIds(world, draft).length > 0 }),
  };
}
