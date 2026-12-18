/**
 * Plan step 8, stage 8B (docs/pavilion/step8/STAGE8B_TRAITS.md; owner items 154 to 165): the five personality traits
 * of the three-tier career, without playing a season. The seeded draws and their spread (item 157), every effect number
 * of rules V2 (item 155), each of the 11 change rules and their order (item 158), the bond flips (item 159), captains
 * and mentoring (item 156), the reveal (item 160), world state V17 and the V15 and V16 upgrades (item 161), the save
 * checks, export V18, and what the pages may see (item 162). About a minute.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type T20TeamSelection } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V18_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V15_VERSION, PERSISTENT_WORLD_STATE_V16_VERSION, PERSISTENT_WORLD_STATE_V17_VERSION,
  TIERED_MORALE_STATE_V2_VERSION, type PersistentWorldStateV15, type PersistentWorldStateV16, type PersistentWorldStateV17, type TieredMoraleStateV1,
  type TieredMoraleStateV2,
} from "@lcxxvi/contracts/tiered";
import {
  MORALE_TRAIT_RULES_V2, TIERED_TRAIT_REVEAL_THRESHOLDS, createNewTieredWorldState, createTieredMoraleTracker, migrateTieredWorldStateV15OrV16ToV17,
  sealTieredMoraleState, sealTieredOpeningState, tieredBondFlipDraw, tieredDriftDivisor, tieredFriendCap, tieredFriendChancePoints, tieredInitialTraits,
  tieredKnownTraits, tieredLoyalRefusalPercent, tieredMendChance, tieredMoraleAfterRollover, tieredMoraleAtRenewals, tieredMoraleOpening,
  tieredMoraleOpeningWorld, tieredMoraleSeasonEnd, tieredMoraleStateV2FromV1, tieredNameLayerRef, tieredOpeningMorale, tieredRefusalPercent, tieredRegulars,
  tieredSaveHasTraits, tieredSourChance, tieredTraitChange, tieredTraitInsight, tieredTraitScaleTenths, traitLevel, verifyTieredWorldBytes,
  type TieredMoraleClubMatch, type TieredTraitChangeFacts,
} from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { clubMoraleView } from "../../apps/web/src/tiered/tiered-morale-view.js";
import { characterWords, knownCharacterText, listCharacterText, profileTraitsView } from "../../apps/web/src/tiered/tiered-traits-view.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const { world, nationPack } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const MANAGED = "team-17";
const SEED = "lcxxvi-stage8b-traits-unit-v1";
const CAREER = { worldId: "world-stage8b-unit", careerId: "career-stage8b-unit", baseSeed: SEED, startDate: "2027-03-01", world, nationPack, controlledTeamId: MANAGED } as const;
const created17 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V17_VERSION });
const v17 = created17.state as PersistentWorldStateV17;
const v15 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V15_VERSION }).state as PersistentWorldStateV15;
const teams = v15.lifecycle.activeWorld.teams;
const players = v15.lifecycle.activeWorld.players;
const byId = new Map(players.map((p) => [p.playerId, p]));
const squadOf = (teamId: string) => teams.find((t) => t.teamId === teamId)!.squadIds;
const calendarYear = v15.currentCalendarYear;
const ageOf = (id: string) => calendarYear - Number.parseInt(byId.get(id)!.birthDate.slice(0, 4), 10);
const regularsOf = (teamId: string) => tieredRegulars(teamId, squadOf(teamId).map((id) => byId.get(id)!));
const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x]) as [string, string];

/** Morale state V2 with every player at 50, no reason, the middle traits except the chosen ones, and the chosen bonds. */
function moraleV2(traits: Record<string, string> = {}, bonds: TieredMoraleStateV2["bonds"] = [], values: Record<string, number> = {}): TieredMoraleStateV2 {
  const { moraleSha256: _s, ...core } = tieredMoraleStateV2FromV1(v15.morale, SEED);
  void _s;
  return sealTieredMoraleState({
    ...core, bonds: [...bonds].sort((p, q) => (`${p[0]}|${p[1]}` < `${q[0]}|${q[1]}` ? -1 : 1)),
    players: core.players.map((p) => [p[0], values[p[0]] ?? 50, p[2], "NEUTRAL", 0, null, traits[p[0]] ?? "11111"]) as TieredMoraleStateV2["players"],
  });
}
function match(home: string, away: string, homeXi: readonly string[], awayXi: readonly string[], winner: string | null): TieredMoraleClubMatch {
  return {
    matchDayDate: "2027-04-01",
    selectedTeams: [{ teamId: home, playerIds: [...homeXi] }, { teamId: away, playerIds: [...awayXi] }] as unknown as T20TeamSelection[],
    scorecard: { result: winner ? { kind: "WIN", winnerTeamId: winner } : { kind: "NO_RESULT" } },
  };
}
const freeAgentIds = v15.economy.freeAgents.map((f) => f.playerId);
const facts = { championTeamId: "team-01", tierWinners: ["team-01", "team-09", "team-17"], movements: [{ teamId: "team-09", direction: "PROMOTED" as const }, { teamId: "team-07", direction: "RELEGATED" as const }] };
const LOWER = ["team-09", "team-12", "team-17", "team-18"];
const seasonEnd = (morale: TieredMoraleStateV2, baseSeed = SEED, tracker = createTieredMoraleTracker(morale, { teams, players, calendarYear })) =>
  tieredMoraleSeasonEnd({ morale, tracker, teams, freeAgentIds, end: facts, baseSeed, lowerTierTeamIds: LOWER });

