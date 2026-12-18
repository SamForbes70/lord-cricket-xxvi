import {
  TIERED_BOND_FLIP_DRAW_VERSION, TIERED_TRAIT_DRAW_VERSION, type TieredMoraleReasonV2, type TieredTraitChangeCode,
} from "@lcxxvi/contracts/tiered";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";

/**
 * Plan step 8, stage 8B (docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md; owner items 154 to 160): the five personality
 * traits of the three-tier career. Pure and deterministic: every draw is a seeded, versioned hash, never a random
 * stream. A player's traits are five digits (0, 1 or 2) in the order temperament, ambition, loyalty, leadership,
 * sociability; level 1 is the middle and changes nothing from rules V1.
 *
 * Traits act only through morale (item 154): they never touch a rating, a selection term, development or a wage.
 */
export const TRAIT_TEMPERAMENT = 0;
export const TRAIT_AMBITION = 1;
export const TRAIT_LOYALTY = 2;
export const TRAIT_LEADERSHIP = 3;
export const TRAIT_SOCIABILITY = 4;
/** A player whose five traits are all level 1: rules V1's numbers. */
export const TIERED_MIDDLE_TRAITS = "11111";

/** The numbers of rules V2 (items 155 to 159; design sections 2 to 4), in one place. */
export const MORALE_TRAIT_RULES_V2 = {
  /** Item 155: the match drift divisor, Fiery, Even-tempered, Calm. */
  driftDivisor: [22, 16, 11],
  /** Item 155: promotion, relegation and titles, in tenths, Content, Keen, Ambitious. */
  ambitionTenths: [5, 10, 15],
  /** Item 155: "Wants to play at a higher level" for an Ambitious regular of an unpromoted tier 2 or 3 club. */
  wantsHigherTier: -3,
  /** Item 155: refusal points, Itchy feet, Steady, Loyal; the result is clamped to 1 to 40. */
  refusalPoints: [4, 0, -4], refusalMin: 1, refusalMax: 40,
  /** Item 155: the underpaid driver, in tenths, Itchy feet, Steady, Loyal. */
  underpaidTenths: [15, 10, 5],
  /** Item 155 and 156: made captain and stripped, in tenths, Quiet presence, Team player, Natural leader. */
  captaincyTenths: [5, 10, 15],
  /** Item 156: young team-mates of a Natural leader captain. */
  lookedAfter: 2, lookedAfterMaxAge: 22,
  /** Item 155: friend chance per Sociable (+) and Private (-) player of the pair; a Private player's friend cap. */
  friendPerSociable: 3, friendPerPrivate: -3, privateFriendCap: 1,
  /** Item 155: played together and a friend left, in tenths, Private, Easy-going, Sociable. */
  friendTenths: [5, 10, 15],
  /** Item 159: a friendship sours (at a season end) and a rivalry mends (at an opening). */
  sourBase: 15, sourAmbitious: 10, sourFiery: 10, sourCalm: -10, sourSociable: -10, sourPoints: -2,
  mendBase: 30, mendSociable: 10, mendPrivate: -10, mendFiery: -10, mendPoints: 2,
} as const;
const T = MORALE_TRAIT_RULES_V2;

/** A trait's level (0, 1 or 2) from a player's five digits. */
export function traitLevel(traits: string, trait: number): number {
  return traits.charCodeAt(trait) - 48;
}

/** The trait draws (items 157 and 158): the first 8 hex digits of SHA-256 over the canonical parts, mod 100. */
function draw(parts: readonly (string | number)[]): number {
  return Number.parseInt(sha256Hex(canonicalStateBytes(parts)).slice(0, 8), 16) % 100;
}

/**
 * Item 157: a player's traits when he first appears, from the career's base seed and his id only, so the same player
 * on the same seed is the same character in every career, with or without the name layer. Each trait is 25%, 50% and
 * 25% a level; leadership 30%, 55% and 15%.
 */
export function tieredInitialTraits(baseSeed: string, playerId: string): string {
  let out = "";
  for (let trait = 0; trait < 5; trait += 1) {
    const h = draw([TIERED_TRAIT_DRAW_VERSION, baseSeed, "INITIAL", playerId, trait]);
    out += trait === TRAIT_LEADERSHIP ? (h < 30 ? "0" : h < 85 ? "1" : "2") : h < 25 ? "0" : h < 75 ? "1" : "2";
  }
  return out;
}

