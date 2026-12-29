/**
 * Directive 03, match integrity: one path for every way the player moves a match on.
 *
 * Before this module the computer captain (and any delegated choice) acted through the page: the page sent one
 * `AI_STEP` after each reply, so "Next delivery" and "Finish over" consulted it before every ball, while "Next
 * decision", "Finish innings", "Finish match" and "Next key moment" did not. The same match could give a different
 * result depending on the button pressed (docs/pavilion/UNIFIED_ADVANCE.md).
 *
 * Here the match worker plays the balls itself. Before every ball, and after the last one, it asks each computer seat
 * for its next command until none has one (the same order and the same proposal functions `AI_STEP` uses), then bowls
 * one delivery. Every engine command is still committed on its own through the worker's atomic save path, so the saved
 * command log has the same shape as before: AI commands with origin AI, deliveries as `ADVANCE` with actor SYSTEM.
 *
 * Pure: no IndexedDB, no worker globals. The worker supplies the port; the unit tests supply an in-memory one.
 */
import { isBallChoiceMatch } from "./side-view.js";
import { delegationForTeam, directiveSheetForTeam, isEmptyDirectiveSheet, redBallProfileForTeam, type DelegationJournal, type DirectiveJournal, type RedBallTacticalProfile } from "@lcxxvi/contracts";
import type { ODISession, Red5Session, T20Session } from "@lcxxvi/simulation";
import { proposeOpponentODICommand, proposeOpponentRed5Command, proposeOpponentT20Command, T20_OPPONENT_CAPTAIN_V6 } from "./ai-opponent.js";
import { bowlingWithLengthsLeftOut, proposeODIDirectiveCommand, proposeT20DirectiveCommand } from "./directive-runtime.js";
import { ADVANCE_WITH_CAPTAINS_VERSION, type Request } from "./protocol.js";

export { ADVANCE_WITH_CAPTAINS_VERSION };

type AnySession = T20Session | ODISession | Red5Session;
export type EngineCommand = Extract<Request, { type: "COMMAND" }>["command"];
/** A command as a proposal or an advance supplies it: the port gives it its id and expected revision. */
export type UnplacedCommand = { [K in EngineCommand["kind"]]: Omit<Extract<EngineCommand, { kind: K }>, "commandId" | "expectedRevision"> }[EngineCommand["kind"]];

/**
 * A side the computer acts for: the tactical captain's own side, or a side with delegated choices. A `directive` seat
 * applies the player's own standing orders for a side (docs/design/TACTICAL_DIRECTIVES.md, stage 1): its commands are
 * the player's (actor USER:<team>), compiled from the orders before each ball.
 */
export type CaptainSeat = { teamId: string; delegated: boolean; directive?: true };
export type CaptainFlags = { matchAware?: boolean | undefined; clubStyle?: boolean | undefined; redBallProfile?: RedBallTacticalProfile | undefined };

/** "DELIVERY": one ball. "OVER": to the end of the current over. Both stop earlier at a decision that is the player's. */
export type AdvanceScope = "DELIVERY" | "OVER";
export type AdvanceStop =
  | "BALL" // the one ball of a DELIVERY advance was bowled
  | "OVER" // the over ended
  | "INNINGS" // the innings ended (and the over with it)
  | "DECISION" // a choice is due that no computer seat makes
  | "COMPLETE"
  | "BLOCKED" // the engine cannot bowl (for example, the field is illegal for the new striker)
  | "STOPPED" // the player asked to stop
  | "LIMIT"
  | "ERROR";

export type AdvanceReport = {
  version: typeof ADVANCE_WITH_CAPTAINS_VERSION;
  scope: AdvanceScope;
  stop: AdvanceStop;
  balls: number;
  /** Engine commands committed by this request, including the computer's. */
  commands: number;
  captainCommands: number;
  /** The seats consulted, in order ("opponent:<team>" or "delegated:<team>"). */
  seats: string[];
  /**
   * For each ball bowled, the revision at which every seat had been asked and had nothing more to do, immediately
   * before that ball. Its length equals `balls` whenever there is at least one seat.
   */
  consultedBeforeBall: number[];
  /** The revision at which every seat was last asked and had nothing to do, if that is the final revision. */
  settledRevision: number | null;
  /**
   * Computer commands the engine refused. A refused command changes nothing, so it is skipped and play goes on; before,
   * the same refusal stopped every advance and the match could never move again
   * (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md). Each seat is asked again from the next revision.
   */
  captainRefusals: { seat: string; revision: number; error: string }[];
};

