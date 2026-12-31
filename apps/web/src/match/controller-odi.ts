import { createRequestDedupe } from "./request-dedupe.js";
import { proposeOpponentODICommand } from "./ai-opponent.js";
import { marginText } from "./margin-text.js";
import { recommendDecisions, withRecommendation } from "./recommendation.js";
import { onFieldStudies, pickMatchup, withCards } from "./pick-cards.js";
import { strandingReasons } from "./bowler-plan.js";
import {
  createMatchAnalyticsCache,
  projectInMatchTacticalAssistant,
  projectLiveFieldPresentation,
  projectMatchAudioCues,
  computeMatchAward,
  projectMatchCommentary,
} from "@lcxxvi/projections";
import {
  type ODISession,
  type RosterODISession,
  createRosterODISession, executeRosterODICommand, rehydrateRosterODISession, replayRosterODISession,
  verifyFrozenWorldBytes,
  validateODIMatchSetup,
  createODISession,
  executeODICommand,
  replayODIEvents,
  resimulateODICommands,
  projectODIScorecard,
  odiEventChainManifest,
  canonicalStateBytes,
  sha256Hex,
  validateODIField,
  rehydrateODISession,
  GAMEPLAY_ODI_MODEL_ID,
  MODEL_REGISTRY,
  isOneDayGameplayModel,
  odiBallLimit,
  registeredModel,
} from "@lcxxvi/simulation";
import {
  ODI_FIELD_REGISTRY,
  FROZEN_WORLD_PINS,
  isBowlingCapable,
  suggestedEleven,
  MODEL_PACK_SHA256,
  DELIVERY_STAGE_PACK_SHA256,
} from "@lcxxvi/data";
import {
  type ODICommand,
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
  ODI_PINS,
  UI_VERSION,
  RequestSchema,
  type Catalog,
  type Response,
  type View,
  type Verification,
  type Request,
} from "./protocol.js";
import { isReviewMatch, isSkippedReview, loadedEngine, playedMatch, waitingAppeal } from "./review-match.js";
import type { ODIReviewEngine } from "./review-runtime.js";
import type { ODISessionV3 } from "@lcxxvi/simulation/odi-review";

