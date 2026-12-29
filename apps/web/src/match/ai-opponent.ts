/** Optional human-v-AI and delegated-decision boundary across T20, ODI and five-day Red-ball.
 * Uses the accepted match command engines; no random draws, no competing ball scorer, no hidden seed in the captain view.
 */
import {
  adviseODICaptain,
  adviseRed5Captain,
  adviseT20Captain,
  adviseT20CaptainV8Base,
  compileT20CaptainV7,
  compileT20CaptainV8,
  compileT20CaptainV9,
  v9BowlerChoice,
  v9ShownFatigue,
  t20BowlerStyleOf,
  evaluateRed5DeclarationRollouts,
  evaluateRed5FollowOnRollouts,
  type BatterSkills,
  type T20CaptainV8Candidate,
  isSpinBowling,
} from "@lcxxvi/ai";
import {
  fixtureAutopilotStep,
  isVerifiedFrozenRed5Setup,
  odiBallLimit,
  odiFixtureAutopilotStep,
  red5FixtureAutopilotStep,
  simulateRed5DeclarationContinuation,
  simulateRed5FollowOnContinuation,
  t20BowlerSummaries,
  type ODISession,
  type Red5Session,
  type T20Session,
  red5BallConditions,
  t20BallLimit,
  t20PlanningBalls,
} from "@lcxxvi/simulation";
import type {
  DirectiveSheet,
  DelegationCategoryValue,
  ODICommand,
  Red5Command,
  RedBallTacticalProfile,
  T20Command,
} from "@lcxxvi/contracts";

import { strandingReasons } from "./bowler-plan.js";
import { directiveProvenance, t20DirectiveContext } from "./directive-runtime.js";

/**
 * Which tactical captain a T20 computer side uses. V6 is every match's captain unless the match records V7: a match
 * started by this build as a standalone T20 exhibition carries a directive journal naming LC_T20_TACTICAL_CAPTAIN_V7
 * (docs/design/TACTICAL_DIRECTIVES.md, stage 1). `extraSheet` (measurement only) puts a directive arm's orders in place
 * of V7's own. V8 chases by rule K4 (docs/pavilion/step12/OPPONENT_CHASE_V8.md), so the match-aware option's chase
 * override leaves it alone. A match started by this build as a T20 exhibition on calibrated-t20-04, or as a career match on
 * calibrated-t20-03, carries a journal naming it. `candidate` (measurement only) is the registered version not chosen.
 * V9 (packages/ai/src/pace-captain.ts, ADR 051) captains every calibrated-t20-05 match and no other.
 */
export type T20OpponentCaptain = Readonly<{ version: "V6" } | { version: "V7"; extraSheet?: DirectiveSheet | null } | { version: "V8"; candidate?: T20CaptainV8Candidate } | { version: "V9" }>;
export const T20_OPPONENT_CAPTAIN_V6: T20OpponentCaptain = Object.freeze({ version: "V6" });

export type DelegationCategory = DelegationCategoryValue;

function slotsSignature(slots: readonly { slotId: string; playerId: string }[]): string {
  return [...slots]
    .sort((a, b) => a.playerId.localeCompare(b.playerId))
    .map(s => `${s.playerId}:${s.slotId}`)
    .join("|");
}

/** Public batting skills of the striker and the batter at the other end, for the captain's batting policy. */
function battersAtCrease(
  session: Readonly<T20Session>,
  i: { battingTeamId: string; strikerEnd: string; northBatterId: string | null; southBatterId: string | null },
): { striker: BatterSkills | null; partner: BatterSkills | null } {
  const xi = session.setup.teams.find(t => t.teamId === i.battingTeamId)?.xi ?? [];
  const skills = (id: string | null): BatterSkills | null => {
    const s = id ? xi.find(p => p.playerId === id)?.skills.T20 : undefined;
    return s ? { timing: s.timing, power: s.power, defence: s.defence, rotation: s.rotation } : null;
  };
  const north = skills(i.northBatterId), south = skills(i.southBatterId);
  return i.strikerEnd === "NORTH" ? { striker: north, partner: south } : { striker: south, partner: north };
}