/**
 * The seats in the order the page has always asked them: the tactical captain first, then delegated sides. With a
 * directive journal, each side the player controls that has standing orders follows, as a directive seat. A match
 * without a journal (every match from an older build) has exactly the seats it always had.
 */
export function captainSeats(session: Readonly<AnySession>, aiTeamId: string | null, delegation: DelegationJournal, directives: DirectiveJournal | null = null): CaptainSeat[] {
  const teams = session.setup.teams.map(team => team.teamId);
  return [
    ...(aiTeamId && teams.includes(aiTeamId) ? [{ teamId: aiTeamId, delegated: false }] : []),
    ...teams.filter(teamId => teamId !== aiTeamId && delegationForTeam(delegation, teamId).length > 0).map(teamId => ({ teamId, delegated: true })),
    ...(directives && session.setup.format === (directives.version === "LC_DIRECTIVE_JOURNAL_V3" ? "ODI" : "T20")
      ? teams.filter(teamId => teamId !== aiTeamId && (!isEmptyDirectiveSheet(directiveSheetForTeam(directives, teamId))
        // ADR 051: orders taken back while their limit on the bowler still stands: the seat stays to lift it.
        || (session.setup.format === "T20" && bowlingWithLengthsLeftOut(session as T20Session, teamId)))).map(teamId => ({ teamId, delegated: false, directive: true as const }))
      : []),
  ];
}

/** The command without its id and expected revision, which the port assigns when it commits. */
export function unplace(command: EngineCommand): UnplacedCommand {
  const copy: Partial<EngineCommand> = { ...command };
  delete copy.commandId;
  delete copy.expectedRevision;
  return copy as UnplacedCommand;
}

export function seatKey(seat: CaptainSeat): string {
  return `${seat.directive ? "directive" : seat.delegated ? "delegated" : "opponent"}:${seat.teamId}`;
}

/**
 * The one proposal `AI_STEP` makes for a seat; shared so both paths choose identically. A T20 computer side uses
 * captain V7, V8 or V9 when the match's directive journal names it, and V6 otherwise (every older match, and a match imported
 * from an archive without a journal).
 */
export function proposeCaptainCommand(session: Readonly<AnySession>, seat: CaptainSeat, flags: CaptainFlags, delegation: DelegationJournal, directives: DirectiveJournal | null = null): EngineCommand | null {
  const delegatedCategories = seat.delegated ? delegationForTeam(delegation, seat.teamId) : undefined;
  if (seat.directive) {
    if (!directives || session.setup.format !== (directives.version === "LC_DIRECTIVE_JOURNAL_V3" ? "ODI" : "T20")) return null;
    // A plan delegated to the computer captain is the captain's: the orders leave it alone, so the two never alternate.
    const delegatedHere = delegationForTeam(delegation, seat.teamId);
    if (session.setup.format === "ODI") return proposeODIDirectiveCommand(session as ODISession, seat.teamId, directiveSheetForTeam(directives, seat.teamId), directives, delegatedHere.includes("BATTING_PLAN"));
    return proposeT20DirectiveCommand(session as T20Session, seat.teamId, directiveSheetForTeam(directives, seat.teamId), directives,
      { batting: delegatedHere.includes("BATTING_PLAN"), bowling: delegatedHere.includes("BOWLING_PLAN") });
  }
  const profile = flags.redBallProfile ?? redBallProfileForTeam(delegation, seat.teamId);
  return session.setup.format === "T20"
    ? proposeOpponentT20Command(session as T20Session, seat.teamId, delegatedCategories, !seat.delegated && flags.matchAware, !seat.delegated && flags.clubStyle,
      // ADR 051: a calibrated-t20-05 match always has V9, even if its journal was damaged and left out on loading.
      isBallChoiceMatch(session as T20Session) ? { version: "V9" } : directives?.captain === "LC_T20_TACTICAL_CAPTAIN_V8" ? { version: "V8" } : directives?.captain === "LC_T20_TACTICAL_CAPTAIN_V7" ? { version: "V7" } : T20_OPPONENT_CAPTAIN_V6)
    : session.setup.format === "ODI"
      ? proposeOpponentODICommand(session as ODISession, seat.teamId, delegatedCategories)
      : proposeOpponentRed5Command(session as Red5Session, seat.teamId, profile, delegatedCategories);
}

