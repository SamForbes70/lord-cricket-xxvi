import { canonicalJson, compareCodePoints, type Player, type WorldPack } from "@lcxxvi/contracts";
import { TIERED_FEATURED_PACK_V3_ID, type TieredAbilitiesRef, type TieredFeaturedPlayersRefV2, type TieredFeaturedPlayersRefV3 } from "@lcxxvi/contracts/tiered";
import {
  TIERED_ABILITIES, TIERED_ABILITIES_CANONICAL_SHA256, TIERED_FEATURED_PACK_V2, TIERED_FEATURED_PACK_V2_CANONICAL_SHA256,
  TIERED_FEATURED_PACK_V3, TIERED_FEATURED_PACK_V3_CANONICAL_SHA256, TIERED_RESERVE_KEEPING, validateTieredAbilities, type TieredPlayerAbilities,
} from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import type { TieredSelectionPositions } from "./tiered-selection-v4.js";

/** The hash that gives the three guests their tiers and clubs. Its own name, so no other draw moves. */
export const TIERED_GUEST_PLACES_VERSION = "LC_TIERED_GUEST_PLACES_V1" as const;
/** The hash that scatters the thirteen named cricketers (owner request 20). Its own name too, so the guests stay where they were. */
export const TIERED_CAST_PLACES_VERSION = "LC_TIERED_CAST_PLACES_V1" as const;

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

type Place = Readonly<{ featuredId: string; playerId: string }>;
const drawOf = (version: string, baseSeed: string) => (...parts: readonly (string | number)[]) => sha256Hex(canonicalStateBytes([version, baseSeed, ...parts]));
const inDrawnOrder = <T>(items: readonly T[], key: (item: T) => string) => items.map((item) => [key(item), item] as const).sort((a, b) => compareCodePoints(a[0], b[0])).map(([, item]) => item);

/**
 * Which place each guest takes in a career, by its base seed alone: one guest to each starting tier, and in that tier the
 * first club, in the career's own order, whose ready place is `free`. A guest with no free place stays out.
 */
export function tieredGuestPlaces(baseSeed: string, free: (playerId: string) => boolean): readonly Place[] {
  const draw = drawOf(TIERED_GUEST_PLACES_VERSION, baseSeed);
  const guests = inDrawnOrder(TIERED_FEATURED_PACK_V2.guests, (g) => draw("TIER", g.featuredId));
  return guests.flatMap((guest, tier) => {
    const place = inDrawnOrder(TIERED_FEATURED_PACK_V2.guestPlaces[tier]!, (id) => draw("CLUB", id)).find(free);
    return place === undefined ? [] : [{ featuredId: guest.featuredId, playerId: place }];
  });
}

/**
 * Which place each of the thirteen named cricketers takes in a career, by its base seed alone: four to each starting tier
 * and one more to one of them, and in a tier each to a different club, the first in the career's own order whose ready
 * place is `free`. Anyone a tier has no free place for stays out. In the pack's order.
 */
export function tieredCastPlaces(baseSeed: string, free: (playerId: string) => boolean): readonly Place[] {
  const draw = drawOf(TIERED_CAST_PLACES_VERSION, baseSeed);
  const { cast, castPlaces } = TIERED_FEATURED_PACK_V3;
  const players = inDrawnOrder(cast, (p) => draw("PLAYER", p.featuredId));
  const placeOf = new Map(inDrawnOrder(castPlaces.map((_, tier) => tier), (tier) => draw("TIER", tier)).flatMap((tier, turn) => {
    const places = inDrawnOrder(castPlaces[tier]!, (id) => draw("CLUB", id)).filter(free);
    return players.filter((_, i) => i % castPlaces.length === turn).slice(0, places.length).map((p, i) => [p.featuredId, places[i]!] as const);
  }));
  return cast.flatMap(({ featuredId }) => (placeOf.has(featuredId) ? [{ featuredId, playerId: placeOf.get(featuredId)! }] : []));
}

