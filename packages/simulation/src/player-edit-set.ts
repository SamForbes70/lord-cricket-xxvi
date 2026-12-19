import {
  FormatSkillsSchema,
  PLAYER_EDIT_ID_VERSION,
  PLAYER_EDIT_MAX_HISTORY,
  PLAYER_EDIT_SET_V1_VERSION,
  PlayerEditSetV1CoreSchema,
  PlayerEditSetV1Schema,
  validateWorldReferences,
  type FormatSkills,
  type PlayerEditCreated,
  type PlayerEditDescriptive,
  type PlayerEditMode,
  type PlayerEditOverride,
  type PlayerEditSetV1,
  type PlayerEditSetV1Core,
  type WorldPack,
} from "@lcxxvi/contracts";
import { elevenBattingScore, elevenBowlingScore, isBowlingCapable } from "@lcxxvi/data";
import { createStateHasher } from "./determinism.js";
import { playerAgeInSeason, summarizeT20SkillAverages } from "./player-lifecycle.js";
import { publicPlayerRoleRating } from "./squad-economy.js";

/**
 * Player Editor stage E2a (docs/pavilion/editor/PLAYER_EDITOR_E1_DESIGN.md sections 4.2 to 4.5; owner items 174 and
 * 175 of the 7 December decisions record). Pure functions over `LC_PLAYER_EDIT_SET_V1`: build, edit, restore, seal,
 * verify and apply an edit set to its pinned base world. Nothing here reads randomness, the clock or the engine; the
 * caller passes `now`. The base world is never written.
 */

type Player = WorldPack["players"][number];
type Format = "T20" | "ODI" | "RED_BALL";
type SkillKey = keyof FormatSkills;

export const PLAYER_EDIT_FORMATS: readonly Format[] = ["T20", "ODI", "RED_BALL"];
export const PLAYER_EDIT_SKILL_KEYS = Object.keys(FormatSkillsSchema.shape) as SkillKey[];

/**
 * Mode limits. Realism: the design's section 4.2 numbers with the per-rating ceiling raised from 86 to 95 by owner
 * item 174 ("Realism up to 95"); every other Realism limit stays as proposed. Unrestricted: each rating 0 to 100.
 */
export const PLAYER_EDIT_RULES = Object.freeze({
  REALISM: Object.freeze({
    ratingMin: 10,
    ratingMax: 95,
    maxFormatSpread: 37,
    maxT20Total: 810,
    keeperMinT20Keeping: 55,
    minAgeYears: 17,
    maxAgeYears: 39,
    sectorMin: 200,
    sectorMax: 1000,
  }),
  UNRESTRICTED: Object.freeze({ ratingMin: 0, ratingMax: 100, sectorMin: 0, sectorMax: 1000 }),
});
/**
 * [Inference] An exhibition has no season, so the Realism age rule ("17 to 39 in the first season of the game it is
 * used in") is read against the eight-team career's first calendar year (apps/web/src/career/world-state.ts START_DATE,
 * 2027). It is applied to edited birth dates only: the shipped world has players who would be 40 in 2027.
 */
export const PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR = 2027;
/** Values above this are outside the shipped range the calibrated models were fitted on (design section 4.2). */
export const PLAYER_EDIT_SHIPPED_CEILING = 86;

const hasher = createStateHasher();
const codePointOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function playerEditSetCore(set: PlayerEditSetV1 | PlayerEditSetV1Core): PlayerEditSetV1Core {
  const { editSetSha256, ...core } = set as PlayerEditSetV1;
  void editSetSha256;
  return PlayerEditSetV1CoreSchema.parse(core);
}

export function sealPlayerEditSet(core: PlayerEditSetV1Core): PlayerEditSetV1 {
  const parsed = PlayerEditSetV1CoreSchema.parse(core);
  return PlayerEditSetV1Schema.parse({ ...parsed, editSetSha256: hasher.hash(parsed) });
}

/** `ed-` + 12 hex of SHA-256 over `["LC_PLAYER_EDIT_ID_V1", editSetId, ordinal]` (design 4.5). */
export function createdPlayerEditId(editSetId: string, ordinal: number): string {
  return `ed-${hasher.hash([PLAYER_EDIT_ID_VERSION, editSetId, ordinal]).slice(0, 12)}`;
}

