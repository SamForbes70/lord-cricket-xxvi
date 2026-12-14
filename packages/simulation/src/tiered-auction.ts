import type { TieredAuctionConfig, TieredAuctionDecision, TieredAuctionLotResult } from "@lcxxvi/contracts/tiered";
import type { ScoutedPlayer } from "./tiered-scouting.js";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner items 49 to 55, 72 and 73): the engine of the live
 * pre-season T20 auction of the three-tier career. Pure and deterministic, and kept on its own package entry
 * (`@lcxxvi/simulation/auction`) so the career worker loads it only when an auction runs.
 *
 * The rollover builds the auction's set-up (`TieredAuctionSetup`): every club with its cash after the season's
 * payments, its wage budget and wages, its squad's shape, and, for each lot, what each club believes the player is
 * rated (the middle of its own scouted ranges; no club bids on a true rating, item 54). The lots come up one at a time
 * in the set-up's order. On each lot:
 *
 * 1. Computer-run clubs bid against one another, each up to a maximum fixed when the lot opens, from its belief, its
 *    squad's needs and its cash (never from a clock or the user's timing, item 53). While a club other than the
 *    leader has a maximum at or above the next legal bid, the one with the highest maximum (then the earliest in the
 *    pick order, weakest club first) bids it.
 * 2. Then, if the user's club may bid, the engine waits for the user's decision: B bids the next legal bid (and step 1
 *    runs again), D drops out of the lot. A lot whose clock runs out is a D; the engine never sees the clock.
 * 3. The leader wins at its bid, paid from club cash; a lot nobody bid on leaves the player a free agent.
 *
 * A club may bid only if it can pay the bid from cash (no borrowing), fit the player's asking wage in its wage budget
 * (keeping the minimum wage for every place still needed to reach the squad floor), stay within the largest squad,
 * and still complete a squad holding a keeper and five bowling-capable players (B4a, item 55).
 *
 * `runTieredAuction(setup, decisions)` replays the user's decisions from the start and stops at the first decision it
 * still needs, or at the end. The same set-up and decisions always give the same result.
 */
export type TieredAuctionClubInput = Readonly<{
  teamId: string;
  /** Computer-run (every club but the user's). */
  computer: boolean;
  cashK: number;
  wageBudgetK: number;
  /** The club's wages under contract now. */
  committedWagesK: number;
  size: number;
  keepers: number;
  bowlers: number;
  /** The role rating of each player in the squad, which the club knows exactly (item 61). */
  ownRatings: readonly number[];
  /** Cash a computer-run club keeps back from the auction. */
  reserveK: number;
}>;

export type TieredAuctionLotInput = Readonly<{
  playerId: string;
  keeper: boolean;
  bowls: boolean;
  askingWageK: number;
  /** What each club (in the set-up's club order) believes the player's role rating is. */
  believed: readonly number[];
  /**
   * What the auction room shows of the lot: the player's name, role and birth date, his last club, and the managed
   * club's own scouted ranges for him (never his true ratings, owner item 54). The engine never reads it.
   */
  shown?: Readonly<{ name: string; role: string; birthDate: string; previousTeamId: string | null; managedScouted: ScoutedPlayer | null }>;
}>;

export type TieredAuctionSetup = Readonly<{
  config: TieredAuctionConfig;
  seasonNumber: number;
  managedTeamId: string | null;
  minWageK: number;
  squadMin: number;
  squadMax: number;
  /** The clubs in pick order (owner decision 26: the weakest first), which breaks ties between equal maximums. */
  clubs: readonly TieredAuctionClubInput[];
  lots: readonly TieredAuctionLotInput[];
}>;

export type TieredAuctionClubState = {
  teamId: string; cashK: number; wageBudgetK: number; committedWagesK: number; size: number; keepers: number; bowlers: number; ownRatings: number[]; spentK: number; signed: string[];
};