export interface AdvancePort {
  /** A snapshot of the authoritative match state. */
  session(): AnySession;
  /** The computer's proposal for a seat in this state, or null. */
  propose(session: AnySession, seat: CaptainSeat): EngineCommand | null;
  /**
   * ADR 053: when the match waits for a review, the answer the worker gives by itself, or "ASK" when it is the player's to give.
   * Null, or no such function, when nothing waits.
   */
  review?(session: AnySession): { origin: "AI" | "HUMAN"; command: UnplacedCommand } | "ASK" | null;
  /**
   * Executes and durably commits one engine command, exactly as a single request would. `blocked` is true when the
   * engine could not bowl the next ball in the resulting state (the page's `advanceReason` while READY).
   */
  commit(origin: "AI" | "HUMAN", command: UnplacedCommand, proposed?: EngineCommand): Promise<{ error: string | null; blocked: boolean; refused?: boolean }>;
  /** True once the player has asked this advance to stop. Checked only after the first ball. */
  stopRequested(): boolean;
}

/** Engine commands one request may commit. A whole over with every plan changing is far below it. */
export const ADVANCE_COMMAND_LIMIT = 120;

function position(session: AnySession) {
  const inningsIndex = session.core.activeInningsIndex;
  const legalBalls = session.core.innings[inningsIndex]?.innings.legalBalls ?? 0;
  return { phase: session.core.phase as string, inningsIndex, over: Math.floor(legalBalls / 6), revision: session.revision };
}

