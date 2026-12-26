import { PLAYER_EDIT_SET_V1_VERSION, type PlayerEditMode, type PlayerEditSetV1, type WorldPack } from "@lcxxvi/contracts";
import {
  WORLD_EDIT_MAX_BYTES,
  WORLD_EDIT_MAX_HISTORY,
  WORLD_EDIT_SET_V1_VERSION,
  type NationId,
  type NationPack,
  type WorldEditClub,
  type WorldEditGround,
  type WorldEditHistoryEntry,
  type WorldEditSetV1,
  type WorldEditSetV1Core,
} from "@lcxxvi/contracts/tiered";
import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import { TIERED_WORLD_PINS } from "@lcxxvi/data/tiered";
import { sealPlayerEditSet } from "./player-edit-set.js";
import { sealWorldEditSet, worldEditSetCore } from "./world-edit-set.js";

/**
 * Plan step 10, stage 10C (docs/pavilion/step10/STAGE10C_WORLD_EDITOR_EXHIBITIONS.md): writing an `LC_WORLD_EDIT_SET_V1`
 * as stage 10A defines it. Pure: each function returns a new sealed set, and the caller passes the time and the set's
 * id. A value equal to the base world's removes the key, and an entry with no change left is removed. Nothing is
 * checked against the mode here: `checkWorldEditSet` says what a set needs, and `verifyWorldEditSet` refuses it.
 */

type HistoryValue = WorldEditHistoryEntry["before"];
type PitchKey = keyof NonNullable<WorldEditGround["pitchPrior"]>;
export const WORLD_EDIT_PITCH_KEYS: readonly PitchKey[] = ["seamBp", "turnBp", "variabilityBp", "moistureBp"];
/** Changes to one field within this time of each other (typing, a colour being dragged) are one entry in the log. */
const HISTORY_JOIN_MS = 30_000;

const byKey = <T>(key: (entry: T) => string) => (a: T, b: T) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

/** The log's values hold 80 UTF-16 units; a name may be 80 characters, each up to two units. */
function historyValue(value: HistoryValue): HistoryValue {
  if (typeof value !== "string") return value;
  let text = "";
  for (const character of value) {
    if (text.length + character.length > 80) break;
    text += character;
  }
  return text;
}

function log(core: WorldEditSetV1Core, now: string, targetId: string, path: string, rawBefore: HistoryValue, rawAfter: HistoryValue): void {
  const [before, after] = [historyValue(rawBefore), historyValue(rawAfter)];
  const last = core.history.at(-1);
  const joins = last !== undefined && last.targetId === targetId && last.path === path && Date.parse(now) - Date.parse(last.at) <= HISTORY_JOIN_MS;
  core.history = joins
    ? [...core.history.slice(0, -1), { ...last, at: now, after }]
    : [...core.history, { seq: (last?.seq ?? 0) + 1, at: now, targetId, path, before, after }].slice(-WORLD_EDIT_MAX_HISTORY);
}

function sealAt(core: WorldEditSetV1Core, now: string): WorldEditSetV1 {
  return sealWorldEditSet({ ...core, modifiedAt: now });
}

/** The empty player set a world with no player edits carries: its id comes from the world set's, so it is not random. */
function noPlayerEdits(set: Pick<WorldEditSetV1Core, "worldEditSetId" | "baseWorldPackId" | "baseWorldCanonicalSha256" | "createdAt">): PlayerEditSetV1 {
  return sealPlayerEditSet({
    editSetVersion: PLAYER_EDIT_SET_V1_VERSION, editSetId: `es-${set.worldEditSetId.slice("ws-".length)}`, label: "No player edits",
    baseWorldPackId: set.baseWorldPackId, baseWorldCanonicalSha256: set.baseWorldCanonicalSha256, mode: "NAME_CORRECTION",
    createdAt: set.createdAt, modifiedAt: set.createdAt, createdOrdinal: 0, overrides: [], created: [], descriptive: [], history: [],
  });
}

/** An empty set over one of the two pinned worlds. */
export function newWorldEditSet(input: Readonly<{ worldEditSetId: string; label: string; base: WorldPack; mode: PlayerEditMode; now: string }>): WorldEditSetV1 {
  const packId = input.base.packId;
  if (packId !== "fictional-eight-01" && packId !== "fictional-tiers-24-01") throw new Error("WORLD_EDIT_UNKNOWN_BASE");
  const head = {
    worldEditSetId: input.worldEditSetId,
    baseWorldPackId: packId,
    baseWorldCanonicalSha256: (packId === "fictional-eight-01" ? FROZEN_WORLD_PINS : TIERED_WORLD_PINS).worldCanonicalSha256,
    createdAt: input.now,
  } as const;
  return sealWorldEditSet({
    worldEditSetVersion: WORLD_EDIT_SET_V1_VERSION, ...head, origin: "EDITOR", label: input.label, mode: input.mode, modifiedAt: input.now,
    clubs: [], grounds: [], tierSwaps: [], createdNationality: [], history: [], players: noPlayerEdits(head),
  });
}

