/**
 * The players the score is measured on: every shipped world, as a new game starts with it. Read only.
 */
import { readFileSync } from "node:fs";
import type { WorldPack } from "@lcxxvi/contracts";
import { verifyTieredAbilitiesBytes, withTieredAbilities } from "@lcxxvi/simulation/tiered";
import { readGreats, type GreatsFile } from "../../apps/web/src/greats/greats.js";

export type Player = Omit<WorldPack["players"][number], "provenance">;
export type Population = { name: string; tiers: { label: string; players: Player[] }[] };
const read = <T,>(name: string) => JSON.parse(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url), "utf8")) as T;

export const tieredManifest = read<{ initialTiers: { tierId: string; teamIds: string[] }[]; homeGroundIds: Record<string, string> }>("fictional-tiers-24-01.manifest.json");
export const eightWorld = read<WorldPack>("fictional-eight-01.json");
export const tieredWorld = read<WorldPack>("fictional-tiers-24-01.json");

/** The three-tier world as a career with the default names starts with it: the abilities list, the stars and the guests. */
export function abilitiesWorld(): WorldPack {
  const bytes = new Uint8Array(readFileSync(new URL("../../packages/data/worlds/namesake-abilities-24-01.json", import.meta.url)));
  return withTieredAbilities({ base: tieredWorld, effective: tieredWorld, editedTraitIds: new Set(), abilities: verifyTieredAbilitiesBytes(bytes, tieredWorld), baseSeed: "lcxxvi-player-score-v1" }).world;
}

export function byTier(world: WorldPack, tiers = tieredManifest.initialTiers): Population["tiers"] {
  const known = new Map(world.players.map((p) => [p.playerId, p]));
  return tiers.map((t) => ({ label: t.tierId, players: t.teamIds.flatMap((id) => world.teams.find((x) => x.teamId === id)!.squadIds.map((pid) => known.get(pid)!)) }));
}

export function populations(later?: string): Population[] {
  const out: Population[] = [
    { name: "three-tier, invented names", tiers: byTier(tieredWorld) },
    { name: "three-tier, default names", tiers: byTier(abilitiesWorld()) },
    { name: "eight-team", tiers: [{ label: "all", players: [...eightWorld.players] }] },
    { name: "greats", tiers: [{ label: "all", players: readGreats(read<GreatsFile>("all-time-greats-01.json")).map((g) => g.player) }] },
  ];
  if (later) {
    const world = JSON.parse(readFileSync(later, "utf8")) as WorldPack, m = JSON.parse(readFileSync(later.replace(/\.json$/, ".manifest.json"), "utf8")) as typeof tieredManifest;
    out.push({ name: "three-tier, after five seasons", tiers: byTier(world, m.initialTiers) });
  }
  return out;
}
