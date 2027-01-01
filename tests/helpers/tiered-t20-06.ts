/** A new three-tier career at its first opening, for tests and measurements of careers on the new engine. */
import { readFileSync } from "node:fs";
import { PERSISTENT_WORLD_STATE_V28_VERSION, type PersistentWorldStateV26 } from "@lcxxvi/contracts/tiered";
import * as sim from "@lcxxvi/simulation/tiered";

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url)));
export const { world: TIERED_WORLD, nationPack: NATIONS } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(new TextDecoder().decode(read("fictional-tiers-24-01.manifest.json"))), read("fictional-nations-08-01.json"));
/** The eight real nations of a world state V28 career. */
export const REAL_NATIONS = sim.verifyRealNationPackBytes(read("real-nations-08-01.json"), TIERED_WORLD);
export const ABILITIES = sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), TIERED_WORLD);

/** With `names`, the second name layer ("V3" for the third, which a new career has), abilities and stars, as the game starts a career; without, the world's own players. */
export function tieredCareer({ version, names, seed, controlledTeamId = "team-06" }: Readonly<{ version: string; names: boolean | "V3"; seed: string; controlledTeamId?: string }>): PersistentWorldStateV26 {
  return sim.createNewTieredWorldState({
    worldId: "world-t20-06", careerId: `career-${seed}`, baseSeed: seed, startDate: "2027-03-01", world: TIERED_WORLD, nationPack: version === PERSISTENT_WORLD_STATE_V28_VERSION ? REAL_NATIONS : NATIONS, controlledTeamId,
    worldStateVersion: version, ...(names ? { nameLayer: names === "V3" ? "V3" : "V2", abilities: ABILITIES } : {}),
  } as never).state as unknown as PersistentWorldStateV26;
}
