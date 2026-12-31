/** One whole match on each T20 engine there is, for the tests that hold older engines to the bytes they always gave. */
import type { StagedRosterPack, T20Command } from "@lcxxvi/contracts";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import {
  createRosterT20Session, createStagedRosterPack, createStateHasher, createT20Session, executeRosterT20Command, executeT20Command, fixtureAutopilotStep, MODEL_REGISTRY, validateT20MatchSetup, type RosterGameplayModel, type T20Session,
} from "@lcxxvi/simulation";
import world from "../../packages/data/worlds/fictional-eight-01.json" with { type: "json" };
import { playV6, request, startV6, worldBytes, worldManifest } from "../../scripts/step13/umpires/t20-review-game.js";

const byId = new Map(world.players.map((p) => [p.playerId, p]));
/** The eight-club world as an imported roster, with any changes to its players. */
export function worldRoster(change: (player: Record<string, unknown>) => void = () => undefined): StagedRosterPack {
  const players = world.players.map((player) => { const copy = structuredClone(player) as Record<string, unknown>; delete copy.provenance; change(copy); return copy; });
  return createStagedRosterPack(JSON.stringify({ version: "LC_ROSTER_IMPORT_V1", sourceId: "t20-engines", world: { ...structuredClone(world), players } }), world.rulesIds, ["stock"]);
}
/** What `request(index, repeat, name)` asks for, as a roster match request: the same match, seed, ground and elevens. */
export function rosterRequest(index: number, repeat: number, name?: string) {
  const r = request(index, repeat, name) as unknown as { setup: { gameId: string; matchId: string; seed: string; groundId: string; teamIds: string[] } };
  const teams = r.setup.teamIds.map((teamId) => ({ teamId, ...suggestedElevenT2005(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)! as never), world.packId) }));
  return { gameId: r.setup.gameId, matchId: r.setup.matchId, seed: r.setup.seed, format: "T20" as const, selection: { groundId: r.setup.groundId, teams } };
}
const toEnd = <S>(from: S, play: (s: S, c: T20Command) => { session: S }): S => {
  let s = from;
  for (let n = 0; (s as T20Session).core.phase !== "COMPLETE"; n += 1) { if (n > 500) throw new Error("no progress"); s = play(s, fixtureAutopilotStep(s as T20Session)).session; }
  return s;
};
function single(setupVersion: "LC_T20_SETUP_V1" | "LC_T20_SETUP_V2" | "LC_T20_SETUP_V3" | "LC_T20_SETUP_V4" | "LC_T20_SETUP_V5", modelId: keyof typeof MODEL_REGISTRY): T20Session {
  const { moment, ...r } = request(4, 910) as unknown as { moment: unknown; setup: object }, model = MODEL_REGISTRY[modelId];
  const asked = { ...r, setupVersion, setup: { ...r.setup, modelId: model.modelId }, modelHash: model.modelHash, ...(setupVersion === "LC_T20_SETUP_V5" ? { moment } : {}) };
  return toEnd(createT20Session(validateT20MatchSetup(asked, worldBytes, worldManifest)), executeT20Command);
}
const roster = (model: RosterGameplayModel | null) => toEnd(createRosterT20Session(worldRoster(), rosterRequest(4, 910), model), executeRosterT20Command);
const named = (id: keyof typeof MODEL_REGISTRY) => ({ modelId: MODEL_REGISTRY[id].modelId, modelHash: MODEL_REGISTRY[id].modelHash });

type Played = Readonly<{ setup: unknown; executionManifest: { engine: string }; core: unknown; events: unknown; receipts: unknown; commands: unknown; lastEventHash: string }>;
export const T20_ENGINES: Readonly<Record<string, () => Played>> = {
  "LC_T20_MATCH_V1, synthetic-alpha-01": () => single("LC_T20_SETUP_V1", "synthetic-alpha-01"),
  "LC_T20_MATCH_V1, calibrated-t20-03": () => single("LC_T20_SETUP_V2", "calibrated-t20-03"),
  "LC_T20_MATCH_V1, calibrated-t20-04": () => single("LC_T20_SETUP_V3", "calibrated-t20-04"),
  "LC_T20_MATCH_V4": () => single("LC_T20_SETUP_V4", "calibrated-t20-05"),
  "LC_T20_MATCH_V5": () => single("LC_T20_SETUP_V5", "calibrated-t20-05"),
  "LC_T20_MATCH_V6": () => playV6(startV6(4, 910)),
  "LC_T20_MATCH_ROSTER_V2": () => roster(null),
  "LC_T20_MATCH_ROSTER_V3": () => roster(named("calibrated-t20-03")),
};
/** One hash over everything a match stores. */
export const wholeMatchHash = ({ setup, executionManifest, core, events, receipts, commands, lastEventHash }: Played): string =>
  createStateHasher().hash({ setup, executionManifest, core, events, receipts, commands, lastEventHash });