describe("stage 8B: the draws (item 157)", () => {
  it("five digits from the base seed and player id only: 25/50/25 a level, leadership 30/55/15", () => {
    const counts = [0, 1, 2, 3, 4].map(() => [0, 0, 0]);
    const N = 4000;
    for (let i = 0; i < N; i += 1) {
      const t = tieredInitialTraits("spread-seed", `p-${i}`);
      expect(t).toMatch(/^[012]{5}$/);
      for (let k = 0; k < 5; k += 1) counts[k]![traitLevel(t, k)]! += 1;
    }
    for (let k = 0; k < 5; k += 1) {
      const want = k === 3 ? [30, 55, 15] : [25, 50, 25];
      counts[k]!.forEach((c, lv) => expect(Math.abs((100 * c) / N - want[lv]!)).toBeLessThan(3));
    }
    expect(tieredInitialTraits(SEED, "x1")).toBe(tieredInitialTraits(SEED, "x1"));
    const differ = Array.from({ length: 50 }, (_, i) => tieredInitialTraits("seed-a", `q${i}`) !== tieredInitialTraits("seed-b", `q${i}`)).filter(Boolean).length;
    expect(differ).toBeGreaterThan(30);
  });

  it("a new V17 career's players carry their draws; the name layer career is the same characters", () => {
    expect(v17.morale.moraleVersion).toBe(TIERED_MORALE_STATE_V2_VERSION);
    expect(v17.nameLayer).toBeNull();
    for (const p of v17.morale.players) expect(p[6]).toBe(tieredInitialTraits(SEED, p[0]));
    expect(v17.morale.traitChanges).toEqual([]);
    const layered = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V17_VERSION, nameLayer: true }).state as PersistentWorldStateV17;
    expect(layered.nameLayer).toEqual(tieredNameLayerRef());
    expect(canonicalJson(layered.morale)).toBe(canonicalJson(v17.morale));
    expect(tieredSaveHasTraits(v17)).toBe(true);
    expect(tieredSaveHasTraits(v15)).toBe(false);
  });
});

