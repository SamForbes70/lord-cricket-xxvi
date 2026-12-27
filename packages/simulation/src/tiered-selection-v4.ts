import type { Player, T20TeamSelection } from "@lcxxvi/contracts";
import { isBowlingCapable, rankedEleven } from "@lcxxvi/data";
import { SEASON_XI_V2_MINIMUM_BOWLERS, seasonXIV2BattingScore, seasonXIV2BowlingScore, type SeasonXIV2Candidate } from "./fixture-policy-v2.js";

/** The policy label of `selectSeasonXIV4`'s elevens in a match's hashed outcome. */
export const SEASON_XI_POSITIONS_V4_POLICY_ID = "LC_SEASON_XI_POSITIONS_V4" as const;

/** What `selectSeasonXIV4` knows of a player beyond ratings and condition. All of it is public. */
export type TieredSelectionPositions = Readonly<{
  /** The usual place in the order, 1 to 11, or null where it is not known. */
  positionOf: (playerId: string) => number | null;
  /** Whether the player keeps wicket only when their club's own keeper is missing. */
  isReserveKeeper: (playerId: string) => boolean;
  /** Whether a computer-picked eleven always includes the player when fit. */
  alwaysPlays: (playerId: string) => boolean;
}>;

/** Morale's part in the choice, as `selectSeasonXIV3` takes it. */
type SelectionMorale = Readonly<{ points: (playerId: string) => number; captainOf: (teamId: string) => string | null }>;

const SPIN: ReadonlySet<string> = new Set(["OFF_SPIN", "LEG_SPIN", "SLOW_LEFT_ARM", "LEFT_ARM_WRIST"]);
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Batting and bowling on one scale, as `rankedEleven` tops up its bowling. */
const allRound = (batting: number, bowling: number) => 3 * batting + 4 * bowling;

/** A usual place up to this one is taken exactly. */
const TOP_ORDER = 4;

type Scores<P> = Readonly<{ batting: (p: P) => number; bowling: (p: P) => number; tieBreak: (a: P, b: P) => number }>;

/**
 * The eleven and its order from one squad and one set of scores: `rankedEleven`'s choice, then three rules.
 *
 * 1. A reserve keeper counts as a batter while the club has a keeper of its own to choose.
 * 2. A player who always plays and was not chosen comes in for the weakest specialist batter; with no specialist batter in
 *    the side, for the bowler who adds least, while enough bowlers stay.
 * 3. A side with no spinner takes the squad's best one for the pace bowler who adds least, while two pace bowlers stay.
 *
 * The order: each player with a usual place takes it; anyone else takes the place `orderBy` (batting, best first) gives
 * them. Equal places go to the better batter. A usual place in the top four is then taken exactly, so a number three bats
 * at three whoever is around them; two with the same place bat one after the other.
 */
