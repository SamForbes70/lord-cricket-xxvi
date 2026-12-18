import type { Player } from "@lcxxvi/contracts";
import { TIERED_RENEWAL_REFUSAL_PERCENT, TIERED_RENEWAL_REFUSAL_V2_VERSION, TIERED_RENEWAL_REFUSAL_V3_VERSION, type TieredRenewalDecision } from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import type { TieredMoraleReasonLine } from "./tiered-morale.js";

/**
 * Plan step 7, stage 7F (docs/pavilion/step7/STAGE7F_RENEWALS.md; owner items 107 to 114): the managed club's own
 * renewals in the three-tier career. Pure and deterministic. The rollover (`advanceTieredCareerAtRollover`) uses these
 * for every club: the computer clubs' rule as a plan, and, for the managed club of a world state V14 career, the user's
 * limits and the seeded refusal.
 */

/** The seeded draw that decides whether a kept player refuses (item 112). */
const RENEWAL_REFUSAL_VERSION = "LC_TIERED_RENEWAL_REFUSAL_V1";

/**
 * One expiring player of the managed club, as the renewal screen needs him (item 109). Only the managed club's own
 * players are listed: a club knows its own squad exactly (item 61), so `player` (with his true skills) is the club's
 * own knowledge. It stays in the worker; the page gets text.
 */
export type TieredRenewalCandidate = Readonly<{
  player: Player;
  /** His age in the new season. */
  ageYears: number;
  currentWageK: number;
  /** The computer's asking wage for him (the public market view after the season's development), the wage of a renewal. */
  askingWageK: number;
  /** The term the computer would give him (3, 2 or 1 seasons by age). */
  preferredTermSeasons: number;
  /** Last season's figures. */
  matches: number;
  runs: number;
  wickets: number;
  /** What the computer clubs' rule would have done had every expiring player been left to it. */
  suggestedKeep: boolean;
  /** Whether he would refuse a renewal (item 112). Never shown before the user confirms. */
  refuses: boolean;
  /**
   * Stage 8A (world state V15, item 133): his morale when the refusal is drawn and his chance of refusing by the
   * refusal curve. Absent for a V14 career (the flat 10%).
   */
  morale?: number;
  refusalPercent?: number;
  /** Stage 8A: the main reason for his morale (shown to the user for the managed club's own players only). */
  moraleReason?: TieredMoraleReasonLine;
  /** Stage 8B (world state V17, item 155): his loyalty (0 Itchy feet, 1 Steady, 2 Loyal), part of his refusal chance. */
  loyalty?: number;
}>;

/** The managed club's renewals at a season end: its limits (item 111) and its expiring players, by player id. */
export type TieredRenewalSetup = Readonly<{
  /** The season the renewed contracts start in. */
  seasonNumber: number;
  managedTeamId: string;
  /** The club's wage budget for the new season. */
  budgetK: number;
  ceilingPercent: number;
  /** The 90% ceiling: the most the new season's wages may be after renewals. */
  ceilingK: number;
  /** The new season's wages before any renewal: contracts that run on, and the wages kept back for youth graduates. */
  committedK: number;
  /** Players under contract for the new season before any renewal. */
  squadCount: number;
  squadMax: number;
  refusalPercent: number;
  /** Stage 8A: the draw the refusals are decided by (V2, by the refusal curve) for a world state V15 career. */
  refusalVersion?: typeof TIERED_RENEWAL_REFUSAL_V2_VERSION | typeof TIERED_RENEWAL_REFUSAL_V3_VERSION;
  candidates: readonly TieredRenewalCandidate[];
}>;

/** Thrown by the rollover of a world state V14 career when it needs the user's renewals. Nothing has been changed. */
export class TieredRenewalsPending extends Error {
  constructor(readonly setup: TieredRenewalSetup) {
    super("LC_TIERED_ECONOMY_RENEWALS_PENDING");
  }
}

/** Item 112: whether a kept player refuses, a flat seeded chance by season and player (the same every time). */
export function tieredRenewalRefuses(baseSeed: string, seasonNumber: number, playerId: string, percent = TIERED_RENEWAL_REFUSAL_PERCENT): boolean {
  return Number.parseInt(sha256Hex(canonicalStateBytes([RENEWAL_REFUSAL_VERSION, baseSeed, seasonNumber, playerId])).slice(0, 8), 16) % 100 < percent;
}