export function newPlayerEditSet(input: {
  editSetId: string;
  label: string;
  base: WorldPack;
  baseWorldCanonicalSha256: string;
  mode: PlayerEditMode;
  now: string;
}): PlayerEditSetV1 {
  if (hasher.hash(input.base) !== input.baseWorldCanonicalSha256) throw new Error("PLAYER_EDIT_BASE_HASH_MISMATCH");
  return sealPlayerEditSet({
    editSetVersion: PLAYER_EDIT_SET_V1_VERSION,
    editSetId: input.editSetId,
    label: input.label,
    baseWorldPackId: input.base.packId as PlayerEditSetV1Core["baseWorldPackId"],
    baseWorldCanonicalSha256: input.baseWorldCanonicalSha256,
    mode: input.mode,
    createdAt: input.now,
    modifiedAt: input.now,
    createdOrdinal: 0,
    overrides: [],
    created: [],
    descriptive: [],
    history: [],
  });
}

/** True when the set changes nothing in the world (identity text alone may be present). */
export function isPlayerEditSetEmpty(set: PlayerEditSetV1Core): boolean {
  return set.overrides.length === 0 && set.created.length === 0 && (set.traits?.length ?? 0) === 0;
}

function mergeOverride(player: Player, override: PlayerEditOverride | undefined): Player {
  const next = structuredClone(player);
  if (!override) return next;
  if (override.name !== undefined) next.name = override.name;
  if (override.birthDate !== undefined) next.birthDate = override.birthDate;
  if (override.batHand !== undefined) next.batHand = override.batHand;
  if (override.bowlHand !== undefined) next.bowlHand = override.bowlHand;
  if (override.bowlingStyle !== undefined) next.bowlingStyle = override.bowlingStyle;
  if (override.role !== undefined) next.role = override.role;
  if (override.shotSectorWeights !== undefined) next.shotSectorWeights = [...override.shotSectorWeights];
  for (const format of PLAYER_EDIT_FORMATS) {
    const partial = override.skills?.[format];
    if (!partial) continue;
    const skills = { ...next.skills[format]! };
    for (const key of PLAYER_EDIT_SKILL_KEYS) {
      const value = partial[key];
      if (value !== undefined) skills[key] = value;
    }
    next.skills[format] = skills;
  }
  return next;
}

/**
 * The effective world: the base with every override merged, each created player in place of the squad player he
 * replaces, transfers applied, and players in code-point id order. Pure. Unknown ids are refused; mode limits and squad
 * rules are `checkPlayerEditSet`'s.
 */
export function applyPlayerEditSet(base: WorldPack, set: PlayerEditSetV1Core): WorldPack {
  const baseIds = new Set(base.players.map(player => player.playerId));
  const overrides = new Map<string, PlayerEditOverride>();
  for (const override of set.overrides) {
    if (!baseIds.has(override.playerId)) throw new Error(`PLAYER_EDIT_UNKNOWN_PLAYER: ${override.playerId}`);
    if (overrides.has(override.playerId)) throw new Error(`PLAYER_EDIT_DUPLICATE_OVERRIDE: ${override.playerId}`);
    overrides.set(override.playerId, override);
  }
  const replaced = new Map<string, PlayerEditCreated>();
  for (const created of set.created) {
    if (!baseIds.has(created.replacesPlayerId)) throw new Error(`PLAYER_EDIT_UNKNOWN_PLAYER: ${created.replacesPlayerId}`);
    if (replaced.has(created.replacesPlayerId)) throw new Error(`PLAYER_EDIT_REPLACED_TWICE: ${created.replacesPlayerId}`);
    if (overrides.has(created.replacesPlayerId)) throw new Error(`PLAYER_EDIT_REPLACED_PLAYER_EDITED: ${created.replacesPlayerId}`);
    replaced.set(created.replacesPlayerId, created);
  }
  const world = structuredClone(base);
  world.players = [
    ...base.players.filter(player => !replaced.has(player.playerId)).map(player => mergeOverride(player, overrides.get(player.playerId))),
    ...set.created.map(created => structuredClone(created.player)),
  ].sort((a, b) => codePointOrder(a.playerId, b.playerId));
  for (const team of world.teams) {
    team.squadIds = team.squadIds.map(id => {
      const created = replaced.get(id);
      if (!created) return id;
      if (created.teamId !== team.teamId) throw new Error(`PLAYER_EDIT_REPLACEMENT_TEAM_MISMATCH: ${created.player.playerId}`);
      return created.player.playerId;
    });
  }
  for (const override of set.overrides) {
    if (override.teamId === undefined) continue;
    const target = world.teams.find(team => team.teamId === override.teamId);
    if (!target) throw new Error(`PLAYER_EDIT_UNKNOWN_TEAM: ${override.teamId}`);
    const source = world.teams.find(team => team.squadIds.includes(override.playerId));
    if (source === target) continue;
    if (source) source.squadIds = source.squadIds.filter(id => id !== override.playerId);
    target.squadIds = [...target.squadIds, override.playerId];
  }
  return world;
}