export function positionedEleven<P extends Pick<Player, "playerId" | "role" | "bowlingStyle">>(
  squad: readonly P[], choose: Scores<P>, orderBy: (p: P) => number, positions: TieredSelectionPositions,
): { playerIds: string[]; keeperId: string } {
  const ownKeeper = squad.some((p) => p.role === "KEEPER" && !positions.isReserveKeeper(p.playerId));
  const view = ownKeeper ? squad.map((p) => (p.role === "KEEPER" && positions.isReserveKeeper(p.playerId) ? { ...p, role: "BATTER" as const } : p)) : squad;
  const byId = new Map(view.map((p) => [p.playerId, p]));
  const ranked = rankedEleven(view, choose.batting, choose.bowling, choose.tieBreak);
  const { keeperId } = ranked;
  const xi = ranked.playerIds.map((id) => byId.get(id)!);
  const value = (p: P) => allRound(choose.batting(p), choose.bowling(p));
  const least = (from: readonly P[], score: (p: P) => number) => [...from].sort((a, b) => score(a) - score(b) || choose.tieBreak(b, a))[0];
  const swap = (out: P | undefined, into: P) => { if (out) xi[xi.indexOf(out)] = into; };
  const free = (p: P) => p.playerId !== keeperId && !positions.alwaysPlays(p.playerId);
  for (const wanted of view.filter((p) => positions.alwaysPlays(p.playerId) && !xi.includes(p))) {
    const bowlers = xi.filter((p) => free(p) && isBowlingCapable(p));
    const batter = least(xi.filter((p) => free(p) && !isBowlingCapable(p)), choose.batting);
    swap(batter ?? (bowlers.length > SEASON_XI_V2_MINIMUM_BOWLERS ? least(bowlers, value) : undefined), wanted);
  }
  const spins = (p: P) => isBowlingCapable(p) && SPIN.has(p.bowlingStyle!);
  if (!xi.some(spins)) {
    const pace = xi.filter((p) => free(p) && isBowlingCapable(p));
    const spinner = view.filter((p) => spins(p) && p.playerId !== keeperId).sort((a, b) => choose.bowling(b) - choose.bowling(a) || choose.tieBreak(a, b))[0];
    if (spinner && pace.length > 2) swap(least(pace, value), spinner);
  }
  const byRating = [...xi].sort((a, b) => orderBy(b) - orderBy(a) || choose.tieBreak(a, b));
  const place = new Map(byRating.map((p, i) => [p.playerId, positions.positionOf(p.playerId) ?? i + 1]));
  // A stable sort: equal places keep the better batter first.
  const order = byRating.sort((a, b) => place.get(a.playerId)! - place.get(b.playerId)!).map((p) => p.playerId);
  const top = order.filter((id) => (positions.positionOf(id) ?? TOP_ORDER + 1) <= TOP_ORDER);
  const playerIds = order.filter((id) => !top.includes(id));
  let last = 0;
  for (const id of top) {
    last = Math.max(positions.positionOf(id)!, last + 1);
    playerIds.splice(last - 1, 0, id);
  }
  return { playerIds, keeperId };
}

/**
 * `LC_SEASON_XI_POSITIONS_V4`, the elevens of a world state V25 career with an abilities list: policy V3's choice (skills,
 * readiness and, with `morale`, its points) under the rules of `positionedEleven`. The club's captain leads when picked;
 * otherwise the keeper does. An eleven of exactly the players available is those players in this order, which is how the
 * suggested order for the user's own eleven is made; an order the user sets is never changed.
 */
export function selectSeasonXIV4(teamId: string, squad: readonly SeasonXIV2Candidate[], positions: TieredSelectionPositions, morale?: SelectionMorale): T20TeamSelection {
  const available = squad.filter((c) => c.condition.availability === "AVAILABLE");
  if (available.length < 11) throw new Error(`LC_SEASON_XI_V4_INSUFFICIENT_AVAILABLE_PLAYERS:${teamId}`);
  const byId = new Map(available.map((c) => [c.player.playerId, c]));
  type P = Pick<Player, "playerId" | "role" | "bowlingStyle">;
  const of = (p: P) => byId.get(p.playerId)!;
  const points = (p: P) => morale?.points(p.playerId) ?? 0;
  if (!available.some((c) => c.player.role === "KEEPER")) throw new Error(`LC_SEASON_XI_V4_NO_AVAILABLE_KEEPER:${teamId}`);
  const { playerIds, keeperId } = positionedEleven<P>(available.map((c) => c.player), {
    batting: (p) => seasonXIV2BattingScore(of(p)) + 4 * points(p),
    bowling: (p) => seasonXIV2BowlingScore(of(p)) + 3 * points(p),
    tieBreak: (a, b) => of(a).condition.fatigueBp - of(b).condition.fatigueBp || compare(a.playerId, b.playerId),
  }, (p) => seasonXIV2BattingScore(of(p)), positions);
  if (playerIds.length !== 11) throw new Error(`LC_SEASON_XI_V4_FAILED_TO_SELECT_XI:${teamId}`);
  if (playerIds.filter((id) => id !== keeperId && isBowlingCapable(byId.get(id)!.player)).length < SEASON_XI_V2_MINIMUM_BOWLERS) throw new Error(`LC_SEASON_XI_V4_INSUFFICIENT_AVAILABLE_BOWLERS:${teamId}`);
  const captain = morale?.captainOf(teamId) ?? null;
  return { teamId, playerIds, captainId: captain !== null && playerIds.includes(captain) ? captain : keeperId, keeperId };
}
