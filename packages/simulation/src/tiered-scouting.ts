import { compareCodePoints, type Player } from "@lcxxvi/contracts";
import {
  TIERED_SCOUTING_STATE_VERSION, TieredScoutingStateV1CoreSchema, TieredScoutingStateV1Schema, type ClubScouting, type ScoutingLevel,
  type ScoutingLevelBasis, type T20TierMatchCompletion, type TieredScoutingConfig, type TieredScoutingStateV1, type TieredScoutingStateV1Core,
} from "@lcxxvi/contracts/tiered";
import { TIERED_SCOUTING_CONFIG_PROPOSED_V1 } from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import { summarizeT20SkillAverages } from "./player-lifecycle.js";

/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md; owner items 54 and 58 to 61): scouted
 * estimates for the three-tier career. Pure and deterministic: the same seed, club, player, rating, level and matches
 * seen give the same range, every time.
 *
 * - A club knows its own squad exactly (item 61). Every other player, at another club or a free agent, is a range for
 *   each of the four ratings the game summarises (batting, bowling, fielding, keeping).
 * - A range always contains the true value. Its width is the club's level's base width, narrowed for each match the
 *   club has seen the player play in its tier (item 60), never below the level's floor (item 59). Where the true value
 *   sits inside the range is fixed for each (career, club, player, rating) by the career's seed, so a range narrows
 *   around the same place as knowledge grows and cannot be averaged away by reloading.
 * - Computer-run clubs decide from the middle of their own ranges, never from the true value (item 54).
 */
export const SCOUTED_RATINGS = ["batting", "bowling", "fielding", "keeping"] as const;
export type ScoutedRating = (typeof SCOUTED_RATINGS)[number];
export type RatingRange = readonly [low: number, high: number];
/** A player as a club sees them: exact (its own player) or a range for each rating. */
export type ScoutedPlayer = Readonly<{ exact: boolean; ratings: Readonly<Record<ScoutedRating, RatingRange>> }>;

const RATING_MAX = 100;

