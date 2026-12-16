/**
 * Plan step 7, stage 7F (docs/pavilion/step7/STAGE7F_RENEWALS.md; owner items 107 to 114): the managed club's own
 * renewals in the three-tier career, without playing a season. One synthetic rollover (the season end of
 * tests/unit/tiered-targeting.test.ts) of a new world state V14 career, with the user's choices: keeps of 1, 2 and 3
 * seasons at the asking wage, a player let go and a kept player who refuses (both into the auction pool), the players
 * left undecided renewed by the computer clubs' rule, the two limits of item 111, the seeded 10% refusal of item 112,
 * the same world for the same seed and choices, and the renewal screen's view (the managed club's players only, no
 * skills). A world state V13 career's rollover is pinned bit-for-bit to the one before stage 7F (item 113), and the
 * V13 to V14 upgrade at a season opening is checked, with an export V15 that imports byte-stable. About 30 s.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V15_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V13_VERSION, PERSISTENT_WORLD_STATE_V14_VERSION, TIERED_RENEWAL_REFUSAL_PERCENT,
  type PersistentWorldStateV13, type PersistentWorldStateV14, type TieredAuctionDecision, type TieredRenewalDecision,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_AUCTION_CONFIG_PROPOSED_V1 } from "@lcxxvi/data/tiered";
import { runTieredAuction, type TieredAuctionSetup } from "@lcxxvi/simulation/auction";
import { canonicalStateBytes, sha256Hex } from "@lcxxvi/simulation";
import {
  TieredRenewalsPending, advanceTieredCareerAtRollover, createNewTieredWorldState, lifecycleIdentityOf, migrateTieredWorldStateV13ToV14, tieredRenewalLimitBreach,
  tieredRenewalRefuses, verifyTieredWorldBytes, type SeasonEndResult, type TieredRenewalSetup, type TieredTiers,
} from "@lcxxvi/simulation/tiered";
import { parseZip } from "@lcxxvi/persistence";
import { MemoryTieredWorldStore, TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { renewalsView } from "../../apps/web/src/tiered/tiered-runtime.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const MANAGED = "team-17";
// On this seed one of the club's players who can renew at season 2's opening (p336) refuses a renewal.
const CAREER = {
  worldId: "world-stage7f-unit", careerId: "career-stage7f-unit", baseSeed: "lcxxvi-stage7f-renewals-unit-v5", startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED,
} as const;
const BIG = 1024 * 1024 * 1024;
const ROUNDS = T20_TIERED_LEAGUE_COMPETITION.tierLeague.rounds;
const created14 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V14_VERSION });
const v14 = created14.state as PersistentWorldStateV14;
const v13 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V13_VERSION }).state as PersistentWorldStateV13;
// The V13 career whose rollover is pinned to the one before stage 7F.
const v13Pinned = createNewTieredWorldState({ ...CAREER, baseSeed: "lcxxvi-stage7f-renewals-unit-v1", worldStateVersion: PERSISTENT_WORLD_STATE_V13_VERSION }).state as PersistentWorldStateV13;

// The synthetic season end of tests/unit/tiered-auction.test.ts.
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
const stats = v14.lifecycle.activeWorld.players.map((p, i) => ({
  playerId: p.playerId, matches: 10, runs: p.role === "BOWLER" ? 40 : 150 + (i % 7) * 20, wickets: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 8 + (i % 5) : 0,
  ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0,
}));
type Renewals = { decisions: readonly TieredRenewalDecision[] | null };
const SEEN = new Error("SEEN");

function rollover(state: PersistentWorldStateV13 | PersistentWorldStateV14, decisions: TieredAuctionDecision[], renewals?: Renewals, run: typeof runTieredAuction = runTieredAuction) {
  return advanceTieredCareerAtRollover({
    lifecycle: state.lifecycle, economy: state.economy, worldIdentity: lifecycleIdentityOf(state.worldIdentity), fromSeasonNumber: 1, toSeasonNumber: 2,
    closedCalendarYear: 2027, nextCalendarYear: 2028, rolloverDate: "2028-03-01", seasonTiers: TIERS, end: syntheticEnd(TIERS), finalTables: TIERS,
    seasonPlayerStats: stats, managedTeamId: MANAGED, scouting: { state: state.scouting, seasonSeen: new Map(), seasonRounds: ROUNDS },
    auction: { run, config: TIERED_AUCTION_CONFIG_PROPOSED_V1, decisions }, ...(renewals ? { renewals } : {}),
  });
}
/** The auction's set-up after the renewals (the user then drops out of every lot). */
function auctionSetup(state: PersistentWorldStateV13 | PersistentWorldStateV14, renewals?: Renewals): TieredAuctionSetup {
  let setup: TieredAuctionSetup | null = null;
  try {
    rollover(state, [], renewals, (s) => { setup = s; throw SEEN; });
  } catch (error) {
    if (error !== SEEN) throw error;
  }
  return setup!;
}
function fullRollover(state: PersistentWorldStateV13 | PersistentWorldStateV14, renewals?: Renewals) {
  const setup = auctionSetup(state, renewals);
  const decisions: TieredAuctionDecision[] = [];
  while (!runTieredAuction(setup, decisions).complete) decisions.push("D");
  return { setup, result: rollover(state, decisions, renewals) };
}
function renewalSetup(): TieredRenewalSetup {
  try {
    rollover(v14, [], { decisions: null }, () => { throw new Error("LC_AUCTION_NOT_REACHED"); });
  } catch (error) {
    if (error instanceof TieredRenewalsPending) return error.setup;
    throw error;
  }
  throw new Error("The renewals were not reached.");
}