export type PlayerEditIssue = { severity: "error" | "warning"; playerId: string; field: string; message: string };
export type PlayerEditCheck = {
  world: WorldPack | null;
  issues: PlayerEditIssue[];
  errors: PlayerEditIssue[];
  /** The least permissive mode the set's values need (design 4.2: "the most permissive mode its values need"). */
  requiredMode: PlayerEditMode;
};

function nameProblem(name: string): string | null {
  if (name.length === 0 || name.trim() !== name) return "Names must have 1 to 80 characters, with no surrounding spaces.";
  if ([...name].some(character => { const code = character.codePointAt(0)!; return code < 32 || (code >= 127 && code <= 159); })) return "Names cannot contain control characters.";
  return null;
}

function nonNameOverride(override: PlayerEditOverride): boolean {
  return Object.keys(override).some(key => key !== "playerId" && key !== "name");
}

/** Rating, sector, role and age limits of one player under one mode (design 4.2, owner item 174). */
function playerIssues(player: Player, mode: Exclude<PlayerEditMode, "NAME_CORRECTION">, editedBirthDate: boolean): PlayerEditIssue[] {
  const issues: PlayerEditIssue[] = [];
  const error = (field: string, message: string) => issues.push({ severity: "error", playerId: player.playerId, field, message });
  const rules = PLAYER_EDIT_RULES[mode];
  for (const format of PLAYER_EDIT_FORMATS) {
    for (const key of PLAYER_EDIT_SKILL_KEYS) {
      const value = player.skills[format]![key];
      if (value < rules.ratingMin || value > rules.ratingMax) error(`skills.${format}.${key}`, `${mode === "REALISM" ? "Realism" : "Unrestricted"} allows ${rules.ratingMin} to ${rules.ratingMax}.`);
    }
  }
  player.shotSectorWeights.forEach((weight, index) => {
    if (weight < rules.sectorMin || weight > rules.sectorMax) error(`shotSectorWeights.${index}`, `Shot directions must be ${rules.sectorMin} to ${rules.sectorMax}.`);
  });
  if (player.shotSectorWeights.every(weight => weight === 0)) error("shotSectorWeights", "At least one shot direction must be above 0.");
  if ((player.role === "BOWLER" || player.role === "ALLROUNDER") && player.bowlingStyle === null) error("bowlingStyle", "A bowler or all-rounder needs a bowling style.");
  if ((player.role === "BATTER" || player.role === "KEEPER") && player.bowlingStyle !== null) error("bowlingStyle", "A batter or keeper has no bowling style.");
  if (mode === "REALISM") {
    const realism = PLAYER_EDIT_RULES.REALISM;
    for (const key of PLAYER_EDIT_SKILL_KEYS) {
      const values = PLAYER_EDIT_FORMATS.map(format => player.skills[format]![key]);
      if (Math.max(...values) - Math.min(...values) > realism.maxFormatSpread) error(`skills.${key}`, `Realism keeps a rating's three formats within ${realism.maxFormatSpread} of each other.`);
    }
    const total = PLAYER_EDIT_SKILL_KEYS.reduce((sum, key) => sum + player.skills.T20![key], 0);
    if (total > realism.maxT20Total) error("skills.T20", `Realism allows a T20 total of at most ${realism.maxT20Total} (this player: ${total}).`);
    if (player.role === "KEEPER" && player.skills.T20!.keeping < realism.keeperMinT20Keeping) error("skills.T20.keeping", `Realism needs a keeper's T20 keeping to be at least ${realism.keeperMinT20Keeping}.`);
    if (editedBirthDate) {
      const age = playerAgeInSeason(player.birthDate, PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR);
      if (age < realism.minAgeYears || age > realism.maxAgeYears) error("birthDate", `Realism allows ages ${realism.minAgeYears} to ${realism.maxAgeYears} in ${PLAYER_EDIT_REALISM_AGE_REFERENCE_YEAR}.`);
    }
  }
  return issues;
}

