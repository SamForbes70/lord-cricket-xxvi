/**
 * Stage C slice C8B (docs/pavilion/stage-c/C8_CALIBRATED_PROJECTIONS.md, section 10): plays a T20 match with the live
 * computer captain on both sides.
 *
 * Each side's decisions are proposeOpponentT20Command (apps/web/src/match/ai-opponent.ts), the function the match
 * screen's computer opponent calls, with the screen's defaults (standard opposition, so matchAware and clubStyle are
 * off). It asks adviseT20Captain (captain V6, batting policy V3) for the bowler, the striker's batting plan and the
 * bowling plan, and leaves the toss, the innings choice and the next batter to the fixture autopilot, as the screen's
 * opponent does. Both sides are asked before every ball (the setup order), then one delivery is bowled, as the
 * screen's passages ask the computer opponent before each ball. The engine bowls every ball; nothing here samples.
 *
 * Read-only: no game file is changed.
 */
import { executeT20Command, createT20Session, fixtureAutopilotStep, type FrozenT20Setup, type T20Session } from "@lcxxvi/simulation";
import type { T20Command } from "@lcxxvi/contracts";
import { proposeOpponentT20Command, type T20OpponentCaptain } from "../../apps/web/src/match/ai-opponent.js";

/** The next command: the first side (in setup order) with a proposal, otherwise one delivery, otherwise the autopilot. */
export function captainBothSidesStep(session: Readonly<T20Session>, captain?: T20OpponentCaptain): T20Command {
  for (const team of session.setup.teams) {
    const proposed = captain ? proposeOpponentT20Command(session, team.teamId, undefined, false, false, captain) : proposeOpponentT20Command(session, team.teamId);
    if (proposed) return proposed;
  }
  if (session.core.phase === "READY")
    return { expectedRevision: session.revision, commandId: `c8b-${String(session.revision + 1).padStart(6, "0")}`, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } } as T20Command;
  return fixtureAutopilotStep(session as T20Session);
}

/** Plays the match to the end with the live computer captain on both sides. */
export function runCaptainT20(setup: FrozenT20Setup, maxCommands = 3000, captain?: T20OpponentCaptain): T20Session {
  let session = createT20Session(setup);
  while (session.core.phase !== "COMPLETE") {
    if (session.revision >= maxCommands) throw new Error("C8B_COMMAND_LIMIT");
    session = executeT20Command(session, captainBothSidesStep(session, captain)).session;
  }
  return session;
}
