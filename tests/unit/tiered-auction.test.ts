/**
 * Plan step 6 (docs/pavilion/step6/STAGE6_AUCTION_ROOM.md; owner items 49 to 55, 72 and 73): the pre-season auction of
 * the three-tier career, without playing a season. The engine's rules on hand-made set-ups (the bid step, cash, squad
 * size and balance, decisions only), then one synthetic rollover of a new world state V12 career with the auction: the
 * signing fees in the cash ledger, every squad's balance, the replay of the same decisions, a rollover that stops for
 * a decision, and the auction room's view, which carries the user's club's scouted ranges and no true rating.
 *
 * The auction room itself (keyboard play, the clock Off, a reload mid-auction) is tests/ui/tiered-career-step6-auction.spec.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type Player } from "@lcxxvi/contracts";
import {
  CLUB_CASH_LEDGER_ENTRY_V3_VERSION, PERSISTENT_WORLD_STATE_V12_VERSION, TieredAuctionRecordV1Schema, type PersistentWorldStateV12, type TieredAuctionDecision,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_AUCTION_CONFIG_PROPOSED_V1 } from "@lcxxvi/data/tiered";
import {
  computerMaxBidK, mayBidOnLot, nextTieredAuctionBidK, runTieredAuction, type TieredAuctionClubState, type TieredAuctionRun, type TieredAuctionSetup,
} from "@lcxxvi/simulation/auction";
import {
  TieredAuctionPending, advanceTieredCareerAtRollover, createNewTieredWorldState, estimatedRoleRating, exactScoutedPlayer, lifecycleIdentityOf, trueScoutedRatings, verifyClubCashLedger, verifyTieredWorldBytes,
  type SeasonEndResult, type TieredTiers,
} from "@lcxxvi/simulation/tiered";
import { auctionRoomView } from "../../apps/web/src/tiered/tiered-auction.js";
import { DROPOUT_SQUAD_STOP, DROPOUT_THRESHOLDS, autoDropReason } from "../../apps/web/src/tiered/auction-dropout.js";
import { ratingsText } from "../../apps/web/src/tiered/tiered-views.js";

const CONFIG = TIERED_AUCTION_CONFIG_PROPOSED_V1;

describe("owner item 73: the bid step", () => {
  it("is 5% of the current bid, at least 25k, rounded to the nearest 5k (a half up), from an opening bid of 0k", () => {
    expect([CONFIG.bidStepPercent, CONFIG.bidStepMinimumK, CONFIG.bidRoundingK, CONFIG.openingBidK]).toEqual([5, 25, 5, 0]);
    const cases: [number | null, number][] = [
      [null, 0], [0, 25], [100, 125], [495, 520], [500, 525], [510, 535], [1000, 1050], [1030, 1080], [1050, 1105], [1010, 1060], [2345, 2460], [10_000, 10_500],
    ];
    for (const [current, next] of cases) expect([current, nextTieredAuctionBidK(CONFIG, current)]).toEqual([current, next]);
  });

  it("refuses a bid that is not a whole number of thousands at or above 0", () => {
    expect(() => nextTieredAuctionBidK(CONFIG, -5)).toThrow(/BID/);
    expect(() => nextTieredAuctionBidK(CONFIG, 1.5)).toThrow(/BID/);
  });
});

/** A small hand-made auction: two computer clubs and the user's club, three lots. */
function smallSetup(overrides: Partial<{ userCashK: number; managed: string | null }> = {}): TieredAuctionSetup {
  const managed = overrides.managed === undefined ? "u" : overrides.managed;
  const club = (teamId: string, cashK: number) => ({
    teamId, computer: teamId !== managed, cashK, wageBudgetK: 5000, committedWagesK: 3000, size: 17, keepers: 1, bowlers: 6, ownRatings: Array.from({ length: 17 }, (_, i) => 40 + i), reserveK: 0,
  });
  return {
    config: CONFIG, seasonNumber: 2, managedTeamId: managed, minWageK: 50, squadMin: 18, squadMax: 22,
    clubs: [club("a", 1000), club("b", 600), club("u", overrides.userCashK ?? 2000)],
    lots: [
      { playerId: "p1", keeper: false, bowls: true, askingWageK: 100, believed: [70, 65, 60] },
      { playerId: "p2", keeper: true, bowls: false, askingWageK: 100, believed: [30, 30, 30] },
      { playerId: "p3", keeper: false, bowls: false, askingWageK: 100, believed: [80, 75, 50] },
    ],
  };
}

