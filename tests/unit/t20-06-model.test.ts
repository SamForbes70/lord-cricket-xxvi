import { describe, expect, it } from "vitest";
import type { Player } from "@lcxxvi/contracts";
import { PERSISTENT_WORLD_STATE_V26_VERSION } from "@lcxxvi/contracts/tiered";
import { T20_05_BOWLING_PACK, T20_06_BOWLING_PACK, t20SpeedRange } from "@lcxxvi/data/t20-05";
import { buildLifecycleRosterPack, MODEL_REGISTRY, validateT20MatchSetup } from "@lcxxvi/simulation";
import { createRosterT20ReviewSession } from "@lcxxvi/simulation/roster-t20-review";
import { request, worldBytes, worldManifest } from "../../scripts/step13/umpires/t20-review-game.js";
import { tieredCareer } from "../helpers/tiered-t20-06.js";
import { rosterRequest, worldRoster } from "../helpers/t20-engines.js";

/** calibrated-t20-06 (ADR 054, owner item 393): calibrated-t20-05 with the three-tier world's named speeds. */
const FIVE = MODEL_REGISTRY["calibrated-t20-05"], SIX = MODEL_REGISTRY["calibrated-t20-06"];
const none = { version: "LC_MATCH_MOMENT_V1", draw: "LC_UNUSUAL_MOMENT_DRAW_V2", consequences: "LC_MOMENT_CONSEQUENCES_V2", exempt: null, planned: null } as const;
const speed = (p: Player) => t20SpeedRange(T20_06_BOWLING_PACK, p);
const activeWorld = (names: boolean) => tieredCareer({ version: PERSISTENT_WORLD_STATE_V26_VERSION, names, seed: "t20-06-model" }).lifecycle.activeWorld;
const player = (w: { players: readonly Player[] }, id: string) => w.players.find((p) => p.playerId === id)!;

describe("the model", () => {
  it("has every number of calibrated-t20-05 but the named speeds", () => {
    expect([SIX.skillPack, SIX.deliveryPack, SIX.tacticsPack, SIX.termsPack]).toEqual([FIVE.skillPack, FIVE.deliveryPack, FIVE.tacticsPack, FIVE.termsPack]);
    expect([T20_06_BOWLING_PACK.pace, T20_06_BOWLING_PACK.balls, T20_06_BOWLING_PACK.speeds.bands]).toEqual([T20_05_BOWLING_PACK.pace, T20_05_BOWLING_PACK.balls, T20_05_BOWLING_PACK.speeds.bands]);
    expect(T20_06_BOWLING_PACK.manifest.functions).toEqual(T20_05_BOWLING_PACK.manifest.functions);
    expect(SIX.modelHash).toBe("447373807b619014953afdc306321eb564d1f72ce72a68542c2cf068b42dba08");
    expect(FIVE.modelHash).toBe("5d391824779bf88e6da62b13914aa57fb5ee89b69b3bf2f7adfdedb01551c94c");
    expect(SIX).toMatchObject({ gameplay: false, t20ExhibitionGameplay: false, oneDayGameplay: false });
  });
  it("is refused by every single match", () => {
    const r = request(4, 910) as unknown as { setup: object };
    for (const setupVersion of ["LC_T20_SETUP_V2", "LC_T20_SETUP_V3", "LC_T20_SETUP_V4", "LC_T20_SETUP_V5"]) {
      const { moment, ...rest } = { ...r, setupVersion, setup: { ...r.setup, modelId: SIX.modelId }, modelHash: SIX.modelHash } as unknown as { moment: unknown };
      expect(() => validateT20MatchSetup(setupVersion === "LC_T20_SETUP_V5" ? { ...rest, moment } : rest, worldBytes, worldManifest), setupVersion).toThrow("unsupported gameplay model");
    }
  });
});

describe("whose names they are", () => {
  it("makes Lachlan Stuart express in a career with the stars", () => {
    const stuart = player(activeWorld(true), "p115");
    expect(stuart).toMatchObject({ name: "Lachlan Stuart", bowlingStyle: "FAST" });
    expect(speed(stuart)).toEqual({ speedClass: "EXPRESS", normal: 1490, best: 1615 });
  });
  it("gives the leg spinner p143 a spin bowler's speed", () => {
    const spinner = player(activeWorld(true), "p143");
    expect(spinner.bowlingStyle).toBe("LEG_SPIN");
    expect(speed(spinner).speedClass).toBe("SPIN");
    expect(speed(spinner).best).toBeLessThanOrEqual(1000);
    // What the match would have been without the new model.
    expect(t20SpeedRange(T20_05_BOWLING_PACK, spinner).best).toBe(1615);
  });
  it("names nobody else who has Lachlan Stuart's id", () => {
    const other = player(activeWorld(false), "p115");
    expect(other.name).not.toBe("Lachlan Stuart");
    for (const style of ["OFF_SPIN", "MEDIUM"] as const) expect(speed({ ...other, bowlingStyle: style }).speedClass).toBe(style === "MEDIUM" ? "MEDIUM" : "SPIN");
    expect(speed({ ...other, bowlingStyle: "FAST" })).not.toEqual({ speedClass: "EXPRESS", normal: 1490, best: 1615 });
  });
});

describe("the roster engine plays it", () => {
  const start = (pack: ReturnType<typeof worldRoster>, modelId: string, r: object) => createRosterT20ReviewSession(pack, { setupVersion: "LC_T20_ROSTER_SETUP_V4", modelId, ...r, moment: none, startingTiredness: {} });
  it("with the leg spinner in the match, which calibrated-t20-05 refuses", () => {
    const world = activeWorld(true), pack = buildLifecycleRosterPack(world, "t20-06-model", 1, 0);
    const clubs = [...pack.world.teams].sort((a, b) => Number(b.squadIds.includes("p143")) - Number(a.squadIds.includes("p143"))).slice(0, 2);
    const teams = clubs.map((t) => {
      const squad = t.squadIds.map((id) => player(pack.world as never, id)), keeper = squad.find((p) => p.role === "KEEPER")!;
      const rest = squad.filter((p) => p !== keeper).sort((a, b) => Number(b.playerId === "p143") - Number(a.playerId === "p143") || Number(b.bowlingStyle !== null) - Number(a.bowlingStyle !== null)).slice(0, 10);
      const playerIds = [keeper, ...rest].map((p) => p.playerId);
      return { teamId: t.teamId, playerIds, captainId: playerIds[0], keeperId: keeper.playerId };
    });
    const asked = { gameId: "g", matchId: "m-three-tiers", seed: "three-tiers", format: "T20", selection: { groundId: pack.world.grounds[0]!.groundId, teams } }, s = start(pack, SIX.modelId, asked);
    expect(s.setup.teams.flatMap((t) => t.playerIds)).toContain("p143");
    expect([s.setup.versions.model, s.setup.versions.modelHash]).toEqual([SIX.modelId, SIX.modelHash]);
    expect(() => start(pack, FIVE.modelId, asked)).toThrow("NAMED_SPEED_IS_ANOTHER_PLAYERS:p143");
    expect(start(worldRoster(), FIVE.modelId, rosterRequest(4, 910)).setup.versions.model).toBe(FIVE.modelId);
  });
  it("says which pack of stars its name comes from", () => expect(T20_06_BOWLING_PACK.speeds.named.map((n) => [n.sourcePackId, n.playerId])).toEqual([["featured-tiers-24-02", "p115"]]));
});
