import type { Places } from "../scenes/ball-path.js";
import { AnyExhibitionRulesRecordSchema, ExtraRulesCommandSchema, exhibitionRulesRecordModel, type AnyExhibitionRulesRecord, type BallTracking } from "@lcxxvi/contracts";
import {
  buildRainSetup,
  createRainMatch,
  eligibleRainBatters,
  eligibleRainBowlers,
  executeRainCommand,
  inningsResources,
  parAtStoppage,
  rainAutopilotCommand,
  rainMatchRecord,
  rainPendingDecision,
  rainStateSha256,
  verifyRainMatchRecord,
  type ExhibitionRuleOptions,
  type RainCommand,
  type ReviewLogEntry,
  type RainMatchState,
  type RainSetup,
  type RainSetupChoices,
} from "@lcxxvi/simulation";
import { createMatchController } from "../match/controller.js";
import { factsLine } from "../match/player-facts.js";

/**
 * Stage 14 rain-affected exhibitions (owner decisions A1a and A2a, 18 November 2026): the page-facing runtime. It keeps
 * the engine state for the open match, checks every stored record by replaying it on the engine, and turns the state
 * into a view. The view never shows a stoppage before it happens.
 */

export type RainPlayerOption = { id: string; name: string; detail: string };
export type RainInningsView = {
  battingTeamId: string;
  battingName: string;
  score: string;
  overs: string;
  allocationOvers: string;
  target: number | null;
  batters: { id: string; name: string; runs: number; balls: number; onStrike: boolean }[];
  bowler: { id: string; name: string; figures: string } | null;
};
export type RainView = {
  gameId: string;
  format: "T20" | "ODI";
  phase: RainMatchState["phase"];
  teams: { id: string; name: string }[];
  tossWinnerName: string | null;
  innings: RainInningsView[];
  stoppages: string[];
  target: number | null;
  /** During a chase interrupted by rain: the par score at this moment. */
  parNow: number | null;
  pending: { teamId: string; teamName: string; decision: "TOSS" | "INNINGS" | "BATTER" | "BOWLER" | "REVIEW" } | null;
  rules: ExhibitionRuleOptions;
  /** Present when player reviews are on. */
  reviews: {
    left: { teamName: string; left: number }[];
    /** The on-field decision awaiting a review decision; never the hidden reading. */
    appeal: AppealView | null;
    log: string[];
  } | null;
  options: RainPlayerOption[];
  lastBall: string | null;
  resultText: string | null;
  /** The model the match's setup records (display only): every ball of the match is generated with it. */
  modelId: string;
};

type Named = { playerId: string; name: string };
/** What everyone at the ground can see while a review decision is waited for. */
export type AppealView = {
  text: string;
  feeling: string;
  kind: ReviewLogEntry["kind"];
  /** The on-field decision. */
  out: boolean;
  /** The reviewing side feels sure that the decision is wrong. */
  sure: boolean;
  teamId: string;
  /** The reviewing side is batting. */
  batting: boolean;
  left: number;
  over: string;
  striker: Named;
  leftHanded: boolean;
  bowler: Named;
  keeper: Named;
  /** The fielding captain. */
  captain: Named;
};
/** What a review decision came to. Exists only in the answer to the step that made the decision. */
export type DecidedView = {
  outcome: ReviewLogEntry["outcome"];
  out: boolean;
  /** The recorded readings of a reviewed leg-before appeal; null when nobody reviewed. */
  tracking: BallTracking | null;
  /** The recorded length of the ball; null when nobody reviewed. */
  length: "YORKER" | "FULL" | "GOOD" | "SHORT" | "FULL_TOSS" | null;
  left: number;
  /** Where the ball went, in a match that records it (ADR 053). A rain match does not. */
  places?: Places;
};

export type RainOpenMatch = { record: AnyExhibitionRulesRecord; view: RainView; decided?: DecidedView };

const oversText = (balls: number) => `${Math.floor(balls / 6)}${balls % 6 ? `.${balls % 6}` : ""}`;

