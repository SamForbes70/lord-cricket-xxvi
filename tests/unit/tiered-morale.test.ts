/**
 * Plan step 8, stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md; owner items 119 to 137): morale, club captains and
 * named friends and rivals in the three-tier career, without playing a season. Every rule of items 128 to 134 at its
 * edges (bands, the refusal curve, the selection points, the drivers of a club match, the season end, the rollover and
 * the opening), the bond caps over many seasons and seeds, the seeded refusal draw over many draws, the captain of the
 * eleven (design C2: another captain gives the same deliveries), the V14 to V15 upgrade (season 1, refusals, twice
 * identical, the V14 state untouched, a replayed season from a record), what the page may see (items 136 and 137),
 * world state V15 in the repository and export V16. A world state V14 career's rollover is pinned bit for bit to the
 * one before stage 8A. About a minute.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type Player, type T20TeamSelection } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V16_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V14_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, SEASON_XI_MORALE_V3_POLICY_ID,
  type PersistentWorldStateV14, type PersistentWorldStateV15, type TieredAuctionDecision, type TieredMoraleStateV1,
} from "@lcxxvi/contracts/tiered";
import { T20_TIERED_LEAGUE_COMPETITION, TIERED_AUCTION_CONFIG_PROPOSED_V1 } from "@lcxxvi/data/tiered";
import { runTieredAuction, type TieredAuctionSetup } from "@lcxxvi/simulation/auction";
import {
  buildLifecycleRosterPack, canonicalStateBytes, createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV2, sha256Hex, type RosterT20Session,
} from "@lcxxvi/simulation";
import {
  MORALE_RULES_V1, advanceTieredCareerAtRollover, createNewTieredWorldState, createTieredMoraleTracker, lifecycleIdentityOf, migrateTieredWorldStateV14ToV15,
  nameTieredClubCaptain, nameTieredUserClubCaptain, replayTieredMoraleSeason, sealTieredMoraleState, sealTieredOpeningState, selectSeasonXIV3, tieredBondCapsHold,
  tieredBondDraw, tieredMoraleAfterRollover, tieredMoraleBand, tieredMoraleOpening, tieredMoraleOpeningWorld, tieredMoraleSeasonEnd, tieredRefusalPercent,
  tieredRegulars, tieredRenewalRefusesV2, tieredSaveMorale, tieredSelectionPoints, verifyTieredWorldBytes, type SeasonEndResult, type TieredMoraleClubMatch,
  type TieredMoraleOpeningWorld, type TieredTiers,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { clubMoraleView, profileMoraleView } from "../../apps/web/src/tiered/tiered-morale-view.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const MANAGED = "team-17";
const CAREER = { worldId: "world-stage8a-unit", careerId: "career-stage8a-unit", baseSeed: "lcxxvi-stage8a-morale-unit-v1", startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED } as const;
const created15 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V15_VERSION });
const v15 = created15.state as PersistentWorldStateV15;
const v14 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V14_VERSION }).state as PersistentWorldStateV14;
const teams = v15.lifecycle.activeWorld.teams;
const players = v15.lifecycle.activeWorld.players;
const byId = new Map(players.map((p) => [p.playerId, p]));
const squadOf = (teamId: string) => teams.find((t) => t.teamId === teamId)!.squadIds;
const calendarYear = v15.currentCalendarYear;
const ageOf = (id: string) => calendarYear - Number.parseInt(byId.get(id)!.birthDate.slice(0, 4), 10);
const R = MORALE_RULES_V1;
const neutralMorale = (() => {
  const { moraleSha256: _s, ...core } = v15.morale;
  void _s;
  // Every player at 50 with no reason (the stored opening has the contract year and the underpaid in it).
  return sealTieredMoraleState({ ...core, players: core.players.map((p) => [p[0], 50, p[2], "NEUTRAL", 0, null]) as TieredMoraleStateV1["players"] });
})();

/** A morale state with chosen values (every other player as stored). */
function withMorale(values: Record<string, number>, base: TieredMoraleStateV1 = neutralMorale): TieredMoraleStateV1 {
  const { moraleSha256: _s, ...core } = base;
  void _s;
  return sealTieredMoraleState({ ...core, players: core.players.map((p) => (p[0] in values ? [p[0], values[p[0]]!, p[2], "NEUTRAL", 0, null] : p)) as TieredMoraleStateV1["players"] });
}
/** A club match as the tracker reads it: the two sides' elevens and the winner. */
function match(home: string, away: string, homeXi: readonly string[], awayXi: readonly string[], winner: string | null): TieredMoraleClubMatch {
  return {
    matchDayDate: "2027-04-01",
    selectedTeams: [{ teamId: home, playerIds: [...homeXi] }, { teamId: away, playerIds: [...awayXi] }] as unknown as T20TeamSelection[],
    scorecard: { result: winner ? { kind: "WIN", winnerTeamId: winner } : { kind: "NO_RESULT" } },
  };
}
const regularsOf = (teamId: string) => tieredRegulars(teamId, squadOf(teamId).map((id) => byId.get(id)!));