export function proposeOpponentT20Command(
  session: Readonly<T20Session>,
  teamId: string,
  categories?: readonly DelegationCategory[],
  matchAware = false,
  clubStyle = matchAware,
  captain: T20OpponentCaptain = T20_OPPONENT_CAPTAIN_V6,
): T20Command | null {
  const command = proposeT20Command(session, teamId, matchAware, clubStyle, captain);
  if (!command || !categories) return command;
  const category: Partial<Record<T20Command["kind"], DelegationCategory>> = {
    CALL_TOSS: "TOSS",
    CHOOSE_INNINGS: "INNINGS",
    SET_BATTER: "BATTER",
    SET_BOWLER: "BOWLER",
    SET_BATTING_PLAN: "BATTING_PLAN",
    SET_BOWLING_PLAN: "BOWLING_PLAN",
    SET_FIELD: "FIELD",
  };
  const selected = category[command.kind];
  return selected && categories.includes(selected) ? command : null;
}

function proposeT20Command(session: Readonly<T20Session>, teamId: string, matchAware: boolean, clubStyle: boolean, captain: T20OpponentCaptain): T20Command | null {
  if (!session.setup.teams.some(t => t.teamId === teamId)) throw new Error("LC_T20_AI_UNKNOWN_TEAM");
  const phase = session.core.phase;
  if (phase === "COMPLETE" || phase === "SETUP") return null;
  const i = session.core.innings[session.core.activeInningsIndex]?.innings;
  const base = { commandId: `opponent-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision };
  const owned = (cmd: T20Command): T20Command => ({ ...cmd, ...base });
  if (phase === "TOSS" || phase === "AWAITING_INNINGS") {
    const decision = phase === "TOSS" ? session.setup.teams[0]!.teamId : session.core.tossWinnerId;
    if (teamId !== decision) return null;
    return owned(fixtureAutopilotStep(session as T20Session));
  }
  if (!i) return null;
  const batting = i.battingTeamId === teamId;
  const bowling = i.bowlingTeamId === teamId;
  const ledger = session.core.innings[session.core.activeInningsIndex]!;
  const bowlingTeam = session.setup.teams.find(t => t.teamId === i.bowlingTeamId)!;
  // V9 only: what the engine of a calibrated-t20-05 match knows of a bowler. In any other match it has no use for V9.
  const facts = (id: string) => {
    const known = t20BowlerSummaries(session as T20Session, id);
    if (!known) throw new Error("LC_T20_AI_V9_NEEDS_BALL_CHOICE_MATCH");
    return known;
  };
  const choosingBowler = captain.version === "V9" && phase === "AWAITING_BOWLER";
  const bowlers = bowlingTeam.xi
    .filter(p => p.bowlingStyle && p.playerId !== bowlingTeam.keeperId && p.playerId !== i.previousOverBowlerId)
    .filter(p => ledger.bowling[p.playerId]!.legalBalls < 24)
    .map(p => ({
      playerId: p.playerId,
      control: p.skills.T20.control,
      movement: p.skills.T20.movement,
      variation: p.skills.T20.variation,
      stamina: p.skills.T20.stamina,
      fatigueBp: choosingBowler ? v9ShownFatigue(facts(p.playerId).own) : session.core.fatigueBp[p.playerId] ?? 0,
      legalBallsBowled: ledger.bowling[p.playerId]!.legalBalls,
      quotaRemaining: 24 - ledger.bowling[p.playerId]!.legalBalls,
      style: t20BowlerStyleOf(p.bowlingStyle),
    }));
  // The previous over's bowler with public bowling skills, so captain V4's death-over plan counts them.
  const previousBowler = () => {
    const id = i.previousOverBowlerId;
    if (!id) return null;
    const player = bowlingTeam.xi.find(p => p.playerId === id);
    const s = player?.skills.T20;
    return {
      playerId: id,
      quotaRemaining: 24 - (ledger.bowling[id]?.legalBalls ?? 0),
      ...(s ? { control: s.control, movement: s.movement, variation: s.variation, stamina: s.stamina, style: t20BowlerStyleOf(player!.bowlingStyle) } : {}),
    };
  };
  const planned = t20PlanningBalls(session);
  const view = {
    // ADR 052: after a lost over, the balls of the plan and not of the scoreboard, so the last overs are planned as the last.
    inningsLegalBalls: planned,
    inningsRuns: i.runs,
    wicketsLost: i.wickets,
    targetToWin: i.targetToWin,
    availableBatters: Math.max(0, 10 - i.wickets),
    bowlingCandidates: bowlers,
    previousOverBowler: previousBowler(),
    ...battersAtCrease(session, i),
    // Captain V5: pace or spin for the bowler of the current over (its death-overs plan).
    bowlerStyle: t20BowlerStyleOf(bowlingTeam.xi.find(p => p.playerId === i.bowlerId)?.bowlingStyle),
  };
  const ballLimit = t20BallLimit(session, i.index);
  const chasesByK4 = captain.version === "V8" || captain.version === "V9";
  const advice = { ...(chasesByK4 ? adviseT20CaptainV8Base(view) : adviseT20Captain(view)) };
  if (choosingBowler) advice.preferredBowlerId = v9BowlerChoice({ legalBalls: i.legalBalls, candidates: bowlers.map(b => facts(b.playerId).own), baseChoice: advice.preferredBowlerId });
  // Stable captain temperament uses identity; decisions use only public match observations.
  const bankLateOvers =
    [...teamId].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4 < 2;
  if (
    (matchAware || (clubStyle && bankLateOvers)) &&
    bowling &&
    phase === "AWAITING_BOWLER" &&
    bowlers.length > 1
  ) {
    const stranded = strandingReasons(
      bowlingTeam.xi.map((p) => ({
        id: p.playerId,
        eligible: !!p.bowlingStyle && p.playerId !== bowlingTeam.keeperId,
        legalBalls: ledger.bowling[p.playerId]?.legalBalls ?? 0,
      })),
      Math.ceil((ballLimit - i.legalBalls) / 6),
      24,
    );
    const ranked = bowlers
      .filter((b) => !stranded.has(b.playerId))
      .sort(
        (a, b) =>
          b.control +
          b.movement -
          b.fatigueBp / 250 -
          (a.control + a.movement - a.fatigueBp / 250),
      );
    // Captain V4 already keeps its best bowlers' last overs for overs 16 to 20, so a captain who banks late overs
    // also holds its top bowler back within the death (overs 16 to 18) for the last two overs. Before the death this
    // rule would spend a reserved over early, so V4's choice stands there. Both modes otherwise take V4's choice:
    // the match-aware captain no longer bowls its best bowler first, which left the weakest bowlers the death.
    const reserve =
      ranked.length > 1 &&
      bankLateOvers &&
      planned >= 90 &&
      planned < 108 &&
      ranked[0]!.quotaRemaining <= 12;
    const pick = reserve
      ? ranked[1]!
      : (ranked.find((b) => b.playerId === advice.preferredBowlerId) ??
        ranked[0]!);
    return {
      ...base,
      actorId: `AI:${teamId}`,
      kind: "SET_BOWLER",
      payload: { teamId, bowlerId: pick.playerId },
    };
  }
  if ((matchAware || clubStyle) && phase === "READY") {
    const striker =
      i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
    const ballsFaced = striker ? (ledger.batting[striker]?.ballsFaced ?? 0) : 0;
    if (bowling && !bankLateOvers && ballsFaced < 4) {
      advice.bowlingLength = "YORKER";
      advice.bowlingEffort = "MAXIMUM";
    }
    if (matchAware && !chasesByK4 && batting && i.targetToWin && ballLimit - i.legalBalls > 0) {
      const rate = ((i.targetToWin - i.runs) * 6) / (ballLimit - i.legalBalls);
      if (rate >= 9) advice.aggression = 4;
      else if (rate < 5 && i.wickets >= 6) advice.aggression = 1;
    }
  }
  // Captains V7, V8 and V9: V6's plans, or V8's (after the temperament rules above), then V7's standing orders through the
  // directive compiler.
  let v7: { batting: ReturnType<typeof compileT20CaptainV7>["batting"]; bowling: ReturnType<typeof compileT20CaptainV7>["bowling"] } | null = null;
  if (captain.version !== "V6" && phase === "READY") {
    const ctx = t20DirectiveContext(session);
    if (ctx) {
      const striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
      const compiled = captain.version === "V9" ? compileT20CaptainV9(view, ctx, advice, { ...facts(i.bowlerId!), strikerBallsFaced: striker ? ledger.batting[striker]?.ballsFaced ?? 0 : 0 })
        : captain.version === "V8" ? compileT20CaptainV8(view, ctx, advice, captain.candidate ?? "A") : compileT20CaptainV7(view, ctx, advice, captain.extraSheet ?? null);
      Object.assign(advice, compiled.advice);
      v7 = { batting: compiled.batting, bowling: compiled.bowling };
    }
  }
  if (phase === "AWAITING_BATTER" && batting) return owned(fixtureAutopilotStep(session as T20Session));
  if (phase === "AWAITING_BOWLER" && bowling) {
    if (!advice.preferredBowlerId) return owned(fixtureAutopilotStep(session as T20Session));
    return { ...base, actorId: `AI:${teamId}`, kind: "SET_BOWLER", payload: { teamId, bowlerId: advice.preferredBowlerId } };
  }
  if (phase !== "READY") return null;
  if (batting) {
    const striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
    const plan = striker ? session.core.battingPlans[striker] : undefined;
    if (striker && ((plan?.aggression ?? 2) !== advice.aggression || (plan?.intent ?? "NORMAL") !== advice.battingIntent)) {
      const command: T20Command = { ...base, actorId: `AI:${teamId}`, kind: "SET_BATTING_PLAN", payload: { playerId: striker, aggression: advice.aggression, intent: advice.battingIntent } };
      if (v7?.batting.length) directiveProvenance.set(command, { teamId, by: "CAPTAIN", plan: "BATTING", sources: v7.batting });
      return command;
    }
  }
  if (bowling && session.core.bowlingPlan) {
    const current = session.core.bowlingPlan;
    // V9 sets the effort only: the bowler chooses the ball, or bowls to the plan their side has given them.
    const length = captain.version === "V9" ? current.length : advice.bowlingLength;
    if (current.effort !== advice.bowlingEffort || current.length !== length) {
      // The plan's own fields only: after a change within the over the engine's copy also carries the event's
      // `type`, which the command schema refuses (a second change in one over used to fail).
      const payload = { bowlerId: current.bowlerId, line: current.line, length, variationId: current.variationId, effort: advice.bowlingEffort };
      const command: T20Command = { ...base, actorId: `AI:${teamId}`, kind: "SET_BOWLING_PLAN", payload };
      if (v7?.bowling.length) directiveProvenance.set(command, { teamId, by: "CAPTAIN", plan: "BOWLING", sources: v7.bowling });
      return command;
    }
  }
  // Human owns clock/ADVANCE, even when AI decisions are enabled. No automated ball execution.
  return null;
}

export function proposeOpponentODICommand(
  session: Readonly<ODISession>,
  teamId: string,
  categories?: readonly DelegationCategory[],
): ODICommand | null {
  if (!session.setup.teams.some(t => t.teamId === teamId)) throw new Error("LC_ODI_AI_UNKNOWN_TEAM");
  const allowed = (cat: DelegationCategory) => !categories || categories.includes(cat);
  const phase = session.core.phase;
  if (phase === "COMPLETE" || phase === "SETUP") return null;
  const base = { commandId: `opponent-odi-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision };
  const owned = (cmd: ODICommand): ODICommand => ({ ...cmd, ...base });
  if (phase === "TOSS") {
    if (teamId !== session.setup.teams[0]!.teamId || !allowed("TOSS")) return null;
    return owned(odiFixtureAutopilotStep(session as ODISession));
  }
  if (phase === "AWAITING_INNINGS") {
    if (teamId !== session.core.tossWinnerId || !allowed("INNINGS")) return null;
    return owned(odiFixtureAutopilotStep(session as ODISession));
  }
  const ledger = session.core.innings[session.core.activeInningsIndex];
  if (!ledger) return null;
  const i = ledger.innings;
  const batting = i.battingTeamId === teamId;
  const bowling = i.bowlingTeamId === teamId;
  const bowlingTeam = session.setup.teams.find(t => t.teamId === i.bowlingTeamId)!;
  const battingTeam = session.setup.teams.find(t => t.teamId === i.battingTeamId)!;
  const strikerId = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
  const strikerHand = battingTeam.xi.find(p => p.playerId === strikerId)?.batHand ?? "R";
  const refBowler = i.bowlerId ?? bowlingTeam.xi.find(p => p.bowlingStyle && p.playerId !== bowlingTeam.keeperId)?.playerId ?? "";
  const outfieldIds =
    ledger.outfieldIds.length === 9
      ? ledger.outfieldIds
      : bowlingTeam.playerIds.filter(id => id !== bowlingTeam.keeperId && id !== refBowler).slice(0, 9);
  const bowlers = bowlingTeam.xi
    .filter(p => p.bowlingStyle && p.playerId !== bowlingTeam.keeperId && p.playerId !== i.previousOverBowlerId)
    .filter(p => ledger.bowling[p.playerId]!.legalBalls < 60)
    .map(p => ({
      playerId: p.playerId,
      control: p.skills.ODI.control,
      movement: p.skills.ODI.movement,
      variation: p.skills.ODI.variation,
      stamina: p.skills.ODI.stamina,
      fatigueBp: session.core.fatigueBp[p.playerId] ?? 0,
      legalBallsBowled: ledger.bowling[p.playerId]!.legalBalls,
      quotaRemaining: 60 - ledger.bowling[p.playerId]!.legalBalls,
    }));
  const advice = adviseODICaptain({
    inningsLegalBalls: i.legalBalls,
    ballLimit: odiBallLimit(session, i.index),
    inningsRuns: i.runs,
    wicketsLost: i.wickets,
    targetToWin: i.targetToWin,
    availableBatters: Math.max(0, 10 - i.wickets),
    strikerHand,
    outfieldIds,
    bowlingCandidates: bowlers,
    previousOverBowler: i.previousOverBowlerId ? { playerId: i.previousOverBowlerId, quotaRemaining: 60 - (ledger.bowling[i.previousOverBowlerId]?.legalBalls ?? 0) } : null,
  });

  if (phase === "AWAITING_BATTER") {
    return batting && allowed("BATTER") ? owned(odiFixtureAutopilotStep(session as ODISession)) : null;
  }
  if (phase === "AWAITING_BOWLER") {
    if (!bowling || !allowed("BOWLER")) return null;
    if (!advice.preferredBowlerId) return owned(odiFixtureAutopilotStep(session as ODISession));
    return { ...base, actorId: `AI:${teamId}`, kind: "SET_BOWLER", payload: { teamId, bowlerId: advice.preferredBowlerId } };
  }
  if (phase !== "READY") return null;
  if (batting && allowed("BATTING_PLAN") && strikerId) {
    const currentBat = session.core.battingPlans[strikerId];
    if (currentBat?.aggression !== advice.aggression || currentBat?.intent !== advice.battingIntent) {
      return {
        ...base,
        actorId: `AI:${teamId}`,
        kind: "SET_BATTING_PLAN",
        payload: { playerId: strikerId, aggression: advice.aggression, intent: advice.battingIntent },
      };
    }
  }
  if (bowling && allowed("BOWLING_PLAN") && session.core.bowlingPlan) {
    const currentBowl = session.core.bowlingPlan;
    if (currentBowl.effort !== advice.bowlingEffort || currentBowl.length !== advice.bowlingLength) {
      return {
        ...base,
        actorId: `AI:${teamId}`,
        kind: "SET_BOWLING_PLAN",
        // The plan's own fields only, as in the T20 branch: after a change within the over the engine's copy also
        // carries the event's `type`, which the strict command schema refuses.
        payload: {
          bowlerId: currentBowl.bowlerId,
          line: currentBowl.line,
          length: advice.bowlingLength,
          variationId: currentBowl.variationId,
          effort: advice.bowlingEffort,
        },
      };
    }
  }
  if (bowling && allowed("FIELD") && i.bowlerId && i.legalBalls % 6 === 0) {
    if (slotsSignature(session.core.fieldSlots) !== slotsSignature(advice.fieldSlots)) {
      return {
        ...base,
        actorId: `AI:${teamId}`,
        kind: "SET_FIELD",
        payload: { teamId, fieldSlots: [...advice.fieldSlots] },
      };
    }
  }
  return null;
}