/** The base world's squad rules (packages/data/src/world.ts validateDefaultWorld); hand variety warns in Unrestricted. */
function squadIssues(world: WorldPack, mode: PlayerEditMode): PlayerEditIssue[] {
  const issues: PlayerEditIssue[] = [];
  const byId = new Map(world.players.map(player => [player.playerId, player]));
  const assigned = new Set<string>();
  for (const team of world.teams) {
    const squad = team.squadIds.map(id => byId.get(id)!);
    const issue = (message: string, hand = false) => issues.push({ severity: hand && mode === "UNRESTRICTED" ? "warning" : "error", playerId: team.teamId, field: "squad", message: `${team.name}: ${message}` });
    if (squad.length !== 20) issue(`a squad needs 20 players (${squad.length}).`);
    if (squad.filter(player => player.role === "KEEPER").length < 2) issue("a squad needs at least two keepers.");
    if (squad.filter(isBowlingCapable).length < 6) issue("a squad needs at least six players who can bowl.");
    if (new Set(squad.map(player => player.role)).size < 3) issue("a squad needs at least three different roles.");
    if (new Set(squad.map(player => player.batHand)).size !== 2) issue("a squad needs both left- and right-handed batters.", true);
    if (new Set(squad.filter(isBowlingCapable).map(player => player.bowlHand)).size !== 2) issue("a squad needs both left- and right-arm bowlers.", true);
    for (const id of team.squadIds) {
      if (assigned.has(id)) issue(`${id} is in two squads.`);
      assigned.add(id);
    }
  }
  if (assigned.size !== world.players.length) issues.push({ severity: "error", playerId: "world", field: "squad", message: "Every player must belong to exactly one squad." });
  return issues;
}

/**
 * Checks a set against its base world under `mode` (default: its declared mode) and works out the mode its values
 * need. Every issue names the player (or team) and the field.
 */
export function checkPlayerEditSet(base: WorldPack, set: PlayerEditSetV1Core, mode: PlayerEditMode = set.mode): PlayerEditCheck {
  const issues: PlayerEditIssue[] = [];
  const error = (playerId: string, field: string, message: string) => issues.push({ severity: "error", playerId, field, message });
  if (set.baseWorldPackId !== base.packId || set.baseWorldCanonicalSha256 !== hasher.hash(base)) error("world", "base", "This edit set belongs to a different base world.");
  if (set.traits && set.traits.length > 0 && set.baseWorldPackId === "fictional-eight-01") error("world", "traits", "Traits apply to three-tier careers only.");
  const createdIds = new Set<string>();
  for (const created of set.created) {
    if (created.ordinal > set.createdOrdinal || created.player.playerId !== createdPlayerEditId(set.editSetId, created.ordinal)) error(created.player.playerId, "playerId", "A created player's id must come from this edit set and its creation number.");
    if (createdIds.has(created.player.playerId)) error(created.player.playerId, "playerId", "Two created players share an id.");
    createdIds.add(created.player.playerId);
    if (created.clonedFrom !== null && !base.players.some(player => player.playerId === created.clonedFrom)) error(created.player.playerId, "clonedFrom", "The cloned player is not in the base world.");
  }
  const known = new Set([...base.players.map(player => player.playerId), ...createdIds]);
  const describedIds = new Set<string>();
  for (const entry of set.descriptive) {
    if (!known.has(entry.playerId)) error(entry.playerId, "descriptive", "Identity text names an unknown player.");
    if (describedIds.has(entry.playerId)) error(entry.playerId, "descriptive", "A player has two identity entries.");
    describedIds.add(entry.playerId);
  }
  if (mode === "NAME_CORRECTION") {
    for (const override of set.overrides) if (nonNameOverride(override)) error(override.playerId, "override", "Name Correction changes names and identity text only.");
    if (set.created.length > 0) error("world", "created", "Name Correction cannot create players.");
  }
  let world: WorldPack | null = null;
  if (!issues.some(issue => issue.severity === "error")) {
    try {
      world = validateWorldReferences(applyPlayerEditSet(base, set), ["stock"], base.rulesIds);
    } catch (reason) {
      error("world", "world", reason instanceof Error ? reason.message : String(reason));
    }
  }
  if (world) {
    for (const override of set.overrides) {
      if (override.name === undefined) continue;
      const problem = nameProblem(override.name);
      if (problem) error(override.playerId, "name", problem);
    }
    for (const created of set.created) {
      const problem = nameProblem(created.player.name);
      if (problem) error(created.player.playerId, "name", problem);
    }
    const names = new Map<string, string>();
    for (const player of world.players) {
      const other = names.get(player.name);
      if (other) issues.push({ severity: "warning", playerId: player.playerId, field: "name", message: `${player.name} is also the name of ${other}.` });
      else names.set(player.name, player.playerId);
    }
    if (mode !== "NAME_CORRECTION") {
      const editedBirth = new Set(set.overrides.filter(override => override.birthDate !== undefined).map(override => override.playerId));
      for (const player of world.players) issues.push(...playerIssues(player, mode, editedBirth.has(player.playerId)));
      issues.push(...squadIssues(world, mode));
      for (const player of world.players) {
        if (PLAYER_EDIT_FORMATS.some(format => PLAYER_EDIT_SKILL_KEYS.some(key => player.skills[format]![key] > PLAYER_EDIT_SHIPPED_CEILING)) && (set.overrides.some(o => o.playerId === player.playerId) || createdIds.has(player.playerId))) {
          issues.push({ severity: "warning", playerId: player.playerId, field: "skills", message: `Ratings above ${PLAYER_EDIT_SHIPPED_CEILING} are outside the range the calibrated match models were fitted on.` });
        }
      }
    }
  }
  return { world, issues, errors: issues.filter(issue => issue.severity === "error"), requiredMode: requiredPlayerEditMode(base, set) };
}

