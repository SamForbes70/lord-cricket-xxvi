/** The two arms of the one-day trial (docs/pavilion/step13/ODI_V3_PASS_MARKS.md), for the trial's script and the engine's tests. */
import { readFileSync } from "node:fs";
import type { ODICommand, WorldPack } from "@lcxxvi/contracts";
import type { ODICommandV3 } from "@lcxxvi/contracts/odi-review";
import { captainReviewsODI } from "@lcxxvi/ai/odi-review-captain";
import { CALIBRATED_ODI_01_MODEL_HASH, suggestedEleven } from "@lcxxvi/data";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import { createODISession, createT20CorpusRequest, executeODICommand, validateODIMatchSetup, type ODISession } from "@lcxxvi/simulation";
import { createODIReviewSession, executeODIReviewCommand, odiReviewMatchAsV2, odiReviewNoteFor, validateODIReviewMatchSetup, type ODISessionV3 } from "@lcxxvi/simulation/odi-review";
import { tacticalODIStep } from "../../../apps/batch/src/tactical-match.js";
import { seededCase } from "../../tactical-directives/td-game.js";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8")), t20 = read("tests/fixtures/world/t20-valid-setup.json"), template = read("tests/fixtures/world/odi-valid-setup.json");
export const worldBytes = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json")), worldManifest = read("packages/data/worlds/fictional-eight-01.manifest.json");
const world = JSON.parse(new TextDecoder().decode(worldBytes)) as WorldPack, byId = new Map(world.players.map((p) => [p.playerId, p]));
export const homeGroundOf = (teamId: string): string | undefined => (worldManifest as { homeGroundIds: Record<string, string> }).homeGroundIds[teamId];

/** One of the 100 frozen set-ups on one repeat, on the one-day template and under a match name of its own. V2's request; V3's is the same with the umpires. */
export function request(index: number, repeat: number, name?: string) {
  const raw = seededCase(index, 0) as { caseId: string; seed: string }, { groundId, teamIds } = (createT20CorpusRequest(raw, t20, world as never) as unknown as { setup: { groundId: string; teamIds: string[] } }).setup;
  const matchId = name ?? `m-odi-${raw.caseId}-r${repeat}`;
  return {
    ...template, setupVersion: "LC_ODI_SETUP_V3", modelHash: CALIBRATED_ODI_01_MODEL_HASH, moment: singleMatchMoment({ matchId, format: "ODI", ground: groundId, teams: teamIds.map((id) => ({ id })) }),
    setup: { ...template.setup, matchId, seed: `${raw.seed}-o1r${repeat}`, teamIds, groundId, modelId: "calibrated-odi-01" },
    selectedTeams: teamIds.map((teamId) => ({ teamId, ...suggestedEleven(world.teams.find((t) => t.teamId === teamId)!.squadIds.map((id) => byId.get(id)!), "ODI") })),
  };
}
export const requestV3 = (index: number, repeat: number, name?: string) => { const r = request(index, repeat, name); return { ...r, setupVersion: "LC_ODI_SETUP_V4", umpires: matchUmpiresFor(r.setup.matchId) }; };
export const startV2 = (index: number, repeat: number, name?: string): ODISession => createODISession(validateODIMatchSetup(request(index, repeat, name), worldBytes, worldManifest));
export const startV3 = (index: number, repeat: number, name?: string): ODISessionV3 => createODIReviewSession(validateODIReviewMatchSetup(requestV3(index, repeat, name), worldBytes, worldManifest));

/** The one-day tactical captain's next command for both sides. `user` is the team whose commands are labelled the player's. */
function next(s: Readonly<ODISession>, user: string | null, scope: "DELIVERY" | "OVER"): ODICommand {
  const c = tacticalODIStep(s as ODISession);
  if (c.kind === "ADVANCE") return { ...c, payload: { scope } } as ODICommand;
  return user !== null && c.actorId === `AI:${user}` ? { ...c, actorId: `USER:${user}` } : c;
}
export function playV2(from: ODISession, user: string | null = null, bowled: (s: ODISession) => void = () => undefined, lean = false): ODISession {
  let s = from;
  while (s.core.phase !== "COMPLETE") {
    if (s.revision > 5000) throw new Error("no progress");
    const command = next(s, user, "DELIVERY");
    if (command.kind === "ADVANCE") bowled(s);
    s = executeODICommand(s, command).session;
    if (lean) s = { ...s, receipts: {}, commands: [] };
  }
  return s;
}
/** What is chosen when a V3 match waits. The trial's choice is the computer's review captain, for both sides. */
export function reviewCommand(s: ODISessionV3, user: string | null = null, review = captainReviewsODI(odiReviewNoteFor(s)!)): ODICommandV3 {
  const teamId = s.core.reviews.pending!.reviewTeamId;
  return { commandId: `m-${s.revision + 1}`, expectedRevision: s.revision, actorId: `${teamId === user ? "USER" : "AI"}:${teamId}`, kind: "REVIEW_DECISION", payload: { teamId, review } };
}
export type PlayV3 = Readonly<{ user?: string | null; until?: (s: ODISessionV3) => boolean; choose?: (s: ODISessionV3) => boolean; scope?: "DELIVERY" | "OVER"; /** Every step, as it was before and after. */ step?: (was: ODISessionV3, is: ODISessionV3) => void; /** Measuring only: drops the receipts and commands, which no ball reads and which every step copies. */ lean?: boolean }>;
export function playV3(from: ODISessionV3, { user = null, until = () => false, choose, scope = "DELIVERY", step, lean = false }: PlayV3 = {}): ODISessionV3 {
  let s = from;
  while (s.core.phase !== "COMPLETE" && !until(s)) {
    if (s.revision > 5000) throw new Error("no progress");
    const command = s.core.reviews.pending ? reviewCommand(s, user, choose?.(s)) : next(odiReviewMatchAsV2(s), user, scope), was = s;
    s = executeODIReviewCommand(s, command).session;
    step?.(was, s);
    if (lean) s = { ...s, receipts: {}, commands: [] };
  }
  return s;
}