describe("stage 8B: the effect numbers of rules V2 (item 155)", () => {
  it("scales, drift divisors, the loyalty refusal points, the flip chances, friend points and the Private cap", () => {
    expect([0, 1, 2].map((l) => tieredTraitScaleTenths(`1${l}111`, "PROMOTED"))).toEqual([5, 10, 15]);
    expect([0, 1, 2].map((l) => tieredTraitScaleTenths(`1${l}111`, "CHAMPIONS"))).toEqual([5, 10, 15]);
    expect([0, 1, 2].map((l) => tieredTraitScaleTenths(`11${l}11`, "UNDERPAID"))).toEqual([15, 10, 5]);
    expect([0, 1, 2].map((l) => tieredTraitScaleTenths(`111${l}1`, "MADE_CAPTAIN"))).toEqual([5, 10, 15]);
    expect([0, 1, 2].map((l) => tieredTraitScaleTenths(`1111${l}`, "PLAYED_WITH_FRIEND"))).toEqual([5, 10, 15]);
    expect(tieredTraitScaleTenths("02020", "CLUB_WINNING")).toBe(10);
    expect([0, 1, 2].map((l) => tieredDriftDivisor(`${l}1111`))).toEqual([22, 16, 11]);
    expect([tieredLoyalRefusalPercent(2, 0), tieredLoyalRefusalPercent(2, 2), tieredLoyalRefusalPercent(35, 0), tieredLoyalRefusalPercent(38, 0), tieredLoyalRefusalPercent(3, 2)]).toEqual([6, 1, 39, 40, 1]);
    expect(tieredSourChance("11111")).toBe(15);
    expect(tieredSourChance("02101")).toBe(35);
    expect(tieredSourChance("21112")).toBe(0);
    expect(tieredMendChance("11111", "11111")).toBe(30);
    expect(tieredMendChance("11112", "11112")).toBe(50);
    expect(tieredMendChance("01110", "01110")).toBe(0);
    expect(tieredFriendChancePoints("11112", "11112")).toBe(6);
    expect(tieredFriendChancePoints("11110", "11112")).toBe(0);
    expect(tieredFriendChancePoints("11110", "11110")).toBe(-6);
    expect([tieredFriendCap("11110", 2), tieredFriendCap("11111", 2), tieredFriendCap("11112", 2)]).toEqual([1, 2, 2]);
  });

  it("the match drift by temperament: trunc((m - 50) / 22, 16 or 11)", () => {
    const regs = regularsOf(MANAGED);
    const id = regs[1]!;
    const after = (temp: number) => {
      const t = createTieredMoraleTracker(moraleV2({ [id]: `${temp}1111` }, [], { [id]: 90 }), { teams, players, calendarYear });
      t.club(match(MANAGED, "team-18", regs, regularsOf("team-18"), null), new Set());
      return t.moraleOf(id);
    };
    expect([after(0), after(1), after(2)]).toEqual([89, 88, 87]);
  });

  it("the season end: tier moves and titles scaled by ambition, and 'Wants to play at a higher level' -3", () => {
    const promoted = squadOf("team-09")[0]!, relegated = squadOf("team-07")[0]!, champion = squadOf("team-01")[0]!;
    const stuck = regularsOf("team-12")[0]!, stuckBench = squadOf("team-12").find((x) => !regularsOf("team-12").includes(x))!, top = regularsOf("team-03")[0]!;
    const amb = (lv: number) => moraleV2({ [promoted]: `1${lv}111`, [relegated]: `1${lv}111`, [champion]: `1${lv}111`, [stuck]: `1${lv}111`, [stuckBench]: `1${lv}111`, [top]: `1${lv}111` });
    const c0 = seasonEnd(amb(0)), c1 = seasonEnd(amb(1)), c2 = seasonEnd(amb(2));
    expect([c0, c1, c2].map((c) => c.book.get(promoted))).toEqual([55, 60, 65]);
    expect([c0, c1, c2].map((c) => c.book.get(relegated))).toEqual([50 - 4, 50 - 8, 50 - 12]);
    expect([c0, c1, c2].map((c) => c.book.get(champion))).toEqual([53, 56, 59]);
    // Promoted and tier 2 champion: 8 + 2, scaled. Only an Ambitious regular of a tier 2 or 3 club that was not promoted; not a squad player, not a tier 1 club.
    expect([c0, c1, c2].map((c) => c.book.get(stuck))).toEqual([50, 50, 47]);
    expect(c2.book.get(stuckBench)).toBe(50);
    expect(c2.book.get(top)).toBe(50);
    expect(c2.book.get(regularsOf("team-09").find((x) => x !== promoted)!)).toBe(60);
  });

  it("the refusal chance at the renewals: 8A's curve moved +4, 0 or -4 by loyalty, clamped 1 to 40", () => {
    const [a, b, c] = squadOf("team-12");
    const carry = seasonEnd(moraleV2({ [a!]: "11011", [b!]: "11111", [c!]: "11211" }, [], { [a!]: 10, [b!]: 10, [c!]: 90 }));
    const r = tieredMoraleAtRenewals(carry);
    const curve = (id: string) => tieredRefusalPercent(carry.book.get(id));
    expect(r.percentOf(a!)).toBe(Math.min(40, curve(a!) + 4));
    expect(r.percentOf(b!)).toBe(curve(b!));
    expect(r.percentOf(c!)).toBe(Math.max(1, curve(c!) - 4));
    expect([r.loyaltyOf!(a!), r.loyaltyOf!(b!), r.loyaltyOf!(c!)]).toEqual([0, 1, 2]);
  });
});

