import { canonicalJson, compareCodePoints, type Player, type WorldPack } from "@lcxxvi/contracts";
import type { TieredAbilitiesRef, TieredFeaturedPlayersRefV2 } from "@lcxxvi/contracts/tiered";
import {
  TIERED_ABILITIES, TIERED_ABILITIES_CANONICAL_SHA256, TIERED_FEATURED_PACK_V2, TIERED_FEATURED_PACK_V2_CANONICAL_SHA256, TIERED_RESERVE_KEEPING,
  validateTieredAbilities, type TieredPlayerAbilities,
} from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import type { TieredSelectionPositions } from "./tiered-selection-v4.js";

/** The hash that gives the three guests their tiers and clubs. Its own name, so no other draw moves. */
export const TIERED_GUEST_PLACES_VERSION = "LC_TIERED_GUEST_PLACES_V1" as const;

/** Byte, canonical-hash and structural verification of the abilities list's data file against the pins in `TIERED_ABILITIES`. */
export function verifyTieredAbilitiesBytes(bytes: Readonly<Uint8Array>, world: WorldPack): ReadonlyMap<string, TieredPlayerAbilities> {
  const { file } = TIERED_ABILITIES;
  const refuse = (message: string) => { throw new Error(`INVALID_TIERED_ABILITIES: ${message}`); };
  if (bytes.byteLength !== file.byteLength || sha256Hex(bytes) !== file.fileSha256) refuse("bytes are not the pinned list");
  const input: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const abilities = validateTieredAbilities(input, world);
  if (sha256Hex(canonicalStateBytes(input)) !== file.canonicalSha256) refuse("canonical list pin mismatch");
  return abilities;
}

type Start = Readonly<{ base: WorldPack; effective: WorldPack; editedTraitIds: ReadonlySet<string> }>;