export function proposeOpponentRed5Command(
  session: Readonly<Red5Session>,
  teamId: string,
  profile: RedBallTacticalProfile = "BALANCED",
  categories?: readonly DelegationCategory[],
): Red5Command | null {
  if (!session.setup.teams.some(t => t.teamId === teamId)) throw new Error("LC_RED5_AI_UNKNOWN_TEAM");
  const allowed = (cat: DelegationCategory) => !categories || categories.includes(cat);
  const c = session.core, ball = red5BallConditions(session);
  const phase = c.phase;
  if (phase === "COMPLETE" || phase === "SETUP") return null;
  const base = { commandId: `opponent-red5-${String(session.revision + 1).padStart(6, "0")}`, expectedRevision: session.revision };
  const owned = (cmd: Red5Command): Red5Command => ({ ...cmd, ...base });

  if (phase === "TOSS") {
    if (teamId !== session.setup.teams[0]!.teamId || !allowed("TOSS")) return null;
    return owned(red5FixtureAutopilotStep(session as Red5Session));
  }
  if (phase === "AWAITING_INNINGS") {
    if (teamId !== c.tossWinnerId || !allowed("INNINGS")) return null;
    return owned(red5FixtureAutopilotStep(session as Red5Session));
  }
  if (phase === "AWAITING_FOLLOW_ON") {
    const enforcingTeamId = c.innings[0]!.innings.battingTeamId;
    if (teamId !== enforcingTeamId || !allowed("FOLLOW_ON")) return null;
    const first = c.innings[0]!;
    const second = c.innings[1]!;
    const bowlingTeam = session.setup.teams.find(t => t.teamId === enforcingTeamId)!;
    const outfieldIds = bowlingTeam.playerIds.filter(id => id !== bowlingTeam.keeperId).slice(0, 9);
    const candidates = bowlingTeam.xi
      .filter(p => p.bowlingStyle && p.playerId !== bowlingTeam.keeperId)
      .map(p => ({
        playerId: p.playerId,
        isSpin: isSpinBowling(p.bowlingStyle),
        control: p.skills.RED_BALL.control,
        movement: p.skills.RED_BALL.movement,
        variation: p.skills.RED_BALL.variation,
        stamina: p.skills.RED_BALL.stamina,
        fatigueBp: c.fatigueBp[p.playerId] ?? 0,
        legalBallsBowled: second.bowling[p.playerId]?.legalBalls ?? 0,
      }));
    const advice = adviseRed5Captain({
      profile,
      inningsIndex: 1,
      inningsLegalBalls: second.innings.legalBalls,
      inningsRuns: second.innings.runs,
      wicketsLost: second.innings.wickets,
      leadRuns: first.innings.runs - second.innings.runs,
      targetToWin: null,
      availableBatters: 10,
      day: c.clock.day,
      localSeconds: c.clock.localSeconds,
      dayLegalBalls: c.clock.dayLegalBalls,
      finalHourActive: c.clock.finalHourActive,
      finalHourBallsRemaining: c.clock.finalHourBallsRemaining,
      ballAgeLegalBalls: second.innings.ballAgeLegalBalls,
      newBallAvailable: false,
      followOnAvailable: true,
      pitchSeamBp: ball.seamBp,
      pitchTurnBp: ball.turnBp,
      pitchWearPoints: c.pitch.wearPoints,
      strikerHand: "R",
      outfieldIds,
      bowlingCandidates: candidates,
    });
    const enforce = isVerifiedFrozenRed5Setup(session.setup)
      ? evaluateRed5FollowOnRollouts({
          evaluatingTeamId: teamId,
          profile,
          simulateAction: (action, rolloutIndex, budget) =>
            simulateRed5FollowOnContinuation({
              liveSession: session,
              action,
              rolloutIndex,
              maxCommands: budget.maxCommandsPerRollout,
            }),
        }).recommendedEnforce
      : advice.enforceFollowOn;
    return {
      ...base,
      actorId: `AI:${teamId}`,
      kind: "CHOOSE_FOLLOW_ON",
      payload: { teamId, enforce },
    };
  }

  const ledger = c.innings[c.activeInningsIndex];
  if (!ledger) return null;
  const i = ledger.innings;
  const batting = i.battingTeamId === teamId;
  const bowling = i.bowlingTeamId === teamId;
  const bowlingTeam = session.setup.teams.find(t => t.teamId === i.bowlingTeamId)!;
  const battingTeam = session.setup.teams.find(t => t.teamId === i.battingTeamId)!;
  const battingAggregate = c.innings
    .filter(inn => inn.innings.battingTeamId === i.battingTeamId)
    .reduce((sum, inn) => sum + inn.innings.runs, 0);
  const bowlingAggregate = c.innings
    .filter(inn => inn.innings.battingTeamId === i.bowlingTeamId)
    .reduce((sum, inn) => sum + inn.innings.runs, 0);
  const strikerId = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
  const strikerHand = battingTeam.xi.find(p => p.playerId === strikerId)?.batHand ?? "R";
  const refBowler = i.bowlerId ?? bowlingTeam.xi.find(p => p.bowlingStyle && p.playerId !== bowlingTeam.keeperId)?.playerId ?? "";
  const outfieldIds =
    ledger.outfieldIds.length === 9
      ? ledger.outfieldIds
      : bowlingTeam.playerIds.filter(id => id !== bowlingTeam.keeperId && id !== refBowler).slice(0, 9);
  const bowlers = bowlingTeam.xi
    .filter(p => p.bowlingStyle && p.playerId !== bowlingTeam.keeperId && p.playerId !== i.previousOverBowlerId)
    .map(p => ({
      playerId: p.playerId,
      isSpin: isSpinBowling(p.bowlingStyle),
      control: p.skills.RED_BALL.control,
      movement: p.skills.RED_BALL.movement,
      variation: p.skills.RED_BALL.variation,
      stamina: p.skills.RED_BALL.stamina,
      fatigueBp: c.fatigueBp[p.playerId] ?? 0,
      legalBallsBowled: ledger.bowling[p.playerId]!.legalBalls,
    }));
  const newBallAvailable =
    phase === "READY" &&
    i.ballAgeLegalBalls >= 480 &&
    i.legalBalls % 6 === 0;
  const advice = adviseRed5Captain({
    profile,
    inningsIndex: c.activeInningsIndex,
    inningsLegalBalls: i.legalBalls,
    inningsRuns: i.runs,
    wicketsLost: i.wickets,
    leadRuns: battingAggregate - bowlingAggregate,
    targetToWin: i.targetToWin,
    availableBatters: Math.max(0, 10 - i.wickets),
    day: c.clock.day,
    localSeconds: c.clock.localSeconds,
    dayLegalBalls: c.clock.dayLegalBalls,
    finalHourActive: c.clock.finalHourActive,
    finalHourBallsRemaining: c.clock.finalHourBallsRemaining,
    ballAgeLegalBalls: i.ballAgeLegalBalls,
    newBallAvailable,
    followOnAvailable: false,
    pitchSeamBp: ball.seamBp,
    pitchTurnBp: ball.turnBp,
    pitchWearPoints: c.pitch.wearPoints,
    strikerHand,
    outfieldIds,
    bowlingCandidates: bowlers,
  });

  if (phase === "AWAITING_BATTER") {
    return batting && allowed("BATTER") ? owned(red5FixtureAutopilotStep(session as Red5Session)) : null;
  }
  if (bowling && newBallAvailable && allowed("NEW_BALL") && advice.takeNewBall) {
    return { ...base, actorId: `AI:${teamId}`, kind: "TAKE_NEW_BALL", payload: { teamId } };
  }
  if (phase === "AWAITING_BOWLER") {
    if (!bowling || !allowed("BOWLER")) return null;
    if (!advice.preferredBowlerId) return owned(red5FixtureAutopilotStep(session as Red5Session));
    return { ...base, actorId: `AI:${teamId}`, kind: "SET_BOWLER", payload: { teamId, bowlerId: advice.preferredBowlerId } };
  }
  if (phase !== "READY") return null;
  if (batting && allowed("DECLARATION")) {
    const leadRuns = battingAggregate - bowlingAggregate;
    const candidateReview =
      advice.shouldDeclare ||
      (i.legalBalls > 0 &&
        i.legalBalls % 18 === 0 &&
        ((c.activeInningsIndex === 0 && i.runs >= 420 && c.clock.day >= 3) ||
          (c.activeInningsIndex === 2 && leadRuns >= 270 && c.clock.day >= 4)));
    const shouldDeclare =
      candidateReview && isVerifiedFrozenRed5Setup(session.setup)
        ? evaluateRed5DeclarationRollouts({
            evaluatingTeamId: teamId,
            profile,
            simulateAction: (action, rolloutIndex, budget) =>
              simulateRed5DeclarationContinuation({
                liveSession: session,
                action,
                rolloutIndex,
                maxCommands: budget.maxCommandsPerRollout,
                continueOversBeforeReview: budget.continueOversBeforeReview,
              }),
          }).recommendedDeclare
        : advice.shouldDeclare;
    if (shouldDeclare) {
      return { ...base, actorId: `AI:${teamId}`, kind: "DECLARE", payload: { teamId } };
    }
  }
  if (batting && allowed("BATTING_PLAN") && strikerId) {
    const currentBat = c.battingPlans[strikerId];
    if (currentBat?.aggression !== advice.aggression || currentBat?.intent !== advice.battingIntent) {
      return {
        ...base,
        actorId: `AI:${teamId}`,
        kind: "SET_BATTING_PLAN",
        payload: { playerId: strikerId, aggression: advice.aggression, intent: advice.battingIntent },
      };
    }
  }
  if (bowling && allowed("BOWLING_PLAN") && c.bowlingPlan) {
    const currentBowl = c.bowlingPlan;
    if (currentBowl.effort !== advice.bowlingEffort || currentBowl.length !== advice.bowlingLength) {
      return {
        ...base,
        actorId: `AI:${teamId}`,
        kind: "SET_BOWLING_PLAN",
        // The plan's own fields only, as in the T20 branch: after a change within the over the engine's copy also
        // carries the event's `type`, which the strict command schema refuses.
        payload: {
          bowlerId: currentBowl.bowlerId,
          line: currentBowl.line,
          length: advice.bowlingLength,
          variationId: currentBowl.variationId,
          effort: advice.bowlingEffort,
        },
      };
    }
  }
  if (bowling && allowed("FIELD") && i.bowlerId && i.legalBalls % 6 === 0) {
    if (slotsSignature(c.fieldSlots) !== slotsSignature(advice.fieldSlots)) {
      return {
        ...base,
        actorId: `AI:${teamId}`,
        kind: "SET_FIELD",
        payload: { teamId, fieldSlots: [...advice.fieldSlots] },
      };
    }
  }
  return null;
}