/** NAME_CORRECTION if only names change; REALISM if Realism accepts every value; otherwise UNRESTRICTED. */
export function requiredPlayerEditMode(base: WorldPack, set: PlayerEditSetV1Core): PlayerEditMode {
  if (set.created.length === 0 && !set.overrides.some(nonNameOverride)) return "NAME_CORRECTION";
  try {
    const world = applyPlayerEditSet(base, set);
    const editedBirth = new Set(set.overrides.filter(override => override.birthDate !== undefined).map(override => override.playerId));
    const realism = [...world.players.flatMap(player => playerIssues(player, "REALISM", editedBirth.has(player.playerId))), ...squadIssues(world, "REALISM")];
    return realism.some(issue => issue.severity === "error") ? "UNRESTRICTED" : "REALISM";
  } catch {
    return "UNRESTRICTED";
  }
}

/**
 * A stored or supplied edit set: strict schema, seal, base world and the declared mode's limits. Refuses anything
 * tampered with or outside its mode.
 */
export function verifyPlayerEditSet(raw: unknown, base: WorldPack): { set: PlayerEditSetV1; world: WorldPack; check: PlayerEditCheck } {
  const set = PlayerEditSetV1Schema.parse(raw);
  if (hasher.hash(playerEditSetCore(set)) !== set.editSetSha256) throw new Error("PLAYER_EDIT_SET_SEAL_MISMATCH");
  const check = checkPlayerEditSet(base, set);
  if (check.errors.length > 0 || !check.world) throw new Error(`PLAYER_EDIT_SET_INVALID: ${check.errors.map(issue => `${issue.playerId} ${issue.field}: ${issue.message}`).join("; ")}`);
  return { set, world: check.world, check };
}

/** True when the effective world differs from the base in player names at most (an existing world copy can carry it). */
export function playerEditSetChangesNamesOnly(set: PlayerEditSetV1Core): boolean {
  return set.created.length === 0 && !set.overrides.some(nonNameOverride) && (set.traits?.length ?? 0) === 0;
}

// --- Editing (pure; each returns a new sealed set) -------------------------------------------------------------

type HistoryValue = string | number | null;
export type PlayerEditPath =
  | "name" | "birthDate" | "batHand" | "bowlHand" | "bowlingStyle" | "role" | "teamId"
  | `skills.${Format}.${SkillKey}`
  | `shotSectorWeights.${number}`;

function readPath(player: Player, teamId: string | null, path: PlayerEditPath): HistoryValue {
  if (path === "teamId") return teamId;
  if (path.startsWith("skills.")) {
    const [, format, key] = path.split(".") as [string, Format, SkillKey];
    return player.skills[format]![key];
  }
  if (path.startsWith("shotSectorWeights.")) return player.shotSectorWeights[Number(path.split(".")[1])]!;
  return player[path as "name"] as HistoryValue;
}