/** Owned by one production worker. Seed injection exists for Node tests only; it is never a wire message. */
export function createODIMatchController(
  worldBytes: Uint8Array,
  manifest: unknown,
  privateSeed: () => string,
  privateIdentity: () => { gameId: string; matchId: string } = () => ({
    gameId: "human-exhibition",
    matchId: "human-odi",
  }),
  /**
   * One-day tournament rollout (ADR 046): the one-day gameplay model of the tournament run whose fixture this controller
   * starts. Only the tournament paths (the simulator and TOURNAMENT_START) pass it. Its START is then an
   * LC_ODI_SETUP_V2 match between the world's clubs, or an LC_ODI_ROSTER_SETUP_V3 match on a tour's or auction's
   * generated roster, on that model. A START that names its own `model` or an edited world is refused. Without it
   * nothing changes.
   */
  options: {
    tournamentModel?: { modelId: string; modelHash: string } | null;
    /** ADR 053: the engine of a one-day match with umpires who can be wrong, once the worker has fetched it (null until then). */
    reviews?: () => ODIReviewEngine | null;
    /** With this, a START that would be an LC_ODI_SETUP_V3 match is an LC_ODI_SETUP_V4 one. Without it nothing changes. */
    startWithReviews?: boolean;
  } = {},
) {
  const reviewEngine = () => loadedEngine(options.reviews);
  const tournamentGameplay = options.tournamentModel ? registeredModel(options.tournamentModel.modelId, options.tournamentModel.modelHash) : null;
  if (options.tournamentModel && !isOneDayGameplayModel(tournamentGameplay)) throw new Error("TOURNAMENT_MODEL_UNSUPPORTED");
  const { world } = verifyFrozenWorldBytes(worldBytes, manifest);
  const catalog: Catalog = {
    teams: world.teams.map((t) => {
      const players = t.squadIds.map(
        (id) => world.players.find((p) => p.playerId === id)!,
      );
      const eleven = suggestedEleven(players, "ODI");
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
  let session: ODISession | null = null;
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
  const analyticsCache = createMatchAnalyticsCache(2);
  let cachedAssistantSession: ODISession | null = null;
  let cachedAssistantRevision = -1;
  let cachedDisplayWorld: typeof displayWorld | null = null;
  let cachedAssistant: InMatchTacticalAssistantView | null = null;
  let cachedFieldPresentation: LiveFieldPresentation | null = null;
  let cachedMatchAward: MatchAwardRecord | null = null;
  let cachedCommentary: CommentaryEntry[] = [];
  let cachedAudioCues: AudioCue[] = [];
  function view(): View | null {
    if (!session) return null;
    // ADR 053: everything below reads a match with reviews as the match that was played. Its reviews come from the engine's `view`.
    const live = session, umpired = isReviewMatch<ODISessionV3>(live) ? live : null, waiting = waitingAppeal(live), s = umpired ? playedMatch<ODISession>(live, reviewEngine()) : live,
      c = s.core,
      l = c.innings[c.activeInningsIndex],
      i = l?.innings;
    // ADR 052: the ledger always says 300 balls; the page shows how many the innings really has.
    const innings = c.innings.map((x) => ({ ...x, innings: { ...x.innings, allocatedBalls: odiBallLimit(s, x.innings.index) } }));
    // It checks that no entry is missing, so it is given every entry; it reads the balls and passes over the rest.
    analyticsCache.update(live.events);
    const scorecard = c.phase === "COMPLETE" ? projectODIScorecard(s) : null;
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
      READY: "Ready: set tactics or advance play",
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
                : l!.bowling[p.playerId]!.legalBalls >= 60
                  ? "Ten-over limit reached"
                  : "";
      const { power, rotation, defence } = p.skills.ODI;
      return { id: p.playerId, name: names[p.playerId] ?? p.name, reason,
        ...(c.phase === "AWAITING_BATTER" ? { batting: { power, rotation, defence } } : {}) };
    });
    if (c.phase === "AWAITING_BOWLER" && l && i) {
      // Refuse a bowler whose over would leave the rest of the innings impossible to bowl (five-bowler sides).
      const xi = s.setup.teams.find((t) => t.teamId === decisionTeamId)?.xi ?? [];
      const stranding = strandingReasons(
        xi.map((p) => ({ id: p.playerId, eligible: p.playerId !== l.keeperId && p.bowlingStyle !== null, legalBalls: l.bowling[p.playerId]?.legalBalls ?? 0 })),
        Math.ceil((odiBallLimit(s, i.index) - i.legalBalls) / 6),
        60,
      );
      for (const candidate of candidates) if (!candidate.reason && stranding.has(candidate.id)) candidate.reason = stranding.get(candidate.id)!;
    }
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
        validateODIField(c.fieldSlots, l.outfieldIds, p.batHand, i!.legalBalls);
      } catch {
        advanceReason =
          "Field is invalid for this striker. Apply a legal named field before advancing.";
      }
    }
    if (waiting) advanceReason = "Answer the review first";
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
        format: "ODI",
        // ADR 053: each appeal that is over has a line of its own, just before its ball.
        ...(umpired ? reviewEngine().lines(umpired, s.events, (id) => names[id] ?? id, tn) : { events: s.events }),
        playerNames: names,
        teamNames,
        teamIds: [s.setup.teams[0].teamId, s.setup.teams[1].teamId],
        groundName: groundDisplayName,
        presentationKey: `lcxxvi-commentary:ODI:${s.setup.matchId}`,
        momentWords,
      }).entries;
      cachedAudioCues = projectMatchAudioCues({
        format: "ODI",
        matchId: s.setup.matchId,
        commentaryEntries: cachedCommentary,
        events: s.events,
      }).cues;
      cachedAssistant = projectInMatchTacticalAssistant({
        format: "ODI",
        phase: c.phase,
        innings,
        activeIndex: c.activeInningsIndex,
        events: s.events,
        names,
        hands,
        pitch: c.pitch,
        fatigueBpByPlayerId: c.fatigueBp,
        activeBattingPlans: c.battingPlans,
        activeBowlingPlan: c.bowlingPlan,
        activeFieldSlots: c.fieldSlots,
        outfieldIds: l?.outfieldIds ?? [],
        bowlerVariationsByPlayerId: Object.fromEntries(
          s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.variations])),
        ),
      });
      cachedFieldPresentation = projectLiveFieldPresentation({
        format: "ODI",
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
        ? r.kind === "TIE"
          ? "Match tied"
          : `${tn(r.winnerTeamId)} won by ${marginText(r)}`
        : null;
    return {
      format: "ODI",
      modelId: s.setup.versions.model,
      revision: s.revision,
      phase: c.phase,
      nextDecision: waiting ? `${tn(waiting.reviewTeamId)}: review or accept the decision` : decision[c.phase as keyof typeof decision] ?? c.phase,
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
      livePitch: { seamBp: c.pitch.seamBp, turnBp: c.pitch.turnBp, wearPoints: c.pitch.wearPoints, startSeamBp: s.setup.ground.pitchPrior.seamBp, startTurnBp: s.setup.ground.pitchPrior.turnBp },
      innings: structuredClone(innings) as View["innings"],
      activeIndex: c.activeInningsIndex,
      candidates: withCards(withRecommendation(c.phase, candidates, () =>
        decisionTeamId ? proposeOpponentODICommand(s, decisionTeamId) : null,
      ), s, "ODI", (position) => proposeOpponentODICommand(position, decisionTeamId!)),
      matchup: pickMatchup(s, "ODI"),
      studies: onFieldStudies(s, "ODI"),
      recommendation: recommendDecisions({
        phase: c.phase,
        decisionTeamId,
        innings: i,
        battingPlans: c.battingPlans,
        bowlingPlan: c.bowlingPlan,
        propose: (teamId, categories) => proposeOpponentODICommand(s, teamId, categories),
      }),
      bowlingPlan: structuredClone(c.bowlingPlan),
      battingPlans: structuredClone(c.battingPlans),
      fieldSlots: structuredClone(c.fieldSlots),
      positions: ODI_FIELD_REGISTRY.positions.map((p) => p.slotId),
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
                format: "ODI",
                scorecard,
                events: s.events,
                playerNames: names,
                teamNames: Object.fromEntries(displayWorld.teams.map((t) => [t.teamId, t.name])),
              }))
          : null,
      resultText,
      ...(umpired ? { reviews: reviewEngine().view(umpired) } : {}),
      eventCount: live.events.length,
      lastEventHash: s.lastEventHash,
    };
  }
  function verify(): Verification {
    if (!session || session.core.phase !== "COMPLETE")
      throw new Error(
        "Complete the match before verifying its final scorecard.",
      );
    const umpired = isReviewMatch<ODISessionV3>(session) ? session as ODISessionV3 : null;
    const replay = umpired ? reviewEngine().check(umpired, worldBytes, manifest) as unknown as ODISession : rosterPack ? replayRosterODISession(session as unknown as RosterODISession, rosterPack)
      : replayODIEvents(session.setup, session.events, odiEventChainManifest(session));
    const score = projectODIScorecard(session);
    if (hash(projectODIScorecard(replay)) !== hash(score))
      throw new Error("Replay scorecard mismatch.");
    if (!umpired && !rosterPack) resimulateODICommands(session);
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
    const cmd = request.command as ODICommand;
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
    const expectedActor = cmd.kind === "ADVANCE" ? "SYSTEM" : `${request.origin === "AI" ? "AI" : "USER"}:${teamId}`;
    // The program itself may only say no to a review, for the player's side, when several overs are played at once (ADR 053).
    if (!isSkippedReview(cmd, request.origin) && cmd.actorId !== expectedActor)
      throw new Error(
        "Only valid human or tactical-captain commands are accepted by this match interface.",
      );
    session = isReviewMatch<ODISessionV3>(session) ? reviewEngine().execute(session, cmd).session as unknown as ODISession : rosterPack ? executeRosterODICommand(session as unknown as RosterODISession, cmd).session as unknown as ODISession : executeODICommand(session, cmd).session;
    audit.push({
      requestId: request.requestId,
      origin: request.origin,
      commandKind: cmd.kind,
      engineActorId: cmd.actorId,
    });
  }
  function restore(raw: unknown, rawRosterPack: StagedRosterPack | null = null): void {
    rosterPack = rawRosterPack;
    session = !rosterPack && isReviewMatch(raw) ? reviewEngine().rehydrate(raw, worldBytes, manifest) as unknown as ODISession : rosterPack ? rehydrateRosterODISession(raw, rosterPack) as unknown as ODISession : rehydrateODISession(raw, worldBytes, manifest);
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
  function peek(): Readonly<ODISession> | null {
    return session;
  }
  function snapshot(): ODISession | null {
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
          if (request.format !== "ODI")
            throw new Error("ODI controller received a non-ODI start.");
          if (session) throw new Error("A match is already in progress.");
          if (request.careerFixture) throw new Error("Career fixtures require T20.");
          // ADR 045: a standalone one-day exhibition with the world's clubs (original or edited world) may name the
          // one-day gameplay model (calibrated-odi-01). ADR 047: so may a standalone imported-roster one-day exhibition,
          // which is then an LC_ODI_ROSTER_SETUP_V3 match on that model (the roster set-up of ADR 046).
          if (request.model && request.model !== GAMEPLAY_ODI_MODEL_ID) throw new Error("A one-day match cannot use the T20 match engine.");
          if (request.rosterPack && request.worldCopy) throw new Error("Choose either a roster or an edited world.");
          // ADR 046: a fixture of a one-day run on the one-day model names its model through its run only.
          if (tournamentGameplay && (request.model || request.worldCopy))
            throw new Error("A tournament fixture names its model through its run only.");
          const gameplay = request.model ? MODEL_REGISTRY[request.model] : tournamentGameplay;
          if (gameplay && (!isOneDayGameplayModel(gameplay) || registeredModel(gameplay.modelId, gameplay.modelHash) !== gameplay))
            throw new Error("Worker build identity mismatch.");
          rosterPack = request.rosterPack ?? null;
          setWorldCopy(request.worldCopy ?? null);
          if (rosterPack) {
            // ADR 046: a generated-roster fixture of a one-day run on the one-day model is an LC_ODI_ROSTER_SETUP_V3 match;
            // ADR 047: so is a standalone imported-roster exhibition that names the model. Without a model the roster
            // START is exactly as before (LC_ODI_ROSTER_SETUP_V2 on synthetic-alpha-01).
            const rosterModel = gameplay ? { modelId: gameplay.modelId, modelHash: gameplay.modelHash } : null;
            const draft = createRosterODISession(rosterPack, { ...privateIdentity(), seed: privateSeed(), format: "ODI", selection: { groundId: request.groundId, teams: request.selections } }, rosterModel);
            const cmd: ODICommand = { kind: "CONFIRM_TEAMS", payload: {}, actorId: "SYSTEM", commandId: id, expectedRevision: 0 };
            session = executeRosterODICommand(draft, cmd).session as unknown as ODISession;
            displayWorld = rosterPack.world;
            audit.push({ requestId: id, origin: "HUMAN", commandKind: "CONFIRM_TEAMS", engineActorId: "SYSTEM" });
          } else {
          // V1 names synthetic-alpha-01, as before. V2 (ADR 045) names the one-day gameplay model. V3 (ADR 052) is a new match
          // on it with an unusual moment that counts, or none: not a tournament fixture, nor a scenario challenge.
          const identity = privateIdentity(), counts = !!request.model && !request.scenario;
          // ADR 053: V4 is that match with umpires who can be wrong.
          const umpires = counts && options.startWithReviews ? reviewEngine() : null;
          const setupRequest = {
              setupVersion: counts ? "LC_ODI_SETUP_V3" : gameplay ? "LC_ODI_SETUP_V2" : "LC_ODI_SETUP_V1",
              setup: {
                schemaVersion: "1.0.0",
                ...identity,
                format: "ODI",
                worldPackId: FROZEN_WORLD_PINS.worldPackId,
                rulesId: "LC_ODI_01",
                modelId: gameplay ? gameplay.modelId : "synthetic-alpha-01",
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
              worldCanonicalSha256: ODI_PINS.worldHash,
              rulesHash: ODI_PINS.rulesHash,
              modelHash: gameplay ? gameplay.modelHash : MODEL_PACK_SHA256,
              stagePackHash: DELIVERY_STAGE_PACK_SHA256,
              selectedTeams: request.selections,
              ...(counts ? { moment: singleMatchMoment({ matchId: identity.matchId, format: "ODI", ground: request.groundId, teams: request.selections.map((t) => ({ id: t.teamId })) }, request.guided ? "GUIDED_FIRST_MATCH" : null) } : {}),
            };
          const draft = umpires ? umpires.begin(setupRequest, worldBytes, manifest) as unknown as ODISession : createODISession(validateODIMatchSetup(setupRequest, worldBytes, manifest));
          // The build identity, with the model hash the request named in place of synthetic-alpha-01's for V2.
          const expected = gameplay ? { ...ODI_PINS, ...(counts ? { engine: umpires?.engine ?? "LC_ODI_MATCH_V2" } : {}), modelHash: gameplay.modelHash } : ODI_PINS;
          for (const [key, value] of Object.entries(expected))
            if (
              draft.executionManifest[
                key as keyof typeof draft.executionManifest
              ] !== value
            )
              throw new Error("Worker build identity mismatch.");
          const cmd: ODICommand = {
            kind: "CONFIRM_TEAMS",
            payload: {},
            actorId: "SYSTEM",
            commandId: id,
            expectedRevision: 0,
          };
          session = umpires ? umpires.execute(draft as unknown as ODISessionV3, cmd).session as unknown as ODISession : executeODICommand(draft, cmd).session;
          audit.push({
            requestId: id,
            origin: "HUMAN",
            commandKind: "CONFIRM_TEAMS",
            engineActorId: "SYSTEM",
          });
          }
        } else if (request.type === "COMMAND") execute(request);
        else if (request.type === "VERIFY") verification = verify();
      } catch (e) {
        // Do not serialise private requests, Zod input values, stacks or setup state.
        error =
          e instanceof Error && e.name !== "ZodError"
            ? e.message
            : "Invalid request. Check selections, required fields and supported settings.";
      }
      const response: Response = { ...currentResponse(id, error), verification };
      if (request && !error)
        seen.remember(id, JSON.stringify(request), response);
      return response;
    },
  };
}
