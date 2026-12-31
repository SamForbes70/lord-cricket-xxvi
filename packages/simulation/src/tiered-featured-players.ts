import { canonicalJson, type WorldPack } from "@lcxxvi/contracts";
import type { TieredFeaturedPlayersRef, TieredFeaturedPlayersRefV2, TieredFeaturedPlayersRefV3, TieredLifecycleState } from "@lcxxvi/contracts/tiered";
import { TIERED_FEATURED_PACK, TIERED_FEATURED_PACK_CANONICAL_SHA256 } from "@lcxxvi/data/tiered";
import { tieredLifecycleSeasonCloseCeiling } from "./tiered-lifecycle.js";

const clubOf = (world: WorldPack, playerId: string) => world.teams.find((t) => t.squadIds.includes(playerId))?.teamId;

/**
 * Puts the star players (`TIERED_FEATURED_PACK`) into a career's starting world, each in the place and under the id
 * of one player of their club. Nothing is drawn: the same world always gives the same result.
 *
 * With a world edit set, `effective` is the world the set gives. A star stays out where the set changed that player in
 * any way, moved them, or set their traits: the user's own change wins. `ref` is null when neither is placed.
 */
export function withTieredFeaturedPlayers(input: Readonly<{ base: WorldPack; effective: WorldPack; editedTraitIds: ReadonlySet<string> }>): Readonly<{
  world: WorldPack; ref: TieredFeaturedPlayersRef | null;
}> {
  const { base, effective } = input;
  const placed = TIERED_FEATURED_PACK.players.filter(({ playerId, teamId }) => {
    const before = base.players.find((p) => p.playerId === playerId);
    const now = effective.players.find((p) => p.playerId === playerId);
    return before !== undefined && now !== undefined && canonicalJson(now) === canonicalJson(before) && clubOf(effective, playerId) === teamId && !input.editedTraitIds.has(playerId);
  });
  if (placed.length === 0) return { world: effective, ref: null };
  const byId = new Map(placed.map(({ teamId: _teamId, ...star }) => { void _teamId; return [star.playerId, star] as const; }));
  return {
    world: { ...effective, players: effective.players.map((p) => (byId.has(p.playerId) ? { ...p, ...structuredClone(byId.get(p.playerId)!) } : p)) },
    ref: {
      featuredPackId: TIERED_FEATURED_PACK.featuredPackId, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_CANONICAL_SHA256,
      playerIds: placed.map((p) => p.playerId),
    },
  };
}

/** Refuses a reference that is not to the shipped pack, or that names anyone else (or anyone twice, or out of order). */
export function assertTieredFeaturedPlayers(ref: TieredFeaturedPlayersRef | null): void {
  if (ref === null) return;
  const listed = TIERED_FEATURED_PACK.players.map((p) => p.playerId).filter((id) => ref.playerIds.includes(id));
  if (ref.featuredPackCanonicalSha256 !== TIERED_FEATURED_PACK_CANONICAL_SHA256 || listed.join() !== ref.playerIds.join()) {
    throw new Error("TIERED_WORLD_STATE_FEATURED_PLAYERS_NOT_PINNED");
  }
}

/** Any star pack's reference: all three packs have the same limit and contract length. */
type AnyFeaturedRef = TieredFeaturedPlayersRef | TieredFeaturedPlayersRefV2 | TieredFeaturedPlayersRefV3;
/** The players a reference names, by id. */
export const tieredFeaturedIds = (ref: AnyFeaturedRef | null): readonly string[] => (ref === null ? [] : "players" in ref ? ref.players.map((p) => p.playerId) : ref.playerIds);

/** The limit each star player's ratings develop up to: the pack's, or an edited career's own limit when that is higher. */
export function tieredFeaturedCeilings(ref: AnyFeaturedRef, lifecycle: TieredLifecycleState): ReadonlyMap<string, number> {
  const ceiling = Math.max(TIERED_FEATURED_PACK.ratingCeiling, tieredLifecycleSeasonCloseCeiling(lifecycle) ?? 0);
  return new Map(tieredFeaturedIds(ref).map((id) => [id, ceiling]));
}

/** How many seasons each placed star player's first contract runs. */
export function tieredFeaturedContractSeasons(ref: AnyFeaturedRef | null): ReadonlyMap<string, number> {
  return new Map(tieredFeaturedIds(ref).map((id) => [id, TIERED_FEATURED_PACK.contractSeasons]));
}

/** The star players' names by id, for the screens (a career's name layer names the players whose places they took). */
export function tieredFeaturedNames(ref: TieredFeaturedPlayersRef | null): ReadonlyMap<string, string> {
  return new Map(TIERED_FEATURED_PACK.players.filter((p) => ref?.playerIds.includes(p.playerId)).map((p) => [p.playerId, p.name]));
}
