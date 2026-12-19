/**
 * Stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md, owner items 136 and 137): what the page may see of morale. Worked
 * out here, in the worker, from the save's morale now (`tieredSaveMorale`).
 *
 * Only the managed club's own players are shown with their exact morale, band and reason. A friend of one of them at
 * another club (or without a club) is shown by name, club and band only, never his number. No other club's morale,
 * captain reasoning or bonds leave the worker.
 */
import type { TieredMoraleReasonV3 } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { tieredBondsOf, tieredMoraleBand, tieredSaveMorale, type TieredMoraleReasonLine, type TieredPressOfficer } from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/persistence/tiered";
import { tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import { isTieredMatchDaySave } from "@lcxxvi/persistence/tiered";
import { TRAIT_WORDS, characterWords, traitsOfOpening } from "./tiered-traits-view.js";

export type MoraleRowView = {
  playerId: string; morale: number; band: string; reason: string; captain: boolean;
  /** Stage 8B (item 162): the own player's character ("Fiery, Ambitious") and leadership word; absent without traits. */
  character?: string; leadership?: string;
};
export type ClubMoraleView = {
  captainId: string; captainName: string;
  /** At a season opening the user may name the club's captain (item 130). */
  canNameCaptain: boolean;
  players: MoraleRowView[];
};
/** A team-mate of the managed club's player: at the club, with his number; elsewhere, name, club and band only (item 137). */
export type BondView = { kind: "Friend" | "Rival"; playerId: string; name: string; club: string; band: string; morale: number | null };
export type ProfileMoraleView = { morale: number; band: string; reason: string; captain: boolean; bonds: BondView[] };

/** Stage 8C: the computer clubs' and the assistant's press answer rule (`LC_TIERED_PRESS_OFFICER_V1`), public facts only. */
export const PRESS_OFFICER: TieredPressOfficer = adviseTieredPressV1;

const REASON_TEXT: Record<TieredMoraleReasonV3, string> = {
  NEUTRAL: "Nothing much on his mind",
  CLUB_WINNING: "The club is winning",
  CLUB_LOSING: "The club is losing",
  DROPPED: "Dropped from the side",
  GETTING_GAMES: "Getting games",
  NOT_PICKED: "Not getting picked",
  INTERNATIONAL: "Playing for his country",
  CONTRACT_YEAR: "In the last year of his contract",
  NEW_CONTRACT: "Signed a new contract",
  UNDERPAID: "Feels underpaid",
  NEW_CLUB: "Settling in at a new club",
  PROMOTED: "The club was promoted",
  RELEGATED: "The club was relegated",
  CHAMPIONS: "Won the title",
  MADE_CAPTAIN: "Made captain",
  LOST_CAPTAINCY: "Lost the captaincy",
  PLAYED_WITH_FRIEND: "Played alongside his friend",
  WON_RIVALRY: "Won his place over his rival",
  LOST_RIVALRY: "Lost his place to his rival",
  FRIEND_LEFT: "His friend left the club",
  RIVAL_LEFT: "His rival left the club",
  FRIEND_REUNITED: "Back with his friend",
  // Stage 8B (item 164): the new lines have no pronouns.
  WANTS_HIGHER_TIER: "Wants to play at a higher level",
  LOOKED_AFTER: "Looked after by captain",
  FELL_OUT: "Fell out with",
  MADE_PEACE: "Made peace with",
  // Stage 8C (design 3.3): the press lines, no pronouns.
  PRESS_PRAISED: "Praised in the press",
  PRESS_CRITICISED: "Criticised in the press",
  PRESS_BACKED: "Backed in the press",
  PRESS_WORD_BROKEN: "A promised place was not given",
  PRESS_CHANCE: "Told places are open",
  PRESS_RIVAL_PRAISED: "Rival praised in the press",
  PRESS_MODEST_AIMS: "The club's modest aims",
  PRESS_TEAM_PRAISED: "The side praised in the press",
  PRESS_TEAM_CRITICISED: "The side criticised in the press",
  PRESS_TARGET_SET: "Season target set in the press",
  PRESS_CAPTAIN_DOUBTED: "Captain questioned in the press",
  PRESS_TARGET_MISSED: "Season target missed",
};

/** A reason as one line of plain words, with its points: "The club is winning (+4)". */
export function moraleReasonText(line: TieredMoraleReasonLine, nameOf: (playerId: string) => string): string {
  const other = line.otherPlayerId ? ` ${nameOf(line.otherPlayerId)}` : "";
  const points = line.reason === "NEUTRAL" ? "" : ` (${line.points > 0 ? "+" : ""}${line.points})`;
  return `${REASON_TEXT[line.reason]}${other}${points}`;
}

/** The managed club's own players' morale now, and its captain. Null for a career without morale. */
export function clubMoraleView(saved: TieredCareerSaveState, clubId: string): ClubMoraleView | null {
  const tracker = tieredSaveMorale(saved, PRESS_OFFICER);
  if (!tracker) return null;
  const opening = tieredSaveOpening(saved);
  if (!("morale" in opening)) return null;
  const world = opening.lifecycle.activeWorld;
  const names = new Map(world.players.map((p) => [p.playerId, p.name]));
  const nameOf = (id: string) => names.get(id) ?? opening.economy.freeAgents.find((f) => f.playerId === id)?.player.name ?? id;
  const captainId = opening.morale.captains.find((c) => c[0] === clubId)?.[1] ?? "";
  const squad = world.teams.find((t) => t.teamId === clubId)?.squadIds ?? [];
  const traits = traitsOfOpening(opening);
  return {
    captainId, captainName: nameOf(captainId), canNameCaptain: !isTieredMatchDaySave(saved),
    players: squad.map((id) => {
      const m = tracker.moraleOf(id);
      const t = traits?.get(id);
      return {
        playerId: id, morale: m, band: tieredMoraleBand(m), reason: moraleReasonText(tracker.reasonOf(id), nameOf), captain: id === captainId,
        ...(t ? { character: characterWords(t), leadership: TRAIT_WORDS[3][t.charCodeAt(3) - 48]! } : {}),
      };
    }),
  };
}

/** A player's morale for his page: only for the managed club's own player (null for anyone else, or without morale). */
export function profileMoraleView(saved: TieredCareerSaveState, clubId: string, playerId: string): ProfileMoraleView | null {
  const tracker = tieredSaveMorale(saved, PRESS_OFFICER);
  const opening = tieredSaveOpening(saved);
  if (!tracker || !("morale" in opening)) return null;
  const world = opening.lifecycle.activeWorld;
  const clubOf = new Map<string, string>();
  for (const t of world.teams) for (const id of t.squadIds) clubOf.set(id, t.teamId);
  if (clubOf.get(playerId) !== clubId) return null;
  const teamName = new Map(world.teams.map((t) => [t.teamId, t.name]));
  const names = new Map(world.players.map((p) => [p.playerId, p.name]));
  for (const f of opening.economy.freeAgents) names.set(f.playerId, f.player.name);
  const nameOf = (id: string) => names.get(id) ?? id;
  const m = tracker.moraleOf(playerId);
  const captainId = opening.morale.captains.find((c) => c[0] === clubId)?.[1];
  return {
    morale: m, band: tieredMoraleBand(m), reason: moraleReasonText(tracker.reasonOf(playerId), nameOf), captain: playerId === captainId,
    bonds: tieredBondsOf(opening.morale, playerId).map((b) => {
      const club = clubOf.get(b.playerId) ?? null;
      const mine = club === clubId;
      const om = tracker.moraleOf(b.playerId);
      return {
        kind: b.kind === "FRIEND" ? "Friend" : "Rival", playerId: b.playerId, name: nameOf(b.playerId), club: club ? (teamName.get(club) ?? club) : "No club",
        band: tieredMoraleBand(om), morale: mine ? om : null,
      };
    }),
  };
}
