import { createRequestDedupe } from "./request-dedupe.js";
import { proposeOpponentRed5Command } from "./ai-opponent.js";
import { marginText } from "./margin-text.js";
import { recommendDecisions, withRecommendation } from "./recommendation.js";
import { onFieldStudies, pickMatchup, withCards } from "./pick-cards.js";
import {
  createMatchAnalyticsCache,
  projectInMatchTacticalAssistant,
  projectLiveFieldPresentation,
  projectMatchAudioCues,
  computeMatchAward,
  projectMatchCommentary,
} from "@lcxxvi/projections";
import {
  type Red5Session,
  type RosterRed5Session,
  createRosterRed5Session, executeRosterRed5Command, rehydrateRosterRed5Session, replayRosterRed5Session,
  verifyFrozenWorldBytes,
  validateRed5MatchSetup,
  createRed5Session,
  executeRed5Command,
  replayRed5Events,
  resimulateRed5Commands,
  projectRed5Scorecard,
  red5EventChainManifest,
  canonicalStateBytes,
  sha256Hex,
  validateRed5Field,
  rehydrateRed5Session,
  computeUncertainRed5Forecast,
  nextSafeBoundaryWeatherInterruption,
  red5BallConditions,
} from "@lcxxvi/simulation";
import {
  FIELD_REGISTRY,
  FROZEN_WORLD_PINS,
  isBowlingCapable,
  suggestedEleven,
  MODEL_PACK_SHA256,
  DELIVERY_STAGE_PACK_SHA256,
} from "@lcxxvi/data";
import {
  type Red5Command,
  type AudioCue,
  type CommentaryEntry,
  type NewGameWorldCopy,
  type StagedRosterPack,
  type InMatchTacticalAssistantView,
  type LiveFieldPresentation,
  type MatchAwardRecord,
} from "@lcxxvi/contracts";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { momentWords, toldMoment } from "./moment-words.js";
import { validateNewGameWorldCopy } from "../world/new-game-world.js";
import {
  PINS,
  RED5_PINS,
  UI_VERSION,
  RequestSchema,
  type Catalog,
  type Response,
  type View,
  type Verification,
  type Request,
} from "./protocol.js";