/**
 * Stage 8A (item 133): whether a kept player refuses, drawn by `LC_TIERED_RENEWAL_REFUSAL_V2` (the same hash form as V1)
 * with his chance by the refusal curve, for every club's renewals of a world state V15 career.
 */
export function tieredRenewalRefusesV2(baseSeed: string, seasonNumber: number, playerId: string, percent: number): boolean {
  return Number.parseInt(sha256Hex(canonicalStateBytes([TIERED_RENEWAL_REFUSAL_V2_VERSION, baseSeed, seasonNumber, playerId])).slice(0, 8), 16) % 100 < percent;
}

/**
 * Stage 8B (item 155): the same draw keyed by `LC_TIERED_RENEWAL_REFUSAL_V3`, with the chance moved by loyalty, for
 * every club's renewals of a world state V17 career.
 */
export function tieredRenewalRefusesV3(baseSeed: string, seasonNumber: number, playerId: string, percent: number): boolean {
  return Number.parseInt(sha256Hex(canonicalStateBytes([TIERED_RENEWAL_REFUSAL_V3_VERSION, baseSeed, seasonNumber, playerId])).slice(0, 8), 16) % 100 < percent;
}

/**
 * Item 111: the first limit a set of decisions breaks, or null. Only two limits bind the user: the new season's wages
 * (contracts that run on, the youth reserve and every kept player at his asking wage) within the 90% ceiling, and the
 * squad under contract at most 22. A decision must name an expiring player once, with a term of 0 to 3.
 */
export function tieredRenewalLimitBreach(setup: TieredRenewalSetup, decisions: readonly TieredRenewalDecision[]): "PLAYER" | "CEILING" | "SQUAD" | null {
  const ask = new Map(setup.candidates.map((c) => [c.player.playerId, c.askingWageK]));
  if (new Set(decisions.map((d) => d[0])).size !== decisions.length || decisions.some(([id, term]) => !ask.has(id) || term < 0 || term > 3)) return "PLAYER";
  const kept = decisions.filter((d) => d[1] > 0);
  if (setup.committedK + kept.reduce((sum, [id]) => sum + ask.get(id)!, 0) > setup.ceilingK) return "CEILING";
  if (setup.squadCount + kept.length > setup.squadMax) return "SQUAD";
  return null;
}

/** An expiring player as the computer clubs' rule ranks him. */
export type RenewalCandidate = Readonly<{ p: Player; c: Readonly<{ annualWageK: number }>; ageYears: number; ask: number; priority: number }>;

/**
 * The computer clubs' renewal rule (the eight-team rule), as a plan: the candidates in ranked order that are renewed.
 * A player aged 35 or more, or past max(2, candidates less 2) renewals, is skipped unless he fills an essential role
 * (the first keeper, the fifth bowler); a renewal must keep the club's wages (every contract it holds, an expiring
 * one at its old wage until renewed) and its youth reserve within the ceiling. Exactly the rule the rollover ran
 * before stage 7F, renewal by renewal.
 */
export function planComputerRenewals<T extends RenewalCandidate>(
  ranked: readonly T[], start: Readonly<{ committedK: number; reservedYouthK: number; ceilingK: number; keepers: number; bowlers: number }>,
): T[] {
  let { committedK, keepers, bowlers } = start;
  const max = Math.max(2, ranked.length - 2);
  const chosen: T[] = [];
  for (const cand of ranked) {
    const essential = (cand.p.role === "KEEPER" && keepers < 1) || (isBowlingCapable(cand.p) && bowlers < 5);
    if (!essential && (cand.ageYears >= 35 || chosen.length >= max)) continue;
    if (committedK - cand.c.annualWageK + start.reservedYouthK + cand.ask > start.ceilingK) continue;
    chosen.push(cand);
    committedK += cand.ask - cand.c.annualWageK;
    if (cand.p.role === "KEEPER") keepers += 1;
    if (isBowlingCapable(cand.p)) bowlers += 1;
  }
  return chosen;
}