function teamOf(world: WorldPack, playerId: string): string | null {
  return world.teams.find(team => team.squadIds.includes(playerId))?.teamId ?? null;
}

function appendHistory(core: PlayerEditSetV1Core, entry: Omit<PlayerEditSetV1Core["history"][number], "seq">): PlayerEditSetV1Core["history"] {
  const seq = (core.history.at(-1)?.seq ?? 0) + 1;
  return [...core.history, { seq, ...entry }].slice(-PLAYER_EDIT_MAX_HISTORY);
}

function writeOverride(override: PlayerEditOverride, path: PlayerEditPath, value: HistoryValue, baseValue: HistoryValue): PlayerEditOverride {
  const next: PlayerEditOverride = structuredClone(override);
  const same = value === baseValue;
  if (path.startsWith("skills.")) {
    const [, format, key] = path.split(".") as [string, Format, SkillKey];
    const skills = { ...(next.skills ?? {}) };
    const partial = { ...(skills[format] ?? {}) };
    if (same) delete partial[key]; else partial[key] = value as number;
    if (Object.keys(partial).length) skills[format] = partial; else delete skills[format];
    if (Object.keys(skills).length) next.skills = skills; else delete next.skills;
    return next;
  }
  if (path.startsWith("shotSectorWeights.")) {
    throw new Error("PLAYER_EDIT_SECTOR_PATH_NEEDS_BASE");
  }
  const key = path as "name";
  if (same) delete (next as Record<string, unknown>)[key]; else (next as Record<string, unknown>)[key] = value;
  return next;
}

/**
 * Sets one field of one player. A value equal to the base world's removes the override key, so the set holds only
 * real changes. A created player's own record is changed in place. Appends a history entry.
 */
