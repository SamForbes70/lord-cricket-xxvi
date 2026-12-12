/**
 * Plan step 5, stage 5C (docs/pavilion/step5/STAGE5C_CALLUP_FIX.md): international squad naming finishes whenever a
 * legal naming of the window exists. The regression is the day a three-tier career on seed `lcxxvi-step5-proof-v1`
 * stopped for good (season 2, window 1, 2028-03-10, nation-08), from a fixture of that day's naming input; the guided
 * search after the fuller search's limit runs on a constructed world. No season is played here.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Player, WorldPack } from "@lcxxvi/contracts";
import type { InternationalT20Calendar, NationId, NationPack } from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { createStateHasher } from "@lcxxvi/simulation";
import {
  generateInternationalCalendar, legalElevensExist, nameWindowSquads, roomKind, verifyTieredWorldBytes,
  type ClubRoom, type NameWindowInput, type NationCandidates,
} from "@lcxxvi/simulation/tiered";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const hash = createStateHasher().hash;
const NATIONS = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"] as const;

type Fixture = {
  windowIndex: 1 | 2;
  window: { windowIndex: 1 | 2; namingDate: string; unavailableFromDate: string; unavailableToDate: string; returnRound: number };
  currentDate: string;
  nations: { nationId: NationId; name: string }[];
  nationality: Record<string, NationId>;
  teams: { teamId: string; squadIds: string[] }[];
  players: Pick<Player, "playerId" | "role" | "bowlingStyle">[];
  fatigueBp: Record<string, number>;
  readiness: Record<string, [number, number]>;
  manualEntries: [];
  stage3Squads: { nationId: NationId; playerIds: string[]; keeperCoverId: string | null; bowlerCoverId: string | null }[];
};
const fixture = JSON.parse(read("tests/fixtures/step5/callup-naming-seed-v1-2028-03-10.json").toString("utf8")) as Fixture;

/** The naming input of 2028-03-10, rebuilt from the fixture (it holds only the fields naming reads). */
const failingDay = (): NameWindowInput => ({
  world: { teams: fixture.teams as unknown as WorldPack["teams"], players: fixture.players as unknown as Player[] },
  nationPack: { nations: fixture.nations, nationality: fixture.nationality } as unknown as NationPack,
  calendar: { windows: [fixture.window] } as unknown as InternationalT20Calendar,
  windowIndex: fixture.windowIndex,
  careerState: {
    currentDate: fixture.currentDate,
    playerConditions: Object.entries(fixture.fatigueBp).map(([playerId, fatigueBp]) => ({ playerId, fatigueBp })) as never,
    playerReadiness: Object.entries(fixture.readiness).map(([playerId, [batting, bowling]]) => ({ playerId, batting, bowling })) as never,
  },
  manualEntries: fixture.manualEntries,
});

const byId = new Map(fixture.players.map((p) => [p.playerId, p]));
const clubOf = new Map(fixture.teams.flatMap((t) => t.squadIds.map((id) => [id, t.teamId] as const)));
const roomsWithout = (called: ReadonlySet<string>): ClubRoom[] => fixture.teams.map((t) => {
  const ids = t.squadIds.filter((id) => !called.has(id)).map((id) => byId.get(id)!);
  return { teamId: t.teamId, available: ids.length, keepers: ids.filter((p) => p.role === "KEEPER").length, bowlingCapable: ids.filter(isBowlingCapable).length };
});
const candidates = (nationId: NationId): NationCandidates =>
  Object.keys(fixture.nationality).filter((id) => fixture.nationality[id] === nationId).sort().map((id) => ({ clubTeamId: clubOf.get(id)!, kind: roomKind(byId.get(id)!) }));