const state = (c: Partial<TieredAuctionClubState>): TieredAuctionClubState => ({
  teamId: "x", cashK: 1000, wageBudgetK: 5000, committedWagesK: 3000, size: 20, keepers: 1, bowlers: 6, ownRatings: [], spentK: 0, signed: [], ...c,
});
const lot = (keeper: boolean, bowls: boolean) => ({ playerId: "p", keeper, bowls, askingWageK: 100, believed: [50] });

describe("owner items 51 and 55: who may bid", () => {
  const setup = smallSetup();

  it("pays from cash only, with no ceiling beyond it", () => {
    expect(mayBidOnLot(setup, state({ cashK: 500 }), lot(false, false), 500)).toBe(true);
    expect(mayBidOnLot(setup, state({ cashK: 500 }), lot(false, false), 505)).toBe(false);
    expect(mayBidOnLot(setup, state({ cashK: 0 }), lot(false, false), 0)).toBe(true);
  });

  it("keeps the wage within the wage budget, with the minimum wage kept back for each place still needed to reach 18", () => {
    expect(mayBidOnLot(setup, state({ committedWagesK: 4900 }), lot(false, false), 0)).toBe(true);
    expect(mayBidOnLot(setup, state({ committedWagesK: 4901 }), lot(false, false), 0)).toBe(false);
    // 15 players: after this one two more places to 18, 100k kept back.
    expect(mayBidOnLot(setup, state({ size: 15, committedWagesK: 4800 }), lot(false, false), 0)).toBe(true);
    expect(mayBidOnLot(setup, state({ size: 15, committedWagesK: 4801 }), lot(false, false), 0)).toBe(false);
  });

  it("stays within 22 and can always still complete a keeper and five bowling-capable players (B4a)", () => {
    expect(mayBidOnLot(setup, state({ size: 22 }), lot(true, true), 0)).toBe(false);
    expect(mayBidOnLot(setup, state({ size: 21, keepers: 0 }), lot(false, false), 0)).toBe(false);
    expect(mayBidOnLot(setup, state({ size: 21, keepers: 0 }), lot(true, false), 0)).toBe(true);
    expect(mayBidOnLot(setup, state({ size: 20, bowlers: 3 }), lot(false, false), 0)).toBe(false);
    expect(mayBidOnLot(setup, state({ size: 20, bowlers: 3 }), lot(false, true), 0)).toBe(true);
    expect(mayBidOnLot(setup, state({ size: 19, keepers: 0, bowlers: 3 }), lot(false, true), 0)).toBe(true);
    expect(mayBidOnLot(setup, state({ size: 20, keepers: 0, bowlers: 3 }), lot(false, true), 0)).toBe(false);
  });

  it("a computer club never bids above its cash, and wants no player once its squad is at the computer target", () => {
    const s = smallSetup({ managed: null });
    s.clubs.forEach((c, i) => {
      const max = computerMaxBidK(s, i, state({ ...c, ownRatings: [...c.ownRatings], size: c.size }), 0);
      if (max !== null) expect(max).toBeLessThanOrEqual(c.cashK);
    });
    expect(computerMaxBidK(s, 0, state({ cashK: 1000, size: CONFIG.computerSquadTarget }), 0)).toBeNull();
  });
});

