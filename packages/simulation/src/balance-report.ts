import type { WorldPack } from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import { FICTIONAL_PLAYER_LIFECYCLE_MODEL_V1, playerAgeInSeason, summarizeT20SkillAverages } from "./player-lifecycle.js";

/**
 * Plan step 10, stage 10B: the strength and age report (docs/pavilion/step10/STAGE10B_BALANCE_REPORT.md; the measures
 * and flags B1 to B3 are stage 10A section 2.2's, owner item 192 Q4). A pure function over an effective world: it reads
 * no randomness and no clock, nothing it returns is persisted, and no match, career or season reads it. It gives true
 * ratings of every club, so it is for the shipped worlds and edit sets only and must never be called with a running
 * career's world for a career page (owner items 59, 65 and 85).
 */
type Player = WorldPack["players"][number];

/** The seven T20 ratings of the soak measure. */
export const BALANCE_SKILL_KEYS = ["timing", "power", "defence", "rotation", "control", "movement", "variation"] as const;
/** Ages are taken in the three-tier start year, by birth year. */
export const BALANCE_AGE_YEAR = 2027;
export const BALANCE_SEASONS_ON = 5;
/** The flags' thresholds (owner item 192 Q4). Each flag needs more than its figure, not the figure itself. */
export const BALANCE_THRESHOLDS = Object.freeze({ lead: 75, yearsYounger: 3, fiveSeasonsLead: 100 } as const);

/** Expected ratings are whole numbers of ten-thousandths, so every expectation below is exact. */
const UNIT = 10_000;
const model = FICTIONAL_PLAYER_LIFECYCLE_MODEL_V1;

/**
 * The expected change of one rating at one season close, in ten-thousandths of a point: the exact mean of
 * `developPlayerAcrossOffseason`'s seeded draws (player-lifecycle.ts), its 20% chance of one point less included. It
 * assumes a regular on a computer club's training: 12 or more practice days and a full match load in the player's own
 * discipline, neither in the other, and no rest days. `age` is the player's age after the close; `average` is the
 * discipline's rounded average before it. A unit test compares it with a real season close.
 */
export function expectedRatingStep(age: number, primary: boolean, average: number): number {
  if (age <= 21) {
    if (average >= 80) return 0;
    if (!primary) return 2_000;
    return average >= 74 ? 8_000 : 26_600;
  }
  if (age <= model.growthWindowMaxAgeYears) {
    if (!primary || average >= 79) return 0;
    return average >= 73 ? 8_000 : 15_800;
  }
  if (age <= 28) return primary && average < 77 ? 3_200 : 0;
  if (age <= model.primeWindowMaxAgeYears) {
    if (!primary) return -2_000;
    return average < 76 ? 3_000 : -1_000;
  }
  const yearsPastPrime = age - model.primeWindowMaxAgeYears;
  return yearsPastPrime <= 2 ? -4_400 : yearsPastPrime <= 5 ? -13_500 : -24_000;
}

/** Stamina's expected change at one close; it counts in the bowling average that slows growth, not in the skill sum. */
function expectedStaminaStep(age: number): number {
  return age <= 24 ? 4_500 : age <= 30 ? 0 : age <= 34 ? -6_000 : -16_500;
}

const BATTING_KEYS = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin"] as const;
const BOWLING_KEYS = ["control", "movement", "variation"] as const;

export function balanceSkillSum(player: Player): number {
  const skills = player.skills.T20!;
  return BALANCE_SKILL_KEYS.reduce((sum, key) => sum + skills[key], 0);
}

/**
 * A player's expected T20 skill sum after `seasons` season closes from the start of 2027, in ten-thousandths. An
 * expectation by age, not a simulation: retirement, transfers, auctions and youth players are left out.
 */
