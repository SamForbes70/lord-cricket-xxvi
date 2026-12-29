import { readFileSync } from "node:fs";
import type { WorldPack } from "@lcxxvi/contracts";
import { CALIBRATED_ODI_01_MODEL_HASH, suggestedEleven } from "@lcxxvi/data";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { createODISession, executeODICommand, validateODIMatchSetup, type ODISession } from "@lcxxvi/simulation";
import { tacticalODIStep } from "../../apps/batch/src/tactical-match.js";

/** Matches on LC_ODI_MATCH_V2 for tests (ADR 052), and the same match on LC_ODI_MATCH_V1. */
export const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), worldManifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8")) as unknown;
const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack, template = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8")) as { setup: object };
const TEAMS = ["team-01", "team-02"], GROUND = "ground-01";
export const planOf = (matchId: string) => singleMatchMoment({ matchId, format: "ODI", ground: GROUND, teams: TEAMS.map((id) => ({ id })) });
/** A match whose own name gives it its moment, as a real one's does; or, on the older set-up, one that has none. */
export function named(matchId: string, setupVersion: "LC_ODI_SETUP_V2" | "LC_ODI_SETUP_V3" = "LC_ODI_SETUP_V3"): ODISession {
  return createODISession(validateODIMatchSetup({
    ...structuredClone(template), setupVersion, modelHash: CALIBRATED_ODI_01_MODEL_HASH, ...(setupVersion === "LC_ODI_SETUP_V3" ? { moment: planOf(matchId) } : {}),
    setup: { ...template.setup, matchId, seed: `seed-${matchId}`, teamIds: TEAMS, groundId: GROUND, modelId: "calibrated-odi-01" },
    selectedTeams: TEAMS.map((teamId) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => world.players.find((p) => p.playerId === id)!), "ODI") })),
  }, worldBytes, worldManifest));
}
/** The first match name of the usual kind whose moment is the one asked for. */
export function nameWith(wanted: (p: NonNullable<ReturnType<typeof planOf>["planned"]>) => boolean): string {
  for (let i = 0; i < 100_000; i += 1) { const id = `match-${i.toString(16).padStart(24, "0")}`, p = planOf(id).planned; if (p && wanted(p)) return id; }
  throw new Error("NO_MATCH");
}
/** Both sides captained by the computer, until told to stop or the match is over. */
export function playOut(s: ODISession, until: (s: ODISession) => boolean = () => false): ODISession {
  for (let n = 0; s.core.phase !== "COMPLETE" && !until(s); n += 1) { if (n > 3000) throw new Error("NO_PROGRESS"); s = executeODICommand(s, tacticalODIStep(s)).session; }
  return s;
}
