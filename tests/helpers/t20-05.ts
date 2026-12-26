import { readFileSync } from "node:fs";
import type { T20Command, WorldPack } from "@lcxxvi/contracts";
import { suggestedEleven } from "@lcxxvi/data";
import { createT20CorpusRequest, createT20Session, executeT20Command, fixtureAutopilotStep, MODEL_REGISTRY, validateUnreleasedT20MatchSetup, type T20Session } from "@lcxxvi/simulation";
import { seededCase } from "../../scripts/tactical-directives/td-game.js";

/** Matches on calibrated-t20-05 for tests, by the one set-up that takes an unreleased model (ADR 051). */
export const T2005 = MODEL_REGISTRY["calibrated-t20-05"];
export const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
export const worldManifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack;
const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const byId = new Map(world.players.map((p) => [p.playerId, p]));

export function newT2005(index: number, repeat: number): T20Session {
  const request = createT20CorpusRequest(seededCase(index, repeat), base, world as never) as unknown as { setupVersion: string; modelHash: string; setup: Record<string, unknown>; selectedTeams: { teamId: string }[] };
  request.selectedTeams = request.selectedTeams.map(({ teamId }) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "T20") }));
  request.setupVersion = "LC_T20_SETUP_V4";
  request.setup = { ...request.setup, modelId: T2005.modelId };
  request.modelHash = T2005.modelHash;
  return createT20Session(validateUnreleasedT20MatchSetup(request, worldBytes, worldManifest));
}
export type Propose = (s: T20Session, teamId: string) => Record<string, unknown> | null;
/** Plays on, asking `propose` for each side in turn before every ball, and the autopilot for anything it leaves open. */
export function playOn(from: T20Session, propose: Propose, until: (s: T20Session) => boolean): T20Session {
  let s = from;
  for (let n = 0; s.core.phase !== "COMPLETE" && !until(s); n += 1) {
    if (n > 4000) throw new Error("no progress");
    const proposed = s.setup.teams.reduce<Record<string, unknown> | null>((had, t) => had ?? propose(s, t.teamId), null);
    const command = proposed ?? (s.core.phase === "READY" ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } : fixtureAutopilotStep(s));
    s = executeT20Command(s, { ...command, commandId: `t-${s.revision + 1}`, expectedRevision: s.revision } as T20Command).session;
  }
  return s;
}
export const ballsBowled = (s: T20Session): number => s.events.filter((e) => e.type === "DELIVERY_RECORDED").length;
