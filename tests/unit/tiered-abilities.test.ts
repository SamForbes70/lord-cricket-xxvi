/**
 * Players whose abilities match their names, in new three-tier careers with the default names
 * (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md): the abilities list's file, who it leaves alone, the star players' new
 * places and the three guests, the elevens and batting orders, world state V25, and saving and exporting. The names are
 * checked over a whole season in tiered-name-layer-season.test.ts, and match balance by scripts/names/player-likeness-soak.ts.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson, type Player, type WorldPack } from "@lcxxvi/contracts";
import {
  PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION, PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION, PERSISTENT_WORLD_STATE_V22_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION,
  PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION, PERSISTENT_WORLD_STATE_V25_VERSION, PersistentWorldStateV24Schema, PersistentWorldStateV25Schema, type PersistentWorldStateV25,
} from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { isBowlingCapable } from "@lcxxvi/data";
import {
  T20_TIERED_LEAGUE_COMPETITION, TIERED_ABILITIES, TIERED_ABILITIES_CANONICAL_SHA256, TIERED_FEATURED_PACK, TIERED_FEATURED_PACK_V2, TIERED_FEATURED_PACK_V2_CANONICAL_SHA256,
  validateTieredAbilities,
} from "@lcxxvi/data/tiered";
import { createStateHasher } from "@lcxxvi/simulation";
import * as sim from "@lcxxvi/simulation/tiered";
import type { TieredCareerSaveState } from "@lcxxvi/simulation/tiered";
import { MemoryTieredWorldStore, TieredWorldRepository, validateTieredWorldState } from "@lcxxvi/persistence/tiered";
import { exportPortableCurrentStreamed, importPortableStreamed, portableArchiveVersion } from "@lcxxvi/persistence/tiered-portable";
import { createTieredRuntime } from "../../apps/web/src/tiered/tiered-runtime.js";

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url)));
const manifest = JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8"));
const { world, nationPack } = sim.verifyTieredWorldBytes(read("fictional-tiers-24-01.json"), manifest, read("fictional-nations-08-01.json"));
const layer = sim.verifyTieredNameLayerV2Bytes(read("australian-indian-names-24-02.json"), world);
const bytes = read("namesake-abilities-24-01.json");
const list = sim.verifyTieredAbilitiesBytes(bytes, world);
const raw = JSON.parse(Buffer.from(bytes).toString("utf8")) as { players: [string, string, string, string, string | null, string][] };
const TIERS = T20_TIERED_LEAGUE_COMPETITION.initialTiers.map((t) => t.teamIds as readonly string[]);
const CHILDREN = ["p273", "p280"];
/**
 * No birth date has been found for these, so they get no likeness until one is (the owner's decision). In T20 they move with
 * their club when the clubs are levelled, as everyone does: `CLUB_MOVES`, batting then bowling.
 */
const NO_BIRTH_DATE = [
  "p068", "p080", "p178", "p191", "p199", "p215", "p227", "p237", "p257", "p276", "p277", "p285", "p290",
  "p300", "p308", "p320", "p416", "p441", "p442", "p443", "p444", "p445", "p446", "p447", "p448", "p449",
  "p450", "p451", "p452", "p453", "p454", "p455", "p456", "p457", "p458", "p459", "p460", "p473", "p480",
];
const CLUB_MOVES: Readonly<Record<string, readonly [batting: number, bowling: number]>> = {
  "team-04": [0, 2], "team-09": [0, 1], "team-10": [1, 0], "team-11": [0, 1], "team-12": [0, 1], "team-13": [-1, -3],
  "team-14": [0, -4], "team-15": [0, -1], "team-16": [1, 4], "team-21": [0, 1], "team-23": [0, -4], "team-24": [3, 4],
};
const BATTING = ["defence", "timing", "power", "rotation", "vsPace", "vsSpin"];
const BOWLING = ["control", "movement", "variation", "stamina"];
const GUESTS = TIERED_FEATURED_PACK_V2.guests;
const FORMATS = ["T20", "ODI", "RED_BALL"] as const;
const PACE = ["FAST", "MEDIUM"];
const begin = (baseSeed: string, effective: WorldPack = world, editedTraitIds: ReadonlySet<string> = new Set(), extra: object = {}) =>
  sim.withTieredAbilities({ base: world, effective, editedTraitIds, abilities: list, baseSeed, ...extra });
const playerOf = (w: Pick<WorldPack, "players">, id: string) => w.players.find((p) => p.playerId === id)!;
const teamOf = (id: string) => world.teams.find((t) => t.squadIds.includes(id))!.teamId;
const positionsOf = (s: ReturnType<typeof begin>) => sim.tieredSelectionPositions(s.abilities, s.featuredPlayers);