describe("stage 8B: the 11 change rules, in order, one level at a time (item 158)", () => {
  const base: TieredTraitChangeFacts = { traits: "11111", age: 26, tenure: 2, clubBefore: "team-01", clubAfter: "team-01", regular: false, clubPromotedOrChampion: false, captainAllSeason: false, friends: 1 };
  const cases: readonly (readonly [string, Partial<TieredTraitChangeFacts>, number, number, number, number])[] = [
    ["TEMP_MATURES", { traits: "01111", age: 28 }, 12, 0, 0, 1],
    ["TEMP_CALMS", { age: 31 }, 6, 0, 1, 2],
    ["AMB_FADES", { traits: "22111", age: 31 }, 12, 1, 2, 1],
    ["AMB_CONTENT", { traits: "21111", age: 33 }, 10, 1, 1, 0],
    ["AMB_RISES", { age: 24, regular: true, clubPromotedOrChampion: true }, 15, 1, 1, 2],
    ["LOY_GROWS", { tenure: 5 }, 10, 2, 1, 2],
    ["LOY_FALLS", { clubAfter: "team-02", tenure: 1 }, 20, 2, 1, 0],
    ["LEAD_CAPTAIN", { captainAllSeason: true }, 15, 3, 1, 2],
    ["LEAD_SENIOR", { traits: "11101", age: 30, regular: true }, 8, 3, 0, 1],
    ["SOC_FRIENDS", { friends: 2 }, 10, 4, 1, 2],
    ["SOC_ALONE", { friends: 0, tenure: 3 }, 8, 4, 1, 0],
  ];
  const N = 3000;

  it("each rule fires at about its chance, on its own condition, changing its trait by one level", () => {
    expect(Array.from({ length: 200 }, (_, i) => tieredTraitChange(SEED, 3, `n${i}`, base))).toEqual(Array(200).fill(null));
    for (const [code, over, chance, trait, from, to] of cases) {
      let fired = 0;
      for (let i = 0; i < N; i += 1) {
        const out = tieredTraitChange(SEED, 4, `c${i}`, { ...base, ...over });
        if (!out) continue;
        fired += 1;
        expect(out).toEqual({ trait, from, to, code });
      }
      expect(Math.abs((100 * fired) / N - chance), code).toBeLessThan(2.5);
    }
  });

  it("the edges: a free agent's move is no fall, a young ambitious player needs a regular place at a lifted club, the oldest settle", () => {
    const never = (over: Partial<TieredTraitChangeFacts>) => Array.from({ length: 400 }, (_, i) => tieredTraitChange(SEED, 5, `e${i}`, { ...base, ...over })).every((x) => x === null);
    expect(never({ traits: "01111", age: 27 })).toBe(true);
    expect(never({ clubBefore: null, clubAfter: "team-02" })).toBe(true);
    expect(never({ age: 25, regular: true, clubPromotedOrChampion: true })).toBe(true);
    expect(never({ age: 24, regular: false, clubPromotedOrChampion: true })).toBe(true);
    expect(never({ traits: "11211", tenure: 9 })).toBe(true);
    expect(never({ captainAllSeason: true, clubAfter: "team-02", traits: "11011" })).toBe(true);
    expect(never({ traits: "11110", friends: 0, tenure: 3 })).toBe(true);
  });

  it("only the first rule whose draw falls below its chance changes a trait", () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < N; i += 1) {
      const out = tieredTraitChange(SEED, 6, `o${i}`, { ...base, traits: "02111", age: 33 });
      if (out) counts.set(out.code, (counts.get(out.code) ?? 0) + 1);
    }
    // TEMP_MATURES (12%) first, then AMB_FADES (12% of the rest); TEMP_CALMS and AMB_CONTENT do not apply.
    expect([...counts.keys()].sort()).toEqual(["AMB_FADES", "TEMP_MATURES"]);
    expect(Math.abs((100 * counts.get("AMB_FADES")!) / N - 12 * 0.88)).toBeLessThan(2.5);
  });
});