export function setPlayerEditField(set: PlayerEditSetV1Core, base: WorldPack, playerId: string, path: PlayerEditPath, value: HistoryValue, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  const effective = applyPlayerEditSet(base, core);
  const current = effective.players.find(player => player.playerId === playerId);
  if (!current) throw new Error(`PLAYER_EDIT_UNKNOWN_PLAYER: ${playerId}`);
  const before = readPath(current, teamOf(effective, playerId), path);
  if (before === value) return sealPlayerEditSet(core);
  const createdIndex = core.created.findIndex(created => created.player.playerId === playerId);
  if (createdIndex >= 0) {
    if (path === "teamId") throw new Error("PLAYER_EDIT_CREATED_TRANSFER_UNSUPPORTED");
    const created = structuredClone(core.created[createdIndex]!);
    if (path.startsWith("skills.")) {
      const [, format, key] = path.split(".") as [string, Format, SkillKey];
      created.player.skills[format]![key] = value as number;
    } else if (path.startsWith("shotSectorWeights.")) created.player.shotSectorWeights[Number(path.split(".")[1])] = value as number;
    else (created.player as Record<string, unknown>)[path] = value;
    core.created = core.created.map((entry, index) => (index === createdIndex ? created : entry));
  } else {
    const basePlayer = base.players.find(player => player.playerId === playerId)!;
    const baseValue = readPath(basePlayer, teamOf(base, playerId), path);
    const existing = core.overrides.find(override => override.playerId === playerId) ?? { playerId };
    let next: PlayerEditOverride;
    if (path.startsWith("shotSectorWeights.")) {
      const weights = [...current.shotSectorWeights];
      weights[Number(path.split(".")[1])] = value as number;
      next = structuredClone(existing);
      if (weights.every((weight, index) => weight === basePlayer.shotSectorWeights[index])) delete next.shotSectorWeights;
      else next.shotSectorWeights = weights;
    } else next = writeOverride(existing, path, value, baseValue);
    const others = core.overrides.filter(override => override.playerId !== playerId);
    core.overrides = (Object.keys(next).length > 1 ? [...others, next] : others).sort((a, b) => codePointOrder(a.playerId, b.playerId));
  }
  core.history = appendHistory(core, { at: now, playerId, path, before, after: value });
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

/** Restores the named fields of one player (or all his fields when `paths` is null) to the base world. */
export function restorePlayerEditFields(set: PlayerEditSetV1Core, base: WorldPack, playerId: string, paths: readonly PlayerEditPath[] | null, now: string): PlayerEditSetV1 {
  let core = playerEditSetCore(set);
  const basePlayer = base.players.find(player => player.playerId === playerId);
  if (!basePlayer) throw new Error(`PLAYER_EDIT_RESTORE_BASE_PLAYER_ONLY: ${playerId}`);
  if (paths === null) {
    const effective = applyPlayerEditSet(base, core);
    if (!core.overrides.some(override => override.playerId === playerId)) return sealPlayerEditSet(core);
    core.overrides = core.overrides.filter(override => override.playerId !== playerId);
    const after = effective.players.find(player => player.playerId === playerId)!;
    core.history = appendHistory(core, { at: now, playerId, path: "all", before: after.name, after: basePlayer.name });
    core.modifiedAt = now;
    return sealPlayerEditSet(core);
  }
  for (const path of paths) {
    const baseValue = readPath(basePlayer, teamOf(base, playerId), path);
    core = playerEditSetCore(setPlayerEditField(core, base, playerId, path, baseValue, now));
  }
  return sealPlayerEditSet(core);
}

/** Restores everything: no overrides, no created players. Identity text is kept unless `identityToo`. */
export function restorePlayerEditAll(set: PlayerEditSetV1Core, now: string, identityToo = false): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  core.overrides = [];
  core.created = [];
  if (identityToo) core.descriptive = [];
  core.history = appendHistory(core, { at: now, playerId: "world", path: "all", before: null, after: null });
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

export type PlayerEditDescriptiveField = Exclude<keyof PlayerEditDescriptive, "playerId">;

/** Sets or clears (`undefined`) one identity text field. Stored only; nothing in the game reads it (owner item 175). */
export function setPlayerEditIdentity(set: PlayerEditSetV1Core, playerId: string, field: PlayerEditDescriptiveField, value: string | number | undefined, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  const existing: PlayerEditDescriptive = structuredClone(core.descriptive.find(entry => entry.playerId === playerId) ?? { playerId });
  const before = (existing[field] ?? null) as HistoryValue;
  if (before === (value ?? null)) return sealPlayerEditSet(core);
  if (value === undefined || value === "") delete existing[field];
  else (existing as Record<string, unknown>)[field] = value;
  const others = core.descriptive.filter(entry => entry.playerId !== playerId);
  core.descriptive = (Object.keys(existing).length > 1 ? [...others, existing] : others).sort((a, b) => codePointOrder(a.playerId, b.playerId));
  core.history = appendHistory(core, { at: now, playerId, path: `identity.${field}`, before, after: value ?? null });
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

/**
 * Creates a player as a copy of `sourceId` who takes the place of `replacesPlayerId` in that player's squad (owner
 * item 175, Q14 (a): squads stay at 20). The new id comes from the set and the next creation number only.
 */
export function clonePlayerIntoSquad(set: PlayerEditSetV1Core, base: WorldPack, sourceId: string, replacesPlayerId: string, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  const effective = applyPlayerEditSet(base, core);
  const source = effective.players.find(player => player.playerId === sourceId);
  if (!source) throw new Error(`PLAYER_EDIT_UNKNOWN_PLAYER: ${sourceId}`);
  if (!base.players.some(player => player.playerId === replacesPlayerId)) throw new Error("PLAYER_EDIT_REPLACE_BASE_PLAYER_ONLY");
  if (core.created.some(created => created.replacesPlayerId === replacesPlayerId)) throw new Error("PLAYER_EDIT_REPLACED_TWICE");
  const teamId = teamOf(effective, replacesPlayerId);
  if (!teamId) throw new Error("PLAYER_EDIT_REPLACED_PLAYER_HAS_NO_SQUAD");
  const ordinal = core.createdOrdinal + 1;
  const playerId = createdPlayerEditId(core.editSetId, ordinal);
  const name = `${source.name.slice(0, 73)} (copy)`;
  const player: Player = {
    ...structuredClone(source),
    playerId,
    name,
    provenance: { kind: "USER_SUPPLIED", sourceId: core.editSetId, sourceHash: core.baseWorldCanonicalSha256, confidenceBp: 0 },
  };
  core.createdOrdinal = ordinal;
  core.overrides = core.overrides.filter(override => override.playerId !== replacesPlayerId);
  core.created = [...core.created, { player, ordinal, teamId, clonedFrom: base.players.some(p => p.playerId === sourceId) ? sourceId : null, replacesPlayerId }];
  core.history = appendHistory(core, { at: now, playerId, path: "created", before: replacesPlayerId, after: sourceId });
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

/** Removes a created player, which puts back the player he replaced. His id is never used again. */
export function removeCreatedPlayer(set: PlayerEditSetV1Core, playerId: string, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  const created = core.created.find(entry => entry.player.playerId === playerId);
  if (!created) throw new Error(`PLAYER_EDIT_UNKNOWN_CREATED_PLAYER: ${playerId}`);
  core.created = core.created.filter(entry => entry !== created);
  core.descriptive = core.descriptive.filter(entry => entry.playerId !== playerId);
  core.history = appendHistory(core, { at: now, playerId, path: "removed", before: created.replacesPlayerId, after: null });
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

/**
 * Stage E2b (owner item 175, Q11): sets one player's five stage 8B traits (each 0, 1 or 2, as `^[0-2]{5}$`) for new
 * three-tier careers, or restores the drawn traits with null. Refused on the eight-team base. Entries stay sorted by id.
 */
export function setPlayerEditTraits(set: PlayerEditSetV1Core, playerId: string, traits: string | null, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  if (core.baseWorldPackId === "fictional-eight-01") throw new Error("PLAYER_EDIT_TRAITS_THREE_TIER_ONLY");
  if (traits !== null && !/^[0-2]{5}$/.test(traits)) throw new Error("PLAYER_EDIT_TRAITS_FORMAT");
  const before = core.traits?.find(entry => entry.playerId === playerId)?.traits ?? null;
  const rest = (core.traits ?? []).filter(entry => entry.playerId !== playerId);
  const next = traits === null ? rest : [...rest, { playerId, traits }].sort((a, b) => codePointOrder(a.playerId, b.playerId));
  if (next.length > 0) core.traits = next;
  else delete core.traits;
  core.history = appendHistory(core, { at: now, playerId, path: "traits", before, after: traits });
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

export function setPlayerEditMode(set: PlayerEditSetV1Core, mode: PlayerEditMode, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  if (core.mode === mode) return sealPlayerEditSet(core);
  core.history = appendHistory(core, { at: now, playerId: "world", path: "mode", before: core.mode, after: mode });
  core.mode = mode;
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

export function setPlayerEditLabel(set: PlayerEditSetV1Core, label: string, now: string): PlayerEditSetV1 {
  const core = playerEditSetCore(set);
  core.label = label;
  core.modifiedAt = now;
  return sealPlayerEditSet(core);
}

// --- Derived values (shown read-only, never stored) ------------------------------------------------------------

export type PlayerEditDerived = {
  /** The role rating wages use (packages/simulation/src/squad-economy.ts publicPlayerRoleRating), from T20 skills. */
  roleRating: number;
  /** The suggested eleven's scores per format (packages/data/src/eleven.ts): batting of four skills, bowling of three. */
  selection: Record<Format, { batting: number; bowling: number }>;
  /** The lifecycle summaries of the T20 skills (means), as scouting reads them. */
  summary: ReturnType<typeof summarizeT20SkillAverages>;
};

export function playerEditDerived(player: Player): PlayerEditDerived {
  const view = { role: player.role, currentT20Skills: player.skills.T20! } as Parameters<typeof publicPlayerRoleRating>[0];
  return {
    roleRating: publicPlayerRoleRating(view),
    selection: Object.fromEntries(PLAYER_EDIT_FORMATS.map(format => [format, { batting: elevenBattingScore(player, format), bowling: elevenBowlingScore(player, format) }])) as PlayerEditDerived["selection"],
    summary: summarizeT20SkillAverages(player.skills.T20!),
  };
}

/**
 * Unrestricted's proportional "overall" slider (owner item 175, Q12): scales the named ratings so their sum is as near
 * `target` as whole numbers allow, keeping their proportions, each clamped to 0 to 100. The stored values stay the
 * individual ratings.
 */
export function scaleSkillGroup(skills: FormatSkills, keys: readonly SkillKey[], target: number): FormatSkills {
  const next = { ...skills };
  const sum = keys.reduce((total, key) => total + skills[key], 0);
  const clampRating = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
  if (sum === 0) {
    for (const key of keys) next[key] = clampRating(target / keys.length);
    return next;
  }
  for (const key of keys) next[key] = clampRating((skills[key] * target) / sum);
  return next;
}
