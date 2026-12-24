import { compareCodePoints, type Player } from "@lcxxvi/contracts";
import {
  TIERED_SCOUTING_STATE_VERSION, TieredScoutingStateV1CoreSchema, TieredScoutingStateV1Schema, type ClubScouting, type ScoutingKnowledgeEntry, type ScoutingLevel,
  type ScoutingLevelBasis, type T20TierMatchCompletion, type T20TierMatchCompletionV3, type TieredScoutingConfig, type TieredScoutingStateV1, type TieredScoutingStateV1Core,
  TIERED_SCOUTING_STATE_V2_VERSION, TieredScoutingStateV2CoreSchema, TieredScoutingStateV2Schema, type ClubScoutingV2, type ScoutingTarget,
  type TieredScoutingConfigV2, type TieredScoutingStateV2, type TieredScoutingStateV2Core,
} from "@lcxxvi/contracts/tiered";
import { TIERED_SCOUTING_CONFIG_V1 } from "@lcxxvi/data/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import { summarizeT20SkillAverages } from "./player-lifecycle.js";

/**
 * Plan step 7, stage 7A (docs/pavilion/step7/STAGE7A_SCOUTED_ESTIMATES.md; owner items 54 and 58 to 65): scouted
 * estimates for the three-tier career. Pure and deterministic: the same career gives the same ranges, every time.
 *
 * - A club knows its own squad exactly (item 61). Every other player, at another club or a free agent, is a range for
 *   each of the four ratings the game summarises (batting, bowling, fielding, keeping).
 * - A range always contains the true value. Its width target is the club's level's base width, narrowed for each match
 *   the club has seen the player play in its tier (item 60), never below the level's floor (items 59 and 63).
 * - Ranges are stored in the scouting state, one per club, player and rating, and change only at a season rollover
 *   (item 64). A range that still holds the true value and is no wider than the target is kept. One wider than the
 *   target is narrowed: the new range is drawn at random (seeded by the career, the season, the club and the player)
 *   inside the old one, among the placements that still hold the true value, so the old range tells nothing the new
 *   one does not. A player the club has no range for, or whose true value has moved outside it (a season's
 *   development), gets a fresh range drawn the same way inside 0 to 100.
 * - Computer-run clubs decide from the middle of their own ranges, never from the true value (item 54).
 */
export const SCOUTED_RATINGS = ["batting", "bowling", "fielding", "keeping"] as const;
export type ScoutedRating = (typeof SCOUTED_RATINGS)[number];
export type RatingRange = readonly [low: number, high: number];
/** A player as a club sees them: exact (its own player) or a range for each rating. */
export type ScoutedPlayer = Readonly<{ exact: boolean; ratings: Readonly<Record<ScoutedRating, RatingRange>> }>;

/** Stage 7D: the scouting rules in force, V1 (stage 7A) or V2 (targeted scouting, items 93 to 96). */
export type ScoutingRules = TieredScoutingConfig | TieredScoutingConfigV2;
/** Stage 7D: a scouting state, V1 (world states V11 and V12) or V2 with targets (world state V13). */
export type TieredScoutingState = TieredScoutingStateV1 | TieredScoutingStateV2;
/** Stage 7D: a target as the rollover applies it: the rounds it was assigned for and the level it was bought at. */
export type AppliedTarget = Readonly<{ rounds: number; level: ScoutingLevel }>;

const RATING_MAX = 100;
const RANGE_DRAW_VERSION = "LC_TIERED_SCOUTED_RANGE_DRAW_V1";

