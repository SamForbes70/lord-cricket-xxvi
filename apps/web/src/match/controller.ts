import { createRequestDedupe } from "./request-dedupe.js";
import { proposeOpponentT20Command } from "./ai-opponent.js";
import { marginText } from "./margin-text.js";
import { duelViewOf } from "./duel-from-session.js";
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
  bowlingStyleOf,
  playingStyle,
  projectPostMatchAnalysisV2,
  type PostMatchAnalysisV2,
} from "@lcxxvi/projections";
import { T20_BATTING_POLICY_V3_ID, T20_TACTICAL_CAPTAIN_ID } from "@lcxxvi/ai";
import {
  type T20Session,
  type RosterT20Session,
  createRosterT20Session,
  executeRosterT20Command,
  rehydrateRosterT20Session,
  replayRosterT20Session,
  verifyFrozenWorldBytes,
  validateT20MatchSetup,
  createT20Session,
  executeT20Command,
  replayT20Events,
  resimulateT20Commands,
  projectT20Scorecard,
  eventChainManifest,
  canonicalStateBytes,
  sha256Hex,
  validateT20Field,
  rehydrateT20Session,
  conditionDeltaFromCompletedT20Session,
  registeredModel,
  MODEL_REGISTRY,
  GAMEPLAY_T20_MODEL_ID,
  EXHIBITION_T20_MODEL_ID,
  isT20BallChoiceModel,
  isT20ExhibitionModel,
  t20BallLimit,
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
  type T20Command,
  type NewGameWorldCopy,
  type StagedRosterPack,
  type AudioCue,
  type CommentaryEntry,
  type InMatchTacticalAssistantView,
  type LiveFieldPresentation,
  type MatchAwardRecord,
  CALIBRATED_T20_05_MODEL_ID,
} from "@lcxxvi/contracts";
import { singleMatchMoment } from "@lcxxvi/data/moments";
import { suggestedElevenT2005 } from "@lcxxvi/data/t20-05";
import { standingOrderOf } from "@lcxxvi/contracts/ball-record";
import { momentWords, toldMoment } from "./moment-words.js";
import { isBallChoiceMatch, shownPlans } from "./side-view.js";
import { isReviewMatch, isRosterReviewMatch, playedMatch, reviewsView, waitingAppeal } from "./review-match.js";
import type { ReviewEngine, ReviewReader } from "./review-runtime.js";
import type { RosterReviewEngine } from "./roster-review-runtime.js";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { validateNewGameWorldCopy } from "../world/new-game-world.js";
import {
  PINS,
  UI_VERSION,
  RequestSchema,
  careerLaunchGameplayModel,
  careerLaunchRosterPack,
  careerLaunchWorldCopy,
  type Catalog,
  type Response,
  type View,
  type Verification,
  type Request,
  type CareerMatchResult,
} from "./protocol.js";

