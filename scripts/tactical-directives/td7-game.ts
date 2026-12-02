/**
 * P1 item 3, stage 1 measurement (docs/design/TACTICAL_DIRECTIVES.md, section 4e): captain V7 against V6, and each
 * stage 1 directive against V7, in the real engine through the game's own proposal path.
 *
 * MEASUREMENT ONLY. Nothing in the game imports this file. Every command comes from the live opponent's proposal
 * function (apps/web/src/match/ai-opponent.ts, proposeOpponentT20Command), which the match worker's advance loop asks
 * for every computer seat before every ball; the ball is the engine's own ADVANCE of one delivery. A side's captain is
 * V6 (every older match) or V7 (new standalone exhibitions); a directive arm gives one side V7 with the arm's orders in
 * place of V7's own (the same directive set and compiler a player uses). No temperament flags (matchAware, clubStyle).
 */
import { createT20Session, executeT20Command, fixtureAutopilotStep, type FrozenT20Setup, type T20Session } from "@lcxxvi/simulation";
import type { DirectiveSheet, T20Command } from "@lcxxvi/contracts";
import { proposeOpponentT20Command, type T20OpponentCaptain } from "../../apps/web/src/match/ai-opponent.js";

export type SideCaptain = T20OpponentCaptain;
export const V6: SideCaptain = { version: "V6" };
export const V7: SideCaptain = { version: "V7" };
export const v7With = (extraSheet: DirectiveSheet): SideCaptain => ({ version: "V7", extraSheet });

/** The next command: each side's captain in team order (as the worker asks its seats), else a ball, else the autopilot's step. */
export function captainsStep(session: Readonly<T20Session>, sides: ReadonlyMap<string, SideCaptain>): T20Command {
  for (const team of session.setup.teams) {
    const proposed = proposeOpponentT20Command(session, team.teamId, undefined, false, false, sides.get(team.teamId) ?? V6);
    if (proposed) return proposed;
  }
  if (session.core.phase === "READY") return { commandId: "x", expectedRevision: session.revision, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } };
  return fixtureAutopilotStep(session as T20Session);
}

export function playCaptainsMatch(setup: FrozenT20Setup, sides: ReadonlyMap<string, SideCaptain>): T20Session {
  let session = createT20Session(setup);
  for (let n = 0; session.core.phase !== "COMPLETE"; n += 1) {
    if (n > 6000) throw new Error("LC_TD7_NO_PROGRESS");
    const command = captainsStep(session, sides);
    session = executeT20Command(session, { ...command, commandId: `td7-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision }).session;
  }
  return session;
}