export async function advanceWithCaptains(
  port: AdvancePort,
  scope: AdvanceScope,
  seats: readonly CaptainSeat[],
  initiallyBlocked: boolean,
  limit = ADVANCE_COMMAND_LIMIT,
): Promise<AdvanceReport> {
  const report: AdvanceReport = {
    version: ADVANCE_WITH_CAPTAINS_VERSION, scope, stop: "ERROR", balls: 0, commands: 0, captainCommands: 0,
    seats: seats.map(seatKey), consultedBeforeBall: [], settledRevision: null, captainRefusals: [],
  };
  let blocked = initiallyBlocked;
  const first = port.session();
  const start = position(first);

  // Ask every seat, in order, until none has a command. After any command the first seat is asked again, which is
  // what the page's AI_STEP effect did: each committed step changed the revision and made every seat due again.
  let current: AnySession | null = first;
  /** Answers the review the match waits for, when the worker may. The ball is bowled only then, so it is counted here. */
  async function answer(session: AnySession): Promise<"NONE" | "ANSWERED" | "ASK" | "ERROR"> {
    const due = port.review?.(session) ?? null;
    if (due === null || due === "ASK") return due ?? "NONE";
    if (report.consultedBeforeBall.length === report.balls) report.consultedBeforeBall.push(session.revision);
    const result = await port.commit(due.origin, due.command);
    report.commands += 1;
    if (due.origin === "AI") report.captainCommands += 1;
    if (result.error) return "ERROR";
    report.balls += 1;
    blocked = result.blocked;
    return "ANSWERED";
  }
  async function settle(): Promise<{ stop: AdvanceStop | null; session: AnySession }> {
    for (;;) {
      const session = current ?? port.session();
      current = null;
      if (session.core.phase === "COMPLETE") return { stop: null, session };
      const review = await answer(session);
      if (review === "ANSWERED") continue;
      if (review !== "NONE") {
        report.consultedBeforeBall.length = report.balls;
        return { stop: review === "ASK" ? "DECISION" : "ERROR", session };
      }
      let acted = false;
      for (const seat of seats) {
        // A seat whose command was refused at this revision has nothing more it can do here.
        if (report.captainRefusals.some(refusal => refusal.seat === seatKey(seat) && refusal.revision === session.revision)) continue;
        const command = port.propose(session, seat);
        if (!command) continue;
        if (report.commands >= limit) return { stop: "LIMIT", session };
        // A directive seat's command is the player's own standing order (actor USER:<team>), so it is committed as theirs.
        const result = await port.commit(seat.directive ? "HUMAN" : "AI", unplace(command), command);
        if (result.error && result.refused) {
          // Nothing was committed: skip it and ask the next seat (no command or revision is used up).
          report.captainRefusals.push({ seat: seatKey(seat), revision: session.revision, error: result.error });
          current = session;
          acted = true;
          break;
        }
        report.commands += 1;
        report.captainCommands += 1;
        if (result.error) return { stop: "ERROR", session };
        blocked = result.blocked;
        acted = true;
        break;
      }
      if (!acted) return { stop: null, session };
    }
  }

  // With no seat there is nobody to ask between balls, so an over is one engine command, as it always was: the
  // engine bowls the same balls (each ball's draws are keyed by its attempt ordinal) and saves one command, not six.
  if (seats.length === 0) {
    // ADR 053: an over that stopped at a review the worker answered goes on to its end.
    const waited = await answer(port.session());
    if (waited === "ASK" || waited === "ERROR") { report.stop = waited === "ASK" ? "DECISION" : "ERROR"; report.settledRevision = waited === "ASK" ? start.revision : null; return report; }
    if (start.phase === "COMPLETE") report.stop = "COMPLETE";
    else if (start.phase !== "READY") report.stop = "DECISION";
    else if (blocked) report.stop = "BLOCKED";
    else {
      const result = await port.commit("HUMAN", { kind: "ADVANCE", payload: { scope }, actorId: "SYSTEM" } as UnplacedCommand);
      if (result.error) return report;
      report.commands += 1;
      for (;;) {
        const review = await answer(port.session());
        if (review === "NONE") break;
        if (review === "ERROR") return report;
        if (review === "ASK") { report.stop = "DECISION"; report.settledRevision = port.session().revision; return report; }
        const here = position(port.session());
        if (scope === "DELIVERY" || here.phase !== "READY" || here.inningsIndex !== start.inningsIndex || here.over !== start.over || blocked) break;
        const rest = await port.commit("HUMAN", { kind: "ADVANCE", payload: { scope }, actorId: "SYSTEM" } as UnplacedCommand);
        if (rest.error) return report;
        report.commands += 1;
      }
      report.consultedBeforeBall = [];
      const after = position(port.session());
      // The ball count is not needed without seats; report one advance.
      report.balls = after.revision > start.revision ? 1 : 0;
      report.stop = after.phase === "COMPLETE" ? "COMPLETE" : after.inningsIndex !== start.inningsIndex ? "INNINGS"
        : after.phase !== "READY" ? "DECISION" : scope === "DELIVERY" ? "BALL" : "OVER";
    }
    report.settledRevision = port.session().revision;
    return report;
  }

  for (;;) {
    const settled = await settle();
    if (settled.stop) {
      report.stop = settled.stop;
      // The player's review: no seat has anything to do until it is answered.
      if (settled.stop === "DECISION") report.settledRevision = settled.session.revision;
      return report;
    }
    const now = position(settled.session);
    const stop: AdvanceStop | null =
      now.phase === "COMPLETE" ? "COMPLETE"
        : report.balls > 0 && now.inningsIndex !== start.inningsIndex ? "INNINGS"
          : now.phase !== "READY" ? "DECISION"
            : report.balls > 0 && scope === "DELIVERY" ? "BALL"
              : report.balls > 0 && now.over !== start.over ? "OVER"
                : blocked ? "BLOCKED"
                  : report.balls > 0 && port.stopRequested() ? "STOPPED"
                    : report.commands >= limit ? "LIMIT"
                      : null;
    if (stop) {
      report.stop = stop;
      report.settledRevision = now.revision;
      return report;
    }
    report.consultedBeforeBall.push(now.revision);
    const result = await port.commit("HUMAN", { kind: "ADVANCE", payload: { scope: "DELIVERY" }, actorId: "SYSTEM" } as UnplacedCommand);
    report.commands += 1;
    if (result.error) return report;
    // A ball that waits for a review is bowled once it is answered: `settle` answers it, or stops there.
    if (port.review?.(port.session())) continue;
    report.balls += 1;
    blocked = result.blocked;
  }
}