export function expectedSkillSum(player: Player, seasons: number, ratingCeiling: number = model.maxPermanentSkill): number {
  const skills = { ...player.skills.T20! };
  for (const key of [...BATTING_KEYS, ...BOWLING_KEYS, "stamina"] as const) skills[key] *= UNIT;
  const batPrimary = player.role !== "BOWLER";
  const bowlPrimary = player.role === "BOWLER" || player.role === "ALLROUNDER";
  const move = (key: keyof typeof skills, step: number) => {
    skills[key] = Math.max(model.minPermanentSkill * UNIT, Math.min(ratingCeiling * UNIT, skills[key] + step));
  };
  for (let season = 1; season <= seasons; season += 1) {
    const age = playerAgeInSeason(player.birthDate, BALANCE_AGE_YEAR + season);
    const whole = { ...skills };
    for (const key of Object.keys(whole) as (keyof typeof whole)[]) whole[key] = Math.round(whole[key] / UNIT);
    const averages = summarizeT20SkillAverages(whole);
    const batStep = expectedRatingStep(age, batPrimary, averages.batting);
    const bowlStep = expectedRatingStep(age, bowlPrimary, averages.bowling);
    for (const key of BATTING_KEYS) move(key, batStep);
    for (const key of BOWLING_KEYS) move(key, bowlStep);
    move("stamina", expectedStaminaStep(age));
  }
  return BALANCE_SKILL_KEYS.reduce((sum, key) => sum + skills[key], 0);
}

export type BalanceClub = Readonly<{
  teamId: string;
  name: string;
  top11: number;
  top15: number;
  /** Mean age of the top 15 in 2027. */
  top15MeanAge: number;
  aged25OrUnder: number;
  aged31OrOver: number;
  /** Keepers, and players who can bowl, in the whole squad (keepers rarely reach a top 15 by this sum). */
  keepers: number;
  bowlers: number;
  /** The expected top 11 sum five seasons on, to the nearest whole point. */
  fiveSeasonsOn: number;
}>;

export type BalanceTier = Readonly<{
  /** 1, 2, 3; an eight-team world is one tier. */
  tier: number;
  clubs: readonly BalanceClub[];
  top11Mean: number;
  /** Population standard deviation. */
  top11Sd: number;
  meanAge: number;
  leaderTeamId: string;
  /** The leader's lead over the second club, and over the mean. */
  lead: number;
  leadOverMean: number;
  fiveSeasonsLeaderTeamId: string;
  /** To the nearest whole point; the flag uses the exact figure. */
  fiveSeasonsLead: number;
}>;

export type BalanceFlag = Readonly<{ code: "B1" | "B2" | "B3"; teamId: string | null; tier: number | null; message: string }>;
export type BalanceReport = Readonly<{ tiers: readonly BalanceTier[]; flags: readonly BalanceFlag[] }>;

const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);
/** The highest first; equal figures in club id order. */
function ranked(values: readonly { teamId: string; value: number }[]) {
  return [...values].sort((a, b) => b.value - a.value || (a.teamId < b.teamId ? -1 : 1));
}

/**
 * The report on an effective world: a shipped world, `applyPlayerEditSet`'s or `applyWorldEditSet`'s. `ratingCeiling`
 * is the season-close ceiling a career from the set would have (86 without rating edits). `tiers` holds the starting
 * tiers' club ids (`TIERED_WORLD_INITIAL_TIER_TEAM_IDS` on the three-tier base: a tier swap exchanges two clubs' squads
 * and names, never their ids); without it an eight-club world is one tier. The caller passes them so that this entry does
 * not pull the three-tier data into the editor's report chunk.
 */