describe("stage 8A: the rules at their edges (items 128, 133, 134, 136)", () => {
  it("bands: 0-19 very unhappy, 20-39 unhappy, 40-59 settled, 60-79 happy, 80-100 delighted", () => {
    expect([0, 19, 20, 39, 40, 59, 60, 79, 80, 100].map(tieredMoraleBand)).toEqual([
      "Very unhappy", "Very unhappy", "Unhappy", "Unhappy", "Settled", "Settled", "Happy", "Happy", "Delighted", "Delighted",
    ]);
  });

  it("the refusal curve P2 of item 133 at every tenth, and never outside 2 to 35", () => {
    expect([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(tieredRefusalPercent)).toEqual([35, 35, 31, 24, 17, 10, 8, 6, 4, 2, 2]);
    for (let m = 0; m <= 100; m += 1) {
      expect(tieredRefusalPercent(m)).toBeGreaterThanOrEqual(2);
      expect(tieredRefusalPercent(m)).toBeLessThanOrEqual(35);
      if (m > 0) expect(tieredRefusalPercent(m)).toBeLessThanOrEqual(tieredRefusalPercent(m - 1));
    }
  });

  it("the seeded refusal draw V2 refuses at about its percent over many draws, and is the same for the same seed", () => {
    for (const percent of [2, 10, 24, 35]) {
      let refused = 0;
      for (let i = 0; i < 20_000; i += 1) if (tieredRenewalRefusesV2("lcxxvi-stage8a-draws", 1 + (i % 20), `p${i}`, percent)) refused += 1;
      expect(Math.abs(refused / 20_000 - percent / 100)).toBeLessThan(0.008);
    }
    expect(tieredRenewalRefusesV2("s", 3, "p1", 0)).toBe(false);
    expect(tieredRenewalRefusesV2("s", 3, "p1", 100)).toBe(true);
    const draws = Array.from({ length: 50 }, (_, i) => tieredRenewalRefusesV2("s", 3, `p${i}`, 35));
    expect(Array.from({ length: 50 }, (_, i) => tieredRenewalRefusesV2("s", 3, `p${i}`, 35))).toEqual(draws);
  });

  it("selection points: trunc((m - 50) / 20), at most 2 either way (item 134)", () => {
    expect([0, 9, 10, 11, 29, 30, 31, 49, 50, 69, 70, 89, 90, 100].map(tieredSelectionPoints)).toEqual([-2, -2, -2, -1, -1, -1, 0, 0, 0, 0, 1, 1, 2, 2]);
    for (let m = 0; m <= 100; m += 1) expect(Math.abs(tieredSelectionPoints(m))).toBeLessThanOrEqual(2);
  });

  it("the bond draw is the first 8 hex of SHA-256 over its canonical parts, mod 100", () => {
    const parts = ["LC_TIERED_BOND_V1", "seed", 4, "FRIEND", "p001", "p002"];
    expect(tieredBondDraw("seed", 4, "FRIEND", "p001", "p002")).toBe(Number.parseInt(sha256Hex(canonicalStateBytes(parts)).slice(0, 8), 16) % 100);
  });
});

describe("stage 8A: a club match and an international (item 129)", () => {
  const regs = regularsOf(MANAGED);
  const bench = squadOf(MANAGED).filter((id) => !regs.includes(id));
  const other = "team-18";
  const otherXi = regularsOf(other);
  const benchOld = bench.find((id) => ageOf(id) >= 23)!;
  const benchYoung = bench.find((id) => ageOf(id) <= 22);
  const dropped = regs[0]!;
  const xi = [...regs.slice(1), benchOld];

  it("a win: +1 to every squad player; a dropped regular -3, a picked squad player +2, a squad player not picked -1 from 23 (0 at 22 or under)", () => {
    const t = createTieredMoraleTracker(neutralMorale, { teams, players, calendarYear });
    t.club(match(MANAGED, other, xi, otherXi, MANAGED), new Set());
    expect(t.moraleOf(dropped)).toBe(50 + R.win + R.regularDropped);
    expect(t.moraleOf(regs[1]!)).toBe(50 + R.win);
    expect(t.moraleOf(benchOld)).toBe(50 + R.win + R.squadPicked);
    for (const id of bench.filter((x) => x !== benchOld)) expect(t.moraleOf(id)).toBe(50 + R.win + (ageOf(id) <= 22 ? 0 : R.squadNotPicked));
    if (benchYoung) expect(t.moraleOf(benchYoung)).toBe(51);
    // The losers: -1 to every squad player.
    expect(t.moraleOf(otherXi[0]!)).toBe(50 + R.loss);
    expect(t.reasonOf(dropped)).toEqual({ reason: "DROPPED", points: -3, otherPlayerId: null });
  });

  it("an unavailable player gets the result only; a no-result gives no result points", () => {
    const t = createTieredMoraleTracker(neutralMorale, { teams, players, calendarYear });
    t.club(match(MANAGED, other, xi, otherXi, null), new Set([dropped]));
    expect(t.moraleOf(dropped)).toBe(50);
    expect(t.moraleOf(benchOld)).toBe(52);
  });

  it("the drift after a match is trunc((m - 50) / 16) from the morale before it, and morale stays within 0 to 100", () => {
    const t = createTieredMoraleTracker(withMorale({ [regs[1]!]: 98, [regs[2]!]: 1, [dropped]: 66, [benchOld]: 34 }), { teams, players, calendarYear });
    t.club(match(MANAGED, other, xi, otherXi, MANAGED), new Set());
    expect(t.moraleOf(regs[1]!)).toBe(Math.min(100, 98 + 1 - 3));
    expect(t.moraleOf(regs[2]!)).toBe(1 + 1 - Math.trunc((1 - 50) / 16));
    expect(t.moraleOf(dropped)).toBe(66 + 1 - 3 - 1);
    expect(t.moraleOf(benchOld)).toBe(34 + 1 + 2 + 1);
    const top = createTieredMoraleTracker(withMorale({ [regs[1]!]: 100 }), { teams, players, calendarYear });
    for (let i = 0; i < 30; i += 1) top.international({ selectedTeams: [{ playerIds: [regs[1]!] } as unknown as T20TeamSelection] });
    expect(top.moraleOf(regs[1]!)).toBe(100);
  });

  it("an international: +1 to each player who played, no drift", () => {
    const t = createTieredMoraleTracker(withMorale({ [regs[1]!]: 90 }), { teams, players, calendarYear });
    t.international({ selectedTeams: [{ playerIds: [regs[1]!, dropped] } as unknown as T20TeamSelection] });
    expect([t.moraleOf(regs[1]!), t.moraleOf(dropped)]).toEqual([91, 51]);
  });
});

describe("stage 8A: the season end, the rollover and the opening (items 128 to 131)", () => {
  const facts = { championTeamId: "team-01", tierWinners: ["team-01", "team-09", "team-17"], movements: [{ teamId: "team-09", direction: "PROMOTED" as const }, { teamId: "team-07", direction: "RELEGATED" as const }] };
  const freeAgentIds = v15.economy.freeAgents.map((f) => f.playerId);
  const end = (morale = neutralMorale) => tieredMoraleSeasonEnd({ morale, tracker: createTieredMoraleTracker(morale, { teams, players, calendarYear }), teams, freeAgentIds, end: facts });

  it("promoted +8, relegated -8, tier 1 champion +6, tier 2 or 3 champion +2 on top of promotion", () => {
    const c = end();
    expect(c.book.get(squadOf("team-01")[0]!)).toBe(56);
    expect(c.book.get(squadOf("team-09")[0]!)).toBe(60);
    expect(c.book.get(squadOf("team-07")[0]!)).toBe(42);
    expect(c.book.get(squadOf("team-17")[0]!)).toBe(52);
    expect(c.book.get(squadOf("team-12")[0]!)).toBe(50);
  });

  it("after the rollover: +4 for a renewal, then the off-season keeps three quarters of the way from 50", () => {
    const id = squadOf("team-09")[0]!, id2 = squadOf("team-07")[0]!;
    const next = new Map<string, string | null>();
    for (const t of teams) for (const x of t.squadIds) next.set(x, t.teamId);
    for (const x of freeAgentIds) next.set(x, null);
    const c = tieredMoraleAfterRollover(end(), { renewedIds: [id], nextClubOf: next });
    expect(c.book.get(id)).toBe(50 + Math.trunc((64 - 50) * 3 / 4));
    expect(c.book.get(id2)).toBe(50 + Math.trunc((42 - 50) * 3 / 4));
    expect(c.tenure.get(id)).toBe(2);
  });

  it("the opening: a new club resets halfway to 50 and adds 3; the contract year -2; the underpaid -3; new players 50", () => {
    const mover = squadOf("team-12")[0]!;
    const c = end();
    c.book.m.set(mover, 71);
    const moved = teams.map((t) => ({ ...t, squadIds: t.teamId === "team-12" ? t.squadIds.filter((x) => x !== mover) : t.teamId === "team-10" ? [...t.squadIds, mover] : t.squadIds }));
    const w = tieredMoraleOpeningWorld({ seasonNumber: 2, calendarYear: calendarYear + 1, baseSeed: CAREER.baseSeed, lifecycle: { ...v15.lifecycle, activeWorld: { ...v15.lifecycle.activeWorld, teams: moved } }, economy: v15.economy, nationalityLedger: v15.nationalityLedger }, nationPack);
    const out = tieredMoraleOpening({ carry: c, world: { ...w, contracts: w.contracts.filter((x) => x.playerId !== mover) } });
    const entry = out.state.players.find((p) => p[0] === mover)!;
    expect([entry[1], entry[2], entry[3]]).toEqual([50 + Math.trunc(21 / 2) + 3, 1, "NEW_CLUB"]);
    // Contract year and underpaid, on their own (a fresh career's first opening).
    const contractYear = w.contracts.filter((x) => x.expiresAfterSeasonNumber === 1).map((x) => x.playerId);
    const first = tieredMoraleOpening({ carry: null, world: { ...w, seasonNumber: 1, calendarYear, teams } });
    for (const id of contractYear.slice(0, 20)) {
      const p = first.state.players.find((x) => x[0] === id)!;
      expect(p[1]).toBeLessThanOrEqual(48);
    }
    const underpaid = { ...w, seasonNumber: 1, calendarYear, teams, contracts: w.contracts.map((x) => ({ ...x, annualWageK: 0, expiresAfterSeasonNumber: 9 })) };
    expect(tieredMoraleOpening({ carry: null, world: underpaid }).state.players.filter((p) => !freeAgentIds.includes(p[0])).every((p) => p[1] === 47 && p[3] === "UNDERPAID")).toBe(true);
  });

  it("captains: one a club, kept while a regular; no +5 on a career's first naming; +5 made and -6 stripped on a change", () => {
    expect(neutralMorale.captains.length).toBe(24);
    for (const [teamId, captain, previous] of neutralMorale.captains) {
      expect(regularsOf(teamId)).toContain(captain);
      expect(previous).toBeNull();
    }
    const opening = createTieredMoraleTracker(neutralMorale, { teams, players, calendarYear });
    const captain = neutralMorale.captains.find((c) => c[0] === MANAGED)![1];
    expect(opening.moraleOf(captain)).toBe(neutralMorale.players.find((p) => p[0] === captain)![1]);
    // A later opening, then the user names another captain.
    const carried = tieredMoraleOpening({ carry: tieredMoraleAfterRollover(end(), { renewedIds: [], nextClubOf: new Map([...teams.flatMap((t) => t.squadIds.map((x) => [x, t.teamId] as const)), ...freeAgentIds.map((x) => [x, null] as const)]) }),
      world: tieredMoraleOpeningWorld({ seasonNumber: 2, calendarYear: calendarYear + 1, baseSeed: CAREER.baseSeed, lifecycle: v15.lifecycle, economy: v15.economy, nationalityLedger: v15.nationalityLedger }, nationPack) }).state;
    expect(carried.captains.find((c) => c[0] === MANAGED)).toEqual([MANAGED, captain, captain]);
    const other = squadOf(MANAGED).find((x) => x !== captain)!;
    const named = nameTieredClubCaptain(carried, teams.find((t) => t.teamId === MANAGED)!, other);
    const t = createTieredMoraleTracker(named, { teams, players, calendarYear: calendarYear + 1 });
    const stored = (id: string) => named.players.find((p) => p[0] === id)![1];
    expect(t.moraleOf(other)).toBe(Math.min(100, stored(other) + R.madeCaptain));
    expect(t.moraleOf(captain)).toBe(Math.max(0, stored(captain) + R.strippedCaptain));
    expect(t.reasonOf(other).reason === "MADE_CAPTAIN" || Math.abs(t.reasonOf(other).points) > 5).toBe(true);
    // Naming changes only the captain.
    expect(canonicalJson({ ...named, captains: [], moraleSha256: "" })).toBe(canonicalJson({ ...carried, captains: [], moraleSha256: "" }));
    expect(() => nameTieredClubCaptain(carried, teams.find((t) => t.teamId === MANAGED)!, squadOf("team-18")[0]!)).toThrow();
  });

  it("bonds keep the caps (two friends, one rival) and the rules over 12 seasons on four seeds, deterministically", () => {
    let total = 0;
    for (const seed of ["cap-a", "cap-b", "cap-c", "cap-d"]) {
      let carry = null as ReturnType<typeof tieredMoraleOpening>["carry"] | null;
      const hashes: string[] = [];
      for (let season = 1; season <= 12; season += 1) {
        const w: TieredMoraleOpeningWorld = { ...tieredMoraleOpeningWorld({ seasonNumber: season, calendarYear: calendarYear + season - 1, baseSeed: seed, lifecycle: v15.lifecycle, economy: v15.economy, nationalityLedger: v15.nationalityLedger }, nationPack) };
        const out = tieredMoraleOpening({ carry, world: w });
        expect(tieredBondCapsHold(out.state)).toBe(true);
        for (const [a, b, kind, since] of out.state.bonds) {
          expect(a < b && since <= season).toBe(true);
          if (kind === "RIVAL") {
            const club = teams.find((t) => t.squadIds.includes(a))!;
            expect(club.squadIds.includes(b)).toBe(true);
            expect(out.regulars.has(a) && out.regulars.has(b)).toBe(false);
          }
        }
        hashes.push(out.state.moraleSha256);
        total += out.state.bonds.length;
        const state = out.state;
        const tracker = createTieredMoraleTracker(state, { teams, players, calendarYear: w.calendarYear });
        const next = new Map<string, string | null>();
        for (const t of teams) for (const x of t.squadIds) next.set(x, t.teamId);
        for (const x of w.freeAgentIds) next.set(x, null);
        carry = tieredMoraleAfterRollover(tieredMoraleSeasonEnd({ morale: state, tracker, teams, freeAgentIds: w.freeAgentIds, end: { championTeamId: "team-01", tierWinners: ["team-01", "team-09", "team-17"], movements: [] } }),
          { renewedIds: [], nextClubOf: next });
      }
      expect(new Set(hashes).size).toBe(12);
    }
    expect(total).toBeGreaterThan(0);
  });

  it("friends who played 7 tier matches together: +2 each, at most +4; rivals 4 matches apart: +2 and -2", () => {
    const regs = regularsOf(MANAGED);
    const bench = squadOf(MANAGED).filter((id) => !regs.includes(id));
    const [a, b, c] = [regs[1]!, regs[2]!, regs[3]!].sort() as [string, string, string];
    const rival = bench[0]!;
    const { moraleSha256: _s, ...core } = neutralMorale;
    void _s;
    const morale = sealTieredMoraleState({ ...core, bonds: [[a, b, "FRIEND", 1, 0], [a, c, "FRIEND", 1, 0], [regs[0]! < rival ? regs[0]! : rival, regs[0]! < rival ? rival : regs[0]!, "RIVAL", 1, 0]] });
    const t = createTieredMoraleTracker(morale, { teams, players, calendarYear });
    for (let i = 0; i < 7; i += 1) t.club(match(MANAGED, "team-18", regs, regularsOf("team-18"), null), new Set());
    const before = (id: string) => t.moraleOf(id);
    const [ma, mb, mr, m0] = [before(a), before(b), before(rival), before(regs[0]!)];
    const out = tieredMoraleSeasonEnd({ morale, tracker: t, teams, freeAgentIds: [], end: { championTeamId: "team-01", tierWinners: ["team-01", "team-09", "team-12"], movements: [] } });
    expect(out.book.get(a)).toBe(ma + 4);
    expect(out.book.get(b)).toBe(mb + 2);
    expect(out.book.get(regs[0]!)).toBe(m0 + 2);
    expect(out.book.get(rival)).toBe(mr - 2);
  });
});

describe("stage 8A: selection and the captain (items 130 and 134)", () => {
  const pack = buildLifecycleRosterPack(v15.lifecycle.activeWorld, CAREER.worldId, 1, 0);
  const fit = (id: string) => ({ player: pack.world.players.find((p) => p.playerId === id)! as Player, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } });
  const squad = (teamId: string) => squadOf(teamId).map(fit);

  it("with every player at 50 the V3 eleven is policy V2's; morale moves a player by at most its points, and only his own club's", () => {
    const flat = { points: () => 0, captainOf: () => null };
    for (const teamId of ["team-01", "team-12", MANAGED]) {
      expect([...selectSeasonXIV3(teamId, squad(teamId), flat).playerIds].sort()).toEqual([...regularsOf(teamId)].sort());
    }
    // Only the club's own players' morale is read (computer clubs never read another club's morale).
    const own = new Set(squadOf(MANAGED));
    const guarded = { points: (id: string) => { if (!own.has(id)) throw new Error("READ_ANOTHER_CLUB"); return 2; }, captainOf: () => null };
    expect(() => selectSeasonXIV3(MANAGED, squad(MANAGED), guarded)).not.toThrow();
    expect(SEASON_XI_MORALE_V3_POLICY_ID).toBe("LC_SEASON_XI_MORALE_V3");
  });

  it("the club captain captains the eleven when picked, else the keeper; another captain gives the same deliveries", () => {
    const regs = regularsOf(MANAGED);
    const captainOf = (id: string | null) => ({ points: () => 0, captainOf: () => id });
    const benchCaptain = squadOf(MANAGED).find((x) => !regs.includes(x))!;
    const a = selectSeasonXIV3(MANAGED, squad(MANAGED), captainOf(regs[3]!));
    const k = selectSeasonXIV3(MANAGED, squad(MANAGED), captainOf(benchCaptain));
    expect(a.captainId).toBe(regs[3]);
    expect(k.captainId).toBe(k.keeperId);
    const b = selectSeasonXIV3("team-18", squad("team-18"), captainOf(null));
    const play = (home: T20TeamSelection) => {
      let s: RosterT20Session = createRosterT20Session(pack, { gameId: "g-8a", matchId: "m-8a", seed: "stage8a-captain", format: "T20", selection: { groundId: pack.world.grounds[0]!.groundId, teams: [home, b] } },
        { modelId: v15.currentSeason.modelId, modelHash: v15.currentSeason.modelHash } as never);
      while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV2(s as never)).session;
      return s.events.filter((e) => e.type !== "TEAMS_CONFIRMED").map((e) => canonicalJson(e.payload));
    };
    expect(a.playerIds).toEqual(k.playerIds);
    expect(play(a)).toEqual(play(k));
  }, 120_000);
});