/** Whether the user's edit set left a starting player alone, and whether it left their club alone too. */
function untouched({ base, effective, editedTraitIds }: Start): Readonly<{ player: (playerId: string) => boolean; place: (playerId: string) => boolean }> {
  const before = new Map(base.players.map((p) => [p.playerId, p]));
  const now = new Map(effective.players.map((p) => [p.playerId, p]));
  const clubs = (world: WorldPack) => new Map(world.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
  const clubBefore = clubs(base);
  const clubNow = clubs(effective);
  const player = (id: string) => {
    const a = before.get(id);
    const b = now.get(id);
    return a !== undefined && b !== undefined && canonicalJson(a) === canonicalJson(b) && !editedTraitIds.has(id);
  };
  return { player, place: (id) => player(id) && clubBefore.get(id) === clubNow.get(id) };
}

/**
 * Which place each guest takes in a career, by its base seed alone: one guest to each starting tier, and in that tier the
 * first club, in the career's own order, whose ready place is `free`. A guest with no free place stays out.
 */
export function tieredGuestPlaces(baseSeed: string, free: (playerId: string) => boolean): readonly Readonly<{ featuredId: string; playerId: string }>[] {
  const draw = (...parts: readonly (string | number)[]) => sha256Hex(canonicalStateBytes([TIERED_GUEST_PLACES_VERSION, baseSeed, ...parts]));
  const inDrawnOrder = <T>(items: readonly T[], key: (item: T) => string) => items.map((item) => [key(item), item] as const).sort((a, b) => compareCodePoints(a[0], b[0])).map(([, item]) => item);
  const guests = inDrawnOrder(TIERED_FEATURED_PACK_V2.guests, (g) => draw("TIER", g.featuredId));
  return guests.flatMap((guest, tier) => {
    const place = inDrawnOrder(TIERED_FEATURED_PACK_V2.guestPlaces[tier]!, (id) => draw("CLUB", id)).find(free);
    return place === undefined ? [] : [{ featuredId: guest.featuredId, playerId: place }];
  });
}

const FEATURED = [
  ...TIERED_FEATURED_PACK_V2.stars.map((p) => ({ ...p, position: null, alwaysPlays: false })),
  ...TIERED_FEATURED_PACK_V2.guests,
];
const featuredOf = (ref: TieredFeaturedPlayersRefV2 | null) => (ref?.players ?? []).map((p) => ({ playerId: p.playerId, featured: FEATURED.find((f) => f.featuredId === p.featuredId)! }));

/**
 * The starting world of a career with the abilities list: the user's edits, then the list, then the star players, then the
 * guests. A player the user changed is left as they made them, and a player the user moved to another club keeps the
 * list's abilities there, but no star player or guest takes their place. A club's reserve keeper becomes one only if the club would
 * otherwise have a single keeper.
 */
export function withTieredAbilities(input: Start & Readonly<{ abilities: ReadonlyMap<string, TieredPlayerAbilities>; baseSeed: string;
  /** For checks: the guests' places instead of the career's own draw. */
  guestPlaces?: ReturnType<typeof tieredGuestPlaces>;
}>): Readonly<{
  world: WorldPack; abilities: TieredAbilitiesRef; featuredPlayers: TieredFeaturedPlayersRefV2 | null;
}> {
  const { player: unchanged, place: free } = untouched(input);
  const { effective } = input;
  const players = new Map<string, Player>(effective.players.map((p) => [p.playerId, p]));
  for (const [id, own] of input.abilities) if (unchanged(id)) players.set(id, { ...players.get(id)!, ...structuredClone(own) });
  const clubOf = new Map(effective.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
  const placed = [
    ...TIERED_FEATURED_PACK_V2.stars.filter((s) => free(s.playerId) && clubOf.get(s.playerId) === s.teamId).map(({ featuredId, playerId }) => ({ featuredId, playerId })),
    ...(input.guestPlaces ?? tieredGuestPlaces(input.baseSeed, free)),
  ];
  for (const { featuredId, playerId } of placed) {
    const { name, birthDate, batHand, bowlHand, bowlingStyle, role, skills, shotSectorWeights } = structuredClone(FEATURED.find((f) => f.featuredId === featuredId)!);
    players.set(playerId, { ...players.get(playerId)!, name, birthDate, batHand, bowlHand, bowlingStyle, role, skills, shotSectorWeights });
  }
  const taken = new Set(placed.map((p) => p.playerId));
  for (const { teamId, playerId } of TIERED_ABILITIES.reserveKeepers) {
    const squad = effective.teams.find((t) => t.teamId === teamId)!.squadIds;
    if (!free(playerId) || taken.has(playerId) || squad.filter((id) => players.get(id)!.role === "KEEPER").length >= 2) continue;
    const p = structuredClone(players.get(playerId)!);
    for (const skills of Object.values(p.skills)) skills.keeping = TIERED_RESERVE_KEEPING;
    players.set(playerId, { ...p, role: "KEEPER", bowlingStyle: null });
  }
  return {
    world: { ...effective, players: effective.players.map((p) => players.get(p.playerId)!) },
    abilities: {
      abilitiesId: TIERED_ABILITIES.abilitiesId, abilitiesCanonicalSha256: TIERED_ABILITIES_CANONICAL_SHA256,
      leftOutPlayerIds: [...input.abilities.keys()].filter((id) => !unchanged(id)).sort(compareCodePoints),
    },
    featuredPlayers: placed.length === 0 ? null : {
      featuredPackId: TIERED_FEATURED_PACK_V2.featuredPackId, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_V2_CANONICAL_SHA256, players: placed,
    },
  };
}

/**
 * Refuses references that are not to the shipped list and pack, a player in a place that is not theirs, anyone named twice
 * or out of the pack's order, two guests in one tier, and star players without the abilities list.
 */
export function assertTieredAbilities(abilities: TieredAbilitiesRef | null, featured: TieredFeaturedPlayersRefV2 | null): void {
  if (abilities !== null) {
    const left = abilities.leftOutPlayerIds;
    if (abilities.abilitiesCanonicalSha256 !== TIERED_ABILITIES_CANONICAL_SHA256 || left.some((id, i) => !/^p\d{3}$/.test(id) || (i > 0 && left[i - 1]! >= id))) {
      throw new Error("TIERED_WORLD_STATE_ABILITIES_NOT_PINNED");
    }
  }
  if (featured === null) return;
  const { stars, guests, guestPlaces } = TIERED_FEATURED_PACK_V2;
  const tierOf = (playerId: string) => guestPlaces.findIndex((places) => places.includes(playerId));
  const guestsIn = featured.players.filter((p) => guests.some((g) => g.featuredId === p.featuredId));
  const starsIn = stars.filter((s) => featured.players.some((p) => p.featuredId === s.featuredId && p.playerId === s.playerId));
  const good = abilities !== null && featured.featuredPackCanonicalSha256 === TIERED_FEATURED_PACK_V2_CANONICAL_SHA256
    && canonicalJson(featured.players.map((p) => p.featuredId)) === canonicalJson([...starsIn, ...guestsIn].map((p) => p.featuredId))
    && new Set(guestsIn.map((p) => p.featuredId)).size === guestsIn.length
    // The guests are listed in tier order, one a tier.
    && guestsIn.every((p, i) => tierOf(p.playerId) >= 0 && (i === 0 || tierOf(guestsIn[i - 1]!.playerId) < tierOf(p.playerId)));
  if (!good) throw new Error("TIERED_WORLD_STATE_FEATURED_PLAYERS_NOT_PINNED");
}

const LISTED_POSITIONS: ReadonlyMap<string, number> = new Map(TIERED_ABILITIES.positions.flatMap((ids, i) => ids.map((id) => [id, i + 1] as const)));
const RESERVE_KEEPERS: ReadonlySet<string> = new Set(TIERED_ABILITIES.reserveKeepers.map((r) => r.playerId));

/** What a career with the abilities list knows of its players for picking and ordering elevens. */
export function tieredSelectionPositions(abilities: TieredAbilitiesRef, featured: TieredFeaturedPlayersRefV2 | null): TieredSelectionPositions {
  const left = new Set(abilities.leftOutPlayerIds);
  const placed = new Map(featuredOf(featured).map((p) => [p.playerId, p.featured]));
  return {
    positionOf: (id) => (placed.has(id) ? placed.get(id)!.position : left.has(id) ? null : LISTED_POSITIONS.get(id) ?? null),
    isReserveKeeper: (id) => RESERVE_KEEPERS.has(id) && !left.has(id),
    alwaysPlays: (id) => placed.get(id)?.alwaysPlays ?? false,
  };
}

/** The shown names a career with the abilities list has of its own, by player id: its new spellings, then its star players. */
export function tieredAbilitiesNames(abilities: TieredAbilitiesRef | null, featured: TieredFeaturedPlayersRefV2 | null): ReadonlyMap<string, string> {
  const left = new Set(abilities?.leftOutPlayerIds);
  return new Map([
    ...(abilities ? Object.entries(TIERED_ABILITIES.names).filter(([id]) => !left.has(id)) : []),
    ...featuredOf(featured).map((p) => [p.playerId, p.featured.name] as const),
  ]);
}