export function strengthAndAgeReport(world: WorldPack, options: Readonly<{ tiers?: readonly (readonly string[])[]; ratingCeiling?: number | null }> = {}): BalanceReport {
  if (!options.tiers && world.teams.length > 8) throw new Error("BALANCE_TIERS_NEEDED");
  const tierIds = options.tiers ?? [world.teams.map((team) => team.teamId)];
  const players = new Map(world.players.map((player) => [player.playerId, player]));
  const flags: BalanceFlag[] = [];
  const tierSums: { sum: number; clubs: number }[] = [];
  const tiers = tierIds.map((teamIds, index): BalanceTier => {
    const tier = index + 1;
    const worked = teamIds.map((teamId) => {
      const team = world.teams.find((item) => item.teamId === teamId);
      if (!team) throw new Error(`BALANCE_UNKNOWN_TEAM: ${teamId}`);
      const squad = team.squadIds.map((id) => {
        const player = players.get(id);
        if (!player) throw new Error(`BALANCE_UNKNOWN_PLAYER: ${id}`);
        return { player, sum: balanceSkillSum(player) };
      }).sort((a, b) => b.sum - a.sum || (a.player.playerId < b.player.playerId ? -1 : 1));
      if (squad.length < 15) throw new Error(`BALANCE_SQUAD_TOO_SMALL: ${teamId}`);
      const top15 = squad.slice(0, 15);
      const ages = top15.map(({ player }) => playerAgeInSeason(player.birthDate, BALANCE_AGE_YEAR));
      const expected = squad.map(({ player }) => expectedSkillSum(player, BALANCE_SEASONS_ON, options.ratingCeiling ?? undefined)).sort((a, b) => b - a);
      const fiveSeasons = total(expected.slice(0, 11));
      const club: BalanceClub = {
        teamId, name: team.name,
        top11: total(top15.slice(0, 11).map((item) => item.sum)),
        top15: total(top15.map((item) => item.sum)),
        top15MeanAge: total(ages) / 15,
        aged25OrUnder: ages.filter((age) => age <= 25).length,
        aged31OrOver: ages.filter((age) => age >= 31).length,
        keepers: squad.filter(({ player }) => player.role === "KEEPER").length,
        bowlers: squad.filter(({ player }) => isBowlingCapable(player)).length,
        fiveSeasonsOn: Math.round(fiveSeasons / UNIT),
      };
      return { club, ageSum: total(ages), fiveSeasons };
    });
    if (worked.length < 2) throw new Error("BALANCE_TIER_TOO_SMALL");
    const clubs = worked.map((item) => item.club);
    const sum = total(clubs.map((club) => club.top11));
    tierSums.push({ sum, clubs: clubs.length });
    const mean = sum / clubs.length;
    const [first, second] = ranked(clubs.map((club) => ({ teamId: club.teamId, value: club.top11 })));
    const [fiveFirst, fiveSecond] = ranked(worked.map((item) => ({ teamId: item.club.teamId, value: item.fiveSeasons })));
    const lead = first!.value - second!.value;
    const tierAgeSum = total(worked.map((item) => item.ageSum));
    const meanAge = tierAgeSum / (15 * clubs.length);
    const leader = worked.find((item) => item.club.teamId === first!.teamId)!;
    const where = tierIds.length > 1 ? `tier ${tier}` : "the league";
    // Whole numbers, so a gap of exactly 3 years is not flagged: tier mean minus the club's mean, times 15 and the clubs.
    if (lead > BALANCE_THRESHOLDS.lead && tierAgeSum - clubs.length * leader.ageSum > BALANCE_THRESHOLDS.yearsYounger * 15 * clubs.length) {
      flags.push({
        code: "B1", teamId: leader.club.teamId, tier,
        message: `${leader.club.name} leads ${where}'s second club by ${lead} on the top 11, and its top 15 is ${(meanAge - leader.club.top15MeanAge).toFixed(1)} years younger than ${where}'s average.`,
      });
    }
    const fiveLead = fiveFirst!.value - fiveSecond!.value;
    if (fiveLead > BALANCE_THRESHOLDS.fiveSeasonsLead * UNIT) {
      const name = clubs.find((club) => club.teamId === fiveFirst!.teamId)!.name;
      flags.push({
        code: "B2", teamId: fiveFirst!.teamId, tier,
        message: `Five seasons on, ${name}'s top 11 is expected to lead ${where}'s second club by ${(fiveLead / UNIT).toFixed(1)}.`,
      });
    }
    return {
      tier, clubs, top11Mean: mean, top11Sd: Math.sqrt(total(clubs.map((club) => (club.top11 - mean) ** 2)) / clubs.length), meanAge,
      leaderTeamId: first!.teamId, lead, leadOverMean: first!.value - mean,
      fiveSeasonsLeaderTeamId: fiveFirst!.teamId, fiveSeasonsLead: Math.round(fiveLead / UNIT),
    };
  });
  tierSums.slice(1).forEach((lower, index) => {
    const upper = tierSums[index]!;
    if (upper.sum * lower.clubs <= lower.sum * upper.clubs) {
      flags.push({
        code: "B3", teamId: null, tier: null,
        message: `The tiers do not get weaker in order: tier ${index + 1}'s average top 11 (${(upper.sum / upper.clubs).toFixed(1)}) is not above tier ${index + 2}'s (${(lower.sum / lower.clubs).toFixed(1)}).`,
      });
    }
  });
  return { tiers, flags };
}
