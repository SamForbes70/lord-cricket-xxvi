import type { WorldPack } from "@lcxxvi/contracts";
import { TieredNameLayerV1Schema, TieredNameLayerV2Schema, TieredNameLayerV3Schema, type TieredNameLayerV1, type TieredNameLayerV2, type TieredNameLayerV3 } from "@lcxxvi/contracts/tiered";
import { TIERED_WORLD_PINS } from "./world-pins.js";

/**
 * Trust anchor of the optional name layer `australian-domestic-names-24-01` (owner decisions of 17 December 2026): the
 * layer file's bytes and canonical hash. `TIERED_WORLD_PINS` and `FROZEN_WORLD_PINS` are unchanged. The layer holds
 * altered names of real Australian domestic clubs and players, so it is not fictional; the fictional-name check
 * (`real-name-check-list.json`) keeps applying to the fictional world and is not applied to this layer.
 */
export const TIERED_NAME_LAYER_PINS = Object.freeze({
  nameLayerId: "australian-domestic-names-24-01",
  fileSha256: "a9b12d5a23a9145b5556a32ff0c3c352944e333cfa1d35571bcf6261ee3eec1c",
  canonicalSha256: "754444acf0b903850b8972a468f1f2c1fc1d908f1e2631fa811feddbf6c0ed9a",
  byteLength: 137377,
} as const);

/** Trust anchor of the second name layer, `australian-indian-names-24-02` (owner items 242 to 248 and 269 to 273), as above. */
export const TIERED_NAME_LAYER_V2_PINS = Object.freeze({
  nameLayerId: "australian-indian-names-24-02",
  fileSha256: "4820603d83ed6bb139f22a2da859dbe124f5d1baab5d4c1a70899412a3cc1744",
  canonicalSha256: "46c5a52537d4830474d8f7bcdaeb94aa1ecc14c15d4c7bfc9e391ba45ba923db",
  byteLength: 143651,
} as const);

/** Trust anchor of the third name layer, `australian-indian-names-24-03` (owner request 22, Brighton Dads and Lads), as above. */
export const TIERED_NAME_LAYER_V3_PINS = Object.freeze({
  nameLayerId: "australian-indian-names-24-03",
  fileSha256: "ef39523e3f89f62f4c05b3f32fc6dfbfd0216dcf28bbeb7466e94edf93af712e",
  canonicalSha256: "73186bdb4d70ff8e693e75bd1c5a0f7d33ea2185cbb62f36b70588f9ba45b49a",
  byteLength: 143633,
} as const);

function assert(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(`INVALID_TIERED_NAME_LAYER: ${message}`);
}
const unique = (items: readonly string[]) => new Set(items.map((s) => s.toLowerCase())).size === items.length;
const LISTED_TIERS: readonly (readonly string[])[] = [
  ["CLB-07", "CLB-08", "CLB-09", "CLB-10", "CLB-11", "CLB-12", "CLB-13", "CLB-14"],
  ["CLB-15", "CLB-16", "CLB-17", "CLB-18", "CLB-19", "CLB-20", "CLB-21", "CLB-22"],
  ["CLB-01", "CLB-02", "CLB-03", "CLB-04", "CLB-05", "CLB-06", "CLB-23", "CLB-24"],
];
/** The second layer keeps the first's clubs in tiers 1 and 3, but tier 2 is the eight IPL clubs and CLB-23's place is CLB-33's. */
const LISTED_TIERS_V2: readonly (readonly string[])[] = [
  LISTED_TIERS[0]!,
  ["CLB-25", "CLB-26", "CLB-27", "CLB-28", "CLB-29", "CLB-30", "CLB-31", "CLB-32"],
  LISTED_TIERS[2]!.map((id) => (id === "CLB-23" ? "CLB-33" : id)),
];

/**
 * Structural acceptance of the name layer against the fictional three-tier world it is shown over: bound to the world
 * by canonical hash; one entry for every club and every starting player, in id order; every name, club name and ground
 * name unique (ignoring case); the list's ids complete and unique; each listed club placed in its tier (tier 1 the Big
 * Bash League clubs CLB-07 to CLB-14, tier 2 the Women's Big Bash League clubs CLB-15 to CLB-22, tier 3 CLB-01 to
 * CLB-06, CLB-23 and CLB-24) on the world's club slots in order; every player listed at the club whose squad holds them;
 * and a listed captain that names a squad player shows that player's name. Byte and canonical hashes are checked
 * against `TIERED_NAME_LAYER_PINS` by `verifyTieredNameLayerBytes` in the simulation package.
 */
