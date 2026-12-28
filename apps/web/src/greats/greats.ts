import type { StagedRosterPack, WorldPack } from "@lcxxvi/contracts";
import { SUGGESTED_ELEVEN_MIN_BOWLERS, suggestedEleven } from "@lcxxvi/data";
import { generatedRosterPack, type GeneratedSquad } from "../tournament/generated-roster.js";

/**
 * Play the greats (owner items 296, 297, 304 to 308 and 347): six elevens of great cricketers up to 1990 for one-off
 * matches. A match with them is an ordinary imported-roster match, built from the world and the data file each time it is
 * asked for: no new saved format, and nothing in it counts towards a career. The ratings are opinions, and the ages are
 * made up, because the game cannot hold a player born before 1900.
 */
type Player = WorldPack["players"][number];
type Skills = Player["skills"]["T20"];
type Row = [teamId: string, playerId: string, name: string, country: string, firstTest: number, lastTest: number, batHand: "L" | "R", bowlHand: "L" | "R", bowlingStyle: Player["bowlingStyle"], role: Player["role"], age: number, ratings: string];
export type GreatSide = { teamId: string; name: string; years: string; colours: [string, string]; line: string; captainId: string };
export type GreatsFile = { greatsVersion: "LC_ALL_TIME_GREATS_V1"; greatsId: string; ratingOrder: (keyof Skills)[]; sides: GreatSide[]; players: Row[] };
export type Great = { teamId: string; country: string; firstTest: number; lastTest: number; player: Omit<Player, "provenance"> };
export type Eleven = { playerIds: string[]; captainId: string; keeperId: string };

/** An eleven of one's own, picked from the greats the other side does not have. */
export const OWN_GREATS = "greats-own";
const OWN_COLOURS: [string, string] = ["#1C1C22", "#D4AF63"];
/** The most a lifted club player may be rated: a great's signature skill. */
const LIFTED_MAX = 95;
/** The season the invented ages are for: that of a new career. */
const GREATS_YEAR = 2027;

/** Where a great likes to hit the ball: eight sectors, different for each and always the same for one. Made up. */
function sectors(playerId: string): number[] {
  let h = 0x811c9dc5;
  return Array.from({ length: 8 }, (_, i) => {
    for (const c of `${playerId}|${i}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
    return 350 + (h % 601);
  });
}

export function readGreats(file: GreatsFile): Great[] {
  return file.players.map(([teamId, playerId, name, country, firstTest, lastTest, batHand, bowlHand, bowlingStyle, role, age, ratings]) => {
    const format = (from: number) => Object.fromEntries(file.ratingOrder.map((key, i) => [key, Number(ratings.slice((from + i) * 2, (from + i) * 2 + 2))])) as Skills;
    const n = file.ratingOrder.length;
    return {
      teamId, country, firstTest, lastTest,
      player: {
        playerId, name, birthDate: `${GREATS_YEAR - age}-01-01`, batHand, bowlHand, bowlingStyle, role,
        skills: { T20: format(0), ODI: format(n), RED_BALL: format(2 * n) },
        variations: ["stock"], shotSectorWeights: sectors(playerId), exposureBalls: { T20: 0, ODI: 0, RED_BALL: 0 },
      },
    };
  });
}

/** What an eleven of one's own still needs before it can play, or "" when it is ready. Six bowlers, as every suggested eleven has. */
export function ownElevenNeeds(picked: readonly Great["player"][]): string {
  const bowlers = SUGGESTED_ELEVEN_MIN_BOWLERS - picked.filter((p) => p.bowlingStyle !== null && p.role !== "KEEPER").length;
  const needs = [
    picked.some((p) => p.role === "KEEPER") ? "" : "a keeper",
    bowlers > 0 ? `${bowlers} more ${bowlers === 1 ? "bowler or all-rounder" : "bowlers or all-rounders"}` : "",
  ].filter(Boolean).join(" and ");
  if (picked.length === 11 && !needs) return "";
  return `${picked.length} of 11 picked.${needs ? ` You still need ${needs}.` : ""}`;
}

/**
 * The match: your side first. Each side is one of the world's clubs, one of the six elevens or, for yours,
 * `OWN_GREATS`: the eleven in `own`, in batting order, the first of them captain. `elevens` holds the sides' own batting orders; the caller suggests the rest as it does for any roster.
 * `lift` is added to every rating of the clubs' players for this match only, because a club as it stands hardly ever
 * beats the greats (docs/pavilion/step13/GREATS_BALANCE.md).
 */
export function greatsMatch(world: WorldPack, file: GreatsFile, sides: readonly [string, string], lift = 0, own: readonly string[] = []): { pack: StagedRosterPack; elevens: Record<string, Eleven> } {
  if (sides[0] === sides[1]) throw new Error("Choose two different sides.");
  const greats = readGreats(file);
  const elevens: Record<string, Eleven> = {};
  const squads = sides.map((teamId, i): GeneratedSquad => {
    if (teamId === OWN_GREATS) {
      const picked = own.map((id) => greats.find((g) => g.player.playerId === id && g.teamId !== sides[1 - i])?.player);
      const missing = ownElevenNeeds(picked.flatMap((p) => p ?? []));
      if (missing) throw new Error(missing);
      elevens[teamId] = { playerIds: [...own], captainId: own[0]!, keeperId: picked.find((p) => p!.role === "KEEPER")!.playerId };
      return { teamId, name: "My Greats", colours: OWN_COLOURS, squadIds: [...own] };
    }
    const side = file.sides.find((s) => s.teamId === teamId);
    if (side) {
      const eleven = greats.filter((g) => g.teamId === teamId).map((g) => g.player);
      const squadIds = eleven.map((p) => p.playerId);
      elevens[teamId] = { playerIds: squadIds, captainId: side.captainId, keeperId: eleven.find((p) => p.role === "KEEPER")!.playerId };
      return { teamId, name: side.name, colours: side.colours, squadIds };
    }
    const club = world.teams.find((t) => t.teamId === teamId);
    if (!club) throw new Error("Unknown side.");
    return { teamId, name: club.name, colours: [club.colours[0]!, club.colours[1]!], squadIds: [...club.squadIds] };
  });
  const raise = (s: Skills) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.max(v, Math.min(LIFTED_MAX, v + lift))])) as Skills;
  const clubs = lift ? world.players.map((p) => ({ ...p, skills: { T20: raise(p.skills.T20), ODI: raise(p.skills.ODI), RED_BALL: raise(p.skills.RED_BALL) } })) : world.players;
  const everyone = { ...world, players: [...clubs, ...greats.map((g) => g.player as Player)] };
  return { pack: generatedRosterPack(everyone, `${file.greatsId}-${sides.join("-")}-${lift}`, squads), elevens };
}

/** The eleven a side is offered: its own order, or the game's usual suggestion. */
export function greatsEleven(match: ReturnType<typeof greatsMatch>, teamId: string, format: "T20" | "ODI" | "RED_BALL"): Eleven {
  const { world } = match.pack, ids = new Set(world.teams.find((t) => t.teamId === teamId)!.squadIds);
  return match.elevens[teamId] ?? suggestedEleven(world.players.filter((p) => ids.has(p.playerId)), format);
}