/** Either star pack's reference: the second in world states V25 and V26, the third in V27. */
type FeaturedRef = TieredFeaturedPlayersRefV2 | TieredFeaturedPlayersRefV3;
/** The third pack begins with the second's stars and guests, so one list serves both. Only a star's place differs: see `starsOf`. */
const FEATURED = [
  ...TIERED_FEATURED_PACK_V3.stars.map((p) => ({ ...p, position: null, alwaysPlays: false })),
  ...TIERED_FEATURED_PACK_V3.guests,
  ...TIERED_FEATURED_PACK_V3.cast,
];
/** Each star's place: the packs differ in one (owner decision of 1 January 2027, Julian Penwright to Brighton). */
const starsOf = (third: boolean) => (third ? TIERED_FEATURED_PACK_V3 : TIERED_FEATURED_PACK_V2).stars;
const featuredOf = (ref: FeaturedRef | null) => (ref?.players ?? []).map((p) => ({ playerId: p.playerId, featured: FEATURED.find((f) => f.featuredId === p.featuredId)! }));

/**
 * The starting world of a career with the abilities list: the user's edits, then the list, then the star players, then the
 * guests, then with `cast` (world state V27) the thirteen named cricketers. A player the user changed is left as they made them, and a player the user moved to another club keeps the
 * list's abilities there, but no star player, guest or named cricketer takes their place. A club's reserve keeper becomes one only if the club would
 * otherwise have a single keeper.
 */