/** The lot the user is deciding: its index, the current bid and leader (none yet), and the next legal bid. */
export type TieredAuctionLive = Readonly<{ lotIndex: number; currentK: number | null; leaderTeamId: string | null; nextK: number; bids: number; user: string }>;

export type TieredAuctionRun = Readonly<{
  results: readonly TieredAuctionLotResult[];
  clubs: readonly TieredAuctionClubState[];
  /** The lot awaiting the user's decision; null when the auction is complete. */
  live: TieredAuctionLive | null;
  complete: boolean;
}>;

export type RunTieredAuction = (setup: TieredAuctionSetup, decisions: readonly TieredAuctionDecision[]) => TieredAuctionRun;

function assertAuction(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_AUCTION_${code}`);
}

/**
 * Item 73: the next legal bid. The first bid on a lot is the opening bid; after it, each new bid beats the current one
 * by the step share of it (5%), at least the step minimum (25k), rounded to the nearest rounding unit (5k; a half
 * rounds up).
 */
export function nextTieredAuctionBidK(config: TieredAuctionConfig, currentK: number | null): number {
  if (currentK === null) return config.openingBidK;
  assertAuction(Number.isInteger(currentK) && currentK >= 0, `BID:${currentK}`);
  const r = config.bidRoundingK;
  const share = Math.floor((currentK * config.bidStepPercent + 50 * r) / (100 * r)) * r;
  return currentK + Math.max(config.bidStepMinimumK, share);
}

/** Whether a club may take a player at `priceK` now: cash, wage space, squad size and squad balance (B4a). */
export function mayBidOnLot(setup: TieredAuctionSetup, club: TieredAuctionClubState, lot: TieredAuctionLotInput, priceK: number): boolean {
  if (club.size >= setup.squadMax || priceK > club.cashK) return false;
  const placesLeft = setup.squadMax - (club.size + 1);
  const keeperNeed = club.keepers === 0 && !lot.keeper ? 1 : 0;
  const bowlerNeed = Math.max(0, 5 - club.bowlers - (lot.bowls ? 1 : 0));
  if (keeperNeed + bowlerNeed > placesLeft) return false;
  const floorReserveK = Math.max(0, setup.squadMin - (club.size + 1)) * setup.minWageK;
  return lot.askingWageK <= club.wageBudgetK - club.committedWagesK - floorReserveK;
}

/**
 * A computer-run club's maximum bid for a lot, fixed when the lot opens, or null when it does not want the player. It
 * wants a player while its squad is below the computer target, if it believes the player at least as good as the
 * weaker quarter of its squad less 5, or the player fills a need (a first keeper, a sixth bowler), or few lots are
 * left. It spends from its cash above the reserve: an equal share for each open place, scaled by how good it believes
 * the player is, plus a little for a need. Never above its cash.
 */
export function computerMaxBidK(setup: TieredAuctionSetup, clubIndex: number, club: TieredAuctionClubState, lotIndex: number): number | null {
  const lot = setup.lots[lotIndex]!;
  const input = setup.clubs[clubIndex]!;
  const config = setup.config;
  const slots = config.computerSquadTarget - club.size;
  if (!input.computer || slots <= 0 || !mayBidOnLot(setup, club, lot, config.openingBidK)) return null;
  const believed = lot.believed[clubIndex]!;
  const needKeeper = club.keepers === 0 && lot.keeper;
  const needBowler = club.bowlers < 6 && lot.bowls;
  const sorted = [...club.ownRatings].sort((a, b) => a - b);
  const bar = sorted.length === 0 ? 0 : sorted[Math.floor(sorted.length / 4)]! - 5;
  const lotsLeft = setup.lots.length - lotIndex;
  if (!needKeeper && !needBowler && believed < bar && lotsLeft > 2 * slots) return null;
  const spendableK = Math.max(0, club.cashK - input.reserveK);
  const quality = Math.min(1.5, Math.max(0, (believed - config.computerValueFloorRating) / config.computerValueSpanRating));
  const weight = quality + (needKeeper ? 0.5 : 0) + (needBowler ? 0.25 : 0);
  const r = config.bidRoundingK;
  const maxK = Math.min(club.cashK, Math.floor(((spendableK / slots) * weight) / r) * r);
  return maxK >= config.openingBidK ? maxK : null;
}

function clubState(input: TieredAuctionClubInput): TieredAuctionClubState {
  return {
    teamId: input.teamId, cashK: input.cashK, wageBudgetK: input.wageBudgetK, committedWagesK: input.committedWagesK, size: input.size, keepers: input.keepers, bowlers: input.bowlers,
    ownRatings: [...input.ownRatings], spentK: 0, signed: [],
  };
}

/** Runs an auction from its set-up and the user's decisions so far. Throws on a decision the auction did not ask for. */
export const runTieredAuction: RunTieredAuction = (setup, decisions) => {
  assertAuction(setup.clubs.length > 0 && new Set(setup.clubs.map((c) => c.teamId)).size === setup.clubs.length, "CLUBS");
  const userIndex = setup.managedTeamId === null ? -1 : setup.clubs.findIndex((c) => c.teamId === setup.managedTeamId);
  assertAuction(setup.managedTeamId === null || (userIndex >= 0 && !setup.clubs[userIndex]!.computer), "MANAGED_CLUB");
  assertAuction(setup.clubs.every((c, i) => c.computer === (i !== userIndex)), "COMPUTER_CLUBS");
  const clubs = setup.clubs.map(clubState);
  const results: TieredAuctionLotResult[] = [];
  let used = 0;
  for (let lotIndex = 0; lotIndex < setup.lots.length; lotIndex += 1) {
    const lot = setup.lots[lotIndex]!;
    assertAuction(lot.believed.length === clubs.length, `BELIEVED:${lot.playerId}`);
    const maxima = clubs.map((club, i) => computerMaxBidK(setup, i, club, lotIndex));
    let currentK: number | null = null;
    let leader = -1;
    let bids = 0;
    let user = "";
    let userOut = userIndex < 0;
    const settleComputers = () => {
      for (;;) {
        const nextK = nextTieredAuctionBidK(setup.config, currentK);
        let best = -1;
        maxima.forEach((max, i) => {
          if (i === leader || max === null || max < nextK || !mayBidOnLot(setup, clubs[i]!, lot, nextK)) return;
          if (best < 0 || max > maxima[best]!) best = i;
        });
        if (best < 0) return;
        leader = best; currentK = nextK; bids += 1;
      }
    };
    settleComputers();
    while (!userOut && leader !== userIndex && mayBidOnLot(setup, clubs[userIndex]!, lot, nextTieredAuctionBidK(setup.config, currentK))) {
      const decision = decisions[used];
      if (decision === undefined) {
        return {
          results, clubs, complete: false,
          live: { lotIndex, currentK, leaderTeamId: leader < 0 ? null : clubs[leader]!.teamId, nextK: nextTieredAuctionBidK(setup.config, currentK), bids, user },
        };
      }
      used += 1;
      user += decision;
      if (decision === "D") userOut = true;
      else {
        leader = userIndex; currentK = nextTieredAuctionBidK(setup.config, currentK); bids += 1;
        settleComputers();
      }
    }
    if (leader < 0) {
      results.push({ playerId: lot.playerId, winnerTeamId: null, feeK: 0, bids, user });
      continue;
    }
    const winner = clubs[leader]!;
    const feeK = currentK!;
    winner.cashK -= feeK; winner.spentK += feeK; winner.committedWagesK += lot.askingWageK; winner.size += 1;
    if (lot.keeper) winner.keepers += 1;
    if (lot.bowls) winner.bowlers += 1;
    winner.ownRatings.push(lot.believed[leader]!);
    winner.signed.push(lot.playerId);
    results.push({ playerId: lot.playerId, winnerTeamId: winner.teamId, feeK, bids, user });
  }
  assertAuction(used === decisions.length, `DECISIONS_LEFT_OVER:${decisions.length - used}`);
  return { results, clubs, live: null, complete: true };
};
