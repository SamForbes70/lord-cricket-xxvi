/** The two arms of the T20 V6 trial (docs/pavilion/step13/T20_V6_PASS_MARKS.md), for the trial's script and the engine's tests. */
import { readFileSync } from "node:fs";
import type { T20Command, WorldPack } from "@lcxxvi/contracts";
import type { T20CommandV6 } from "@lcxxvi/contracts/t20-review";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import { createT20CorpusRequest, createT20Session, executeT20Command, fixtureAutopilotStep, MODEL_REGISTRY, validateT20MatchSetup, type T20Session } from "@lcxxvi/simulation";
import { createT20ReviewSession, executeT20ReviewCommand, t20ReviewMatchAsV5, t20ReviewNoteFor, validateT20ReviewMatchSetup, type T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { proposeOpponentT20Command } from "../../../apps/web/src/match/ai-opponent.js";
import { seededCase } from "../../tactical-directives/td-game.js";

const model = MODEL_REGISTRY["calibrated-t20-05"], base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
export const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), worldManifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack, byId = new Map(world.players.map((p) => [p.playerId, p]));
export const homeGroundOf = (teamId: string): string | undefined => (worldManifest as { homeGroundIds: Record<string, string> }).homeGroundIds[teamId];

/** One of the 100 frozen set-ups on one repeat, under a match name of its own. V5's request; V6's is the same with the umpires. */
export function request(index: number, repeat: number, name?: string) {
  const raw = seededCase(index, repeat) as { caseId: string; seed: string };
  const made = createT20CorpusRequest(raw, base, world as never) as unknown as { modelHash: string; setup: { matchId: string; groundId: string; teamIds: string[] }; selectedTeams: { teamId: string }[] };
  const selectedTeams = made.selectedTeams.map(({ teamId }) => ({ teamId, ...suggestedElevenT2005(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), world.packId) }));
  const matchId = name ?? `m-${raw.caseId}-r${repeat}`, { groundId, teamIds } = made.setup;
  return { ...made, selectedTeams, setupVersion: "LC_T20_SETUP_V5", setup: { ...made.setup, matchId, modelId: model.modelId }, modelHash: model.modelHash, moment: singleMatchMoment({ matchId, format: "T20", ground: groundId, teams: teamIds.map((id) => ({ id })) }) };
}
export const requestV6 = (index: number, repeat: number, name?: string) => { const r = request(index, repeat, name); return { ...r, setupVersion: "LC_T20_SETUP_V6", umpires: matchUmpiresFor(r.setup.matchId) }; };
export const startV5 = (index: number, repeat: number, name?: string): T20Session => createT20Session(validateT20MatchSetup(request(index, repeat, name), worldBytes, worldManifest));
export const startV6 = (index: number, repeat: number, name?: string): T20SessionV6 => createT20ReviewSession(validateT20ReviewMatchSetup(requestV6(index, repeat, name), worldBytes, worldManifest));

/** The next command of a match with a computer captain on both sides, as V9 and the autopilot give it. `user` is the team whose commands are labelled the player's. */
function next(s: T20Session, user: string | null, scope: "DELIVERY" | "OVER"): T20Command {
  const proposed = s.setup.teams.reduce<T20Command | null>((had, t) => had ?? proposeOpponentT20Command(s, t.teamId, undefined, false, false, { version: "V9" }), null);
  const c = proposed ?? (s.core.phase === "READY" ? { actorId: "SYSTEM", kind: "ADVANCE", payload: { scope }, commandId: `m-${s.revision + 1}`, expectedRevision: s.revision } as T20Command : fixtureAutopilotStep(s));
  return user !== null && c.actorId === `AI:${user}` ? { ...c, actorId: `USER:${user}` } : c;
}
/** `bowled` is called just before each ball. */
export function playV5(from: T20Session, user: string | null = null, bowled: (s: T20Session) => void = () => undefined): T20Session {
  let s = from;
  while (s.core.phase !== "COMPLETE") {
    if (s.revision > 4000) throw new Error("no progress");
    const command = next(s, user, "DELIVERY");
    if (command.kind === "ADVANCE") bowled(s);
    s = executeT20Command(s, command).session;
  }
  return s;
}
/** What is chosen when a V6 match waits. The trial's choice is the computer's review captain, for both sides. */
export function reviewCommand(s: T20SessionV6, user: string | null = null, review = captainReviews(t20ReviewNoteFor(s)!)): T20CommandV6 {
  const teamId = s.core.reviews.pending!.reviewTeamId;
  return { commandId: `m-${s.revision + 1}`, expectedRevision: s.revision, actorId: `${teamId === user ? "USER" : "AI"}:${teamId}`, kind: "REVIEW_DECISION", payload: { teamId, review } };
}
export type PlayV6 = Readonly<{ user?: string | null; until?: (s: T20SessionV6) => boolean; choose?: (s: T20SessionV6) => boolean; scope?: "DELIVERY" | "OVER" }>;
export function playV6(from: T20SessionV6, { user = null, until = () => false, choose, scope = "DELIVERY" }: PlayV6 = {}): T20SessionV6 {
  let s = from;
  while (s.core.phase !== "COMPLETE" && !until(s)) {
    if (s.revision > 4000) throw new Error("no progress");
    const command = s.core.reviews.pending ? reviewCommand(s, user, choose?.(s)) : next(t20ReviewMatchAsV5(s), user, scope);
    s = executeT20ReviewCommand(s, command).session;
  }
  return s;
}