describe("international squad naming on the day seed v1 stopped (stage 5C)", () => {
  it("diagnoses case (b): stage 3's naming leaves nation-08 no legal eleven, but a joint naming of all eight exists", () => {
    const stage3 = new Set(fixture.stage3Squads.flatMap((s) => s.playerIds));
    expect(fixture.stage3Squads.map((s) => s.nationId)).toEqual(NATIONS.slice(0, 7));
    expect(legalElevensExist(roomsWithout(stage3), [candidates("nation-08")])).toBe(false);
    // Without the seven nations' covers, nation-08 could have named an eleven.
    const elevens = new Set(fixture.stage3Squads.flatMap((s) => s.playerIds.filter((id) => id !== s.keeperCoverId && id !== s.bowlerCoverId)));
    expect(legalElevensExist(roomsWithout(elevens), [candidates("nation-08")])).toBe(true);
    expect(legalElevensExist(roomsWithout(new Set()), NATIONS.map(candidates))).toBe(true);
  });

  it("names every nation, each squad legal and every club protected", () => {
    const named = nameWindowSquads(failingDay());
    expect(named.squads.map((s) => s.nationId)).toEqual([...NATIONS]);
    for (const squad of named.squads) {
      const players = squad.playerIds.map((id) => byId.get(id)!);
      expect(players.length).toBeGreaterThanOrEqual(11);
      expect(players.every((p) => fixture.nationality[p.playerId] === squad.nationId)).toBe(true);
      expect(players.some((p) => p.role === "KEEPER")).toBe(true);
      expect(players.filter(isBowlingCapable).length).toBeGreaterThanOrEqual(5);
      // A jointly named window records the search on every squad.
      expect(squad.fullerSearch?.elevensTried).toBeGreaterThanOrEqual(1);
    }
    const called = new Set(named.entries.map((e) => e.playerId));
    expect(called.size).toBe(named.entries.length);
    for (const room of roomsWithout(called)) {
      expect(room.available).toBeGreaterThanOrEqual(14);
      expect(room.keepers).toBeGreaterThanOrEqual(1);
      expect(room.bowlingCapable).toBeGreaterThanOrEqual(6);
    }
    // Nations 01 to 06 keep the squads stage 3 named; nation-07 gives up its bowling cover, nation-08 names 12.
    for (const before of fixture.stage3Squads.slice(0, 6)) expect(named.squads.find((s) => s.nationId === before.nationId)!.playerIds).toEqual(before.playerIds);
    expect(named.squads.map((s) => s.playerIds.length)).toEqual([13, 13, 13, 13, 13, 13, 12, 12]);
    expect(named.protectionHits.every((h) => !called.has(h.playerId))).toBe(true);
  });

  it("is deterministic: the same day names the same squads, byte for byte", () => {
    const first = hash(nameWindowSquads(failingDay()));
    expect(hash(nameWindowSquads(failingDay()))).toBe(first);
    expect(first).toBe(PINNED_FAILING_DAY_SHA256);
  });
});

// ----- Case (a): a nation with a legal eleven the fuller search does not reach within its limit -----------------

const { world } = verifyTieredWorldBytes(
  new Uint8Array(read("packages/data/worlds/fictional-tiers-24-01.json")),
  JSON.parse(read("packages/data/worlds/fictional-tiers-24-01.manifest.json").toString("utf8")),
  new Uint8Array(read("packages/data/worlds/fictional-nations-08-01.json")),
);
const template = (role: Player["role"]) => world.players.find((p) => p.role === role)!;
function makePlayer(playerId: string, role: Player["role"], batting: number, bowling: number): Player {
  const base = structuredClone(template(role));
  Object.assign(base.skills.T20, { timing: batting, power: batting, defence: batting, rotation: batting, control: bowling, movement: bowling, variation: bowling });
  return { ...base, playerId, name: `Test ${playerId}` };
}

/**
 * As stage 3B part 2's constructed world: club A (`team-01`) can release one player, A1 (the best batter) or A2 (one of
 * nation-01's only five bowlers). The pass-over rule leaves out A2 and is then a bowler short; a legal eleven leaves
 * out A1.
 */