// The synthetic season end of tests/unit/tiered-renewals.test.ts, on the seed whose V14 rollover is pinned there.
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

describe("stage 8A: a world state V14 career plays exactly as before", () => {
  it("its rollover is bit for bit the one before stage 8A (pinned at origin/main ea6402d)", () => {
    const pinned = createNewTieredWorldState({ ...CAREER, worldId: "world-stage7f-unit", careerId: "career-stage7f-unit", baseSeed: "lcxxvi-stage7f-renewals-unit-v1", worldStateVersion: PERSISTENT_WORLD_STATE_V14_VERSION }).state as PersistentWorldStateV14;
    const stats = pinned.lifecycle.activeWorld.players.map((p, i) => ({
      playerId: p.playerId, matches: 10, runs: p.role === "BOWLER" ? 40 : 150 + (i % 7) * 20, wickets: p.role === "BOWLER" || p.role === "ALLROUNDER" ? 8 + (i % 5) : 0,
      ballsFaced: 120, bowlingLegalBalls: p.role === "BOWLER" ? 200 : 0,
    }));
    const SEEN = new Error("SEEN");
    const rollover = (decisions: TieredAuctionDecision[], run: typeof runTieredAuction = runTieredAuction) => advanceTieredCareerAtRollover({
      lifecycle: pinned.lifecycle, economy: pinned.economy, worldIdentity: lifecycleIdentityOf(pinned.worldIdentity), fromSeasonNumber: 1, toSeasonNumber: 2,
      closedCalendarYear: 2027, nextCalendarYear: 2028, rolloverDate: "2028-03-01", seasonTiers: TIERS, end: syntheticEnd(TIERS), finalTables: TIERS,
      seasonPlayerStats: stats, managedTeamId: MANAGED, scouting: { state: pinned.scouting, seasonSeen: new Map(), seasonRounds: T20_TIERED_LEAGUE_COMPETITION.tierLeague.rounds },
      auction: { run, config: TIERED_AUCTION_CONFIG_PROPOSED_V1, decisions }, renewals: { decisions: [] },
    });
    let setup: TieredAuctionSetup | null = null;
    try { rollover([], (s) => { setup = s; throw SEEN; }); } catch (e) { if (e !== SEEN) throw e; }
    const d: TieredAuctionDecision[] = [];
    while (!runTieredAuction(setup!, d).complete) d.push("D");
    const r = rollover(d);
    expect(sha256Hex(canonicalStateBytes(canonicalJson(setup)))).toBe("e8e8ceb54727fcabe75f3e364998ed9f77a4e23321e4ab0ed3858c8d67d2c185");
    expect(sha256Hex(canonicalStateBytes([r.economy, r.lifecycle]))).toBe("5313d655f9871b3cf41db28ffe53a7cc73a721ca0f904ac3b86e10105a93e43b");
    expect(sha256Hex(canonicalStateBytes(r.renewalRecord))).toBe("d9edd787d648ed525a28dcf1a641faa40f58604f3cd79eac9184208f00298345");
  }, 120_000);
});

