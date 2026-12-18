/**
 * Stage 8B (docs/pavilion/step8/STAGE8B_TRAITS_DESIGN.md sections 5 and 6; owner items 160 to 162 and 164): what the
 * page may see of personality traits. Worked out here, in the worker, from the opening's morale state V2 and the
 * managed club's scouting state; nothing new is saved.
 *
 * The managed club's own players are shown with all five traits. Any other player (at another club or a free agent)
 * shows only the traits the managed club's insight has reached (item 160); a trait not yet known has no word at all
 * here, so its level never leaves the worker. Every line below is written without pronouns (item 164).
 */
import type { TieredOpeningState } from "@lcxxvi/contracts/tiered";
import { tieredInitialTraits, tieredKnownTraits, tieredMoraleTraits, tieredTraitInsight, traitLevel, type TieredMoraleState } from "@lcxxvi/simulation/tiered";

export const TRAIT_NAMES = ["Temperament", "Ambition", "Loyalty", "Leadership", "Sociability"] as const;
/** Each trait's words, level 0 to 2. */
export const TRAIT_WORDS = [
  ["Fiery", "Even-tempered", "Calm"],
  ["Content", "Keen", "Ambitious"],
  ["Itchy feet", "Steady", "Loyal"],
  ["Quiet presence", "Team player", "Natural leader"],
  ["Private", "Easy-going", "Sociable"],
] as const;
/** One line on what each level does (design section 6); the middle level plays as every player did before traits. */
const TRAIT_LINES = [
  ["Moods swing further with results and selection.", "Moods move as most players' do.", "Takes the ups and downs in stride."],
  ["Promotion, relegation and titles matter less.", "Promotion, relegation and titles matter as usual.", "Promotion, relegation and titles matter more; unsettled below the top tier."],
  ["More likely to turn down a new contract.", "An ordinary chance of turning down a new contract.", "Less likely to turn down a new contract."],
  ["Captaincy matters less.", "Captaincy matters as usual.", "First choice to captain; young team-mates settle under a Natural leader."],
  ["Slow to make friends; at most one.", "Makes friends as most players do.", "Quick to make friends; feels it when one leaves."],
] as const;
/** The line on the player page for a trait change (design 3.3), by rule. */
const CHANGE_LINES: Record<string, string> = {
  TEMP_MATURES: "Calmer with age", TEMP_CALMS: "Calmer with age", AMB_FADES: "Less driven now", AMB_CONTENT: "Less driven now", AMB_RISES: "Success has lit a fire",
  LOY_GROWS: "Settled at the club", LOY_FALLS: "Less attached since the move", LEAD_CAPTAIN: "Grown into the captaincy", LEAD_SENIOR: "Speaks up more now",
  SOC_FRIENDS: "Enjoys the dressing room", SOC_ALONE: "Quieter in the dressing room",
};
const LEVEL_WORD: Record<string, string> = { BASIC: "Basic", GOOD: "Good", ELITE: "Elite" };

export type TraitRowView = { trait: string; word: string | null; line: string | null };
export type ProfileTraitsView = {
  /** "Character: Fiery. Keen. Loyal. Natural leader. Easy-going." for the club's own player; the known words otherwise. */
  summary: string;
  rows: TraitRowView[];
  /** The latest change within 3 seasons ("Grown into the captaincy, season 6"), for the club's own player only. */
  change: string | null;
  /** For another club's player: "Seen in 14 matches; Good scouting" (and "; a target" while targeted). */
  insight: string | null;
};

/** The five digits of each live player in a morale state V2, or null for a career without traits. */
export function traitsOfOpening(opening: TieredOpeningState): Map<string, string> | null {
  return "morale" in opening ? tieredMoraleTraits(opening.morale as TieredMoraleState) : null;
}