describe("owner items 53 and 54: the auction records decisions, never timing", () => {
  it("waits for the user's decision on a lot the user may bid on, and replays the same decisions to the same result", () => {
    const setup = smallSetup();
    const waiting = runTieredAuction(setup, []);
    expect(waiting.complete).toBe(false);
    expect(waiting.live).not.toBeNull();
    const decisions: TieredAuctionDecision[] = [];
    let run: TieredAuctionRun = waiting;
    while (!run.complete) { decisions.push(decisions.length % 3 === 2 ? "D" : "B"); run = runTieredAuction(setup, decisions); }
    expect(canonicalJson(runTieredAuction(setup, [...decisions]))).toBe(canonicalJson(run));
    for (const r of run.results) expect(r.user).toMatch(/^B*D?$/);
    expect(run.results.map((r) => r.user).join("")).toBe(decisions.join(""));
    expect(() => runTieredAuction(setup, [...decisions, "B"])).toThrow(/DECISIONS_LEFT_OVER/);
  });

  it("a lot whose clock runs out is a drop-out: the same decision as Drop out, and the computer clubs bid the same either way", () => {
    // The page sends D when the clock runs out; the engine sees only the decision, so a timed-out lot and a lot the
    // user dropped out of are one and the same record.
    const setup = smallSetup();
    const live = runTieredAuction(setup, []).live!;
    const out = runTieredAuction(setup, ["D"]);
    expect(out.results[live.lotIndex]!.user).toBe("D");
    expect(out.results[live.lotIndex]!.winnerTeamId).not.toBe("u");
    // With the user out of every lot, each lot ends as it does in a computer-only auction of the same clubs.
    const allOut: TieredAuctionDecision[] = [];
    let run = runTieredAuction(setup, allOut);
    while (!run.complete) { allOut.push("D"); run = runTieredAuction(setup, allOut); }
    const computersOnly = runTieredAuction({ ...smallSetup({ managed: null }), clubs: setup.clubs.slice(0, 2).map((c) => ({ ...c, computer: true })), lots: setup.lots.map((l) => ({ ...l, believed: l.believed.slice(0, 2) })) }, []);
    expect(run.results.map((r) => [r.playerId, r.winnerTeamId, r.feeK])).toEqual(computersOnly.results.map((r) => [r.playerId, r.winnerTeamId, r.feeK]));
  });

  it("refuses a decision the auction did not ask for", () => {
    const computerOnly = smallSetup({ managed: null });
    expect(runTieredAuction(computerOnly, []).complete).toBe(true);
    expect(() => runTieredAuction(computerOnly, ["B"])).toThrow(/DECISIONS_LEFT_OVER/);
  });
});

// ----- One synthetic rollover of a new world state V12 career -------------------------------------------------------

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const MANAGED = "team-17";
const created = createNewTieredWorldState({
  worldId: "world-step6-unit", careerId: "career-step6-unit", baseSeed: "lcxxvi-step6-auction-unit-v1", startDate: "2027-03-01", world, nationPack,
  controlledTeamId: MANAGED, worldStateVersion: PERSISTENT_WORLD_STATE_V12_VERSION,
}).state as PersistentWorldStateV12;
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => [...t.teamIds]) as unknown as TieredTiers;
const TIER_IDS = ["tier-1", "tier-2", "tier-3"] as const;

function syntheticEnd(order: TieredTiers): SeasonEndResult {
  const [t1, t2, t3] = order as [string[], string[], string[]];
  const sort = (list: string[]) => [...list].sort();
  const move = (ids: string[], ranks: number[], from: number, to: number, direction: "PROMOTED" | "RELEGATED") =>
    ids.map((teamId, i) => ({ teamId, fromTierId: TIER_IDS[from]!, toTierId: TIER_IDS[to]!, direction, finalRank: ranks[i]! }));
  return {
    championTeamId: t1[0]!, tierWinners: [t1[0]!, t2[0]!, t3[0]!],
    movements: [move(t1.slice(6), [7, 8], 0, 1, "RELEGATED"), move(t2.slice(0, 2), [1, 2], 1, 0, "PROMOTED"), move(t2.slice(6), [7, 8], 1, 2, "RELEGATED"), move(t3.slice(0, 2), [1, 2], 2, 1, "PROMOTED")].flat(),
    nextTiers: [sort([...t1.slice(0, 6), ...t2.slice(0, 2)]), sort([...t1.slice(6), ...t2.slice(2, 6), ...t3.slice(0, 2)]), sort([...t2.slice(6), ...t3.slice(2)])],
  };
}