describe("stage 8B: captains, mentoring and the bond flips (items 156 and 159)", () => {
  it("a new career's captain is a regular of the highest leadership at each club", () => {
    const traits = new Map(v17.morale.players.map((p) => [p[0], p[6]]));
    let leaders = 0;
    for (const [teamId, captain] of v17.morale.captains) {
      const regs = tieredRegulars(teamId, v17.lifecycle.activeWorld.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!));
      expect(regs).toContain(captain);
      const best = Math.max(...regs.map((id) => traitLevel(traits.get(id)!, 3)));
      expect(traitLevel(traits.get(captain)!, 3)).toBe(best);
      if (best === 2) leaders += 1;
    }
    expect(leaders).toBeGreaterThan(12);
  });

  it("'Looked after by the captain': +2 at the opening for squad-mates 22 and under of a Natural leader captain", () => {
    const captain = v15.morale.captains.find((c) => c[0] === MANAGED)![1];
    const young = squadOf(MANAGED).filter((id) => id !== captain && ageOf(id) <= 22);
    const older = squadOf(MANAGED).filter((id) => id !== captain && ageOf(id) > 22);
    expect(young.length).toBeGreaterThan(0);
    const world2 = { players, calendarYear };
    const leader = tieredOpeningMorale(moraleV2({ [captain]: "11121" }), teams, world2), plain = tieredOpeningMorale(moraleV2({ [captain]: "11111" }), teams, world2);
    for (const id of young) expect(leader.get(id)).toBe(plain.get(id)! + MORALE_TRAIT_RULES_V2.lookedAfter);
    for (const id of older) expect(leader.get(id)).toBe(plain.get(id));
    expect(leader.get(squadOf("team-03")[0]!)).toBe(plain.get(squadOf("team-03")[0]!));
  });

  // A regular and a squad player of the same role at the managed club, the squad player 23 or older.
  const regs = regularsOf(MANAGED);
  const bench = squadOf(MANAGED).filter((id) => !regs.includes(id) && ageOf(id) >= 23);
  const [reg, squad] = (() => {
    for (const b of bench) { const r = regs.find((x) => byId.get(x)!.role === byId.get(b)!.role); if (r) return [r, b] as const; }
    throw new Error("no pair");
  })();

  it("a friendship sours when the regular played 4 or more matches more (15% with the middle traits; -2 each, 'Fell out with')", () => {
    const xi = regs;
    const ended = (seed: string, games: number) => {
      const morale = moraleV2({}, [[...pair(reg, squad), "FRIEND", 1, 0]]);
      const t = createTieredMoraleTracker(morale, { teams, players, calendarYear });
      for (let i = 0; i < games; i += 1) t.club(match(MANAGED, "team-18", xi, regularsOf("team-18"), null), new Set());
      return seasonEnd(morale, seed, t);
    };
    const seeds = Array.from({ length: 80 }, (_, i) => `sour-${i}`);
    const sours = seeds.filter((s) => tieredBondFlipDraw(s, 1, "SOUR", reg, squad) < 15);
    const stays = seeds.filter((s) => tieredBondFlipDraw(s, 1, "SOUR", reg, squad) >= 15);
    expect(sours.length).toBeGreaterThan(0);
    const soured = ended(sours[0]!, 4), kept = ended(stays[0]!, 4), close = ended(sours[0]!, 3);
    const key = pair(reg, squad).join("|");
    expect(soured.bonds.get(key)!.kind).toBe("RIVAL");
    expect(kept.bonds.get(key)!.kind).toBe("FRIEND");
    expect(close.bonds.get(key)!.kind).toBe("FRIEND");
    expect(soured.book.get(reg)).toBe(kept.book.get(reg)! + MORALE_TRAIT_RULES_V2.sourPoints);
    expect(soured.book.get(squad)).toBe(kept.book.get(squad)! + MORALE_TRAIT_RULES_V2.sourPoints);
  });

  it("a rivalry of two regulars at one club mends at the opening (30% with the middle traits; +2 each), else ends", () => {
    const [a, b] = pair(regs[1]!, regs[2]!);
    const opened = (seed: string) => {
      const morale = moraleV2({}, [[a, b, "RIVAL", 1, 0]]);
      const end = tieredMoraleSeasonEnd({ morale, tracker: createTieredMoraleTracker(morale, { teams, players, calendarYear }), teams, freeAgentIds, end: facts, baseSeed: seed, lowerTierTeamIds: LOWER });
      const next = new Map<string, string | null>();
      for (const t of teams) for (const x of t.squadIds) next.set(x, t.teamId);
      for (const x of freeAgentIds) next.set(x, null);
      const carry = tieredMoraleAfterRollover(end, { renewedIds: [], nextClubOf: next, traitWorld: { baseSeed: seed, players, calendarYear: calendarYear + 1 } });
      const w = tieredMoraleOpeningWorld({ seasonNumber: 2, calendarYear: calendarYear + 1, baseSeed: seed, lifecycle: v15.lifecycle, economy: v15.economy, nationalityLedger: v15.nationalityLedger }, nationPack);
      const before = new Map([a, b].map((id) => [id, carry.book.get(id)]));
      return { out: tieredMoraleOpening({ carry, world: w, formBonds: false }), before };
    };
    const seeds = Array.from({ length: 60 }, (_, i) => `mend-${i}`);
    const mend = seeds.find((s) => tieredBondFlipDraw(s, 2, "MEND", a, b) < 30)!;
    const part = seeds.find((s) => tieredBondFlipDraw(s, 2, "MEND", a, b) >= 30)!;
    const m = opened(mend), p = opened(part);
    expect(m.out.state.bonds.find((x) => x[0] === a && x[1] === b)).toEqual([a, b, "FRIEND", 2, 0]);
    expect(p.out.state.bonds.find((x) => x[0] === a && x[1] === b)).toBeUndefined();
    // The opening's other drivers (contract year, underpaid) do not depend on the seed: the difference is the +2.
    const moved = (o: typeof m, id: string) => o.out.state.players.find((x) => x[0] === id)![1] - o.before.get(id)!;
    for (const id of [a, b]) expect(moved(m, id) - moved(p, id)).toBe(MORALE_TRAIT_RULES_V2.mendPoints);
  });
});