describe("stage 8A: the V14 to V15 upgrade (item 135)", () => {
  it("in season 1 there is nothing to replay: the upgraded career is a new V15 career of the same seed, twice identical, the V14 state unchanged", () => {
    const before = canonicalJson(v14);
    const up = migrateTieredWorldStateV14ToV15(v14, nationPack, null);
    expect(canonicalJson(migrateTieredWorldStateV14ToV15(v14, nationPack, null))).toBe(canonicalJson(up));
    expect(canonicalJson(v14)).toBe(before);
    expect(canonicalJson(up)).toBe(canonicalJson(v15));
    expect(up.morale.captains.every((c) => c[2] === null)).toBe(true);
  });

  it("is refused with its reason once the season has started, or without last season's record and squads", () => {
    const started = { ...v14, currentSeason: { ...v14.currentSeason, revision: 1 } } as PersistentWorldStateV14;
    expect(() => migrateTieredWorldStateV14ToV15(started, nationPack, null)).toThrow(/MIGRATION_NOT_AT_SEASON_OPENING/);
    const season2 = { ...v14, currentSeasonNumber: 2 } as PersistentWorldStateV14;
    expect(() => migrateTieredWorldStateV14ToV15(season2, nationPack, null)).toThrow(/MORALE_UPGRADE_NEEDS_LAST_SEASON/);
  });

  it("replays a season from its record: results and selection, and a nation's player in a window not picked gets no playing time", () => {
    const nationOf = (id: string) => nationPack.nationality[id] ?? null;
    const regs = regularsOf(MANAGED);
    const dropped = regs.find((id) => nationOf(id) !== null)!;
    const xi = [...regs.filter((x) => x !== dropped), squadOf(MANAGED).find((x) => !regs.includes(x))!];
    const intl = (matchDate: string) => ({ matchDate, windowIndex: 1, selectedTeams: [{ teamId: "nation-x", playerIds: [] } as unknown as T20TeamSelection] });
    const next = new Map<string, string | null>();
    for (const t of teams) for (const x of t.squadIds) next.set(x, t.teamId);
    const run = (date: string) => replayTieredMoraleSeason({
      seasonNumber: 1, calendarYear, teams, players,
      tierCompletions: [[{ ...match(MANAGED, "team-18", xi, regularsOf("team-18"), MANAGED), matchDayDate: date }]],
      internationalCompletions: [intl("2027-04-10"), intl("2027-04-20")],
      end: { championTeamId: "team-01", tierWinners: ["team-01", "team-09", "team-12"], movements: [] }, ledger: [], nationOf, nextClubOf: next,
    });
    const keep = (m: number) => 50 + Math.trunc(((m - 50) * 3) / 4);
    // Outside the window: a dropped regular, -3, and the win, +1. Inside it: the win only.
    expect(run("2027-04-01").book.get(dropped)).toBe(keep(50 + R.win + R.regularDropped));
    expect(run("2027-04-15").book.get(dropped)).toBe(keep(50 + R.win));
    // The replay is a carry for the upgrade opening, with no bonds yet, and the same every time.
    expect(run("2027-04-01").bonds.size).toBe(0);
    expect(canonicalJson([...run("2027-04-15").book.m])).toBe(canonicalJson([...run("2027-04-15").book.m]));
  });
});

