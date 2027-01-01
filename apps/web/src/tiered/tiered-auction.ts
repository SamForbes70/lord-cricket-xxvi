import { runTieredAuction, type TieredAuctionRun, type TieredAuctionSetup } from "@lcxxvi/simulation/auction";
import type { TieredAuctionDecision } from "@lcxxvi/contracts/tiered";
import { ratingsText, type ClubFigures } from "./tiered-views.js";

/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner items 49 to 55, 72 and 73): the auction room's engine
 * and view, in their own chunk. The career worker loads this module with `import()` the first time the player opens
 * the auction room, so the auction engine is not part of the worker's first load. It runs inside the career worker:
 * the set-up holds what every club believes of every lot, and only the user's own club's scouted ranges leave the
 * worker, as text, with the role rating it believes from them (stage 7E, item 101) (owner item 54: no true rating, and
 * no other club's belief, is ever sent to the page).
 */
export { runTieredAuction };

export type AuctionClubView = { teamId: string; name: string; isUser: boolean; cashK: number; size: number; needs: string };
export type AuctionLotView = {
  playerId: string; name: string; roleText: string; age: number | null; lastClub: string; askingWageK: number; scouted: string;
  currentK: number | null; leader: string | null; leaderIsUser: boolean; nextK: number;
  /**
   * Stage 7E (items 101 and 102): the role rating the user's club believes the player has, from its own scouted ranges
   * (the estimate the computer clubs bid on, never a true rating), and whether its squad still needs him for a first
   * keeper or a sixth bowler (the computer clubs' need rule, item 75).
   */
  yourEstimate: number | null; needed: boolean;
  /** Stage 8B (item 162): the traits the user's club knows of him (item 160); absent without traits. */
  character?: string;
  /** His recorded club matches, which are public; null when there are none. */
  figures: ClubFigures | null;
};
export type AuctionResultView = { lotNumber: number; name: string; outcome: string; yours: boolean };
export type AuctionRoomView = {
  seasonNumber: number;
  /** One-based number of the lot under the hammer (the lot count when the auction is complete). */
  lotNumber: number;
  lotCount: number;
  complete: boolean;
  /** The lot awaiting the user's decision; null when complete. */
  lot: AuctionLotView | null;
  yourCashK: number;
  clubs: AuctionClubView[];
  /** Every lot settled so far, the latest first. */
  results: AuctionResultView[];
  summary: { sold: number; unsold: number; feesK: number; topFee: string; yours: string[] };
  /** Decisions recorded so far (bids and drop-outs). */
  decisions: number;
};

const ROLE_TEXT: Record<string, string> = { KEEPER: "Wicketkeeper", BOWLER: "Bowler", ALLROUNDER: "All-rounder", BATTER: "Batter" };

/** Plain words for what a club still needs to field a legal squad (B4a: a keeper and five bowling-capable players). */
function needsText(setup: TieredAuctionSetup, club: { size: number; keepers: number; bowlers: number }): string {
  const parts: string[] = [];
  if (club.keepers === 0) parts.push("a keeper");
  if (club.bowlers < 5) parts.push(`${5 - club.bowlers} bowler${5 - club.bowlers === 1 ? "" : "s"}`);
  const toFloor = setup.squadMin - club.size;
  if (toFloor > 0) parts.push(`${toFloor} player${toFloor === 1 ? "" : "s"} to reach ${setup.squadMin}`);
  if (parts.length === 0) return club.size >= setup.squadMax ? "Squad full" : "Nothing needed";
  return `Needs ${parts.join(", ")}`;
}

export function auctionRoomView(
  setup: TieredAuctionSetup, run: TieredAuctionRun, decisions: readonly TieredAuctionDecision[], calendarYear: number, teamName: (teamId: string) => string, characterOf?: (playerId: string) => string,
  figuresOf: (playerId: string) => ClubFigures | null = () => null,
): AuctionRoomView {
  const userId = setup.managedTeamId;
  const nameOf = (i: number) => setup.lots[i]!.shown?.name ?? setup.lots[i]!.playerId;
  const results: AuctionResultView[] = run.results.map((r, i) => ({
    lotNumber: i + 1, name: nameOf(i), yours: r.winnerTeamId !== null && r.winnerTeamId === userId,
    outcome: r.winnerTeamId === null ? "Unsold, stays a free agent" : `${teamName(r.winnerTeamId)} for ${r.feeK.toLocaleString("en-AU")}k`,
  })).reverse();
  const sold = run.results.filter((r) => r.winnerTeamId !== null);
  const top = sold.reduce<(typeof sold)[number] | null>((best, r) => (best === null || r.feeK > best.feeK ? r : best), null);
  const live = run.live;
  const userAt = setup.clubs.findIndex((c) => c.teamId === userId);
  const you = run.clubs.find((c) => c.teamId === userId);
  let lot: AuctionLotView | null = null;
  if (live) {
    const input = setup.lots[live.lotIndex]!;
    const shown = input.shown;
    const born = shown ? Number(shown.birthDate.slice(0, 4)) : NaN;
    lot = {
      playerId: input.playerId, name: nameOf(live.lotIndex), roleText: ROLE_TEXT[shown?.role ?? ""] ?? (input.keeper ? "Wicketkeeper" : input.bowls ? "Bowler" : "Batter"),
      age: Number.isFinite(born) ? calendarYear - born : null, lastClub: shown?.previousTeamId ? teamName(shown.previousTeamId) : "None",
      askingWageK: input.askingWageK, scouted: shown?.managedScouted ? ratingsText(shown.managedScouted) : "Not scouted",
      currentK: live.currentK, leader: live.leaderTeamId === null ? null : teamName(live.leaderTeamId), leaderIsUser: live.leaderTeamId !== null && live.leaderTeamId === userId,
      nextK: live.nextK, yourEstimate: userAt < 0 ? null : input.believed[userAt]!,
      needed: !!you && ((you.keepers === 0 && input.keeper) || (you.bowlers < 6 && input.bowls)),
      figures: figuresOf(input.playerId),
      ...(characterOf ? { character: characterOf(input.playerId) } : {}),
    };
  }
  return {
    seasonNumber: setup.seasonNumber, lotNumber: live ? live.lotIndex + 1 : setup.lots.length, lotCount: setup.lots.length, complete: run.complete, lot,
    yourCashK: you?.cashK ?? 0,
    clubs: run.clubs.map((c) => ({ teamId: c.teamId, name: teamName(c.teamId), isUser: c.teamId === userId, cashK: c.cashK, size: c.size, needs: needsText(setup, c) })),
    results,
    summary: {
      sold: sold.length, unsold: run.results.length - sold.length, feesK: sold.reduce((s, r) => s + r.feeK, 0),
      topFee: top && top.feeK > 0 ? `${nameOf(run.results.indexOf(top))} to ${teamName(top.winnerTeamId!)} for ${top.feeK.toLocaleString("en-AU")}k` : "None",
      yours: results.filter((r) => r.yours).map((r) => `${r.name} (${r.outcome.split(" for ")[1] ?? "no fee"})`),
    },
    decisions: decisions.length,
  };
}