describe("item 113: a world state V13 career keeps the computer's renewals, bit for bit", () => {
  it("is the rollover before stage 7F (hashes measured on main at 29cc7f0 with this exact rollover)", () => {
    const { setup, result } = fullRollover(v13Pinned);
    expect(sha256Hex(canonicalStateBytes(canonicalJson(setup)))).toBe("e8e8ceb54727fcabe75f3e364998ed9f77a4e23321e4ab0ed3858c8d67d2c185");
    expect(sha256Hex(canonicalStateBytes([result.economy, result.lifecycle]))).toBe("5313d655f9871b3cf41db28ffe53a7cc73a721ca0f904ac3b86e10105a93e43b");
    expect(result.renewalRecord).toBeNull();
    expect(result.transitionSummary.humanRenewedCount).toBe(0);
  });
});

describe("items 107 to 112: the managed club's renewals in a world state V14 career", () => {
  const setup = renewalSetup();
  const ids = setup.candidates.map((c) => c.player.playerId);
  const refuser = setup.candidates.find((c) => c.refuses)!;
  // The three cheapest of those who sign, kept for 1, 2 and 3 seasons; the next one let go; the refuser kept for 1.
  const signers = setup.candidates.filter((c) => !c.refuses).sort((a, b) => a.askingWageK - b.askingWageK || (a.player.playerId < b.player.playerId ? -1 : 1));
  const [k1, k2, k3, gone] = signers;
  const chosen: TieredRenewalDecision[] = [[k1!.player.playerId, 1], [k2!.player.playerId, 2], [k3!.player.playerId, 3], [gone!.player.playerId, 0], [refuser.player.playerId, 1]];
  const run = fullRollover(v14, { decisions: chosen });
  const again = fullRollover(v14, { decisions: [...chosen].reverse() });

  it("stops at the renewals with the club's expiring players, by player id, its limits and the seeded refusals (item 110)", () => {
    // Every expiring contract of the club, but for the players who retire at this season end.
    const expiring = v14.economy.contracts.filter((c) => c.teamId === MANAGED && c.expiresAfterSeasonNumber <= 1).map((c) => c.playerId).sort();
    const retired = new Set(run.result.economy.ledger.filter((e) => e.type === "CONTRACT_ENDED_ON_RETIREMENT" && e.teamId === MANAGED).map((e) => e.playerId));
    expect(ids).toEqual(expiring.filter((id) => !retired.has(id)));
    expect(ids.length).toBeGreaterThanOrEqual(5);
    expect(canonicalJson(renewalSetup())).toBe(canonicalJson(setup));
    expect([setup.seasonNumber, setup.managedTeamId, setup.ceilingPercent, setup.squadMax, setup.refusalPercent]).toEqual([2, MANAGED, 90, 22, 10]);
    expect(setup.ceilingK).toBe(Math.floor((setup.budgetK * 90) / 100));
    for (const c of setup.candidates) {
      expect(c.refuses).toBe(tieredRenewalRefuses(CAREER.baseSeed, 2, c.player.playerId));
      expect(c.askingWageK).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(c.preferredTermSeasons);
      expect(c.matches).toBe(10);
    }
    expect(setup.candidates.filter((c) => c.refuses).map((c) => c.player.playerId)).toEqual(["p336"]);
    expect(setup.candidates.some((c) => c.suggestedKeep)).toBe(true);
  });

  it("the refusal is a flat seeded 10%: the same every time, about one in ten over many players and seasons (item 112)", () => {
    expect(TIERED_RENEWAL_REFUSAL_PERCENT).toBe(10);
    let refusals = 0;
    for (let season = 2; season <= 21; season += 1) {
      for (let p = 1; p <= 500; p += 1) {
        const id = `p${p}`;
        const r = tieredRenewalRefuses(CAREER.baseSeed, season, id);
        expect(tieredRenewalRefuses(CAREER.baseSeed, season, id)).toBe(r);
        if (r) refusals += 1;
      }
    }
    expect(refusals / 10_000).toBeGreaterThan(0.09);
    expect(refusals / 10_000).toBeLessThan(0.11);
    expect(tieredRenewalRefuses(CAREER.baseSeed, 2, "p327", 0)).toBe(false);
    expect(tieredRenewalRefuses(CAREER.baseSeed, 2, "p1", 100)).toBe(true);
  });

  it("keeps a player for 1, 2 or 3 seasons at his asking wage, whatever the length (items 107 and 108)", () => {
    const { result } = run;
    for (const [cand, term] of [[k1!, 1], [k2!, 2], [k3!, 3]] as const) {
      const c = result.economy.contracts.find((x) => x.playerId === cand.player.playerId)!;
      expect([c.teamId, c.annualWageK, c.expiresAfterSeasonNumber, c.signedSeasonNumber, c.origin]).toEqual([MANAGED, cand.askingWageK, 2 + term - 1, 2, "RENEWAL"]);
      expect(c.contractId.startsWith("ct-mren-s002-")).toBe(true);
      const entry = result.economy.ledger.find((e) => e.type === "CONTRACT_RENEWED" && e.playerId === cand.player.playerId)!;
      expect([entry.annualWageK, entry.termSeasons, entry.summary]).toEqual([cand.askingWageK, term, `Manager renewed ${cand.player.name} (${term}y at $${cand.askingWageK}k/yr)`]);
    }
    expect(result.transitionSummary.humanRenewedCount).toBe(3);
  });

  it("a player let go and a kept player who refuses leave the club and go into the auction pool", () => {
    const { setup: auction, result } = run;
    const lots = new Set(auction.lots.map((l) => l.playerId));
    for (const cand of [gone!, refuser]) {
      expect(lots.has(cand.player.playerId)).toBe(true);
      expect(result.economy.contracts.some((c) => c.playerId === cand.player.playerId && c.teamId === MANAGED)).toBe(false);
    }
    const expired = (id: string) => result.economy.ledger.find((e) => e.type === "CONTRACT_EXPIRED_TO_FREE_AGENCY" && e.playerId === id)!.summary;
    expect(expired(refuser.player.playerId)).toBe(`Contract expired: ${refuser.player.name} refused a renewal and entered domestic Free Agency`);
    expect(expired(gone!.player.playerId)).toBe(`Contract expired: ${gone!.player.name} entered domestic Free Agency`);
  });

  it("seals a renewal record of every expiring player's outcome; the undecided follow the computer clubs' rule (item 110)", () => {
    const record = run.result.renewalRecord!;
    expect(record.recordSha256).toBe(sha256Hex(canonicalStateBytes((({ recordSha256: _h, ...core }) => { void _h; return core; })(record))));
    expect(record.players.map((p) => p.playerId)).toEqual(ids);
    const outcome = new Map(record.players.map((p) => [p.playerId, p]));
    expect([k1, k2, k3].map((c) => outcome.get(c!.player.playerId)!.outcome)).toEqual(["RENEWED", "RENEWED", "RENEWED"]);
    expect(outcome.get(gone!.player.playerId)!.outcome).toBe("RELEASED");
    expect([outcome.get(refuser.player.playerId)!.outcome, outcome.get(refuser.player.playerId)!.termSeasons]).toEqual(["REFUSED", 0]);
    const decided = new Set(chosen.map((d) => d[0]));
    for (const p of record.players.filter((x) => !decided.has(x.playerId))) {
      expect(["COMPUTER_RENEWED", "COMPUTER_RELEASED"]).toContain(p.outcome);
      const contract = run.result.economy.contracts.find((c) => c.playerId === p.playerId && c.teamId === MANAGED);
      if (p.outcome === "COMPUTER_RENEWED") expect(contract!.contractId.startsWith("ct-ren-")).toBe(true);
      else expect(contract).toBeUndefined();
    }
  });

  it("every player left to the computer is exactly the computer clubs' rollover; the suggestion is what it would do", () => {
    const left = fullRollover(v14, { decisions: [] });
    const computer = fullRollover(v14);
    expect(canonicalJson(left.result.economy)).toBe(canonicalJson(computer.result.economy));
    expect(canonicalJson(left.result.lifecycle)).toBe(canonicalJson(computer.result.lifecycle));
    expect(computer.result.renewalRecord).toBeNull();
    const renewed = new Set(left.result.renewalRecord!.players.filter((p) => p.outcome === "COMPUTER_RENEWED").map((p) => p.playerId));
    expect(setup.candidates.filter((c) => c.suggestedKeep).map((c) => c.player.playerId)).toEqual([...renewed].sort());
    expect(left.result.transitionSummary.humanRenewedCount).toBe(0);
  });

  it("is the same world for the same seed and choices, in any order", () => {
    expect(canonicalJson(again.result.economy)).toBe(canonicalJson(run.result.economy));
    expect(canonicalJson(again.result.lifecycle)).toBe(canonicalJson(run.result.lifecycle));
    expect(canonicalJson(again.result.renewalRecord)).toBe(canonicalJson(run.result.renewalRecord));
  });

  it("only the 90% ceiling and the 22-player squad bind the user; a choice past either is refused (item 111)", () => {
    const keep = (list: readonly { player: { playerId: string } }[], term = 1): TieredRenewalDecision[] => list.map((c) => [c.player.playerId, term]);
    expect(tieredRenewalLimitBreach(setup, chosen)).toBeNull();
    // The ceiling: next season's wages (contracts that run on, the youth reserve and every keep at its asking wage).
    const cheapest = signers[0]!;
    expect(tieredRenewalLimitBreach({ ...setup, ceilingK: setup.committedK + cheapest.askingWageK }, keep([cheapest]))).toBeNull();
    expect(tieredRenewalLimitBreach({ ...setup, ceilingK: setup.committedK + cheapest.askingWageK - 1 }, keep([cheapest]))).toBe("CEILING");
    const all = setup.committedK + setup.candidates.reduce((s, c) => s + c.askingWageK, 0);
    expect(tieredRenewalLimitBreach(setup, keep(setup.candidates))).toBe(all > setup.ceilingK ? "CEILING" : null);
    // The squad: at most 22 under contract.
    const roomy = { ...setup, ceilingK: 1_000_000 };
    expect(tieredRenewalLimitBreach({ ...roomy, squadCount: 21 }, keep([cheapest]))).toBeNull();
    expect(tieredRenewalLimitBreach({ ...roomy, squadCount: 22 }, keep([cheapest]))).toBe("SQUAD");
    expect(tieredRenewalLimitBreach({ ...roomy, squadCount: 22 }, [[cheapest.player.playerId, 0]])).toBeNull();
    // No age limit and no cap on the number kept: every player, whatever his age, may be kept within the two limits.
    const old = { ...roomy, squadCount: 0, candidates: setup.candidates.map((c) => ({ ...c, ageYears: 37 })) };
    expect(tieredRenewalLimitBreach(old, keep(old.candidates, 3))).toBeNull();
    // A choice must name an expiring player once, with a term of 0 to 3.
    expect(tieredRenewalLimitBreach(setup, [["p1", 1]])).toBe("PLAYER");
    expect(tieredRenewalLimitBreach(setup, [[cheapest.player.playerId, 1], [cheapest.player.playerId, 2]])).toBe("PLAYER");
    expect(tieredRenewalLimitBreach(setup, [[cheapest.player.playerId, 4 as 3]])).toBe("PLAYER");
    // The rollover refuses choices past a limit, changing nothing.
    if (all > setup.ceilingK) expect(() => rollover(v14, [], { decisions: keep(setup.candidates) })).toThrow(/RENEWAL_CEILING/);
    expect(() => rollover(v14, [], { decisions: [["p1", 1]] })).toThrow(/RENEWAL_PLAYER/);
  });

  it("the screen's view holds only the club's own expiring players, exact ratings as text, and the refusals only once confirmed", () => {
    const view = renewalsView(setup, chosen, false, "Club", 2028);
    const own = new Set(v14.lifecycle.activeWorld.teams.find((t) => t.teamId === MANAGED)!.squadIds);
    expect(view.players.map((p) => p.playerId)).toEqual(ids);
    expect(view.players.every((p) => own.has(p.playerId))).toBe(true);
    expect(view.players.every((p) => typeof p.ratings === "string" && /^Batting \d+, bowling \d+, fielding \d+, keeping \d+$/.test(p.ratings))).toBe(true);
    expect(view.players.every((p) => p.refused === null)).toBe(true);
    const text = JSON.stringify(view);
    for (const key of ["skills", "defence", "timing", "power", "rotation", "control", "movement", "variation", "believed", "birthDate", "refuses", "potential"]) {
      expect(text.includes(`"${key}"`)).toBe(false);
    }
    const confirmed = renewalsView(setup, chosen, true, "Club", 2028);
    expect(confirmed.players.filter((p) => p.refused).map((p) => p.playerId)).toEqual([refuser.player.playerId]);
    expect(confirmed.players.filter((p) => p.refused === false).length).toBe(3);
    // Players the user did not keep show no refusal.
    expect(confirmed.players.find((p) => p.playerId === gone!.player.playerId)!.refused).toBeNull();
  });
});