/** Item 155: the scale a player's traits give a driver, in tenths (10 as written). Drivers of 2 points or more only. */
export function tieredTraitScaleTenths(traits: string, reason: TieredMoraleReasonV2): number {
  switch (reason) {
    case "PROMOTED": case "RELEGATED": case "CHAMPIONS": return T.ambitionTenths[traitLevel(traits, TRAIT_AMBITION)]!;
    case "UNDERPAID": return T.underpaidTenths[traitLevel(traits, TRAIT_LOYALTY)]!;
    case "MADE_CAPTAIN": case "LOST_CAPTAINCY": return T.captaincyTenths[traitLevel(traits, TRAIT_LEADERSHIP)]!;
    case "PLAYED_WITH_FRIEND": case "FRIEND_LEFT": return T.friendTenths[traitLevel(traits, TRAIT_SOCIABILITY)]!;
    default: return 10;
  }
}

/** Item 155: the match drift divisor by temperament: Fiery 22, Even-tempered 16, Calm 11. */
export function tieredDriftDivisor(traits: string): number {
  return T.driftDivisor[traitLevel(traits, TRAIT_TEMPERAMENT)]!;
}

/** Item 155: a refusal chance by the curve, moved by loyalty (+4, 0, -4) and clamped to 1 to 40. */
export function tieredLoyalRefusalPercent(curvePercent: number, loyalty: number): number {
  return Math.max(T.refusalMin, Math.min(T.refusalMax, curvePercent + T.refusalPoints[loyalty]!));
}

/** Item 159: the bond flip draw, [version, base seed, season, SOUR or MEND, lower id, higher id], mod 100. */
export function tieredBondFlipDraw(baseSeed: string, seasonNumber: number, kind: "SOUR" | "MEND", idA: string, idB: string): number {
  const [a, b] = idA < idB ? [idA, idB] : [idB, idA];
  return draw([TIERED_BOND_FLIP_DRAW_VERSION, baseSeed, seasonNumber, kind, a, b]);
}

/** Item 159 (4.1): the chance a friendship sours, from the squad player's traits: 15, by traits 0 to 35. */
export function tieredSourChance(squadPlayerTraits: string): number {
  const temp = traitLevel(squadPlayerTraits, TRAIT_TEMPERAMENT);
  return Math.max(0, T.sourBase + (traitLevel(squadPlayerTraits, TRAIT_AMBITION) === 2 ? T.sourAmbitious : 0) + (temp === 0 ? T.sourFiery : 0)
    + (temp === 2 ? T.sourCalm : 0) + (traitLevel(squadPlayerTraits, TRAIT_SOCIABILITY) === 2 ? T.sourSociable : 0));
}

/** Item 159 (4.2): the chance a rivalry mends, from both players' traits: 30, by traits 0 to 50. */
export function tieredMendChance(traitsA: string, traitsB: string): number {
  let chance = T.mendBase;
  for (const t of [traitsA, traitsB]) {
    const soc = traitLevel(t, TRAIT_SOCIABILITY);
    chance += (soc === 2 ? T.mendSociable : 0) + (soc === 0 ? T.mendPrivate : 0) + (traitLevel(t, TRAIT_TEMPERAMENT) === 0 ? T.mendFiery : 0);
  }
  return Math.max(0, chance);
}

/** Item 155: the friendship chance points a pair's sociability adds: +3 for each Sociable player, -3 for each Private one. */
export function tieredFriendChancePoints(traitsA: string, traitsB: string): number {
  let points = 0;
  for (const t of [traitsA, traitsB]) {
    const soc = traitLevel(t, TRAIT_SOCIABILITY);
    points += soc === 2 ? T.friendPerSociable : soc === 0 ? T.friendPerPrivate : 0;
  }
  return points;
}

/** Item 155: a player's friend cap: one for a Private player, else the cap of item 131. */
export function tieredFriendCap(traits: string, cap: number): number {
  return traitLevel(traits, TRAIT_SOCIABILITY) === 0 ? T.privateFriendCap : cap;
}

/** What the change rules read of a player at a rollover (design section 3.3). */
export type TieredTraitChangeFacts = Readonly<{
  traits: string;
  /** His age at the new season's calendar year. */
  age: number;
  /** His seasons at his club after the rollover (0 for a free agent). */
  tenure: number;
  /** His club in the season just played and at the new season (null for a free agent). */
  clubBefore: string | null;
  clubAfter: string | null;
  /** A regular of his club in the season just played. */
  regular: boolean;
  /** His club in the season just played was promoted or won its tier. */
  clubPromotedOrChampion: boolean;
  /** His club's captain all the season just played. */
  captainAllSeason: boolean;
  /** His friends after the season's end. */
  friends: number;
}>;

export type TieredTraitChangeResult = Readonly<{ trait: number; from: number; to: number; code: TieredTraitChangeCode }>;