export function withTieredAbilities(input: Start & Readonly<{ abilities: ReadonlyMap<string, TieredPlayerAbilities>; baseSeed: string;
  /** For checks: the guests' places instead of the career's own draw. */
  guestPlaces?: ReturnType<typeof tieredGuestPlaces>;
  /** The third star pack in place of the second: "DRAWN" for the career's own draw, or the thirteen's places, for checks. */
  cast?: "DRAWN" | readonly Place[];
}>): Readonly<{
  world: WorldPack; abilities: TieredAbilitiesRef; featuredPlayers: FeaturedRef | null;
}> {
  const { player: unchanged, place: free } = untouched(input);
  const { effective } = input;
  const players = new Map<string, Player>(effective.players.map((p) => [p.playerId, p]));
  for (const [id, own] of input.abilities) if (unchanged(id)) players.set(id, { ...players.get(id)!, ...structuredClone(own) });
  const clubOf = new Map(effective.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
  const placed = [
    ...starsOf(input.cast !== undefined).filter((s) => free(s.playerId) && clubOf.get(s.playerId) === s.teamId).map(({ featuredId, playerId }) => ({ featuredId, playerId })),
    ...(input.guestPlaces ?? tieredGuestPlaces(input.baseSeed, free)),
    ...(input.cast === "DRAWN" ? tieredCastPlaces(input.baseSeed, free) : input.cast ?? []),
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
    featuredPlayers: placed.length === 0 ? null : input.cast !== undefined ? {
      featuredPackId: TIERED_FEATURED_PACK_V3.featuredPackId, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_V3_CANONICAL_SHA256, players: placed,
    } : {
      featuredPackId: TIERED_FEATURED_PACK_V2.featuredPackId, featuredPackCanonicalSha256: TIERED_FEATURED_PACK_V2_CANONICAL_SHA256, players: placed,
    },
  };
}

/**
 * Refuses references that are not to the shipped list and pack, a player in a place that is not theirs, anyone named twice
 * or out of the pack's order, two guests in one tier, two of the thirteen at one club or too many in one tier, and star
 * players without the abilities list.
 */
export function assertTieredAbilities(abilities: TieredAbilitiesRef | null, featured: FeaturedRef | null): void {
  if (abilities !== null) {
    const left = abilities.leftOutPlayerIds;
    if (abilities.abilitiesCanonicalSha256 !== TIERED_ABILITIES_CANONICAL_SHA256 || left.some((id, i) => !/^p\d{3}$/.test(id) || (i > 0 && left[i - 1]! >= id))) {
      throw new Error("TIERED_WORLD_STATE_ABILITIES_NOT_PINNED");
    }
  }
  if (featured === null) return;
  const { guests, guestPlaces } = TIERED_FEATURED_PACK_V2;
  const tierOf = (playerId: string) => guestPlaces.findIndex((places) => places.includes(playerId));
  const guestsIn = featured.players.filter((p) => guests.some((g) => g.featuredId === p.featuredId));
  const third = featured.featuredPackId === TIERED_FEATURED_PACK_V3_ID;
  const starsIn = starsOf(third).filter((s) => featured.players.some((p) => p.featuredId === s.featuredId && p.playerId === s.playerId));
  const { cast, castPlaces } = TIERED_FEATURED_PACK_V3;
  const castIn = third ? cast.flatMap((c) => featured.players.filter((p) => p.featuredId === c.featuredId)) : [];
  // Each club has one ready place, so a different place is a different club.
  const castByTier = castPlaces.map((places) => castIn.filter((p) => places.includes(p.playerId)).length);
  const shared = cast.length / castPlaces.length;
  const good = abilities !== null && featured.featuredPackCanonicalSha256 === (third ? TIERED_FEATURED_PACK_V3_CANONICAL_SHA256 : TIERED_FEATURED_PACK_V2_CANONICAL_SHA256)
    && canonicalJson(featured.players.map((p) => p.featuredId)) === canonicalJson([...starsIn, ...guestsIn, ...castIn].map((p) => p.featuredId))
    && new Set(castIn.map((p) => p.featuredId)).size === castIn.length && new Set(castIn.map((p) => p.playerId)).size === castIn.length
    && castByTier.reduce((a, b) => a + b, 0) === castIn.length && castByTier.every((n) => n <= Math.ceil(shared)) && castByTier.filter((n) => n > shared).length <= 1
    && new Set(guestsIn.map((p) => p.featuredId)).size === guestsIn.length
    // The guests are listed in tier order, one a tier.
    && guestsIn.every((p, i) => tierOf(p.playerId) >= 0 && (i === 0 || tierOf(guestsIn[i - 1]!.playerId) < tierOf(p.playerId)));
  if (!good) throw new Error("TIERED_WORLD_STATE_FEATURED_PLAYERS_NOT_PINNED");
}

const LISTED_POSITIONS: ReadonlyMap<string, number> = new Map(TIERED_ABILITIES.positions.flatMap((ids, i) => ids.map((id) => [id, i + 1] as const)));
const RESERVE_KEEPERS: ReadonlySet<string> = new Set(TIERED_ABILITIES.reserveKeepers.map((r) => r.playerId));

/** What a career with the abilities list knows of its players for picking and ordering elevens. */
export function tieredSelectionPositions(abilities: TieredAbilitiesRef, featured: FeaturedRef | null): TieredSelectionPositions {
  const left = new Set(abilities.leftOutPlayerIds);
  const placed = new Map(featuredOf(featured).map((p) => [p.playerId, p.featured]));
  return {
    positionOf: (id) => (placed.has(id) ? placed.get(id)!.position : left.has(id) ? null : LISTED_POSITIONS.get(id) ?? null),
    isReserveKeeper: (id) => RESERVE_KEEPERS.has(id) && !left.has(id),
    alwaysPlays: (id) => placed.get(id)?.alwaysPlays ?? false,
  };
}

/** The shown names a career with the abilities list has of its own, by player id: its new spellings, then its star players. */
export function tieredAbilitiesNames(abilities: TieredAbilitiesRef | null, featured: FeaturedRef | null): ReadonlyMap<string, string> {
  const left = new Set(abilities?.leftOutPlayerIds);
  return new Map([
    ...(abilities ? Object.entries(TIERED_ABILITIES.names).filter(([id]) => !left.has(id)) : []),
    ...featuredOf(featured).map((p) => [p.playerId, p.featured.name] as const),
  ]);
}
