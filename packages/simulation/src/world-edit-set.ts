import {
  validateWorldReferences,
  type PlayerEditMode,
  type PlayerEditSetV1,
  type PlayerEditSetV1Core,
  type WorldPack,
} from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_IDENTITY_V3_VERSION,
  PLAYER_LIFECYCLE_STATE_V4_VERSION,
  NationIdSchema,
  WORLD_EDIT_MAX_BYTES,
  WORLD_EDIT_REALISM_PITCH_RANGE_V1,
  WORLD_EDIT_SET_V1_VERSION,
  WORLD_EDIT_WRAP_VERSION,
  WorldEditSetV1CoreSchema,
  WorldEditSetV1Schema,
  type NationId,
  type NationPack,
  type WorldEditCreatedNationality,
  type WorldEditSetV1,
  type WorldEditSetV1Core,
  type FictionalPlayerLifecycleModelV2,
  type TieredLifecycleState,
  type TieredWorldIdentity,
  type WorldEditIdentityRef,
} from "@lcxxvi/contracts/tiered";
import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import { TIERED_WORLD_INITIAL_TIER_TEAM_IDS, TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import {
  PLAYER_EDIT_FORMATS,
  PLAYER_EDIT_SKILL_KEYS,
  applyPlayerEditSet,
  checkPlayerEditSet,
  playerEditSetCore,
} from "./player-edit-set.js";
import { fictionalLifecycleModelV2 } from "./tiered-lifecycle.js";

/**
 * Player Editor stage E2b: pure functions over `LC_WORLD_EDIT_SET_V1` (docs/pavilion/step10/STAGE10A_WORLD_EDIT_FORMAT.md
 * sections 1 and 2; owner items 188 to 197). Seal, wrap a player edit set, apply a set to its pinned base world, and
 * check it (refusals R1 to R17 and the warnings this stage shows). Nothing here reads randomness or the clock.
 */

const hasher = createStateHasher();
const codePointOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const MODE_ORDER: Record<PlayerEditMode, number> = { NAME_CORRECTION: 0, REALISM: 1, UNRESTRICTED: 2 };
const PITCH_KEYS = ["seamBp", "turnBp", "variabilityBp", "moistureBp"] as const;

/** The upper bound of every rating at each season close for a career from a set in this mode (owner item 194). */
export const WORLD_EDIT_SEASON_CLOSE_CEILING = Object.freeze({ REALISM: 95, UNRESTRICTED: 100 } as const);

export function worldEditSetCore(set: WorldEditSetV1 | WorldEditSetV1Core): WorldEditSetV1Core {
  const { worldEditSetSha256, ...core } = set as WorldEditSetV1;
  void worldEditSetSha256;
  return WorldEditSetV1CoreSchema.parse(core);
}

/** The seal: SHA-256 of the canonical JSON of every other field, the embedded player set's own seal included. */
export function sealWorldEditSet(core: WorldEditSetV1Core): WorldEditSetV1 {
  const parsed = WorldEditSetV1CoreSchema.parse(core);
  return WorldEditSetV1Schema.parse({ ...parsed, worldEditSetSha256: hasher.hash(parsed) });
}

export function worldEditSetHash(set: WorldEditSetV1Core): string {
  return hasher.hash(worldEditSetCore(set));
}

/**
 * A player-only set as a world edit set (stage 10A section 3.5): pure and deterministic, so the same player set always
 * wraps to the same bytes. The player set itself is not changed.
 */
export function wrapPlayerEditSet(players: PlayerEditSetV1): WorldEditSetV1 {
  return sealWorldEditSet({
    worldEditSetVersion: WORLD_EDIT_SET_V1_VERSION,
    worldEditSetId: `ws-${hasher.hash([WORLD_EDIT_WRAP_VERSION, players.editSetSha256]).slice(0, 16)}`,
    origin: "PLAYER_SET_WRAP",
    label: players.label,
    baseWorldPackId: players.baseWorldPackId,
    baseWorldCanonicalSha256: players.baseWorldCanonicalSha256,
    mode: players.mode,
    createdAt: players.createdAt,
    modifiedAt: players.modifiedAt,
    clubs: [],
    grounds: [],
    tierSwaps: [],
    createdNationality: [],
    history: [],
    players,
  });
}

/** `team-NN`'s home ground on the three-tier base is `ground-NN`. */
function homeGroundOf(teamId: string): string {
  return `ground-${teamId.slice("team-".length)}`;
}

/**
 * The effective world, in the order of owner item 197: the player edit set (E2a, unchanged), then clubs and grounds by
 * base id, then tier swaps last, each exchanging two clubs' name, colours and squad and their home grounds' name,
 * pitch, sector radii and outfield speed. Ids, id order and the pack id stay the base's. Pure.
 */
export function applyWorldEditSet(base: WorldPack, set: WorldEditSetV1Core): WorldPack {
  const world = applyPlayerEditSet(base, playerEditSetCore(set.players));
  for (const club of set.clubs) {
    const team = world.teams.find((t) => t.teamId === club.teamId);
    if (!team) throw new Error(`WORLD_EDIT_UNKNOWN_TEAM: ${club.teamId}`);
    if (club.name !== undefined) team.name = club.name;
    if (club.colours !== undefined) team.colours = [club.colours[0], club.colours[1]];
  }
  for (const edit of set.grounds) {
    const ground = world.grounds.find((g) => g.groundId === edit.groundId);
    if (!ground) throw new Error(`WORLD_EDIT_UNKNOWN_GROUND: ${edit.groundId}`);
    if (edit.name !== undefined) ground.name = edit.name;
    for (const key of PITCH_KEYS) {
      const value = edit.pitchPrior?.[key];
      if (value !== undefined) ground.pitchPrior = { ...ground.pitchPrior, [key]: value };
    }
  }
  for (const swap of set.tierSwaps) {
    const a = world.teams.find((t) => t.teamId === swap.teamIdA);
    const b = world.teams.find((t) => t.teamId === swap.teamIdB);
    if (!a || !b) throw new Error(`WORLD_EDIT_UNKNOWN_TEAM: ${a ? swap.teamIdB : swap.teamIdA}`);
    [a.name, b.name] = [b.name, a.name];
    [a.colours, b.colours] = [b.colours, a.colours];
    [a.squadIds, b.squadIds] = [b.squadIds, a.squadIds];
    const ga = world.grounds.find((g) => g.groundId === homeGroundOf(a.teamId));
    const gb = world.grounds.find((g) => g.groundId === homeGroundOf(b.teamId));
    if (!ga || !gb) throw new Error("WORLD_EDIT_HOME_GROUND_MISSING");
    [ga.name, gb.name] = [gb.name, ga.name];
    [ga.pitchPrior, gb.pitchPrior] = [gb.pitchPrior, ga.pitchPrior];
    [ga.sectorRadiiCm, gb.sectorRadiiCm] = [gb.sectorRadiiCm, ga.sectorRadiiCm];
    [ga.outfieldSpeedBp, gb.outfieldSpeedBp] = [gb.outfieldSpeedBp, ga.outfieldSpeedBp];
  }
  return world;
}

/**
 * Every created player's nation, resolved and sorted by player id: the player's `createdNationality` entry, otherwise the nation
 * of the player it replaces (owner item 197). Three-tier base only.
 */
export function resolvedCreatedNationality(set: WorldEditSetV1Core, nationPack: NationPack): WorldEditCreatedNationality[] {
  const given = new Map(set.createdNationality.map((entry) => [entry.playerId, entry.nationId]));
  return set.players.created
    .map((created) => {
      const nationId = given.get(created.player.playerId) ?? nationPack.nationality[created.replacesPlayerId];
      if (!nationId) throw new Error(`WORLD_EDIT_NO_NATIONALITY: ${created.player.playerId}`);
      return { playerId: created.player.playerId, nationId: NationIdSchema.parse(nationId) };
    })
    .sort((a, b) => codePointOrder(a.playerId, b.playerId));
}

/** The effective nationality: the pinned nation pack's map, minus replaced players, plus created players' nations. */
export function effectiveWorldNationality(set: WorldEditSetV1Core, nationPack: NationPack): Record<string, NationId> {
  const nationality: Record<string, NationId> = { ...nationPack.nationality };
  for (const created of set.players.created) delete nationality[created.replacesPlayerId];
  for (const entry of resolvedCreatedNationality(set, nationPack)) nationality[entry.playerId] = entry.nationId;
  return nationality;
}

/**
 * The edited players of owner item 195: every player whose override changes at least one of their 42 ratings from the base
 * value, and every created player; sorted. It decides marking only.
 */
export function ratingEditedPlayerIds(base: WorldPack, players: PlayerEditSetV1Core): string[] {
  const byId = new Map(base.players.map((p) => [p.playerId, p]));
  const ids = new Set<string>(players.created.map((created) => created.player.playerId));
  for (const override of players.overrides) {
    const basePlayer = byId.get(override.playerId);
    if (!basePlayer || !override.skills) continue;
    const changed = PLAYER_EDIT_FORMATS.some((format) => PLAYER_EDIT_SKILL_KEYS.some((key) => {
      const value = override.skills?.[format]?.[key];
      return value !== undefined && value !== basePlayer.skills[format]![key];
    }));
    if (changed) ids.add(override.playerId);
  }
  return [...ids].sort(codePointOrder);
}

/**
 * Who gets the season-close ceiling (owner item 194, narrowed by the owner's answer to the E2b build note's Q1 on
 * 22 December 2026): 95 for a Realism set and 100 for an Unrestricted one, but only when the set changes a rating or
 * creates a player (`ratingEdited`, item 195). Otherwise null: the career keeps lifecycle V3, model V1 and today's
 * rule (86), as a career from the game's world does. This is the only place that decides it.
 */
export function worldEditSeasonCloseCeiling(set: Readonly<{ mode: WorldEditSetV1Core["mode"]; ratingEdited: boolean }>): 95 | 100 | null {
  return set.mode === "NAME_CORRECTION" || !set.ratingEdited ? null : WORLD_EDIT_SEASON_CLOSE_CEILING[set.mode];
}

export type WorldEditIssue = {
  severity: "error" | "warning";
  /** R1 to R17 for refusals; W1 to W7 for warnings. */
  code: string;
  /** The club, ground or player id (or "world"). */
  targetId: string;
  field: string;
  message: string;
};

export type WorldEditCheck = {
  world: WorldPack | null;
  issues: WorldEditIssue[];
  errors: WorldEditIssue[];
  /** The least permissive mode the set's parts need (R12). */
  requiredMode: PlayerEditMode;
};

function nameProblem(name: string): string | null {
  if (name.length === 0 || name.trim() !== name) return "Names must have 1 to 80 characters, with no surrounding spaces.";
  if ([...name].some((character) => { const code = character.codePointAt(0)!; return code < 32 || (code >= 127 && code <= 159); })) return "Names cannot contain control characters.";
  return null;
}

function sortedUnique(keys: readonly string[]): boolean {
  for (let i = 1; i < keys.length; i += 1) if (!(keys[i - 1]! < keys[i]!)) return false;
  return true;
}

function outsideRealism(key: (typeof PITCH_KEYS)[number], value: number): boolean {
  const [min, max] = WORLD_EDIT_REALISM_PITCH_RANGE_V1[key];
  return value < min || value > max;
}

function basePinOf(packId: WorldEditSetV1Core["baseWorldPackId"]): string {
  return packId === "fictional-eight-01" ? FROZEN_WORLD_PINS.worldCanonicalSha256 : TIERED_WORLD_PINS.worldCanonicalSha256;
}

/**
 * Checks a world edit set against its base world (and, on the three-tier base, the pinned nation pack): the refusals R3
 * to R17 of stage 10A section 2.1 and the warnings W1, W2 (E2a's, carried), W3 (E2a's), W4, W5 and W7. R1 and R2 are
 * `verifyWorldEditSet`'s. The balance flags B1 to B3 are not computed in this stage.
 */
export function checkWorldEditSet(base: WorldPack, set: WorldEditSetV1Core, nationPack: NationPack | null): WorldEditCheck {
  const issues: WorldEditIssue[] = [];
  const add = (severity: WorldEditIssue["severity"], code: string, targetId: string, field: string, message: string) => issues.push({ severity, code, targetId, field, message });
  const error = (code: string, targetId: string, field: string, message: string) => add("error", code, targetId, field, message);
  const threeTier = set.baseWorldPackId === "fictional-tiers-24-01";
  const players = set.players;

  // R3: the base pin, and the player set's base.
  if (base.packId !== set.baseWorldPackId || hasher.hash(base) !== set.baseWorldCanonicalSha256 || set.baseWorldCanonicalSha256 !== basePinOf(set.baseWorldPackId)) error("R3", "world", "base", "This set belongs to a different base world.");
  if (players.baseWorldPackId !== set.baseWorldPackId || players.baseWorldCanonicalSha256 !== set.baseWorldCanonicalSha256) error("R3", "world", "players", "The player set belongs to a different base world.");
  if (threeTier && (!nationPack || hasher.hash(nationPack) !== TIERED_WORLD_PINS.nationPackCanonicalSha256)) error("R3", "world", "nationPack", "The nation pack is not the pinned one.");
  if (set.modifiedAt < set.createdAt) error("R1", "world", "modifiedAt", "The set cannot be modified before it was created.");

  // R4: ids exist; keys sorted and unique.
  const teamIds = new Set(base.teams.map((t) => t.teamId));
  const groundIds = new Set(base.grounds.map((g) => g.groundId));
  const createdIds = new Set(players.created.map((c) => c.player.playerId));
  const playerIds = new Set([...base.players.map((p) => p.playerId), ...createdIds]);
  if (!sortedUnique(set.clubs.map((c) => c.teamId))) error("R4", "world", "clubs", "Club entries must be sorted by id, one a club.");
  if (!sortedUnique(set.grounds.map((g) => g.groundId))) error("R4", "world", "grounds", "Ground entries must be sorted by id, one a ground.");
  if (!sortedUnique(set.tierSwaps.map((s) => s.teamIdA))) error("R4", "world", "tierSwaps", "Tier swaps must be sorted by their first club.");
  if (!sortedUnique(set.createdNationality.map((n) => n.playerId))) error("R4", "world", "createdNationality", "Created nationalities must be sorted by player id, one a player.");
  if (players.traits && !sortedUnique(players.traits.map((t) => t.playerId))) error("R4", "world", "players.traits", "Traits must be sorted by player id, one a player.");
  for (const club of set.clubs) if (!teamIds.has(club.teamId)) error("R4", club.teamId, "teamId", "No such club in the base world.");
  for (const ground of set.grounds) if (!groundIds.has(ground.groundId)) error("R4", ground.groundId, "groundId", "No such ground in the base world.");
  for (const entry of set.createdNationality) if (!createdIds.has(entry.playerId)) error("R4", entry.playerId, "createdNationality", "Only a created player of this set can be given a nation.");
  for (const entry of players.traits ?? []) if (!playerIds.has(entry.playerId)) error("R4", entry.playerId, "traits", "Traits name an unknown player.");
  if (createdIds.size !== players.created.length) error("R4", "world", "players.created", "Two created players share an id.");

  // R5, R6, R8: entries change something; names; colours.
  const baseTeam = new Map(base.teams.map((t) => [t.teamId, t]));
  const baseGround = new Map(base.grounds.map((g) => [g.groundId, g]));
  for (const club of set.clubs) {
    const shipped = baseTeam.get(club.teamId);
    if (club.name === undefined && club.colours === undefined) error("R5", club.teamId, "club", "A club entry must change its name or colours.");
    else if (shipped && (club.name ?? shipped.name) === shipped.name && (club.colours ?? shipped.colours).join() === shipped.colours.join()) error("R5", club.teamId, "club", "A club entry must change something.");
    if (club.name !== undefined) { const problem = nameProblem(club.name); if (problem) error("R6", club.teamId, "name", problem); }
    if (club.colours && club.colours[0] === club.colours[1]) add("warning", "W4", club.teamId, "colours", "The club's two colours are the same.");
  }
  for (const ground of set.grounds) {
    const shipped = baseGround.get(ground.groundId);
    const pitchKeys = ground.pitchPrior ? PITCH_KEYS.filter((key) => ground.pitchPrior![key] !== undefined) : [];
    if (ground.name === undefined && ground.pitchPrior === undefined) error("R5", ground.groundId, "ground", "A ground entry must change its name or pitch.");
    if (ground.pitchPrior && pitchKeys.length === 0) error("R5", ground.groundId, "pitchPrior", "A pitch entry must set at least one value.");
    if (shipped && ground.name !== undefined && ground.name === shipped.name && pitchKeys.every((key) => ground.pitchPrior![key] === shipped.pitchPrior[key])) error("R5", ground.groundId, "ground", "A ground entry must change something.");
    if (ground.name !== undefined) { const problem = nameProblem(ground.name); if (problem) error("R6", ground.groundId, "name", problem); }
    for (const key of pitchKeys) {
      const value = ground.pitchPrior![key]!;
      if (set.mode === "NAME_CORRECTION") error("R9", ground.groundId, `pitchPrior.${key}`, "Name Correction cannot change pitches.");
      else if (outsideRealism(key, value)) {
        if (set.mode === "REALISM") error("R10", ground.groundId, `pitchPrior.${key}`, `Realism keeps ${key} within ${WORLD_EDIT_REALISM_PITCH_RANGE_V1[key].join(" to ")}.`);
        else add("warning", "W1", ground.groundId, `pitchPrior.${key}`, `${key} is outside the shipped range ${WORLD_EDIT_REALISM_PITCH_RANGE_V1[key].join(" to ")}.`);
      }
    }
  }

  // R9, R12: mode limits.
  if (set.mode === "NAME_CORRECTION") {
    if (set.tierSwaps.length > 0) error("R9", "world", "tierSwaps", "Name Correction cannot swap tiers.");
    if (set.createdNationality.length > 0) error("R9", "world", "createdNationality", "Name Correction cannot create players.");
    if (players.mode !== "NAME_CORRECTION") error("R9", "world", "players.mode", "A Name Correction set needs a Name Correction player set.");
  }
  const requiredMode = requiredWorldEditMode(base, set);
  if (MODE_ORDER[set.mode] < MODE_ORDER[requiredMode] || MODE_ORDER[set.mode] < MODE_ORDER[players.mode]) error("R12", "world", "mode", `This set needs ${requiredMode === "UNRESTRICTED" ? "Unrestricted" : requiredMode === "REALISM" ? "Realism" : "Name Correction"} or more, and at least its player set's mode.`);

  // R13: the player set under its own declared mode (E2a, unchanged).
  const playerCheck = checkPlayerEditSet(base, players, players.mode);
  for (const issue of playerCheck.issues) add(issue.severity, issue.severity === "error" ? "R13" : issue.field === "name" ? "W3" : "W2", issue.playerId, `players.${issue.field}`, issue.message);

  // R14, R15: tier swaps and the eight-team base.
  if (!threeTier) {
    if (set.tierSwaps.length > 0) error("R15", "world", "tierSwaps", "Tier swaps apply to the three-tier world only.");
    if (set.createdNationality.length > 0) error("R15", "world", "createdNationality", "Nations apply to the three-tier world only.");
    if ((players.traits?.length ?? 0) > 0) error("R15", "world", "players.traits", "Traits apply to three-tier careers only.");
    if (set.clubs.length > 8 || set.grounds.length > 8) error("R4", "world", "clubs", "The eight-team world has eight clubs and eight grounds.");
  } else {
    const tierOf = (teamId: string) => TIERED_WORLD_INITIAL_TIER_TEAM_IDS.findIndex((tier) => tier.includes(teamId));
    const swapped = new Set<string>();
    for (const swap of set.tierSwaps) {
      if (!teamIds.has(swap.teamIdA) || !teamIds.has(swap.teamIdB)) { error("R14", swap.teamIdA, "tierSwaps", "A tier swap names an unknown club."); continue; }
      if (!(swap.teamIdA < swap.teamIdB)) error("R14", swap.teamIdA, "tierSwaps", "A tier swap lists its clubs in id order.");
      if (nationPack && nationPack.clubHomeNation[swap.teamIdA] !== nationPack.clubHomeNation[swap.teamIdB]) error("R14", swap.teamIdA, "tierSwaps", `${swap.teamIdA} and ${swap.teamIdB} have different home nations.`);
      if (tierOf(swap.teamIdA) === tierOf(swap.teamIdB)) error("R14", swap.teamIdA, "tierSwaps", `${swap.teamIdA} and ${swap.teamIdB} start in the same tier.`);
      for (const id of [swap.teamIdA, swap.teamIdB]) {
        if (swapped.has(id)) error("R14", id, "tierSwaps", "A club can be in one tier swap only.");
        swapped.add(id);
      }
    }
  }

  // R16, R7, R17 on the effective world.
  let world: WorldPack | null = null;
  if (!issues.some((issue) => issue.severity === "error")) {
    try {
      world = validateWorldReferences(applyWorldEditSet(base, set), ["stock"], base.rulesIds);
    } catch (reason) {
      error("R16", "world", "world", reason instanceof Error ? reason.message : String(reason));
    }
  }
  if (world) {
    const duplicates = (kind: string, names: readonly { id: string; name: string }[], severity: "error" | "warning", code: string) => {
      const seen = new Map<string, string>();
      for (const entry of names) {
        const other = seen.get(entry.name);
        if (other) add(severity, code, entry.id, "name", `${entry.name} is also the name of ${kind} ${other}.`);
        else seen.set(entry.name, entry.id);
      }
    };
    duplicates("club", world.teams.map((t) => ({ id: t.teamId, name: t.name })), "error", "R7");
    duplicates("ground", world.grounds.map((g) => ({ id: g.groundId, name: g.name })), "error", "R7");
    // E2a warns of duplicate player names (W3, above); the three-tier base refuses them (item 197).
    if (threeTier) duplicates("player", world.players.map((p) => ({ id: p.playerId, name: p.name })), "error", "R7");
    if (threeTier && nationPack) {
      const nationality = effectiveWorldNationality(set, nationPack);
      const perNation = new Map<string, number>();
      for (const player of world.players) {
        const nation = nationality[player.playerId];
        if (!nation) { error("R17", player.playerId, "nation", "Every player needs one nation."); continue; }
        perNation.set(nation, (perNation.get(nation) ?? 0) + 1);
      }
      for (const team of world.teams) {
        const home = nationPack.clubHomeNation[team.teamId];
        const nations = team.squadIds.map((id) => nationality[id]);
        const foreign = nations.filter((nation) => nation !== home);
        if (nations.length - foreign.length !== 14 || foreign.length !== 6 || new Set(foreign).size !== 6) error("R17", team.teamId, "squad", `${team.name}: a club needs 14 players of its home nation and 6 foreign players from 6 different nations.`);
      }
      for (const nation of nationPack.nations) if ((perNation.get(nation.nationId) ?? 0) !== 60) error("R17", nation.nationId, "nation", `${nation.name} needs 60 players (${perNation.get(nation.nationId) ?? 0}).`);
    }
  }
  if (set.mode === "UNRESTRICTED") add("warning", "W5", "world", "mode", "This set is Unrestricted: careers and matches from it are marked Unrestricted for good.");
  if (set.mode !== "NAME_CORRECTION" && threeTier) {
    add("warning", "W7", "world", "development", worldEditDevelopmentNote({ mode: set.mode, ratingEdited: ratingEditedPlayerIds(base, players).length > 0 }));
  }
  return { world, issues, errors: issues.filter((issue) => issue.severity === "error"), requiredMode };
}

/** The editor's one line on development in a career (owner items 189, 194 and 197). */
export function worldEditDevelopmentLine(mode: PlayerEditMode): string {
  const ceiling = mode === "UNRESTRICTED" ? 100 : 95;
  return `In a career from this set, every player's ratings can rise to ${ceiling} and fall with age from about 31; ratings below 18 rise to 18.`;
}

/**
 * The one line on development for a set as it stands (owner items 189, 194, 197 and the Q1 answer): the raised line when
 * the set gets the ceiling, otherwise today's rule, with the floor either way.
 */
export function worldEditDevelopmentNote(set: Readonly<{ mode: WorldEditSetV1Core["mode"]; ratingEdited: boolean }>): string {
  if (worldEditSeasonCloseCeiling(set) !== null) return worldEditDevelopmentLine(set.mode);
  const usual = "In a career from this set, ratings develop as in the game's world: they can rise to 86 and fall with age from about 31; ratings below 18 rise to 18.";
  return set.mode === "NAME_CORRECTION" ? usual : `${usual} Changing a rating or adding a player raises the limit to ${WORLD_EDIT_SEASON_CLOSE_CEILING[set.mode]} for every player.`;
}

/** The least permissive mode the set's parts need: the player set's, raised by pitch values and tier swaps. */
export function requiredWorldEditMode(base: WorldPack, set: WorldEditSetV1Core): PlayerEditMode {
  let required: PlayerEditMode = checkPlayerEditSet(base, set.players, set.players.mode).requiredMode;
  const raise = (mode: PlayerEditMode) => { if (MODE_ORDER[mode] > MODE_ORDER[required]) required = mode; };
  if (set.tierSwaps.length > 0 || set.createdNationality.length > 0) raise("REALISM");
  for (const ground of set.grounds) {
    for (const key of PITCH_KEYS) {
      const value = ground.pitchPrior?.[key];
      if (value === undefined) continue;
      raise(outsideRealism(key, value) ? "UNRESTRICTED" : "REALISM");
    }
  }
  return required;
}

/**
 * A stored or supplied world edit set (R1 to R17): size, strict schema, the player set's seal, the world set's seal,
 * then `checkWorldEditSet`. Refuses anything tampered with, over its base or outside its mode.
 */
export function verifyWorldEditSet(raw: unknown, base: WorldPack, nationPack: NationPack | null): { set: WorldEditSetV1; world: WorldPack; check: WorldEditCheck } {
  const bytes = new TextEncoder().encode(JSON.stringify(raw)).byteLength;
  if (bytes > WORLD_EDIT_MAX_BYTES) throw new Error("WORLD_EDIT_SET_TOO_LARGE");
  const set = WorldEditSetV1Schema.parse(raw);
  if (hasher.hash(playerEditSetCore(set.players)) !== set.players.editSetSha256) throw new Error("WORLD_EDIT_PLAYER_SET_SEAL_MISMATCH");
  if (hasher.hash(worldEditSetCore(set)) !== set.worldEditSetSha256) throw new Error("WORLD_EDIT_SET_SEAL_MISMATCH");
  const check = checkWorldEditSet(base, set, nationPack);
  if (check.errors.length > 0 || !check.world) throw new Error(`WORLD_EDIT_SET_INVALID: ${check.errors.map((issue) => `${issue.code} ${issue.targetId} ${issue.field}: ${issue.message}`).join("; ")}`);
  return { set, world: check.world, check };
}

// ----- A career from a world edit set (identity V3, lifecycle V4) -----------------------------------------------------

export type WorldEditCareerStart = Readonly<{
  /** The effective world the career plays from season 1. */
  world: WorldPack;
  /** Identity V3's `worldEdit`. */
  ref: WorldEditIdentityRef;
  /** Lifecycle model V2 (owner item 194), or null when the set gets no ceiling (lifecycle V3, model V1, today's rule). */
  modelV2: FictionalPlayerLifecycleModelV2 | null;
  /** The player set's traits (owner item 175, Q11), set at the first opening. */
  traits: ReadonlyMap<string, string>;
}>;

/**
 * Everything a new three-tier career takes from a world edit set: the set is verified again on this build (R1 to R17,
 * three-tier base only), then the effective world, the identity reference, the lifecycle model and the traits.
 */
export function worldEditCareerStart(raw: unknown, base: WorldPack, nationPack: NationPack): WorldEditCareerStart {
  const { set, world } = verifyWorldEditSet(raw, base, nationPack);
  if (set.baseWorldPackId !== "fictional-tiers-24-01") throw new Error("WORLD_EDIT_THREE_TIER_BASE_ONLY");
  const edited = ratingEditedPlayerIds(base, set.players);
  const ceiling = worldEditSeasonCloseCeiling({ mode: set.mode, ratingEdited: edited.length > 0 });
  return {
    world,
    ref: {
      worldEditSetId: set.worldEditSetId,
      worldEditSetSha256: set.worldEditSetSha256,
      origin: set.origin,
      mode: set.mode,
      ratingEdited: edited.length > 0,
      effectiveWorldCanonicalSha256: hasher.hash(world),
      createdNationality: resolvedCreatedNationality(set, nationPack),
    },
    modelV2: ceiling === null ? null : fictionalLifecycleModelV2(ceiling, edited),
    traits: new Map((set.players.traits ?? []).map((entry) => [entry.playerId, entry.traits])),
  };
}

/**
 * The identity and lifecycle of a world state V19 opening agree (`WORLD_EDIT_LIFECYCLE_MISMATCH`,
 * `WORLD_EDIT_CEILING_MISMATCH`): identity V2 with lifecycle V3; identity V3 with lifecycle V4 whose ceiling is the set
 * mode's (95 or 100) when `worldEditSeasonCloseCeiling` gives one, and otherwise lifecycle V3.
 */
export function assertWorldEditLifecycle(identity: TieredWorldIdentity, lifecycle: TieredLifecycleState): void {
  const v4 = lifecycle.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION;
  if (identity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) {
    if (v4) throw new Error("WORLD_EDIT_LIFECYCLE_MISMATCH: lifecycle V4 needs identity V3");
    return;
  }
  const ceiling = worldEditSeasonCloseCeiling(identity.worldEdit);
  if ((ceiling !== null) !== v4) throw new Error("WORLD_EDIT_LIFECYCLE_MISMATCH: the lifecycle does not follow the set's mode and edits");
  if (v4 && lifecycle.model.seasonCloseCeiling !== ceiling) throw new Error("WORLD_EDIT_CEILING_MISMATCH");
}

/**
 * Stage 10A section 3.7, on every load and import of a career from a world edit set: the stored set's hash equals
 * identity V3's (`WORLD_EDIT_SET_HASH`); re-applied to the pinned base it gives the identity's effective world
 * (`WORLD_EDIT_EFFECTIVE_WORLD`); the identity's other fields are the set's; and model V2's edited players and ceiling are
 * what the set gives (`WORLD_EDIT_CEILING_MISMATCH`). Returns the verified set.
 */
export function verifyWorldEditCareer(identity: TieredWorldIdentity, lifecycle: TieredLifecycleState, storedSet: unknown, base: WorldPack, nationPack: NationPack): WorldEditSetV1 {
  if (identity.worldIdentityVersion !== PERSISTENT_WORLD_IDENTITY_V3_VERSION) throw new Error("WORLD_EDIT_SET_HASH: this career has no world edit set");
  const parsed = WorldEditSetV1Schema.safeParse(storedSet);
  if (!parsed.success || parsed.data.worldEditSetSha256 !== identity.worldEdit.worldEditSetSha256 || hasher.hash(worldEditSetCore(parsed.data)) !== parsed.data.worldEditSetSha256) {
    throw new Error("WORLD_EDIT_SET_HASH");
  }
  const start = worldEditCareerStart(parsed.data, base, nationPack);
  if (start.ref.effectiveWorldCanonicalSha256 !== identity.worldEdit.effectiveWorldCanonicalSha256) throw new Error("WORLD_EDIT_EFFECTIVE_WORLD");
  if (hasher.hash(start.ref) !== hasher.hash(identity.worldEdit)) throw new Error("WORLD_EDIT_IDENTITY_MISMATCH");
  assertWorldEditLifecycle(identity, lifecycle);
  if (lifecycle.lifecycleVersion === PLAYER_LIFECYCLE_STATE_V4_VERSION && hasher.hash(lifecycle.model) !== hasher.hash(start.modelV2)) throw new Error("WORLD_EDIT_CEILING_MISMATCH");
  return parsed.data;
}