export function createRainRuntime(worldBytes: Uint8Array, manifest: unknown) {
  const catalog = createMatchController(worldBytes, manifest, () => "rain-catalog").currentResponse("ui-0").catalog;
  if (!catalog) throw new Error("RAIN_CATALOGUE_UNAVAILABLE");
  let open: { setup: RainSetup; state: RainMatchState; commands: RainCommand[] } | null = null;

  const teamName = (id: string) => catalog.teams.find((t) => t.id === id)?.name ?? id;
  const facts = (setup: RainSetup, id: string, as: "BAT" | "BOWL") => {
    const p = setup.teams.flatMap((t) => t.xi).find((x) => x.playerId === id)!;
    return factsLine({ ...p, skills: p.skills[setup.format]! }, as);
  };
  const playerName = (setup: RainSetup, id: string) => setup.teams.flatMap((t) => t.xi).find((p) => p.playerId === id)?.name ?? id;

  /** The record's own choices, with the model it names (V2 for T20, ADR 039; V3 for one-day, ADR 047; V1 is synthetic-alpha-01). */
  function choicesFromRecord(record: AnyExhibitionRulesRecord): RainSetupChoices {
    return { format: record.rulesId === "LC_T20_RAIN_01" ? "T20" : "ODI", ...record, model: exhibitionRulesRecordModel(record) };
  }

  function describeBall(setup: RainSetup, state: RainMatchState): string | null {
    const d = state.lastDelivery;
    if (!d) return null;
    const extras = Object.values(d.extras).reduce((a, b) => a + b, 0);
    const parts: string[] = [];
    if (d.dismissal) parts.push(`OUT: ${playerName(setup, d.dismissal.playerId)}`);
    if (d.batRuns) parts.push(`${d.batRuns} run${d.batRuns === 1 ? "" : "s"}`);
    if (d.extras.wides) parts.push(`${d.extras.wides} wide${d.extras.wides === 1 ? "" : "s"}`);
    if (d.extras.noBalls) parts.push("no-ball");
    if (d.extras.byes) parts.push(`${d.extras.byes} bye${d.extras.byes === 1 ? "" : "s"}`);
    if (d.extras.legByes) parts.push(`${d.extras.legByes} leg-bye${d.extras.legByes === 1 ? "" : "s"}`);
    if (!parts.length && !extras) parts.push("No run");
    return `${playerName(setup, d.bowlerId)} to ${playerName(setup, d.strikerId)}: ${parts.join(", ")}.`;
  }

  function resultText(state: RainMatchState): string | null {
    const r = state.result;
    if (!r) return null;
    const suffix = r.method === "RESOURCE_TABLE" ? " (rain rules)" : "";
    if (r.kind === "NO_RESULT") return "No result: rain ended play before the minimum overs.";
    if (r.kind === "TIE") return `Match tied${suffix}.`;
    return `${teamName(r.winnerTeamId!)} won by ${r.margin} ${r.marginType === "RUNS" ? (r.margin === 1 ? "run" : "runs") : r.margin === 1 ? "wicket" : "wickets"}${suffix}.`;
  }

  const kindText = (kind: ReviewLogEntry["kind"]) => (kind === "LBW" ? "leg before" : "caught behind");
  const trackingText = (t: ReviewLogEntry["tracking"]) =>
    t
      ? ` Ball tracking: pitching ${t.pitching === "IN" ? "in line" : t.pitching === "OUT" ? "outside leg" : "umpire's call"}, impact ${t.impact === "IN" ? "in line" : t.impact === "OUT" ? "outside the line" : "umpire's call"}, wickets ${t.wickets === "IN" ? "hitting" : t.wickets === "OUT" ? "missing" : "umpire's call"}.`
      : "";
  function reviewLine(setup: RainSetup, e: ReviewLogEntry): string {
    const who = `${playerName(setup, e.strikerId)} (${kindText(e.kind)}, off ${playerName(setup, e.bowlerId)})`;
    const onField = e.onFieldOut ? "given out" : "given not out";
    const by = teamName(e.reviewTeamId);
    switch (e.outcome) {
      case "NOT_REVIEWED":
        return `${who}: ${onField}; ${by} did not review.`;
      case "NO_REVIEWS_LEFT":
        return `${who}: ${onField}; ${by} had no reviews left.`;
      case "OVERTURNED":
        return `${who}: ${onField}; ${by} reviewed and the decision was overturned.${trackingText(e.tracking)}`;
      case "STRUCK_DOWN":
        return `${who}: ${onField}; ${by} reviewed and lost the review.${trackingText(e.tracking)}`;
      case "UMPIRES_CALL":
        return `${who}: ${onField}; ${by} reviewed: umpire's call, so the decision stands and the review is kept.${trackingText(e.tracking)}`;
    }
  }

  function view(setup: RainSetup, state: RainMatchState, record: AnyExhibitionRulesRecord): RainView {
    const innings: RainInningsView[] = state.innings.map((ledger, index) => {
      const i = ledger.innings;
      const onStrike = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
      return {
        battingTeamId: i.battingTeamId,
        battingName: teamName(i.battingTeamId),
        score: `${i.runs}/${i.wickets}`,
        overs: oversText(i.legalBalls),
        allocationOvers: oversText(state.allocations[index as 0 | 1]),
        target: index === 1 ? state.target : null,
        batters: [i.northBatterId, i.southBatterId]
          .filter((id): id is string => id !== null)
          .map((id) => ({ id, name: playerName(setup, id), runs: ledger.batting[id]!.runs, balls: ledger.batting[id]!.ballsFaced, onStrike: id === onStrike })),
        bowler: i.bowlerId
          ? { id: i.bowlerId, name: playerName(setup, i.bowlerId), figures: `${oversText(ledger.bowling[i.bowlerId]!.legalBalls)}-${ledger.bowling[i.bowlerId]!.runsConceded}-${ledger.bowling[i.bowlerId]!.wickets}` }
          : null,
      };
    });
    const stoppages = state.stoppages.map((s) => {
      const side = teamName(state.innings[s.inningsIndex]!.innings.battingTeamId);
      const at = `${side} ${s.runs}/${s.wickets} after ${oversText(s.legalBalls)} overs`;
      if (s.terminal) return `Rain stopped play for good with ${at}.`;
      const lost = `${oversText(s.ballsLost)} overs lost`;
      return s.inningsIndex === 0
        ? `Rain with ${at}: ${lost}. Each side now has ${oversText(s.allocations[0])} overs.`
        : `Rain with ${at}: ${lost}. ${side} now have ${oversText(s.allocations[1])} overs; revised target ${s.targetAfter}.`;
    });
    let parNow: number | null = null;
    const chase = state.innings[1];
    if (chase && state.phase !== "COMPLETE" && state.stoppages.length) {
      const list = (index: 0 | 1) =>
        state.stoppages.filter((s) => s.inningsIndex === index && !s.terminal).map((s) => ({ ballsBowled: s.legalBalls, wicketsLost: s.wickets, ballsLost: s.ballsLost }));
      parNow = parAtStoppage({
        format: setup.format,
        firstInningsRuns: state.innings[0]!.innings.runs,
        firstResources: inningsResources(setup.format, state.startAllocations[0], list(0)),
        secondResourcesAvailable: inningsResources(setup.format, state.startAllocations[1], list(1)),
        ballsLeft: state.allocations[1] - chase.innings.legalBalls,
        wicketsLost: chase.innings.wickets,
      });
    }
    const pending = rainPendingDecision(setup, state);
    let options: RainPlayerOption[] = [];
    if (pending?.decision === "BATTER") options = eligibleRainBatters(setup, state).map((id) => ({ id, name: playerName(setup, id), detail: facts(setup, id, "BAT") }));
    if (pending?.decision === "BOWLER") {
      const l = state.innings[state.activeInningsIndex]!;
      options = eligibleRainBowlers(setup, state).map((id) => ({
        id,
        name: playerName(setup, id),
        detail: `${facts(setup, id, "BOWL")}. ${oversText(l.bowling[id]!.legalBalls)} overs, ${l.bowling[id]!.runsConceded} runs, ${l.bowling[id]!.wickets} wickets`,
      }));
    }
    let reviews: RainView["reviews"] = null;
    if (state.reviews) {
      const p = state.reviews.pending;
      const i = state.innings[state.activeInningsIndex]?.innings;
      const reviewing = p ? i!.battingTeamId === p.reviewTeamId : false;
      const fielding = setup.teams.find((t) => t.teamId === i?.bowlingTeamId);
      const named = (id: string) => ({ playerId: id, name: playerName(setup, id) });
      reviews = {
        left: setup.teams.map((t) => ({ teamName: teamName(t.teamId), left: state.reviews!.reviewsLeft[t.teamId] ?? 0 })),
        appeal: p
          ? {
              text: `Appeal for ${kindText(p.kind)} against ${playerName(setup, p.strikerId)}, off ${playerName(setup, p.bowlerId)}: ${p.onFieldOut ? "given OUT" : "given NOT OUT"}.`,
              feeling: reviewing
                ? p.cue === "CONFIDENT" ? `${playerName(setup, p.strikerId)} is sure it was not out.` : `${playerName(setup, p.strikerId)} is not sure.`
                : p.cue === "CONFIDENT" ? "The bowler and keeper are convinced it was out." : "The bowler and keeper are not sure.",
              kind: p.kind,
              out: p.onFieldOut,
              sure: p.cue === "CONFIDENT",
              teamId: p.reviewTeamId,
              batting: reviewing,
              left: state.reviews.reviewsLeft[p.reviewTeamId] ?? 0,
              over: `${Math.floor(i!.legalBalls / 6)}.${(i!.legalBalls % 6) + 1}`,
              striker: named(p.strikerId),
              leftHanded: setup.teams.flatMap((t) => t.xi).find((x) => x.playerId === p.strikerId)?.batHand === "L",
              bowler: named(p.bowlerId),
              keeper: named(fielding!.keeperId),
              captain: named(fielding!.captainId),
            }
          : null,
        log: state.reviews.log.map((e) => reviewLine(setup, e)),
      };
    }
    return {
      modelId: setup.versions.model,
      rules: { rain: state.weatherOff !== true, reviews: state.reviews !== undefined },
      reviews,
      gameId: record.gameId,
      format: setup.format,
      phase: state.phase,
      teams: setup.teams.map((t) => ({ id: t.teamId, name: teamName(t.teamId) })),
      tossWinnerName: state.tossWinnerId ? teamName(state.tossWinnerId) : null,
      innings,
      stoppages,
      target: state.target,
      parNow,
      pending: pending ? { ...pending, teamName: teamName(pending.teamId) } : null,
      options,
      lastBall: describeBall(setup, state),
      resultText: resultText(state),
    };
  }

  function current(): RainOpenMatch {
    if (!open) throw new Error("No rain match is open.");
    const record = rainMatchRecord(open.setup, open.state, open.commands);
    return { record, view: view(open.setup, open.state, record) };
  }

  /** Makes `record` the open match, replaying it on the engine unless it is already open at that exact state. */
  function ensure(raw: unknown): void {
    const record = AnyExhibitionRulesRecordSchema.parse(raw);
    if (open && open.setup.gameId === record.gameId && open.setup.versions.model === (exhibitionRulesRecordModel(record)?.modelId ?? "synthetic-alpha-01") && open.commands.length === record.commands.length && rainStateSha256(open.state) === record.stateSha256) return;
    const setup = buildRainSetup(choicesFromRecord(record), worldBytes, manifest);
    const state = verifyRainMatchRecord(setup, record);
    open = { setup, state, commands: [...record.commands] };
  }

  /** Applies one command. A review decision also returns what it came to, for the page to show. */
  function apply(command: RainCommand): DecidedView | undefined {
    const o = open!;
    const before = o.state.reviews;
    o.state = executeRainCommand(o.setup, o.state, ExtraRulesCommandSchema.parse(command));
    o.commands.push(command);
    if (command.kind !== "REVIEW_DECISION") return undefined;
    const e = o.state.reviews!.log.at(-1)!;
    return {
      outcome: e.outcome,
      out: e.finalOut,
      tracking: e.tracking,
      length: command.review ? o.state.lastDelivery!.executedLength : null,
      left: before!.reviewsLeft[command.teamId]! - (e.outcome === "STRUCK_DOWN" ? 1 : 0),
    };
  }
  const answer = (decided: DecidedView | undefined): RainOpenMatch => (decided ? { ...current(), decided } : current());

  return {
    teams: catalog.teams.map((t) => ({ id: t.id, name: t.name })),
    grounds: catalog.grounds.map((g) => ({ id: g.id, name: g.name })),
    start(input: {
      format: "T20" | "ODI";
      gameId: string;
      matchId: string;
      seed: string;
      groundId: string;
      teamIds: [string, string];
      rules?: ExhibitionRuleOptions;
      /** A gameplay model of the match's format (T20: ADR 039; one-day: ADR 047); absent for synthetic-alpha-01. */
      model?: { modelId: string; modelHash: string } | null;
    }): RainOpenMatch {
      const pick = (id: string) => {
        const team = catalog.teams.find((t) => t.id === id);
        if (!team) throw new Error("Unknown team.");
        return team.suggested;
      };
      if (input.teamIds[0] === input.teamIds[1]) throw new Error("Choose two different teams.");
      const setup = buildRainSetup({ ...input, model: input.model ?? null, selectedTeams: [pick(input.teamIds[0]), pick(input.teamIds[1])] }, worldBytes, manifest);
      const rules = input.rules ?? { rain: true, reviews: false };
      if (!rules.rain && !rules.reviews) throw new Error("Choose rain, player reviews or both.");
      open = { setup, state: createRainMatch(setup, rules), commands: [] };
      return current();
    },
    open(record: unknown): RainOpenMatch {
      ensure(record);
      return current();
    },
    command(record: unknown, command: RainCommand): RainOpenMatch {
      ensure(record);
      return answer(apply(command));
    },
    /** The AI captain makes every decision that is not the player's, stopping at the next ball or the player's decision. */
    aiDecisions(record: unknown, playerTeamId: string): RainOpenMatch {
      ensure(record);
      const o = open!;
      let decided: DecidedView | undefined;
      for (let guard = 0; guard < 50; guard++) {
        const pending = rainPendingDecision(o.setup, o.state);
        if (!pending || pending.teamId === playerTeamId) break;
        decided = apply(rainAutopilotCommand(o.setup, o.state)!) ?? decided;
      }
      return answer(decided);
    },
    /** Both sides on the automatic captain until the match ends. */
    simulateToEnd(record: unknown): RainOpenMatch {
      ensure(record);
      const o = open!;
      for (let guard = 0; o.state.phase !== "COMPLETE" && guard < 4000; guard++) apply(rainAutopilotCommand(o.setup, o.state)!);
      return current();
    },
  };
}