const stats = created.lifecycle.activeWorld.players.map((p, i) => ({
  playerId: p.playerId, matches: 10, runs: p.role === "BOWLER" ? 40 : 150 + (i % 7) * 20, wickets: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 8 + (i % 5) : 0,
  ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0,
}));

function rollover(auction: Parameters<typeof advanceTieredCareerAtRollover>[0]["auction"]) {
  return advanceTieredCareerAtRollover({
    lifecycle: created.lifecycle, economy: created.economy, worldIdentity: lifecycleIdentityOf(created.worldIdentity), fromSeasonNumber: 1, toSeasonNumber: 2,
    closedCalendarYear: 2027, nextCalendarYear: 2028, rolloverDate: "2028-03-01", seasonTiers: TIERS, end: syntheticEnd(TIERS), finalTables: TIERS,
    seasonPlayerStats: stats, managedTeamId: MANAGED, scouting: { state: created.scouting, seasonSeen: new Map() }, ...(auction ? { auction } : {}),
  });
}

describe("one synthetic rollover with the auction (a new world state V12 career)", () => {
  // The set-up, from a rollover that stops at the auction; then a scripted user (bid while the next bid is 300k or
  // less and the club believes the player 50 or better) decides each lot the auction asks about.
  let setup: TieredAuctionSetup | null = null;
  try {
    rollover({ run: (s) => { setup = s; throw new Error("SEEN"); }, config: CONFIG, decisions: [] });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "SEEN") throw error;
  }
  const s = setup as unknown as TieredAuctionSetup;
  const userIndex = s.clubs.findIndex((c) => c.teamId === MANAGED);
  const decisions: TieredAuctionDecision[] = [];
  const asked: TieredAuctionRun[] = [];
  let run = runTieredAuction(s, decisions);
  while (!run.complete) {
    asked.push(run);
    const live = run.live!;
    decisions.push(live.nextK <= 300 && s.lots[live.lotIndex]!.believed[userIndex]! >= 50 ? "B" : "D");
    run = runTieredAuction(s, decisions);
  }
  const rolled = rollover({ run: runTieredAuction, config: CONFIG, decisions });

  it("auctions the free agents and the unrenewed players, each once, with every club but the user's computer-run", () => {
    expect(s.lots.length).toBeGreaterThan(40);
    expect(new Set(s.lots.map((l) => l.playerId)).size).toBe(s.lots.length);
    expect(s.clubs).toHaveLength(24);
    expect(s.clubs.filter((c) => !c.computer).map((c) => c.teamId)).toEqual([MANAGED]);
    expect(asked.length).toBeGreaterThan(0);
  });

  it("charges each fee once to the winner's cash as an auction signing fee (cash ledger entry V3), matching the sealed record", () => {
    const record = TieredAuctionRecordV1Schema.parse(rolled.auctionRecord);
    expect(record.lots.map((l) => l.playerId)).toEqual(s.lots.map((l) => l.playerId));
    const fees = rolled.economy.cash.ledger.filter((e) => e.type === "AUCTION_SIGNING_FEE");
    for (const e of fees) expect(e.ledgerEntryVersion).toBe(CLUB_CASH_LEDGER_ENTRY_V3_VERSION);
    expect(fees.map((e) => [e.teamId, e.debitK])).toEqual(record.lots.filter((l) => l.winnerTeamId !== null && l.feeK > 0).map((l) => [l.winnerTeamId, l.feeK]));
    const balances = verifyClubCashLedger(rolled.economy.cash);
    expect([...balances.values()].every((b) => b >= 0)).toBe(true);
    // Each sold player is under contract at the winner, on his asking wage.
    for (const l of record.lots.filter((x) => x.winnerTeamId !== null)) {
      const contract = rolled.economy.contracts.find((c) => c.playerId === l.playerId)!;
      expect(contract.teamId).toBe(l.winnerTeamId);
      expect(contract.annualWageK).toBe(s.lots.find((x) => x.playerId === l.playerId)!.askingWageK);
    }
    for (const l of record.lots.filter((x) => x.winnerTeamId === null)) expect(rolled.economy.freeAgents.some((f) => f.playerId === l.playerId)).toBe(true);
  });

  it("leaves every squad between 18 and 22 with a keeper and five bowling-capable players, and every club within its wage budget", () => {
    const byId = new Map(rolled.lifecycle.activeWorld.players.map((p) => [p.playerId, p]));
    for (const team of rolled.lifecycle.activeWorld.teams) {
      const players = team.squadIds.map((id) => byId.get(id)!);
      expect([team.teamId, players.length >= 18 && players.length <= 22]).toEqual([team.teamId, true]);
      expect([team.teamId, players.some((p) => p.role === "KEEPER"), players.filter(isBowlingCapable).length >= 5]).toEqual([team.teamId, true, true]);
    }
    for (const b of rolled.economy.clubBudgets) expect(b.committedWagesK + b.deadCapWagesK).toBeLessThanOrEqual(b.annualWageBudgetK);
  });

  it("gives the same squads, cash and record when the same decisions are replayed", () => {
    const again = rollover({ run: runTieredAuction, config: CONFIG, decisions: [...decisions] });
    expect([again.economy.economySha256, again.lifecycle.lifecycleSha256, again.auctionRecord!.recordSha256])
      .toEqual([rolled.economy.economySha256, rolled.lifecycle.lifecycleSha256, rolled.auctionRecord!.recordSha256]);
  });

  it("stops for the next decision when the decisions run out, and refuses an auction on an economy without one", () => {
    expect(() => rollover({ run: runTieredAuction, config: CONFIG, decisions: decisions.slice(0, -1) })).toThrow(TieredAuctionPending);
    expect(() => rollover(undefined)).toThrow();
  });

  it("the auction room's view holds the user's club's scouted ranges and names, never a true rating or another club's belief", () => {
    const players = new Map<string, Player>([
      // The players as they are for the new season (after the rollover's development), which is what the ranges hold.
      ...rolled.lifecycle.activeWorld.players.map((p) => [p.playerId, p] as const), ...rolled.economy.freeAgents.map((f) => [f.playerId, f.player] as const),
    ]);
    const own = new Set(created.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)!.squadIds);
    for (const [i, at] of asked.entries()) {
      const view = auctionRoomView(s, at, decisions.slice(0, i), 2028, (id) => id);
      const text = canonicalJson(view);
      for (const key of ["believed", "ratings", "skills", "defence", "timing", "power", "control", "movement", "ownRatings", "reserveK"]) expect(text).not.toContain(`"${key}"`);
      const input = s.lots[at.live!.lotIndex]!;
      const scouted = input.shown!.managedScouted!;
      expect(view.lot!.scouted).toBe(ratingsText(scouted));
      const player = players.get(input.playerId);
      if (player && !own.has(player.playerId)) {
        expect(scouted.exact).toBe(false);
        const truth = trueScoutedRatings(player);
        for (const k of ["batting", "bowling", "fielding", "keeping"] as const) {
          const r = scouted.ratings[k];
          expect(r[0] <= truth[k] && truth[k] <= r[1]).toBe(true);
          expect(r[1]).toBeGreaterThan(r[0]);
        }
      }
      expect(view.lot!.nextK).toBe(at.live!.nextK);
      expect(view.clubs).toHaveLength(24);
    }
    const done = auctionRoomView(s, run, decisions, 2028, (id) => id);
    expect(done.complete).toBe(true);
    expect(done.lot).toBeNull();
    expect(done.summary.feesK).toBe(rolled.auctionRecord!.lots.reduce((t, l) => t + l.feeK, 0));
  });
});