function constructedWorld(fullerSearchElevenLimit?: number): NameWindowInput {
  const players: Player[] = [];
  const nationality: Record<string, NationId> = {};
  const teams: { teamId: string; squadIds: string[] }[] = [];
  const add = (teamId: string, p: Player, nation: NationId | null) => {
    players.push(p);
    if (nation) nationality[p.playerId] = nation;
    let team = teams.find((t) => t.teamId === teamId);
    if (!team) { team = { teamId, squadIds: [] }; teams.push(team); }
    team.squadIds.push(p.playerId);
  };
  add("team-01", makePlayer("a1", "BATTER", 90, 10), "nation-01");
  add("team-01", makePlayer("a2", "BOWLER", 20, 80), "nation-01");
  for (let i = 0; i < 13; i += 1) add("team-01", makePlayer(`af${i}`, i < 2 ? "KEEPER" : i < 9 ? "BOWLER" : "BATTER", 40, 40), null);
  add("team-02", makePlayer("k1", "KEEPER", 60, 10), "nation-01");
  for (let i = 1; i <= 4; i += 1) add("team-02", makePlayer(`b${i}`, "BOWLER", 20, 70 - i), "nation-01");
  for (let i = 5; i <= 12; i += 1) add("team-02", makePlayer(`b${i}`, "BATTER", 70 - i, 10), "nation-01");
  for (let i = 0; i < 17; i += 1) add("team-02", makePlayer(`bf${i}`, i < 2 ? "KEEPER" : i < 10 ? "BOWLER" : "BATTER", 40, 40), null);
  NATIONS.slice(1).forEach((nation, n) => {
    const teamId = `team-${String(n + 3).padStart(2, "0")}`;
    for (let i = 0; i < 32; i += 1) add(teamId, makePlayer(`n${n + 2}-${i}`, i < 3 ? "KEEPER" : i < 17 ? "BOWLER" : "BATTER", 50 + (i % 7), 50 + (i % 5)), nation);
  });
  const nationPack = JSON.parse(read("packages/data/worlds/fictional-nations-08-01.json").toString("utf8")) as NationPack;
  const calendar = generateInternationalCalendar({ seasonId: "s-test", gameId: "g-test", seasonNumber: 1, seasonSeed: "lcxxvi-step5-stage5c-unit-v1", startDate: "2027-03-01", nationPack });
  return {
    world: { teams: teams as unknown as WorldPack["teams"], players }, nationPack: { ...nationPack, nationality } as NationPack, calendar, windowIndex: 1,
    careerState: { currentDate: calendar.windows[0]!.namingDate, playerConditions: [], playerReadiness: [] },
    ...(fullerSearchElevenLimit === undefined ? {} : { fullerSearchElevenLimit }),
  };
}

describe("the guided search after the fuller search's limit (stage 5C)", () => {
  it("finds the legal eleven the fuller search stopped short of, and leaves the other nations as they were", () => {
    const full = nameWindowSquads(constructedWorld());
    const limited = nameWindowSquads(constructedWorld(1));
    const n1 = limited.squads.find((s) => s.nationId === "nation-01")!;
    expect(n1.playerIds).toEqual(full.squads.find((s) => s.nationId === "nation-01")!.playerIds);
    expect(n1.playerIds).not.toContain("a1");
    // One eleven by the fuller search, then two by the guided search (A2 left out cannot work; A1 left out can).
    expect(n1.fullerSearch).toEqual({ elevensTried: 3 });
    expect(limited.protectionHits.filter((h) => h.nationId === "nation-01")).toEqual(full.protectionHits.filter((h) => h.nationId === "nation-01"));
    expect(limited.squads.filter((s) => s.nationId !== "nation-01")).toEqual(full.squads.filter((s) => s.nationId !== "nation-01"));
  });
});

/** The squads named on 2028-03-10 by the stage 5C joint naming (`hash` of `nameWindowSquads`'s result). */
const PINNED_FAILING_DAY_SHA256 = "290de1b76450d93c8190f967c08fd951ac8c94ae9a73201c80b12b9bda839edb";