/** Owned by one production worker. Seed injection exists for Node tests only; it is never a wire message. */
export function createRed5MatchController(
  worldBytes: Uint8Array,
  manifest: unknown,
  privateSeed: () => string,
  privateIdentity: () => { gameId: string; matchId: string } = () => ({
    gameId: "human-exhibition",
    matchId: "human-red5",
  }),
  /** `moments`: a new match with the world's clubs has its unusual moment (ADR 052). The page's own starts; a scenario keeps V1. */
  options: { moments?: boolean } = {},
) {
  const { world } = verifyFrozenWorldBytes(worldBytes, manifest);
  const catalog: Catalog = {
    teams: world.teams.map((t) => {
      const players = t.squadIds.map(
        (id) => world.players.find((p) => p.playerId === id)!,
      );
      const eleven = suggestedEleven(players, "RED_BALL");
      return {
        id: t.teamId,
        name: t.name,
        players: players.map((p) => ({
          id: p.playerId,
          name: p.name,
          role: p.role,
          style: p.bowlingStyle,
          canBowl: isBowlingCapable(p),
          batHand: p.batHand,
        })),
        suggested: { teamId: t.teamId, ...eleven },
      };
    }),
    grounds: world.grounds.map((g) => ({ id: g.groundId, name: g.name, seamBp: g.pitchPrior.seamBp, turnBp: g.pitchPrior.turnBp })),
  };
  let session: Red5Session | null = null;
  let rosterPack: StagedRosterPack | null = null;
  let displayWorld = world;
  function setWorldCopy(copy: NewGameWorldCopy | null) {
    displayWorld = rosterPack?.world ?? (copy ? validateNewGameWorldCopy(copy, world).world : world);
  }
  const seen = createRequestDedupe<Response>();
  const audit: {
    requestId: string;
    origin: "HUMAN" | "AI";
    commandKind: string;
    engineActorId: string;
  }[] = [];
  const hash = (v: unknown) => sha256Hex(canonicalStateBytes(v));
  const analyticsCache = createMatchAnalyticsCache(4);
  let cachedAssistantSession: Red5Session | null = null;
  let cachedAssistantRevision = -1;
  let cachedDisplayWorld: typeof displayWorld | null = null;
  let cachedAssistant: InMatchTacticalAssistantView | null = null;
  let cachedFieldPresentation: LiveFieldPresentation | null = null;
  let cachedMatchAward: MatchAwardRecord | null = null;
  let cachedCommentary: CommentaryEntry[] = [];
  let cachedAudioCues: AudioCue[] = [];
  function view(): View | null {
    if (!session) return null;
    const s = session,
      c = s.core,
      l = c.innings[c.activeInningsIndex],
      i = l?.innings;
    // ADR 052: what the pitch gives this ball, which is less while the ball is damp.
    const ball = red5BallConditions(s), momentSecondsToday = c.moment?.stopped.day === c.clock.day ? c.moment.consequence.minutesLost * 60 : 0;
    analyticsCache.update(s.events);
    const scorecard = c.phase === "COMPLETE" ? projectRed5Scorecard(s) : null;
    const names = Object.fromEntries(
      s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, displayWorld.players.find(player => player.playerId === p.playerId)?.name ?? p.name])),
    );
    const tn = (id: string | null) =>
      displayWorld.teams.find((t) => t.teamId === id)?.name ?? "";
    const decisionTeamId =
      c.phase === "TOSS"
        ? s.setup.teams[0].teamId
        : c.phase === "AWAITING_INNINGS"
          ? c.tossWinnerId
          : c.phase === "AWAITING_FOLLOW_ON"
            ? c.battingFirstId
            : c.phase === "AWAITING_BATTER"
              ? i!.battingTeamId
              : c.phase === "AWAITING_BOWLER"
                ? i!.bowlingTeamId
                : null;
    const decision = {
      TOSS: `${tn(decisionTeamId)}: call the toss`,
      AWAITING_INNINGS: `${tn(c.tossWinnerId)} won the toss: choose bat or bowl`,
      AWAITING_BATTER: `${tn(decisionTeamId)}: select ${i?.northBatterId === null && i.southBatterId === null ? "the opening batter" : "the next batter"}`,
      AWAITING_BOWLER: `${tn(decisionTeamId)}: select a bowler`,
      AWAITING_FOLLOW_ON: `${tn(decisionTeamId)}: choose whether to enforce the follow-on`,
      READY: "Ready: set tactics, declare, take a new ball if available, or advance play",
      COMPLETE: "Match complete: review the scorecard",
    };
    const candidates = (
      s.setup.teams.find((t) => t.teamId === decisionTeamId)?.xi ?? []
    ).map((p) => {
      let reason = "";
      if (c.phase === "AWAITING_BATTER")
        reason = l!.batting[p.playerId]!.dismissed
          ? "Already dismissed"
          : [i!.northBatterId, i!.southBatterId].includes(p.playerId)
            ? "Already batting"
            : "";
      if (c.phase === "AWAITING_BOWLER")
        reason =
          p.playerId === l!.keeperId
            ? "Designated keeper"
            : p.bowlingStyle === null
              ? "Not a bowler"
              : i!.previousOverBowlerId === p.playerId
                ? "Bowled the previous over"
                : "";
      return { id: p.playerId, name: names[p.playerId] ?? p.name, reason };
    });
    let advanceReason =
      c.phase === "COMPLETE"
        ? "Match complete"
        : c.phase !== "READY"
          ? "Complete the next decision first"
          : "";
    if (c.phase === "READY" && l) {
      try {
        const striker =
          i!.strikerEnd === "NORTH" ? i!.northBatterId : i!.southBatterId;
        const p = s.setup.teams
          .flatMap((t) => t.xi)
          .find((p) => p.playerId === striker)!;
        validateRed5Field(c.fieldSlots, l.outfieldIds, p.batHand);
      } catch {
        advanceReason =
          "Field is invalid for this striker. Apply a legal named field before advancing.";
      }
    }
    const r = c.result;
    const hands = Object.fromEntries(
      s.setup.teams.flatMap((team) => team.xi.map((player) => [player.playerId, player.batHand])),
    );
    const groundDisplayName =
      displayWorld.grounds.find((ground) => ground.groundId === s.setup.ground.groundId)?.name ??
      s.setup.ground.name;
    if (
      cachedAssistantSession !== s ||
      cachedAssistantRevision !== s.revision ||
      cachedDisplayWorld !== displayWorld
    ) {
      const teamNames = Object.fromEntries(
        s.setup.teams.map((t) => [t.teamId, tn(t.teamId)]),
      );
      cachedCommentary = projectMatchCommentary({
        format: "RED_BALL",
        events: s.events,
        playerNames: names,
        teamNames,
        teamIds: [s.setup.teams[0].teamId, s.setup.teams[1].teamId],
        groundName: groundDisplayName,
        presentationKey: `lcxxvi-commentary:RED_BALL:${s.setup.matchId}`,
        momentWords,
      }).entries;
      cachedAudioCues = projectMatchAudioCues({
        format: "RED_BALL",
        matchId: s.setup.matchId,
        commentaryEntries: cachedCommentary,
        events: s.events,
      }).cues;
      cachedAssistant = projectInMatchTacticalAssistant({
        format: "RED_BALL",
        phase: c.phase,
        innings: c.innings,
        activeIndex: c.activeInningsIndex,
        events: s.events,
        names,
        hands,
        pitch: { ...c.pitch, ...ball },
        fatigueBpByPlayerId: c.fatigueBp,
        activeBattingPlans: c.battingPlans,
        activeBowlingPlan: c.bowlingPlan,
        activeFieldSlots: c.fieldSlots,
        outfieldIds: l?.outfieldIds ?? [],
        bowlerVariationsByPlayerId: Object.fromEntries(
          s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.variations])),
        ),
        redBallDay: c.clock.day,
      });
      cachedFieldPresentation = projectLiveFieldPresentation({
        format: "RED_BALL",
        phase: c.phase,
        innings: c.innings,
        activeIndex: c.activeInningsIndex,
        fieldSlots: c.fieldSlots,
        events: s.events,
        names,
        hands,
      });
      cachedAssistantSession = s;
      cachedAssistantRevision = s.revision;
      cachedDisplayWorld = displayWorld;
    }
    const commentary = cachedCommentary;
    const resultText =
      c.phase === "COMPLETE" && r
        ? r.kind === "DRAW" ? "Match drawn"
          : r.kind === "TIE" ? "Match tied"
          : r.marginType === "INNINGS" ? `${tn(r.winnerTeamId)} won by an innings and ${r.marginRuns} run${r.marginRuns === 1 ? "" : "s"}`
          : `${tn(r.winnerTeamId)} won by ${marginText(r)}`
        : null;
    return {
      format: "RED_BALL",
      modelId: s.setup.versions.model,
      revision: s.revision,
      phase: c.phase,
      nextDecision: decision[c.phase as keyof typeof decision] ?? c.phase,
      decisionTeamId,
      teams: s.setup.teams.map((t) => ({
        id: t.teamId,
        name: tn(t.teamId),
        captainId: t.captainId,
        keeperId: t.keeperId,
        playerIds: [...t.playerIds],
        ...(displayWorld.packId !== world.packId ? { colours: [...displayWorld.teams.find(team => team.teamId === t.teamId)!.colours] as [string, string] } : {}),
      })),
      names,
      hands,
      ground: displayWorld.grounds.find(ground => ground.groundId === s.setup.ground.groundId)?.name ?? s.setup.ground.name,
      // Stage 9A (A3): the live pitch and where it started, for the match screen's pitch wear panel. Display only.
      livePitch: { ...ball, ...(ball.seamBp !== c.pitch.seamBp ? { groundSeamBp: c.pitch.seamBp } : {}), wearPoints: c.pitch.wearPoints, startSeamBp: s.setup.ground.pitchPrior.seamBp, startTurnBp: s.setup.ground.pitchPrior.turnBp },
      innings: structuredClone(c.innings),
      activeIndex: c.activeInningsIndex,
      candidates: withCards(withRecommendation(c.phase, candidates, () =>
        decisionTeamId ? proposeOpponentRed5Command(s, decisionTeamId) : null,
      ), s, "RED_BALL", (position) => proposeOpponentRed5Command(position, decisionTeamId!)),
      matchup: pickMatchup(s, "RED_BALL"),
      studies: onFieldStudies(s, "RED_BALL"),
      recommendation: recommendDecisions({
        phase: c.phase,
        decisionTeamId,
        innings: i,
        battingPlans: c.battingPlans,
        bowlingPlan: c.bowlingPlan,
        redBall: true,
        newBallAvailable: c.phase === "READY" && !!i && i.ballAgeLegalBalls >= 480 && i.legalBalls % 6 === 0,
        propose: (teamId, categories) => proposeOpponentRed5Command(s, teamId, "BALANCED", categories),
      }),
      bowlingPlan: structuredClone(c.bowlingPlan),
      battingPlans: structuredClone(c.battingPlans),
      fieldSlots: structuredClone(c.fieldSlots),
      positions: FIELD_REGISTRY.positions.map((p) => p.slotId),
      matchId: s.setup.matchId,
      ...(c.moment !== undefined ? { moment: toldMoment(c.moment) } : {}),
      advanceReason,
      commentary,
      audioCues: cachedAudioCues,
      scorecard,
      analytics: scorecard ? analyticsCache.snapshot(scorecard) : null,
      tacticalAssistant: cachedAssistant,
      fieldPresentation: cachedFieldPresentation,
      matchAward:
        c.phase === "COMPLETE" && scorecard
          ? (cachedMatchAward ??=
              computeMatchAward({
                format: "RED_BALL",
                scorecard,
                events: s.events,
                playerNames: names,
                teamNames: Object.fromEntries(displayWorld.teams.map((t) => [t.teamId, t.name])),
              }))
          : null,
      resultText,
      eventCount: s.events.length,
      lastEventHash: s.lastEventHash,
      redBall: {
        day: c.clock.day,
        localSeconds: c.clock.localSeconds,
        clockPhase: c.clock.phase,
        delaySecondsToday: c.clock.delaySecondsToday - momentSecondsToday,
        ...(momentSecondsToday ? { momentSecondsToday } : {}),
        finalHourActive: c.clock.finalHourActive,
        finalHourBallsRemaining: c.clock.finalHourBallsRemaining,
        followOnEnforced: c.followOnEnforced,
        newBallAvailable: !!l && l.innings.ballAgeLegalBalls >= 480 && l.innings.legalBalls % 6 === 0,
        declared: [...c.declared],
        pitchWearPoints: c.pitch.wearPoints,
        ...ball,
        atSafeWeatherBoundary:
          c.phase === "READY" && c.clock.phase === "PLAY" && !!l && l.innings.legalBalls % 6 === 0,
        forecast: computeUncertainRed5Forecast({
          seed: s.setup.seed,
          matchId: s.setup.matchId,
          day: c.clock.day,
          localSeconds: c.clock.localSeconds,
        }),
      },
    };
  }
  function verify(): Verification {
    if (!session || session.core.phase !== "COMPLETE")
      throw new Error(
        "Complete the match before verifying its final scorecard.",
      );
    const replay = rosterPack ? replayRosterRed5Session(session as unknown as RosterRed5Session, rosterPack)
      : replayRed5Events(session.setup, session.events, red5EventChainManifest(session));
    const score = projectRed5Scorecard(session);
    if (hash(projectRed5Scorecard(replay)) !== hash(score))
      throw new Error("Replay scorecard mismatch.");
    if (!rosterPack) resimulateRed5Commands(session);
    return {
      revision: session.revision,
      eventsSha256: hash(session.events),
      scorecardSha256: hash(score),
      eventCount: session.events.length,
      replay: true,
      resimulation: true,
      humanRequests: audit.filter((a) => a.origin === "HUMAN").length,
      systemAutopilotRequests: audit.filter((a) => a.origin === "AI").length,
    };
  }
  function execute(request: Extract<Request, { type: "COMMAND" }>) {
    if (!session) throw new Error("Start a match first.");
    const cmd = request.command as Red5Command;
    if (cmd.kind === "CONFIRM_TEAMS")
      throw new Error(
        "Team confirmation is only available through match setup.",
      );
    if (
      cmd.commandId !== request.requestId ||
      cmd.expectedRevision !== request.expectedRevision
    )
      throw new Error("Command envelope mismatch.");
    const l = session.core.innings[session.core.activeInningsIndex];
    const teamId =
      "teamId" in cmd.payload
        ? cmd.payload.teamId
        : cmd.kind === "SET_BATTING_PLAN"
          ? l?.innings.battingTeamId
          : l?.innings.bowlingTeamId;
    const expectedActor =
      request.origin === "AI"
        ? cmd.kind === "ADVANCE" || cmd.kind === "ADD_RAIN_DELAY"
          ? "SYSTEM"
          : `AI:${teamId}`
        : cmd.kind === "ADVANCE" || cmd.kind === "ADD_RAIN_DELAY"
          ? "SYSTEM"
          : `USER:${teamId}`;
    if (cmd.actorId !== expectedActor)
      throw new Error(
        "Only valid human or tactical-captain commands are accepted by this match interface.",
      );
    session = rosterPack ? executeRosterRed5Command(session as unknown as RosterRed5Session, cmd).session as unknown as Red5Session : executeRed5Command(session, cmd).session;
    audit.push({
      requestId: request.requestId,
      origin: request.origin,
      commandKind: cmd.kind,
      engineActorId: cmd.actorId,
    });
  }
  function restore(raw: unknown, rawRosterPack: StagedRosterPack | null = null): void {
    rosterPack = rawRosterPack;
    session = rosterPack ? rehydrateRosterRed5Session(raw, rosterPack) as unknown as Red5Session : rehydrateRed5Session(raw, worldBytes, manifest);
    setWorldCopy(null);
    seen.clear();
    audit.splice(
      0,
      audit.length,
      ...session.commands.map((cmd) => ({
        requestId: cmd.commandId,
        origin: (cmd.actorId.startsWith("AI:") ? "AI" : "HUMAN") as "HUMAN" | "AI",
        commandKind: cmd.kind,
        engineActorId: cmd.actorId,
      })),
    );
  }
  /** The live session without a copy, for read-only callers (the worker's advance loop). Never mutate it. */
  function peek(): Readonly<Red5Session> | null {
    return session;
  }
  function snapshot(): Red5Session | null {
    return session ? structuredClone(session) : null;
  }
  function currentResponse(
    requestId: string,
    error: string | null = null,
  ): Response {
    return {
      version: UI_VERSION,
      requestId,
      revision: session?.revision ?? 0,
      pins: PINS,
      catalog: session ? null : structuredClone(catalog),
      view: view(),
      error,
      verification: null,
    };
  }
  return {
    restore,
    setWorldCopy,
    snapshot,
    peek,
    currentResponse,
    handle(raw: unknown): Response {
      let id = "invalid",
        error: string | null = null,
        verification: Verification | null = null;
      let request: Request | undefined;
      try {
        request = RequestSchema.parse(raw);
        id = request.requestId;
        const prior = seen.lookup(id, JSON.stringify(request));
        if (prior.kind === "conflict") throw new Error("Request ID already used with different content.");
        if (prior.kind === "latest") return prior.response;
        if (prior.kind === "earlier") return currentResponse(id);
        if (
          request.type !== "BOOT" &&
          request.expectedRevision !== (session?.revision ?? 0)
        )
          throw new Error(
            "Stale revision. Review the current decision and try again.",
          );
        if (request.type === "START") {
          if (request.format !== "RED_BALL")
            throw new Error("Red-ball controller received a non-red-ball start.");
          if (session) throw new Error("A match is already in progress.");
          if (request.careerFixture) throw new Error("Career fixtures require T20.");
          // Rollout step 2: only T20 has a gameplay model other than synthetic-alpha-01.
          if (request.model) throw new Error("Red-ball matches use the synthetic match engine only.");
          if (request.rosterPack && request.worldCopy) throw new Error("Choose either a roster or an edited world.");
          rosterPack = request.rosterPack ?? null;
          setWorldCopy(request.worldCopy ?? null);
          if (rosterPack) {
            const draft = createRosterRed5Session(rosterPack, { ...privateIdentity(), seed: privateSeed(), format: "RED_BALL", selection: { groundId: request.groundId, teams: request.selections } });
            const cmd: Red5Command = { kind: "CONFIRM_TEAMS", payload: {}, actorId: "SYSTEM", commandId: id, expectedRevision: 0 };
            session = executeRosterRed5Command(draft, cmd).session as unknown as Red5Session;
            displayWorld = rosterPack.world;
            audit.push({ requestId: id, origin: "HUMAN", commandKind: "CONFIRM_TEAMS", engineActorId: "SYSTEM" });
          } else {
          const identity = privateIdentity();
          const setup = validateRed5MatchSetup(
            {
              setupVersion: options.moments ? "LC_RED5_SETUP_V2" : "LC_RED5_SETUP_V1",
              setup: {
                schemaVersion: "1.0.0",
                ...identity,
                format: "RED_BALL",
                worldPackId: FROZEN_WORLD_PINS.worldPackId,
                rulesId: "LC_RED5_01",
                modelId: "synthetic-alpha-01",
                randomId: "SHA256_COUNTER_V1",
                seed: privateSeed(),
                teamIds: request.selections.map((t) => t.teamId),
                groundId: request.groundId,
                capabilities: {
                  limitedOversRain: false,
                  superOver: false,
                  injuries: false,
                  prediction: false,
                },
              },
              worldFileSha256: FROZEN_WORLD_PINS.worldFileSha256,
              worldCanonicalSha256: RED5_PINS.worldHash,
              rulesHash: RED5_PINS.rulesHash,
              modelHash: MODEL_PACK_SHA256,
              stagePackHash: DELIVERY_STAGE_PACK_SHA256,
              selectedTeams: request.selections,
              ...(options.moments ? { moment: singleMatchMoment({ matchId: identity.matchId, format: "RED_BALL", ground: request.groundId, teams: request.selections.map((t) => ({ id: t.teamId })) }, request.guided ? "GUIDED_FIRST_MATCH" : null) } : {}),
            },
            worldBytes,
            manifest,
          );
          const draft = createRed5Session(setup);
          for (const [key, value] of Object.entries({ ...RED5_PINS, ...(options.moments ? { engine: "LC_RED5_MATCH_V2" } : {}) }))
            if (
              draft.executionManifest[
                key as keyof typeof draft.executionManifest
              ] !== value
            )
              throw new Error("Worker build identity mismatch.");
          const cmd: Red5Command = {
            kind: "CONFIRM_TEAMS",
            payload: {},
            actorId: "SYSTEM",
            commandId: id,
            expectedRevision: 0,
          };
          session = executeRed5Command(draft, cmd).session;
          audit.push({
            requestId: id,
            origin: "HUMAN",
            commandKind: "CONFIRM_TEAMS",
            engineActorId: "SYSTEM",
          });
          }
        } else if (request.type === "COMMAND") execute(request);
        else if (request.type === "CHECK_SEEDED_WEATHER") {
          if (!session || session.core.phase === "COMPLETE") {
            throw new Error("Start an active red-ball match before checking boundary weather.");
          }
          const appliedSegmentKeys = new Set<string>();
          for (const ev of session.events) {
            const m = /^weather-(d[1-5]-s\d+)-r\d+$/.exec(ev.commandId);
            if (m?.[1]) appliedSegmentKeys.add(m[1]);
          }
          const interruption = nextSafeBoundaryWeatherInterruption({
            session,
            appliedSegmentKeys,
          });
          if (interruption) {
            session = rosterPack
              ? (executeRosterRed5Command(
                  session as unknown as RosterRed5Session,
                  interruption.command,
                ).session as unknown as Red5Session)
              : executeRed5Command(session, interruption.command).session;
            audit.push({
              requestId: id,
              origin: "HUMAN",
              commandKind: "ADD_RAIN_DELAY",
              engineActorId: "SYSTEM",
            });
          }
        } else if (request.type === "VERIFY") verification = verify();
      } catch (e) {
        // Do not serialise private requests, Zod input values, stacks or setup state.
        error =
          e instanceof Error && e.name !== "ZodError"
            ? e.message
            : "Invalid request. Check selections, required fields and supported settings.";
      }
      const response: Response = {
        version: UI_VERSION,
        requestId: id,
        revision: session?.revision ?? 0,
        pins: PINS,
        catalog: session ? null : structuredClone(catalog),
        view: view(),
        error,
        verification,
      };
      if (request && !error)
        seen.remember(id, JSON.stringify(request), response);
      return response;
    },
  };
}