/** Owned by one production worker. Seed injection exists for Node tests only; it is never a wire message. */
export function createMatchController(
  worldBytes: Uint8Array,
  manifest: unknown,
  privateSeed: () => string,
  privateIdentity: () => { gameId: string; matchId: string } = () => ({
    gameId: "human-exhibition",
    matchId: "human-t20",
  }),
  /**
   * Rollout step 5 (ADR 038): the gameplay model of the tournament run whose fixture this controller starts. Only the
   * tournament paths (the simulator and TOURNAMENT_START) pass it. Its START is then an LC_T20_SETUP_V2 match between
   * the world's clubs, or an LC_T20_ROSTER_SETUP_V3 match on a tour's or auction's generated roster, on that model. It
   * never applies to a career fixture, and a START that names its own `model` is refused. Without it nothing changes.
   */
  options: {
    tournamentModel?: { modelId: string; modelHash: string } | null;
    /** The names the screens show for players of a three-tier career's match, by id (its roster pack keeps the generated ones). */
    shownNames?: (gameId: string) => Readonly<Record<string, string>> | null;
    /** ADR 051: the side the computer captains now, whose next plans and exact stamina a calibrated-t20-05 view leaves out. */
    computerTeamId?: (session: T20Session) => string | null;
    /**
     * ADR 053: the engine of a match with umpires who can be wrong, once the worker has fetched it (null until then). With this
     * option, a START that would be an LC_T20_SETUP_V5 match is an LC_T20_SETUP_V6 one. Without it nothing changes.
     */
    reviews?: () => ReviewEngine | null;
    /** ADR 054: the same for a three-tier career's match on LC_T20_ROSTER_SETUP_V4 (launch V8). */
    rosterReviews?: () => RosterReviewEngine | null;
  } = {},
) {
  /** The engine for a V6 match, which the worker fetches before it starts or opens one; and the one for a career's match. */
  const fetched = <E>(engine: E | null | undefined): E => { if (!engine) throw new Error("The engine for this match has not loaded. Reload the page."); return engine; };
  const reviewEngine = () => fetched(options.reviews?.()), rosterReviewEngine = () => fetched(options.rosterReviews?.());
  const readerOf = (match: unknown): ReviewReader => (isRosterReviewMatch(match) ? rosterReviewEngine() : reviewEngine());
  const tournamentGameplay = options.tournamentModel ? registeredModel(options.tournamentModel.modelId, options.tournamentModel.modelHash) : null;
  if (options.tournamentModel && (!tournamentGameplay || !tournamentGameplay.gameplay || tournamentGameplay.modelId === "synthetic-alpha-01"))
    throw new Error("TOURNAMENT_MODEL_UNSUPPORTED");
  const { world } = verifyFrozenWorldBytes(worldBytes, manifest);
  const catalog: Catalog = {
    teams: world.teams.map((t) => {
      const players = t.squadIds.map(
        (id) => world.players.find((p) => p.playerId === id)!,
      );
      const eleven = suggestedEleven(players, "T20");
      const newer = suggestedElevenT2005(players, world.packId);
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
        ...(newer.playerIds.join() !== eleven.playerIds.join() ? { suggestedT2005: { teamId: t.teamId, ...newer } } : {}),
      };
    }),
    grounds: world.grounds.map((g) => ({ id: g.groundId, name: g.name, seamBp: g.pitchPrior.seamBp, turnBp: g.pitchPrior.turnBp })),
  };
  let session: T20Session | null = null;
  let rosterPack: StagedRosterPack | null = null;
  let careerFixture: Extract<Request, { type: "START" }>["careerFixture"] | null = null;
  let displayWorld = world;
  function setWorldCopy(copy: NewGameWorldCopy | null) {
    if (rosterPack && copy) {
      const validatedCopy = validateNewGameWorldCopy(copy, world).world;
      const teamNames = new Map(validatedCopy.teams.map((t) => [t.teamId, t.name]));
      const groundNames = new Map(validatedCopy.grounds.map((g) => [g.groundId, g.name]));
      const playerNames = new Map(validatedCopy.players.map((p) => [p.playerId, p.name]));
      displayWorld = {
        ...rosterPack.world,
        teams: rosterPack.world.teams.map((t) => {
          const ov = teamNames.get(t.teamId);
          return ov ? { ...t, name: ov } : t;
        }),
        grounds: rosterPack.world.grounds.map((g) => {
          const ov = groundNames.get(g.groundId);
          return ov ? { ...g, name: ov } : g;
        }),
        players: rosterPack.world.players.map((p) => {
          const ov = playerNames.get(p.playerId);
          return ov ? { ...p, name: ov } : p;
        }),
      };
      return;
    }
    displayWorld = rosterPack?.world ?? (copy ? validateNewGameWorldCopy(copy, world).world : world);
  }
  function bindCareerFixture(fixture: typeof careerFixture) {
    const copy = careerLaunchWorldCopy(fixture);
    setWorldCopy(copy);
    careerFixture = fixture;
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
  let cachedAssistantSession: T20Session | null = null;
  let cachedHidden: string | null = null;
  let cachedAssistantRevision = -1;
  let cachedDisplayWorld: typeof displayWorld | null = null;
  let cachedAssistant: InMatchTacticalAssistantView | null = null;
  let cachedFieldPresentation: LiveFieldPresentation | null = null;
  let cachedMatchAward: MatchAwardRecord | null = null;
  let cachedAnalysis: { session: T20Session; world: typeof displayWorld; value: PostMatchAnalysisV2 | null } | null = null;
  /** LC_POST_MATCH_ANALYSIS_V2: read-only, from the completed session's own record. Never fails the view. */
  function postMatchAnalysis(s: T20Session, events: T20Session["events"], scorecard: ReturnType<typeof projectT20Scorecard>, names: Record<string, string>): PostMatchAnalysisV2 | null {
    if (cachedAnalysis?.session === s && cachedAnalysis.world === displayWorld) return cachedAnalysis.value;
    let value: PostMatchAnalysisV2 | null = null;
    try {
      const suggestedXi: Record<string, string[]> = {};
      for (const t of s.setup.teams) {
        const squad = displayWorld.teams.find((team) => team.teamId === t.teamId)?.squadIds ?? [];
        const players = squad.map((id) => displayWorld.players.find((p) => p.playerId === id));
        // Compare only when the whole squad and the whole eleven are known; otherwise say there is nothing to compare.
        if (players.length > 0 && players.every((p) => p !== undefined) && t.playerIds.every((id) => squad.includes(id))) {
          try { const known = players as NonNullable<(typeof players)[number]>[]; suggestedXi[t.teamId] = (isBallChoiceMatch(s) ? suggestedElevenT2005(known, displayWorld.packId) : suggestedEleven(known, "T20")).playerIds; } catch { /* no keeper: nothing to compare */ }
        }
      }
      value = projectPostMatchAnalysisV2({
        events,
        commands: s.commands,
        scorecard,
        teams: s.setup.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds] })),
        suggestedXi,
        names,
        teamNames: Object.fromEntries(s.setup.teams.map((t) => [t.teamId, displayWorld.teams.find((team) => team.teamId === t.teamId)?.name ?? t.teamId])),
        // The match's own record: the model and rules pinned in its setup. The captain version is not recorded.
        recordedVersions: { model: s.setup.versions.model, modelHash: s.setup.versions.modelHash, rules: s.setup.versions.rules },
        ...(isBallChoiceMatch(s) ? { bowlingStyles: bowlingStylesOf(s) } : {}),
        buildCaptain: { captain: T20_TACTICAL_CAPTAIN_ID, battingPolicy: T20_BATTING_POLICY_V3_ID },
      });
    } catch {
      value = null;
    }
    cachedAnalysis = { session: s, world: displayWorld, value };
    return value;
  }
  let cachedCommentary: CommentaryEntry[] = [];
  let cachedAudioCues: AudioCue[] = [];
  function view(): View | null {
    if (!session) return null;
    // ADR 053: everything below reads a match with reviews as the match that was played. Its reviews come from `reviewsView`.
    const live = session, umpired = isReviewMatch(live) ? live : null, waiting = waitingAppeal(live), s = umpired ? playedMatch<T20Session>(live, readerOf(live)) : live,
      c = s.core,
      l = c.innings[c.activeInningsIndex],
      i = l?.innings;
    // ADR 052: the ledger always says 120 balls; the page shows how many the innings really has.
    const innings = c.innings.map((x) => ({ ...x, innings: { ...x.innings, allocatedBalls: t20BallLimit(s, x.innings.index) } }));
    const hidden = options.computerTeamId?.(s) ?? null, shown = shownPlans(s, hidden);
    const duel = duelViewOf(s, hidden);
    // The captain whose advice the page shows: V6 as always, and V9 where only it knows the match.
    const adviser = isBallChoiceMatch(s) ? { version: "V9" } as const : undefined;
    // It checks that no entry is missing, so it is given every entry; it reads the balls and passes over the rest.
    analyticsCache.update(live.events);
    const scorecard = c.phase === "COMPLETE" ? projectT20Scorecard(s) : null;
    const shownNames = options.shownNames?.(String(s.setup.gameId));
    const names: Record<string, string> = Object.fromEntries(
      s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, shownNames?.[p.playerId] ?? displayWorld.players.find(player => player.playerId === p.playerId)?.name ?? p.name])),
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
                : l!.bowling[p.playerId]!.legalBalls >= 24
                  ? "Four-over limit reached"
                  : "";
      const { power, rotation, defence } = p.skills.T20;
      return { id: p.playerId, name: names[p.playerId] ?? p.name, reason,
        ...(c.phase === "AWAITING_BATTER" ? { batting: { power, rotation, defence } } : {}) };
    });
    if (c.phase === "AWAITING_BOWLER" && l && i) {
      // Refuse a bowler whose over would leave the rest of the innings impossible to bowl (five-bowler sides).
      const xi = s.setup.teams.find((t) => t.teamId === decisionTeamId)?.xi ?? [];
      const stranding = strandingReasons(
        xi.map((p) => ({ id: p.playerId, eligible: p.playerId !== l.keeperId && p.bowlingStyle !== null, legalBalls: l.bowling[p.playerId]?.legalBalls ?? 0 })),
        Math.ceil((t20BallLimit(s, i.index) - i.legalBalls) / 6),
        24,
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
        validateT20Field(c.fieldSlots, l.outfieldIds, p.batHand, i!.legalBalls);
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
    // LC_PLAYER_IDENTITY_V1: each player's style from the ratings this match uses. Presentation only.
    const playingStyles = Object.fromEntries(
      s.setup.teams.flatMap((team) =>
        team.xi.map((player) => {
          const style = playingStyle({ playerId: player.playerId, role: team.keeperId === player.playerId ? "KEEPER" : player.role, bowlingStyle: player.bowlingStyle, skills: player.skills.T20! });
          const batting = style.primary.discipline !== "BATTING" && style.secondary?.discipline === "BATTING" ? style.secondary : style.primary;
          const bowling = player.bowlingStyle ? bowlingStyleOf(player.bowlingStyle, player.skills.T20!) : style.primary;
          return [player.playerId, { batting, bowling }];
        }),
      ),
    );
    const groundDisplayName =
      displayWorld.grounds.find((ground) => ground.groundId === s.setup.ground.groundId)?.name ??
      s.setup.ground.name;
    if (
      cachedAssistantSession !== s ||
      cachedAssistantRevision !== s.revision ||
      cachedHidden !== hidden ||
      cachedDisplayWorld !== displayWorld
    ) {
      const teamNames = Object.fromEntries(
        s.setup.teams.map((t) => [t.teamId, tn(t.teamId)]),
      );
      // ADR 053: each appeal that is over has a line of its own, just before its ball.
      const engine = umpired && readerOf(umpired), told = new Map(umpired ? reviewsView(umpired, engine!).seen.map((x) => [x.sequence, x] as const) : []);
      cachedCommentary = projectMatchCommentary({
        format: "T20",
        events: umpired ? [...shown.events, ...umpired.events.filter((e) => told.has(e.sequence))].sort((a, b) => a.sequence - b.sequence) as typeof shown.events : shown.events,
        ...(engine ? { reviewWords: (sequence: number) => { const x = told.get(sequence)!, side = tn(x.appeal.reviewTeamId); return { ...engine.line(x, (id) => names[id] ?? id, side), reviewTeam: side }; } } : {}),
        playerNames: names,
        teamNames,
        teamIds: [s.setup.teams[0].teamId, s.setup.teams[1].teamId],
        groundName: groundDisplayName,
        presentationKey: `lcxxvi-commentary:T20:${s.setup.matchId}`,
        ...(isBallChoiceMatch(s) ? { ballChoiceStyles: bowlingStylesOf(s) } : {}),
        momentWords,
      }).entries;
      cachedAudioCues = projectMatchAudioCues({
        format: "T20",
        matchId: s.setup.matchId,
        commentaryEntries: cachedCommentary,
        events: shown.events,
      }).cues;
      cachedAssistant = projectInMatchTacticalAssistant({
        format: "T20",
        phase: c.phase,
        innings,
        activeIndex: c.activeInningsIndex,
        events: shown.events,
        names,
        hands,
        pitch: c.pitch,
        fatigueBpByPlayerId: shown.fatigueBp,
        activeBattingPlans: shown.battingPlans,
        activeBowlingPlan: shown.bowlingPlan,
        activeFieldSlots: c.fieldSlots,
        outfieldIds: l?.outfieldIds ?? [],
        bowlerVariationsByPlayerId: Object.fromEntries(
          s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.variations])),
        ),
        ...(isBallChoiceMatch(s) ? { ballChoice: {
          bowlingStyles: bowlingStylesOf(s),
          plansHeldBack: c.phase === "COMPLETE" ? [] : s.setup.teams.find((t) => t.teamId === hidden)?.playerIds ?? [],
        } } : {}),
      });
      cachedFieldPresentation = projectLiveFieldPresentation({
        format: "T20",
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
      cachedHidden = hidden;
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
      format: "T20",
      modelId: s.setup.versions.model,
      fatigueBp: shown.fatigueBp,
      captainNotes: Object.fromEntries(s.setup.teams.map(t => [t.teamId, observedCaptainChoices(shown.commands[t.teamId]!, t.teamId, names)])),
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
      playingStyles,
      ground: displayWorld.grounds.find(ground => ground.groundId === s.setup.ground.groundId)?.name ?? s.setup.ground.name,
      // Stage 9A (A3): the live pitch and where it started, for the match screen's pitch wear panel. Display only.
      livePitch: { seamBp: c.pitch.seamBp, turnBp: c.pitch.turnBp, wearPoints: c.pitch.wearPoints, startSeamBp: s.setup.ground.pitchPrior.seamBp, startTurnBp: s.setup.ground.pitchPrior.turnBp },
      innings: structuredClone(innings) as View["innings"],
      activeIndex: c.activeInningsIndex,
      candidates: withCards(withRecommendation(c.phase, candidates, () =>
        decisionTeamId ? proposeOpponentT20Command(s, decisionTeamId, undefined, false, false, adviser) : null,
      ), s, "T20", (position) => proposeOpponentT20Command(position, decisionTeamId!, undefined, false, false, adviser)),
      matchup: pickMatchup(s, "T20"),
      studies: onFieldStudies(s, "T20"),
      recommendation: recommendDecisions({
        phase: c.phase,
        decisionTeamId,
        innings: i,
        battingPlans: shown.battingPlans,
        bowlingPlan: shown.bowlingPlan,
        // ADR 051: no advice on the computer side's plans, which would tell the player what it will do. A throw is "no advice".
        propose: (teamId, categories) => {
          if (teamId === hidden && isBallChoiceMatch(s)) throw new Error("NOT_THE_PLAYERS_SIDE");
          return proposeOpponentT20Command(s, teamId, categories, false, false, adviser);
        },
      }),
      bowlingPlan: shown.bowlingPlan,
      battingPlans: shown.battingPlans,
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
      ...(duel ? { duel } : {}),
      fieldPresentation: cachedFieldPresentation,
      matchAward:
        c.phase === "COMPLETE" && scorecard
          ? (cachedMatchAward ??=
              computeMatchAward({
                format: "T20",
                scorecard,
                events: s.events,
                playerNames: names,
                teamNames: Object.fromEntries(displayWorld.teams.map((t) => [t.teamId, t.name])),
              }))
          : null,
      postMatchAnalysis: c.phase === "COMPLETE" && scorecard ? postMatchAnalysis(s, live.events, scorecard, names) : null,
      resultText,
      ...(umpired ? { reviews: reviewsView(umpired, readerOf(umpired)) } : {}),
      eventCount: live.events.length,
      lastEventHash: s.lastEventHash,
    };
  }
  function careerResult(): CareerMatchResult | null {
    if (!careerFixture || careerFixture.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER" || !session || session.core.phase !== "COMPLETE") return null;
    // ADR 054: the scorecard and the tiredness are read from the match as played; the career is given the match itself, reviews and all.
    const match = playedMatch<T20Session>(session, isReviewMatch(session) ? readerOf(session) : null);
    const scorecard = projectT20Scorecard(match);
    const scorecardSha256 = hash(scorecard);
    const conditionDelta = conditionDeltaFromCompletedT20Session({
      seasonId: careerFixture.seasonId,
      fixtureId: careerFixture.fixtureId,
      matchId: careerFixture.matchId,
      matchDayDate: careerFixture.matchDayDate,
      session: match,
    });
    const sourceCompletionSha256 = hash({
      source: "USER_MATCH",
      seasonId: careerFixture.seasonId,
      fixtureId: careerFixture.fixtureId,
      matchId: careerFixture.matchId,
      scorecardSha256,
      finalEventHash: session.lastEventHash,
    });
    return {
      resultVersion: "LC_CAREER_USER_MATCH_RESULT_V1",
      seasonId: careerFixture.seasonId,
      scheduleSha256: careerFixture.scheduleSha256,
      fixtureId: careerFixture.fixtureId,
      matchId: careerFixture.matchId,
      fixtureOrdinal: careerFixture.fixtureOrdinal,
      roundNumber: careerFixture.roundNumber,
      matchDayDate: careerFixture.matchDayDate,
      homeTeamId: careerFixture.homeTeamId,
      awayTeamId: careerFixture.awayTeamId,
      selectedTeams: [structuredClone(careerFixture.selections[0]), structuredClone(careerFixture.selections[1])],
      scorecard,
      scorecardSha256,
      finalEventHash: session.lastEventHash,
      sourceCompletionSha256,
      conditionDelta,
      completedSession: structuredClone(session),
    };
  }

  function verify(): Verification {
    if (!session || session.core.phase !== "COMPLETE")
      throw new Error(
        "Complete the match before verifying its final scorecard.",
      );
    const umpired = isReviewMatch(session) ? session as T20SessionV6 : null;
    const replay = umpired && rosterPack ? rosterReviewEngine().replay(umpired, rosterPack) as unknown as T20Session : umpired ? reviewEngine().replay(umpired.setup, umpired.events, reviewEngine().chain(umpired)) as unknown as T20Session : rosterPack
      ? replayRosterT20Session(session as unknown as RosterT20Session, rosterPack)
      : replayT20Events(session.setup, session.events, eventChainManifest(session));
    const score = projectT20Scorecard(session);
    if (hash(projectT20Scorecard(replay)) !== hash(score))
      throw new Error("Replay scorecard mismatch.");
    // Opening a V6 match plays all its commands again and compares every byte.
    if (umpired && rosterPack) rosterReviewEngine().rehydrate(umpired, rosterPack);
    else if (umpired) reviewEngine().rehydrate(umpired, worldBytes, manifest);
    else if (!rosterPack) resimulateT20Commands(session);
    return {
      revision: session.revision,
      eventsSha256: hash(session.events),
      scorecardSha256: hash(score),
      eventCount: session.events.length,
      replay: true,
      resimulation: true,
      humanRequests: audit.filter(a => a.origin === "HUMAN").length,
      systemAutopilotRequests: audit.filter(a => a.origin === "AI").length,
    };
  }
  function execute(request: Extract<Request, { type: "COMMAND" }>) {
    if (!session) throw new Error("Start a match first.");
    const cmd = request.command;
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
    const expectedActor = cmd.kind === "ADVANCE" ? "SYSTEM" : `USER:${teamId}`;
    // The program itself may only say no to a review, for the player's side, when several overs are played at once (ADR 053).
    const skipped = cmd.kind === "REVIEW_DECISION" && cmd.actorId === "SYSTEM" && !cmd.payload.review && request.origin === "HUMAN";
    if (!skipped && cmd.actorId !== (request.origin === "AI" ? (cmd.kind === "ADVANCE" ? "SYSTEM" : `AI:${teamId}`) : expectedActor))
      throw new Error(
        "Only human-owned or explicitly delegated AI-owned commands may change the team decision.",
      );
    session = isReviewMatch(session) ? readerOf(session).execute(session, cmd).session as unknown as T20Session
      : rosterPack ? executeRosterT20Command(session as unknown as RosterT20Session, cmd).session as unknown as T20Session
      : executeT20Command(session, cmd).session;
    audit.push({
      requestId: request.requestId,
      origin: request.origin,
      commandKind: cmd.kind,
      engineActorId: cmd.actorId,
    });
  }
  function restore(raw: unknown, rawRosterPack: StagedRosterPack | null = null): void {
    rosterPack = rawRosterPack;
    if (isRosterReviewMatch(raw) !== Boolean(rosterPack) && isReviewMatch(raw)) throw new Error("The saved match and its players do not belong together.");
    session = rosterPack && isReviewMatch(raw) ? rosterReviewEngine().rehydrate(raw, rosterPack) as unknown as T20Session
      : isReviewMatch(raw) ? reviewEngine().rehydrate(raw, worldBytes, manifest) as unknown as T20Session : rosterPack ? rehydrateRosterT20Session(raw, rosterPack) as unknown as T20Session : rehydrateT20Session(raw, worldBytes, manifest);
    bindCareerFixture(null);
    seen.clear();
    audit.splice(
      0,
      audit.length,
      ...session.commands.map((cmd) => ({
        requestId: cmd.commandId,
        origin: cmd.actorId.startsWith("AI:") ? "AI" as const : "HUMAN" as const,
        commandKind: cmd.kind,
        engineActorId: cmd.actorId,
      })),
    );
  }
  /** The live session without a copy, for read-only callers (the worker's advance loop). Never mutate it. */
  function peek(): Readonly<T20Session> | null {
    return session;
  }
  /** The live session for what reads a T20 match: the same one, but a match with reviews comes without them (ADR 053). */
  function played(): Readonly<T20Session> | null {
    return session && playedMatch(session, isReviewMatch(session) ? readerOf(session) : null);
  }
  function snapshot(): T20Session | null {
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
      careerResult: careerResult(),
      ...(careerFixture?.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER" && session?.core.phase === "COMPLETE" ? { rosterCareerSession: structuredClone(session) } : {}),
    };
  }
  return {
    restore,
    setWorldCopy,
    snapshot,
    peek,
    played,
    /** The career launch this controller is currently bound to, if any. */
    boundFixture: () => careerFixture,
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
        if (request.type === "BOOT" && request.careerFixture) {
          if (session && (session.setup.gameId !== request.careerFixture.matchGameId || session.setup.matchId !== request.careerFixture.matchId))
            throw new Error("Recovered match does not match the scheduled career fixture.");
          bindCareerFixture(request.careerFixture);
        }
        if (
          request.type !== "BOOT" &&
          request.expectedRevision !== (session?.revision ?? 0)
        )
          throw new Error(
            "Stale revision. Review the current decision and try again.",
          );
        if (request.type === "START") {
          if (request.format !== "T20")
            throw new Error("T20 controller received a non-T20 start.");
          if (session) throw new Error("A match is already in progress.");
          if (request.careerFixture && request.worldCopy) throw new Error("A career match cannot replace its world copy.");
          const careerRosterFixture = careerLaunchRosterPack(request.careerFixture) ? request.careerFixture! : null;
          // Rollout step 2: the `model` field is for standalone T20 exhibitions only. A career fixture names its model in
          // its own launch (V5, a gameplay-model career season; ADR 037). Rollout step 5, slice 3 (ADR 040): a standalone
          // imported-roster T20 exhibition may name it too, and is then an LC_T20_ROSTER_SETUP_V3 match on that model.
          if (request.model && request.careerFixture)
            throw new Error("The calibrated match engine is for standalone T20 exhibitions only.");
          // ADR 045: the one-day model is the one-day controller's; a T20 start never names it.
          if (request.model && request.model !== GAMEPLAY_T20_MODEL_ID && request.model !== EXHIBITION_T20_MODEL_ID && request.model !== CALIBRATED_T20_05_MODEL_ID)
            throw new Error("A T20 match cannot use the one-day match engine.");
          // ADR 048 and 051: calibrated-t20-04 and calibrated-t20-05 are for new standalone T20 exhibitions with the world's clubs only; an imported
          // roster keeps calibrated-t20-03 (LC_T20_ROSTER_SETUP_V3).
          if ((request.model === EXHIBITION_T20_MODEL_ID || request.model === CALIBRATED_T20_05_MODEL_ID) && request.rosterPack)
            throw new Error("An imported-roster match keeps the calibrated 2026 version 3 engine.");
          if (tournamentGameplay && (request.careerFixture || request.model || request.worldCopy))
            throw new Error("A tournament fixture names its model through its run only.");
          const careerModel = careerLaunchGameplayModel(request.careerFixture);
          const rosterExhibitionModel = request.model && request.rosterPack ? { modelId: MODEL_REGISTRY[request.model].modelId, modelHash: MODEL_REGISTRY[request.model].modelHash } : null;
          const tournamentRosterModel = tournamentGameplay ? { modelId: tournamentGameplay.modelId, modelHash: tournamentGameplay.modelHash } : null;
          if (request.rosterPack && (request.worldCopy || (request.careerFixture && !careerRosterFixture))) {
            throw new Error("An imported roster cannot replace a career or edited world.");
          }
          if (careerRosterFixture && JSON.stringify(request.rosterPack) !== JSON.stringify(careerLaunchRosterPack(careerRosterFixture))) {
            throw new Error("Career roster binding mismatch.");
          }
          rosterPack = request.rosterPack ?? null;
          bindCareerFixture(request.careerFixture ?? null);
          if (!request.careerFixture) setWorldCopy(request.worldCopy ?? null);
          if (careerFixture) {
            if (careerFixture.matchId !== request.careerFixture?.matchId || careerFixture.groundId !== request.groundId)
              throw new Error("Career fixture binding mismatch.");
            if (careerFixture.homeTeamId !== request.selections[0].teamId || careerFixture.awayTeamId !== request.selections[1].teamId)
              throw new Error("Career fixture team order mismatch.");
            if (JSON.stringify(careerFixture.selections) !== JSON.stringify(request.selections))
              throw new Error("Career fixture XI snapshot mismatch.");
          }
          const identity = careerFixture
            ? { gameId: careerFixture.matchGameId, matchId: careerFixture.matchId }
            : privateIdentity();
          if (rosterPack) {
            // A gameplay-model career fixture (launch V5) is an LC_T20_ROSTER_SETUP_V3 match on its season's model; the
            // roster engine checks the model against the registry. Everything else is the V2 synthetic-alpha-01 match.
            const asked = { ...identity, seed: careerFixture ? careerFixture.matchSeed : privateSeed(), format: "T20" as const, selection: { groundId: request.groundId, teams: request.selections } };
            const cmd: T20Command = { kind: "CONFIRM_TEAMS", payload: {}, actorId: "SYSTEM", commandId: id, expectedRevision: 0 };
            // ADR 054: launch V8 is a match with umpires, reviews and the moment its career drew for it.
            const umpired = careerFixture?.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V8_TIERED_REVIEWS" ? careerFixture : null;
            if (umpired && !registeredModel(umpired.modelId, umpired.modelHash)) throw new Error("Worker build identity mismatch.");
            session = umpired
              ? rosterReviewEngine().execute(rosterReviewEngine().create(rosterPack, { ...asked, modelId: umpired.modelId, moment: umpired.moment }), cmd).session as unknown as T20Session
              : executeRosterT20Command(createRosterT20Session(rosterPack, asked, careerModel ?? tournamentRosterModel ?? rosterExhibitionModel), cmd).session as unknown as T20Session;
            bindCareerFixture(request.careerFixture ?? null);
            if (!request.careerFixture) displayWorld = rosterPack.world;
            audit.push({ requestId: id, origin: "HUMAN", commandKind: "CONFIRM_TEAMS", engineActorId: "SYSTEM" });
          } else {
          // V1 names synthetic-alpha-01, as before. V2 names the registered gameplay model the request asked for.
          const gameplay = request.model ? MODEL_REGISTRY[request.model] : tournamentGameplay;
          // ADR 048: calibrated-t20-04 (not a `gameplay` model) only when the request named it for a new exhibition.
          const exhibition = !!gameplay && !!request.model && isT20ExhibitionModel(gameplay);
          // ADR 051 and 052: and calibrated-t20-05 the same way, through V5.
          const ballChoice = !!request.model && isT20BallChoiceModel(gameplay);
          if (gameplay && (!(gameplay.gameplay || exhibition || ballChoice) || registeredModel(gameplay.modelId, gameplay.modelHash) !== gameplay))
            throw new Error("Worker build identity mismatch.");
          // ADR 053: and with umpires who can be wrong, through V6.
          const umpires = ballChoice && options.reviews ? reviewEngine() : null;
          const setupRequest = {
              setupVersion: umpires ? "LC_T20_SETUP_V6" : ballChoice ? "LC_T20_SETUP_V5" : exhibition ? "LC_T20_SETUP_V3" : gameplay ? "LC_T20_SETUP_V2" : "LC_T20_SETUP_V1",
              setup: {
                schemaVersion: "1.0.0",
                ...identity,
                format: "T20",
                worldPackId: FROZEN_WORLD_PINS.worldPackId,
                rulesId: "LC_T20_01",
                modelId: gameplay ? gameplay.modelId : "synthetic-alpha-01",
                randomId: "SHA256_COUNTER_V1",
                seed: careerFixture ? careerFixture.matchSeed : privateSeed(),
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
              worldCanonicalSha256: PINS.worldHash,
              rulesHash: PINS.rulesHash,
              modelHash: gameplay ? gameplay.modelHash : MODEL_PACK_SHA256,
              stagePackHash: DELIVERY_STAGE_PACK_SHA256,
              selectedTeams: request.selections,
              // ADR 052: which unusual moment, when and with what consequence, fixed by the match's own name before the first ball.
              ...(ballChoice ? { moment: singleMatchMoment({ matchId: identity.matchId, format: "T20", ground: request.groundId, teams: request.selections.map((t) => ({ id: t.teamId })) }, request.guided ? "GUIDED_FIRST_MATCH" : null) } : {}),
              ...(umpires ? { umpires: umpires.umpiresFor(identity.matchId) } : {}),
            };
          const draft = umpires ? umpires.create(umpires.validate(setupRequest, worldBytes, manifest)) as unknown as T20Session : createT20Session(validateT20MatchSetup(setupRequest, worldBytes, manifest));
          // The build identity, with the model hash the request named in place of synthetic-alpha-01's for V2.
          const expected = gameplay ? { ...PINS, ...(ballChoice ? { engine: umpires ? "LC_T20_MATCH_V6" : "LC_T20_MATCH_V5" } : {}), modelHash: gameplay.modelHash } : PINS;
          for (const [key, value] of Object.entries(expected))
            if (
              draft.executionManifest[
                key as keyof typeof draft.executionManifest
              ] !== value
            )
              throw new Error("Worker build identity mismatch.");
          const cmd: T20Command = {
            kind: "CONFIRM_TEAMS",
            payload: {},
            actorId: "SYSTEM",
            commandId: id,
            expectedRevision: 0,
          };
          session = umpires ? umpires.execute(draft as unknown as T20SessionV6, cmd).session as unknown as T20Session : executeT20Command(draft, cmd).session;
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
      const response: Response = {
        version: UI_VERSION,
        requestId: id,
        revision: session?.revision ?? 0,
        pins: PINS,
        catalog: session ? null : structuredClone(catalog),
        view: view(),
        error,
        verification,
        careerResult: careerResult(),
        ...(careerFixture?.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER" && session?.core.phase === "COMPLETE" ? { rosterCareerSession: structuredClone(session) } : {}),
      };
      if (request && !error)
        seen.remember(id, JSON.stringify(request), response);
      return response;
    },
  };
}

const bowlingStylesOf = (s: Pick<T20Session, "setup">) => Object.fromEntries(s.setup.teams.flatMap((t) => t.xi.map((p) => [p.playerId, p.bowlingStyle])));

export function observedCaptainChoices(
  commands: readonly T20Command[],
  teamId: string,
  names: Record<string, string>,
) {
  const calls = commands.filter((c) => c.actorId === `AI:${teamId}`);
  // A plan set since the last ball is not something anyone has seen yet.
  const bowled = commands.slice(0, commands.map((c) => c.kind).lastIndexOf("ADVANCE") + 1);
  const plans = bowled.filter((c) => c.actorId === `AI:${teamId}` && c.kind === "SET_BOWLING_PLAN").slice(-5);
  const yorkers = plans.filter((c) => "length" in c.payload && c.payload.length === "YORKER" && (c.payload.variationId === undefined || standingOrderOf(c.payload.variationId) === null)).length;
  if (yorkers >= 2)
    return `Called for yorkers in ${yorkers} of the last ${plans.length} bowling plan changes.`;
  const spells = calls.filter((c) => c.kind === "SET_BOWLER").slice(-6);
  const latest = spells.at(-1)?.payload.bowlerId;
  const count = spells.filter((c) => c.payload.bowlerId === latest).length;
  return latest && count >= 2
    ? `Picked ${names[latest]} for ${count} of the last ${spells.length} overs assigned.`
    : "";
}