// ----- Stage 7E: the auction drop-out control (owner items 100 to 103) ---------------------------------------------------

describe("stage 7E, items 100 to 102: when the auction room drops out for the player", () => {
  const ask = { estimate: 60, needed: false };
  it("offers the threshold off by default and at 40, 50, 55, 60 and 65, and stops the squad at the computer clubs' target of 20", () => {
    expect([...DROPOUT_THRESHOLDS]).toEqual([40, 50, 55, 60, 65]);
    expect([DROPOUT_SQUAD_STOP, CONFIG.computerSquadTarget]).toEqual([20, 20]);
    expect(autoDropReason(ask, 0, null, false)).toBeNull();
  });

  it("answers D below the threshold and asks at or above it", () => {
    for (const t of DROPOUT_THRESHOLDS) {
      expect(autoDropReason({ estimate: t - 1, needed: false }, 10, t, false)).toBe("threshold");
      expect(autoDropReason({ estimate: t, needed: false }, 10, t, false)).toBeNull();
    }
    expect(autoDropReason({ estimate: null, needed: false }, 10, 65, false)).toBeNull();
  });

  it("answers D once the squad has 20 players, except on a player the squad still needs for its keeper or bowlers", () => {
    expect(autoDropReason(ask, 19, null, false)).toBeNull();
    expect(autoDropReason(ask, 20, null, false)).toBe("squad");
    expect(autoDropReason(ask, 21, 40, false)).toBe("squad");
    expect(autoDropReason({ estimate: 60, needed: true }, 20, null, false)).toBeNull();
    expect(autoDropReason({ estimate: 60, needed: true }, 20, 55, false)).toBeNull();
    // Item 105: a needed player is always asked about, whatever the threshold, at any squad size.
    expect(autoDropReason({ estimate: 50, needed: true }, 20, 55, false)).toBeNull();
    expect(autoDropReason({ estimate: 30, needed: true }, 10, 65, false)).toBeNull();
  });

  it("answers D on every decision once the player chooses to drop out of the rest", () => {
    expect(autoDropReason({ estimate: 90, needed: true }, 0, null, true)).toBe("rest");
    expect(autoDropReason({ estimate: 90, needed: false }, 20, 40, true)).toBe("rest");
  });

  it("the lot's view gives the managed club's need for a first keeper or a sixth bowler (the computer clubs' rule, item 75)", () => {
    const base = smallSetup();
    const keeperless = { ...base, clubs: base.clubs.map((c) => (c.teamId === "u" ? { ...c, keepers: 0, bowlers: 6 } : c)) };
    const lots = [{ ...base.lots[1]!, believed: [30, 30, 30] }, { ...base.lots[0]!, believed: [10, 10, 10] }];
    const setup: TieredAuctionSetup = { ...keeperless, lots };
    const keeperLot = runTieredAuction(setup, []);
    expect(keeperLot.live?.lotIndex).toBe(0);
    expect(auctionRoomView(setup, keeperLot, [], 2028, (id) => id).lot).toMatchObject({ needed: true, yourEstimate: 30 });
    const bowlerLot = runTieredAuction(setup, ["D"]);
    expect(bowlerLot.live?.lotIndex).toBe(1);
    expect(auctionRoomView(setup, bowlerLot, ["D"], 2028, (id) => id).lot).toMatchObject({ needed: false, yourEstimate: 10 });
    const fiveBowlers = { ...setup, clubs: setup.clubs.map((c) => (c.teamId === "u" ? { ...c, bowlers: 5 } : c)) };
    expect(auctionRoomView(fiveBowlers, runTieredAuction(fiveBowlers, ["D"]), ["D"], 2028, (id) => id).lot!.needed).toBe(true);
  });
});