describe("stage 8B: the reveal (item 160)", () => {
  it("insight is the matches seen (at most 24), +4 Good, +8 Elite, +12 targeted; thresholds 4, 12, 16, 8, 12", () => {
    expect([tieredTraitInsight(30, "BASIC", false), tieredTraitInsight(3, "GOOD", false), tieredTraitInsight(0, "ELITE", true), tieredTraitInsight(-1, "BASIC", false)]).toEqual([24, 7, 20, 0]);
    expect(TIERED_TRAIT_REVEAL_THRESHOLDS).toEqual([4, 12, 16, 8, 12]);
    expect(tieredKnownTraits("02120", 3)).toEqual([null, null, null, null, null]);
    expect(tieredKnownTraits("02120", 4)).toEqual([0, null, null, null, null]);
    expect(tieredKnownTraits("02120", 8)).toEqual([0, null, null, 2, null]);
    expect(tieredKnownTraits("02120", 12)).toEqual([0, 2, null, 2, 0]);
    expect(tieredKnownTraits("02120", 16)).toEqual([0, 2, 1, 2, 0]);
  });

  it("the page: the club's own players exactly; another club's player only as far as the managed club's scouting goes", () => {
    const own = squadOf(MANAGED)[0]!;
    const other = squadOf("team-03")[0]!;
    const traits = new Map(v17.morale.players.map((p) => [p[0], p[6]]));
    const mine = profileTraitsView(v17, MANAGED, own)!;
    expect(mine.rows.map((r) => r.word === null)).toEqual([false, false, false, false, false]);
    expect(mine.insight).toBeNull();
    expect(listCharacterText(v17, MANAGED, own)).toBe(characterWords(traits.get(own)!));
    const unseen = profileTraitsView(v17, MANAGED, other)!;
    expect(unseen.rows.every((r) => r.word === null && r.line === null)).toBe(true);
    expect(unseen.summary).toBe("None known yet");
    // Seen 24 times by Elite scouts, and a target: every trait.
    const scouted = structuredClone(v17) as PersistentWorldStateV17;
    const club = scouted.scouting.clubs.find((c) => c.teamId === MANAGED)! as unknown as { level: string; known: [string, number, ...number[]][]; targets: [string, number][] };
    club.level = "ELITE";
    const entry = club.known.find((e) => e[0] === other);
    if (entry) entry[1] = 24;
    club.targets = [[other, 1]];
    const seen = profileTraitsView(scouted, MANAGED, other)!;
    expect(seen.rows.map((r) => r.word === null)).toEqual([false, false, false, false, false]);
    expect(seen.summary).toBe(knownCharacterText([0, 1, 2, 3, 4].map((t) => traitLevel(traits.get(other)!, t))));
    expect(seen.insight).toMatch(/Elite scouting; a target$/);
    // No trait text without traits; the squad view carries the character of its own players only.
    expect(profileTraitsView(v15, MANAGED, own)).toBeNull();
    const squadView = clubMoraleView(v17, MANAGED)!;
    expect(squadView.players.every((p) => typeof p.character === "string")).toBe(true);
    expect(canonicalJson(squadView)).not.toContain(other);
  });

  it("8B's lines and words use no pronouns (item 164)", () => {
    const text = readFileSync(new URL("../../apps/web/src/tiered/tiered-traits-view.ts", import.meta.url), "utf8").split("\n").filter((l) => /^\s*\[?"/.test(l) || /: "/.test(l)).join("\n");
    expect(text).toContain("Natural leader");
    expect(text).not.toMatch(/\b(he|him|his|she|her|hers|they|them|their|themselves|himself|herself)\b/i);
  });
});

describe("stage 8B: world state V17 and the upgrades (item 161)", () => {
  const v16 = createNewTieredWorldState({ ...CAREER, worldStateVersion: PERSISTENT_WORLD_STATE_V16_VERSION }).state as PersistentWorldStateV16;

  it("V15 to V17 at a season opening: traits drawn as at a career's start; morale, captains and bonds kept; twice identical; V15 unchanged", () => {
    const before = canonicalJson(v15);
    const up = migrateTieredWorldStateV15OrV16ToV17(v15);
    expect(canonicalJson(migrateTieredWorldStateV15OrV16ToV17(v15))).toBe(canonicalJson(up));
    expect(canonicalJson(v15)).toBe(before);
    expect(up.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V17_VERSION);
    expect(up.nameLayer).toBeNull();
    expect(up.morale.players.map((p) => p.slice(0, 6))).toEqual(v15.morale.players.map((p) => [...p]));
    expect(up.morale.players.map((p) => p[6])).toEqual(v15.morale.players.map((p) => tieredInitialTraits(SEED, p[0])));
    expect(up.morale.captains).toEqual(v15.morale.captains);
    expect(up.morale.bonds).toEqual(v15.morale.bonds);
    expect(up.morale.traitChanges).toEqual([]);
    const { stateSha256: _a, worldStateVersion: _b, morale: _c, nameLayer: _d, ...restUp } = up;
    const { stateSha256: _e, worldStateVersion: _f, morale: _g, ...rest15 } = v15;
    void _a; void _b; void _c; void _d; void _e; void _f; void _g;
    expect(canonicalJson(restUp)).toBe(canonicalJson(rest15));
  });

  it("V16 to V17 keeps the name layer; the upgrade is refused once the season has started", () => {
    const up = migrateTieredWorldStateV15OrV16ToV17(v16);
    expect(up.nameLayer).toEqual(v16.nameLayer);
    expect(canonicalJson(up.morale)).toBe(canonicalJson(migrateTieredWorldStateV15OrV16ToV17(v15).morale));
    const started = { ...v15, currentSeason: { ...v15.currentSeason, revision: 1 } } as PersistentWorldStateV15;
    expect(() => migrateTieredWorldStateV15OrV16ToV17(started)).toThrow(/MIGRATION_NOT_AT_SEASON_OPENING/);
  });

  it("saved, loaded and exported as V18; a changed trait change is refused", async () => {
    await validateTieredWorldState(v17);
    await validateTieredWorldState(JSON.parse(JSON.stringify(migrateTieredWorldStateV15OrV16ToV17(v16))));
    const id = v17.morale.players[0]![0];
    const lv = traitLevel(v17.morale.players[0]![6], 0);
    const { moraleSha256: _m, ...mcore } = v17.morale;
    void _m;
    // A change in season 1 at season 1's opening is not a change of a season played.
    const badMorale = { ...mcore, traitChanges: [[id, 0, lv === 0 ? 1 : lv - 1, lv, 1, "TEMP_MATURES"]] } as unknown as Omit<TieredMoraleStateV2, "moraleSha256">;
    const { stateSha256: _s, ...core } = v17;
    void _s;
    const bad = sealTieredOpeningState({ ...core, morale: sealTieredMoraleState(badMorale) } as never);
    await expect(validateTieredWorldState(JSON.parse(JSON.stringify(bad)))).rejects.toThrow(/MORALE_TRAIT_CHANGE/);
    const tampered = { ...v17, morale: { ...v17.morale, players: v17.morale.players.map((p, i) => (i === 0 ? [...p.slice(0, 6), p[6] === "22222" ? "00000" : "22222"] : p)) } };
    await expect(validateTieredWorldState(JSON.parse(JSON.stringify(tampered)))).rejects.toThrow();
    const OWNER = "owner-b";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ saveId: "s", kind: "AUTO", title: "Stage 8B", expectedRevision: null, state: v17, ownerId: OWNER, now: 1_000, updatedAt: "2027-03-01T00:00:00.000Z", rosterPacks: [created17.seasonPack] });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(v17));
    const exported = await exportPortableCurrentStreamed(repo, "s", "2027-03-01T00:00:00.000Z");
    expect(portableArchiveVersion(exported)).toBe(PERSISTENT_WORLD_PORTABLE_V18_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const imported = await importPortableStreamed(fresh, exported, { saveId: "s", title: "Stage 8B", ownerId: OWNER, now: 2_000, updatedAt: "2027-03-01T00:00:00.000Z" });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(v17));
  }, 120_000);

  it("a V15 career is untouched: its morale is V1 and reads no traits", () => {
    expect((v15.morale as TieredMoraleStateV1).moraleVersion).not.toBe(TIERED_MORALE_STATE_V2_VERSION);
    expect(profileTraitsView(v15, MANAGED, squadOf(MANAGED)[0]!)).toBeNull();
  });
});