const AT = "2027-03-01T00:00:00.000Z";
const CAREER = { worldId: "world-abilities", careerId: "career-abilities", baseSeed: "lcxxvi-abilities-unit", startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-02" } as const;
const make = (extra: object) => sim.createNewTieredWorldState({ ...CAREER, ...extra } as never);
const V25 = { worldStateVersion: PERSISTENT_WORLD_STATE_V25_VERSION, nameLayer: "V2", abilities: list };
const made = make(V25);
const opening = made.state as unknown as PersistentWorldStateV25;
const realSetTimeout = globalThis.setTimeout;
const turn = () => new Promise<void>((resolve) => realSetTimeout(resolve, 0));
function day(state: TieredCareerSaveState) {
  const steps = sim.playTieredWorldToNextMatchDaySteps({ state, nationPack, pressOfficer: adviseTieredPressV1 });
  for (let s = steps.next(); ; s = steps.next()) if (s.done) return s.value;
}
/** A save without its versions, the hashes that cover them, and what V25 adds. */
const body = (state: object) => {
  const drop = new Set(["worldStateVersion", "stateSha256", "openingStateSha256", "abilities"]);
  return JSON.stringify(state, (key, value: unknown) => (drop.has(key) ? undefined : value));
};
type Squad = readonly Player[];
const fit = (squad: Squad, out: readonly string[] = []) => squad.map((player) => ({
  player, condition: { fatigueBp: 0, availability: out.includes(player.playerId) ? "UNAVAILABLE" as const : "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 },
}));
const squadOf = (w: WorldPack, teamId: string): Squad => w.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => playerOf(w, id));

describe("the abilities list", () => {
  it("is the pinned file, for starting players only, and refuses any other", () => {
    expect(createStateHasher().hash(TIERED_ABILITIES)).toBe(TIERED_ABILITIES_CANONICAL_SHA256);
    expect(createStateHasher().hash(TIERED_FEATURED_PACK_V2)).toBe(TIERED_FEATURED_PACK_V2_CANONICAL_SHA256);
    expect(bytes.byteLength).toBe(TIERED_ABILITIES.file.byteLength);
    expect(list.size).toBe(478);
    const changed = bytes.slice();
    changed[changed.length - 8] = changed[changed.length - 8]! ^ 1;
    expect(() => sim.verifyTieredAbilitiesBytes(changed, world)).toThrow(/not the pinned list/);
    const edit = (change: (rows: typeof raw.players) => void) => { const copy = structuredClone(raw); change(copy.players); return () => validateTieredAbilities(copy, world); };
    expect(edit((r) => { r[1] = r[0]!; })).toThrow(/listed twice/);
    expect(edit((r) => { r.reverse(); })).toThrow(/out of order/);
    expect(edit((r) => { const x = r.find((p) => p[4] === "LEG_SPIN")!; x[3] = "L"; })).toThrow(/bowling hand and type/);
    expect(edit((r) => { const x = r.find((p) => p[1] === "BOWLER")!; x[4] = null; })).toThrow(/without a bowling type/);
  });

  it("gives nobody a rating outside today's range, a bowling type their hand cannot bowl, or a second place", () => {
    for (const [id, p] of list) {
      for (const f of FORMATS) for (const v of Object.values(p.skills[f])) expect(v >= 1 && v <= 90, id).toBe(true);
      if (NO_BIRTH_DATE.includes(id)) continue; // the generated world's own hand and type
      if (p.bowlingStyle === "OFF_SPIN" || p.bowlingStyle === "LEG_SPIN") expect(p.bowlHand, id).toBe("R");
      if (p.bowlingStyle === "SLOW_LEFT_ARM" || p.bowlingStyle === "LEFT_ARM_WRIST") expect(p.bowlHand, id).toBe("L");
    }
    const placed = TIERED_ABILITIES.positions.flat();
    expect(TIERED_ABILITIES.positions).toHaveLength(11);
    expect(new Set(placed).size).toBe(placed.length);
    for (const id of placed) expect(list.has(id), id).toBe(true);
  });

  it("holds nothing of where a name or an ability came from", () => {
    const text = Buffer.from(bytes).toString("utf8") + JSON.stringify(TIERED_ABILITIES) + JSON.stringify(TIERED_FEATURED_PACK_V2);
    for (const word of ["riginal", "ource", "http", "real name", "wiki"]) expect(text).not.toContain(word);
  });

  it("leaves p273 and p280 entirely as the generated world made them: no ability, position, new name, place or guest", () => {
    const ids = [...list.keys(), ...TIERED_ABILITIES.positions.flat(), ...TIERED_ABILITIES.reserveKeepers.map((r) => r.playerId), ...Object.keys(TIERED_ABILITIES.names),
      ...TIERED_FEATURED_PACK_V2.stars.map((s) => s.playerId), ...TIERED_FEATURED_PACK_V2.guestPlaces.flat()];
    for (const id of CHILDREN) {
      expect(ids).not.toContain(id);
      expect(canonicalJson(playerOf(begin("any").world, id))).toBe(canonicalJson(playerOf(world, id)));
      const { provenance: _a, ...now } = playerOf(opening.lifecycle.activeWorld, id); void _a;
      const { provenance: _b, ...then } = playerOf(world, id); void _b;
      expect(canonicalJson(now)).toBe(canonicalJson(then));
      expect(sim.tieredSavePositions(made.state)!.positionOf(id)).toBeNull();
    }
    // Everyone else is on the list.
    expect(world.players.map((p) => p.playerId).filter((id) => !list.has(id))).toEqual(CHILDREN);
  });

  it("gives the 39 with no birth date nothing but their generated selves and their club's movement in T20", () => {
    expect(NO_BIRTH_DATE).toHaveLength(39);
    const named = [...TIERED_ABILITIES.positions.flat(), ...TIERED_ABILITIES.reserveKeepers.map((r) => r.playerId), ...Object.keys(TIERED_ABILITIES.names), ...TIERED_FEATURED_PACK_V2.stars.map((s) => s.playerId)];
    const started = begin("any");
    const guests = new Set(started.featuredPlayers!.players.map((p) => p.playerId));
    expect(new Set(NO_BIRTH_DATE.map(teamOf))).toEqual(new Set(Object.keys(CLUB_MOVES)));
    for (const id of NO_BIRTH_DATE) {
      expect(named).not.toContain(id);
      expect(positionsOf(started).positionOf(id) === null || guests.has(id), id).toBe(true);
      const { playerId: _id, ...made } = playerOf(world, id); void _id;
      const [batting, bowling] = CLUB_MOVES[teamOf(id)]!;
      const bowls = made.role === "BOWLER" || made.role === "ALLROUNDER";
      const T20 = Object.fromEntries(Object.entries(made.skills.T20).map(([name, value]) =>
        [name, value + (BATTING.includes(name) ? batting : bowls && BOWLING.includes(name) ? bowling : 0)]));
      const expected = { role: made.role, batHand: made.batHand, bowlHand: made.bowlHand, bowlingStyle: made.bowlingStyle, skills: { ...made.skills, T20 } };
      expect(canonicalJson(list.get(id)!), id).toBe(canonicalJson(expected));
      // Eight of them are places kept ready for a guest, who then plays instead of them.
      if (!guests.has(id)) expect(canonicalJson(playerOf(started.world, id)), id).toBe(canonicalJson({ ...playerOf(world, id), ...expected }));
    }
  });

  it("makes the two records of a person who appears twice alike in kind, with their own ratings", () => {
    // Two starting players share a name but for a middle initial.
    const plain = (name: string) => name.split(" ").filter((w) => !/^[A-Z]\.?$/.test(w)).join(" ");
    const byName = new Map<string, string[]>();
    for (const p of layer.players) byName.set(plain(p.name), [...(byName.get(plain(p.name)) ?? []), p.playerId]);
    const pairs = [...byName.values()].filter((ids) => ids.length > 1);
    expect(pairs.length).toBeGreaterThan(80);
    for (const ids of pairs) {
      const kinds = ids.map((id) => { const { role, batHand, bowlHand, bowlingStyle } = list.get(id)!; return canonicalJson({ role, batHand, bowlHand, bowlingStyle }); });
      expect(new Set(kinds).size, ids.join()).toBe(1);
      expect(new Set(ids.map((id) => canonicalJson(list.get(id)!.skills))).size, ids.join()).toBe(ids.length);
    }
  });

  it("changes spellings only slightly, and never to a name another player has", () => {
    const now = new Map(layer.players.map((p) => [p.playerId, p.name]));
    for (const [id, name] of Object.entries(TIERED_ABILITIES.names)) {
      expect(name.split(" ").slice(1), id).toEqual(now.get(id)!.split(" ").slice(1));
      expect(name).not.toBe(now.get(id));
      now.set(id, name);
    }
    const all = [...now.values(), ...TIERED_FEATURED_PACK_V2.stars.map((s) => s.name), ...GUESTS.map((g) => g.name)].map((n) => n.toLowerCase());
    expect(new Set(all).size).toBe(all.length);
  });

  it("has the owner's number three at three, with some leg spin", () => {
    for (const p of layer.players.filter((x) => x.name.endsWith("Labuschang"))) {
      expect(TIERED_ABILITIES.positions[2]).toContain(p.playerId);
      expect(list.get(p.playerId)).toMatchObject({ role: "BATTER", batHand: "R", bowlHand: "R", bowlingStyle: "LEG_SPIN" });
      const { world: started, ...s } = begin("three");
      const teamId = teamOf(p.playerId);
      expect(sim.selectSeasonXIV4(teamId, fit(squadOf(started, teamId)), positionsOf(s as ReturnType<typeof begin>)).playerIds[2]).toBe(p.playerId);
    }
  });
});

describe("the star players and the three guests", () => {
  it("keeps the six stars as they were, at the same clubs, in little-known players' places", () => {
    expect(TIERED_FEATURED_PACK_V2.stars.map(({ featuredId: _f, playerId: _p, ...s }) => { void _f; void _p; return s; }))
      .toEqual(TIERED_FEATURED_PACK.players.map(({ playerId: _p, ...s }) => { void _p; return s; }));
    expect(TIERED_FEATURED_PACK_V2.stars.map((s) => [s.teamId, s.playerId])).toEqual([["team-01", "p008"], ["team-02", "p027"], ["team-03", "p059"], ["team-05", "p100"], ["team-06", "p115"], ["team-07", "p135"]]);
    for (const s of TIERED_FEATURED_PACK_V2.stars) expect(teamOf(s.playerId)).toBe(s.teamId);
  });

  it("has the best hands in the game with Atkins, and all three right-handed and 24 at the start", () => {
    for (const g of GUESTS) {
      expect(g).toMatchObject({ batHand: "R", bowlHand: "R" });
      expect(2027 - Number(g.birthDate.slice(0, 4)) - (g.birthDate.slice(5) <= "03-01" ? 0 : 1)).toBe(24);
    }
    const others = opening.lifecycle.activeWorld.players.filter((p) => p.name !== "Richard Atkins");
    expect(others).toHaveLength(479);
    for (const p of others) for (const f of FORMATS) expect(p.skills[f].catching).toBeLessThan(95);
    expect(GUESTS.find((g) => g.name === "Richard Atkins")!.skills.T20.catching).toBe(95);
  });

  it("puts one guest in each tier, at clubs the career's seed alone chooses", () => {
    TIERED_FEATURED_PACK_V2.guestPlaces.forEach((places, t) => expect(places.map(teamOf)).toEqual(TIERS[t]));
    const seen = GUESTS.map(() => [new Set<number>(), new Set<string>()] as const);
    for (let n = 0; n < 300; n += 1) {
      const places = sim.tieredGuestPlaces(`seed-${n}`, () => true);
      expect(places).toEqual(sim.tieredGuestPlaces(`seed-${n}`, () => true));
      expect(places.map((p) => TIERS.findIndex((t) => t.includes(teamOf(p.playerId))))).toEqual([0, 1, 2]);
      expect(new Set(places.map((p) => p.featuredId)).size).toBe(3);
      places.forEach((p, t) => { const s = seen[GUESTS.findIndex((g) => g.featuredId === p.featuredId)]!; s[0].add(t); s[1].add(teamOf(p.playerId)); });
    }
    for (const [tiers, clubs] of seen) { expect(tiers.size).toBe(3); expect(clubs.size).toBe(24); }
    // The user's club makes no difference.
    expect((make({ ...V25, controlledTeamId: "team-19" }).state as unknown as PersistentWorldStateV25).featuredPlayers).toEqual(opening.featuredPlayers);
  });

  it("sends a guest to the next club in the career's order when the place was edited, and leaves them out when none is free", () => {
    const [first] = sim.tieredGuestPlaces("edited", () => true);
    const taken = new Set([first!.playerId]);
    const [next, ...others] = sim.tieredGuestPlaces("edited", (id) => !taken.has(id));
    expect(next!.featuredId).toBe(first!.featuredId);
    expect(next!.playerId).not.toBe(first!.playerId);
    expect(others).toEqual(sim.tieredGuestPlaces("edited", () => true).slice(1));
    const edited = structuredClone(world);
    playerOf(edited, first!.playerId).name = "Edited Name";
    const started = begin("edited", edited);
    expect(started.featuredPlayers!.players).toContainEqual(next);
    expect(playerOf(started.world, first!.playerId)).toEqual(playerOf(edited, first!.playerId));
    const tierOne = new Set(TIERED_FEATURED_PACK_V2.guestPlaces[0]);
    expect(sim.tieredGuestPlaces("edited", (id) => !tierOne.has(id))).toEqual(others);
  });

  it("leaves every player the user edited as the user made them", () => {
    const edited = structuredClone(world);
    playerOf(edited, "p008").name = "Edited Star Place";
    playerOf(edited, "p033").skills.T20.timing = 12;
    const s = begin("user", edited, new Set(["p100", "p036"]));
    for (const id of ["p008", "p033", "p100", "p036"]) expect(playerOf(s.world, id), id).toEqual(playerOf(edited, id));
    expect(s.abilities.leftOutPlayerIds).toEqual(["p008", "p033", "p036", "p100"]);
    expect(s.featuredPlayers!.players.map((p) => p.featuredId)).not.toContain("paul-bracewell");
    expect(positionsOf(s).positionOf("p033")).toBeNull();
    expect(positionsOf(begin("user")).positionOf("p033")).toBe(3);
    expect(() => sim.assertTieredAbilities(s.abilities, s.featuredPlayers)).not.toThrow();
  });
});

describe("the elevens and the batting order", () => {
  it("are legal at every club, alone and with each guest, in every format", () => {
    let count = 0;
    TIERS.forEach((tier, t) => tier.forEach((teamId, c) => { for (const guest of [null, ...GUESTS]) {
      const place = TIERED_FEATURED_PACK_V2.guestPlaces[t]![c]!;
      const s = begin("legal", world, new Set(), { guestPlaces: guest ? [{ featuredId: guest.featuredId, playerId: place }] : [] });
      const at = positionsOf(s);
      const squad = squadOf(s.world, teamId);
      expect(squad.filter((p) => p.role === "KEEPER").length, teamId).toBeGreaterThanOrEqual(2);
      for (const f of FORMATS) {
        const batting = (p: Player) => p.skills[f].timing + p.skills[f].power + p.skills[f].defence + p.skills[f].rotation;
        const bowling = (p: Player) => p.skills[f].control + p.skills[f].movement + p.skills[f].variation;
        const { playerIds, keeperId } = sim.positionedEleven(squad, { batting, bowling, tieBreak: (a, b) => (a.playerId < b.playerId ? -1 : 1) }, batting, at);
        const where = `${teamId} ${f} ${guest?.featuredId ?? "alone"}`;
        const bowlers = squad.filter((p) => playerIds.includes(p.playerId) && p.playerId !== keeperId && isBowlingCapable(p));
        const pace = bowlers.filter((p) => PACE.includes(p.bowlingStyle!)).length;
        expect(new Set(playerIds).size, where).toBe(11);
        expect(squad.find((p) => p.playerId === keeperId)!.role, where).toBe("KEEPER");
        expect(at.isReserveKeeper(keeperId), where).toBe(false);
        expect(bowlers.length, where).toBeGreaterThanOrEqual(6);
        expect(pace, where).toBeGreaterThanOrEqual(2);
        expect(bowlers.length - pace, where).toBeGreaterThanOrEqual(1);
        if (guest?.alwaysPlays) expect(playerIds, where).toContain(place);
        count += 1;
      }
    } }));
    expect(count).toBe(288);
  });

  it("puts each player with a usual place in that order, and the rest where their batting puts them", () => {
    const s = begin("order");
    const at = positionsOf(s);
    for (const team of s.world.teams) {
      const { playerIds } = sim.selectSeasonXIV4(team.teamId, fit(squadOf(s.world, team.teamId)), at);
      const places = playerIds.map(at.positionOf).filter((p) => p !== null);
      // A usual place in the top four is taken exactly, unless an earlier one of the same or a higher place is in it.
      let last = 0;
      playerIds.forEach((id, i) => { const p = at.positionOf(id); if (p !== null && p <= 4) { last = Math.max(p, last + 1); expect(i + 1, `${team.teamId} ${id}`).toBe(last); } });
      // Someone who usually bats lower moves up where nobody is known for the first places, so the two groups are read apart.
      for (const group of [places.filter((p) => p <= 4), places.filter((p) => p > 4)]) expect(group, team.teamId).toEqual([...group].sort((a, b) => a - b));
      // No usual place of a team-24 player was established, and nobody at team-23 has a likeness, so those clubs are ordered by rating alone.
      if (["team-23", "team-24"].includes(team.teamId)) expect(places).toEqual([]);
      else expect(places.length, team.teamId).toBeGreaterThan(0);
    }
    const none = { positionOf: () => null, isReserveKeeper: () => false, alwaysPlays: () => false };
    for (const team of world.teams) {
      const squad = fit(squadOf(world, team.teamId));
      const xi = sim.selectSeasonXIV4(team.teamId, squad, none).playerIds.map((id) => playerOf(world, id));
      const batting = xi.map((p) => p.skills.T20.timing + p.skills.T20.power + p.skills.T20.defence + p.skills.T20.rotation);
      expect(batting).toEqual([...batting].sort((a, b) => b - a));
    }
  });

  it("uses a reserve keeper only when the club's own is missing", () => {
    const s = begin("reserve");
    const at = positionsOf(s);
    // Julian Penwright is team-03's second keeper, so its reserve stays a batter.
    expect(playerOf(s.world, "p053").role).toBe(list.get("p053")!.role);
    for (const { teamId, playerId } of TIERED_ABILITIES.reserveKeepers.filter((r) => r.teamId !== "team-03")) {
      const squad = squadOf(s.world, teamId);
      expect(playerOf(s.world, playerId).role, teamId).toBe("KEEPER");
      const { keeperId } = sim.selectSeasonXIV4(teamId, fit(squad), at);
      expect(keeperId, teamId).not.toBe(playerId);
      const own = squad.filter((p) => p.role === "KEEPER" && p.playerId !== playerId).map((p) => p.playerId);
      expect(sim.selectSeasonXIV4(teamId, fit(squad, own), at).keeperId, teamId).toBe(playerId);
    }
  });

  it("always plays Atkins at a club when he is fit, and for a nation only on merit", () => {
    const s = begin("atkins");
    const { playerId } = s.featuredPlayers!.players.find((p) => p.featuredId === "richard-atkins")!;
    const at = positionsOf(s);
    const squad = squadOf(s.world, teamOf(playerId));
    expect(sim.selectSeasonXIV4("t", fit(squad), at).playerIds).toContain(playerId);
    expect(sim.selectSeasonXIV4("t", fit(squad, [playerId]), at).playerIds).not.toContain(playerId);
    expect(sim.selectSeasonXIV4("t", fit(squad), { ...at, alwaysPlays: () => false }).playerIds).not.toContain(playerId);
  });
});

describe("world state V25", () => {
  it("with invented names is the V24 career, at the start and after two match days", async () => {
    let [a, b] = [make({ worldStateVersion: PERSISTENT_WORLD_STATE_V24_VERSION }).state, make({ worldStateVersion: PERSISTENT_WORLD_STATE_V25_VERSION }).state] as TieredCareerSaveState[];
    expect(b).toMatchObject({ abilities: null, featuredPlayers: null, nameLayer: null });
    for (let i = 0; i < 3; i += 1) {
      expect(body(b!)).toBe(body(a!));
      if (i === 2) break;
      a = day(a!).state;
      await turn();
      b = day(b!).state;
      await turn();
    }
  }, 600_000);

  it("takes the list only with the default names, and only in V25", () => {
    for (const wrong of [{ ...V25, nameLayer: undefined }, { ...V25, abilities: undefined }, { ...V25, featuredPlayers: true }, { ...V25, worldStateVersion: PERSISTENT_WORLD_STATE_V24_VERSION }]) {
      expect(() => make(wrong)).toThrow(/ABILITIES_WITH_THE_DEFAULT_NAMES/);
    }
    expect(PersistentWorldStateV25Schema.safeParse(opening).success).toBe(true);
    expect(PersistentWorldStateV24Schema.safeParse(opening).success).toBe(false);
    expect(make(V25).state.stateSha256).toBe(opening.stateSha256);
  });

  it("refuses a forged reference", () => {
    const { stateSha256: _h, ...core } = opening; void _h;
    const seal = (change: object) => () => sim.sealTieredOpeningState({ ...core, ...change } as never);
    expect(seal({})).not.toThrow();
    const f = opening.featuredPlayers!;
    const guests = f.players.slice(6);
    for (const players of [
      [{ featuredId: "paul-bracewell", playerId: "p020" }], [...f.players].reverse(), [...f.players.slice(0, 6), guests[1]!, guests[0]!],
      [...f.players.slice(0, 6), guests[0]!, { ...guests[0]!, playerId: guests[1]!.playerId }], [...f.players.slice(0, 6), { ...guests[0]!, playerId: "p001" }], [{ featuredId: "someone-else", playerId: "p008" }],
    ]) expect(seal({ featuredPlayers: { ...f, players } }), JSON.stringify(players)).toThrow(/FEATURED_PLAYERS_NOT_PINNED/);
    expect(seal({ featuredPlayers: { ...f, featuredPackCanonicalSha256: "0".repeat(64) } })).toThrow(/FEATURED_PLAYERS_NOT_PINNED/);
    expect(seal({ abilities: { ...opening.abilities, abilitiesCanonicalSha256: "0".repeat(64) } })).toThrow(/ABILITIES_NOT_PINNED/);
    expect(seal({ abilities: { ...opening.abilities, leftOutPlayerIds: ["p002", "p001"] } })).toThrow(/ABILITIES_NOT_PINNED/);
    expect(seal({ abilities: null })).toThrow(/NOT_PINNED/);
    expect(seal({ nameLayer: null })).toThrow(/ABILITIES_NEED_THE_DEFAULT_NAMES/);
  });

  it("gives the star players and guests three-season contracts and the higher limit, and no one else", () => {
    const ids = opening.featuredPlayers!.players.map((p) => p.playerId);
    expect(ids).toHaveLength(9);
    expect([...sim.tieredFeaturedCeilings(opening.featuredPlayers!, opening.lifecycle)]).toEqual(ids.map((id) => [id, 95]));
    const plain = make({ worldStateVersion: PERSISTENT_WORLD_STATE_V25_VERSION }).state;
    const terms = (s: typeof plain) => new Map(s.economy.contracts.map((c) => [c.playerId, c.expiresAfterSeasonNumber]));
    const before = terms(plain);
    for (const [id, last] of terms(made.state)) expect(last, id).toBe(ids.includes(id) ? 3 : before.get(id));
  });

  it("is saved, loaded and exported as V26, which imports byte for byte, plays on the same, and is refused as anything else", async () => {
    const OWNER = "owner-abilities";
    const repo = new TieredWorldRepository(new MemoryTieredWorldStore());
    const save = { saveId: "s", kind: "AUTO", title: "Abilities", ownerId: OWNER, updatedAt: AT } as const;
    expect(await repo.acquireLease("s", OWNER, 1_000)).toBe(true);
    await repo.commit({ ...save, expectedRevision: null, state: made.state, now: 1_000, rosterPacks: [made.seasonPack] });
    expect(canonicalJson((await repo.load("s"))!.state)).toBe(canonicalJson(made.state));
    const step = day(made.state as TieredCareerSaveState);
    await repo.commit({ ...save, expectedRevision: made.state.revision, state: step.state, now: 2_000, archives: step.archives, rosterPacks: step.rosterPacks });
    const loaded = (await repo.load("s"))!.state;
    expect(loaded.worldStateVersion).toBe(PERSISTENT_WORLD_STATE_V25_MATCH_DAY_VERSION);
    expect(canonicalJson(loaded)).toBe(canonicalJson(step.state));
    const file = await exportPortableCurrentStreamed(repo, "s", AT);
    expect(portableArchiveVersion(file)).toBe(PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION);
    expect(PERSISTENT_WORLD_PORTABLE_V26_ARCHIVE_VERSION).not.toBe(PERSISTENT_WORLD_PORTABLE_V25_ARCHIVE_VERSION);
    const fresh = new TieredWorldRepository(new MemoryTieredWorldStore());
    const checkWashouts = { record: sim.assertTieredRecordWashouts, state: sim.assertTieredSaveWashouts };
    const imported = await importPortableStreamed(fresh, file, { ...save, now: 3_000, checkWashouts });
    expect(canonicalJson(imported.state)).toBe(canonicalJson(step.state));
    expect(canonicalJson(day(imported.state as TieredCareerSaveState).state)).toBe(canonicalJson(day(step.state).state));
    for (const version of [PERSISTENT_WORLD_STATE_V22_VERSION, PERSISTENT_WORLD_STATE_V24_VERSION]) {
      const renamed = JSON.parse(JSON.stringify({ ...opening, worldStateVersion: version })) as never;
      await expect((async () => validateTieredWorldState(renamed))()).rejects.toThrow();
    }
    // Every club eleven of the day was picked by the new policy: Atkins's club has him in it, if it played.
    const progress = (step.state as unknown as { progress: { tierCompletions: { selectedTeams?: { teamId: string; playerIds: string[] }[] }[][] } }).progress;
    const atkins = opening.featuredPlayers!.players.find((p) => p.featuredId === "richard-atkins")!.playerId;
    const elevens = progress.tierCompletions.flat().flatMap((c) => c.selectedTeams ?? []);
    expect(elevens.length).toBeGreaterThan(0);
    for (const e of elevens) if (e.teamId === teamOf(atkins)) expect(e.playerIds).toContain(atkins);
  }, 900_000);
});

describe("older careers", () => {
  it("have the hashes they had before the abilities list, at the start and after a match day", async () => {
    // Computed at e5a1989, the commit this work started from.
    for (const [worldStateVersion, hashes] of [
      [PERSISTENT_WORLD_STATE_V22_VERSION, ["f061323eb481d8c11f0e770c63b286f76b326238d28643a5c0cb020854815962", "f9df5132c592d826a168182beda0e0c00dd9b3572cc17a3455624f9f1ab8174f"]],
      [PERSISTENT_WORLD_STATE_V24_VERSION, ["c81e83dfe739b1c74f3b4cb86565681fd44c81c19ae701353c2fa0e7e236d56f", "6edc83a74fb3da532f10d17170e7e49c847d8c2cf222da71274a63a674fa331e"]],
    ] as const) {
      const { state } = make({ worldId: "world-golden", careerId: "career-golden", baseSeed: "lcxxvi-golden-likeness", worldStateVersion, nameLayer: "V2", featuredPlayers: true });
      expect([state.stateSha256, day(state as TieredCareerSaveState).state.stateSha256]).toEqual(hashes);
      await turn();
    }
  }, 600_000);
});

describe("a V25 career", () => {
  it("has the hashes it had before the new captain in club fixtures, at the start and after two match days", async () => {
    // Computed at 14f0ec2, whose packages are those of af9eb66, the commit world state V26 started from.
    let state = make({ ...V25, worldId: "world-golden", careerId: "career-golden", baseSeed: "lcxxvi-golden-likeness" }).state as TieredCareerSaveState;
    const hashes = [state.stateSha256];
    for (let i = 0; i < 2; i += 1) {
      state = day(state).state;
      hashes.push(state.stateSha256);
      await turn();
    }
    expect(hashes).toEqual([
      "bd7c160cd86dbcd2bcb95226bfd95b2a09c64ac91286ed85355cafde85c62e03", "2b54be527dfbb9cc57f654667ab36f4257d06e32ae5951e74f9b73ffa097964c",
      "9faf96eea96bef4150f1b52c02ee8c9afbada255f8ceec952adc101a65f6ab11",
    ]);
  }, 600_000);
});

describe("the career page", () => {
  const files = { worldBytes: read("fictional-tiers-24-01.json"), manifest, nationBytes: read("fictional-nations-08-01.json") };
  let id = 0;
  const runtimeWith = (extra: object) => createTieredRuntime({
    ...files, store: new MemoryTieredWorldStore(), ownerId: "page", now: () => 3_000, isoNow: () => AT, newId: () => `abilities${++id}`, turn,
    nameLayerBytes: async (id) => read(`${id}.json`), realNationBytes: async () => read("real-nations-08-01.json"), ...extra,
  });

  it("shows each player's usual place, bowling type and new spelling, and lets the user's own order stand", async () => {
    const rt = runtimeWith({ abilitiesBytes: async () => bytes });
    const view = await rt.create("team-18", "DEFAULT");
    const placeOf = (playerId: string) => { const i = TIERED_ABILITIES.positions.findIndex((ids) => ids.includes(playerId)); return i < 0 ? null : i + 1; };
    const guests = view.players.filter((p) => GUESTS.some((g) => g.name === p.name));
    for (const p of view.players.filter((x) => !guests.includes(x))) {
      expect(p.position, p.name).toBe(placeOf(p.playerId));
      expect(p.bowling === "Does not bowl", p.name).toBe(list.get(p.playerId)!.bowlingStyle === null || p.role === "Wicketkeeper");
      expect(p.name).toBe(TIERED_ABILITIES.names[p.playerId] ?? layer.players.find((x) => x.playerId === p.playerId)!.name);
    }
    expect(view.players.some((p) => TIERED_ABILITIES.names[p.playerId])).toBe(true);
    const profile = await rt.player("p352", () => undefined);
    expect(profile).toMatchObject({ position: 3, bowling: "Bowls right-arm leg spin, part-time", listed: { playerId: "p352" } });
    // Another club's player shows the same public facts.
    expect(await rt.player("p033", () => undefined)).toMatchObject({ position: 3, bowling: "Bowls right-arm leg spin, part-time" });
    const suggested = await rt.suggestOrder(view.userMatch!.suggested);
    const places = suggested.eleven.playerIds.map((x) => view.players.find((p) => p.playerId === x)!.position).filter((p) => p !== null);
    for (const group of [places.filter((p) => p! <= 4), places.filter((p) => p! > 4)]) expect(group).toEqual([...group].sort((a, b) => a! - b!));
    const mine = [...suggested.eleven.playerIds].reverse();
    const prepared = await rt.prepareMatch(mine, undefined, { keeperId: suggested.eleven.keeperId, captainId: suggested.eleven.captainId });
    if (!("abandoned" in prepared)) {
      const own = (prepared.launch as unknown as { selections: { teamId: string; playerIds: string[] }[] }).selections.find((s) => s.teamId === "team-18")!;
      expect(own.playerIds).toEqual(mine);
    }
  }, 300_000);

  it("needs the list for the default names only", async () => {
    await expect(runtimeWith({}).create("team-18", "DEFAULT")).rejects.toThrow("The players' abilities could not be loaded.");
    const plain = await runtimeWith({}).create("team-18");
    expect(plain.players.every((p) => p.position === null)).toBe(true);
    expect(plain.nameLayer).toBeNull();
  }, 300_000);
});
