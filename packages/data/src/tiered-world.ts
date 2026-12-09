import { validateWorldReferences, type WorldPack } from "@lcxxvi/contracts";
import { NationPackSchema, TieredWorldManifestSchema, type NationPack, type TieredWorldManifest } from "@lcxxvi/contracts/tiered";
import { DELIVERY_STAGE_PACK, DELIVERY_STAGE_PACK_SHA256 } from "./delivery-pack.js";
import { MODEL_PACK_SHA256, SYNTHETIC_ALPHA_PACK } from "./probability-pack.js";
import { RULE_MANIFESTS } from "./rules.js";
import { isBowlingCapable } from "./world.js";
import { FROZEN_WORLD_PINS, TIERED_WORLD_PINS } from "./world-pins.js";

const unique = (items: readonly string[]) => new Set(items).size === items.length;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function assert(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(`INVALID_TIERED_WORLD: ${message}`);
}
const ids = (label: string, from: number, to: number, width = 2) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${label}${String(from + i).padStart(width, "0")}`);

/** The id conventions of the three-tier world: `team-01` to `team-24` in three tiers of eight, `p001` to `p480`. */
export const TIERED_WORLD_TEAM_IDS: readonly string[] = Object.freeze(ids("team-", 1, 24));
export const TIERED_WORLD_INITIAL_TIER_TEAM_IDS: readonly (readonly string[])[] = Object.freeze([
  Object.freeze(ids("team-", 1, 8)), Object.freeze(ids("team-", 9, 16)), Object.freeze(ids("team-", 17, 24)),
]);
const PLAYER_IDS = ids("p", 1, 480, 3);
const GROUND_IDS = ids("ground-", 1, 24);
const NATION_IDS = ids("nation-", 1, 8);

/**
 * Structural, provenance and nation acceptance for the three-tier world `fictional-tiers-24-01` and its nation pack
 * `fictional-nations-08-01` (plan step 5, stage 2; design section 4). `validateDefaultWorld` is not touched and still
 * accepts only the eight-team world. Byte and canonical hash verification against `TIERED_WORLD_PINS` is done by
 * `verifyTieredWorldBytes` in the simulation package, as `verifyFrozenWorldBytes` does for the eight-team world.
 *
 * Checks: the manifest's pinned fields; the same model, stage pack, rule and variation identities as the eight-team
 * manifest; 24 clubs, 24 grounds and 480 players in the id conventions; every per-squad rule `validateDefaultWorld`
 * applies (20 players, two keepers, six bowling-capable players, three roles, both batting hands, both bowling hands);
 * every player in exactly one squad; the carried clubs keep the eight-team provenance and the new ones carry this
 * pack's; the initial tiers; and the nation pack: bound to the world by canonical hash, eight nations, three clubs a
 * nation with one in each starting tier, every player exactly one nation, 14 home and six foreign players a club from six
 * different nations, and 60 players a nation.
 */
export function validateTieredWorld(
  input: unknown,
  manifestInput: unknown,
  nationPackInput: unknown,
): { world: WorldPack; manifest: TieredWorldManifest; nationPack: NationPack } {
  const manifest = TieredWorldManifestSchema.parse(manifestInput);
  const pins = TIERED_WORLD_PINS;
  for (const key of ["worldPackId", "worldSeed", "worldGeneratorVersion", "generatorSourceSha256", "provenanceSourceSha256", "worldFileSha256", "worldCanonicalSha256", "worldByteLength", "nationPackId", "nationPackFileSha256", "nationPackCanonicalSha256", "nationPackByteLength"] as const) {
    assert(manifest[key] === pins[key], `manifest violates pinned ${key}`);
  }
  assert(manifest.sourceWorldFileSha256 === FROZEN_WORLD_PINS.worldFileSha256, "source world is not the pinned eight-team world");
  assert(manifest.modelHash === MODEL_PACK_SHA256 && manifest.modelId === SYNTHETIC_ALPHA_PACK.manifest.modelId, "model mismatch");
  assert(manifest.stagePackHash === DELIVERY_STAGE_PACK_SHA256 && manifest.stagePackId === DELIVERY_STAGE_PACK.stagePackId, "stage pack mismatch");
  const allowedRules = RULE_MANIFESTS.map((r) => r.rulesId);
  assert(same(manifest.rulesIds, allowedRules), "inconsistent rule IDs");
  assert(same(manifest.variationIds, SYNTHETIC_ALPHA_PACK.manifest.variationIds), "model variation set mismatch");
  const world = validateWorldReferences(input, manifest.variationIds, allowedRules);
  assert(world.packId === manifest.worldPackId && world.schemaVersion === manifest.schemaVersion, "pack ID or schema mismatch");
  assert(world.players.length === 480 && world.teams.length === 24 && world.grounds.length === 24, "expected exactly 480 players, 24 teams and 24 grounds");
  assert(same(world.rulesIds, manifest.rulesIds), "world rules differ from manifest");
  const teamIds = world.teams.map((t) => t.teamId);
  const groundIds = world.grounds.map((g) => g.groundId);
  assert(same(teamIds, TIERED_WORLD_TEAM_IDS) && same(teamIds, manifest.teamIds), "team ID/order convention changed");
  assert(same(groundIds, GROUND_IDS) && same(groundIds, manifest.groundIds), "ground ID/order convention changed");
  assert(same(world.players.map((p) => p.playerId), PLAYER_IDS), "player ID/order convention changed");
  assert(same(Object.keys(manifest.homeGroundIds), teamIds) && teamIds.every((id, i) => manifest.homeGroundIds[id] === groundIds[i]), "home grounds must be ground-NN for team-NN");
  assert(same(manifest.carriedTeamIds, TIERED_WORLD_INITIAL_TIER_TEAM_IDS[0]), "carried clubs must be team-01 to team-08");
  manifest.initialTiers.forEach((tier, index) => {
    assert(tier.tierId === `tier-${index + 1}` && tier.tierNumber === index + 1, "tier order");
    assert(same(tier.teamIds, TIERED_WORLD_INITIAL_TIER_TEAM_IDS[index]), `initial ${tier.tierId} clubs`);
  });
  assert(manifest.tierSkillOffsets[1].skillOffset <= manifest.tierSkillOffsets[2].skillOffset, "tier 3 must be no stronger than tier 2");
  assert(unique(world.teams.map((t) => t.name)) && unique(world.grounds.map((g) => g.name)) && unique(world.players.map((p) => p.name)), "duplicate name");

  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  const assigned: string[] = [];
  const carried = new Set<string>();
  for (const team of world.teams) {
    assert(team.squadIds.length === 20, `20 players required: ${team.teamId}`);
    const squad = team.squadIds.map((id) => byId.get(id)!);
    assigned.push(...team.squadIds);
    if (manifest.carriedTeamIds.includes(team.teamId)) team.squadIds.forEach((id) => carried.add(id));
    assert(squad.filter((p) => p.role === "KEEPER").length >= 2, `keepers missing: ${team.teamId}`);
    assert(squad.filter(isBowlingCapable).length >= 6, `bowling capacity missing: ${team.teamId}`);
    assert(new Set(squad.map((p) => p.role)).size >= 3, `insufficient role variety: ${team.teamId}`);
    assert(unique(squad.map((p) => p.playerId)), `repeated player in squad: ${team.teamId}`);
    assert(new Set(squad.map((p) => p.batHand)).size === 2, `bat handedness missing: ${team.teamId}`);
    assert(new Set(squad.filter(isBowlingCapable).map((p) => p.bowlHand)).size === 2, `bowling handedness missing: ${team.teamId}`);
  }
  assert(unique(assigned) && assigned.length === 480 && assigned.every((id) => byId.has(id)), "shared squad member or missing assignment");
  assert(carried.size === 160 && same([...carried].sort(), PLAYER_IDS.slice(0, 160)), "carried clubs must hold p001 to p160");
  for (const p of world.players) {
    const expected = carried.has(p.playerId)
      ? { sourceId: FROZEN_WORLD_PINS.worldPackId, sourceHash: FROZEN_WORLD_PINS.provenanceSourceSha256 }
      : { sourceId: world.packId, sourceHash: manifest.provenanceSourceSha256 };
    assert(p.provenance.kind === "FICTIONAL" && p.provenance.sourceId === expected.sourceId && p.provenance.sourceHash === expected.sourceHash, `wrong provenance: ${p.playerId}`);
    assert(p.exposureBalls.T20 === 0 && p.exposureBalls.ODI === 0 && p.exposureBalls.RED_BALL === 0, `invented exposure: ${p.playerId}`);
    assert(Object.keys(p.skills).length === 3 && Object.keys(p.exposureBalls).length === 3, `missing format or exposure: ${p.playerId}`);
    assert(p.variations.length === 1 && p.variations[0] === "stock", `unsupported variation: ${p.playerId}`);
  }

  const nationPack = NationPackSchema.parse(nationPackInput);
  assert(nationPack.nationPackId === manifest.nationPackId && nationPack.worldPackId === world.packId, "nation pack identity");
  assert(nationPack.worldCanonicalSha256 === manifest.worldCanonicalSha256, "nation pack is not bound to this world's canonical hash");
  assert(same(nationPack.nations.map((n) => n.nationId), NATION_IDS), "nation ID/order convention changed");
  assert(unique(nationPack.nations.map((n) => n.name)), "duplicate nation name");
  assert(same(Object.keys(nationPack.clubHomeNation), teamIds), "every club needs exactly one home nation");
  for (const nationId of NATION_IDS) {
    const tiers = TIERED_WORLD_INITIAL_TIER_TEAM_IDS.map((tier) => tier.filter((teamId) => nationPack.clubHomeNation[teamId] === nationId).length);
    assert(same(tiers, [1, 1, 1]), `${nationId} needs three clubs, one in each starting tier`);
  }
  assert(same(Object.keys(nationPack.nationality), PLAYER_IDS), "every player needs exactly one nation");
  for (const team of world.teams) {
    const home = nationPack.clubHomeNation[team.teamId];
    const foreign = team.squadIds.map((id) => nationPack.nationality[id]).filter((n) => n !== home);
    assert(foreign.length === manifest.foreignPlayersPerClub && unique(foreign as string[]), `${team.teamId} needs six foreign players from six nations`);
  }
  for (const nationId of NATION_IDS) {
    assert(PLAYER_IDS.filter((id) => nationPack.nationality[id] === nationId).length === manifest.playersPerNation, `${nationId} needs 60 players`);
  }
  return { world, manifest, nationPack };
}