/**
 * Item 158 (design section 3.3): at a rollover, the first of the 11 rules, in order, whose condition holds and whose
 * draw (`[LC_TIERED_TRAIT_V1, base seed, CHANGE, season, player id, rule]` mod 100) falls below its chance changes one
 * trait by one level; no later rule is tried. Null when none fires.
 */
export function tieredTraitChange(baseSeed: string, seasonNumber: number, playerId: string, x: TieredTraitChangeFacts): TieredTraitChangeResult | null {
  const lv = (trait: number) => traitLevel(x.traits, trait);
  const temp = lv(TRAIT_TEMPERAMENT), amb = lv(TRAIT_AMBITION), loy = lv(TRAIT_LOYALTY), lead = lv(TRAIT_LEADERSHIP), soc = lv(TRAIT_SOCIABILITY);
  const stayed = x.clubBefore !== null && x.clubAfter === x.clubBefore;
  const rules: readonly (readonly [TieredTraitChangeCode, boolean, number, number, number])[] = [
    ["TEMP_MATURES", temp === 0 && x.age >= 28, 12, TRAIT_TEMPERAMENT, 1],
    ["TEMP_CALMS", temp === 1 && x.age >= 31, 6, TRAIT_TEMPERAMENT, 2],
    ["AMB_FADES", amb === 2 && x.age >= 31, 12, TRAIT_AMBITION, 1],
    ["AMB_CONTENT", amb === 1 && x.age >= 33, 10, TRAIT_AMBITION, 0],
    ["AMB_RISES", amb < 2 && x.age <= 24 && x.regular && x.clubBefore !== null && x.clubPromotedOrChampion, 15, TRAIT_AMBITION, amb + 1],
    ["LOY_GROWS", loy < 2 && stayed && x.tenure >= 5, 10, TRAIT_LOYALTY, loy + 1],
    ["LOY_FALLS", loy > 0 && x.clubBefore !== null && x.clubAfter !== x.clubBefore, 20, TRAIT_LOYALTY, loy - 1],
    ["LEAD_CAPTAIN", lead < 2 && x.captainAllSeason && stayed, 15, TRAIT_LEADERSHIP, lead + 1],
    ["LEAD_SENIOR", lead === 0 && x.age >= 30 && x.regular, 8, TRAIT_LEADERSHIP, 1],
    ["SOC_FRIENDS", soc < 2 && x.friends >= 2, 10, TRAIT_SOCIABILITY, soc + 1],
    ["SOC_ALONE", soc > 0 && x.friends === 0 && x.tenure >= 3, 8, TRAIT_SOCIABILITY, soc - 1],
  ];
  for (const [code, applies, chance, trait, to] of rules) {
    if (!applies) continue;
    if (draw([TIERED_TRAIT_DRAW_VERSION, baseSeed, "CHANGE", seasonNumber, playerId, code]) < chance) return { trait, from: lv(trait), to, code };
  }
  return null;
}

/** A player's traits with one trait set to a level. */
export function withTraitLevel(traits: string, trait: number, level: number): string {
  return `${traits.slice(0, trait)}${level}${traits.slice(trait + 1)}`;
}

// ----- Reveal (item 160; design section 5) ---------------------------------------------------------------------------

/** The insight a trait needs to be known: temperament 4, ambition 12, loyalty 16, leadership 8, sociability 12. */
export const TIERED_TRAIT_REVEAL_THRESHOLDS = [4, 12, 16, 8, 12] as const;
export const TIERED_TRAIT_REVEAL_SEEN_CAP = 24;
const LEVEL_INSIGHT: Readonly<Record<string, number>> = { BASIC: 0, GOOD: 4, ELITE: 8 };
const TARGET_INSIGHT = 12;

/**
 * Item 160: a club's insight into another club's player, worked out from its scouting state alone (nothing new is
 * saved): the matches it has seen of him (at most 24), plus 4 at Good or 8 at Elite scouting this season, plus 12 while
 * he is one of its targets this season.
 */
export function tieredTraitInsight(matchesSeen: number, level: string, targeted: boolean): number {
  return Math.min(TIERED_TRAIT_REVEAL_SEEN_CAP, Math.max(0, matchesSeen)) + (LEVEL_INSIGHT[level] ?? 0) + (targeted ? TARGET_INSIGHT : 0);
}

/** Item 160: each trait's current level if the insight reaches its threshold, else null (not yet known). */
export function tieredKnownTraits(traits: string, insight: number): (number | null)[] {
  return TIERED_TRAIT_REVEAL_THRESHOLDS.map((threshold, trait) => (insight >= threshold ? traitLevel(traits, trait) : null));
}