describe("stage 8A: what the page may see (items 136 and 137)", () => {
  it("the club's own players with number, band and reason; a friend elsewhere by name, club and band only; nobody else's morale", () => {
    const own = squadOf(MANAGED)[0]!;
    const elsewhere = squadOf("team-03")[0]!;
    const mate = squadOf(MANAGED)[1]!;
    const { moraleSha256: _m, ...core } = withMorale({ [elsewhere]: 87, [own]: 63, [mate]: 41 });
    void _m;
    const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x]) as [string, string];
    const morale = sealTieredMoraleState({ ...core, bonds: [[...pair(own, elsewhere), "FRIEND", 1, 1], [...pair(own, mate), "FRIEND", 1, 0]].sort((p, q) => (`${p[0]}|${p[1]}` < `${q[0]}|${q[1]}` ? -1 : 1)) as TieredMoraleStateV1["bonds"] });
    const { stateSha256: _s, ...rest } = v15;
    void _s;
    const state = sealTieredOpeningState({ ...rest, morale }) as PersistentWorldStateV15;
    const club = clubMoraleView(state, MANAGED)!;
    expect(club.players.map((p) => p.playerId)).toEqual([...squadOf(MANAGED)]);
    expect(club.players.find((p) => p.playerId === own)).toMatchObject({ morale: 63, band: "Happy" });
    expect(canonicalJson(club)).not.toContain(elsewhere);
    const profile = profileMoraleView(state, MANAGED, own)!;
    const friend = profile.bonds.find((b) => b.playerId === elsewhere)!;
    expect(friend).toEqual({ kind: "Friend", playerId: elsewhere, name: byId.get(elsewhere)!.name, club: teams.find((t) => t.teamId === "team-03")!.name, band: "Delighted", morale: null });
    expect(canonicalJson(profile)).not.toContain("87");
    expect(profile.bonds.find((b) => b.playerId === mate)!.morale).toBe(41);
    expect(profileMoraleView(state, MANAGED, elsewhere)).toBeNull();
    expect(clubMoraleView(v14, MANAGED)).toBeNull();
    expect(tieredSaveMorale(v14)).toBeNull();
  });
});

describe("stage 8A: world state V15 saved, loaded and exported", () => {
  it("validates, refuses a changed morale state, names a captain, and exports as V16 that imports byte-stable", async () => {
    await validateTieredWorldState(v15);
    const tampered = { ...v15, morale: { ...v15.morale, players: v15.morale.players.map((p, i) => (i === 0 ? [p[0], 99, p[2], p[3], p[4], p[5]] : p)) } };
    const { stateSha256: _s, ...core } = tampered;
    void _s;
    const resealed = sealTieredOpeningState({ ...core } as never);
    await expect(validateTieredWorldState(JSON.parse(JSON.stringify(resealed)))).rejects.toThrow(/MORALE_HASH_MISMATCH/);
    const captain = nameTieredUserClubCaptain(v15, squadOf(MANAGED)[4]!);
    await validateTieredWorldState(JSON.parse(JSON.stringify(captain)));
    const OWNER = "owner-a";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 8A", expectedRevision: null, state: captain, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [created15.seasonPack] });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(captain));
    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V16_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Stage 8A", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(captain));
  }, 120_000);
});
