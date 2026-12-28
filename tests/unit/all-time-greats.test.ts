import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { WorldPack } from "@lcxxvi/contracts";
import { isBowlingCapable } from "@lcxxvi/data";
import { createRosterT20Session, executeRosterT20Command, fixtureAutopilotStepV3, registeredModelById, type T20Session } from "@lcxxvi/simulation";
import { greatsEleven, greatsMatch, OWN_GREATS, readGreats, type GreatsFile } from "../../apps/web/src/greats/greats.js";

/** Play the greats (owner items 296, 297, 304 to 308 and 347): the data file and the one-off match built from it. */
const read = <T,>(name: string) => JSON.parse(readFileSync(new URL(`../../packages/data/worlds/${name}`, import.meta.url), "utf8")) as T;
const file = read<GreatsFile>("all-time-greats-01.json");
const world = ((raw: WorldPack & { world?: WorldPack }) => raw.world ?? raw)(read("fictional-eight-01.json"));
const greats = readGreats(file);
const FORMATS = ["T20", "ODI", "RED_BALL"] as const;

describe("the all-time greats file", () => {
  it("holds six elevens, each with one keeper, six bowlers and its captain in the side", () => {
    expect(greats).toHaveLength(66);
    expect(new Set(greats.map((g) => g.player.playerId)).size).toBe(66);
    expect(new Set(greats.map((g) => g.player.name)).size).toBe(66);
    for (const side of file.sides) {
      const eleven = greats.filter((g) => g.teamId === side.teamId).map((g) => g.player);
      expect(eleven).toHaveLength(11);
      expect(eleven.filter((p) => p.role === "KEEPER")).toHaveLength(1);
      expect(eleven.filter((p) => isBowlingCapable(p as WorldPack["players"][number]))).toHaveLength(6);
      expect(eleven.map((p) => p.playerId)).toContain(side.captainId);
    }
  });
  it("rates nobody over 95, and nobody over 86 in more than five skills of a format", () => {
    for (const { player } of greats) for (const format of FORMATS) {
      const ratings = Object.values(player.skills[format]);
      expect(ratings, player.name).toHaveLength(14);
      for (const r of ratings) expect(Number.isInteger(r) && r >= 10 && r <= 95, `${player.name} ${r}`).toBe(true);
      expect(ratings.filter((r) => r > 86).length, `${player.name} ${format}`).toBeLessThanOrEqual(5);
    }
  });
  it("names the most famous of them Don Bradsmen, holds only players whose Tests began by 1990, and shows no dashes", () => {
    expect(greats.map((g) => g.player.name)).toContain("Don Bradsmen");
    const text = JSON.stringify(file);
    expect(text).not.toMatch(/Bradman|[\u2013\u2014]/);
    for (const g of greats) expect(g.firstTest <= g.lastTest && g.firstTest < 1990, g.player.name).toBe(true);
  });
});

describe("a match with the greats", () => {
  it("is an ordinary roster of the two sides, in the greats' own batting order, and is the same every time", () => {
    const match = greatsMatch(world, file, ["team-01", "greats-golden"], 8);
    expect(match.pack.world.teams.map((t) => t.teamId)).toEqual(["team-01", "greats-golden"]);
    expect(match.pack.priorFields).toEqual([]);
    expect(greatsEleven(match, "greats-golden", "T20").playerIds).toEqual(match.pack.world.teams[1]!.squadIds);
    expect(greatsEleven(match, "team-01", "T20").playerIds).toHaveLength(11);
    expect(greatsMatch(world, file, ["team-01", "greats-golden"], 8).pack).toEqual(match.pack);
  });
  it("lifts the club's players for the day, never over 95, and never the greats", () => {
    const [plain, lifted] = [0, 60].map((lift) => greatsMatch(world, file, ["team-01", "greats-golden"], lift).pack.world.players);
    for (const [i, p] of plain!.entries()) for (const format of FORMATS) for (const [skill, value] of Object.entries(p.skills[format])) {
      const now = lifted![i]!.skills[format][skill as keyof typeof p.skills.T20];
      expect(now).toBe(p.playerId.startsWith("great-") ? value : Math.min(95, value + 60));
    }
  });
  it("takes an eleven of one's own: eleven greats the other side does not have, with a keeper and six bowlers", () => {
    const own = greats.filter((g) => g.teamId === "greats-golden").map((g) => g.player.playerId).reverse();
    const match = greatsMatch(world, file, [OWN_GREATS, "greats-eighties"], 0, own);
    expect(greatsEleven(match, OWN_GREATS, "T20")).toMatchObject({ playerIds: own, captainId: own[0] });
    const pick = (ids: string[], theirs = "greats-eighties") => () => greatsMatch(world, file, [OWN_GREATS, theirs], 0, ids);
    expect(pick([])).toThrow("0 of 11 picked. You still need a keeper and 6 more bowlers or all-rounders.");
    expect(pick(own.slice(1))).toThrow("10 of 11 picked. You still need 1 more bowler or all-rounder.");
    expect(pick(own, "greats-golden")).toThrow("0 of 11 picked.");
    expect(() => greatsMatch(world, file, ["greats-world", "greats-world"])).toThrow("Choose two different sides.");
  });
  it("plays to a result in T20", () => {
    const match = greatsMatch(world, file, ["greats-golden", "greats-seventies"]);
    const { modelId, modelHash } = registeredModelById("calibrated-t20-03")!;
    const teams = match.pack.world.teams.map((t) => ({ teamId: t.teamId, ...greatsEleven(match, t.teamId, "T20") }));
    let s = createRosterT20Session(match.pack, { gameId: "greats", matchId: "greats", seed: "greats", format: "T20", selection: { groundId: "ground-01", teams } }, { modelId, modelHash });
    while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStepV3(s as unknown as T20Session)).session;
    expect((s as unknown as T20Session).core.result).not.toBeNull();
  });
});