describe("stage 7E, items 101 and 103: the drop-out control on one synthetic rollover", () => {
  let setup: TieredAuctionSetup | null = null;
  try {
    rollover({ run: (x) => { setup = x; throw new Error("SEEN"); }, config: CONFIG, decisions: [] });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "SEEN") throw error;
  }
  const s = setup as unknown as TieredAuctionSetup;
  const userIndex = s.clubs.findIndex((c) => c.teamId === MANAGED);
  /** A scripted player: bids while the next bid is 300k or less on a player believed 50 or better, else drops out. */
  const player = (live: NonNullable<TieredAuctionRun["live"]>): TieredAuctionDecision => (live.nextK <= 300 && s.lots[live.lotIndex]!.believed[userIndex]! >= 50 ? "B" : "D");
  /** The room's loop: the view of each decision, the automatic answer if any, else the scripted player's. */
  function play(threshold: number | null, restFrom: number | null) {
    const decisions: TieredAuctionDecision[] = [];
    const reasons: (string | null)[] = [];
    let run = runTieredAuction(s, decisions);
    while (!run.complete) {
      const view = auctionRoomView(s, run, decisions, 2028, (id) => id);
      const size = view.clubs.find((c) => c.isUser)!.size;
      const why = autoDropReason({ estimate: view.lot!.yourEstimate, needed: view.lot!.needed }, size, threshold, restFrom !== null && decisions.length >= restFrom);
      reasons.push(why);
      decisions.push(why ? "D" : player(run.live!));
      run = runTieredAuction(s, decisions);
    }
    return { decisions, reasons, run };
  }

  it("shows the managed club's believed role rating from its own scouted ranges, never a true rating", () => {
    const players = new Map<string, Player>(rollover({ run: runTieredAuction, config: CONFIG, decisions: play(null, 0).decisions }).economy.freeAgents.map((f) => [f.playerId, f.player] as const));
    let differs = 0;
    for (let i = 0, run = runTieredAuction(s, []), d: TieredAuctionDecision[] = []; !run.complete; d = [...d, "D"], run = runTieredAuction(s, d), i += 1) {
      const view = auctionRoomView(s, run, d, 2028, (id) => id);
      const input = s.lots[run.live!.lotIndex]!;
      expect(view.lot!.yourEstimate).toBe(input.believed[userIndex]);
      expect(view.lot!.yourEstimate).toBe(estimatedRoleRating(input.shown!.role as Player["role"], input.shown!.managedScouted!));
      const p = players.get(input.playerId);
      if (p && view.lot!.yourEstimate !== estimatedRoleRating(p.role, exactScoutedPlayer(p))) differs += 1;
    }
    // The scouts' estimate is not the truth for at least some unsold free agents (ranges, not exact values).
    expect(differs).toBeGreaterThan(0);
  });

  it("an automatic drop-out is an ordinary D: the same decisions, run and sealed record as the player pressing Drop out at the same points", () => {
    const auto = play(55, null);
    expect(auto.reasons.some((r) => r === "threshold")).toBe(true);
    // The player pressing D by hand where the room answered for them.
    const byHand: TieredAuctionDecision[] = [];
    let run = runTieredAuction(s, byHand);
    let i = 0;
    while (!run.complete) { byHand.push(auto.reasons[i] ? "D" : player(run.live!)); i += 1; run = runTieredAuction(s, byHand); }
    expect(byHand).toEqual(auto.decisions);
    expect(canonicalJson(run)).toBe(canonicalJson(auto.run));
    const a = rollover({ run: runTieredAuction, config: CONFIG, decisions: auto.decisions });
    const b = rollover({ run: runTieredAuction, config: CONFIG, decisions: byHand });
    expect(a.auctionRecord!.recordSha256).toBe(b.auctionRecord!.recordSha256);
    expect(a.economy.economySha256).toBe(b.economy.economySha256);
  });

  it("drops out of every decision after the player chooses to drop out of the rest, and asks fewer decisions with a threshold", () => {
    const none = play(null, null);
    const rest = play(null, 3);
    expect(rest.reasons.slice(0, 3)).toEqual([null, null, null]);
    expect(rest.reasons.slice(3).every((r) => r === "rest")).toBe(true);
    expect(rest.decisions.slice(3).every((d) => d === "D")).toBe(true);
    const asked = (x: { reasons: (string | null)[] }) => x.reasons.filter((r) => r === null).length;
    expect(asked(play(55, null))).toBeLessThan(asked(none));
  });
});