function assertScouting(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_SCOUTING_${code}`);
}

/** The four true ratings the game summarises from a player's T20 skills (whole numbers, 0 to 100). */
export function trueScoutedRatings(player: Player): Record<ScoutedRating, number> {
  const s = summarizeT20SkillAverages(player.skills.T20!);
  return { batting: s.batting, bowling: s.bowling, fielding: s.fielding, keeping: s.keeping };
}

/** A level's rule in a config. */
export function scoutingLevelRule(config: TieredScoutingConfig, level: ScoutingLevel) {
  const rule = config.levels.find((l) => l.level === level);
  assertScouting(rule, `UNKNOWN_LEVEL:${level}`);
  return rule;
}

/** The width of a range at a level after `matchesSeen` matches: base width, narrowed, never below the floor. */
export function scoutingRangeWidth(config: TieredScoutingConfig, level: ScoutingLevel, matchesSeen: number): number {
  const rule = scoutingLevelRule(config, level);
  const counted = Math.min(Math.max(0, Math.floor(matchesSeen)), config.matchesSeenCap);
  return Math.max(rule.floorWidth, rule.baseWidth - Math.floor((counted * config.narrowTenthsPerMatchSeen) / 10));
}

/**
 * The range a club sees for one rating: `width` points wide, containing `trueValue`. How far below the true value it
 * starts is a fixed fraction of the width, from the career's seed, the club, the player and the rating. A range that
 * would leave 0 to 100 is moved back inside, keeping its width (so it still contains the true value).
 */
export function scoutedRange(input: Readonly<{ baseSeed: string; teamId: string; playerId: string; rating: ScoutedRating; trueValue: number; width: number }>): RatingRange {
  const { trueValue, width } = input;
  assertScouting(Number.isInteger(trueValue) && trueValue >= 0 && trueValue <= RATING_MAX, `TRUE_VALUE:${trueValue}`);
  assertScouting(Number.isInteger(width) && width >= 1 && width <= RATING_MAX, `WIDTH:${width}`);
  const digest = sha256Hex(canonicalStateBytes(["LC_TIERED_SCOUTED_RANGE_V1", input.baseSeed, input.teamId, input.playerId, input.rating]));
  const fraction = Number.parseInt(digest.slice(0, 8), 16);
  const below = Math.floor((fraction * (width + 1)) / 0x1_0000_0000);
  let low = trueValue - below;
  if (low < 0) low = 0;
  if (low + width > RATING_MAX) low = RATING_MAX - width;
  return [low, low + width];
}

/** The matches a club has seen of each player, as a lookup. */
export function matchesSeenOf(club: ClubScouting): ReadonlyMap<string, number> {
  return new Map(club.seen);
}

/**
 * How a club sees a player: exactly when the player is in its own squad (item 61), otherwise a range for each rating at
 * the club's level and the matches it has seen of the player.
 */
export function scoutPlayerForClub(input: Readonly<{
  scouting: TieredScoutingStateV1; baseSeed: string; teamId: string; player: Player; ownSquadIds: ReadonlySet<string>; seen?: ReadonlyMap<string, number>;
}>): ScoutedPlayer {
  if (input.ownSquadIds.has(input.player.playerId)) return exactScoutedPlayer(input.player);
  const club = input.scouting.clubs.find((c) => c.teamId === input.teamId);
  assertScouting(club, `UNKNOWN_CLUB:${input.teamId}`);
  const seen = (input.seen ?? matchesSeenOf(club)).get(input.player.playerId) ?? 0;
  return scoutPlayerAtLevel({ config: input.scouting.config, level: club.level, matchesSeen: seen, baseSeed: input.baseSeed, teamId: input.teamId, player: input.player });
}

/** A club's own player, known exactly (item 61): each range is the true value alone. */
export function exactScoutedPlayer(player: Player): ScoutedPlayer {
  const truth = trueScoutedRatings(player);
  return { exact: true, ratings: { batting: [truth.batting, truth.batting], bowling: [truth.bowling, truth.bowling], fielding: [truth.fielding, truth.fielding], keeping: [truth.keeping, truth.keeping] } };
}

/** Another club's player or a free agent as a club at `level` that has seen `matchesSeen` of their matches sees them. */
export function scoutPlayerAtLevel(input: Readonly<{
  config: TieredScoutingConfig; level: ScoutingLevel; matchesSeen: number; baseSeed: string; teamId: string; player: Player;
}>): ScoutedPlayer {
  const truth = trueScoutedRatings(input.player);
  const width = scoutingRangeWidth(input.config, input.level, input.matchesSeen);
  const range = (rating: ScoutedRating) => scoutedRange({ baseSeed: input.baseSeed, teamId: input.teamId, playerId: input.player.playerId, rating, trueValue: truth[rating], width });
  return { exact: false, ratings: { batting: range("batting"), bowling: range("bowling"), fielding: range("fielding"), keeping: range("keeping") } };
}

/**
 * The role rating a club believes a player has: the game's role rating (`publicPlayerRoleRating`'s weights) on the
 * middle of each of the club's ranges. For a club's own player the ranges are exact, so this is the true role rating.
 */
export function estimatedRoleRating(role: Player["role"], scouted: ScoutedPlayer): number {
  const mid = (r: ScoutedRating) => (scouted.ratings[r][0] + scouted.ratings[r][1]) / 2;
  const batting = mid("batting"), bowling = mid("bowling"), fielding = mid("fielding"), keeping = mid("keeping");
  if (role === "BATTER") return Math.round(batting * 0.8 + fielding * 0.2);
  if (role === "BOWLER") return Math.round(bowling * 0.8 + fielding * 0.2);
  if (role === "ALLROUNDER") {
    const hi = Math.max(batting, bowling);
    const lo = Math.min(batting, bowling);
    return Math.round(hi * 0.65 + lo * 0.25 + fielding * 0.1);
  }
  return Math.round(batting * 0.55 + keeping * 0.35 + fielding * 0.1);
}

/**
 * The level a computer-run club buys at a pre-season (item 58, the same rules as the user): the dearest level whose
 * fee is at most the config's share of its cash then. BASIC costs nothing, so a club with no cash keeps BASIC.
 */
export function computerScoutingLevel(config: TieredScoutingConfig, cashK: number): ScoutingLevel {
  let chosen: ScoutingLevel = config.levels[0].level;
  for (const rule of config.levels) if (rule.feeK * 100 <= cashK * config.computerFeeShareOfCashPercent) chosen = rule.level;
  return chosen;
}

/** The level the user's club buys: its standing setting if the cash covers the fee, otherwise the dearest level it can pay for. */
export function userScoutingLevel(config: TieredScoutingConfig, setting: ScoutingLevel, cashK: number): ScoutingLevel {
  let chosen: ScoutingLevel = config.levels[0].level;
  for (const rule of config.levels) {
    if (rule.feeK <= cashK) chosen = rule.level;
    if (rule.level === setting) break;
  }
  return chosen;
}

/**
 * The matches each club saw of each player in a finished season (item 60): every tier fixture is seen by the eight
 * clubs of its tier, so each player in either eleven counts one match for each of those clubs.
 */
export function matchesSeenInSeason(
  tiers: readonly (readonly string[])[], tierCompletions: readonly (readonly Pick<T20TierMatchCompletion, "selectedTeams">[])[],
): Map<string, Map<string, number>> {
  const byClub = new Map<string, Map<string, number>>();
  tiers.forEach((teamIds, i) => {
    const counts = new Map<string, number>();
    for (const c of tierCompletions[i] ?? []) for (const team of c.selectedTeams) for (const id of team.playerIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const teamId of teamIds) byClub.set(teamId, counts);
  });
  return byClub;
}

export function sealTieredScoutingState(core: TieredScoutingStateV1Core): TieredScoutingStateV1 {
  const parsed = TieredScoutingStateV1CoreSchema.parse(core);
  return TieredScoutingStateV1Schema.parse({ ...parsed, scoutingSha256: sha256Hex(canonicalStateBytes(parsed)) });
}

/** A new scouting state: every club at the cheapest level, nothing seen. Used for a new career and the V10 migration. */
export function createInitialTieredScoutingState(input: Readonly<{
  teamIds: readonly string[]; seasonNumber: number; basis: Extract<ScoutingLevelBasis, "CAREER_START" | "MIGRATION">; config?: TieredScoutingConfig;
}>): TieredScoutingStateV1 {
  const config = input.config ?? TIERED_SCOUTING_CONFIG_PROPOSED_V1;
  const basic = config.levels[0];
  return sealTieredScoutingState({
    scoutingVersion: TIERED_SCOUTING_STATE_VERSION, config, seasonNumber: input.seasonNumber, userLevelSetting: basic.level,
    clubs: [...input.teamIds].sort(compareCodePoints).map((teamId) => ({ teamId, level: basic.level, feeK: basic.feeK, basis: input.basis, seen: [] })),
  });
}

/** The knowledge after a finished season: each club's matches seen, plus the season's, counted to the cap. */
export function addMatchesSeen(scouting: TieredScoutingStateV1, season: ReturnType<typeof matchesSeenInSeason>): Map<string, Map<string, number>> {
  const cap = scouting.config.matchesSeenCap;
  const out = new Map<string, Map<string, number>>();
  for (const club of scouting.clubs) {
    const seen = new Map(club.seen);
    for (const [playerId, n] of season.get(club.teamId) ?? []) seen.set(playerId, Math.min(cap, (seen.get(playerId) ?? 0) + n));
    out.set(club.teamId, seen);
  }
  return out;
}

export type ClubScoutingPurchase = Readonly<{ teamId: string; level: ScoutingLevel; feeK: number; basis: Extract<ScoutingLevelBasis, "USER_SETTING" | "COMPUTER_POLICY"> }>;

/**
 * The next season's scouting state: the levels bought at this pre-season and the knowledge after the finished season,
 * kept only for players still in the game (active at a club or a free agent), so the state does not grow with retired
 * players.
 */
export function nextTieredScoutingState(input: Readonly<{
  scouting: TieredScoutingStateV1; seasonNumber: number; purchases: readonly ClubScoutingPurchase[]; seen: ReadonlyMap<string, ReadonlyMap<string, number>>;
  livePlayerIds: ReadonlySet<string>;
}>): TieredScoutingStateV1 {
  const bought = new Map(input.purchases.map((p) => [p.teamId, p]));
  return sealTieredScoutingState({
    scoutingVersion: TIERED_SCOUTING_STATE_VERSION, config: input.scouting.config, seasonNumber: input.seasonNumber, userLevelSetting: input.scouting.userLevelSetting,
    clubs: input.scouting.clubs.map((club) => {
      const p = bought.get(club.teamId);
      assertScouting(p, `NO_PURCHASE:${club.teamId}`);
      const seen = [...(input.seen.get(club.teamId) ?? new Map<string, number>())].filter(([id]) => input.livePlayerIds.has(id)).sort(([a], [b]) => compareCodePoints(a, b));
      return { teamId: club.teamId, level: p.level, feeK: p.feeK, basis: p.basis, seen };
    }),
  });
}

/** The user's standing scouting order changed (applied at the next pre-season). */
export function withUserScoutingSetting(scouting: TieredScoutingStateV1, level: ScoutingLevel): TieredScoutingStateV1 {
  scoutingLevelRule(scouting.config, level);
  const { scoutingSha256: _h, ...core } = scouting;
  void _h;
  return sealTieredScoutingState({ ...core, userLevelSetting: level });
}

/**
 * Checks a scouting state against the career it belongs to: its hash, the config in force, the season, one entry per
 * club in team id order, each fee the level's fee and equal to the season's scouting fees in the cash ledger, and the
 * knowledge sorted, unique and within the cap.
 */
export function validateTieredScoutingState(raw: unknown, input: Readonly<{
  seasonNumber: number; teamIds: readonly string[]; seasonFeesK: ReadonlyMap<string, number>; config?: TieredScoutingConfig;
}>): TieredScoutingStateV1 {
  const parsed = TieredScoutingStateV1Schema.parse(raw);
  const { scoutingSha256, ...core } = parsed;
  assertScouting(sha256Hex(canonicalStateBytes(TieredScoutingStateV1CoreSchema.parse(core))) === scoutingSha256, "HASH_MISMATCH");
  const config = input.config ?? TIERED_SCOUTING_CONFIG_PROPOSED_V1;
  assertScouting(JSON.stringify(parsed.config) === JSON.stringify(config), "CONFIG_CHANGED");
  assertScouting(parsed.seasonNumber === input.seasonNumber, "SEASON");
  assertScouting(parsed.clubs.map((c) => c.teamId).join() === [...input.teamIds].sort(compareCodePoints).join(), "CLUBS");
  for (const club of parsed.clubs) {
    assertScouting(club.feeK === scoutingLevelRule(config, club.level).feeK, `FEE:${club.teamId}`);
    assertScouting(club.feeK === (input.seasonFeesK.get(club.teamId) ?? 0), `FEE_NOT_IN_CASH_LEDGER:${club.teamId}`);
    club.seen.forEach(([id, n], i) => {
      assertScouting(n <= config.matchesSeenCap, `SEEN_CAP:${club.teamId}:${id}`);
      if (i > 0) assertScouting(compareCodePoints(club.seen[i - 1]![0], id) < 0, `SEEN_ORDER:${club.teamId}`);
    });
  }
  return parsed;
}
