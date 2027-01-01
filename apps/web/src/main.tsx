import { CloseFinish, boundaryCount, requiredRate, isCloseFinish, passageReport, type Passage } from "./match/CloseFinish.js";
import { bowlingPlanFields } from "./match/bowling-plan.js";
import React, { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { LEFT_TO_TITLE_EVENT, registerOpenMatch, setLeaveNotice, type OpenMatch } from "./break-glass.js";
import { LeaveToTitle } from "./LeaveToTitle.js";
import { ResetGameData } from "./ResetGameData.js";
import { runPendingReset } from "./reset-game-data.js";
import { type MatchAwardCandidate } from "@lcxxvi/contracts";
import { AnalyticsPanel } from "./match/AnalyticsPanel.js";
import { readCommentaryStyle, writeCommentaryStyle, type CommentaryStyle } from "./match/commentary-style.js";
import { voicesWanted, watchVoices } from "./match/voices-setting.js";
import { DeliveryInspector } from "./match/DeliveryInspector.js";
import { takeLaunchPort } from "./match/launch-port.js";
import { TIERED_SCOUTED_KEY } from "./match/scouted-inspection.js";
import { StandingOrdersPanel } from "./match/StandingOrdersPanel.js";
import type { BallDirectives } from "./match/directive-runtime.js";
import { DELIVERY_INSPECTOR_VERSION, type DeliveryInspection } from "@lcxxvi/simulation/inspector";
import { HIDDEN_PLAN, hiddenPlans, type HiddenPlans } from "./match/other-side-plans.js";
import { OPPOSITION_CAPTAIN_NOTE, mayIssuePlanCommand, ownSideControls } from "./match/side-control.js";
import { projectPreMatchBriefing } from "@lcxxvi/projections";
import { matchSituation, oppositionWatch, pitchVerdict, t20ChaseWinChance, t20WinChanceTableFor } from "@lcxxvi/projections";
import type { GroundSpots as GroundSpotsView, PlayerSpot as PlayerSpotView } from "./match/PlayerSpots.js";
import type { CommentaryPanel as CommentaryPanelView, CommentatorVoices as CommentatorVoicesView, GroundTalk as GroundTalkView } from "./match/CommentaryPanel.js";
import { MatchStyleChip } from "./match/MatchStyleChip.js";
import { notedRecentScores, type RecentSource } from "./match/recent-scores.js";
import { careerIntroFor, requestInspectPlayer } from "./match/career-intro-handoff.js";
import {
  InMatchTacticalAssistantPanel,
  PreMatchBriefingPanel,
} from "./match/TacticalBriefingPanels.js";
import {
  LiveFieldPanel,
  type CommittedSequenceWindow,
} from "./match/LiveFieldPanel.js";
import { DuelCard } from "./match/DuelCard.js";
import { AudioCaption, AudioControlsPanel } from "./match/AudioControlsPanel.js";
import { MatchTabList, MatchTabPanel, Keyed, useNarrowMatch, type MatchTab } from "./match/MatchTabs.js";
import { LastSix, PickList, PlanButtons } from "./match/ControlBar.js";
import { planChoices, type PlanChoice } from "./match/plan-choices.js";
import { readMatchKeys, useMatchKeys, writeMatchKeys } from "./match/match-keys.js";
import { matchAnnouncement } from "./match/ball-announcement.js";
import {
  AUDIO_PREFERENCES_STORAGE_KEY,
  CricketAudioManager,
  loadStoredAudioPreferences,
  saveStoredAudioPreferences,
  type AudioManagerSnapshot,
} from "./match/audio-manager.js";
import { ScorecardExport } from "./match/ScorecardExport.js";
import { createRoot } from "react-dom/client";
import {
  PINS,
  UI_VERSION,
  ADVANCE_WITH_CAPTAINS_VERSION,
  careerLaunchRosterPack,
  type Action,
  type Catalog,
  type Selection,
  type View,
  type DirectivesView,
  type Request,
  type Response,
  type Verification,
  type PersistenceView,
  type AnalyticsProgress,
  type ScenarioStatus,
  type SuperOverView,
  careerLaunchRoute,
} from "./match/protocol.js";
import { SuperOverPanel } from "./match/SuperOverPanel.js";
import { ScenariosApp, SCENARIO_LAUNCH_KEY } from "./scenario/ScenariosApp.js";
import { readPlayerTeam, TOURNAMENT_LAUNCH_KEY, type TournamentLaunch } from "./tournament/launch.js";
import { tournamentComputerTeam } from "./tournament/tournament-binding.js";
import { MatchUp } from "./world/ClubArt.js";
import { TeamCrest } from "./world/TeamCrest.js";
import "./styles.css";
import "./pavilion.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./floodlit.css";
import "./data-table.css";
import { ART_WASH, groundArtBackground } from "./world/ground-art.js";
import { PlayerPortrait } from "./world/PlayerPortrait.js";
import { setRedheads } from "./world/player-visuals.js";
import { BroadcastStage, stageShows } from "./match/BroadcastStage.js";
import { MatchMomentBanner, type ShownMoment } from "./match/MatchMomentBanner.js";
import { MatchCanvas } from "./match/MatchCanvas.js";
import { useDuelParts } from "./match/duel-loader.js";
import type { CallStep } from "./match/ball-choice.js";
import { MatchStadium } from "./stadium/MatchStadium.js";
import type { Interruptions } from "./stadium/StadiumView.js";
import { stadiumCamera } from "./stadium/camera.js";
import { StillGround } from "./stadium/StillGround.js";
import { STADIUM_CALL_MS, STADIUM_LEAD_MS, useGraphicsQuality } from "./stadium/quality.js";
import { readReducedMotionSetting } from "./motion-setting.js";
import { noteWorkerReply } from "./match/match-canvas-metrics.js";
import { momentStingMode } from "./match/moment-sound.js";
import { continuesFrom, momentBaseline, readMomentsPreference, settleMoment, writeMomentsPreference, type MomentBaseline, type MomentsPreference } from "./match/match-moments.js";
import { batterStatusText } from "./match/dismissal-text.js";
import { playerOfTheMatch, resultFacts, topPerformances, turningPointLines } from "./match/result-card.js";
import { advanceEffectText, bowlerCardLabel } from "./match/broadcast-labels.js";
import { GuidedCoach } from "./match/GuidedCoach.js";
import { ambienceProfile, readAmbienceEnabled, soundFactsBySequence, writeAmbienceEnabled } from "./match/match-sound-design.js";
import { GUIDED_MATCH_KEY, QUICK_MATCH_KEY, TitleScreen } from "./TitleScreen.js";
import { careerWorld, type CareerUserMatchLaunch } from "./career/service.js";
import { PitchInspection } from "./match/PitchInspection.js";
import { WorldEditor } from "./world/WorldEditor.js";
import { PLAYER_EDITOR_ROUTE, WORLD_EDITOR_ROUTE } from "./editor/editor-route.js";
import { offlineUpdateCoordinator } from "./offline-update.js";
import { focusScreenHeading, restoreDecisionFocus, screenTitle } from "./route-focus.js";
import {
  delegationForTeam,
  redBallProfileForTeam,
  type AudioPreferences,
  type DelegationJournal,
  type HighlightMotionMode,
  type HighlightPacingMode,
  type NewGameWorldCopy,
  type RedBallTacticalProfile,
  type StagedRosterPack,
  type WorldPack,
  CALIBRATED_T20_05_MODEL_ID,
} from "@lcxxvi/contracts";
import { RED_BALL_PROFILE_DESCRIPTIONS } from "@lcxxvi/ai";
import type { DelegationCategory } from "./match/ai-opponent.js";
import { hasOwnOrder } from "./match/own-order.js";
import { readRoutinePicks, routinePickArmed, routinePickMoment, writeRoutinePicks } from "./match/routine-picks.js";
import { keyMomentBetween, type KeyMomentSnapshot } from "./match/key-moments.js";
import { PostMatchAnalysisPanel } from "./match/PostMatchAnalysisPanel.js";
import { createStagedRosterPack, GAMEPLAY_ODI_MODEL_ID, GAMEPLAY_T20_MODEL_ID } from "@lcxxvi/simulation";
import { matchEngineLabel } from "./match/model-label.js";
import { ABOUT_ROUTE, EngineNote, SupportLink, SupportNotes } from "./about/support.js";
import { AboutPage } from "./about/AboutPage.js";
import { isBowlingCapable, RULE_MANIFESTS, suggestedEleven, SYNTHETIC_ALPHA_PACK } from "@lcxxvi/data";
import { AWARD_NOTICE_TEXT, enumLabel, matchPhaseLabel, plainDisplayText } from "./display-labels.js";
import { LeaveControlElsewhere, ModeMasthead } from "./ModeMasthead.js";
import "./match/one-screen.css";
import "./broadcast.css";
import { takeNewMatchRequest } from "./new-match-request.js";
import { displayNameSwapper, readLeftDisplayNames, readMatchDisplayNames } from "./tiered/display-names.js";
// CP13 (CD-051): the career and rain screens load when first opened instead of with the title screen. They are the
// largest screens the title, exhibition, scenario and tournament routes never draw, and splitting them takes about a
// quarter off the main script (measured in docs/pavilion/creative/CP13_ACCESSIBILITY_PERFORMANCE.md). Their own
// stylesheets (the Clubhouse and the settings grid) load with them; the shared career.css stays in the main sheet,
// at the same place in the cascade, because the scenario and tournament screens import it too.
/** The set-up screen's squad lists, their own chunk: a match already under way never needs them. */
const SetupSquad = lazy(() => import("./match/SetupSquad.js").then((m) => ({ default: m.SetupSquad })));
const CareerApp = lazy(() => import("./career/CareerApp.js").then((m) => ({ default: m.CareerApp })));
const RosterCareerApp = lazy(() => import("./career/RosterCareerApp.js").then((m) => ({ default: m.RosterCareerApp })));
const MatchReplay = lazy((): Promise<{ default: Interruptions }> => import("./match/MatchReplay.js").catch(() => ({ default: () => null })));
/** ADR 053: the television review and the umpires' card, for a match whose umpires can be wrong. Without them the choice is still two plain buttons. */
type ReviewParts = typeof import("./rain/ReviewDesk.js");
const reviewPart = <K extends "MatchReviews" | "ReviewsLeft" | "UmpiresToday", P = Parameters<ReviewParts[K]>[0]>(name: K, none: (props: P) => ReactNode) => lazy((): Promise<{ default: (props: P) => ReactNode }> => import("./rain/ReviewDesk.js").then((m) => ({ default: m[name] as (props: P) => ReactNode }), () => ({ default: none })));
const MatchReviews = reviewPart("MatchReviews", ({ view, aiTeamId, busy, closed, answer }) => view.reviews?.pending && view.reviews.pending.reviewTeamId !== aiTeamId
  ? <p className="review-words">{view.nextDecision}. <button type="button" disabled={busy || closed} onClick={() => answer(true)}>Review</button> <button type="button" disabled={busy || closed} onClick={() => answer(false)}>Accept</button></p> : null);
const ReviewsLeft = reviewPart("ReviewsLeft", () => null), UmpiresToday = reviewPart("UmpiresToday", () => null);
const MomentLine = lazy((): Promise<{ default: (props: { match: string | undefined; line: string | undefined }) => ReactNode }> => import("./scenes/MomentLine.js").catch(() => ({ default: () => null })));
const TournamentsApp = lazy(() => import("./tournament/TournamentsApp.js").then((m) => ({ default: m.TournamentsApp })));
const RainApp = lazy(() => import("./rain/RainApp.js").then((m) => ({ default: m.RainApp })));
type SpotButton = Parameters<typeof PlayerSpotView>[0];
/** The cards of the players in the middle. If they cannot be loaded, the names stay as plain text. */
const PlayerSpot = lazy((): Promise<{ default: (props: SpotButton) => ReactNode }> => import("./match/PlayerSpots.js").then((m) => ({ default: m.PlayerSpot })).catch(() => ({ default: (props: SpotButton) => (props.place === "bar" ? props.children : null) })));
const GroundSpots = lazy((): Promise<{ default: (props: Parameters<typeof GroundSpotsView>[0]) => ReactNode }> => import("./match/PlayerSpots.js").then((m) => ({ default: m.GroundSpots })).catch(() => ({ default: () => null })));
/** Stage 9A (A3): the live pitch wear panel, its own chunk. */
// The commentary panel loads with the first match, so the title screen does not carry it.
const CommentaryPanel = lazy((): Promise<{ default: (props: Parameters<typeof CommentaryPanelView>[0]) => ReactNode }> =>
  import("./match/CommentaryPanel.js").then((m) => ({ default: m.CommentaryPanel })).catch(() => ({ default: () => <p>Commentary could not be loaded. The match carries on without it.</p> })));
const GroundTalk = lazy((): Promise<{ default: (props: Parameters<typeof GroundTalkView>[0]) => ReactNode }> => import("./match/CommentaryPanel.js").then((m) => ({ default: m.GroundTalk })).catch(() => ({ default: () => null })));
const CommentatorVoices = lazy((): Promise<{ default: (props: Parameters<typeof CommentatorVoicesView>[0]) => ReactNode }> => import("./match/CommentaryPanel.js").then((m) => ({ default: m.CommentatorVoices })).catch(() => ({ default: () => null })));
/** A five-day match drawn on time: its record ends without an event for the result, so the commentators are told. */
const drawnOnTime = (view: View) => view.format === "RED_BALL" && view.phase === "COMPLETE" && view.resultText === "Match drawn";
const LivePitch = lazy(() => import("./match/PitchPanels.js").then((m) => ({ default: m.LivePitch })));
// Plan step 5, stage 4A: the three-tier career loads only when its route is opened, so the eight-team career, the title
// screen and the other modes never load the 24-club world, its simulation or its worker.
const PlayerEditorApp = lazy(() => import("./editor/PlayerEditorApp.js").then((m) => ({ default: m.PlayerEditorApp })));
/** Plan step 10, stage 10C: the world editor, its own chunk. */
const WorldEditorApp = lazy(() => import("./editor/WorldEditorApp.js").then((m) => ({ default: m.WorldEditorApp })));
import type { Eleven } from "./greats/greats.js";
const EditSetPicker = lazy(() => import("./editor/EditSetPicker.js"));
const GreatsPicker = lazy((): Promise<Pick<typeof import("./greats/GreatsPicker.js"), "default">> => import("./greats/GreatsPicker.js").catch(() => ({ default: () => <p role="alert">The greats could not be loaded.</p> })));
const TieredCareerApp = lazy(() => import("./tiered/TieredCareerApp.js").then((m) => ({ default: m.TieredCareerApp })));
// Stage 11A: Settings, "Save safety" (back up all saves, restore, the address and persistent storage), in its own chunk.
// If the chunk cannot be loaded, the rest of Settings stays.
const SaveSafety = lazy((): Promise<{ default: () => ReactNode }> => import("./save-safety/SaveSafety.js").catch(() => ({ default: () => "Save safety could not be loaded." })));

type Body = Request extends infer R
  ? R extends Request
    ? Omit<R, "version" | "requestId" | "expectedRevision">
    : never
  : never;
const overs = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
/** Commentary entries rendered by default; a red-ball match records thousands. */
const COMMENTARY_WINDOW = 150;

/** Pavilion B6: the board facts "Next key moment" compares from one ball to the next. */
function keySnapshot(v: View): KeyMomentSnapshot | null {
  const ledger = v.innings[v.activeIndex];
  if (!ledger) return null;
  const inn = ledger.innings;
  return {
    format: v.format, inningsIndex: v.activeIndex, runs: inn.runs, wickets: inn.wickets, legalBalls: inn.legalBalls,
    targetToWin: inn.targetToWin ?? null,
    ballLimit: ledger.innings.allocatedBalls,
    batterRuns: Object.fromEntries(Object.entries(ledger.batting).map(([id, b]) => [id, b.runs])),
  };
}

/**
 * Pavilion B3, extended in CP11 (CD-024): the result card. At full time the decision panel shows who won and how, both
 * scores with crests, the player of the match (the game's existing award) with their portrait, the best batting and
 * bowling of each innings, the turning points the post-match analysis already found, and what to do next. A defeat
 * is explained by its margin and turning points, never judged. Reads the view only.
 */
function ResultMoment({ view, superOverPending, hasOwnExit, onNewMatch, focusTeamId, onContinue, onScorecard }: {
  view: View;
  superOverPending: boolean;
  hasOwnExit: boolean;
  onNewMatch: () => void;
  /** The side the player captained, when there is one; the card then speaks from that side. */
  focusTeamId: string | null;
  /** Career matches: record the result and go back to the career. */
  onContinue: (() => void) | null;
  /** Opens the Scorecard tab. */
  onScorecard: () => void;
}) {
  const teamName = (id: string) => view.teams.find((t) => t.id === id)?.name ?? id;
  const colours = (id: string) => view.teams.find((t) => t.id === id)?.colours ?? [];
  const potm = playerOfTheMatch(view);
  const facts = resultFacts(view, focusTeamId);
  const top = topPerformances(view);
  const turns = turningPointLines(view);
  const tournament = view.matchId?.startsWith("tour-m");
  const outcomeLabel = facts.outcome === "WON" ? "Victory" : facts.outcome === "LOST" ? "Defeat" : facts.outcome === "TIED" ? "Tied" : facts.outcome === "NO_RESULT" ? "No result" : null;
  return (
    <div className="result-moment result-card" data-testid="result-moment" data-outcome={facts.outcome ?? facts.kind}>
      {outcomeLabel && <p className="result-outcome" data-testid="result-outcome">{outcomeLabel} for {teamName(focusTeamId ?? "")}</p>}
      {!facts.winnerTeamId && <MatchUp height={84} clubs={view.teams.map((t) => ({ teamId: t.id, name: t.name, colours: t.colours }))} />}
      <div className="result-top">
        <ul className="result-scores" aria-label="Final scores">
          {view.innings.map((ledger, n) => (
            <li key={n} data-winner={facts.winnerTeamId === ledger.innings.battingTeamId ? "true" : undefined}>
              <strong>{teamName(ledger.innings.battingTeamId)}</strong>{" "}
              <span className="result-score-runs">{ledger.innings.runs}
              {ledger.innings.wickets < 10 ? `/${ledger.innings.wickets}` : " all out"}</span>{" "}
              <span>({overs(ledger.innings.legalBalls)} overs)</span>
            </li>
          ))}
        </ul>
        {facts.winnerTeamId && <TeamCrest teamId={facts.winnerTeamId} name={teamName(facts.winnerTeamId)} colours={colours(facts.winnerTeamId)} size={84} decorative />}
      </div>
      {facts.marginNote && <p className="result-margin" data-testid="result-margin">{facts.marginNote}</p>}
      {potm && (
        <div className="result-award" data-testid="result-player-of-match">
          <PlayerPortrait playerId={potm.playerId} role={activeRole(view, potm.playerId)} kit={activeKit(view, potm.playerId)} club={activeClub(view, potm.playerId)} size={60} />
          <p>
            <span className="result-label">Player of the match</span>{" "}
            <strong>{view.names[potm.playerId] ?? potm.playerId}</strong>
            {potm.teamId ? ` (${teamName(potm.teamId)})` : ""}
            {potm.line ? `. ${potm.line}` : ""}
            <small className="result-rule"> Game award: the game's own points rule, explained in the Report tab.</small>
          </p>
        </div>
      )}
      {(top.batting.length > 0 || top.bowling.length > 0) && (
        <dl className="result-tops" data-testid="result-top-performances">
          {([["Top batting", top.batting], ["Top bowling", top.bowling]] as const).map(([label, list]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {list.map((p) => (
                  <span key={p.playerId}>
                    <TeamCrest teamId={p.teamId} name={teamName(p.teamId)} colours={colours(p.teamId)} size={18} decorative /> {p.text}
                    <span className="sr-only"> ({teamName(p.teamId)})</span>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {turns.length > 0 && (
        <div className="result-turns" data-testid="result-turning-points">
          <span className="result-label">Where it turned</span>
          <ul>{turns.map((text) => <li key={text}>{text}</li>)}</ul>
        </div>
      )}
      {superOverPending && <p className="result-note">The scores are level: a super over decides it, in the Report tab.</p>}
      {onContinue && <p className="result-next">Continue records the result in your career, where the table and your next fixture are waiting.</p>}
      <div className="actions result-actions">
        {onContinue && <button type="button" className="primary" data-testid="result-continue" onClick={onContinue}>Continue to career</button>}
        {/* Career and tournament matches also keep their own "return" control in the banner above. */}
        <button type="button" className={onContinue ? undefined : "primary"} onClick={onScorecard}>Scorecard and match report</button>
        {!hasOwnExit && !tournament && (
          <>
            <button type="button" onClick={onNewMatch}>New match</button>
            <a className="button-link" href="#title">Title screen</a>
          </>
        )}
      </div>
    </div>
  );
}

export function MatchApp({ onInspectCareer, onReturnCareer }: { onInspectCareer?: (roster: boolean) => void; onReturnCareer?: (route: string) => void } = {}) {
  const worker = useRef<Worker | null>(null),
    serial = useRef(0),
    inflight = useRef<string | null>(null),
    currentRevision = useRef(0);
  const advanceBatch = useRef<{ scope: "DECISION" | "INNINGS" | "MATCH" | "KEY"; innings: number; remaining: number; cancel: boolean; from: number | null; last?: KeyMomentSnapshot | null } | null>(null);
  const [keyMoment, setKeyMoment] = useState("");
  // Pavilion B6: an advance that stopped only for the computer captain's own choice carries on once it has chosen.
  const resumeAfterAi = useRef<{ scope: "DECISION" | "INNINGS" | "MATCH" | "KEY"; innings: number; remaining: number; last?: KeyMomentSnapshot | null } | null>(null);
  const [batchState, setBatchState] = useState<"idle" | "running" | "stopping">("idle");
  const [guided, setGuided] = useState(() => { try { return localStorage.getItem(GUIDED_MATCH_KEY) === "1"; } catch { return false; } });
  const [batchProgress, setBatchProgress] = useState<{ from: number; to: number } | null>(null);
  const careerLaunch = useRef<CareerUserMatchLaunch | null>((() => {
    try {
      const raw = sessionStorage.getItem("lcxxvi-career-match-launch");
      return raw ? (JSON.parse(raw) as CareerUserMatchLaunch) : null;
    } catch {
      return null;
    }
  })());
  const careerStartIssued = useRef(false);
  /** The three-tier page handed this match over in this page: true after "Play match", false after a reload. */
  const launchedHere = useRef(false);
  /**
   * Stage 7A (owner item 65): a three-tier fixture's scouted ratings of the other club's eleven, as range text, left by
   * the three-tier career when it launched the match. The match worker removes their true ratings; these show instead.
   */
  const tieredScouted = useRef<Record<string, string>>((() => {
    try {
      const raw = sessionStorage.getItem(TIERED_SCOUTED_KEY);
      const parsed = raw ? (JSON.parse(raw) as { matchGameId?: unknown; ratings?: unknown }) : null;
      return parsed && parsed.matchGameId === careerLaunch.current?.matchGameId && typeof parsed.ratings === "object" && parsed.ratings !== null
        ? (parsed.ratings as Record<string, string>) : {};
    } catch {
      return {};
    }
  })());
  /**
   * The name layer: a three-tier career with the Australian domestic names shows them on the match screen. The match
   * worker plays the fictional names (its roster pack is hashed), so each reply is swapped here before it is shown.
   */
  const displaySwap = useRef<(<T>(value: T) => T) | null>(null);
  /** Brighton's redheads, if this match has them, for as long as its screen is open. */
  const redheads = useRef<readonly string[] | null>(null);
  const showRedheads = (ids: readonly string[] | null) => { redheads.current = ids; setRedheads("match", ids); };
  useEffect(() => { setRedheads("match", redheads.current); return () => setRedheads("match", null); }, []);
  const swapFor = (matchGameId: string | undefined) => {
    const names = readMatchDisplayNames(matchGameId);
    showRedheads(names?.brighton?.redheads.map((r) => r.id) ?? null);
    displaySwap.current = names ? displayNameSwapper(names, new Set(["careerFixture", "pins", "version", "requestId", "diagnosticBytes"])) : null;
  };
  if (displaySwap.current === null && careerLaunch.current) swapFor(careerLaunch.current.matchGameId);
  /** Stage 12: a scenario chosen on the Scenarios screen, started once the worker has booted. */
  const scenarioLaunch = useRef<string | null>((() => {
    try {
      const id = sessionStorage.getItem(SCENARIO_LAUNCH_KEY);
      sessionStorage.removeItem(SCENARIO_LAUNCH_KEY);
      return id;
    } catch {
      return null;
    }
  })());
  const [scenario, setScenario] = useState<ScenarioStatus | null>(null);
  /** The stored tournament fixture the open match belongs to, as the worker reports it, and the side the computer plays. */
  const [tournamentOpponent, setTournamentOpponent] = useState<string | null>(null);
  const [paceOverride, setPaceOverride] = useState<boolean | null>(null);
  const [matchAware, setMatchAware] = useState(() => localStorage.getItem("lcxxvi-captain-challenge") === "match-aware");
  const passage = useRef<Passage | null>(null);
  /** ADR 053: the television review may keep a reply back until it has been told, and whether it is doing so. */
  const reviewHold = useRef<import("./match/MatchReviews.js").HoldReply | null>(null), replyHeld = useRef(false);
  const [finishReport, setFinishReport] = useState("");
  const [playingPassage, setPlayingPassage] = useState(false);
  // Directive 03 (docs/pavilion/UNIFIED_ADVANCE.md): every way of moving the match on is one ADVANCE_WITH_CAPTAINS
  // request, in which the worker asks the computer captain (and any delegated choice) before every ball and after the
  // last. The request in flight, so that "Stop simulation" and a held panel click can stop it before its next ball.
  const advanceInFlight = useRef<{ requestId: string; finishOver: boolean; stampSuffix: string } | null>(null);
  // While the computer side takes its automatic step, the captain's panel stays usable: a click there is held and
  // applied once the step returns, against the view it produces (run 44839086294 lost a plan click that landed on
  // buttons disabled for that step). Only the latest click is kept.
  const aiStepRequest = useRef<string | null>(null);
  const [aiStepping, setAiStepping] = useState(false);
  // Replies received from the worker, and the count whose view has been drawn; they differ only in the moment
  // between a reply arriving and React drawing it.
  const repliesReceived = useRef(0);
  const repliesDrawn = useRef(0);
  const heldPanelClick = useRef<{ kind: "plan"; action: Action; label: string } | { kind: "select"; action: Action } | { kind: "replay" } | null>(null);
  function endPassage(report: string) {
    passage.current = null;
    setPlayingPassage(false);
    setFinishReport(report);
  }
  /** Stage 15: the player's tournament fixture chosen on the Tournaments screen, started once the worker has booted. */
  const tournamentLaunch = useRef<TournamentLaunch | null>((() => {
    try {
      const raw = sessionStorage.getItem(TOURNAMENT_LAUNCH_KEY);
      sessionStorage.removeItem(TOURNAMENT_LAUNCH_KEY);
      return raw ? (JSON.parse(raw) as TournamentLaunch) : null;
    } catch {
      return null;
    }
  })());
  const [superOver, setSuperOver] = useState<SuperOverView | null>(null);
  const recoverIssued = useRef(false);
  /** CP12B: the title screen asked for a new match (Quick match, Guided first match or Custom match); taken at boot. */
  const newMatchAsked = useRef(false);
  /** CP12B: what a new match from the title set aside, so the player is told where it went. */
  const [setAside, setSetAside] = useState<{ kind: "MATCH"; title: string } | { kind: "CAREER" } | null>(null);
  // Ids for requests that never commit. Commands use ui-(10000 + revision + 1) so that a reloaded page, which
  // restarts from the durable revision, cannot reuse a committed id; borrowing from that range would break it.
  const auxSerial = useRef(800_000_000);
  const auxId = () => `ui-${++auxSerial.current}`;
  const abandonRequest = useRef<string | null>(null);
  const [aiTeamId, setAiTeamId] = useState<string | null>(() => {
    const c = careerLaunch.current;
    if (c?.managedTeamId) return c.homeTeamId === c.managedTeamId ? c.awayTeamId : c.homeTeamId;
    return sessionStorage.getItem("lcxxvi-optional-ai-team");
  });
  const lastAiChecked = useRef<Record<string, string>>({});
  const [delegation, setDelegation] = useState<DelegationJournal>({ version: "LC_DELEGATION_JOURNAL_V1", changes: [] });
  const [delegationTeam, setDelegationTeam] = useState("");
  const [catalog, setCatalog] = useState<Catalog | null>(null),
    [view, setView] = useState<View | null>(null);
  const [stagedWorld, setStagedWorld] = useState<NewGameWorldCopy | null>(null);
  const [stagedRoster, setStagedRoster] = useState<StagedRosterPack | null>(null);
  const [editingWorld, setEditingWorld] = useState(false);
  /** Player Editor stage E2a: what the chosen edit set did to this set-up, shown under the choice. */
  const [editSetNote, setEditSetNote] = useState("");
  /** Owner item 182: the staged roster came from a player edit set (its ability edits), not from an imported file. */
  const [editSetRoster, setEditSetRoster] = useState(false);
  /** The batting orders a staged roster comes with (the greats have their own); any other side is offered the usual eleven. */
  const [stagedElevens, setStagedElevens] = useState<Record<string, Eleven>>({});
  const [greatsOpen, setGreatsOpen] = useState(false);
  const [restoreWorldFocus, setRestoreWorldFocus] = useState(false);
  const editWorldButton = useRef<HTMLButtonElement>(null);
  const displayCatalog = useMemo(() => {
    if (stagedRoster) {
      const world = stagedRoster.world;
      const byId = new Map(world.players.map(player => [player.playerId, player]));
      return { teams: world.teams.map(team => {
        const players = team.squadIds.map(id => byId.get(id)!);
        // The shared suggested eleven (P04 stage A), not "keeper, first five bowlers, then squad order".
        const suggested = stagedElevens[team.teamId] ?? suggestedEleven(players, "T20");
        return { id: team.teamId, name: team.name, players: players.map(player => ({ id: player.playerId, name: player.name, role: player.role, style: player.bowlingStyle, canBowl: isBowlingCapable(player) })),
          suggested: { teamId: team.teamId, ...suggested } };
      }), grounds: world.grounds.map(ground => ({ id: ground.groundId, name: ground.name })) };
    }
    if (!catalog || !stagedWorld) return catalog;
    const world = stagedWorld.world;
    const players = new Map(world.players.map(player => [player.playerId, player.name]));
    const teams = new Map(world.teams.map(team => [team.teamId, team.name]));
    const grounds = new Map(world.grounds.map(ground => [ground.groundId, ground.name]));
    return {
      teams: catalog.teams.map(team => ({ ...team, name: teams.get(team.id) ?? team.name, players: team.players.map(player => ({ ...player, name: players.get(player.id) ?? player.name })) })),
      grounds: catalog.grounds.map(ground => ({ ...ground, name: grounds.get(ground.id) ?? ground.name })),
    };
  }, [catalog, stagedWorld, stagedRoster, stagedElevens]);
  const [busy, setBusy] = useState(true),
    [fatal, setFatal] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    offlineUpdateCoordinator.setBusySource("match", busy || batchState !== "idle");
    return () => offlineUpdateCoordinator.setBusySource("match", false);
  }, [busy, batchState]);
  const [verification, setVerification] = useState<Verification | null>(null);
  const rebuildRequest = useRef<string | null>(null);
  const [analyticsRebuild, setAnalyticsRebuild] = useState<{ state: "IDLE" | "RUNNING" | "STOPPING" | "COMPLETE" | "CANCELLED"; applied: number; total: number }>({ state: "IDLE", applied: 0, total: 0 });
  const [diagnosticSeed, setDiagnosticSeed] = useState(false);
  const [diagnosticPreview, setDiagnosticPreview] = useState<import("./match/diagnostic-export.js").DiagnosticPreview | null>(null);
  const [persistence, setPersistence] = useState<PersistenceView | null>(null);
  /** P1 item 2: the delivery inspector's open ball and the worker's answer (null while it works). */
  const [inspector, setInspector] = useState<{ sequence: number; inspection: DeliveryInspection | null; directives?: BallDirectives | null } | null>(null);
  /** P1 item 3: the open match's standing orders (a directive journal), or null when it has none. */
  const [directives, setDirectives] = useState<DirectivesView | null>(null);
  const inspectRequest = useRef<string | null>(null);
  const [scale, setScale] = useState(() => {
      const saved = localStorage.getItem("lcxxvi-match-scale");
      return saved && ["100", "115", "125", "150"].includes(saved) ? saved : "100";
    }),
    [showAllCommentary, setShowAllCommentary] = useState(false),
    [commentary, setCommentary] = useState<"full" | "detailed" | "brief" | "off">(() => {
      const saved = localStorage.getItem("lcxxvi-match-commentary");
      if (saved === "standard") return "full";
      return saved === "full" || saved === "detailed" || saved === "brief" || saved === "off"
        ? saved
        : "full";
    }),
    voices = useSyncExternalStore(watchVoices, voicesWanted),
    [commentaryStyle, setCommentaryStyle] = useState(readCommentaryStyle),
    [density, setDensity] = useState(() => {
      const saved = localStorage.getItem("lcxxvi-match-density");
      return saved && ["comfortable", "compact"].includes(saved) ? saved : "comfortable";
    }),
    [briefingsPref, setBriefingsPref] = useState(() => {
      const saved = localStorage.getItem("lcxxvi-tactical-briefings");
      return saved === "hidden" ? "hidden" : "shown";
    }),
    [highlightPacing, setHighlightPacing] = useState<HighlightPacingMode>(() => {
      const saved = localStorage.getItem("lcxxvi-highlight-pacing");
      return saved === "EVERY_BALL" || saved === "KEY_MOMENT" || saved === "FAST"
        ? saved
        : "KEY_MOMENT";
    }),
    [highlightMotion, setHighlightMotion] = useState<HighlightMotionMode>(() => {
      const saved = localStorage.getItem("lcxxvi-highlight-motion");
      return saved === "REDUCED" ? "REDUCED" : "AUTO";
    }),
    [momentsPref, setMomentsPref] = useState<MomentsPreference>(() => readMomentsPreference()),
    [committedWindow, setCommittedWindow] = useState<CommittedSequenceWindow | null>(null),
    [cancelSignal, setCancelSignal] = useState(0);
  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(() => loadStoredAudioPreferences());
  const audioManagerRef = useRef<CricketAudioManager | null>(null);
  if (!audioManagerRef.current) {
    audioManagerRef.current = new CricketAudioManager(audioPrefs);
  }
  const [audioSnapshot, setAudioSnapshot] = useState<AudioManagerSnapshot>(() =>
    audioManagerRef.current!.getSnapshot(),
  );
  const audioBootSyncRef = useRef(true);
  const windowTokenRef = useRef(0);
  const decisionRef = useRef<HTMLHeadingElement>(null),
    lastPhase = useRef("");
  useEffect(() => {
    localStorage.setItem("lcxxvi-match-scale", scale);
    localStorage.setItem("lcxxvi-match-commentary", commentary);
    localStorage.setItem("lcxxvi-match-density", density);
    localStorage.setItem("lcxxvi-tactical-briefings", briefingsPref);
    localStorage.setItem("lcxxvi-highlight-pacing", highlightPacing);
    localStorage.setItem("lcxxvi-highlight-motion", highlightMotion);
  }, [scale, commentary, density, briefingsPref, highlightPacing, highlightMotion]);
  useEffect(() => writeMomentsPreference(momentsPref), [momentsPref]);
  useEffect(() => writeCommentaryStyle(commentaryStyle), [commentaryStyle]);
  useEffect(() => {
    const manager = audioManagerRef.current;
    if (!manager) return;
    const unsubscribe = manager.subscribe(() => {
      setAudioSnapshot(manager.getSnapshot());
    });
    const onVisibility = () => manager.handleVisibilityChange();
    const onStorage = (event: StorageEvent) => {
      if (event.key === AUDIO_PREFERENCES_STORAGE_KEY) {
        setAudioPrefs(loadStoredAudioPreferences());
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("storage", onStorage);
      manager.dispose();
    };
  }, []);
  useEffect(() => {
    saveStoredAudioPreferences(audioPrefs);
    audioManagerRef.current?.setPreferences(audioPrefs);
  }, [audioPrefs]);
  // P1 item 4: the crowd bed under a live match is played by the audio manager (same mixer as the cues, so it ducks
  // under them, and only after the first click or key press). Its level follows the phase of play; see the effect after
  // the moment batching state below.
  const [ambienceOn, setAmbienceOn] = useState<boolean>(() => readAmbienceEnabled());
  useEffect(() => writeAmbienceEnabled(ambienceOn), [ambienceOn]);
  useEffect(() => {
    const manager = audioManagerRef.current;
    if (!manager || !view?.matchId || !view.audioCues) return;
    if (audioBootSyncRef.current) {
      audioBootSyncRef.current = false;
      manager.seedCommittedHistory(view.matchId, view.audioCues);
      return;
    }
    void manager.processCueQueue({
      matchId: view.matchId,
      cues: view.audioCues,
      soundFacts: soundFactsBySequence(view.fieldPresentation?.recentHighlights),
      ...(highlightPacing === "FAST" ? { fastForwardThreshold: 1 } : {}),
    });
  }, [view?.matchId, view?.audioCues, view?.revision, highlightPacing]);
  function send(body: Body): string | null {
    if (inflight.current || fatal) return null;
    if (body.type !== "PREVIEW_DIAGNOSTIC" && body.type !== "EXPORT_DIAGNOSTIC") setDiagnosticPreview(null);
    if (["BOOT", "LOAD_SAVE", "IMPORT_SAVE"].includes(body.type)) {
      audioBootSyncRef.current = true;
    }
    if (body.type === "START") {
      audioBootSyncRef.current = false;
      audioManagerRef.current?.unlockFromUserGesture();
    }
    if (["BOOT", "START", "LOAD_SAVE", "IMPORT_SAVE", "DELETE_SAVE", "SCENARIO_START"].includes(body.type)) { endPassage(""); setPaceOverride(null); heldPanelClick.current = null; }
    if (["BOOT", "LOAD_SAVE", "IMPORT_SAVE", "DELETE_SAVE", "SCENARIO_START"].includes(body.type)) setSetAside(null);
    if (["BOOT", "START", "LOAD_SAVE", "IMPORT_SAVE", "DELETE_SAVE"].includes(body.type)) {
      setBatchProgress(null);
      setCommittedWindow(null);
      setCancelSignal(current => current + 1);
      setAnalyticsRebuild({ state: "IDLE", applied: 0, total: 0 });
      lastAiChecked.current = {};
    }
    const requestId = `ui-${++serial.current}`;
    if (body.type === "REBUILD_ANALYTICS") { rebuildRequest.current = requestId; setAnalyticsRebuild({ state: "RUNNING", applied: 0, total: 0 }); }
    aiStepRequest.current = body.type === "AI_STEP" ? requestId : null;
    setAiStepping(body.type === "AI_STEP");
    inflight.current = requestId;
    setBusy(true);
    setError("");
    setVerification(null);
    worker.current?.postMessage({
      ...body,
      version: UI_VERSION,
      requestId,
      expectedRevision: currentRevision.current,
    });
    return requestId;
  }
  useEffect(() => {
    const ownerKey = "lcxxvi-writer-owner";
    // sessionStorage is scoped to the browsing context and survives reloads.
    // Reading it unconditionally avoids Firefox reporting a reload as a normal
    // navigation and accidentally rotating the writer identity. A separate tab
    // gets its own sessionStorage and therefore its own lease owner.
    let owner = sessionStorage.getItem(ownerKey);
    if (!owner) {
      owner = `tab-${crypto.randomUUID()}`;
      sessionStorage.setItem(ownerKey, owner);
    }
    const w = new Worker(new URL("./match/match.worker.ts", import.meta.url), {
      type: "module",
      name: owner,
    });
    worker.current = w;
    // The worker writes a three-tier match's text with these names itself, by id: in text alone two players may share a generated name.
    const left = readLeftDisplayNames();
    if (left) w.postMessage({ type: "SHOWN_NAMES", matchGameId: left.matchGameId, shownNames: left.ids });
    const onReply = (e: MessageEvent<Response | AnalyticsProgress>) => {
      const r = e.data;
      if (
        r.version !== UI_VERSION ||
        JSON.stringify(r.pins) !== JSON.stringify(PINS)
      ) {
        setFatal(true);
        setBusy(false);
        setError(
          "This page and match worker have different versions. Reload before starting.",
        );
        return;
      }
      if ("type" in r) {
        if (r.type === "ANALYTICS_PROGRESS" && r.requestId === rebuildRequest.current) setAnalyticsRebuild(current => ({ ...current, applied: r.applied, total: r.total }));
        return;
      }
      if (r.requestId !== inflight.current) return;
      inflight.current = null;
      repliesReceived.current += 1;
      const wasAiStep = aiStepRequest.current === r.requestId;
      if (wasAiStep) { aiStepRequest.current = null; setAiStepping(false); }
      const advanced = advanceInFlight.current?.requestId === r.requestId ? advanceInFlight.current : null;
      if (advanced) {
        advanceInFlight.current = null;
        // The worker asked every computer seat at this revision and none had anything left to do, so the page's own
        // AI_STEP for this view would only repeat that question.
        if (r.advance && r.advance.settledRevision === r.revision)
          for (const key of r.advance.seats) lastAiChecked.current[key] = `${r.revision}:${advanced.stampSuffix}`;
      }
      currentRevision.current = r.revision;
      serial.current = Math.max(serial.current, 10000 + r.revision, r.commandIdFloor ?? 0);
      if (advanced) {
        const refusal = r.advance?.captainRefusals?.at(-1);
        setCaptainRefusal(refusal ? `The computer captain's last choice could not be applied, so play went on without it (${refusal.error}).` : "");
      }
      if (r.careerFixture && !careerLaunch.current) {
        // The durable binding restored the career link that sessionStorage lost with the old tab.
        const restored = r.careerFixture as CareerUserMatchLaunch;
        careerLaunch.current = restored;
        careerStartIssued.current = true;
        swapFor(restored.matchGameId);
        try { sessionStorage.setItem("lcxxvi-career-match-launch", JSON.stringify(restored)); } catch { /* the durable binding is authoritative */ }
        if (restored.managedTeamId) setAiTeamId(restored.homeTeamId === restored.managedTeamId ? restored.awayTeamId : restored.homeTeamId);
      }
      if (newMatchAsked.current) {
        // CP12B: the title screen asked for a new match, and boot restored the active one. Take the existing new
        // exhibition path (the same BOOT fresh as the New exhibition button): the restored save is left untouched in
        // Saved games and only the active pointer moves on. A career match cannot be set aside that way (the worker
        // refuses), so it stays open and the player is told why. Nothing is sent to the restored match first.
        newMatchAsked.current = false;
        if (r.view && !r.error && careerLaunch.current) setSetAside({ kind: "CAREER" });
        else if (r.view && !r.error && !tournamentLaunch.current && !scenarioLaunch.current) {
          if (r.view.phase !== "COMPLETE") {
            const saveId = r.persistence?.saveId;
            const title = r.persistence?.saves.find((save) => save.saveId === saveId)?.title ?? "";
            setSetAside({ kind: "MATCH", title });
          }
          audioBootSyncRef.current = true;
          const requestId = auxId();
          inflight.current = requestId;
          w.postMessage({ version: UI_VERSION, requestId, expectedRevision: r.revision, type: "BOOT", fresh: true });
        }
      }
      const batch = advanceBatch.current;
      // A routine pick never follows a stop the player asked for.
      const stoppedByPlayer = Boolean(batch?.cancel);
      let batchError = "";
      if (batch) {
        const acknowledged = r.acknowledgement?.commandId === r.requestId && r.acknowledgement.committedRevision === r.revision;
        if (acknowledged && r.acknowledgement) {
          batch.from ??= r.acknowledgement.fromSequence;
          setBatchProgress({ from: batch.from, to: r.acknowledgement.toSequence });
        }
        // Pavilion B6: "Next key moment" stops when something worth the player's attention has happened.
        const nextSnapshot = r.view ? keySnapshot(r.view) : null;
        const moment = batch.scope === "KEY" && acknowledged && !r.error && batch.last && nextSnapshot && r.view
          ? keyMomentBetween(batch.last, nextSnapshot, r.view.names) : null;
        if (acknowledged && nextSnapshot) batch.last = nextSnapshot;
        if (moment && r.view) {
          const latest = r.view.fieldPresentation?.latestHighlight?.headline;
          setKeyMoment(moment === "Wicket." && latest ? `Wicket: ${latest}` : moment);
        }
        const routineInBatch = !moment && !batch.cancel && acknowledged && !r.error && r.view && !r.persistence?.readOnly && batch.remaining > 1 &&
          (batch.scope !== "INNINGS" || r.view.activeIndex === batch.innings) ? routinePickFor(r.view) : null;
        const continueBatch = !moment && !routineInBatch && !batch.cancel && acknowledged && !r.error && r.view?.phase === "READY" && !r.view.advanceReason &&
          !r.persistence?.readOnly && (batch.scope !== "INNINGS" || r.view.activeIndex === batch.innings) && --batch.remaining > 0;
        if (routineInBatch && r.view) {
          batch.remaining -= 1;
          sendRoutinePick(w, r.view, r.revision, routineInBatch);
        } else if (continueBatch) {
          const requestId = `ui-${++serial.current}`;
          inflight.current = requestId;
          postAdvance(w, requestId, r.revision, batch.scope === "KEY" ? "DELIVERY" : "OVER");
        } else {
          if (!r.error && !acknowledged) batchError = "Simulation stopped because the last command was not acknowledged.";
          else if (!r.error && batch.remaining <= 0) batchError = "Simulation stopped at its command limit.";
          // The computer captain is about to answer its own question: carry the advance on after it has.
          const aiTeam = routineContext.current.aiTeamId;
          if (!moment && !batch.cancel && acknowledged && !r.error && r.view && aiTeam && r.view.phase !== "READY" && r.view.phase !== "COMPLETE" &&
            r.view.decisionTeamId === aiTeam && batch.remaining > 1)
            resumeAfterAi.current = { scope: batch.scope, innings: batch.innings, remaining: batch.remaining, last: batch.last ?? null };
          advanceBatch.current = null;
          setBatchState("idle");
        }
      }
      const resume = resumeAfterAi.current;
      if (wasAiStep && resume && !inflight.current && r.view) {
        if (r.error || r.persistence?.readOnly || r.view.phase === "COMPLETE" || (resume.scope === "INNINGS" && r.view.activeIndex !== resume.innings)) resumeAfterAi.current = null;
        else if (r.view.phase === "READY" && !r.view.advanceReason) {
          resumeAfterAi.current = null;
          advanceBatch.current = { scope: resume.scope, innings: resume.innings, remaining: resume.remaining - 1, cancel: false, from: null, last: resume.last ?? null };
          setBatchState("running");
          const requestId = `ui-${++serial.current}`;
          inflight.current = requestId;
          postAdvance(w, requestId, r.revision, resume.scope === "KEY" ? "DELIVERY" : "OVER");
        } else if (r.view.decisionTeamId !== routineContext.current.aiTeamId) resumeAfterAi.current = null;
      }
      if (!stoppedByPlayer && !advanceBatch.current && !inflight.current && r.view && !r.error && !r.persistence?.readOnly) {
        const routine = routinePickFor(r.view);
        if (routine) sendRoutinePick(w, r.view, r.revision, routine);
      }
      setBusy(inflight.current !== null);
      setError(r.error ?? batchError);
      if (r.catalog) setCatalog(r.catalog);
      if (
        r.acknowledgement &&
        r.acknowledgement.commandId === r.requestId &&
        r.acknowledgement.committedRevision === r.revision &&
        r.acknowledgement.toSequence >= r.acknowledgement.fromSequence
      ) {
        setCommittedWindow({
          token: ++windowTokenRef.current,
          fromSequence: r.acknowledgement.fromSequence,
          toSequence: r.acknowledgement.toSequence,
        });
      }
      setView(r.view);
      setVerification(r.verification);
      if (r.requestId === rebuildRequest.current) {
        rebuildRequest.current = null;
        setAnalyticsRebuild(r.analyticsRebuild ? { ...r.analyticsRebuild } : { state: "IDLE", applied: 0, total: 0 });
      }
      if (r.persistence) setPersistence(r.persistence);
      if (r.delegation) setDelegation(r.delegation);
      if (r.directives !== undefined) setDirectives(r.directives);
      if (r.view && "superOver" in r) setSuperOver(r.superOver ?? null);
      else if (!r.view && !r.error) setSuperOver(null);
      if (r.view && "scenario" in r) {
        const nextScenario = r.scenario ?? null;
        setScenario(nextScenario);
        // The scenario's opponent is always the tactical captain; the player owns their own side.
        if (nextScenario && !careerLaunch.current) setAiTeamId(nextScenario.opponentTeamId);
      } else if (!r.error) setScenario(null);
      if (r.view && "tournament" in r) {
        // A tournament fixture: the side the player did not pick is always the tactical captain's, after a reload too.
        const opponent = r.tournament ? tournamentComputerTeam(r.tournament, readPlayerTeam(r.tournament.runId)) : null;
        setTournamentOpponent(opponent);
        if (opponent && !careerLaunch.current) {
          setAiTeamId(opponent);
          try { sessionStorage.setItem("lcxxvi-optional-ai-team", opponent); } catch { /* preference only */ }
        }
      } else if (!r.error) setTournamentOpponent(null);
      if (!careerLaunch.current && tournamentLaunch.current && !r.error && (r.catalog || r.view)) {
        const launch = tournamentLaunch.current;
        tournamentLaunch.current = null;
        recoverIssued.current = true;
        // The player's side is theirs; the tactical captain plays the other.
        const opponent = launch.fixture.homeTeamId === launch.playerTeamId ? launch.fixture.awayTeamId : launch.fixture.homeTeamId;
        setAiTeamId(opponent);
        try { sessionStorage.setItem("lcxxvi-optional-ai-team", opponent); } catch { /* preference only */ }
        const requestId = auxId();
        inflight.current = requestId;
        setBusy(true);
        w.postMessage({ version: UI_VERSION, requestId, expectedRevision: r.revision, type: "TOURNAMENT_START", format: launch.format, runId: launch.runId, runSeed: launch.runSeed, fixture: launch.fixture, ...(launch.roster ? { rosterPack: launch.roster.pack, selections: launch.roster.selections } : {}), ...(launch.model ? { model: launch.model } : {}) });
      } else       if (r.catalog && !r.view && !careerLaunch.current && scenarioLaunch.current && !r.error) {
        const scenarioId = scenarioLaunch.current;
        scenarioLaunch.current = null;
        recoverIssued.current = true;
        const requestId = auxId();
        inflight.current = requestId;
        setBusy(true);
        w.postMessage({ version: UI_VERSION, requestId, expectedRevision: r.revision, type: "SCENARIO_START", scenarioId });
      } else if (r.view && !careerLaunch.current && scenarioLaunch.current && !r.error) {
        // A match is already open in this tab. Replace it with the scenario; the old match stays in Saved games.
        const scenarioId = scenarioLaunch.current;
        scenarioLaunch.current = null;
        const requestId = auxId();
        inflight.current = requestId;
        setBusy(true);
        w.postMessage({ version: UI_VERSION, requestId, expectedRevision: r.revision, type: "SCENARIO_START", scenarioId });
      }
      // These are caches only. The career rebuilds the result from the durable match and binding, so a
      // full or unavailable sessionStorage must not break the message handler.
      try {
        if (r.careerResult) sessionStorage.setItem("lcxxvi-career-match-result", JSON.stringify(r.careerResult));
        if (r.rosterCareerSession) sessionStorage.setItem("lcxxvi-roster-career-match-result", JSON.stringify(r.rosterCareerSession));
      } catch { /* cache write failed */ }
      if (r.catalog && !r.view && careerLaunch.current && !careerStartIssued.current) {
        careerStartIssued.current = true;
        openersArmed.current = launchedHere.current;
        const requestId = `ui-${++serial.current}`;
        inflight.current = requestId;
        setBusy(true);
        w.postMessage({
          version: UI_VERSION,
          requestId,
          expectedRevision: r.revision,
          type: "START",
          format: "T20",
          selections: careerLaunch.current.selections,
          groundId: careerLaunch.current.groundId,
          careerFixture: careerLaunch.current,
          ...(careerLaunchRosterPack(careerLaunch.current) ? { rosterPack: careerLaunchRosterPack(careerLaunch.current)! } : {}),
        });
      }
      if (r.catalog && !r.view && !careerLaunch.current && !recoverIssued.current && !r.error) {
        recoverIssued.current = true;
        const requestId = auxId();
        inflight.current = requestId;
        setBusy(true);
        w.postMessage({ version: UI_VERSION, requestId, expectedRevision: r.revision, type: "RECOVER_MANAGED" });
      }
      if (abandonRequest.current === r.requestId) {
        abandonRequest.current = null;
        if (!r.error) {
          careerLaunch.current = null;
          displaySwap.current = null;
          showRedheads(null);
          try { sessionStorage.removeItem("lcxxvi-career-match-launch"); } catch { /* ignore */ }
          const requestId = auxId();
          inflight.current = requestId;
          setBusy(true);
          w.postMessage({ version: UI_VERSION, requestId, expectedRevision: r.revision, type: "BOOT", fresh: true });
        }
      }
      if (r.diagnosticPreview) setDiagnosticPreview(r.diagnosticPreview);
      if (inspectRequest.current === r.requestId) {
        inspectRequest.current = null;
        const answer: DeliveryInspection | null = r.deliveryInspection ?? null;
        setInspector((current) => {
          if (!current) return current;
          if (answer && answer.sequence === current.sequence) return { ...current, inspection: answer, directives: r.deliveryDirectives ?? null };
          return { ...current, inspection: { version: DELIVERY_INSPECTOR_VERSION, status: "UNAVAILABLE", sequence: current.sequence,
            reason: r.error ?? "The match worker did not explain this ball." } };
        });
      }
      if (r.diagnosticBytes) {
        const bytes = new Uint8Array(r.diagnosticBytes);
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = "lord-penwright-kc-cricket-diagnostic.json"; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      if (r.archive) {
        const archiveBytes = new Uint8Array(r.archive.byteLength);
        archiveBytes.set(r.archive);
        const blob = new Blob([archiveBytes.buffer], {
          type: "application/zip",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `lord-penwright-kc-cricket-${new Date().toISOString().slice(0, 10)}.lcxxvi`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      }
    };
    // A reply the page fails to process must not leave the match controls disabled with nothing said: the request has
    // been answered, so the page settles and says what went wrong (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md).
    const show = (e: MessageEvent<Response | AnalyticsProgress>) => {
      try {
        onReply(e);
      } catch (thrown) {
        advanceBatch.current = null;
        advanceInFlight.current = null;
        resumeAfterAi.current = null;
        setBatchState("idle");
        setBusy(inflight.current !== null);
        setError(`The match screen could not show the last reply. ${thrown instanceof Error ? thrown.message : ""} Reload the page, or use Leave and go to title.`.replace(/\s+/g, " ").trim());
      }
    };
    w.onmessage = (e: MessageEvent<Response | AnalyticsProgress>) => {
      // P1 item 1: when the reply arrived, for the match canvas's latency evidence (display only).
      noteWorkerReply(performance.now(), e.timeStamp);
      const swap = displaySwap.current, reply = swap ? ({ data: swap(e.data), timeStamp: e.timeStamp } as MessageEvent<Response | AnalyticsProgress>) : e;
      // ADR 053: a reply that says how a review ended waits, whole, until the film has told it. The match is already saved.
      const r = reply.data;
      if (!("type" in r) && r.requestId === inflight.current && reviewHold.current?.(r, () => { replyHeld.current = false; if (worker.current === w) show(reply); })) { replyHeld.current = true; return; }
      show(reply);
    };
    const failed = () => {
      rebuildRequest.current = null;
      setAnalyticsRebuild({ state: "IDLE", applied: 0, total: 0 });
      advanceBatch.current = null;
      setBatchState("idle");
      setFatal(true);
      setBusy(false);
      setError(
        "The match worker stopped. Reload to recover the last durable checkpoint.",
      );
    };
    w.onerror = failed;
    w.onmessageerror = failed;
    // Best effort: give the writer lease back when the page goes away so a reopened tab is not read-only
    // for the rest of the 12 s lease. Correctness does not depend on it; the lease still expires.
    const releaseLease = () => {
      if (inflight.current && !replyHeld.current) return;
      w.postMessage({ version: UI_VERSION, requestId: auxId(), expectedRevision: currentRevision.current, type: "RELEASE_WRITER" });
    };
    const reacquire = (event: PageTransitionEvent) => {
      if (!event.persisted || inflight.current) return;
      const requestId = auxId();
      inflight.current = requestId;
      w.postMessage({ version: UI_VERSION, requestId, expectedRevision: currentRevision.current, type: "RETRY_WRITER" });
    };
    window.addEventListener("pagehide", releaseLease);
    window.addEventListener("pageshow", reacquire);
    // "Leave and go to title" stops this worker at once, whatever it is doing, so a worker that no longer answers
    // cannot keep the match (break-glass.ts).
    const unregisterOpenMatch = registerOpenMatch({
      describe: () => describeOpenMatchRef.current(),
      stop: () => {
        advanceBatch.current = null;
        advanceInFlight.current = null;
        inflight.current = null;
        w.onmessage = null;
        w.terminate();
      },
    });
    newMatchAsked.current = takeNewMatchRequest();
    const id = `ui-${++serial.current}`;
    inflight.current = id;
    // Stage 7B: a three-tier fixture's full launch travels in a port from the career worker, handed on here unread.
    const launchPorts = takeLaunchPort();
    launchedHere.current = launchPorts.length > 0;
    w.postMessage({
      version: UI_VERSION,
      requestId: id,
      expectedRevision: 0,
      type: "BOOT",
      careerFixture: careerLaunch.current,
    }, launchPorts);
    return () => {
      unregisterOpenMatch();
      window.removeEventListener("pagehide", releaseLease);
      window.removeEventListener("pageshow", reacquire);
      w.terminate();
    };
  }, []);
  // A lease that expired while the owning tab was closing leaves a restored match read-only. Retry for a
  // bounded time (about 30 s) so a legitimate reopen recovers on its own; a live second tab is never taken over.
  const [writerRetriesOver, setWriterRetriesOver] = useState(false);
  useEffect(() => {
    setWriterRetriesOver(false);
    if (!persistence?.readOnly || fatal) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (++attempts > 6) { window.clearInterval(timer); setWriterRetriesOver(true); return; }
      retryWriter();
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [persistence?.readOnly, fatal]);
  // A request the worker has not answered for a long time is said on screen, with the way out, instead of leaving the
  // controls disabled with nothing said (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md). It changes nothing by itself.
  const [slowReplySeconds, setSlowReplySeconds] = useState(0);
  // A computer command the engine refused is skipped by the advance and said here (advance-with-captains.ts).
  const [captainRefusal, setCaptainRefusal] = useState("");
  useEffect(() => {
    let watched: string | null = null;
    let since = 0;
    const timer = window.setInterval(() => {
      const current = replyHeld.current ? null : inflight.current;
      if (!current || current !== watched) {
        watched = current;
        since = Date.now();
        setSlowReplySeconds(0);
        return;
      }
      const waited = Math.floor((Date.now() - since) / 1000);
      setSlowReplySeconds(waited >= SLOW_REPLY_SECONDS ? waited : 0);
    }, 1_000);
    return () => window.clearInterval(timer);
  }, []);
  function retryWriter() {
    if (inflight.current || fatal) return;
    const requestId = auxId();
    inflight.current = requestId;
    setBusy(true);
    worker.current?.postMessage({ version: UI_VERSION, requestId, expectedRevision: currentRevision.current, type: "RETRY_WRITER" });
  }
  function abandonCareerMatch() {
    if (!window.confirm("Abandon this career match? The match is kept as a plain exhibition and the career fixture stays unplayed.")) return;
    if (inflight.current || fatal) return;
    const requestId = auxId();
    abandonRequest.current = requestId;
    inflight.current = requestId;
    setBusy(true);
    setError("");
    worker.current?.postMessage({ version: UI_VERSION, requestId, expectedRevision: currentRevision.current, type: "ABANDON_MANAGED" });
  }
  useEffect(() => {
    if (view && lastPhase.current !== `${view.phase}:${view.decisionTeamId}`) {
      lastPhase.current = `${view.phase}:${view.decisionTeamId}`;
      decisionRef.current?.focus({ preventScroll: true });
    }
  }, [view]);
  useEffect(() => {
    if (restoreWorldFocus && !editingWorld && !view) {
      editWorldButton.current?.focus();
      setRestoreWorldFocus(false);
    }
  }, [editingWorld, restoreWorldFocus, view]);

  // LC_PLAYER_IDENTITY_V2: league records before this match, handed over in memory by the career on launch.
  const careerIntro = careerIntroFor(careerLaunch.current?.matchGameId);
  // Recent scores for the match cards: the career's recorded matches, or null where none came with the match.
  const recentScores = useMemo((): RecentSource | null => careerIntro
    ? { players: Object.fromEntries(Object.entries(careerIntro.players).map(([id, r]) => [id, { batting: r.recentBatting, bowling: r.recentBowling }])), none: "No recorded scores" }
    : notedRecentScores(careerLaunch.current?.matchGameId), [careerIntro, careerLaunch.current?.matchGameId]);
  // LC_PLAYER_IDENTITY_V3: a chip opens the player's page through the same career inspection as "Inspect career",
  // which keeps this match mounted and unchanged. Standard careers only (a roster career has no player page link).
  const chipOpener = (id: string): (() => void) | undefined => {
    const launch = careerLaunch.current;
    if (!launch || !onInspectCareer || careerLaunchRoute(launch) !== "#career" || !view || view.resultText) return undefined;
    const managed = view.teams.find((team) => team.id === launch.managedTeamId);
    return () => {
      if (busy || fatal || batchState !== "idle") return;
      requestInspectPlayer({ playerId: id, origin: managed?.playerIds.includes(id) ? "SQUAD" : "STATISTICS" });
      onInspectCareer(false);
    };
  };
  /** A name in the score bar, which opens the player's card while the match is on. */
  const spotName = (id: string, text: string) => (!view || view.resultText ? text : (
    <Suspense fallback={text}><PlayerSpot place="bar" className="spot-name" view={view} id={id} scouted={tieredScouted.current[id] ?? null} own={ownSideControls(view.innings[view.activeIndex]?.innings ?? null, aiTeamId)}>{text}</PlayerSpot></Suspense>
  ));
  // Only the two innings of the match carry the league record forward (no super-over innings in a career match).
  const liveRecord = (id: string) => (view && view.activeIndex <= 1 ? careerIntro?.players[id] ?? null : null);
  const captainedTeam = scenario?.playerTeamId ?? careerLaunch.current?.managedTeamId ?? view?.teams.find(t => t.id !== aiTeamId)?.id;
  const rivalTeam = view?.teams.find(t => t.id !== captainedTeam)?.id;
  const limitedOvers = view?.format === "T20" || view?.format === "ODI";
  useEffect(() => {
    const saved = persistence?.saveId && localStorage.getItem("lcxxvi-match-pace:" + persistence.saveId);
    setPaceOverride(saved === "highlights" ? true : saved === "manual" ? false : null);
  }, [persistence?.saveId]);
  const highlights = paceOverride ?? (!!scenario && isCloseFinish(scenario.scenarioId));
  // What "Leave and go to title" would set aside: an unfinished match, or this tab's career match (break-glass.ts).
  const describeOpenMatchRef = useRef<() => OpenMatch | null>(() => null);
  describeOpenMatchRef.current = () => {
    const saveTitle = persistence?.saves.find((save) => save.saveId === persistence.saveId)?.title ?? "";
    if (careerLaunch.current && view?.phase !== "COMPLETE") return { kind: "CAREER", title: saveTitle };
    if (view?.phase === "COMPLETE") return null;
    return { kind: "MATCH", title: saveTitle };
  };
  // CP04: match moments. A batched advance (Finish innings, Finish match, Next key moment) keeps the baseline from
  // its start and settles once when it ends, so at most one moment (the batch's most significant) is shown and no
  // backlog is replayed. A single reply (Next delivery, Finish over) settles at once. See match-moments.ts.
  // The match drawn in its ground (stadium/), with the field map in the corner, unless the player chose the map only.
  const graphicsQuality = useGraphicsQuality(), inGround = graphicsQuality !== "map" && Boolean(view?.fieldPresentation && view.innings.length > 0);
  const momentBatching = batchState !== "idle" || resumeAfterAi.current !== null;
  const momentBase = useRef<MomentBaseline | null>(null);
  const momentToken = useRef(0);
  const [shownMoment, setShownMoment] = useState<ShownMoment | null>(null);
  // CP13: what a screen reader hears. The banner is visual and leaves after a few seconds; this line stays in a polite
  // live region that is always in the page. Each ball is announced once as a sentence (bowler, batter, what happened,
  // the score), with a milestone, maiden, hat-trick or the result added; a run of balls is announced once when it ends,
  // as its most significant moment and the score (ball-announcement.ts). Nothing here moves focus.
  const [spokenLine, setSpokenLine] = useState("");
  // A match that records its balls (view.duel): the ball on show, and calling one. Null, and nothing changes, in every other.
  const duelParts = useDuelParts(Boolean(view?.duel)), stage = useMemo(() => (duelParts && view ? duelParts.stageBall(view) : null), [duelParts, view]);
  const [callStep, setCallStep] = useState<CallStep>(null);
  useEffect(() => setCallStep(null), [view?.revision]);
  const announceBase = useRef<View | null>(null);
  useEffect(() => {
    if (!view) { momentBase.current = null; announceBase.current = null; setShownMoment(null); return; }
    const base = momentBase.current;
    if (!base || !continuesFrom(base, view)) { momentBase.current = momentBaseline(view); announceBase.current = view; setShownMoment(null); return; }
    if (momentBatching || view.revision === base.revision) return;
    const settled = settleMoment(base, view);
    const spoken = matchAnnouncement(announceBase.current, view, settled.moment, momentsPref !== "off");
    momentBase.current = momentBaseline(view);
    announceBase.current = view;
    if (spoken) setSpokenLine(spoken + (duelParts?.spokenAfter(view, base.lastSequence) ?? ""));
    if (settled.moment && momentsPref !== "off") {
      setShownMoment({ moment: settled.moment, summary: settled.summary, token: ++momentToken.current });
      // CP09: the moment's sting, after the ball's own cue. Brief, or Full under reduced motion, is one soft note.
      const reduce = highlightMotion === "REDUCED" || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
      const stingMode = momentStingMode(momentsPref, reduce);
      if (stingMode) audioManagerRef.current?.playMomentSting(settled.moment.kind, stingMode);
    }
    // A ball bowled since makes the moment on screen out of date: it goes, so nothing stale lingers over the play.
    else if ((view.fieldPresentation?.latestHighlight?.sequence ?? 0) > base.lastSequence) setShownMoment(null);
  }, [view, momentBatching, momentsPref, highlightMotion]);
  useEffect(() => { if (momentsPref === "off" || momentBatching) setShownMoment(null); }, [momentsPref, momentBatching]);
  // P1 item 4: the crowd bed's level for this phase of play. Reduced motion keeps it steady (no lifts); a batched
  // advance (Finish innings, Finish match) halves it, as the broadcast goes quiet.
  const bedInnings = view?.innings[view.activeIndex]?.innings;
  const bedLive = !!view && view.phase !== "COMPLETE" && !!view.matchId;
  const bedCalm = highlightMotion === "REDUCED" || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const callAt = stage ? { ["--call-at" as string]: `${STADIUM_CALL_MS + stage.extraMs}ms` } : undefined;
  const timedCalls = inGround && !bedCalm && !momentBatching && !readReducedMotionSetting();
  const bedProfile = ambienceProfile({
    format: view?.format ?? "T20",
    live: bedLive,
    legalBalls: bedInnings?.legalBalls ?? 0,
    allocatedBalls: bedInnings?.allocatedBalls ?? null,
    runs: bedInnings?.runs ?? 0,
    targetToWin: bedInnings?.targetToWin ?? null,
  }, { calm: bedCalm, quiet: momentBatching });
  useEffect(() => {
    audioManagerRef.current?.setAmbience(bedProfile, ambienceOn);
  }, [bedProfile.phase, bedProfile.multiplier, ambienceOn]);
  // One durable AI action per worker request. Poll again only when the engine revision advances;
  // a no-op never spins. The user remains responsible for advancing the match clock.
  // Apply a captain's-panel click held during the computer side's step, before that side is asked to act again.
  // It runs against the fresh view, so its command carries the current revision.
  useEffect(() => {
    repliesDrawn.current = repliesReceived.current;
    const held = heldPanelClick.current;
    if (!held || !view || busy || inflight.current) return;
    heldPanelClick.current = null;
    if (held.kind === "plan") startPassage(held.action, held.label);
    else if (held.kind === "select") act(held.action);
    else replayScenario();
  }, [view, busy]);
  // The computer captain's (and any delegated) step that the effect below is about to send for the current view, or
  // null. Until it has been sent and answered, the decision panel is not settled: the computer may be the side to
  // decide (it may have won the toss), so the panel reports itself busy and its controls stay disabled. Without this,
  // the panel showed "Up to date" with enabled buttons for one render between the view arriving and the step being
  // sent, and a click in that gap could act for the computer's side or land on a button about to disappear.
  function dueAiStep(): { teamId: string; delegated: boolean; key: string; stamp: string } | null {
    if (!view || fatal || error || persistence?.readOnly || view.phase === "COMPLETE") return null;
    const candidates = [
      ...(aiTeamId && view.teams.some(team => team.id === aiTeamId) ? [{ teamId: aiTeamId, delegated: false }] : []),
      ...view.teams.filter(team => team.id !== aiTeamId && delegationForTeam(delegation, team.id).length > 0).map(team => ({ teamId: team.id, delegated: true })),
    ];
    for (const candidate of candidates) {
      const key = `${candidate.delegated ? "delegated" : "opponent"}:${candidate.teamId}`;
      const stamp = `${view.revision}:${delegation.changes.length}:${matchAware}:${highlights}`;
      if (lastAiChecked.current[key] !== stamp) return { ...candidate, key, stamp };
    }
    return null;
  }
  const aiStepPending = dueAiStep() !== null;
  // CP13: keyboard focus survives a decision. The decision controls are disabled while a command is applied, and a
  // browser drops focus from a control that becomes disabled, so after Next delivery or a pick a keyboard player was
  // sent back to the top of the page (about 65 Tab presses from Next delivery). When the panel settles and focus was
  // lost from inside it, focus returns to the same control, or to the decision heading if that control has gone. A
  // phase change still moves focus to the heading first (the effect above), so a new decision is announced.
  // Firefox drops focus from a disabled control only at its next rendering update, not when it is disabled, so a fast
  // command can settle while the control just used (an opener now "Already batting") still holds focus, disabled.
  // focusIsLost counts that as lost, and a late drop from a disabled decision control after the panel has settled
  // restores focus too, so the outcome no longer depends on whether a frame fell inside the command.
  const lastDecisionControl = useRef<HTMLElement | null>(null);
  const decisionLocked = busy || aiStepPending;
  const decisionSettled = useRef(false);
  decisionSettled.current = !decisionLocked && Boolean(view);
  useEffect(() => {
    let frame = 0;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      lastDecisionControl.current = target && target.closest("#decision") && target.matches("button, select, input, a[href], summary") ? target : null;
    };
    const onFocusOut = (event: FocusEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      // Only a drop to nowhere from a disabled decision control; a click elsewhere on the page is left alone.
      if (event.relatedTarget || !target?.closest("#decision") || !target.matches(":disabled")) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (decisionSettled.current) restoreDecisionFocus(lastDecisionControl.current, decisionRef.current);
      });
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);
  useEffect(() => {
    if (decisionLocked || !view) return;
    restoreDecisionFocus(lastDecisionControl.current, decisionRef.current);
  }, [decisionLocked, view]);
  useEffect(() => {
    if (!view || busy || inflight.current || heldPanelClick.current) return;
    const due = dueAiStep();
    if (!due) return;
    lastAiChecked.current[due.key] = due.stamp;
    send({ type: "AI_STEP", teamId: due.teamId, delegated: due.delegated, clubStyle: highlights && !due.delegated, matchAware: matchAware && !due.delegated });
  }, [view, aiTeamId, delegation, busy, fatal, error, persistence?.readOnly, matchAware, highlights]);
  // Pavilion B2: the computer makes the player's routine batter and bowler picks (the "Recommended" choice, sent as
  // the same command a click sends) and leaves key moments to the player. Never in scenarios or red-ball matches.
  const [routinePicks, setRoutinePicks] = useState(readRoutinePicks);
  const [routineNote, setRoutineNote] = useState("");
  // Routine picks only follow the player's own play in this page: a reload or recovery never moves the match on.
  const routineArmed = useRef(false);
  // Item 232: in a match played in the player's own order their openers go in on their own, once they have acted in the
  // match in this page: pressed Play match (`launchedHere`), called the toss, chosen an innings, picked a player or played on.
  const openersArmed = useRef(false);
  const ownOrder = () => hasOwnOrder(careerLaunch.current?.matchGameId);
  const routineDecision = view && (view.phase === "AWAITING_BATTER" || view.phase === "AWAITING_BOWLER") && captainedTeam &&
    view.decisionTeamId === captainedTeam && aiTeamId !== captainedTeam && !scenario && view.format !== "RED_BALL"
    ? (() => {
        const inn = view.innings[view.activeIndex]?.innings;
        const decision = view.phase === "AWAITING_BATTER" ? "BATTER" as const : "BOWLER" as const;
        const runsNeeded = inn?.targetToWin == null ? null : Math.max(0, inn.targetToWin - inn.runs);
        return { decision, moment: routinePickMoment({ format: view.format, decision, legalBalls: inn?.legalBalls ?? 0, wickets: inn?.wickets ?? 0, ballLimit: inn?.allocatedBalls ?? null, runsNeeded, ownOrder: ownOrder() }) };
      })()
    : null;
  const nextInOrder = routineDecision?.decision === "BATTER" && ownOrder();
  // The worker reply handler is created once, so it reads the current routine-pick context through a ref.
  const routineContext = useRef({ on: routinePicks, captainedTeam, aiTeamId, scenario: Boolean(scenario), delegation });
  routineContext.current = { on: routinePicks, captainedTeam, aiTeamId, scenario: Boolean(scenario), delegation };
  // What an advance sends the worker for the computer seats: the same settings the AI_STEP effect sends.
  const captainContext = useRef({ aiTeamId, matchAware, highlights, delegationChanges: delegation.changes.length });
  captainContext.current = { aiTeamId, matchAware, highlights, delegationChanges: delegation.changes.length };
  function routinePickFor(v: View): { decision: "BATTER" | "BOWLER"; playerId: string; name: string } | null {
    const ctx = routineContext.current;
    if (!ctx.on || ctx.scenario || v.format === "RED_BALL") return null;
    if (v.phase !== "AWAITING_BATTER" && v.phase !== "AWAITING_BOWLER") return null;
    if (!ctx.captainedTeam || v.decisionTeamId !== ctx.captainedTeam || ctx.aiTeamId === ctx.captainedTeam) return null;
    const decision = v.phase === "AWAITING_BATTER" ? "BATTER" as const : "BOWLER" as const;
    if (delegationForTeam(ctx.delegation, v.decisionTeamId).includes(decision)) return null;
    const inn = v.innings[v.activeIndex]?.innings;
    const runsNeeded = inn?.targetToWin == null ? null : Math.max(0, inn.targetToWin - inn.runs);
    const input = { format: v.format, decision, legalBalls: inn?.legalBalls ?? 0, wickets: inn?.wickets ?? 0, ballLimit: inn?.allocatedBalls ?? null, runsNeeded, ownOrder: ownOrder() };
    if (!routinePickArmed(input, { advanced: routineArmed.current, acted: openersArmed.current }) || routinePickMoment(input).key) return null;
    const pick = v.candidates.find((c) => c.recommended && !c.reason);
    return pick ? { decision, playerId: pick.id, name: pick.name } : null;
  }
  /** Sends the routine pick as the same command the player's click would send, keeping the panel busy meanwhile. */
  function sendRoutinePick(w: Worker, v: View, revision: number, routine: { decision: "BATTER" | "BOWLER"; playerId: string; name: string }) {
    const requestId = `ui-${++serial.current}`;
    inflight.current = requestId;
    const teamId = v.decisionTeamId!;
    setRoutineNote(routine.decision === "BOWLER" ? `Routine pick: ${routine.name} bowls the next over.` : `Routine pick: ${routine.name} comes in to bat.`);
    w.postMessage({ version: UI_VERSION, type: "COMMAND", requestId, expectedRevision: revision, origin: "HUMAN",
      command: routine.decision === "BATTER"
        ? { kind: "SET_BATTER", payload: { teamId, playerId: routine.playerId }, commandId: requestId, expectedRevision: revision, actorId: `USER:${teamId}` }
        : { kind: "SET_BOWLER", payload: { teamId, bowlerId: routine.playerId }, commandId: requestId, expectedRevision: revision, actorId: `USER:${teamId}` } });
  }
  // Let the ordinary opponent policy finish its commands before resuming the passage.
  useEffect(() => {
    const active = passage.current;
    if (!active || !view || !captainedTeam || busy || inflight.current) return;
    const innings = view.innings[view.activeIndex]?.innings;
    if (error || fatal || persistence?.readOnly || persistence?.saveId !== active.saveId || !innings) {
      endPassage("");
      return;
    }
    if (active.inningsIndex !== view.activeIndex) { endPassage(passageReport(active, view) + " Innings closed."); return; }
    if (active.stopping || view.phase === "COMPLETE" || innings.wickets !== active.wickets || innings.legalBalls >= active.stopAt ||
        (active.requiredRate !== null && active.requiredRate < 10 && requiredRate(view) >= 10) ||
        (view.phase !== "READY" && view.decisionTeamId === captainedTeam)) {
      endPassage(passageReport(active, view));
    } else if (view.phase === "READY" && !view.advanceReason) {
      // Step only from a drawn view: a reply that has arrived but is not yet drawn re-runs this effect with a new timer.
      const timer = window.setTimeout(() => { if (passage.current === active && !inflight.current && repliesDrawn.current === repliesReceived.current) act({kind:"ADVANCE", payload:{scope:"DELIVERY"}}, true); }, 150);
      return () => window.clearTimeout(timer);
    } else if (view.phase === "READY" || aiTeamId !== rivalTeam) {
      endPassage(passageReport(active, view));
    }
  }, [view, captainedTeam, rivalTeam, busy, error, fatal, persistence, aiTeamId]);
  // "Finish over" is one request: the worker bowls the rest of the over a ball at a time and asks the computer seats
  // before every ball, as every other advance now does (docs/pavilion/UNIFIED_ADVANCE.md). It stops earlier at a
  // decision that is the player's, at the end of the innings, or when a held panel click asks it to stop.
  function finishOver() {
    if (!view || inflight.current || fatal || view.advanceReason || view.phase !== "READY") return;
    act({ kind: "ADVANCE", payload: { scope: "OVER" } }, false, true);
  }
  /** Asks the advance in flight to stop before its next ball. The worker handles this at once, outside its queue. */
  function stopAdvanceInFlight() {
    const running = advanceInFlight.current;
    if (!running) return;
    worker.current?.postMessage({ version: UI_VERSION, type: "STOP_ADVANCE", requestId: auxId(), expectedRevision: currentRevision.current, targetRequestId: running.requestId });
  }
  /** Sends one ADVANCE_WITH_CAPTAINS with the current tactical captain and its settings, exactly as AI_STEP sends them. */
  function postAdvance(w: Worker | null, requestId: string, revision: number, scope: "DELIVERY" | "OVER", fromFinishOver = false) {
    const ctx = captainContext.current;
    advanceInFlight.current = { requestId, finishOver: fromFinishOver, stampSuffix: `${ctx.delegationChanges}:${ctx.matchAware}:${ctx.highlights}` };
    w?.postMessage({ version: UI_VERSION, type: "ADVANCE_WITH_CAPTAINS", requestId, expectedRevision: revision, advanceVersion: ADVANCE_WITH_CAPTAINS_VERSION,
      scope, aiTeamId: ctx.aiTeamId || null, matchAware: ctx.matchAware, clubStyle: ctx.highlights, ...(advanceBatch.current || passage.current ? { several: true } : {}) });
  }
  // Stage 14: the tactical captain makes its side's super-over choices.
  const lastSuperOverAi = useRef("");
  useEffect(() => {
    if (!superOver?.pending || !aiTeamId || busy || fatal || persistence?.readOnly) return;
    if (superOver.pending.teamId !== aiTeamId) return;
    const stamp = `${superOver.rounds.length}:${JSON.stringify(superOver.rounds)}:${superOver.pending.decision}`;
    if (lastSuperOverAi.current === stamp) return;
    lastSuperOverAi.current = stamp;
    send({ type: "SUPER_OVER", action: { kind: "AI", teamId: aiTeamId } });
  }, [superOver, aiTeamId, busy, fatal, persistence?.readOnly]);
  // Owner decision, 26 November 2026: in a career match (the player's league fixture) and in a scenario challenge, the
  // other side is always the computer captain. The player cannot hand it to themselves or take both sides.
  // The same holds for the player's fixture in a stored tournament run (the worker reports the run and fixture).
  const opponentLocked = Boolean(careerLaunch.current?.managedTeamId) || Boolean(scenario) || Boolean(tournamentOpponent);
  /** CP12 (CD-052): the decision on screen is the player's (not the computer captain's), so the guided coach points at it. */
  const playerDecides = !aiTeamId || view?.decisionTeamId !== aiTeamId;
  // The player has a batter or bowler to pick: the choices take the room of the buttons that cannot be used until then.
  // Held for the revision once the panel has settled, so a pick the computer makes never moves the buttons.
  const pickingAt = useRef<number | null>(null);
  const awaitingPick = view?.phase === "AWAITING_BATTER" || view?.phase === "AWAITING_BOWLER";
  if (view && awaitingPick && playerDecides && !decisionLocked) pickingAt.current = view.revision;
  const picking = awaitingPick && pickingAt.current === view?.revision;
  function changeAiOpponent(id: string) {
    if (opponentLocked) return;
    const next = id || null;
    setAiTeamId(next);
    lastAiChecked.current = {};
    if (careerLaunch.current) return;
    if (next) sessionStorage.setItem("lcxxvi-optional-ai-team", next);
    else sessionStorage.removeItem("lcxxvi-optional-ai-team");
    if (view?.modelId === CALIBRATED_T20_05_MODEL_ID) send({ type: "COMPUTER_SIDE", aiTeamId: next });
  }
  async function importRoster(file: File | null) {
    if (!file) return;
    try {
      if (file.size > 25_000_000) throw new Error("Roster file exceeds 25 MB.");
      const pack = createStagedRosterPack(await file.text(), RULE_MANIFESTS.map(rule => rule.rulesId), SYNTHETIC_ALPHA_PACK.manifest.variationIds);
      setStagedRoster(pack);
      setStagedWorld(null);
      setEditSetRoster(false);
      setEditSetNote("");
      setError("");
    } catch (reason) {
      setError(reason instanceof Error && reason.name !== "ZodError" ? reason.message : "Invalid roster file. Check its required fields and supported values.");
    }
  }
  function downloadRosterTemplate() {
    const players = careerWorld.players.map(player => Object.fromEntries(Object.entries(player).filter(([key]) => key !== "provenance")));
    const source = { version: "LC_ROSTER_IMPORT_V1", sourceId: "my-roster", world: { ...careerWorld, players } };
    const url = URL.createObjectURL(new Blob([JSON.stringify(source, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lord-penwright-kc-cricket-roster-template.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  function saveCopy() {
    if (!view) return;
    const fullTitle = `${view.teams[0]?.name ?? "Team 1"} v ${view.teams[1]?.name ?? "Team 2"} · ${new Date().toLocaleString()}`;
    const title = fullTitle.length > 80 ? `${fullTitle.slice(0, 79)}…` : fullTitle;
    send({ type: "MANUAL_SAVE", title });
  }
  function exportSave(saveId: string | null = null) {
    send({ type: "EXPORT_SAVE", saveId });
  }
  async function importFile(file: File | null) {
    if (!file || inflight.current || fatal) return;
    const archive = new Uint8Array(await file.arrayBuffer());
    send({ type: "IMPORT_SAVE", archive });
  }
  function act(action: Action, continuingPassage = false, fromFinishOver = false) {
    if (!view || inflight.current || fatal) return;
    // Own-side controls: never send a plan or field command for the side the computer captain runs. Input layer only;
    // the worker still accepts such commands already in a saved match, so old saves and replays reproduce unchanged.
    if (!mayIssuePlanCommand(action, view.innings[view.activeIndex]?.innings, aiTeamId)) return;
    if (action.kind === "ADVANCE") routineArmed.current = true;
    if (/^(CALL_TOSS|CHOOSE_INNINGS|SET_BATTER|SET_BOWLER|ADVANCE)$/.test(action.kind)) openersArmed.current = true;
    if (action.kind === "ADVANCE" && !advanceBatch.current) setKeyMoment("");
    if (!advanceBatch.current) resumeAfterAi.current = null;
    if (passage.current && !continuingPassage) endPassage(passageReport(passage.current, view));
    audioBootSyncRef.current = false;
    audioManagerRef.current?.unlockFromUserGesture();
    setDiagnosticPreview(null);
    if (!advanceBatch.current) setBatchProgress(null);
    const i = view.innings[view.activeIndex]?.innings;
    const team =
      "teamId" in action.payload
        ? action.payload.teamId
        : action.kind === "SET_BATTING_PLAN"
          ? i?.battingTeamId
          : i?.bowlingTeamId;
    const requestId = `ui-${++serial.current}`;
    inflight.current = requestId;
    setBusy(true);
    setError("");
    setVerification(null);
    // Every advance goes through the worker's one path, which asks the computer seats before each ball.
    if (action.kind === "ADVANCE") {
      postAdvance(worker.current, requestId, view.revision, action.payload.scope, fromFinishOver);
      return;
    }
    worker.current?.postMessage({
      version: UI_VERSION,
      type: "COMMAND",
      requestId,
      expectedRevision: view.revision,
      origin: "HUMAN",
      command: {
        ...action,
        commandId: requestId,
        expectedRevision: view.revision,
        actorId: action.kind === "ADD_RAIN_DELAY" ? "SYSTEM" : `USER:${team}`,
      },
    });
  }
  /** ADR 053: the player's answer to an appeal. */
  function answerReview(review: boolean) {
    const teamId = view?.reviews?.pending?.reviewTeamId;
    if (!view || !teamId || inflight.current || fatal) return;
    const requestId = `ui-${++serial.current}`;
    inflight.current = requestId;
    audioBootSyncRef.current = false;
    setBusy(true); setError(""); setVerification(null);
    worker.current?.postMessage({ version: UI_VERSION, type: "COMMAND", requestId, expectedRevision: view.revision, origin: "HUMAN",
      command: { kind: "REVIEW_DECISION", payload: { teamId, review }, commandId: requestId, expectedRevision: view.revision, actorId: `USER:${teamId}` } });
  }
  function stopPassage() {
    if (!passage.current || !view) return;
    passage.current.stopping = true;
    if (!inflight.current) endPassage(passageReport(passage.current, view));
  }

  function startPassage(action: Action, label: string) {
    if (!view || !captainedTeam || inflight.current || fatal || !persistence?.saveId || persistence.readOnly) return;
    const selectingBowler = action.kind === "SET_BOWLER" &&
      view.phase === "AWAITING_BOWLER" && view.decisionTeamId === captainedTeam;
    if (view.phase !== "READY" && !selectingBowler) return;

    const innings = view.innings[view.activeIndex]!.innings;
    const balls = innings.legalBalls;
    const limit = innings.allocatedBalls ?? 120;
    const twoOverBoundary = (Math.floor(balls / 6) + 2) * 6;
    passage.current = {
      saveId: persistence.saveId, label, runs: innings.runs, wickets: innings.wickets, balls, requiredRate: innings.targetToWin ? requiredRate(view) : null,
      boundaries: boundaryCount(view), stopping: false,
      inningsIndex: view.activeIndex, sequence: view.fieldPresentation?.latestHighlight?.sequence ?? 0,
      stopAt: Math.min(balls < limit - 12 ? limit - 12 : limit, twoOverBoundary),
    };
    setPlayingPassage(true);
    setFinishReport("");
    act(action, true);
  }

  // A panel click must wait while a request is in flight, and also in the moment after a reply has arrived but
  // before its view is drawn: a command sent from the older drawn view would carry a stale revision and be
  // rejected (seen locally once in 100 runs before this check).
  function panelMustWait() {
    return inflight.current !== null || repliesDrawn.current !== repliesReceived.current;
  }

  /** Keeps a panel click for the next drawn view. A "Finish over" in flight stops before its next ball, as it did when
   * the page sent one ball at a time, so the click applies from the next ball rather than the next over. */
  function holdPanelClick(click: NonNullable<typeof heldPanelClick.current>) {
    heldPanelClick.current = click;
    if (advanceInFlight.current?.finishOver) stopAdvanceInFlight();
  }
  function replayScenario() {
    if (scenario) send({ type: "SCENARIO_START", scenarioId: scenario.scenarioId });
  }

  function advanceTo(scope: "DECISION" | "INNINGS" | "MATCH" | "KEY") {
    if (!view || inflight.current || fatal || view.advanceReason || persistence?.readOnly) return;
    advanceBatch.current = { scope, innings: view.activeIndex, remaining: scope === "KEY" ? 1500 : 512, cancel: false, from: null, last: keySnapshot(view) };
    setBatchProgress(null);
    setBatchState("running");
    setKeyMoment("");
    act({ kind: "ADVANCE", payload: { scope: scope === "KEY" ? "DELIVERY" : "OVER" } });
  }
  function cancelAnalyticsRebuild() {
    if (!rebuildRequest.current) return;
    setAnalyticsRebuild(current => ({ ...current, state: "STOPPING" }));
    worker.current?.postMessage({ version: UI_VERSION, type: "CANCEL_ANALYTICS", requestId: `ui-${++serial.current}`, expectedRevision: currentRevision.current, targetRequestId: rebuildRequest.current });
  }
  function stopAdvance() {
    resumeAfterAi.current = null;
    setCancelSignal(current => current + 1);
    if (!advanceBatch.current) return;
    stopAdvanceInFlight();
    advanceBatch.current.cancel = true;
    setBatchState("stopping");
  }
  useEffect(() => {
    if (error) document.querySelector<HTMLElement>("[role=alert]")?.focus();
  }, [error]);
  const ledger = view?.innings[view.activeIndex],
    i = ledger?.innings;
  const tn = (id: string) => view?.teams.find((t) => t.id === id)?.name ?? id;
  /** Records a finished career match and goes back to the career (the banner's button and the result card's Continue). */
  function returnToCareer() {
    const route = careerLaunchRoute(careerLaunch.current);
    if (onReturnCareer) onReturnCareer(route); else window.location.hash = route;
  }
  const striker =
    i?.strikerEnd === "NORTH" ? i.northBatterId : i?.southBatterId;
  // E4: the situation in plain words, read from the board only.
  const situationInnings = view?.scorecard?.innings[view.activeIndex];
  const situationFalls: { runs: number; legalBalls: number }[] | null =
    situationInnings && "fallOfWickets" in situationInnings ? situationInnings.fallOfWickets : null;
  const situationLastFall = situationFalls && situationFalls.length > 0
    ? situationFalls.reduce((last, fall) => (fall.legalBalls >= last.legalBalls ? fall : last))
    : null;
  const situation = view && i
    ? matchSituation({
        format: view.format, runs: i.runs, wickets: i.wickets, legalBalls: i.legalBalls, targetToWin: i.targetToWin ?? null, ballLimit: i.allocatedBalls,
        lastWicket: situationLastFall ? { runs: situationLastFall.runs, legalBalls: situationLastFall.legalBalls } : null,
        partnershipKnown: situationFalls !== null && situationFalls.length === i.wickets,
        matchComplete: view.resultText !== null,
        // C8: the likely total reads the table measured on this match's own model.
        modelId: view.modelId ?? null,
      })
    : null;
  const chaseRuns = i?.targetToWin == null ? null : Math.max(0, i.targetToWin - i.runs);
  const chaseBalls = !i || !view || view.format === "RED_BALL"
    ? null
    : Math.max(0, (i.allocatedBalls ?? 120) - i.legalBalls);
  const [matchKeys, setMatchKeys] = useState(readMatchKeys);
  const preferences = (
      <div className="preferences">
        <label>
          Text scale{" "}
          <select
            aria-label="Text scale"
            value={scale}
            onChange={(e) => setScale(e.target.value)}
          >
            <option value="100">100%</option>
            <option value="115">115%</option>
            <option value="125">125%</option>
            <option value="150">150%</option>
          </select>
        </label>
        <label>
          Commentary{" "}
          <select
            aria-label="Commentary"
            value={commentary}
            onChange={(e) =>
              setCommentary(e.target.value as "full" | "detailed" | "brief" | "off")
            }
          >
            <option value="full">Standard</option>
            <option value="detailed">Detailed</option>
            <option value="brief">Brief</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label>
          Commentators{" "}
          <select aria-label="Commentators" value={commentaryStyle} onChange={(e) => setCommentaryStyle(e.target.value as CommentaryStyle)}>
            <option value="lively">Lively</option>
            <option value="classic">Classic</option>
          </select>
        </label>
        <label>
          Layout{" "}
          <select
            aria-label="Layout"
            value={density}
            onChange={(e) => setDensity(e.target.value)}
          >
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </select>
        </label>
        <label>
          Match moments{" "}
          <select
            aria-label="Match moments"
            value={momentsPref}
            onChange={(e) => setMomentsPref(e.target.value === "brief" || e.target.value === "off" ? e.target.value : "full")}
          >
            <option value="full">Full</option>
            <option value="brief">Brief</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label>
          Keyboard shortcuts{" "}
          <select
            aria-label="Keyboard shortcuts"
            value={matchKeys ? "on" : "off"}
            onChange={(e) => { setMatchKeys(e.target.value === "on"); writeMatchKeys(e.target.value === "on"); }}
          >
            <option value="on">On</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label>
          Tactical briefings{" "}
          <select
            aria-label="Tactical briefings"
            value={briefingsPref}
            onChange={(e) => setBriefingsPref(e.target.value === "hidden" ? "hidden" : "shown")}
          >
            <option value="shown">Shown</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <span className="save-status" data-testid="save-status">
          {persistence?.readOnly
            ? writerRetriesOver ? "Read only · another tab or window has this match open" : "Read only · another tab owns this save (retrying)"
            : persistence?.savedAt
              ? `Saved · ${new Date(persistence.savedAt).toLocaleTimeString()}`
              : "Local autosave ready"}
        </span>
      </div>
  );
  // The one-screen match: which tab has the ground's region, the plan buttons and the keys (match/MatchTabs.tsx).
  const shell = useRef<HTMLElement>(null);
  const narrow = useNarrowMatch();
  const [chosenTab, setChosenTab] = useState<MatchTab | null>(null);
  const resting: MatchTab = view?.resultText ? "report" : "ground";
  const tab = chosenTab ?? resting;
  // A new match, or full time, goes back to the resting tab: the ground, or the report once there is a result.
  const tabScope = `${view?.matchId ?? ""}:${resting}`;
  useEffect(() => setChosenTab(null), [tabScope]);
  /** `focus`: also put the keyboard in the panel, so the arrow keys scroll it at once. */
  function openTab(next: MatchTab, focus = false) {
    const left = document.getElementById(`match-panel-${tab}`);
    const heldFocus = left?.contains(document.activeElement);
    setChosenTab(next);
    if (focus || heldFocus) requestAnimationFrame(() => {
      const target = next === resting && !focus ? decisionRef.current : document.getElementById(`match-panel-${next}`);
      target?.focus({ preventScroll: true });
    });
  }
  const controlsLocked = busy || aiStepPending || fatal || Boolean(persistence?.readOnly) || batchState !== "idle";
  const plan = view ? planChoices(view, ownSideControls(i, aiTeamId)) : null;
  // One person running both sides of a match that records its balls: the buttons follow the batter, and one of them goes
  // across to the bowler and back. The game has no other way to call a ball, so the bowler's buttons must be reachable.
  const bothSides = Boolean(plan?.side === "BATTING" && view?.duel?.choice && ownSideControls(i, aiTeamId).bowling), [atBowler, setAtBowler] = useState(false);
  function goAcross() {
    const held = Boolean(document.activeElement?.closest(".ball-across"));
    setCallStep(null); setAtBowler(!atBowler);
    if (held) requestAnimationFrame(() => shell.current?.querySelector<HTMLElement>(".ball-across")?.focus({ preventScroll: true }));
  }
  const ballPanel = view && (plan?.side === "BOWLING" || (bothSides && atBowler)) ? duelParts?.panelFor(view, callStep) ?? null : null;
  function pressBall(index: number) {
    const done = ballPanel && duelParts!.pressBall(ballPanel, index);
    if (!done) return;
    setCallStep(done.step);
    const action = done.order && duelParts!.orderAction(done.order, view!);
    if (action) act(action);
  }
  // Calls a ball, steps back out of calling, or takes a called ball back.
  function callBall() {
    if (ballPanel?.called) pressBall(ballPanel.buttons.findIndex((b) => b.pressed));
    else if (bothSides && !atBowler) goAcross();
    else if (ballPanel) setCallStep(ballPanel.step === null ? "BALL" : ballPanel.step === "BALL" ? null : "BALL");
  }
  function choosePlan(choice: PlanChoice | undefined) {
    if (choice?.action && !choice.pressed) act(choice.action);
  }
  useMatchKeys(shell, matchKeys && Boolean(view), (action) => {
    if (action.kind === "TAB") openTab(tab === action.tab ? resting : action.tab, tab !== action.tab);
    else if (action.kind === "CLOSE" && callStep !== null) callBall();
    else if (action.kind === "CLOSE" && ballPanel && bothSides && tab === resting) goAcross();
    else if (action.kind === "CLOSE") { if (tab !== resting) openTab(resting); }
    else if (controlsLocked || !view || view.phase !== "READY") return;
    else if (action.kind === "CALL") callBall();
    else if (action.kind === "PLAN") { if (ballPanel) pressBall(action.index); else choosePlan(plan?.choices[action.index]); }
    else if (view.advanceReason) return;
    else if (action.kind === "NEXT") act({ kind: "ADVANCE", payload: { scope: "DELIVERY" } });
    else finishOver();
  });
  const pacePanel = view && limitedOvers && captainedTeam && (
    <section className="captain-station" aria-label="Match pace">
      {view.phase !== "COMPLETE" && <header>
        <div>
          <p className="eyebrow">CAPTAIN’S PAVILION</p>
          <strong>
            {view.teams.find((t) => t.id === captainedTeam)?.name}
          </strong>
        </div>
        <button
          type="button"
          aria-pressed={highlights}
          disabled={busy || !!persistence?.readOnly}
          onClick={() => {
            if (highlights) stopPassage();
            else if (rivalTeam && !aiTeamId) changeAiOpponent(rivalTeam);
            setPaceOverride(!highlights);
            if (persistence?.saveId)
              localStorage.setItem(
                "lcxxvi-match-pace:" + persistence.saveId,
                highlights ? "manual" : "highlights",
              );
            setDelegationTeam(captainedTeam);
          }}
        >
          {highlights ? "Return to manual pace" : "Play captain’s highlights"}
        </button>
        {view.format === "T20" && (
          <label>
            Opposition{" "}
            <select
              aria-label="Opposition difficulty"
              value={matchAware ? "advanced" : "standard"}
              disabled={busy || playingPassage}
              onChange={(e) => {
                const enabled = e.target.value === "advanced";
                setMatchAware(enabled);
                lastAiChecked.current = {};
                localStorage.setItem(
                  "lcxxvi-captain-challenge",
                  enabled ? "match-aware" : "standard",
                );
              }}
            >
              <option value="standard">Standard</option>
              <option value="advanced">Match-aware</option>
            </select>
          </label>
        )}
      </header>}
      {highlights && (
        <>
          <CloseFinish
            view={view}
            playerTeamId={captainedTeam}
            finished={view.phase === "COMPLETE"}
            disabled={
              (busy && !aiStepping) ||
              fatal ||
              Boolean(persistence?.readOnly) ||
              (view.phase === "READY" && Boolean(view.advanceReason))
            }
            playing={playingPassage}
            report={finishReport}
            stop={stopPassage}
            replay={scenario ? () => (panelMustWait() ? holdPanelClick({ kind: "replay" }) : replayScenario()) : undefined}
            command={(action: Action, label: string) =>
              panelMustWait() ? holdPanelClick({ kind: "plan", action, label }) : startPassage(action, label)
            }
            select={(action: Action) => (panelMustWait() ? holdPanelClick({ kind: "select", action }) : act(action))}
          />
          {view.phase !== "COMPLETE" && <p className="captain-station-links">
          <a
            href="#decision"
            onClick={(e) => {
              e.preventDefault();
              document.querySelector<HTMLElement>("#decision h2")?.focus();
            }}
          >
            Full match controls
          </a>
          <a
            href="#captain-delegation"
            onClick={(e) => {
              e.preventDefault();
              setDelegationTeam(captainedTeam);
              openTab("settings");
              requestAnimationFrame(() => {
                const details = document.querySelector<HTMLDetailsElement>("#captain-delegation");
                if (!details) return;
                details.open = true;
                details.querySelector("summary")?.focus();
              });
            }}
          >
            Choose delegated decisions
          </a>
          </p>}
        </>
      )}
    </section>
  );
  const audioPanel = (
      <AudioControlsPanel
        preferences={audioPrefs}
        snapshot={audioSnapshot}
        onChangePreferences={setAudioPrefs}
        onUnlockAudio={() => audioManagerRef.current?.unlockFromUserGesture()}
        onUiInteract={(caption) => void audioManagerRef.current?.playUiFeedback(caption)}
        ambienceEnabled={ambienceOn}
        onChangeAmbience={setAmbienceOn}
        showCaption={!view}
      />
  );
  // Model names, record checks and diagnostics are read on the About and support page (about/support.tsx).
  const matchSupport = (
    <SupportNotes title="This match">
      {error && <p className="error" role="alert">{error}</p>}
      {view && <p data-testid="support-match-engine">Match engine: {matchEngineLabel(view.modelId ?? "synthetic-alpha-01")}. This match keeps it to the end.</p>}
      {view?.matchAward && <p>Player of the Match rules: <code data-testid="match-award-provenance">{view.matchAward.awardVersion}</code></p>}
      <section aria-label="Match diagnostic export">
        <h4>Match diagnostic file</h4>
        <p>If something goes wrong, this file helps to find out why. It holds the match events, identifiers and the last command the game refused, if there was one. The random seed is included once the match is complete, or if you choose to include it. With the seed, anyone can replay the rest of an unfinished match. Review the file before sharing.</p>
        {view?.phase !== "COMPLETE" && <label><input type="checkbox" checked={diagnosticSeed} onChange={(event) => setDiagnosticSeed(event.currentTarget.checked)} /> Include the random seed (reveals the rest of this unfinished match)</label>}
        <button type="button" disabled={busy || fatal} onClick={() => send({ type: "PREVIEW_DIAGNOSTIC", includeSeed: diagnosticSeed })}>Preview diagnostic</button>
        {diagnosticPreview && <div role="region" aria-label="Diagnostic preview">
          <p>Format: {diagnosticPreview.format ?? "Unavailable"}. Events: {diagnosticPreview.eventCount}. Revision: {diagnosticPreview.revision ?? "Unavailable"}. Size: {diagnosticPreview.byteCount} bytes.</p>
          <p>Seed: {diagnosticPreview.includesSeed ? "Included in file" : "Not included"}. Latest failure: {diagnosticPreview.failure ? `${diagnosticPreview.failure.requestType}, sequence ${diagnosticPreview.failure.sequence ?? "unavailable"}, code ${diagnosticPreview.failure.invariantCode ?? "unavailable"}` : "None recorded in this session"}.</p>
          {diagnosticPreview.fileVersion === "LC_MATCH_DIAGNOSTIC_V2"
            ? <p>File version: LC_MATCH_DIAGNOSTIC_V2. Match engine: {matchEngineLabel(diagnosticPreview.model)}. Engine: {diagnosticPreview.engine ?? "Unavailable"}.</p>
            : <p>File version: LC_MATCH_DIAGNOSTIC_V1. Model status: SYNTHETIC_ALPHA. Engine: {diagnosticPreview.engine ?? "Unavailable"}.</p>}
          <p>Rules hash: <code>{diagnosticPreview.rulesHash ?? "Unavailable"}</code>. Model hash: <code>{diagnosticPreview.modelHash ?? "Unavailable"}</code>.</p>
          <p>SHA-256: <code>{diagnosticPreview.sha256}</code></p>
          <button type="button" disabled={busy || fatal} onClick={() => send({ type: "EXPORT_DIAGNOSTIC", sha256: diagnosticPreview.sha256 })}>Download diagnostic</button>
        </div>}
      </section>
      {view?.resultText && (
        <section aria-label="Replay check" data-testid="replay-check">
          <h4>Replay check</h4>
          <p>Plays the whole match again from its record and checks that every ball and the scorecard come out the same.</p>
          <button type="button" disabled={busy || fatal} onClick={() => send({ type: "VERIFY" })}>Verify replay and scorecard</button>
          {verification && (
            <div className="verification" data-testid="verification">
              <strong>Replay and command resimulation match.</strong>
              <p>Accepted events: {verification.eventCount}. Human requests: {verification.humanRequests}. Test autopilot requests: 0.</p>
              <p>Event bytes SHA-256 <code data-testid="events-hash">{verification.eventsSha256}</code></p>
              <p>Scorecard SHA-256 <code data-testid="card-hash">{verification.scorecardSha256}</code></p>
            </div>
          )}
        </section>
      )}
    </SupportNotes>
  );
  const fileTools = (
    <>
      <section className="save-manager" aria-label="Save files">
        <div className="save-file-actions">
          {view && (
            <>
              {!careerLaunch.current && <button type="button" disabled={busy || fatal} onClick={() => send({ type: "BOOT", fresh: true })}>New exhibition</button>}
              {careerLaunch.current && view.phase !== "COMPLETE" && <button type="button" disabled={busy || fatal} onClick={abandonCareerMatch}>Abandon career match</button>}
              <button
                type="button"
                disabled={busy || fatal || persistence?.readOnly}
                onClick={saveCopy}
              >
                Save copy
              </button>
              <button
                type="button"
                disabled={busy || fatal}
                onClick={() => exportSave(null)}
              >
                Export current
              </button>
            </>
          )}
          <label className="import-control">
            Import .lcxxvi
            <input
              aria-label="Import saved game"
              type="file"
              accept=".lcxxvi,application/zip"
              disabled={busy || fatal}
              onChange={(e) => {
                void importFile(e.target.files?.[0] ?? null);
                e.currentTarget.value = "";
              }}
            />
          </label>
        </div>
        {persistence && persistence.saves.length > 0 && (
          <details className="saved-games" open={!view}>
            <summary>Saved games ({persistence.saves.length})</summary>
            <div className="section-heading">
              <p className="eyebrow">SAVED GAMES</p>
              <h2>Continue or manage a match</h2>
            </div>
            <div className="save-list">
              {persistence.saves.map((save) => (
                <article key={save.saveId} className="save-card">
                  <div>
                    <strong>{save.title}</strong>
                    <p>
                      {matchPhaseLabel(save.phase)} ·{" "}
                      {new Date(save.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="actions">
                    <button
                      disabled={
                        busy || fatal || save.saveId === persistence.saveId
                      }
                      onClick={() =>
                        send({ type: "LOAD_SAVE", saveId: save.saveId })
                      }
                    >
                      {save.saveId === persistence.saveId ? "Current" : "Load"}
                    </button>
                    <button
                      disabled={busy || fatal}
                      onClick={() => exportSave(save.saveId)}
                    >
                      Export
                    </button>
                    <button
                      disabled={busy || fatal}
                      onClick={() =>
                        send({ type: "DELETE_SAVE", saveId: save.saveId })
                      }
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </details>
        )}
      </section>
      <footer>
        <p>
          Your matches save automatically in this browser. Use Export to keep a
          copy you can load again later.
        </p>
        <p>
          <SupportLink />: which match engine this is, how far to trust it, and the
          diagnostic file to send with a problem.
        </p>
      </footer>
    </>
  );
  return (
    <main
      ref={shell}
      style={{ fontSize: `${Number(scale) / 100}rem`, ["--text-scale" as string]: Number(scale) / 100 }}
      data-motion={highlightMotion} className={`match-shell text-scale-root density-${density}`}
      data-live={view ? "true" : undefined}
    >
      {matchSupport}
      <a
        className="skip"
        href="#decision"
        onClick={(event) => {
          // The app routes on the URL hash, so following this link as a plain anchor would leave the match screen.
          event.preventDefault();
          document.getElementById("decision")?.scrollIntoView({ block: "start" });
          decisionRef.current?.focus({ preventScroll: true });
        }}
      >
        Skip to next decision
      </a>
      {/* CD-026: the shared masthead. A career match returns through its own result flow, so it has no back link. */}
      <ModeMasthead
        compact
        title={careerLaunch.current ? "Career match" : view?.matchId?.startsWith("tour-m") ? "Tournament match" : scenario ? "Scenario challenge" : "Exhibition match"}
        back={careerLaunch.current ? undefined : view?.matchId?.startsWith("tour-m") ? { label: "Tournaments", href: "#tournaments" } : scenario ? { label: "Scenarios", href: "#scenarios" } : { label: "Title screen", href: "#title" }}
      >
        {view && <MatchTabList tab={tab} onSelect={(next) => openTab(next)} report={Boolean(view.resultText)} keys={matchKeys} />}
      </ModeMasthead>
      <div className="match-notices">
      {persistence?.readOnly && !fatal && (
        <section className="stuck-notice" data-testid="read-only-notice" aria-label="Read only">
          <p role="status">
            {writerRetriesOver
              ? "This match is open in another tab or window of the game, so it is read only here and cannot move on. Close the other one, then press Retry write access. Or use Leave and go to title at the top of the screen: the match is kept."
              : "This match is open in another tab or window of the game, so it is read only here for now. This tab keeps asking for it; close the other one to carry on here."}
          </p>
          <div className="actions">
            <button type="button" disabled={busy || fatal} onClick={retryWriter}>Retry write access</button>
          </div>
        </section>
      )}
      {slowReplySeconds > 0 && !fatal && (
        <section className="stuck-notice" data-testid="slow-reply-notice" aria-label="Waiting for the match engine">
          <p role="status">
            The match engine has not answered for {slowReplySeconds} seconds. It may still be working on a long step. If
            nothing changes, use Leave and go to title at the top of the screen: the match is kept in Saved games and
            nothing is deleted. Reloading the page also stops it.
          </p>
          <div className="actions">
            <button type="button" onClick={() => window.location.reload()}>Reload the page</button>
          </div>
        </section>
      )}
      {view?.matchId?.startsWith("tour-m") && (
        <section className="career-match-banner" data-testid="tournament-banner" aria-label="Tournament match">
          <strong>Tournament match</strong>
          <p>When the match ends (and any super over), go back to Tournaments to record the result.</p>
          <a href="#tournaments">Back to Tournaments</a>
        </section>
      )}
      {scenario && view && (
        <section className="career-match-banner" data-testid="scenario-banner" aria-label="Scenario challenge">
          <strong>Scenario: {scenario.title}</strong>{" "}
          <span className="alpha">{scenario.difficulty}</span>
          <p data-testid="scenario-objective">Objective: {scenario.objectiveSummary}</p>
          <p>{scenario.briefing}</p>
          {scenario.outcome && (
            <p role="status" data-testid="scenario-outcome">
              <strong>{scenario.resultText}</strong>
            </p>
          )}
          <a href="#scenarios">Back to scenarios</a>
        </section>
      )}
      {careerLaunch.current && (
        <div className="career-match-banner">
          <strong>Scheduled career match</strong>
          <span>Round {careerLaunch.current.roundNumber} · this result will return to the management career only after the match is complete.</span>
          {view?.phase === "COMPLETE" && (
            <button className="primary" onClick={returnToCareer}>Return result to career</button>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert" tabIndex={-1}>
          {error}
        </p>
      )}
      {setAside && (
        <p className="set-aside-note" role="status" data-testid="set-aside-note" data-kind={setAside.kind}>
          {setAside.kind === "MATCH"
            ? `Your unfinished match${setAside.title ? `, ${setAside.title},` : ""} is kept in Saved games ${view ? "(Saves tab)" : "below"}. Load it there to carry on.`
            : `Your career match is still in progress, so a new match cannot start yet. Finish it, or abandon it ${view ? "in the Saves tab" : "below"}.`}
        </p>
      )}
      {persistence?.recovered && (
        <p className="recovery" role="status">
          This match was damaged, so it was brought back from its last good
          save point. The damaged save was kept.
        </p>
      )}
      </div>
      {!view && preferences}
      {!view && (
        <>
          <section className="intro">
            <h2>Take the captain’s chair.</h2>
            {/* CP12 (CD-047): says what a custom match actually does. Only a quick or guided match hands the opponent to
                the computer captain by itself; a custom match keeps any side handed over earlier in this session. */}
            {aiTeamId ? (
              <p data-testid="setup-control-note">
                Pick the format, the ground and both XIs. The computer captain still plays{" "}
                <strong>{displayCatalog?.teams.find((team) => team.id === aiTeamId)?.name ?? "the side you handed it"}</strong>{" "}
                from earlier in this session if that side is in the match; you decide for the other. Change it under
                Computer captain in Match settings once the match starts.
              </p>
            ) : (
              <p data-testid="setup-control-note">
                Pick the format, the ground and both XIs. A custom match starts with you deciding for{" "}
                <strong>both teams</strong>. Once it starts, Computer captain in Match settings hands either side to
                the computer captain. To play the computer straight away, use Quick match on the title screen.
              </p>
            )}
          </section>
          {displayCatalog ? (
            <>
              {!editingWorld && <button type="button" className="primary" aria-expanded={greatsOpen} disabled={busy || fatal} onClick={() => setGreatsOpen(!greatsOpen)}>{greatsOpen ? "Close the greats" : "Play the greats"}</button>}
              {greatsOpen && !editingWorld && <Suspense fallback={null}><GreatsPicker world={careerWorld} disabled={busy || fatal} onStage={(pack, elevens, opponentId, note) => {
                setStagedWorld(null); setStagedElevens(elevens); setStagedRoster(pack); setEditSetRoster(true); setEditSetNote(note); setGreatsOpen(false);
                changeAiOpponent(opponentId);
                // The picker has gone, so the keyboard goes on from the set-up it filled in.
                requestAnimationFrame(() => document.querySelector<HTMLElement>(".setup select")?.focus());
              }} /></Suspense>}
              <section className="world-customization" aria-label="Exhibition world">
                {editingWorld ? <WorldEditor base={careerWorld} initial={stagedWorld} purpose="exhibition" onClose={() => { setEditingWorld(false); setRestoreWorldFocus(true); }} onStage={copy => { setStagedRoster(null); setStagedWorld(copy); setEditSetNote(""); setEditingWorld(false); setRestoreWorldFocus(true); }} /> : <div className="action-row">
                  <button ref={editWorldButton} type="button" disabled={busy || fatal} onClick={() => setEditingWorld(true)}>Edit names and colours</button>
                  {stagedWorld && <button type="button" disabled={busy || fatal} onClick={() => { setStagedWorld(null); setEditSetNote(""); }}>Use original world</button>}
                </div>}
                {stagedWorld && <p role="status">Edited world ready for a new exhibition. Saved matches remain unchanged.</p>}
                {!editingWorld && <Suspense fallback={null}><EditSetPicker base={careerWorld} disabled={busy || fatal} onStage={(copy, note) => { setStagedRoster(null); setEditSetRoster(false); setStagedWorld(copy); setEditSetNote(note); }} onStageRoster={(pack, note) => { setStagedWorld(null); setStagedRoster(pack); setEditSetRoster(true); setEditSetNote(note); }} /></Suspense>}
                {editSetNote && <p role="status" data-testid="edit-set-note">{editSetNote}</p>}
                <div className="action-row">
                  <button type="button" disabled={busy || fatal || editingWorld} onClick={downloadRosterTemplate}>Download roster template</button>
                  <label className="roster-file">Import roster <input type="file" accept=".json,application/json" disabled={busy || fatal || editingWorld} onChange={event => { const file = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ""; void importRoster(file); }} /></label>
                  {stagedRoster && <button type="button" disabled={busy || fatal} onClick={() => { setStagedRoster(null); setEditSetRoster(false); setEditSetNote(""); }}>Use original roster</button>}
                </div>
                {stagedRoster && !editSetRoster && <p role="status">Your roster is ready for an exhibition. A player with no rating counts as 50.</p>}
              </section>
              <Setup
                key={stagedRoster?.world.packId ?? stagedWorld?.world.packId ?? "original"}
                catalog={displayCatalog}
                world={stagedRoster?.world ?? stagedWorld?.world ?? careerWorld}
                busy={busy || fatal || editingWorld}
                showBriefings={briefingsPref === "shown"}
                rosterStaged={stagedRoster !== null}
                editable={stagedRoster === null}
                start={(format, selections, groundId) =>
                  // Rollout step 2: a standalone T20 exhibition (quick, guided or custom) uses the calibrated gameplay
                  // model; rollout step 5, slice 3 (ADR 040): with an imported roster too. ADR 045: a standalone one-day
                  // exhibition with the world's clubs (an original or edited world) uses the calibrated one-day model;
                  // ADR 047: with an imported roster too. Red-ball keeps synthetic-alpha-01.
                  send({ type: "START", format, selections, groundId, ...(stagedWorld ? { worldCopy: stagedWorld } : {}), ...(stagedRoster ? { rosterPack: stagedRoster } : {}), ...(exhibitionModel(format, stagedRoster !== null) ? { model: exhibitionModel(format, stagedRoster !== null)! } : {}), ...(guided ? { guided: true as const } : {}) })
                }
                // Pavilion P03a: a quick or guided match is the player against the computer, not a hot seat for both XIs.
                onQuickStart={(opponentTeamId) => changeAiOpponent(opponentTeamId)}
              />
            </>
          ) : (
            <p role="status">Loading the approved fictional world…</p>
          )}
        </>
      )}
      {view && (
        <>
          {/* The one-screen match (match/one-screen.css): one region for the ground, which every other tab takes over, one score
              bar and one control bar. Only the panels scroll, never the page. */}
          <div className="match-stage" data-tab={tab} data-stadium={inGround ? "true" : undefined} data-calls={timedCalls ? "timed" : undefined} style={{ ...groundArtBackground(view.ground, ART_WASH.banner), ...callAt }}>
          <div className="stage-slot" data-stage={stageShows(view) ? "true" : "false"}>
            <BroadcastStage view={view} quiet={momentBatching} />
            <p className="sr-only" role="status" aria-atomic="true" data-testid="match-announcer">{spokenLine}</p>
            {shownMoment && momentsPref !== "off" && (
              <MatchMomentBanner
                key={shownMoment.token}
                shown={shownMoment}
                mode={momentsPref}
                portrait={(id) => <PlayerPortrait playerId={id} role={activeRole(view, id)} kit={activeKit(view, id)} club={activeClub(view, id)} size={56} />}
                crest={(id) => <TeamCrest teamId={id} name={tn(id)} colours={view.teams.find((t) => t.id === id)?.colours ?? []} size={56} decorative />}
                onDone={() => setShownMoment(null)}
                lateMs={timedCalls && tab === "ground" && shownMoment.moment.kind !== "RESULT" ? STADIUM_CALL_MS + (stage?.extraMs ?? 0) : 0}
              />
            )}
          </div>
            <MatchTabPanel id="ground" tab={tab}>
              {graphicsQuality !== "map" && tab === "ground" && !(view.fieldPresentation && view.innings.length > 0) && <StillGround scene="empty" ground={view.ground} format={view.format} clubs={view.teams.map((t) => ({ teamId: t.id, name: t.name, colours: t.colours }))} />}
              {view.reviews && tab === "ground" && view.innings.length === 0 && <Suspense fallback={null}><UmpiresToday view={view} reduced={highlightMotion === "REDUCED"} /></Suspense>}
              {inGround && tab === "ground" && <MatchStadium view={view} Interruptions={MatchReplay} motionMode={highlightMotion} quiet={momentBatching} bowled={stage?.picture} />}
              {stage && tab === "ground" && duelParts && <duelParts.BallReadout stage={stage} timed={timedCalls} quiet={momentBatching} />}
              {inGround && tab === "ground" && !view.resultText && <Suspense fallback={null}><GroundSpots view={view} camera={stadiumCamera} scouted={(id) => tieredScouted.current[id] ?? null} own={ownSideControls(i, aiTeamId)} /></Suspense>}
              {view.fieldPresentation && view.innings.length > 0 && <MatchCanvas presentation={view.fieldPresentation} activeIndex={view.activeIndex} motionMode={highlightMotion} quiet={momentBatching} leadInMs={inGround ? STADIUM_LEAD_MS : 0} bowled={stage?.map} />}
            </MatchTabPanel>
            {view.resultText && <MatchTabPanel id="report" tab={tab}>
          {view.phase === "COMPLETE" && superOver && (
            <SuperOverPanel
              view={superOver}
              aiTeamId={aiTeamId}
              busy={busy || fatal || Boolean(persistence?.readOnly)}
              onStart={() => send({ type: "SUPER_OVER", action: { kind: "START" } })}
              onCommand={(command) => send({ type: "SUPER_OVER", action: { kind: "COMMAND", command } })}
            />
          )}
          {view.resultText && (
            <section className="result">
              <div className="result-stage">
                {graphicsQuality !== "map" && <StillGround scene="empty" ground={view.ground} format={view.format} innings={view.activeIndex} clubs={view.teams.map((t) => ({ teamId: t.id, name: t.name, colours: t.colours }))} />}
                <h2>{view.resultText}</h2>
                <MatchUp height={160} clubs={view.teams.map((t) => ({ teamId: t.id, name: t.name, colours: t.colours }))} />
              </div>
              <p>
                The full scorecard is in the Scorecard tab.
              </p>
              <Suspense fallback={null}><MomentLine match={view.matchId} line={view.moment === null ? "" : view.moment?.report} /></Suspense>
              {view.matchAward && (
                <div
                  className="match-award-box"
                  data-testid="match-award-panel"
                >
                  <div className="match-award-head">
                    <strong>Player of the Match</strong>
                  </div>
                  {view.matchAward.status === "AWARDED" && view.matchAward.winnerPlayerId ? (
                    <>
                      <p data-testid="match-award-winner">
                        <strong>
                          {view.names[view.matchAward.winnerPlayerId] ?? view.matchAward.winnerPlayerId}
                        </strong>{" "}
                        (
                        {view.teams.find((t) => t.id === view.matchAward?.winnerTeamId)?.name ??
                          view.matchAward.winnerTeamId}
                        {view.matchAward.fromLosingTeam ? " · losing side" : ""}) ·{" "}
                        {((view.matchAward.scoreTotalX100 ?? 0) / 100).toFixed(1)} points
                      </p>
                      <p className="match-award-explain">{plainDisplayText(view.matchAward.explanationText)}</p>
                      {view.matchAward.components && (
                        <p className="match-award-breakdown" data-testid="match-award-breakdown">
                          Bat {(view.matchAward.components.battingPointsX100 / 100).toFixed(1)} · Bowl{" "}
                          {(view.matchAward.components.bowlingPointsX100 / 100).toFixed(1)} · Field{" "}
                          {(view.matchAward.components.fieldingPointsX100 / 100).toFixed(1)} · Result{" "}
                          {(view.matchAward.components.resultBonusX100 / 100).toFixed(1)}
                        </p>
                      )}
                      {view.matchAward.candidates.length > 1 && (
                        <ol className="match-award-candidates">
                          {view.matchAward.candidates.slice(0, 3).map((cand: MatchAwardCandidate) => (
                            <li key={cand.playerId}>
                              {view.names[cand.playerId] ?? cand.playerId} (
                              {view.teams.find((t) => t.id === cand.teamId)?.name ?? cand.teamId}):{" "}
                              {(cand.totalPointsX100 / 100).toFixed(1)} points: {cand.summaryLine}
                            </li>
                          ))}
                        </ol>
                      )}
                    </>
                  ) : (
                    <p data-testid="match-award-winner">{plainDisplayText(view.matchAward.explanationText)}</p>
                  )}
                  <details className="technical-details">
                    <summary>How this award is worked out</summary>
                    <p className="award-notice">{AWARD_NOTICE_TEXT}</p>
                  </details>
                </div>
              )}
              {view.postMatchAnalysis && (
                <PostMatchAnalysisPanel analysis={view.postMatchAnalysis} teamName={tn}
                  focusTeamIds={aiTeamId && captainedTeam ? [captainedTeam] : view.teams.map((t) => t.id)} />
              )}
            </section>
          )}
            </MatchTabPanel>}
            <MatchTabPanel id="tactics" tab={tab}>
          {/* Pavilion B9: what the other side has done in this match and what it still has, from the ledger only. */}
          {limitedOvers && captainedTeam && i && ledger && !view.resultText && (() => {
            const playerSide = i.battingTeamId === captainedTeam ? "BATTING" as const : "BOWLING" as const;
            const watch = oppositionWatch({
              format: view.format === "ODI" ? "ODI" : "T20",
              playerSide,
              batting: ledger.batting,
              bowling: ledger.bowling,
              atCrease: [i.northBatterId ?? null, i.southBatterId ?? null],
              battingElevenSize: view.teams.find((t) => t.id === i.battingTeamId)?.playerIds.length ?? 11,
              names: view.names,
            });
            if (!watch.headline && watch.facts.length === 0) return null;
            return (
              <section className="panel opposition-watch" aria-labelledby="opposition-watch-heading" data-testid="opposition-watch">
                <h2 id="opposition-watch-heading">Opposition: {watch.heading.toLowerCase()}</h2>
                {watch.headline && <p data-testid="opposition-headline"><strong>{watch.headline}</strong></p>}
                {watch.facts.length > 0 && <ul>{watch.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>}
              </section>
            );
          })()}
          {view.phase === "READY" && (
            <Tactics
              key={`${view.revision}`}
              view={view}
              disabled={busy || fatal}
              aiTeamId={aiTeamId}
              hidden={hiddenPlans(view, aiTeamId, (teamId) => delegationForTeam(delegation, teamId))}
              act={act}
            />
          )}
          {/* P1 item 3, stage 1: standing orders, for a T20 or one-day exhibition whose save has a directive journal. */}
          {directives?.format === view.format && captainedTeam && view.phase !== "COMPLETE" && (
            <StandingOrdersPanel
              view={view}
              directives={directives}
              teamId={captainedTeam}
              disabled={busy || fatal || Boolean(persistence?.readOnly)}
              onSave={(teamId, sheet) => { send({ type: "SET_DIRECTIVES", teamId, sheet }); }}
            />
          )}
          {briefingsPref === "shown" && view.tacticalAssistant && (
            <InMatchTacticalAssistantPanel
              assistant={view.tacticalAssistant}
              phase={view.phase}
              busy={busy || fatal || Boolean(persistence?.readOnly)}
              strikerId={striker ?? null}
              activeBowlerId={i?.bowlerId ?? null}
              bowlingTeamId={i?.bowlingTeamId ?? null}
              ownSide={ownSideControls(i, aiTeamId)}
              hidden={hiddenPlans(view, aiTeamId, (teamId) => delegationForTeam(delegation, teamId))}
              onApplyAction={act}
            />
          )}
          {view.livePitch && <Suspense fallback={null}><LivePitch format={view.format} pitch={view.livePitch} /></Suspense>}
          {view.format === "RED_BALL" && view.redBall && (
            <details className="career-panel" data-testid="redball-conditions-panel">
              <summary>Weather and the pitch</summary>
              <p data-testid="redball-conditions-summary">
                Day {view.redBall.day} · {enumLabel(view.redBall.clockPhase ?? "PLAY")} · Time lost to rain today: {Math.round((view.redBall.delaySecondsToday ?? 0) / 60)} minutes{view.redBall.momentSecondsToday ? ` · Lost to the unusual moment: ${view.redBall.momentSecondsToday / 60} minutes` : ""} · {pitchVerdict(view.redBall.seamBp ?? 5000, view.redBall.turnBp ?? 5000).headline}
              </p>
              {view.redBall.forecast && (
                <p data-testid="redball-uncertain-forecast">
                  {view.redBall.forecast.summaryText}
                </p>
              )}
              <p>
                The forecast is a rough guide and does not give away when rain is coming. The weather can be checked only between overs, when play can safely stop.
              </p>
              {view.phase !== "COMPLETE" && view.innings.length > 0 && (
                <div className="actions">
                  <button
                    type="button"
                    disabled={busy || fatal || Boolean(persistence?.readOnly) || !view.redBall.atSafeWeatherBoundary}
                    onClick={() => send({ type: "CHECK_SEEDED_WEATHER" })}
                  >
                    Check the weather
                  </button>
                  <button type="button" disabled={busy || fatal || Boolean(persistence?.readOnly)} onClick={() => act({ kind: "ADD_RAIN_DELAY", payload: { seconds: 1800 } })}>Rain delay, 30 minutes</button>
                  <button type="button" disabled={busy || fatal || Boolean(persistence?.readOnly)} onClick={() => act({ kind: "ADD_RAIN_DELAY", payload: { seconds: 3600 } })}>Rain delay, 60 minutes</button>
                </div>
              )}
            </details>
          )}
            </MatchTabPanel>
            <MatchTabPanel id="field" tab={tab}>
          {view.fieldPresentation && view.innings.length > 0 && (
            <LiveFieldPanel
              presentation={view.fieldPresentation}
              committedFieldSlots={view.fieldSlots}
              outfieldIds={ledger?.outfieldIds ?? []}
              bowlingTeamId={i?.bowlingTeamId ?? null}
              fieldSetByOpposition={!ownSideControls(i, aiTeamId).bowling}
              legalBalls={i?.legalBalls ?? 0}
              names={view.names}
              busy={busy || fatal || Boolean(persistence?.readOnly)}
              pacingMode={highlightPacing}
              onChangePacingMode={setHighlightPacing}
              motionMode={highlightMotion}
              onChangeMotionMode={setHighlightMotion}
              committedWindow={committedWindow}
              cancelSignal={cancelSignal}
              onApplyField={act}
            />
          )}
            </MatchTabPanel>
            <MatchTabPanel id="scorecard" tab={tab}>
            <section className="panel">
              <h2>Scorecard</h2>
              {view.scorecard && <ScorecardExport view={view} />}
              {view.innings.length === 0 && (
                <p>The scorecard starts with the first innings.</p>
              )}
              {view.innings.map((l, index) => (
                <article key={index}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <TeamCrest teamId={l.innings.battingTeamId} name={tn(l.innings.battingTeamId)} colours={view.teams.find((t) => t.id === l.innings.battingTeamId)?.colours ?? []} size={48} decorative />
                    <h3>
                      {tn(l.innings.battingTeamId)} · {l.innings.runs}/
                      {l.innings.wickets} ({overs(l.innings.legalBalls)})
                    </h3>
                  </div>
                  <table className="data-table scorecard-table">
                    <caption>Innings {index + 1} batting</caption>
                    <thead>
                      <tr>
                        <th scope="col">Batter</th>
                        <th scope="col" className="num">Runs</th>
                        <th scope="col" className="num">Balls</th>
                        <th scope="col" className="num">4s</th>
                        <th scope="col" className="num">6s</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(l.batting).map(([id, b]) => (
                        <tr key={id}>
                          <th scope="row">
                            {view.names[id]}
                            <small className="how-out" data-testid="how-out">{batterStatusText(id, l, view.names)}</small>
                          </th>
                          <td className="num">{b.runs}</td>
                          <td className="num">{b.ballsFaced}</td>
                          <td className="num">{b.fours}</td>
                          <td className="num">{b.sixes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p>
                    Extras{" "}
                    {Object.values(l.innings.extras).reduce((a, b) => a + b, 0)}
                    : {([["wides", "wide"], ["noBalls", "no-ball"], ["byes", "bye"], ["legByes", "leg-bye"]] as const).map(([key, word]) => `${l.innings.extras[key]} ${word}${l.innings.extras[key] === 1 ? "" : "s"}`).join(", ")}.
                  </p>
                  <table className="data-table scorecard-table">
                    <caption>Innings {index + 1} bowling</caption>
                    <thead>
                      <tr>
                        <th scope="col">Bowler</th>
                        <th scope="col" className="num">Overs</th>
                        <th scope="col" className="num">Runs</th>
                        <th scope="col" className="num"><abbr title="Wickets">Wkts</abbr></th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(l.bowling)
                        .filter(
                          ([, b]) =>
                            b.legalBalls || b.runsConceded || b.wickets,
                        )
                        .map(([id, b]) => (
                          <tr key={id}>
                            <th scope="row">{view.names[id]}</th>
                            <td className="num">{overs(b.legalBalls)}</td>
                            <td className="num">{b.runsConceded}</td>
                            <td className="num">{b.wickets}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </article>
              ))}
            </section>
            </MatchTabPanel>
            <MatchTabPanel id="commentary" tab={tab}>
            <Suspense fallback={<p>Commentary is loading.</p>}>
            <CommentaryPanel
              entries={view.commentary}
              mode={commentary}
              style={commentaryStyle}
              format={view.format}
              matchKey={view.matchId ?? ""}
              names={view.names}
              drawn={drawnOnTime(view)}
              hidden={hiddenPlans(view, aiTeamId, (teamId) => delegationForTeam(delegation, teamId))}
              windowSize={COMMENTARY_WINDOW}
              showAll={showAllCommentary}
              onToggleShowAll={() => setShowAllCommentary((v) => !v)}
              inspectDisabled={busy || fatal}
              onInspect={(sequence) => {
                const requestId = send({ type: "INSPECT_DELIVERY", inspectorVersion: DELIVERY_INSPECTOR_VERSION, sequence });
                if (!requestId) return;
                inspectRequest.current = requestId;
                setInspector({ sequence, inspection: null });
              }}
            />
            </Suspense>
            <DeliveryInspector
              open={inspector !== null}
              inspection={inspector?.inspection ?? null}
              names={view.names}
              directives={inspector?.directives ?? null}
              umpire={view.commentary[view.commentary.findIndex((e) => e.sequence === inspector?.sequence) - 1]?.eventType === "REVIEW_DECIDED" ? view.commentary[view.commentary.findIndex((e) => e.sequence === inspector?.sequence) - 1]!.text : null}
              scoutedText={(id) => tieredScouted.current[id] ?? null}
              onClose={() => setInspector(null)}
              returnFocus={() => {
                const sequence = inspector?.sequence;
                return sequence === undefined ? null : document.querySelector<HTMLElement>(`[data-testid="why-button"][data-sequence="${sequence}"]`);
              }}
            />
            </MatchTabPanel>
            <MatchTabPanel id="analysis" tab={tab}>
          {view.analytics && <AnalyticsPanel data={view.analytics} names={view.names} hands={view.hands} inningsTeams={view.innings.map((l) => tn(l.innings.battingTeamId))} busy={busy || fatal} rebuild={analyticsRebuild} onRebuild={() => send({ type: "REBUILD_ANALYTICS" })} onCancel={cancelAnalyticsRebuild} />}
              {!view.analytics && <p>The analysis starts with the first ball.</p>}
            </MatchTabPanel>
            <MatchTabPanel id="settings" tab={tab}>
          <section className="match-settings" aria-labelledby="match-settings-heading">
            <h2 id="match-settings-heading">Match settings</h2>
          {preferences}
          <section className="career-match-banner opponent-control" aria-label="Who captains">
            <label htmlFor="ai-opponent-select"><strong>Computer captain</strong></label>{" "}
            <select id="ai-opponent-select" value={aiTeamId ?? ""} disabled={busy || Boolean(persistence?.readOnly) || opponentLocked}
              aria-describedby="ai-opponent-note" onChange={e => changeAiOpponent(e.target.value)}>
              <option value="">None: you captain both teams</option>
              {view.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <span id="ai-opponent-note" data-testid="ai-opponent-note">
              {opponentLocked
                ? scenario
                  ? "In a scenario the opposition is always the computer captain."
                  : tournamentOpponent && !careerLaunch.current
                    ? "In a tournament match the opposition is always the computer captain."
                    : "In a career match the opposition is always the computer captain."
                : "The computer picks this team's batters, bowlers and tactics. You still play each ball."}
            </span>
          </section>
          {(() => {
            const selectedTeam = view.teams.find(team => team.id === delegationTeam) ?? view.teams[0]!;
            const selected = delegationForTeam(delegation, selectedTeam.id);
            const currentProfile = redBallProfileForTeam(delegation, selectedTeam.id);
            const choices: [DelegationCategory, string][] = [
              ["TOSS", "Toss call"],
              ["INNINGS", "Bat or bowl"],
              ["BATTER", "Batter selection"],
              ["BOWLER", "Bowler selection"],
              ["BATTING_PLAN", "Batting plan"],
              ["BOWLING_PLAN", "Bowling plan"],
              ...(view.format !== "T20" ? [["FIELD", "Field placement"]] as [DelegationCategory, string][] : []),
              ...(view.format === "RED_BALL" ? [["DECLARATION", "Declaration"], ["FOLLOW_ON", "Follow-on"], ["NEW_BALL", "New ball"]] as [DelegationCategory, string][] : []),
            ];
            return <details className="career-panel" id="captain-delegation">
              <summary>Let the computer captain help</summary>
              <p>Choose which decisions the computer captain makes for a team. Your choices are saved with the match.</p>
              <label>Team <select aria-label="Team the computer captain helps" value={selectedTeam.id} disabled={busy || fatal} onChange={event => setDelegationTeam(event.currentTarget.value)}>{view.teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
              {view.format === "RED_BALL" && (
                <div>
                  <label>Captaincy style <select aria-label="Captaincy style" value={currentProfile} disabled={busy || fatal || Boolean(persistence?.readOnly)} onChange={event => {
                    const redBallProfile = event.currentTarget.value as RedBallTacticalProfile;
                    send({ type: "SET_DELEGATION", teamId: selectedTeam.id, expectedDelegationRevision: delegation.changes.length, categories: [...selected], redBallProfile });
                  }}>
                    <option value="CONSERVATIVE">Conservative</option>
                    <option value="BALANCED">Balanced</option>
                    <option value="AGGRESSIVE">Aggressive</option>
                  </select></label>
                  <p data-testid="redball-profile-posture">{RED_BALL_PROFILE_DESCRIPTIONS[currentProfile]}</p>
                </div>
              )}
              {aiTeamId === selectedTeam.id && <p>The computer captains this team. To change that, use the setting above.</p>}
              <fieldset disabled={busy || fatal || Boolean(persistence?.readOnly) || aiTeamId === selectedTeam.id}>
                <legend>The computer captain decides</legend>
                {choices.map(([category, label]) => <label key={category}><input type="checkbox" checked={selected.includes(category)} onChange={event => {
                  const categories = event.currentTarget.checked ? [...selected, category] : selected.filter(value => value !== category);
                  send({ type: "SET_DELEGATION", teamId: selectedTeam.id, expectedDelegationRevision: delegation.changes.length, categories, ...(view.format === "RED_BALL" ? { redBallProfile: currentProfile } : {}) });
                }} /> {label}</label>)}
              </fieldset>
            </details>;
          })()}
          </section>
              {audioPanel}
            </MatchTabPanel>
            <MatchTabPanel id="saves" tab={tab}>
              {fileTools}
            </MatchTabPanel>
            <div className="stage-voices">
              {audioPrefs.captionsEnabled && <AudioCaption key={audioSnapshot.lastCaption} caption={audioSnapshot.lastCaption} />}
              {tab === "ground" && commentaryStyle === "lively" && (commentary === "full" || commentary === "detailed") && (
                <Suspense fallback={<div className="ground-talk" />}>
                  <GroundTalk entries={view.commentary} format={view.format} matchKey={view.matchId ?? ""} names={view.names} drawn={drawnOnTime(view)} />
                </Suspense>
              )}
              {voices && commentaryStyle === "lively" && (commentary === "full" || commentary === "detailed") && (
                <Suspense fallback={null}>
                  <CommentatorVoices manager={audioManagerRef.current} quiet={momentBatching} delayMs={timedCalls && stage ? STADIUM_CALL_MS + stage.extraMs : 500} level={audioPrefs.muted ? 0 : audioPrefs.commentaryVolume / 100} entries={view.commentary} format={view.format} matchKey={view.matchId ?? ""} names={view.names} drawn={drawnOnTime(view)} />
                </Suspense>
              )}
            </div>
          </div>
          <div className="match-score" style={callAt}>
          <section
            className="scorestrip" data-match-engine={view.modelId} data-quay={view.ground === "Aster Quay"} data-stage={view.resultText ? "result" : i?.targetToWin ? "chase" : i ? "innings" : "toss"}
            aria-label="Match scoreboard"
            data-testid="scorestrip"
            /* Both sides' kit colours as a thin stripe along the top: the scoreboard is where edited-world colours show. */
            style={{ ...groundArtBackground(view.ground, ART_WASH.scoreboard), ...(view.teams[0]?.colours && view.teams[1]?.colours ? { boxShadow: `inset 0 2px 0 ${view.teams[0].colours[0]}, inset 0 4px 0 ${view.teams[0].colours[1]}, inset 0 6px 0 ${view.teams[1].colours[0]}, inset 0 8px 0 ${view.teams[1].colours[1]}` } : {}) }}
            data-art="true"
          >
            <div>
              <p>
                {view.ground} · {view.format === "RED_BALL" ? "Five-day" : view.format} ·{" "}
                {i ? `Innings ${view.activeIndex + 1}` : "Pre-match"}
              </p>
              <h2>
                {i
                  ? tn(i.battingTeamId)
                  : view.teams.map((t) => t.name).join(" v ")}
              </h2>
              <div className="broadcast-line">{view.teams.filter(team => !i || team.id === i.battingTeamId).map(team => <TeamCrest key={team.id} teamId={team.id} name={team.name} colours={team.colours ?? []} size={i ? 46 : 40} decorative />)}
              <strong className="score" key={i ? `${i.runs}/${i.wickets}` : "toss"}>
                {i ? `${i.runs}/${i.wickets}` : "Ready for the toss"}
              </strong>
              {i && !view.resultText && view.teams.filter((team) => team.id !== i.battingTeamId).map((team) => <span key={team.id} className="score-against" aria-hidden="true">v <TeamCrest teamId={team.id} name={team.name} colours={team.colours ?? []} size={30} decorative /></span>)}
              </div>
              {i && (
                <span className="over">
                  {view.format === "RED_BALL"
                    ? `${overs(i.legalBalls)} ${i.legalBalls === 6 ? "over" : "overs"}`
                    : `${overs(i.legalBalls)} / ${(i.allocatedBalls ?? 120) / 6} overs`}
                </span>
              )}
            </div>
            <div className="target" data-testid="target">
              <span>{view.resultText ? "Result" : i?.targetToWin != null ? "Target" : "Match phase"}</span>
              <strong>{view.resultText ?? i?.targetToWin ?? (i ? `Innings ${view.activeIndex + 1}` : "Pre-match")}</strong>
              {!view.resultText && chaseRuns !== null && (
                <p>
                  {chaseRuns} needed · {chaseBalls === null ? "time remaining" : `${chaseBalls} ${chaseBalls === 1 ? "ball" : "balls"} left`}
                  {chaseBalls !== null && chaseBalls > 0 && (
                    <> · Required rate {((6 * chaseRuns) / chaseBalls).toFixed(2)}</>
                  )}
                </p>
              )}
              {view.activeIndex === 1 && (
                <p>
                  {tn(view.innings[0]!.innings.battingTeamId)}{" "}
                  {view.innings[0]!.innings.runs}/
                  {view.innings[0]!.innings.wickets}
                </p>
              )}
            </div>
          </section>
          {situation && (
            <section className="situation-strip" aria-label="Match situation" data-testid="situation-strip" data-pressure={situation.pressure?.level}>
              <strong data-testid="situation-headline">{situation.headline}</strong>
              {situation.pressure && <span className="situation-pressure" data-testid="situation-pressure">{situation.pressure.label}</span>}
              {situation.facts.map((fact) => <span key={fact}>{fact}</span>)}
              {view.reviews && !view.resultText && <Suspense fallback={null}><ReviewsLeft view={view} reduced={highlightMotion === "REDUCED"} /></Suspense>}
            </section>
          )}
          {/* Pavilion B9: a T20 chase's win chance, from the game's own simulated matches. Kept out of the situation
              strip, which states only what is on the board. Owner direction of 25 November 2026: its calibration is
              uneven in some probability bands, so it is labelled experimental and stays closed until the player opens
              it (no setting is stored). */}
          {view && i && view.format === "T20" && i.targetToWin != null && !view.resultText && (() => {
            // C8: the table measured on this match's own model; none is shown for a model without one (C8B: t20WinChanceTableFor).
            const table = t20WinChanceTableFor(view.modelId);
            const chance = table ? t20ChaseWinChance(Math.max(0, i.targetToWin - i.runs), i.wickets, i.legalBalls + 120 - (i.allocatedBalls ?? 120), table) : null;
            if (chance === null || chance === 0 || chance === 100) return null;
            return (
              <details className="win-chance" data-testid="win-chance">
                <summary>Win chance (experimental)</summary>
                <span data-testid="win-chance-detail">
                  <strong>{tn(i.battingTeamId)} about {chance}%</strong>{" · "}
                  <strong>{tn(i.bowlingTeamId)} about {100 - chance}%</strong>
                  <small> An estimate from this game&apos;s own simulated matches, not real cricket. Less reliable in some ranges.</small>
                </span>
              </details>
            );
          })()}
          <section
            className="active"
            aria-label="Active players"
            data-testid="active"
          >
            <div>
              <span>Batters</span>
              {i ? (
                [i.northBatterId, i.southBatterId].map((id, n) => (
                  <p key={n} className={id ? "active-player" : undefined}>
                    {id ? (
                      <>
                        <PlayerPortrait playerId={id} role={activeRole(view, id)} kit={activeKit(view, id)} club={activeClub(view, id)} size={44} />
                        <strong>{spotName(id, `${view.names[id]}${id === striker ? " *" : ""}`)}</strong>{" "}
                        {ledger!.batting[id]!.runs} (
                        {ledger!.batting[id]!.ballsFaced})
                        {!view.resultText && view.playingStyles?.[id] && (
                          <MatchStyleChip playerId={id} name={view.names[id] ?? id} style={view.playingStyles[id].batting} kind="BATTER" isNew={ledger!.batting[id]!.ballsFaced === 0} record={liveRecord(id)} line={{ runs: ledger!.batting[id]!.runs }} onOpen={chipOpener(id)} openDisabled={busy || fatal || batchState !== "idle"} />
                        )}
                      </>
                    ) : (
                      view.resultText ? "Innings closed" : "Awaiting selection"
                    )}
                  </p>
                ))
              ) : (
                <p>Awaiting innings choice</p>
              )}
            </div>
            <div>
              <span data-testid="bowler-card-label">{bowlerCardLabel(view, i?.bowlerId ?? null)}</span>
              <p className={i?.bowlerId ? "active-player" : undefined}>
                {i?.bowlerId && <PlayerPortrait playerId={i.bowlerId} role="BOWLER" kit={activeKit(view, i.bowlerId)} club={activeClub(view, i.bowlerId)} size={44} />}
                <strong>
                  {i?.bowlerId ? spotName(i.bowlerId, view.names[i.bowlerId] ?? i.bowlerId) : view.resultText ? "Innings closed" : "Awaiting selection"}
                </strong>
                {(() => {
                  const bowlerId = i?.bowlerId;
                  const bowlerStyle = bowlerId ? view.playingStyles?.[bowlerId]?.bowling : undefined;
                  if (!bowlerId || !bowlerStyle || view.resultText) return null;
                  return <MatchStyleChip playerId={bowlerId} name={view.names[bowlerId] ?? bowlerId} style={bowlerStyle} kind="BOWLER" isNew={(ledger!.bowling[bowlerId]?.legalBalls ?? 0) === 0} record={liveRecord(bowlerId)} line={{ wickets: ledger!.bowling[bowlerId]?.wickets ?? 0 }} onOpen={chipOpener(bowlerId)} openDisabled={busy || fatal || batchState !== "idle"} />;
                })()}
              </p>
              {i?.bowlerId && (
                <p>
                  {overs(ledger!.bowling[i.bowlerId]!.legalBalls)} {ledger!.bowling[i.bowlerId]!.legalBalls === 6 ? "over" : "overs"} ·{" "}
                  {ledger!.bowling[i.bowlerId]!.wickets}/
                  {ledger!.bowling[i.bowlerId]!.runsConceded}
                </p>
              )}
            </div>
            <div>
              <span>Match status</span>
              <p>
                {view.resultText ??
                  (view.format === "RED_BALL" && view.redBall
                    ? `Day ${view.redBall.day} · ${String(Math.floor(view.redBall.localSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((view.redBall.localSeconds % 3600) / 60)).padStart(2, "0")}${view.redBall.finalHourActive ? ` · final hour ${view.redBall.finalHourBallsRemaining} balls` : ""}`
                    : i?.freeHitPending
                      ? "Free hit next ball"
                      : i && i.legalBalls < 36
                        ? "Powerplay: only 2 allowed outside the circle"
                        : aiTeamId ? `The computer captains ${tn(aiTeamId)}` : "You captain both teams")}
              </p>
            </div>
          </section>
            <LastSix view={view} />
          </div>
          <div className="match-dock" data-highlights={highlights ? "true" : undefined} data-picking={picking ? "true" : undefined}>
          {guided && <GuidedCoach view={view} yourMove={playerDecides} onEnd={() => { try { localStorage.removeItem(GUIDED_MATCH_KEY); } catch { /* ignore */ } setGuided(false); }} />}
          {highlights && pacePanel}
          <section
            className="decision"
            id="decision"
            data-coached={guided && view.phase !== "COMPLETE" && playerDecides ? "true" : undefined}
            aria-busy={busy || aiStepPending}
            data-phase={view.phase}
            data-revision={view.revision}
          >
            <div className="decision-top">
              <div>
                <p className="eyebrow">{view.phase === "COMPLETE" && view.resultText ? "FULL TIME" : "NEXT DECISION"}</p>
                <h2 ref={decisionRef} tabIndex={-1}>
                  {view.phase === "COMPLETE" && view.resultText ? view.resultText : view.nextDecision}
                </h2>
              </div>
              {/* CP13: not a live region. Announcing "Applying…" and "Up to date" on every ball doubled what a screen reader
                  said per delivery; the panel's aria-busy carries the state and the decision heading or the ball's
                  caption says what changed. */}
              <span className="working">
                {batchState === "stopping" ? "Stopping after this ball…" : busy || aiStepPending ? "Applying…" : "Up to date"}
              </span>
            </div>
            {view.reviews && <Suspense fallback={null}><MatchReviews view={view} aiTeamId={aiTeamId} busy={busy} closed={fatal || Boolean(persistence?.readOnly)} quiet={momentBatching || playingPassage} onGround={inGround && tab === "ground"} reduced={highlightMotion === "REDUCED"} extraMs={stage?.extraMs ?? 0} hold={reviewHold} answer={answerReview} /></Suspense>}
            {batchState !== "idle" && <button type="button" disabled={batchState === "stopping"} onClick={stopAdvance}>Stop simulation</button>}
            {keyMoment && !batchState.startsWith("run") && <p role="status" className="key-moment" data-testid="key-moment">Key moment: {keyMoment}</p>}
            {/* CP13: progress during a run is shown, not announced: as a live region it spoke once per saved chunk. */}
            {captainRefusal && <p role="status" className="routine-note" data-testid="captain-refusal">{captainRefusal}</p>}
            {batchProgress && !(view.phase === "COMPLETE" && view.resultText) && <p className="batch-progress" data-events={`${batchProgress.from}-${batchProgress.to}`}>Play is saved as it goes.</p>}
            <fieldset disabled={busy || aiStepPending || fatal || persistence?.readOnly}>
              <legend className="sr-only">Match decisions</legend>
              {view.phase === "TOSS" && (
                <div className="actions">
                  <button
                    onClick={() =>
                      act({
                        kind: "CALL_TOSS",
                        payload: {
                          teamId: view.decisionTeamId!,
                          call: "HEADS",
                        },
                      })
                    }
                  >
                    Call heads
                  </button>
                  <button
                    onClick={() =>
                      act({
                        kind: "CALL_TOSS",
                        payload: {
                          teamId: view.decisionTeamId!,
                          call: "TAILS",
                        },
                      })
                    }
                  >
                    Call tails
                  </button>
                  <small className="recommended-note">A coin toss: neither call is better, so no choice is recommended.</small>
                </div>
              )}
              {view.phase === "AWAITING_INNINGS" && (
                <div className="actions">
                  <button
                    data-recommended={view.recommendation?.innings === "BAT" ? "true" : undefined}
                    aria-describedby={view.recommendation?.innings === "BAT" ? "recommended-bat-first" : undefined}
                    onClick={() =>
                      act({
                        kind: "CHOOSE_INNINGS",
                        payload: {
                          teamId: view.decisionTeamId!,
                          choice: "BAT",
                        },
                      })
                    }
                  >
                    Bat first
                  </button>
                  {view.recommendation?.innings === "BAT" && <RecommendedTag id="recommended-bat-first" />}
                  <button
                    data-recommended={view.recommendation?.innings === "BOWL" ? "true" : undefined}
                    aria-describedby={view.recommendation?.innings === "BOWL" ? "recommended-bowl-first" : undefined}
                    onClick={() =>
                      act({
                        kind: "CHOOSE_INNINGS",
                        payload: {
                          teamId: view.decisionTeamId!,
                          choice: "BOWL",
                        },
                      })
                    }
                  >
                    Bowl first
                  </button>
                  {view.recommendation?.innings === "BOWL" && <RecommendedTag id="recommended-bowl-first" />}
                </div>
              )}
              {view.phase === "AWAITING_FOLLOW_ON" && (
                <div className="actions">
                  <button
                    data-recommended={view.recommendation?.followOn === true ? "true" : undefined}
                    aria-describedby={view.recommendation?.followOn === true ? "recommended-enforce" : undefined}
                    onClick={() =>
                      act({
                        kind: "CHOOSE_FOLLOW_ON",
                        payload: {
                          teamId: view.decisionTeamId!,
                          enforce: true,
                        },
                      })
                    }
                  >
                    Enforce follow-on
                  </button>
                  {view.recommendation?.followOn === true && <RecommendedTag id="recommended-enforce" />}
                  <button
                    data-recommended={view.recommendation?.followOn === false ? "true" : undefined}
                    aria-describedby={view.recommendation?.followOn === false ? "recommended-bat-again" : undefined}
                    onClick={() =>
                      act({
                        kind: "CHOOSE_FOLLOW_ON",
                        payload: {
                          teamId: view.decisionTeamId!,
                          enforce: false,
                        },
                      })
                    }
                  >
                    Bat again
                  </button>
                  {view.recommendation?.followOn === false && <RecommendedTag id="recommended-bat-again" />}
                </div>
              )}
              {limitedOvers && !scenario && captainedTeam && (
                <div className="routine-picks" data-testid="routine-picks">
                  <label>
                    <input
                      type="checkbox"
                      checked={routinePicks}
                      onChange={(e) => { setRoutinePicks(e.currentTarget.checked); writeRoutinePicks(e.currentTarget.checked); }}
                    />{" "}
                    Computer makes routine batter and bowler picks; you choose at key moments
                  </label>
                  {routineDecision?.moment.key && routinePicks && <p className="routine-key" data-testid="routine-key">{routineDecision.moment.reason} Your choice.</p>}
                  {/* When play is ready to go on, the note takes the advance hint's line instead (below), so the decision
                      still fits the first screen at 1366 by 768 (dugout-view.spec, hosted Windows run 45466265308). */}
                  {routineNote && view.advanceReason && <p role="status" className="routine-note" data-testid="routine-note">{routineNote}</p>}
                </div>
              )}
              {(view.phase === "AWAITING_BATTER" ||
                view.phase === "AWAITING_BOWLER") && (
                <PickList
                  key={`${view.phase}:${view.revision}`}
                  view={view}
                  narrow={narrow || highlights}
                  phone={narrow}
                  highlights={highlights}
                  recent={recentScores}
                  career={Boolean(careerLaunch.current)}
                  nextInOrder={nextInOrder}
                  onPick={(id) =>
                    act(
                      view.phase === "AWAITING_BATTER"
                        ? { kind: "SET_BATTER", payload: { teamId: view.decisionTeamId!, playerId: id } }
                        : { kind: "SET_BOWLER", payload: { teamId: view.decisionTeamId!, bowlerId: id } },
                    )
                  }
                />
              )}
              {view.phase === "READY" && view.format === "RED_BALL" && i && (
                <div className="actions redball-actions">
                  <button
                    data-recommended={view.recommendation?.declare ? "true" : undefined}
                    aria-describedby={view.recommendation?.declare ? "recommended-declare" : undefined}
                    onClick={() =>
                      act({
                        kind: "DECLARE",
                        payload: { teamId: i.battingTeamId },
                      })
                    }
                  >
                    Declare innings
                  </button>
                  {view.recommendation?.declare && <RecommendedTag id="recommended-declare" />}
                  <button
                    disabled={!view.redBall?.newBallAvailable}
                    data-recommended={view.recommendation?.newBall ? "true" : undefined}
                    aria-describedby={view.recommendation?.newBall ? "recommended-new-ball" : undefined}
                    onClick={() =>
                      act({
                        kind: "TAKE_NEW_BALL",
                        payload: { teamId: i.bowlingTeamId },
                      })
                    }
                  >
                    Take new ball
                  </button>
                  {view.recommendation?.newBall && <RecommendedTag id="recommended-new-ball" />}
                </div>
              )}
              {view.phase === "READY" && striker && i?.bowlerId && (
                <DuelCard
                  batter={{ name: view.names[striker] ?? "", line: `${ledger!.batting[striker]!.runs} (${ledger!.batting[striker]!.ballsFaced})`,
                    portrait: <PlayerPortrait playerId={striker} role={activeRole(view, striker)} kit={activeKit(view, striker)} club={activeClub(view, striker)} size={112} /> }}
                  bowler={{ name: view.names[i.bowlerId] ?? "", line: `${ledger!.bowling[i.bowlerId]!.wickets}/${ledger!.bowling[i.bowlerId]!.runsConceded}`,
                    portrait: <PlayerPortrait playerId={i.bowlerId} role="BOWLER" kit={activeKit(view, i.bowlerId)} club={activeClub(view, i.bowlerId)} size={112} /> }}
                />
              )}
              {view.phase === "COMPLETE" && view.resultText ? (
                <ResultMoment
                  view={view}
                  superOverPending={Boolean(superOver && superOver.phase !== "COMPLETE")}
                  hasOwnExit={Boolean(careerLaunch.current) || Boolean(scenario)}
                  onNewMatch={() => send({ type: "BOOT", fresh: true })}
                  focusTeamId={aiTeamId && captainedTeam ? captainedTeam : null}
                  onContinue={careerLaunch.current ? returnToCareer : null}
                  onScorecard={() => openTab("scorecard", true)}
                />
              ) : (
              <div className="advance" data-testid="advance-controls">
                {/* CP03: one primary pair (ball by ball, or to the end of the over), then the longer skips as a labelled
                    secondary group. Same buttons, handlers and names as before; only their grouping and weight changed. */}
                {ballPanel ? duelParts && <duelParts.BallButtons panel={ballPanel} keys={matchKeys} onPress={pressBall} onCall={callBall} onAcross={bothSides ? goAcross : undefined} /> : plan && !(view.duel?.choice && plan.side === "BOWLING") && <PlanButtons plan={plan} keys={matchKeys} onChoose={choosePlan} onAcross={bothSides && duelParts ? goAcross : undefined} />}
                <div className="advance-primary">
                  <Keyed hint={matchKeys ? "Space" : undefined}>
                  <button
                    className="primary"
                    disabled={!!view.advanceReason}
                    aria-describedby="advance-reason"
                    aria-keyshortcuts={matchKeys ? "Space" : undefined}
                    onClick={() =>
                      act({ kind: "ADVANCE", payload: { scope: "DELIVERY" } })
                    }
                  >
                    Next delivery
                  </button>
                  </Keyed>
                  <Keyed hint={matchKeys ? "O" : undefined}>
                  <button
                    className="advance-strong"
                    disabled={!!view.advanceReason}
                    aria-describedby="advance-reason"
                    aria-keyshortcuts={matchKeys ? "O" : undefined}
                    onClick={finishOver}
                  >
                    Finish over
                  </button>
                  </Keyed>
                  {!view.advanceReason && i && <small className="advance-effect" data-testid="advance-effect">{advanceEffectText(i.legalBalls)}</small>}
                </div>
                <div className="advance-skip" role="group" aria-labelledby="advance-skip-label">
                  <span id="advance-skip-label" className="advance-skip-label">Skip ahead</span>
                  {limitedOvers && (
                    <button
                      data-testid="next-key-moment"
                      disabled={!!view.advanceReason}
                      aria-describedby="advance-reason"
                      onClick={() => advanceTo("KEY")}
                    >
                      Next key moment
                    </button>
                  )}
                  <button disabled={!!view.advanceReason} onClick={() => advanceTo("DECISION")}>Next decision</button>
                  <button disabled={!!view.advanceReason} onClick={() => advanceTo("INNINGS")}>Finish innings</button>
                  <button disabled={!!view.advanceReason} onClick={() => advanceTo("MATCH")}>Finish match</button>
                </div>
                <span id="advance-reason">
                  {view.advanceReason ||
                    (routineNote ? <span role="status" className="routine-note" data-testid="routine-note">{routineNote}</span> : "Each option stops at your own decisions.")}
                </span>
              </div>
              )}
            </fieldset>
          </section>
          {!highlights && view.phase !== "COMPLETE" && pacePanel}
          {careerLaunch.current && careerLaunchRoute(careerLaunch.current) !== "#tiered-career" && !view.resultText && onInspectCareer && <button type="button" disabled={busy || fatal} onClick={() => onInspectCareer(careerLaunch.current?.launchVersion === "LC_CAREER_USER_MATCH_LAUNCH_V3_ROSTER")}>Inspect career</button>}
          </div>
        </>
      )}
      {!view && audioPanel}
      {!view && fileTools}
    </main>
  );
}
/**
 * The gameplay model a new standalone exhibition names in its START: for T20, calibrated-t20-05 with the world's clubs
 * (ADR 051) and calibrated-t20-03 with an imported roster; calibrated-odi-01 for one-day (ADR 045 with the world's
 * clubs; ADR 047 with an imported roster too); none for red-ball (synthetic-alpha-01).
 */
function exhibitionModel(format: "T20" | "ODI" | "RED_BALL", rosterStaged: boolean): typeof GAMEPLAY_T20_MODEL_ID | typeof CALIBRATED_T20_05_MODEL_ID | typeof GAMEPLAY_ODI_MODEL_ID | null {
  if (format === "T20") return rosterStaged ? GAMEPLAY_T20_MODEL_ID : CALIBRATED_T20_05_MODEL_ID;
  if (format === "ODI") return GAMEPLAY_ODI_MODEL_ID;
  return null;
}

function Setup({
  catalog,
  world,
  busy,
  showBriefings,
  rosterStaged = false,
  editable = false,
  start,
  onQuickStart,
}: {
  catalog: Catalog;
  world: WorldPack;
  busy: boolean;
  showBriefings: boolean;
  /** ADR 048: an imported roster keeps calibrated-t20-03 for T20, so the set-up names the engine accordingly. */
  rosterStaged?: boolean;
  /** Player Editor stage E2a: a pencil beside each player of the world's clubs opens him in the editor. */
  editable?: boolean;
  start: (
    format: "T20" | "ODI" | "RED_BALL",
    teams: [Selection, Selection],
    ground: string,
  ) => void;
  /** Called once, just before a quick or guided match starts, with the side the computer should captain. */
  onQuickStart?: (opponentTeamId: string) => void;
}) {
  const [format, setFormat] = useState<"T20" | "ODI" | "RED_BALL">(() => world.rulesIds.includes("LC_T20_01") ? "T20" : world.rulesIds.includes("LC_ODI_01") ? "ODI" : "RED_BALL");
  // A calibrated-t20-05 match has its own suggestion for some sides; one-day and five-day matches keep the usual one.
  const offered = (teamId: string, forFormat: typeof format): Selection => {
    const t = catalog.teams.find((team) => team.id === teamId)!;
    return structuredClone(forFormat === "T20" ? t.suggestedT2005 ?? t.suggested : t.suggested);
  };
  const [teams, setTeams] = useState<[Selection, Selection]>(() => [offered(catalog.teams[0]!.id, format), offered(catalog.teams[1]!.id, format)]);
  const [ground, setGround] = useState(catalog.grounds[0]!.id);
  /** An eleven still as it was suggested follows the format; one the person has changed is left alone. */
  function chooseFormat(next: typeof format) {
    setTeams((prev) => prev.map((s) => (JSON.stringify(s) === JSON.stringify(offered(s.teamId, format)) ? offered(s.teamId, next) : s)) as [Selection, Selection]);
    setFormat(next);
  }
  const reasons = teams
    .map((s, index) => {
      const t = catalog.teams.find((t) => t.id === s.teamId)!;
      const selected = t.players.filter((p) => s.playerIds.includes(p.id));
      return s.playerIds.length !== 11
        ? `Side ${index + 1}: select exactly 11 players (${s.playerIds.length}/11).`
        : !s.playerIds.includes(s.captainId)
          ? `Side ${index + 1}: select a captain in the XI.`
          : !selected.some((p) => p.id === s.keeperId && p.role === "KEEPER")
            ? `Side ${index + 1}: select an eligible keeper in the XI.`
            : selected.filter((p) => p.canBowl && p.id !== s.keeperId).length <
                5
              ? `Side ${index + 1}: select at least five bowlers.`
              : "";
    })
    .filter(Boolean);
  if (teams[0].teamId === teams[1].teamId)
    reasons.push("Choose two different teams.");
  // Quick match from the title screen: start with the suggested XIs once, if they are valid (owner order, step 2).
  const quickStarted = useRef(false);
  useEffect(() => {
    if (quickStarted.current || busy) return;
    let at = 0;
    try { at = Number(sessionStorage.getItem(QUICK_MATCH_KEY) ?? 0); sessionStorage.removeItem(QUICK_MATCH_KEY); } catch { /* ignore */ }
    quickStarted.current = true;
    if (at > 0 && Date.now() - at < 60_000 && reasons.length === 0) {
      // The player captains the first side; the tactical captain plays the second (the player can change this in the match).
      onQuickStart?.(teams[1].teamId);
      start(format, teams, ground);
    }
  }, [busy]);
  const selectedGround =
    world.grounds.find((item) => item.groundId === ground) ?? world.grounds[0]!;
  const preMatchBriefing = useMemo(() => {
    if (teams[0].teamId === teams[1].teamId) return null;
    const buildSide = (sel: Selection) => {
      const team = catalog.teams.find((candidate) => candidate.id === sel.teamId)!;
      return {
        teamId: team.id,
        teamName: team.name,
        players: team.players.map((p) => {
          const wp = world.players.find((candidate) => candidate.playerId === p.id);
          return {
            playerId: p.id,
            name: p.name,
            role: (wp?.role ?? p.role) as "BATTER" | "BOWLER" | "ALLROUNDER" | "KEEPER",
            batHand: p.batHand ?? wp?.batHand ?? ("R" as const),
            bowlingStyle: wp?.bowlingStyle ?? null,
          };
        }),
      };
    };
    return projectPreMatchBriefing({
      format,
      ground: {
        groundId: selectedGround.groundId,
        name: selectedGround.name,
        pitchPrior: {
          seamBp: selectedGround.pitchPrior.seamBp,
          turnBp: selectedGround.pitchPrior.turnBp,
        },
      },
      teams: [buildSide(teams[0]), buildSide(teams[1])],
      selections: teams,
    });
  }, [catalog, format, selectedGround, teams, world]);
  function update(index: number, s: Selection) {
    setTeams(
      (prev) =>
        prev.map((old, i) => (i === index ? s : old)) as [Selection, Selection],
    );
  }
  return (
    <section className="setup">
      {/* The match-up banner: both crests over the chosen ground's art. Decorative: the selects below carry the names. */}
      <div className="setup-hero" aria-hidden="true" data-art="true" >
        <StillGround scene="empty" ground={selectedGround.name} format={format} clubs={teams.map((sel) => world.teams.find((t) => t.teamId === sel.teamId) ?? { teamId: sel.teamId, name: sel.teamId })} />
        <MatchUp height={160} clubs={teams.map((sel) => {
          const team = world.teams.find((candidate) => candidate.teamId === sel.teamId);
          return { teamId: sel.teamId, name: team?.name ?? sel.teamId, colours: team?.colours };
        })} />
      </div>
      <fieldset disabled={busy}>
        <legend>Choose teams and XIs</legend>
        <label>
          Format{" "}
          <select
            aria-label="Format"
            value={format}
            onChange={(e) =>
              chooseFormat(e.target.value as "T20" | "ODI" | "RED_BALL")
            }
          >
            <option value="T20" disabled={!world.rulesIds.includes("LC_T20_01")}>T20 · 20 overs</option>
            <option value="ODI" disabled={!world.rulesIds.includes("LC_ODI_01")}>ODI · 50 overs</option>
            <option value="RED_BALL" disabled={!world.rulesIds.includes("LC_RED5_01")}>Red ball · five days</option>
          </select>
        </label>
        {/* Rollout step 2: which match engine this exhibition will record. Shown before the match starts. */}
        <EngineNote className="setup-engine-note" testId="setup-match-engine" lead="Played on" modelId={exhibitionModel(format, rosterStaged) ?? "synthetic-alpha-01"} />
        <label>
          Ground{" "}
          <select
            aria-label="Ground"
            value={ground}
            onChange={(e) => setGround(e.target.value)}
          >
            {catalog.grounds.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <PitchInspection ground={world.grounds.find((item) => item.groundId === ground)} format={format} />
        {showBriefings && preMatchBriefing && (
          <PreMatchBriefingPanel
            briefing={preMatchBriefing}
            focusTeamId={teams[0].teamId}
          />
        )}
        {/* The button comes with the lists: one that is there first moves when they arrive, and a press on it is lost. */}
        <React.Suspense fallback={<p role="status">Loading the squads...</p>}>
        <div className="team-grid">
          {teams.map((s, index) => {
            const t = catalog.teams.find((t) => t.id === s.teamId)!;
            return (
              <div className="panel" key={index}>
                <label>
                  {index === 0 ? "Your team" : "Opponent"}
                  <select
                    aria-label={index === 0 ? "Your team" : "Opponent"}
                    value={s.teamId}
                    onChange={(e) =>
                      update(
                        index,
                        offered(e.target.value, format),
                      )
                    }
                  >
                    {catalog.teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <h3>
                  Playing XI <span>{s.playerIds.length}/11</span>
                </h3>
                <SetupSquad squad={t} selection={s} other={teams[1 - index]!} groundId={ground} world={world} format={format} modelId={exhibitionModel(format, rosterStaged)} editable={editable} label={`side ${index + 1}`} onChange={(playerIds) => update(index, { ...s, playerIds })} />
                <div className="roles">
                  <label>
                    Captain, side {index + 1}
                    <select
                      aria-label={`Captain, side ${index + 1}`}
                      value={
                        s.playerIds.includes(s.captainId) ? s.captainId : ""
                      }
                      onChange={(e) =>
                        update(index, { ...s, captainId: e.target.value })
                      }
                    >
                      <option value="">Choose captain</option>
                      {t.players
                        .filter((p) => s.playerIds.includes(p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Keeper, side {index + 1}
                    <select
                      aria-label={`Keeper, side ${index + 1}`}
                      value={s.playerIds.includes(s.keeperId) ? s.keeperId : ""}
                      onChange={(e) =>
                        update(index, { ...s, keeperId: e.target.value })
                      }
                    >
                      <option value="">Choose keeper</option>
                      {t.players
                        .filter(
                          (p) =>
                            p.role === "KEEPER" && s.playerIds.includes(p.id),
                        )
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
        <p>
          The suggested XIs are already picked, so change them only if you want
          to. Every decision in the match is yours.
        </p>
        <button
          className="primary"
          disabled={reasons.length > 0}
          aria-describedby="setup-reasons"
          onClick={() => start(format, teams, ground)}
        >
          Confirm XIs and start
        </button>
        </React.Suspense>
        <div id="setup-reasons" role="status">
          {reasons.map((r) => (
            <p key={r}>{r}</p>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
/** Marks the computer captain's choice. The player's own click is still the command that is sent. */
function RecommendedTag({ id }: { id: string }) {
  return (
    <small id={id} className="recommended-tag" title="The computer captain's choice. You decide.">
      Recommended
    </small>
  );
}
function Tactics({
  view,
  disabled,
  aiTeamId,
  hidden,
  act,
}: {
  view: View;
  disabled: boolean;
  /** The side the computer captain runs, or null when the person runs both sides. */
  aiTeamId: string | null;
  /** The other captain's plans for the ball to come: never shown in the closed controls. */
  hidden: HiddenPlans;
  act: (a: Action) => void;
}) {
  const i = view.innings[view.activeIndex]!.innings;
  // The plan's own fields: after a change within the over the view's plan also carries the event's `type`, which the
  // command schema refuses, and this editor remounts at every revision.
  const [bowling, setBowling] = useState(() => bowlingPlanFields(view.bowlingPlan!));
  const [field, setField] = useState(view.fieldSlots);
  // Own-side controls: the person sets plans only for the side they manage; the computer captain sets the other's.
  const own = ownSideControls(i, aiTeamId);
  const battingNote = own.batting ? undefined : "tactics-batting-owner";
  const bowlingNote = own.bowling ? undefined : "tactics-bowling-owner";
  return (
    <section className="tactics panel">
      <h2>Tactics</h2>
      <fieldset disabled={disabled}>
        <legend className="sr-only">Tactics</legend>
        <div className="tactic-grid">
          <div>
            <h3>Batting aggression</h3>
            {battingNote && (
              <small id={battingNote} className="control-owner-note" data-testid="batting-owner-note">
                {OPPOSITION_CAPTAIN_NOTE}: {view.teams.find((t) => t.id === i.battingTeamId)?.name ?? "the opposition"} chooses its batters' aggression.
              </small>
            )}
            {[i.northBatterId, i.southBatterId]
              .filter((id): id is string => !!id)
              .map((id) => (
                <label key={id}>
                  {view.names[id]}
                  <select
                    aria-label={`Aggression for ${view.names[id]}`}
                    aria-describedby={battingNote}
                    disabled={!own.batting}
                    value={hidden.batting ? "" : view.battingPlans[id]?.aggression ?? 2}
                    onChange={(e) =>
                      act({
                        kind: "SET_BATTING_PLAN",
                        payload: {
                          playerId: id,
                          aggression: Number(e.target.value),
                          intent: view.battingPlans[id]?.intent ?? "NORMAL",
                        },
                      })
                    }
                  >
                    {hidden.batting && <option value="">{HIDDEN_PLAN}</option>}
                    {!hidden.batting && [
                      "0 · Defend",
                      "1 · Cautious",
                      "2 · Balanced",
                      "3 · Positive",
                      "4 · Attack",
                    ].map((name, n) => (
                      <option key={n} value={n}>
                        {name}
                        {view.recommendation?.aggression?.playerId === id && view.recommendation.aggression.level === n ? " (recommended)" : ""}
                      </option>
                    ))}
                  </select>
                  {own.batting && view.recommendation?.aggression?.playerId === id && (
                    <small className="recommended-tag" data-testid="recommended-aggression" title="The computer captain's choice. You decide.">
                      Recommended: {["Defend", "Cautious", "Balanced", "Positive", "Attack"][view.recommendation.aggression.level] ?? view.recommendation.aggression.level}
                    </small>
                  )}
                </label>
              ))}
          </div>
          <div>
            <h3>Bowling plan</h3>
            {bowlingNote && (
              <small id={bowlingNote} className="control-owner-note" data-testid="bowling-owner-note">
                {OPPOSITION_CAPTAIN_NOTE}: {view.teams.find((t) => t.id === i.bowlingTeamId)?.name ?? "the opposition"} sets its bowling plan and field.
              </small>
            )}
            <label>
              Variation
              <select aria-label="Variation" value="stock" disabled>
                <option value="stock">{view.duel ? own.bowling ? "Set beside Next delivery" : "The bowler chooses" : "Stock ball"}</option>
              </select>
            </label>
            <small data-testid={view.duel ? "ball-choice-note" : undefined}>{view.duel ? `The bowler chooses each ball.${!own.bowling ? "" : own.batting ? " To call one, press Bowling beside Next delivery, then Call a ball." : " To call one, press Call a ball beside Next delivery."}` : "Only the stock ball is available for now."}</small>
            <label>
              Effort
              <select
                aria-label="Effort"
                aria-describedby={bowlingNote}
                disabled={!own.bowling}
                value={hidden.bowling ? "" : bowling.effort}
                onChange={(e) =>
                  setBowling({
                    ...bowling,
                    effort: e.target.value as typeof bowling.effort,
                  })
                }
              >
                {hidden.bowling ? <option value="">{HIDDEN_PLAN}</option> : ["CONSERVE", "NORMAL", "MAXIMUM"].map((v) => (
                  <option key={v} value={v}>{enumLabel(v)}{view.recommendation?.bowling?.effort === v ? " (recommended)" : ""}</option>
                ))}
              </select>
            </label>
            <label>
              Line
              <select
                aria-label="Line"
                aria-describedby={bowlingNote}
                disabled={!own.bowling}
                value={hidden.bowling ? "" : bowling.line}
                onChange={(e) =>
                  setBowling({
                    ...bowling,
                    line: e.target.value as typeof bowling.line,
                  })
                }
              >
                {hidden.bowling ? <option value="">{HIDDEN_PLAN}</option> : ["OFF", "STUMPS", "LEG"].map((v) => (
                  <option key={v} value={v}>{enumLabel(v)}</option>
                ))}
              </select>
            </label>
            {!view.duel && <label>
              Length
              <select
                aria-label="Length"
                aria-describedby={bowlingNote}
                disabled={!own.bowling}
                value={hidden.bowling ? "" : bowling.length}
                onChange={(e) =>
                  setBowling({
                    ...bowling,
                    length: e.target.value as typeof bowling.length,
                  })
                }
              >
                {hidden.bowling ? <option value="">{HIDDEN_PLAN}</option> : ["YORKER", "FULL", "GOOD", "SHORT"].map((v) => (
                  <option key={v} value={v}>{enumLabel(v)}{view.recommendation?.bowling?.length === v ? " (recommended)" : ""}</option>
                ))}
              </select>
            </label>}
            {own.bowling && view.recommendation?.bowling && (
              <small className="recommended-tag" data-testid="recommended-bowling" title="The computer captain's choice. You decide.">
                Recommended: {!view.duel && `${view.recommendation.bowling.length.toLowerCase()} length, `}{view.recommendation.bowling.effort.toLowerCase()} effort
              </small>
            )}
            <button
              disabled={!own.bowling}
              aria-describedby={bowlingNote}
              onClick={() =>
                act({ kind: "SET_BOWLING_PLAN", payload: bowling })
              }
            >
              Apply bowling plan
            </button>
          </div>
          <div>
            <h3>The field</h3>
            <p>
              {i.legalBalls < 36 ? "Powerplay: 2" : "After powerplay: 5"}{" "}
              at most outside the circle, and one fielder to a position.
            </p>
            {field.map((slot, n) => (
              <label key={slot.playerId}>
                {view.names[slot.playerId]}
                <select
                  aria-label={`Field for ${view.names[slot.playerId]}`}
                  aria-describedby={bowlingNote}
                  disabled={!own.bowling}
                  value={slot.slotId}
                  onChange={(e) =>
                    setField(
                      field.map((s, j) =>
                        n === j ? { ...s, slotId: e.target.value } : s,
                      ),
                    )
                  }
                >
                  {view.positions.map((p) => (
                    <option key={p} value={p}>
                      {p.replaceAll("-", " ")}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              disabled={!own.bowling}
              aria-describedby={bowlingNote}
              onClick={() =>
                act({
                  kind: "SET_FIELD",
                  payload: { teamId: i.bowlingTeamId, fieldSlots: field },
                })
              }
            >
              Apply this field
            </button>
            <p>A plan or field counts only once you apply it.</p>
          </div>
        </div>
      </fieldset>
    </section>
  );
}
/**
 * CP12 (CD-046): the bare address opens the title screen, the game's front door. Every explicit route behaves as
 * before, and any other hash still opens the career screen.
 */
const DEFAULT_ROUTE = "#title";
/** How long a request may go unanswered before the match screen says so. A long advance can take most of this. */
const SLOW_REPLY_SECONDS = 30;
/**
 * A screen that throws while drawing used to blank the whole page with no way on. This keeps the way out on screen
 * (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md); the error is shown in plain words.
 */
class ScreenBoundary extends Component<{ route: string; children: ReactNode }, { failed: string | null }> {
  override state: { failed: string | null } = { failed: null };
  static getDerivedStateFromError(error: unknown) {
    return { failed: error instanceof Error ? error.message : "Unknown error" };
  }
  override componentDidUpdate(previous: { route: string }) {
    if (previous.route !== this.props.route && this.state.failed) this.setState({ failed: null });
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="career-shell" data-testid="screen-failed">
        <ModeMasthead title="This screen stopped working" />
        <section className="stuck-notice" role="alert">
          <p>Something went wrong while drawing this screen, so it cannot be used. Your saves are not affected.</p>
          <p className="muted">Detail: {this.state.failed}</p>
          <div className="actions">
            <LeaveToTitle />
            <button type="button" onClick={() => window.location.reload()}>Reload the page</button>
          </div>
        </section>
      </main>
    );
  }
}
function RootApp() {
  const [hash, setHash] = useState(window.location.hash || DEFAULT_ROUTE);
  const [retainedMatch, setRetainedMatch] = useState(() => sessionStorage.getItem("lcxxvi-inspecting-match") === "1");
  const [offlineState, setOfflineState] = useState(() => offlineUpdateCoordinator.getState());
  // About and support opens over the screen the player came from, which stays loaded and hidden so its own notes,
  // diagnostics and replay check work there and nothing is lost on the way back.
  const [from, setFrom] = useState(hash === ABOUT_ROUTE ? DEFAULT_ROUTE : hash);
  const about = hash === ABOUT_ROUTE;
  const shown = about ? from : hash;
  // CP13: the tab names the screen; after moving to another screen, focus goes to its heading if it was lost.
  const firstRoute = useRef(true);
  useEffect(() => {
    document.title = screenTitle(hash);
    if (firstRoute.current) { firstRoute.current = false; return undefined; }
    return focusScreenHeading();
  }, [hash]);
  useEffect(() => {
    const onHash = () => {
      const next = window.location.hash || DEFAULT_ROUTE;
      if (next !== ABOUT_ROUTE) setFrom(next);
      setHash(next);
    };
    // "Leave and go to title" also lets go of a match kept open behind a career inspection.
    const onLeft = () => setRetainedMatch(false);
    window.addEventListener("hashchange", onHash);
    window.addEventListener(LEFT_TO_TITLE_EVENT, onLeft);
    const unsub = offlineUpdateCoordinator.subscribe(setOfflineState);
    void offlineUpdateCoordinator.register();
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener(LEFT_TO_TITLE_EVENT, onLeft);
      unsub();
    };
  }, []);
  const inspect = (roster: boolean) => { sessionStorage.setItem("lcxxvi-inspecting-match", "1"); setRetainedMatch(true); window.location.hash = roster ? "#roster-career" : "#career"; };
  const finish = (route: string) => { sessionStorage.removeItem("lcxxvi-inspecting-match"); setRetainedMatch(false); window.location.hash = route; };
  const careerRoute = !["#exhibition", "#title", "#scenarios", "#tournaments", "#rain", PLAYER_EDITOR_ROUTE, WORLD_EDITOR_ROUTE].includes(shown);
  const settings = shown === "#settings";
  return <>
    {/* One box for all that comes before "Reset game data", which holds the box's height while it has the focus. */}
    <div>
    {offlineState.waitingWorkerPresent && (
      <section role="status" aria-live="polite" className="panel" data-testid="safe-update-banner">
        <strong>A new version is ready.</strong>{" "}
        {offlineState.deferredByActiveTransaction
          ? "It can be put in once the current match step or save has finished."
          : "Everything is saved. Your matches and careers keep the engine they started with."}{" "}
        <button
          type="button"
          disabled={!offlineState.canApplyNow}
          onClick={() => {
            const res = offlineUpdateCoordinator.applySafeUpdate();
            if (res.applied && navigator.serviceWorker?.controller) {
              navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
            }
          }}
        >
          Update now
        </button>{" "}
        <a href={offlineState.recoveryBuildPath}>Recovery build</a>
      </section>
    )}
    <ScreenBoundary route={hash}>
      {(shown === "#exhibition" || retainedMatch) && <div hidden={about || shown !== "#exhibition"}><MatchApp onInspectCareer={inspect} onReturnCareer={finish} /></div>}
      <div hidden={about}>
      {!about && hash === "#title" && <TitleScreen />}
      {shown === "#scenarios" && <ScenariosApp />}
      <Suspense fallback={null}>
        {shown === "#tournaments" && <TournamentsApp />}
        {shown === "#rain" && <RainApp />}
        {shown === PLAYER_EDITOR_ROUTE && <PlayerEditorApp />}
        {shown === WORLD_EDITOR_ROUTE && <WorldEditorApp />}
        {careerRoute && (
          // The career screens have their own masthead, so their way out is a slim strip above them.
          <LeaveControlElsewhere.Provider value={true}>
            <LeaveToTitle variant="strip" />
            {shown === "#tiered-career"
              ? <TieredCareerApp />
              : shown === "#roster-career" ? <RosterCareerApp inspectionOnly={retainedMatch} /> : <CareerApp inspectionOnly={retainedMatch} openSettings={settings} />}
          </LeaveControlElsewhere.Provider>
        )}
      </Suspense>
      {settings && <div className="career-shell"><Suspense fallback={null}><SaveSafety /></Suspense></div>}
      </div>
      {about && <AboutPage from={from} />}
    </ScreenBoundary>
    </div>
    {/* The last resort, so outside the boundary: it stays when another part of Settings fails. */}
    {settings && !about && <div className="career-shell"><ResetGameData /></div>}
  </>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Root missing");
// A "Reset game data" asked for on the previous page runs before anything opens the database (reset-game-data.ts).
void runPendingReset().catch(() => "Game data could not be reset. Close every window of the game and try again.").then((resetNotice) => {
  if (resetNotice) setLeaveNotice(resetNotice);
  createRoot(root).render(<RootApp />);
});

/** Kit colours of the side a player is in, for their portrait on the match screen. */
function activeKit(view: View, playerId: string): readonly string[] {
  return view.teams.find((team) => team.playerIds.includes(playerId))?.colours ?? [];
}
function activeClub(view: View, playerId: string): { teamId: string; name: string } | undefined {
  const team = view.teams.find((side) => side.playerIds.includes(playerId));
  return team && { teamId: team.id, name: team.name };
}
/** A player's role for their portrait: the keeper from the team sheet, otherwise the approved world's record. */
function activeRole(view: View, playerId: string): string {
  if (view.teams.some((team) => team.keeperId === playerId)) return "KEEPER";
  return careerWorld.players.find((player) => player.playerId === playerId)?.role ?? "BATTER";
}