export function setWorldEditClub(set: WorldEditSetV1Core, base: WorldPack, teamId: string, change: Readonly<{ name?: string; colours?: readonly [string, string] }>, now: string): WorldEditSetV1 {
  const core = worldEditSetCore(set);
  const shipped = base.teams.find((team) => team.teamId === teamId);
  if (!shipped) throw new Error(`WORLD_EDIT_UNKNOWN_TEAM: ${teamId}`);
  const entry = core.clubs.find((club) => club.teamId === teamId);
  const was = { name: entry?.name ?? shipped.name, colours: entry?.colours ?? shipped.colours };
  const name = change.name ?? was.name;
  const colours = (change.colours ?? was.colours).map((colour) => colour.toUpperCase()) as [string, string];
  if (name !== was.name) log(core, now, teamId, "name", was.name, name);
  colours.forEach((colour, index) => { if (colour !== was.colours[index]) log(core, now, teamId, `colours.${index}`, was.colours[index]!, colour); });
  const next: WorldEditClub = { teamId, ...(name !== shipped.name ? { name } : {}), ...(colours.join() !== shipped.colours.join() ? { colours } : {}) };
  core.clubs = [...core.clubs.filter((club) => club.teamId !== teamId), ...(Object.keys(next).length > 1 ? [next] : [])].sort(byKey((club) => club.teamId));
  return sealAt(core, now);
}

export function setWorldEditGround(set: WorldEditSetV1Core, base: WorldPack, groundId: string, change: Readonly<{ name?: string } & Partial<Record<PitchKey, number>>>, now: string): WorldEditSetV1 {
  const core = worldEditSetCore(set);
  const shipped = base.grounds.find((ground) => ground.groundId === groundId);
  if (!shipped) throw new Error(`WORLD_EDIT_UNKNOWN_GROUND: ${groundId}`);
  const entry = core.grounds.find((ground) => ground.groundId === groundId);
  const wasName = entry?.name ?? shipped.name;
  const name = change.name ?? wasName;
  if (name !== wasName) log(core, now, groundId, "name", wasName, name);
  const pitchPrior: NonNullable<WorldEditGround["pitchPrior"]> = {};
  for (const key of WORLD_EDIT_PITCH_KEYS) {
    const was = entry?.pitchPrior?.[key] ?? shipped.pitchPrior[key];
    const value = change[key] ?? was;
    if (value !== was) log(core, now, groundId, `pitchPrior.${key}`, was, value);
    if (value !== shipped.pitchPrior[key]) pitchPrior[key] = value;
  }
  const next: WorldEditGround = { groundId, ...(name !== shipped.name ? { name } : {}), ...(Object.keys(pitchPrior).length > 0 ? { pitchPrior } : {}) };
  core.grounds = [...core.grounds.filter((ground) => ground.groundId !== groundId), ...(Object.keys(next).length > 1 ? [next] : [])].sort(byKey((ground) => ground.groundId));
  return sealAt(core, now);
}

/** One nation's tier swap (owner item 197: pairs only, so at most one a nation), or null for none. */
export function setWorldEditTierSwap(set: WorldEditSetV1Core, nationPack: NationPack, nationId: NationId, pair: readonly [string, string] | null, now: string): WorldEditSetV1 {
  const core = worldEditSetCore(set);
  if (pair?.some((teamId) => nationPack.clubHomeNation[teamId] !== nationId)) throw new Error("WORLD_EDIT_SWAP_NATION: a tier swap is between two clubs of one nation");
  const [teamIdA, teamIdB] = pair ? [...pair].sort() : [];
  const old = core.tierSwaps.find((swap) => nationPack.clubHomeNation[swap.teamIdA] === nationId);
  if (old?.teamIdA === teamIdA && old?.teamIdB === teamIdB) return sealWorldEditSet(core);
  if (old && old.teamIdA !== teamIdA) log(core, now, old.teamIdA, "tierSwap", old.teamIdB, null);
  if (teamIdA && teamIdB) log(core, now, teamIdA, "tierSwap", old?.teamIdA === teamIdA ? old.teamIdB : null, teamIdB);
  else if (old) log(core, now, old.teamIdA, "tierSwap", old.teamIdB, null);
  core.tierSwaps = [...core.tierSwaps.filter((swap) => swap !== old), ...(teamIdA && teamIdB ? [{ teamIdA, teamIdB }] : [])].sort(byKey((swap) => swap.teamIdA));
  return sealAt(core, now);
}

/** Carries a copy of a player edit set, unchanged, or none. */
export function setWorldEditPlayers(set: WorldEditSetV1Core, players: PlayerEditSetV1 | null, now: string): WorldEditSetV1 {
  const core = worldEditSetCore(set);
  if (players && (players.baseWorldPackId !== core.baseWorldPackId || players.baseWorldCanonicalSha256 !== core.baseWorldCanonicalSha256)) throw new Error("WORLD_EDIT_PLAYERS_BASE: the player edits are for the other world");
  core.players = players ?? noPlayerEdits(core);
  const created = new Set(core.players.created.map((entry) => entry.player.playerId));
  core.createdNationality = core.createdNationality.filter((entry) => created.has(entry.playerId));
  return sealAt(core, now);
}

export function setWorldEditMode(set: WorldEditSetV1Core, mode: PlayerEditMode, now: string): WorldEditSetV1 {
  return sealAt({ ...worldEditSetCore(set), mode }, now);
}

export function setWorldEditLabel(set: WorldEditSetV1Core, label: string, now: string): WorldEditSetV1 {
  return sealAt({ ...worldEditSetCore(set), label }, now);
}

/** Drops the oldest log entries until the set fits the file limit (stage 10A section 1.2); the edits are never touched. */
export function fitWorldEditSet(set: WorldEditSetV1, maxBytes = WORLD_EDIT_MAX_BYTES): WorldEditSetV1 {
  const over = (candidate: WorldEditSetV1) => new TextEncoder().encode(JSON.stringify(candidate)).byteLength > maxBytes;
  let next = set;
  while (next.history.length > 0 && over(next)) next = sealWorldEditSet({ ...worldEditSetCore(next), history: next.history.slice(Math.ceil(next.history.length / 10)) });
  return next;
}