export function validateTieredNameLayer(input: unknown, world: WorldPack): TieredNameLayerV1 {
  const layer = TieredNameLayerV1Schema.parse(input);
  assert(layer.nameLayerId === TIERED_NAME_LAYER_PINS.nameLayerId, "layer id");
  checkLayer(layer, world, LISTED_TIERS, Array.from({ length: 480 }, (_, i) => i + 1));
  return layer;
}

/**
 * Structural acceptance of the second layer: V1's checks with its own clubs and list ids, every created-player name part
 * unique in its list, and every competition's academies given one group of names. `TIERED_NAME_LAYER_V2_PINS` holds its hashes.
 */
export function validateTieredNameLayerV2(input: unknown, world: WorldPack): TieredNameLayerV2 {
  return checkWithCreatedNames(TieredNameLayerV2Schema.parse(input), world);
}

/** Structural acceptance of the third layer: the second's checks. Its clubs keep the second's listed ids, so its tiers are the second's. */
export function validateTieredNameLayerV3(input: unknown, world: WorldPack): TieredNameLayerV3 {
  return checkWithCreatedNames(TieredNameLayerV3Schema.parse(input), world);
}

function checkWithCreatedNames<L extends TieredNameLayerV2 | TieredNameLayerV3>(layer: L, world: WorldPack): L {
  const listed = layer.players.map((p) => Number(p.listedPlayerId.slice(4))).sort((a, b) => a - b);
  // 300 players keep the first list's ids; the 180 new ones follow its last.
  assert(listed.filter((n) => n > 480).join() === Array.from({ length: 180 }, (_, i) => i + 481).join(), "new listed player ids");
  checkLayer(layer, world, LISTED_TIERS_V2, listed);
  for (const group of layer.createdNames) assert(unique(group.given) && unique(group.family), "repeated created-player name part");
  const competitions: readonly string[] = layer.createdNames.flatMap((g): readonly string[] => g.competitions);
  assert(unique(competitions) && layer.clubs.every((c) => competitions.includes(c.competition)), "created-player name groups");
  return layer;
}

function checkLayer(layer: TieredNameLayerV1 | TieredNameLayerV2 | TieredNameLayerV3, world: WorldPack, tiers: readonly (readonly string[])[], playerNumbers: readonly number[]): void {
  assert(layer.worldPackId === world.packId && layer.worldCanonicalSha256 === TIERED_WORLD_PINS.worldCanonicalSha256, "not bound to the fictional three-tier world");
  assert(layer.clubs.map((c) => c.teamId).join() === world.teams.map((t) => t.teamId).join(), "club order");
  assert(layer.clubs.every((c, i) => c.groundId === world.grounds[i]!.groundId), "ground order");
  assert(layer.players.map((p) => p.playerId).join() === world.players.map((p) => p.playerId).join(), "player order");
  assert(unique(layer.players.map((p) => p.name)), "repeated player name");
  assert(unique(layer.clubs.map((c) => c.name)), "repeated club name");
  assert(unique(layer.clubs.map((c) => c.groundName)), "repeated ground name");
  const listedClubs = layer.clubs.map((c) => c.listedClubId);
  assert(unique(listedClubs) && [...listedClubs].sort().join() === [...tiers.flat()].sort().join(), "listed club ids");
  const listedPlayers = layer.players.map((p) => p.listedPlayerId);
  assert(unique(listedPlayers) && [...listedPlayers].sort().join() === playerNumbers.map((n) => `PLR-${String(n).padStart(3, "0")}`).join(), "listed player ids");
  assert(layer.clubs.map((c) => c.listedClubId).join() === tiers.flat().join(), "tier placement");
  const byId = new Map(layer.players.map((p) => [p.playerId, p]));
  for (const [i, team] of world.teams.entries()) {
    const club = layer.clubs[i]!;
    for (const id of team.squadIds) assert(byId.get(id)?.listedClubId === club.listedClubId, `player ${id} listed at another club`);
    if (club.listedCaptainPlayerId !== null) {
      assert(team.squadIds.includes(club.listedCaptainPlayerId), `listed captain of ${club.teamId} not in its squad`);
      assert(byId.get(club.listedCaptainPlayerId)!.name === club.listedCaptain, `listed captain name of ${club.teamId}`);
    }
  }
}
