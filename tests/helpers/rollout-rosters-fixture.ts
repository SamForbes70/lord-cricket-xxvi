/**
 * Shared by scripts/rollout/roster-fixtures-from-main.ts (which wrote tests/fixtures/rollout-rosters on main before the
 * imported-roster rollout) and tests/unit/rollout-rosters-compat.test.ts. Only data and functions that exist unchanged
 * on both builds live here.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SaveSummary } from "@lcxxvi/persistence";
import { createStagedRosterPack } from "@lcxxvi/simulation";

const root = resolve(import.meta.dirname, "../..");
export const worldBytes = new Uint8Array(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.json")));
export const worldManifest = JSON.parse(readFileSync(resolve(root, "packages/data/worlds/fictional-eight-01.manifest.json"), "utf8")) as unknown;
export const FIXTURE_EXPORTED_AT = "2026-11-30T00:00:00.000Z";

/** An imported roster: the fictional world with two clubs renamed, staged through the normal roster checks. */
export function fixtureRosterPack() {
  const world = JSON.parse(new TextDecoder().decode(worldBytes));
  const players = world.players.map((player: Record<string, unknown>) => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
  world.teams[0].name = "Imported Harbour";
  world.teams[1].name = "Imported Vale";
  return createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "rollout5-roster", world: { ...world, players } }), world.rulesIds, ["stock"]);
}

export const FIXTURE_ROSTER_MATCHES = [
  { name: "roster-t20", format: "T20", seed: "rollout5-roster-t20-seed", gameId: "game-rollout5-roster-t20", matchId: "human-t20", commandsBeforeExport: 60 },
  { name: "roster-odi", format: "ODI", seed: "rollout5-roster-odi-seed", gameId: "game-rollout5-roster-odi", matchId: "human-odi", commandsBeforeExport: 80 },
] as const;

export function summaryFor(s: { setup: { gameId: string; matchId: string; teams: readonly { name: string }[]; ground: { name: string } }; core: { phase: string }; revision: number; events: unknown[]; lastEventHash: string }): SaveSummary {
  return {
    saveId: `auto:${s.setup.gameId}`, kind: "AUTO", title: "Imported roster match", matchGameId: s.setup.gameId, matchId: s.setup.matchId,
    teams: [s.setup.teams[0]!.name, s.setup.teams[1]!.name], ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision,
    eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: FIXTURE_EXPORTED_AT, completed: s.core.phase === "COMPLETE",
  };
}

export function rosterPins(s: { executionManifest: { engine: string; eventChain: string }; setup: { versions: { random: string; model: string; modelHash: string; rules: string; rulesHash: string; worldHash: string } } }) {
  const v = s.setup.versions;
  return { engine: s.executionManifest.engine, eventChain: s.executionManifest.eventChain, random: v.random, model: v.model, modelHash: v.modelHash, rules: v.rules, rulesHash: v.rulesHash, worldHash: v.worldHash };
}