function assertScouting(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_SCOUTING_${code}`);
}

/** The four true ratings the game summarises from a player's T20 skills (whole numbers, 0 to 100). */
export function trueScoutedRatings(player: Player): Record<ScoutedRating, number> {
  const s = summarizeT20SkillAverages(player.skills.T20!);
  return { batting: s.batting, bowling: s.bowling, fielding: s.fielding, keeping: s.keeping };
}

/** A level's rule in a config. */
export function scoutingLevelRule(config: ScoutingRules, level: ScoutingLevel) {
  const rule = config.levels.find((l) => l.level === level);
  assertScouting(rule, `UNKNOWN_LEVEL:${level}`);
  return rule;
}

/** The target width of a range at a level after `matchesSeen` matches: base width, narrowed, never below the floor. */
export function scoutingRangeWidth(config: ScoutingRules, level: ScoutingLevel, matchesSeen: number): number {
  const rule = scoutingLevelRule(config, level);
  const counted = Math.min(Math.max(0, Math.floor(matchesSeen)), config.matchesSeenCap);
  return Math.max(rule.floorWidth, rule.baseWidth - Math.floor((counted * config.narrowTenthsPerMatchSeen) / 10));
}

/** Four seeded draws in [0, 2^32) for one club's view of one player at one season, one for each rating. */
function rangeDraws(baseSeed: string, seasonNumber: number, teamId: string, playerId: string): readonly number[] {
  const digest = sha256Hex(canonicalStateBytes([RANGE_DRAW_VERSION, baseSeed, seasonNumber, teamId, playerId]));
  return [0, 1, 2, 3].map((i) => Number.parseInt(digest.slice(i * 8, i * 8 + 8), 16));
}

/**
 * Item 64: the range for one rating, given the previous range (or none), the true value, the target width and one
 * seeded draw in [0, 2^32).
 *
 * - The previous range holds the true value and is no wider than the target: it is kept.
 * - The previous range holds the true value and is wider: the new range, `width` wide, is placed inside it, at a low
 *   drawn evenly among the lows that keep the true value inside. The result is inside the old range and holds the
 *   true value, so the intersection of every range so far is the current one.
 * - Otherwise (no previous range, or the true value has moved outside it): a fresh range, `width` wide, inside 0 to
 *   100, at a low drawn evenly among those that hold the true value.
 */
export function placeScoutedRange(previous: RatingRange | null, trueValue: number, width: number, draw: number): RatingRange {
  assertScouting(Number.isInteger(trueValue) && trueValue >= 0 && trueValue <= RATING_MAX, `TRUE_VALUE:${trueValue}`);
  assertScouting(Number.isInteger(width) && width >= 1 && width <= RATING_MAX, `WIDTH:${width}`);
  assertScouting(Number.isInteger(draw) && draw >= 0 && draw < 0x1_0000_0000, `DRAW:${draw}`);
  const holds = previous !== null && previous[0] <= trueValue && trueValue <= previous[1];
  if (holds && previous[1] - previous[0] <= width) return previous;
  const [outerLow, outerHigh] = holds ? previous : [0, RATING_MAX];
  const lowMin = Math.max(outerLow, trueValue - width);
  const lowMax = Math.min(outerHigh - width, trueValue);
  assertScouting(lowMin <= lowMax, `NO_PLACEMENT:${trueValue}:${width}`);
  const low = lowMin + Math.floor((draw * (lowMax - lowMin + 1)) / 0x1_0000_0000);
  return [low, low + width];
}

/** Stage 7D: a level's target rule (slots and floor) in config V2. */
export function scoutingTargetRule(config: TieredScoutingConfigV2, level: ScoutingLevel) {
  const rule = config.targets.find((t) => t.level === level);
  assertScouting(rule, `UNKNOWN_LEVEL:${level}`);
  return rule;
}

/**
 * Stage 7D (item 94): the width a target takes a range to at the rollover. `base` is the narrower of the range's width
 * and the width the club's level and matches seen give; the target takes it down by its points a round for each round
 * it was assigned, to the floor of the level it was bought at, and never widens it.
 */
export function targetedRangeWidth(config: TieredScoutingConfigV2, target: AppliedTarget, base: number): number {
  return Math.min(base, Math.max(scoutingTargetRule(config, target.level).floorWidth, base - target.rounds * config.targetNarrowPointsPerRound));
}

/** The ranges of a knowledge entry, by rating. */
export function rangesOfEntry(entry: ScoutingKnowledgeEntry): Record<ScoutedRating, RatingRange> {
  return { batting: [entry[2], entry[3]], bowling: [entry[4], entry[5]], fielding: [entry[6], entry[7]], keeping: [entry[8], entry[9]] };
}

/** Another club's player or a free agent as a knowledge entry says the club sees them. */
export function scoutedFromEntry(entry: ScoutingKnowledgeEntry): ScoutedPlayer {
  return { exact: false, ratings: rangesOfEntry(entry) };
}

/**
 * One club's knowledge of one player for a season: the matches seen (the earlier count plus the season's, to the cap)
 * and each rating's range placed from the earlier range (item 64) at the width the club's level and those matches give.
 */
export function nextKnowledgeEntry(input: Readonly<{
  config: ScoutingRules; baseSeed: string; seasonNumber: number; teamId: string; level: ScoutingLevel;
  previous: ScoutingKnowledgeEntry | null; seenAdded: number; player: Player;
  /** Stage 7D: the club targeted the player in the season just finished (config V2 only). */
  target?: AppliedTarget | null;
}>): ScoutingKnowledgeEntry {
  const seen = Math.min(input.config.matchesSeenCap, (input.previous?.[1] ?? 0) + input.seenAdded);
  const width = scoutingRangeWidth(input.config, input.level, seen);
  const truth = trueScoutedRatings(input.player);
  const before = input.previous ? rangesOfEntry(input.previous) : null;
  const draws = rangeDraws(input.baseSeed, input.seasonNumber, input.teamId, input.player.playerId);
  const target = input.target ?? null;
  assertScouting(target === null || input.config.configVersion === "LC_TIERED_SCOUTING_CONFIG_V2", "TARGET_NEEDS_CONFIG_V2");
  const r = SCOUTED_RATINGS.map((rating, i) => {
    const old = before ? before[rating] : null;
    // Stage 7D (items 94 and 96): a target narrows a range that still holds the true value, drawn inside it (item 64);
    // a range the true value has left is fresh at the level's width, targeted or not.
    const holds = old !== null && old[0] <= truth[rating] && truth[rating] <= old[1];
    const w = target && holds ? targetedRangeWidth(input.config as TieredScoutingConfigV2, target, Math.min(old[1] - old[0], width)) : width;
    return placeScoutedRange(old, truth[rating], w, draws[i]!);
  });
  return [input.player.playerId, seen, r[0]![0], r[0]![1], r[1]![0], r[1]![1], r[2]![0], r[2]![1], r[3]![0], r[3]![1]];
}

/** A club's knowledge, by player id. */
export function knowledgeOf(club: ClubScouting): ReadonlyMap<string, ScoutingKnowledgeEntry> {
  return new Map(club.known.map((e) => [e[0], e]));
}

/** A club's own player, known exactly (item 61): each range is the true value alone. */
export function exactScoutedPlayer(player: Player): ScoutedPlayer {
  const truth = trueScoutedRatings(player);
  return { exact: true, ratings: { batting: [truth.batting, truth.batting], bowling: [truth.bowling, truth.bowling], fielding: [truth.fielding, truth.fielding], keeping: [truth.keeping, truth.keeping] } };
}

/**
 * How a club sees a player: exactly when the player is in its own squad (item 61), otherwise its stored ranges; null
 * for a player it holds no knowledge of (one who joined the game after the season opened).
 */
export function scoutPlayerForClub(input: Readonly<{
  player: Player; ownSquadIds: ReadonlySet<string>; knowledge: ReadonlyMap<string, ScoutingKnowledgeEntry>;
}>): ScoutedPlayer | null {
  if (input.ownSquadIds.has(input.player.playerId)) return exactScoutedPlayer(input.player);
  const entry = input.knowledge.get(input.player.playerId);
  return entry ? scoutedFromEntry(entry) : null;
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
 * The level a computer-run club buys at a pre-season (items 58 and 63, the same rules as the user): the dearest level
 * whose fee is at most the config's share of its cash then. BASIC costs nothing, so a club with no cash keeps BASIC.
 */
export function computerScoutingLevel(config: ScoutingRules, cashK: number): ScoutingLevel {
  let chosen: ScoutingLevel = config.levels[0].level;
  for (const rule of config.levels) if (rule.feeK * 100 <= cashK * config.computerFeeShareOfCashPercent) chosen = rule.level;
  return chosen;
}

/** The level the user's club buys: its standing setting if the cash covers the fee, otherwise the dearest level it can pay for. */
export function userScoutingLevel(config: ScoutingRules, setting: ScoutingLevel, cashK: number): ScoutingLevel {
  let chosen: ScoutingLevel = config.levels[0].level;
  for (const rule of config.levels) {
    if (rule.feeK <= cashK) chosen = rule.level;
    if (rule.level === setting) break;
  }
  return chosen;
}

/**
 * The matches each club saw of each player in a finished season (item 60): every tier fixture is seen by the eight
 * clubs of its tier, so each player in either eleven counts one match for each of those clubs. Stage 9B: nobody is seen
 * at a wash-out, which has no elevens.
 */
export function matchesSeenInSeason(
  tiers: readonly (readonly string[])[], tierCompletions: readonly (readonly (Pick<T20TierMatchCompletion, "selectedTeams"> | Pick<T20TierMatchCompletionV3, "outcome">)[])[],
): Map<string, Map<string, number>> {
  const byClub = new Map<string, Map<string, number>>();
  tiers.forEach((teamIds, i) => {
    const counts = new Map<string, number>();
    for (const c of tierCompletions[i] ?? []) if ("selectedTeams" in c) for (const team of c.selectedTeams) for (const id of team.playerIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const teamId of teamIds) byClub.set(teamId, counts);
  });
  return byClub;
}

export function sealTieredScoutingState(core: TieredScoutingStateV1Core): TieredScoutingStateV1;
export function sealTieredScoutingState(core: TieredScoutingStateV2Core): TieredScoutingStateV2;
export function sealTieredScoutingState(core: TieredScoutingStateV1Core | TieredScoutingStateV2Core): TieredScoutingState;
export function sealTieredScoutingState(core: TieredScoutingStateV1Core | TieredScoutingStateV2Core): TieredScoutingState {
  if (core.scoutingVersion === TIERED_SCOUTING_STATE_V2_VERSION) {
    const v2 = TieredScoutingStateV2CoreSchema.parse(core);
    return TieredScoutingStateV2Schema.parse({ ...v2, scoutingSha256: sha256Hex(canonicalStateBytes(v2)) });
  }
  const parsed = TieredScoutingStateV1CoreSchema.parse(core);
  return TieredScoutingStateV1Schema.parse({ ...parsed, scoutingSha256: sha256Hex(canonicalStateBytes(parsed)) });
}

/** Stage 7D: whether a scouting state holds targets (state V2, world state V13). */
export const scoutingHasTargets = (scouting: TieredScoutingState): scouting is TieredScoutingStateV2 => scouting.scoutingVersion === TIERED_SCOUTING_STATE_V2_VERSION;

/**
 * Stage 7D: a scouting state V1 as state V2, for the one-way upgrade of a world state V12 career: every club's level,
 * fee, basis and ranges kept as they are, no targets yet, on config V2 (config V1's numbers unchanged).
 */
export function scoutingStateV2Of(scouting: TieredScoutingStateV1, config: TieredScoutingConfigV2): TieredScoutingStateV2 {
  const { scoutingSha256: _h, scoutingVersion: _v, config: old, ...core } = TieredScoutingStateV1Schema.parse(scouting);
  void _h; void _v;
  const { configVersion: _a, ...oldRules } = old;
  const { configVersion: _b, targetFeeK: _c, targetNarrowPointsPerRound: _d, targets: _e, ...newRules } = config;
  void _a; void _b; void _c; void _d; void _e;
  assertScouting(JSON.stringify(oldRules) === JSON.stringify(newRules), "CONFIG_V2_CHANGES_V1_RULES");
  return sealTieredScoutingState({ ...core, scoutingVersion: TIERED_SCOUTING_STATE_V2_VERSION, config, clubs: core.clubs.map((c) => ({ ...c, targets: [] })) });
}

const byPlayerId = (players: readonly Player[]) => [...players].sort((a, b) => compareCodePoints(a.playerId, b.playerId));

/**
 * A new scouting state: every club at the cheapest level, nothing seen, and a fresh range at that level's base width
 * for every player in the game. Used for a new career and the V10 migration.
 */
export function createInitialTieredScoutingState(input: Readonly<{
  teamIds: readonly string[]; seasonNumber: number; basis: Extract<ScoutingLevelBasis, "CAREER_START" | "MIGRATION">; baseSeed: string;
  players: readonly Player[]; config?: TieredScoutingConfig;
}>): TieredScoutingStateV1;
export function createInitialTieredScoutingState(input: Readonly<{
  teamIds: readonly string[]; seasonNumber: number; basis: Extract<ScoutingLevelBasis, "CAREER_START" | "MIGRATION">; baseSeed: string;
  players: readonly Player[]; config: TieredScoutingConfigV2;
}>): TieredScoutingStateV2;
export function createInitialTieredScoutingState(input: Readonly<{
  teamIds: readonly string[]; seasonNumber: number; basis: Extract<ScoutingLevelBasis, "CAREER_START" | "MIGRATION">; baseSeed: string;
  players: readonly Player[]; config?: ScoutingRules;
}>): TieredScoutingState;
export function createInitialTieredScoutingState(input: Readonly<{
  teamIds: readonly string[]; seasonNumber: number; basis: Extract<ScoutingLevelBasis, "CAREER_START" | "MIGRATION">; baseSeed: string;
  players: readonly Player[]; config?: ScoutingRules;
}>): TieredScoutingState {
  const config = input.config ?? TIERED_SCOUTING_CONFIG_V1;
  const basic = config.levels[0];
  const players = byPlayerId(input.players);
  // Stage 7D: on config V2 the state is V2, and every club starts with no targets.
  const v2 = config.configVersion === "LC_TIERED_SCOUTING_CONFIG_V2";
  return sealTieredScoutingState({
    scoutingVersion: v2 ? TIERED_SCOUTING_STATE_V2_VERSION : TIERED_SCOUTING_STATE_VERSION, config, seasonNumber: input.seasonNumber, userLevelSetting: basic.level,
    clubs: [...input.teamIds].sort(compareCodePoints).map((teamId) => ({
      teamId, level: basic.level, feeK: basic.feeK, basis: input.basis,
      known: players.map((player) => nextKnowledgeEntry({
        config, baseSeed: input.baseSeed, seasonNumber: input.seasonNumber, teamId, level: basic.level, previous: null, seenAdded: 0, player,
      })),
      ...(v2 ? { targets: [] } : {}),
    })),
  } as TieredScoutingStateV1Core | TieredScoutingStateV2Core);
}

export type ClubScoutingPurchase = Readonly<{
  teamId: string; level: ScoutingLevel; feeK: number; basis: Extract<ScoutingLevelBasis, "USER_SETTING" | "COMPUTER_POLICY">;
  /** Stage 7D: the club's cash when it bought its level, the base of the computer's 10% rule for level and targets (item 93). */
  cashBeforeK: number;
}>;

/**
 * The knowledge each club will hold for the new season, one player at a time: from its knowledge of the season just
 * finished, the matches it saw then and the level it bought at this pre-season. The rollover's free-agent signings and
 * the next scouting state both read it, so a club signs on exactly the ranges it then holds. Results are kept, so each
 * (club, player) is placed once.
 */
export type ScoutingKnowledgeMaker = (teamId: string, player: Player) => ScoutingKnowledgeEntry;

export function createScoutingKnowledgeMaker(input: Readonly<{
  scouting: TieredScoutingState; baseSeed: string; seasonNumber: number; levels: ReadonlyMap<string, ScoutingLevel>;
  seasonSeen: ReadonlyMap<string, ReadonlyMap<string, number>>;
}>): ScoutingKnowledgeMaker {
  const prior = new Map(input.scouting.clubs.map((c) => [c.teamId, knowledgeOf(c)]));
  // Stage 7D (items 94 and 96): the targets of the season just finished are applied now, at the level they were bought at.
  const targets = new Map<string, AppliedTarget>();
  if (scoutingHasTargets(input.scouting)) for (const c of input.scouting.clubs) for (const [playerId, rounds] of c.targets) targets.set(`${c.teamId}\u0000${playerId}`, { rounds, level: c.level });
  const made = new Map<string, ScoutingKnowledgeEntry>();
  return (teamId, player) => {
    const key = `${teamId}\u0000${player.playerId}`;
    let entry = made.get(key);
    if (entry === undefined) {
      const level = input.levels.get(teamId);
      const knowledge = prior.get(teamId);
      assertScouting(level !== undefined && knowledge !== undefined, `UNKNOWN_CLUB:${teamId}`);
      entry = nextKnowledgeEntry({
        config: input.scouting.config, baseSeed: input.baseSeed, seasonNumber: input.seasonNumber, teamId, level,
        previous: knowledge.get(player.playerId) ?? null, seenAdded: input.seasonSeen.get(teamId)?.get(player.playerId) ?? 0, player,
        target: targets.get(key) ?? null,
      });
      made.set(key, entry);
    }
    return entry;
  };
}

/**
 * The next season's scouting state: the levels bought at this pre-season and each club's knowledge of every player
 * then in the game (at a club or a free agent), placed by `knowledge`. Players who have left the game are dropped, so
 * the state does not grow with retired players.
 */
export function nextTieredScoutingState(input: Readonly<{
  scouting: TieredScoutingState; seasonNumber: number; purchases: readonly ClubScoutingPurchase[]; knowledge: ScoutingKnowledgeMaker;
  players: readonly Player[];
  /** Stage 7D, state V2: the targets each club bought for the new season (none for a club not listed). */
  targets?: ReadonlyMap<string, readonly ScoutingTarget[]>;
}>): TieredScoutingState {
  const bought = new Map(input.purchases.map((p) => [p.teamId, p]));
  const players = byPlayerId(input.players);
  const v2 = scoutingHasTargets(input.scouting);
  return sealTieredScoutingState({
    scoutingVersion: input.scouting.scoutingVersion, config: input.scouting.config, seasonNumber: input.seasonNumber, userLevelSetting: input.scouting.userLevelSetting,
    clubs: input.scouting.clubs.map((club) => {
      const p = bought.get(club.teamId);
      assertScouting(p, `NO_PURCHASE:${club.teamId}`);
      return {
        teamId: club.teamId, level: p.level, feeK: p.feeK, basis: p.basis, known: players.map((player) => input.knowledge(club.teamId, player)),
        ...(v2 ? { targets: (input.targets?.get(club.teamId) ?? []).map((t) => [t[0], t[1]] as ScoutingTarget) } : {}),
      };
    }),
  } as TieredScoutingStateV1Core | TieredScoutingStateV2Core);
}

/**
 * Stage 7D (item 93, the computer's 10% rule covering level and targets): how many targets a computer-run club buys:
 * as many as its level's slots allow while its level fee and the targets together stay within the config's share of
 * its cash when it bought its level, and the targets stay within its cash now (a balance never goes below 0).
 */
export function computerScoutingTargetCount(config: TieredScoutingConfigV2, purchase: Pick<ClubScoutingPurchase, "level" | "feeK" | "cashBeforeK">, cashNowK: number): number {
  const fee = config.targetFeeK;
  const slots = scoutingTargetRule(config, purchase.level).slots;
  if (fee === 0) return slots;
  const byShare = Math.floor((purchase.cashBeforeK * config.computerFeeShareOfCashPercent - purchase.feeK * 100) / (fee * 100));
  return Math.max(0, Math.min(slots, byShare, Math.floor(cashNowK / fee)));
}

/**
 * Stage 7D (items 93 and 95): the players a computer-run club targets, by what it believes (the role rating on the middle
 * of its own ranges for the new season), never their true ratings: anyone outside its own squad whose widest range is
 * still wider than its target floor, the highest believed first, ties by player id.
 */
export function chooseComputerTargets(input: Readonly<{
  config: TieredScoutingConfigV2; level: ScoutingLevel; count: number; ownSquadIds: ReadonlySet<string>;
  candidates: readonly Player[]; entryOf: (player: Player) => ScoutingKnowledgeEntry;
}>): string[] {
  if (input.count <= 0) return [];
  const floor = scoutingTargetRule(input.config, input.level).floorWidth;
  return input.candidates
    .filter((p) => !input.ownSquadIds.has(p.playerId))
    .map((p) => {
      const scouted = scoutedFromEntry(input.entryOf(p));
      return { id: p.playerId, believed: estimatedRoleRating(p.role, scouted), widest: Math.max(...SCOUTED_RATINGS.map((r) => scouted.ratings[r][1] - scouted.ratings[r][0])) };
    })
    .filter((c) => c.widest > floor)
    .sort((a, b) => b.believed - a.believed || compareCodePoints(a.id, b.id))
    .slice(0, input.count)
    .map((c) => c.id);
}

/** Stage 7D: a club's targets added to a scouting state V2 (the user's, bought at a season opening). */
export function withClubScoutingTargets(scouting: TieredScoutingStateV2, teamId: string, added: readonly ScoutingTarget[]): TieredScoutingStateV2 {
  const { scoutingSha256: _h, ...core } = scouting;
  void _h;
  return sealTieredScoutingState({ ...core, clubs: core.clubs.map((c) => (c.teamId === teamId ? { ...c, targets: [...c.targets, ...added] } : c)) });
}

/** The user's standing scouting order changed (applied at the next pre-season). */
export function withUserScoutingSetting<S extends TieredScoutingState>(scouting: S, level: ScoutingLevel): S {
  scoutingLevelRule(scouting.config, level);
  const { scoutingSha256: _h, ...core } = scouting;
  void _h;
  return sealTieredScoutingState({ ...core, userLevelSetting: level } as TieredScoutingStateV1Core | TieredScoutingStateV2Core) as S;
}

/**
 * Checks a scouting state against the career it belongs to: its hash, the config in force, the season, one entry per
 * club in team id order, each fee the level's fee and equal to the season's scouting fees in the cash ledger, and each
 * club's knowledge: exactly one entry for every player in the game, by player id, matches seen within the cap, and
 * every range inside 0 to 100, holding the player's true rating and no wider than the club's level and matches seen
 * allow. Stage 7D: a state V2 also has each club's targets checked and the fees of its targets counted with its level's.
 */
export function validateTieredScoutingState(raw: unknown, input: Readonly<{
  seasonNumber: number; teamIds: readonly string[]; seasonFeesK: ReadonlyMap<string, number>; players: readonly Player[]; config?: ScoutingRules;
  /** Stage 7D, state V2: each club's own squad and the rounds of the season, for its targets (items 94 and 95). */
  targeting?: Readonly<{ ownSquads: ReadonlyMap<string, ReadonlySet<string>>; seasonRounds: number }>;
}>): TieredScoutingState {
  const v2 = (raw as { scoutingVersion?: unknown } | null)?.scoutingVersion === TIERED_SCOUTING_STATE_V2_VERSION;
  const parsed: TieredScoutingState = v2 ? TieredScoutingStateV2Schema.parse(raw) : TieredScoutingStateV1Schema.parse(raw);
  const { scoutingSha256, ...core } = parsed;
  assertScouting(sha256Hex(canonicalStateBytes((v2 ? TieredScoutingStateV2CoreSchema : TieredScoutingStateV1CoreSchema).parse(core))) === scoutingSha256, "HASH_MISMATCH");
  const config = input.config ?? TIERED_SCOUTING_CONFIG_V1;
  assertScouting(JSON.stringify(parsed.config) === JSON.stringify(config), "CONFIG_CHANGED");
  assertScouting(v2 === (input.targeting !== undefined), "TARGETING_NEEDS_STATE_V2");
  assertScouting(parsed.seasonNumber === input.seasonNumber, "SEASON");
  assertScouting(parsed.clubs.map((c) => c.teamId).join() === [...input.teamIds].sort(compareCodePoints).join(), "CLUBS");
  const players = byPlayerId(input.players);
  const truths = players.map(trueScoutedRatings);
  const live = new Set(players.map((p) => p.playerId));
  // Stage 7D: on state V2 no range is narrower than the narrowest any rule gives (the lowest target floor). State V1 is
  // checked exactly as before.
  const narrowest = v2 ? Math.min(...(config as TieredScoutingConfigV2).targets.map((t) => t.floorWidth)) : 0;
  for (const club of parsed.clubs) {
    const levelFeeK = scoutingLevelRule(config, club.level).feeK;
    assertScouting(club.feeK === levelFeeK, `FEE:${club.teamId}`);
    let targetFeesK = 0;
    if (v2) {
      // Stage 7D (items 93 to 95): no more targets than the level's slots, each a player in the game outside the club's
      // own squad, once, for the season's rounds, each paid for in the cash ledger with the level.
      const rules = config as TieredScoutingConfigV2;
      const targets = (club as ClubScoutingV2).targets;
      const own = input.targeting!.ownSquads.get(club.teamId) ?? new Set<string>();
      assertScouting(targets.length <= scoutingTargetRule(rules, club.level).slots, `TARGET_SLOTS:${club.teamId}`);
      assertScouting(new Set(targets.map((t) => t[0])).size === targets.length, `TARGET_TWICE:${club.teamId}`);
      for (const [playerId, rounds] of targets) {
        assertScouting(live.has(playerId) && !own.has(playerId) && rounds === input.targeting!.seasonRounds, `TARGET:${club.teamId}:${playerId}`);
      }
      targetFeesK = targets.length * rules.targetFeeK;
    }
    assertScouting(levelFeeK + targetFeesK === (input.seasonFeesK.get(club.teamId) ?? 0), `FEE_NOT_IN_CASH_LEDGER:${club.teamId}`);
    assertScouting(club.known.length === players.length, `KNOWN_PLAYERS:${club.teamId}`);
    club.known.forEach((entry, i) => {
      const truth = truths[i]!;
      assertScouting(entry[0] === players[i]!.playerId, `KNOWN_PLAYERS:${club.teamId}:${entry[0]}`);
      assertScouting(entry[1] <= config.matchesSeenCap, `SEEN_CAP:${club.teamId}:${entry[0]}`);
      const width = scoutingRangeWidth(config, club.level, entry[1]);
      const ranges = rangesOfEntry(entry);
      for (const rating of SCOUTED_RATINGS) {
        const [low, high] = ranges[rating];
        assertScouting(low <= truth[rating] && truth[rating] <= high && high - low <= width && high - low >= narrowest, `RANGE:${club.teamId}:${entry[0]}:${rating}`);
      }
    });
  }
  return parsed;
}