describe("item 113: the V13 to V14 upgrade at a season opening", () => {
  it("keeps every field, adds an empty renewals record, is the same every time and leaves the V13 state as it was", () => {
    const before = canonicalJson(v13);
    const up = migrateTieredWorldStateV13ToV14(v13);
    expect(canonicalJson(v13)).toBe(before);
    expect(canonicalJson(migrateTieredWorldStateV13ToV14(v13))).toBe(canonicalJson(up));
    expect([up.worldStateVersion, up.lastRenewals]).toEqual([PERSISTENT_WORLD_STATE_V14_VERSION, null]);
    const { stateSha256: _a, worldStateVersion: _b, lastRenewals: _c, ...rest } = up;
    const { stateSha256: _d, worldStateVersion: _e, ...rest13 } = v13;
    void _a; void _b; void _c; void _d; void _e;
    expect(canonicalJson(rest)).toBe(canonicalJson(rest13));
    // A new V14 career of the same seed is the upgraded one.
    expect(canonicalJson(up)).toBe(canonicalJson(v14));
  });

  it("is refused once the season has started", () => {
    const started = { ...v13, currentSeason: { ...v13.currentSeason, revision: 1 } } as PersistentWorldStateV13;
    expect(() => migrateTieredWorldStateV13ToV14(started)).toThrow();
  });

  it("a world state V14 career exports as V15 and imports byte-stable", async () => {
    const OWNER = "owner-a";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 7F", expectedRevision: null, state: v14, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [created14.seasonPack] });
    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V15_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Stage 7F", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(v14));
    const strip = (bytes: Uint8Array) => {
      const zip = parseZip(bytes, BIG, BIG);
      const manifest = JSON.parse(new TextDecoder().decode(zip.get("manifest.json")!));
      return { manifest: { ...manifest, summary: { ...manifest.summary, kind: null } }, entries: [...zip.entries()].filter(([name]) => name !== "manifest.json") };
    };
    expect(strip(await exportPortableCurrentStreamed(fresh, "s", "2027-03-01T00:00:00.000Z"))).toEqual(strip(exported));
  });
});