/** "Fiery, Ambitious, Loyal": the words of the levels away from the middle; "Even keel" when every trait is level 1. */
export function characterWords(traits: string): string {
  const words = TRAIT_WORDS.map((w, t) => (traitLevel(traits, t) === 1 ? null : w[traitLevel(traits, t)]!)).filter((w) => w !== null);
  return words.length ? words.join(", ") : "Even keel";
}

/**
 * What the managed club knows of one player's traits: every level for its own player, else each trait's level once the
 * club's insight reaches its threshold (item 160), null while not yet known. Null for a career without traits.
 */
export function knownTraitsOf(opening: TieredOpeningState, clubId: string, playerId: string): { known: (number | null)[]; own: boolean; seen: number; level: string; targeted: boolean } | null {
  const all = traitsOfOpening(opening);
  if (!all) return null;
  // A player new since the opening (made at the rollover, before the next opening's draw) has the career-start draw.
  const traits = all.get(playerId) ?? tieredInitialTraits(opening.worldIdentity.baseSeed, playerId);
  const own = opening.lifecycle.activeWorld.teams.find((t) => t.teamId === clubId)?.squadIds.includes(playerId) ?? false;
  const club = "scouting" in opening ? opening.scouting.clubs.find((c) => c.teamId === clubId) : undefined;
  const seen = club?.known.find((e) => e[0] === playerId)?.[1] ?? 0;
  const level = club?.level ?? "BASIC";
  const targeted = !!club && "targets" in club && (club.targets as readonly (readonly [string, number])[]).some((t) => t[0] === playerId);
  return { known: own ? [0, 1, 2, 3, 4].map((t) => traitLevel(traits, t)) : tieredKnownTraits(traits, tieredTraitInsight(seen, level, targeted)), own, seen, level, targeted };
}

/** "3 of 5 known: Fiery, Keen, Natural leader" (or "None known yet"); the words of known traits only. */
export function knownCharacterText(known: readonly (number | null)[]): string {
  const words = known.flatMap((lv, t) => (lv === null ? [] : [TRAIT_WORDS[t]![lv]!]));
  return words.length ? `${words.length} of 5 known: ${words.join(", ")}` : "None known yet";
}

/** The short character line for a list (Scouting, an auction lot): exact words for an own player, else the known ones. */
export function listCharacterText(opening: TieredOpeningState, clubId: string, playerId: string): string | null {
  const k = knownTraitsOf(opening, clubId, playerId);
  if (!k) return null;
  return k.own ? characterWords(k.known.join("")) : knownCharacterText(k.known);
}

/** The player page's traits (design section 6). Null for a career without traits. */
export function profileTraitsView(opening: TieredOpeningState, clubId: string, playerId: string): ProfileTraitsView | null {
  const k = knownTraitsOf(opening, clubId, playerId);
  if (!k) return null;
  const rows = k.known.map((lv, t) => ({ trait: TRAIT_NAMES[t]!, word: lv === null ? null : TRAIT_WORDS[t]![lv]!, line: lv === null ? null : TRAIT_LINES[t]![lv]! }));
  let change: string | null = null;
  if (k.own && "morale" in opening && "traitChanges" in opening.morale) {
    const c = opening.morale.traitChanges.find((x) => x[0] === playerId);
    if (c) change = `${CHANGE_LINES[c[5]] ?? c[5]}, season ${c[4]}`;
  }
  return {
    summary: k.own ? `${rows.map((r) => `${r.word}.`).join(" ")}` : knownCharacterText(k.known), rows, change,
    insight: k.own ? null : `Seen in ${k.seen} ${k.seen === 1 ? "match" : "matches"}; ${LEVEL_WORD[k.level] ?? k.level} scouting${k.targeted ? "; a target" : ""}`,
  };
}

/** The renewal screen's loyalty note for an own player's refusal chance: "itchy feet +4", "loyal -4", or null (Steady). */
export function loyaltyNote(loyalty: number | undefined): string | null {
  return loyalty === 0 ? "itchy feet +4" : loyalty === 2 ? "loyal -4" : null;
}
