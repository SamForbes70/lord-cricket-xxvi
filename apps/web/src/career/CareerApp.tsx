import { GAME_NAME } from "../game-name.js";
import { ScenesSelect } from "../scenes/scene-setting.js";
import { GraphicsQualitySelect } from "../stadium/quality.js";
import { formatGameDate } from "./format.js";
import { readCommentaryStyle, writeCommentaryStyle, type CommentaryStyle } from "../match/commentary-style.js";
import { adultHumour, setAdultHumour, watchAdultHumour } from "../adult-humour.js";
import { setVoicesWanted, voicesWanted, watchVoices } from "../match/voices-setting.js";
import { readMomentsPreference, writeMomentsPreference, type MomentsPreference } from "../match/match-moments.js";
import { EngineNote, SupportNotes } from "../about/support.js";
import { ClubKit } from "../world/ClubArt.js";
import { TeamCrest } from "../world/TeamCrest.js";
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type {
  AudioPreferences,
  HighlightMotionMode,
  HighlightPacingMode,
  HistoricalBattingPositionBand,
  HistoricalLeaderboardMetric,
  HistoricalPlayerStatusFilter,
  SeasonCheckpointInspection,
  T20SeasonMatchCompletion,
} from "@lcxxvi/contracts";
import { seasonGameplayModel } from "@lcxxvi/contracts";
import { matchEngineLabel } from "../match/model-label.js";
import {
  CareerApplicationService,
  careerWorld,
  type CareerReplayOutcome,
  type CareerSlotSummary,
  type CareerUserMatchResult,
} from "./service.js";
import {
  PlayerPage,
  type PlayerFormat,
  type PlayerSeasonBreakdownRow,
} from "./PlayerPage.js";
import {
  managedBindings,
  recordManagedLaunch,
  settleManagedMatches,
} from "./managed-match.js";
import {
  AUDIO_PREFERENCES_STORAGE_KEY,
  loadStoredAudioPreferences,
  saveStoredAudioPreferences,
} from "../match/audio-manager.js";
import { WorldEditor } from "../world/WorldEditor.js";
import { ArchivedPostMatchAnalysisPanel } from "./ArchivedPostMatchAnalysisPanel.js";
import { DeliveryInspector } from "../match/DeliveryInspector.js";
import { inspectDelivery, type DeliveryInspection } from "@lcxxvi/simulation/inspector";
import { archivedPostMatchAnalysis } from "./archived-post-match-analysis.js";
import type { NewGameWorldCopy } from "../world/new-game-world.js";
import { offlineUpdateCoordinator } from "../offline-update.js";
import "./career.css";
import { readReducedMotionSetting, reducedMotionClass, writeReducedMotionSetting } from "../motion-setting.js";
import "./settings.css";
import "../data-table.css";
import { CareerHall } from "./CareerHall.js";
import { StatisticsScreen } from "./StatisticsScreen.js";
import { ContractsScreen } from "./ContractsScreen.js";
import { SquadScreen } from "./SquadScreen.js";
import { CareerScreen } from "./CareerScreen.js";
import { HomeScreen, selectionNoteKey } from "./HomeScreen.js";
import { FixturesScreen } from "./FixturesScreen.js";

import { handOverCareerIntro, takeInspectPlayer } from "../match/career-intro-handoff.js";
import { NoValue } from "../NoValue.js";
import { AWARD_NOTICE_TEXT, careerPhaseLabel, plainDisplayText } from "../display-labels.js";
import { ModeMasthead } from "../ModeMasthead.js";
import { forgetSettledMatch, readPageLaunch, resultIsForCareer } from "./match-handoff.js";
import { CareerBootStatus, resetCareerBootClock, type CareerBootPhase } from "./CareerBootStatus.js";

/** Abandoning a career (owner request 14 of 26 December 2026), its own chunk. */
const abandonChunk = () => import("./AbandonCareer.js");
const AbandonCareer = lazy(() => abandonChunk().then((m) => ({ default: m.AbandonCareer })));
const AbandonedNote = lazy(() => abandonChunk().then((m) => ({ default: m.AbandonedNote })));
const UnreadableCareers = lazy(() => abandonChunk().then((m) => ({ default: m.UnreadableCareers })));
const EIGHT_TEAM_KINDS = ["PERSISTENT_WORLD", "SEASON"] as const;

const OWNER_KEY = "lcxxvi-career-writer-owner";
const LAUNCH_KEY = "lcxxvi-career-match-launch";
const RESULT_KEY = "lcxxvi-career-match-result";
let owner = sessionStorage.getItem(OWNER_KEY);
if (!owner) {
  owner = `career-tab-${crypto.randomUUID()}`;
  sessionStorage.setItem(OWNER_KEY, owner);
}
const service = new CareerApplicationService(owner, undefined, async (from, to) => {
  try {
    await managedBindings.rekeyCareer(from, to);
  } catch {
    /* the pending match is then reported, not applied */
  }
});

function roundOf(launch: unknown): number | null {
  const round = (launch as { roundNumber?: unknown } | null)?.roundNumber;
  return typeof round === "number" ? round : null;
}

/**
 * A career upgrade copies the career into a new slot with a new state format. A match launched from
 * the old slot cannot be applied to it safely, so the upgrade waits until that match is finished or
 * abandoned (audit 16 Nov 2026, Phase 2).
 */
async function refuseUpgradeWhileMatchPending(): Promise<void> {
  const saveId = service.getSaveId();
  if (!saveId) return;
  const { bindings } = await managedBindings.pendingForCareer(saveId);
  if (bindings.length > 0) {
    throw new Error(
      "A career match from this save is still in progress. Finish it and return the result, or abandon it, before creating an upgraded copy.",
    );
  }
}

/** Applies completed pending matches and retires bindings for fixtures completed another way. */
async function settleStandard() {
  const saveId = service.getSaveId();
  if (!saveId || service.isReadOnly()) return null;
  return settleManagedMatches({
    careerSaveId: saveId,
    careerKind: "STANDARD",
    isFixtureCompleted: (fixtureId) => Boolean(service.findCompletionByFixtureId(fixtureId)),
    apply: async ({ result }) => {
      if (!result.careerResult) {
        throw new Error("The completed match produced no career result.");
      }
      await service.completeUserMatch(result.careerResult, result.t20Session);
    },
  });
}

function clearLaunchCache() {
  try {
    sessionStorage.removeItem(RESULT_KEY);
    sessionStorage.removeItem(LAUNCH_KEY);
  } catch {
    /* storage unavailable */
  }
}

type Screen =
  | "HOME"
  | "CAREER"
  | "SQUAD"
  | "CONTRACTS"
  | "FIXTURES"
  | "STATISTICS"
  | "HALL"
  | "SETTINGS"
  | "PLAYER";
export type StatsScope = "ACTIVE" | "ALL_TIME" | number;


function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

const CAREER_GONE = "This career is no longer saved in this browser. It was abandoned in another tab or window.";

function ErrorBanner({ rawError }: { rawError: string }) {
  if (rawError === CAREER_GONE) return (
    <div role="alert" tabIndex={-1} className="career-error">
      <strong>{CAREER_GONE}</strong>
      <p>Nothing more can be saved to it. Use Choose career to open another one or start a new one.</p>
    </div>
  );
  const desc = service.describeError(rawError);
  const isStructured = desc.code !== "SEASON_PERSISTENCE_ERROR";
  return (
    <div role="alert" tabIndex={-1} className="career-error">
      <strong>{isStructured ? desc.summary : rawError}</strong>
      <p>{desc.guidance}</p>
      {isStructured && (
        <small>
          Diagnostic code: <code>{desc.code}</code>
        </small>
      )}
    </div>
  );
}

/** E8: the club's five places and the screens inside each. */
const CLUB_PLACES: readonly { id: string; label: string; screens: readonly Screen[] }[] = [
  { id: "CLUBHOUSE", label: "Clubhouse", screens: ["HOME"] },
  { id: "SQUAD", label: "Squad", screens: ["SQUAD"] },
  { id: "OFFICE", label: "Office", screens: ["CONTRACTS"] },
  { id: "SEASON", label: "Season", screens: ["FIXTURES", "STATISTICS", "HALL", "CAREER"] },
  { id: "SETTINGS", label: "Settings", screens: ["SETTINGS"] },
];
const SECTION_LABEL: Partial<Record<Screen, string>> = { FIXTURES: "Fixtures", STATISTICS: "Statistics", HALL: "Hall of Fame", CAREER: "Stories" };

/** The file name of a career's export. */
function exportName(from: CareerApplicationService): string {
  const world = from.getPersistentState();
  return world
    ? `lord-penwright-kc-cricket-world-${world.worldIdentity.worldId}-s${world.currentSeasonNumber}.lcxxvi`
    : `lord-penwright-kc-cricket-career-${from.getState()?.seasonId ?? "season"}.lcxxvi`;
}

/** The managed club of a listed career. Its row holds no names, so a club renamed in the career is given by the game's own name. */
function listedClub(save: CareerSlotSummary): string | null {
  const name = careerWorld.teams.find((team) => team.teamId === save.controlledTeamId)?.name;
  return name ? (save.title.includes(name) ? name : `${name} (the game's own name)`) : null;
}

type CareerAppProps = { inspectionOnly?: boolean; openSettings?: boolean };

/** Set once this page's storage has answered, so a later visit to the career screen does not wait again. */
let storageAnswered = false;

/**
 * Opens this browser's saved game storage before the career screens draw (docs/pavilion/FIREFOX_CAREER_BOOT_STALL.md).
 * The screens read their settings from local storage while they draw, and in Firefox that read stops the whole page
 * for as long as the browser holds its storage, with nothing on screen. Waiting here first, on IndexedDB, which does
 * not stop the page, keeps the loading screen drawn and saying what it is waiting for.
 */
export function CareerApp(props: CareerAppProps = {}) {
  const [ready, setReady] = useState(storageAnswered);
  useEffect(() => {
    if (ready) return undefined;
    let alive = true;
    void service
      .openStorage()
      .catch(() => {
        /* the career's own start-up reports a storage failure */
      })
      .finally(() => {
        storageAnswered = true;
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [ready]);
  useEffect(() => resetCareerBootClock, []);
  if (!ready) return <CareerBootStatus phase="STORAGE" />;
  return <CareerAppScreens {...props} />;
}

function CareerAppScreens({ inspectionOnly = false, openSettings = false }: CareerAppProps) {
  const [, redraw] = useState(0);
  // CP12 (CD-046): the title screen's Settings link (`#settings`) opens the Settings screen of the active career.
  const [screen, setScreen] = useState<Screen>(openSettings ? "SETTINGS" : "HOME");
  const [pendingMatch, setPendingMatch] = useState<{ round: number | null } | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [stagedWorld, setStagedWorld] = useState<NewGameWorldCopy | null>(null);
  const [editingWorld, setEditingWorld] = useState(false);
  // Plan step 5, stage 4A: the world a new career is played in. The eight-team league is the default and starts exactly
  // today's career; the three-tier world opens its own screen (loaded only then) to choose any of its 24 clubs.
  const [newCareerWorld, setNewCareerWorld] = useState<"EIGHT" | "TIERED">("EIGHT");
  const [restoreEditorFocus, setRestoreEditorFocus] = useState(false);
  const editWorldButton = useRef<HTMLButtonElement>(null);
  const [playerOrigin, setPlayerOrigin] = useState<
    "HOME" | "SQUAD" | "STATISTICS" | "CONTRACTS" | "CAREER" | "FIXTURES" | "HALL"
  >("SQUAD");
  const [restorePlayerFocus, setRestorePlayerFocus] = useState<string | null>(null);
  const [playerFormat, setPlayerFormat] = useState<PlayerFormat>(() => {
    const stored = localStorage.getItem("lcxxvi-player-format");
    return stored === "ODI" || stored === "RED_BALL" ? stored : "T20";
  });
  const [statsScope, setStatsScope] = useState<StatsScope>("ACTIVE");
  const [historySeasonView, setHistorySeasonView] = useState<number | null>(null);
  const [historicalOpponent, setHistoricalOpponent] = useState<string>("ALL");
  const [historicalVenue, setHistoricalVenue] = useState<string>("ALL");
  const [historicalBattingPosition, setHistoricalBattingPosition] =
    useState<HistoricalBattingPositionBand>("ALL");
  const [historicalPlayerStatus, setHistoricalPlayerStatus] =
    useState<HistoricalPlayerStatusFilter>("ALL");
  const [historicalLeaderboardMetric, setHistoricalLeaderboardMetric] =
    useState<HistoricalLeaderboardMetric>("RUNS");
  const [careerArchivesVersion, setCareerArchivesVersion] = useState(0);
  const [freeAgentRoleFilter, setFreeAgentRoleFilter] = useState<string>("ALL");
  const [ledgerScope, setLedgerScope] = useState<"MANAGED" | "ALL">("MANAGED");
  const [offerDrafts, setOfferDrafts] = useState<
    Record<string, { wageK: string; termSeasons: string }>
  >({});

  function openPlayer(
    id: string,
    origin: "HOME" | "SQUAD" | "STATISTICS" | "CONTRACTS" | "CAREER" | "FIXTURES" | "HALL",
  ) {
    setPlayerId(id);
    setPlayerOrigin(origin);
    setScreen("PLAYER");
  }
  function getOfferDraft(id: string, defaultWageK: number, defaultTerm: number) {
    return (
      offerDrafts[id] ?? {
        wageK: String(defaultWageK),
        termSeasons: String(defaultTerm),
      }
    );
  }
  function updateOfferDraft(
    id: string,
    defaultWageK: number,
    defaultTerm: number,
    patch: Partial<{ wageK: string; termSeasons: string }>,
  ) {
    setOfferDrafts((prev) => {
      const cur = prev[id] ?? { wageK: String(defaultWageK), termSeasons: String(defaultTerm) };
      return { ...prev, [id]: { ...cur, ...patch } };
    });
  }
  function changePlayerFormat(value: PlayerFormat) {
    setPlayerFormat(value);
    localStorage.setItem("lcxxvi-player-format", value);
  }
  const [copyName, setCopyName] = useState("");
  const [careersListed, setCareersListed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [bootPhase, setBootPhase] = useState<CareerBootPhase>("CAREER");
  const [uiError, setUiError] = useState("");
  useEffect(() => {
    offlineUpdateCoordinator.setBusySource("career", busy);
    return () => offlineUpdateCoordinator.setBusySource("career", false);
  }, [busy]);
  const [savedCareers, setSavedCareers] = useState<Awaited<ReturnType<typeof service.listCareers>>>([]);
  const [checkpointView, setCheckpointView] = useState<SeasonCheckpointInspection | null>(null);
  const [recoveryTitle, setRecoveryTitle] = useState("");
  const [checkpointTriggerId, setCheckpointTriggerId] = useState<string | null>(null);
  const checkpointPanelRef = useRef<HTMLElement>(null);
  const [awardsSeasonFilter, setAwardsSeasonFilter] = useState<number | "LATEST">("LATEST");
  const [activeReplay, setActiveReplay] = useState<{
    fixtureId: string;
    completion: T20SeasonMatchCompletion;
    outcome: CareerReplayOutcome;
    /** Opened with "Post-match analysis": focus the analysis rather than the replay heading. */
    focus?: "ANALYSIS";
  } | null>(null);
  const [replayInningsTab, setReplayInningsTab] = useState(0);
  /** P1 item 2: the delivery inspector over the verified archive replay (worked out here, read only). */
  const [replayInspector, setReplayInspector] = useState<{ sequence: number; inspection: DeliveryInspection | null } | null>(null);
  const [replayTriggerId, setReplayTriggerId] = useState<string | null>(null);
  const replayPanelRef = useRef<HTMLElement>(null);
  const analysisPanelRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(() => {
    const saved = localStorage.getItem("lcxxvi-career-scale");
    return saved && ["90", "100", "115", "125", "150"].includes(saved) ? saved : "100";
  });
  const [density, setDensity] = useState(() => localStorage.getItem("lcxxvi-career-density") ?? "comfortable");
  const [reducedMotion, setReducedMotion] = useState(() => readReducedMotionSetting());
  const [showTacticalBriefings, setShowTacticalBriefings] = useState(
    () => localStorage.getItem("lcxxvi-tactical-briefings") !== "hidden",
  );
  const [highlightPacing, setHighlightPacing] = useState<HighlightPacingMode>(() => {
    const saved = localStorage.getItem("lcxxvi-highlight-pacing");
    return saved === "EVERY_BALL" || saved === "KEY_MOMENT" || saved === "FAST"
      ? saved
      : "KEY_MOMENT";
  });
  const [highlightMotion, setHighlightMotion] = useState<HighlightMotionMode>(() => {
    const saved = localStorage.getItem("lcxxvi-highlight-motion");
    return saved === "AUTO" || saved === "REDUCED" ? saved : "AUTO";
  });
  const [matchMoments, setMatchMoments] = useState<MomentsPreference>(() => readMomentsPreference());
  useEffect(() => writeMomentsPreference(matchMoments), [matchMoments]);
  const [matchCommentary, setMatchCommentary] = useState(() => {
    const saved = localStorage.getItem("lcxxvi-match-commentary");
    if (saved === "standard") return "full";
    return saved && ["full", "detailed", "brief", "off"].includes(saved) ? saved : "full";
  });
  const [commentaryStyle, setCommentaryStyle] = useState(readCommentaryStyle);
  const voices = useSyncExternalStore(watchVoices, voicesWanted);
  const adult = useSyncExternalStore(watchAdultHumour, adultHumour);
  useEffect(() => writeCommentaryStyle(commentaryStyle), [commentaryStyle]);
  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(() => loadStoredAudioPreferences());
  const state = service.getState();
  const persistentWorld = service.getPersistentState();
  /**
   * Rollout step 3 (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): the engine every T20 fixture of the current season
   * is played on. A season that names no model is synthetic-alpha-01 (every career from before the rollout).
   */
  const careerModelId = (state ? seasonGameplayModel(state)?.modelId : null) ?? "synthetic-alpha-01";
  const careerEngineText = matchEngineLabel(careerModelId);
  const careerEngineStatus = careerModelId === "synthetic-alpha-01" ? `match engine ${careerEngineText}, not empirically calibrated` : `match engine ${careerEngineText}`;
  const lifecycleState = service.getLifecycleState();
  const economyState = service.getEconomyState();
  const latestTransition = service.latestLifecycleTransition();
  const latestEconomyTransition = service.latestEconomyTransition();
  const managedBudget = service.managedClubBudget();

  useEffect(() => service.subscribe(() => redraw((value) => value + 1)), []);
  useEffect(() => {
    if (restoreEditorFocus && !editingWorld) {
      editWorldButton.current?.focus();
      setRestoreEditorFocus(false);
    }
  }, [editingWorld, restoreEditorFocus]);
  useEffect(() => {
    if (restorePlayerFocus && screen === playerOrigin) {
      document.getElementById(`player-link-${playerOrigin}-${restorePlayerFocus}`)?.focus();
      setRestorePlayerFocus(null);
    }
  }, [screen, playerOrigin, restorePlayerFocus]);
  useEffect(() => {
    if (checkpointView) checkpointPanelRef.current?.focus();
  }, [checkpointView]);
  useEffect(() => {
    if (!activeReplay) return;
    if (activeReplay.focus === "ANALYSIS" && analysisPanelRef.current) {
      analysisPanelRef.current.focus();
      analysisPanelRef.current.scrollIntoView?.({ block: "start" });
    } else replayPanelRef.current?.focus();
  }, [activeReplay]);
  useEffect(() => {
    if (
      screen !== "CAREER" &&
      screen !== "FIXTURES" &&
      screen !== "STATISTICS" &&
      screen !== "HALL" &&
      screen !== "PLAYER"
    ) {
      return;
    }
    let alive = true;
    // A failed read is not an empty career: the service records LC_CAREER_ARCHIVE_LIST_UNAVAILABLE and the banner shows it.
    void service.loadCareerMatchDigests().then(
      () => {
        if (alive) setCareerArchivesVersion((v) => v + 1);
      },
      () => {
        if (alive) setCareerArchivesVersion((v) => v + 1);
      },
    );
    void service.syncAwardsLedger().then(() => {
      if (alive) setCareerArchivesVersion((v) => v + 1);
    });
    return () => {
      alive = false;
    };
  }, [screen, state, persistentWorld]);
  useEffect(() => {
    let alive = true;
    async function afterBoot(): Promise<void> {
      if (inspectionOnly) return;
      const settled = await settleStandard();
      if (settled) {
        if (settled.applied.length) clearLaunchCache();
        else await forgetSettledMatch(managedBindings, sessionStorage);
        if (alive) setUiError(settled.errors.join(" "));
        if (alive) {
          setPendingMatch(
            settled.pending.length ? { round: roundOf(settled.pending[0]!.launch) } : null,
          );
        }
      }
      let pending: string | null = null;
      try {
        pending = sessionStorage.getItem(RESULT_KEY);
      } catch {
        /* storage unavailable */
      }
      if (pending && !service.isReadOnly()) {
        const parsed = JSON.parse(pending) as CareerUserMatchResult;
        // Another career's finished match (a three-tier one, say) waits here for its own career to take it.
        const season = service.getState();
        if (!resultIsForCareer(parsed, readPageLaunch(sessionStorage), season && {
          saveId: service.getSaveId(), seasonId: season.seasonId, scheduleSha256: season.schedule.scheduleSha256,
        })) return;
        await service.completeUserMatch(parsed);
        clearLaunchCache();
        try {
          const saveId = service.getSaveId();
          const { bindings } = saveId
            ? await managedBindings.pendingForCareer(saveId)
            : { bindings: [] };
          const matchGameId =
            bindings.find((b) => b.fixtureId === parsed.fixtureId)?.matchGameId ??
            `career-match-${parsed.fixtureId}`;
          await managedBindings.resolve(matchGameId, "APPLIED", "RESULT_APPLIED");
        } catch {
          /* no binding for legacy launches */
        }
      }
    }
    const releaseWriter = () => {
      void service.releaseWriter();
    };
    window.addEventListener("pagehide", releaseWriter);
    void (async () => {
      try {
        if (inspectionOnly) await service.inspectActiveCareer();
        else await service.boot();
        await afterBoot();
        if (alive) {
          setBootPhase("SAVES");
          await listSaved();
          setBusy(false);
          // LC_PLAYER_IDENTITY_V3: a match chip asked for this player's page. Inspection only, so nothing can change.
          const requested = inspectionOnly ? takeInspectPlayer() : null;
          if (requested && service.findPlayerIncludingRetired(requested.playerId)) {
            openPlayer(requested.playerId, requested.origin);
          }
        }
        for (
          let attempt = 0;
          alive && !inspectionOnly && service.isReadOnly() && attempt < 6;
          attempt++
        ) {
          await new Promise((resolve) => setTimeout(resolve, 3_000));
          if (!alive) break;
          await service.boot();
          if (!service.isReadOnly()) {
            await afterBoot();
            if (alive) await listSaved();
          }
        }
      } catch (error) {
        if (alive) {
          setUiError(error instanceof Error ? error.message : "Career startup failed.");
          // The other careers are still listed, and so is the one that stopped the start.
          await listSaved().catch(() => undefined);
        }
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
      window.removeEventListener("pagehide", releaseWriter);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("lcxxvi-career-scale", scale);
    localStorage.setItem("lcxxvi-career-density", density);
    writeReducedMotionSetting(reducedMotion);
    localStorage.setItem("lcxxvi-tactical-briefings", showTacticalBriefings ? "shown" : "hidden");
    localStorage.setItem("lcxxvi-highlight-pacing", highlightPacing);
    localStorage.setItem("lcxxvi-highlight-motion", highlightMotion);
    localStorage.setItem("lcxxvi-match-commentary", matchCommentary);
  }, [scale, density, reducedMotion, showTacticalBriefings, highlightPacing, highlightMotion, matchCommentary]);
  useEffect(() => {
    saveStoredAudioPreferences(audioPrefs);
  }, [audioPrefs]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === AUDIO_PREFERENCES_STORAGE_KEY) {
        setAudioPrefs(loadStoredAudioPreferences());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  async function listSaved() {
    setSavedCareers(await service.listCareers());
    setCareersListed(true);
  }
  async function action(work: () => Promise<void>) {
    if (inspectionOnly) {
      setUiError("Return to the active match before changing the career.");
      return;
    }
    setBusy(true);
    setUiError("");
    try {
      await work();
      await listSaved();
    } catch (error) {
      const gone = await service.isGone().catch(() => false);
      setUiError(gone ? CAREER_GONE
        : error instanceof Error ? error.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function createCareer(teamId: string) {
    await action(async () => {
      await service.createCareer(teamId, stagedWorld);
      setStagedWorld(null);
      setActiveReplay(null);
      setCheckpointView(null);
      setStatsScope("ACTIVE");
      setHistorySeasonView(null);
      setScreen("HOME");
    });
  }

  async function playMatch(pick?: { fixtureId: string; playerId: string }) {
    await action(async () => {
      const prepared = await service.prepareUserMatch(pick);
      const launch = await recordManagedLaunch(prepared);
      if (
        pick &&
        launch.selections.some(
          (side) =>
            side.teamId === launch.managedTeamId &&
            side.playerIds.includes(pick.playerId),
        )
      ) {
        try {
          localStorage.setItem(
            selectionNoteKey(launch.saveId, launch.seasonId, launch.fixtureId),
            pick.playerId,
          );
        } catch {
          /* XI remains in the binding */
        }
      }
      // LC_PLAYER_IDENTITY_V2: the players' league records before this match, held in memory for the match view's
      // introductions. Presentation only; a failure here leaves the V1 style-only introductions.
      try {
        handOverCareerIntro(service.careerIntroSummary(launch));
      } catch {
        handOverCareerIntro(null);
      }
      sessionStorage.setItem(LAUNCH_KEY, JSON.stringify(launch));
      window.location.hash = "#exhibition";
    });
  }

  const [abandonedNote, setAbandonedNote] = useState<string | null>(null);
  const abandonBlocked = inspectionOnly ? "MATCH" : busy ? "BUSY" : null;
  /** The export of a saved career that is not open here. It is only read: no writer lease, and the open career stays. */
  async function backupOf(saveId: string) {
    const reader = new CareerApplicationService("career-backup-reader");
    await reader.inspectCareer(saveId);
    return { fileName: exportName(reader), bytes: await reader.exportCareer() };
  }
  async function careerAbandoned(message: string) {
    setAbandonedNote(message);
    setCheckpointView(null);
    await action(async () => undefined);
  }

  async function exportCareer() {
    await action(async () => {
      const bytes = await service.exportCareer();
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = exportName(service);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    });
  }

  async function importCareer(file: File | null) {
    if (!file) return;
    await action(async () => {
      await service.importCareer(new Uint8Array(await file.arrayBuffer()));
      setActiveReplay(null);
      setCheckpointView(null);
      setStatsScope("ACTIVE");
      setHistorySeasonView(null);
      setScreen("HOME");
    });
  }

  async function openCheckpointInspector(saveId: string, triggerId: string) {
    setBusy(true);
    setUiError("");
    try {
      const inspection = await service.inspectCareerCheckpoints(saveId);
      setCheckpointTriggerId(triggerId);
      setRecoveryTitle(`${inspection.title} (Recovered)`);
      setCheckpointView(inspection);
    } catch (error) {
      setUiError(error instanceof Error ? error.message : "Checkpoint inspection failed.");
    } finally {
      setBusy(false);
    }
  }

  function closeCheckpointInspector() {
    const triggerId = checkpointTriggerId;
    setCheckpointView(null);
    setCheckpointTriggerId(null);
    if (triggerId) setTimeout(() => document.getElementById(triggerId)?.focus(), 0);
  }

  async function recoverGeneration(saveId: string, generation: number) {
    await action(async () => {
      await service.recoverCareerFromGeneration(saveId, generation, recoveryTitle);
      setCheckpointView(null);
      setCheckpointTriggerId(null);
      setActiveReplay(null);
      setStatsScope("ACTIVE");
      setHistorySeasonView(null);
      setScreen("HOME");
    });
  }

  async function openReplay(fixtureId: string, triggerId: string, focus?: "ANALYSIS") {
    const completion = service.findCompletionByFixtureId(fixtureId);
    if (!completion) return;
    setBusy(true);
    setUiError("");
    try {
      const outcome = await service.replayFixtureArchive(fixtureId);
      setReplayTriggerId(triggerId);
      setReplayInningsTab(0);
      setActiveReplay({ fixtureId, completion, outcome, ...(focus ? { focus } : {}) });
    } catch (error) {
      setUiError(error instanceof Error ? error.message : "Replay loading failed.");
    } finally {
      setBusy(false);
    }
  }

  /** From the Home match report: the fixture list holds the archive viewer, so go there and open the analysis. */
  async function openAnalysisFromReport(fixtureId: string) {
    setScreen("FIXTURES");
    await openReplay(fixtureId, `analysis-fixtures-${fixtureId}`, "ANALYSIS");
  }

  // LC_POST_MATCH_ANALYSIS_ARCHIVE_V1: worked out on read from the verified archive replay; nothing is stored.
  const archivedAnalysis = useMemo(
    () => activeReplay
      ? archivedPostMatchAnalysis(activeReplay.outcome, activeReplay.completion, (id) => service.playerName(id), (id) => service.teamName(id))
      : null,
    [activeReplay],
  );

  function closeReplay() {
    const triggerId = replayTriggerId;
    setActiveReplay(null);
    setReplayTriggerId(null);
    if (triggerId) setTimeout(() => document.getElementById(triggerId)?.focus(), 0);
  }

  const controlledTeam = state?.controlledTeamId ?? null;
  const displayWorld = state ? service.getWorld() : stagedWorld?.world ?? careerWorld;
  const nextFixture = service.nextManagedFixture();
  const completionByFixture = useMemo(
    () => new Map(state?.completedMatches.map((completion) => [completion.fixtureId, completion]) ?? []),
    [state],
  );
  const persistentWorldRef = service.getPersistentState();
  const awardsLedgerRef = service.getAwardsLedger();
  // Stage 11 stories are derived from committed data, so they change only when the career does.
  const careerStories = useMemo(
    () => (state ? (service.careerStories()?.stories ?? []) : []),
    [state, persistentWorldRef, awardsLedgerRef],
  );
  const historicalSeasonScope = useMemo(() => {
    if (typeof statsScope === "number") return statsScope;
    if (statsScope === "ACTIVE" && persistentWorldRef) {
      return "ACTIVE" as const;
    }
    return "ALL" as const;
  }, [statsScope, persistentWorldRef]);
  const historicalProjection = useMemo(() => {
    // Rebuilt from every completed match; only the Statistics screen shows it, so compute it only there.
    if (!state || screen !== "STATISTICS") return null;
    return service.historicalStatistics({
      seasonScope: historicalSeasonScope,
      opponentTeamId: historicalOpponent,
      venueGroundId: historicalVenue,
      battingPositionBand: historicalBattingPosition,
      playerStatus: historicalPlayerStatus,
    });
  }, [
    state,
    screen,
    persistentWorldRef,
    careerArchivesVersion,
    historicalSeasonScope,
    historicalOpponent,
    historicalVenue,
    historicalBattingPosition,
    historicalPlayerStatus,
  ]);
  const team = displayWorld.teams.find((candidate) => candidate.teamId === controlledTeam) ?? null;
  const tableRow = state?.projection.table.find((row) => row.teamId === controlledTeam) ?? null;
  const activeError = uiError || service.getError() || service.getArchiveListError();

  const checkpointInspectorSection = checkpointView && (
    <section
      ref={checkpointPanelRef}
      tabIndex={-1}
      className="career-panel checkpoint-inspector"
      role="region"
      aria-labelledby="checkpoint-inspector-heading"
      data-testid="checkpoint-inspector"
    >
      <div className="section-bar">
        <h3 id="checkpoint-inspector-heading">Earlier save points · {checkpointView.title}</h3>
        <button type="button" onClick={closeCheckpointInspector}>
          Close save points
        </button>
      </div>
      <p>
        Choose an earlier save point to carry on from. It opens as a new copy of the career; damaged
        saves are kept as they are.
      </p>
      {checkpointView.corruptedGenerations.length > 0 ? (
        <p role="status" className="career-warning">
          Damaged save points, set aside:{" "}
          {checkpointView.corruptedGenerations.map((g) => `G${g}`).join(", ")}.
        </p>
      ) : (
        <p role="status">Every stored save point passed its checks.</p>
      )}
      {checkpointView.validGenerations.length === 0 ? (
        <p role="status" className="career-error">
          No sound save point is left for this career. The damaged save is kept; load an earlier copy
          or import a career file (.lcxxvi).
        </p>
      ) : (
        <>
          <label className="recovery-title-field">
            Recovered copy title{" "}
            <input
              value={recoveryTitle}
              maxLength={120}
              onChange={(event) => setRecoveryTitle(event.currentTarget.value)}
            />
          </label>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Save point</th>
                  <th>Saves made</th>
                  <th>Fixtures</th>
                  <th>Career date</th>
                  <th>Saved at</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {checkpointView.validGenerations.map((gen) => (
                  <tr key={gen.generation}>
                    <td>
                      G{gen.generation}
                      {gen.checkpointSerial === checkpointView.currentSerial ? (
                        <small>Newest</small>
                      ) : (
                        <small>Older</small>
                      )}
                    </td>
                    <td>{gen.revision}</td>
                    <td>
                      {gen.completedFixtures}/56 · {careerPhaseLabel(gen.phase)}
                    </td>
                    <td>{formatGameDate(gen.currentDate)}</td>
                    <td>{gen.createdAt}</td>
                    <td>
                      <button
                        type="button"
                        disabled={busy || inspectionOnly}
                        onClick={() => void recoverGeneration(checkpointView.saveId, gen.generation)}
                      >
                        Recover generation {gen.generation}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SupportNotes title="Save points">
            <ul>
              {checkpointView.validGenerations.map((gen) => (
                <li key={gen.generation}>G{gen.generation}: state SHA-256 <code>{gen.stateSha256}</code></li>
              ))}
            </ul>
          </SupportNotes>
        </>
      )}
    </section>
  );

  const replayViewerSection = activeReplay && (
    <section
      ref={replayPanelRef}
      tabIndex={-1}
      className="career-panel replay-viewer"
      role="region"
      aria-labelledby="replay-viewer-heading"
      data-testid="career-replay-viewer"
    >
      <div className="section-bar">
        <h3 id="replay-viewer-heading">
          Archived match replay · Round {activeReplay.completion.roundNumber} ·{" "}
          {service.teamName(activeReplay.completion.homeTeamId)} v{" "}
          {service.teamName(activeReplay.completion.awayTeamId)}
        </h3>
        <button type="button" onClick={closeReplay}>
          Close replay
        </button>
      </div>
      <p>
        <strong>{service.resultText(activeReplay.completion)}</strong> ·{" "}
        {formatGameDate(activeReplay.completion.matchDayDate)} · Source: {activeReplay.completion.source.toLowerCase().replaceAll("_", " ")}
      </p>
      {(() => {
        const matchSeasonNumber =
          persistentWorld?.completedSeasons.find((season) =>
            season.completedMatches.some(
              (match) => match.fixtureId === activeReplay.completion.fixtureId,
            ),
          )?.seasonNumber ??
          persistentWorld?.currentSeasonNumber ??
          1;
        const matchAward = service.getMatchAwardForFixture(
          matchSeasonNumber,
          activeReplay.completion.fixtureId,
        );
        if (!matchAward) return null;
        return (
          <div
            className="match-award-box"
            data-testid="replay-match-award-panel"
            style={{ marginBottom: "14px" }}
          >
            <div className="match-award-head">
              <strong>Player of the Match</strong>
              <span className="award-provenance-tag">
                Game award
              </span>
            </div>
            {matchAward.status === "AWARDED" && matchAward.winnerPlayerId ? (
              <>
                <p data-testid="replay-match-award-winner">
                  <button
                    type="button"
                    className="player-link"
                    onClick={() =>
                      openPlayer(
                        matchAward.winnerPlayerId!,
                        screen === "SQUAD" ||
                          screen === "CONTRACTS" ||
                          screen === "CAREER" ||
                          screen === "FIXTURES" ||
                          screen === "STATISTICS"
                          ? screen
                          : "STATISTICS",
                      )
                    }
                  >
                    <strong>{service.playerName(matchAward.winnerPlayerId)}</strong>
                  </button>{" "}
                  ({matchAward.winnerTeamId ? service.teamName(matchAward.winnerTeamId) : <NoValue />}
                  {matchAward.fromLosingTeam ? " · losing side" : ""}) ·{" "}
                  {((matchAward.scoreTotalX100 ?? 0) / 100).toFixed(2)} points
                </p>
                <p className="match-award-explain">{plainDisplayText(matchAward.explanationText)}</p>
                {matchAward.components && (
                  <p className="match-award-breakdown">
                    Bat {(matchAward.components.battingPointsX100 / 100).toFixed(1)} · Bowl{" "}
                    {(matchAward.components.bowlingPointsX100 / 100).toFixed(1)} · Field{" "}
                    {(matchAward.components.fieldingPointsX100 / 100).toFixed(1)} · Result{" "}
                    {(matchAward.components.resultBonusX100 / 100).toFixed(1)} · Fielding taken from the{" "}
                    {matchAward.fieldingSourceStatus === "ARCHIVE_EVENTS"
                      ? "ball-by-ball record"
                      : "scorecard"}
                  </p>
                )}
              </>
            ) : (
              <p data-testid="replay-match-award-winner">{plainDisplayText(matchAward.explanationText)}</p>
            )}
            <p className="award-notice">{AWARD_NOTICE_TEXT}</p>
            <SupportNotes title="This award"><p>Award rules: <code>{matchAward.awardVersion}</code></p></SupportNotes>
          </div>
        );
      })()}
      <div className="career-summary-grid">
        {activeReplay.completion.scorecard.innings.map((inn, innIdx) => (
          <div key={innIdx} className="career-panel">
            <h4>
              Innings {innIdx + 1} · {service.teamName(inn.battingTeamId)}
            </h4>
            <p className="big-stat">
              {inn.runs}/{inn.wickets} ({oversText(inn.legalBalls)})
            </p>
          </div>
        ))}
      </div>
      {archivedAnalysis && (
        <ArchivedPostMatchAnalysisPanel result={archivedAnalysis} teamName={(id) => service.teamName(id)} panelRef={analysisPanelRef} />
      )}
      {activeReplay.outcome.status === "UNAVAILABLE" && (
        <p role="status" className="career-warning">
          Ball-by-ball replay unavailable: this fixture was completed before event archives were
          recorded (legacy v1 career). Its verified scorecard is preserved above without
          recomputing or inventing new historical deliveries.
        </p>
      )}
      {activeReplay.outcome.status === "DAMAGED" && (
        <p role="status" className="career-error">
          {activeReplay.outcome.message}
        </p>
      )}
      {activeReplay.outcome.status === "READY" &&
        (() => {
          const { replay, archive } = activeReplay.outcome;
          const inningsDeliveries = replay.deliveries.filter(
            (d) => d.inningsIndex === replayInningsTab,
          );
          return (
            <div>
              <SupportNotes title="This replay">
                <p className="replay-meta" data-testid="replay-archive-meta">
                  Archive <code>{archive.archiveVersion}</code> · {replay.eventCount} events ·{" "}
                  {replay.deliveries.length} deliveries · Final event hash{" "}
                  <code>{replay.finalEventHash.slice(0, 16)}…</code>
                  {"byteLength" in archive ? ` · ${archive.byteLength.toLocaleString()} bytes` : ""}
                </p>
                <p>Scorecard SHA-256: <code>{activeReplay.completion.scorecardSha256}</code></p>
              </SupportNotes>
              <div className="action-row" role="group" aria-label="Replay innings selection">
                {[0, 1].map((idx) => {
                  const inn = replay.scorecard.innings[idx];
                  if (!inn) return null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-pressed={replayInningsTab === idx}
                      onClick={() => setReplayInningsTab(idx)}
                    >
                      Innings {idx + 1}: {service.teamName(inn.battingTeamId)} ({inn.runs}/
                      {inn.wickets})
                    </button>
                  );
                })}
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Seq</th>
                      <th>Ball</th>
                      <th>Striker</th>
                      <th>Bowler</th>
                      <th>Runs</th>
                      <th>Wicket</th>
                      <th><span className="sr-only">Explain</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {inningsDeliveries.map((d) => (
                      <tr key={d.sequence}>
                        <td>{d.sequence}</td>
                        <td>
                          {d.over}.{d.ballInOver}
                        </td>
                        <td>{service.playerName(d.strikerId)}</td>
                        <td>{service.playerName(d.bowlerId)}</td>
                        <td>{d.totalRuns}</td>
                        <td>{d.wicketKind ?? <NoValue />}</td>
                        <td>
                          <button
                            type="button"
                            className="secondary why-button"
                            data-testid="replay-why-button"
                            data-sequence={d.sequence}
                            aria-label={`Why? Explain ball ${d.over}.${d.ballInOver} of innings ${d.inningsIndex + 1}`}
                            onClick={() => {
                              setReplayInspector({ sequence: d.sequence, inspection: null });
                              // Let the dialog open first; the replay is worked out from the verified archive session.
                              setTimeout(() => {
                                const inspection = inspectDelivery(replay.session, d.sequence);
                                setReplayInspector((current) => current?.sequence === d.sequence ? { ...current, inspection } : current);
                              }, 0);
                            }}
                          >
                            Why?
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <DeliveryInspector
                open={replayInspector !== null}
                inspection={replayInspector?.inspection ?? null}
                names={(id) => service.playerName(id)}
                onClose={() => setReplayInspector(null)}
                returnFocus={() => {
                  const sequence = replayInspector?.sequence;
                  return sequence === undefined ? null : document.querySelector<HTMLElement>(`[data-testid="replay-why-button"][data-sequence="${sequence}"]`);
                }}
              />
            </div>
          );
        })()}
    </section>
  );

  /**
   * The preferences on the career's Settings screen. CP12 (CD-046): the same controls, writing the same stored values,
   * also make the Settings page that the title screen opens when no career is loaded.
   */
  const settingsGrid = (
    <div className="settings-grid">
      <label>
        Text scale
        <select value={scale} onChange={(event) => setScale(event.currentTarget.value)}>
          <option value="90">90%</option>
          <option value="100">100%</option>
          <option value="115">115%</option>
          <option value="125">125%</option>
          <option value="150">150%</option>
        </select>
      </label>
      <label>
        Layout density
        <select value={density} onChange={(event) => setDensity(event.currentTarget.value)}>
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={reducedMotion}
          onChange={(event) => setReducedMotion(event.currentTarget.checked)}
        />{" "}
        Reduced motion
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={showTacticalBriefings}
          onChange={(event) => setShowTacticalBriefings(event.currentTarget.checked)}
        />{" "}
        Show tactical briefings &amp; assistant
      </label>
      <label>
        Highlight pacing
        <select
          aria-label="Highlight pacing"
          value={highlightPacing}
          onChange={(event) =>
            setHighlightPacing(event.currentTarget.value as HighlightPacingMode)
          }
        >
          <option value="EVERY_BALL">Every ball</option>
          <option value="KEY_MOMENT">Key moments</option>
          <option value="FAST">Fast</option>
        </select>
      </label>
      <GraphicsQualitySelect />
      <ScenesSelect />
      <label>
        Highlight motion
        <select
          aria-label="Highlight motion"
          value={highlightMotion}
          onChange={(event) =>
            setHighlightMotion(event.currentTarget.value as HighlightMotionMode)
          }
        >
          <option value="AUTO">System default</option>
          <option value="REDUCED">Reduced motion</option>
        </select>
      </label>
      <label>
        Match moments
        <select
          aria-label="Match moments"
          value={matchMoments}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setMatchMoments(value === "brief" || value === "off" ? value : "full");
          }}
        >
          <option value="full">Full</option>
          <option value="brief">Brief</option>
          <option value="off">Off</option>
        </select>
      </label>
      <label>
        Match commentary
        <select
          aria-label="Match commentary"
          value={matchCommentary}
          onChange={(event) => setMatchCommentary(event.currentTarget.value)}
        >
          <option value="full">Standard</option>
          <option value="detailed">Detailed</option>
          <option value="brief">Brief</option>
          <option value="off">Off</option>
        </select>
      </label>
      <label>
        Commentators
        <select aria-label="Commentators" value={commentaryStyle} onChange={(event) => setCommentaryStyle(event.currentTarget.value as CommentaryStyle)}>
          <option value="lively">Lively</option>
          <option value="classic">Classic</option>
        </select>
      </label>
      <label>
        Match sound
        <select
          aria-label="Match sound"
          value={audioPrefs.muted ? "muted" : "on"}
          onChange={(event) => {
            const muted = event.currentTarget.value === "muted";
            setAudioPrefs((prev) => ({
              ...prev,
              muted,
            }));
          }}
        >
          <option value="on">On</option>
          <option value="muted">Muted (silent)</option>
        </select>
      </label>
      <label>
        Crowd volume ({audioPrefs.crowdVolume}%)
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          aria-label="Career crowd volume"
          value={audioPrefs.crowdVolume}
          onChange={(event) => {
            const crowdVolume = Number(event.currentTarget.value);
            setAudioPrefs((prev) => ({
              ...prev,
              crowdVolume,
            }));
          }}
        />
      </label>
      <label>
        Effects volume ({audioPrefs.effectsVolume}%)
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          aria-label="Career effects volume"
          value={audioPrefs.effectsVolume}
          onChange={(event) => {
            const effectsVolume = Number(event.currentTarget.value);
            setAudioPrefs((prev) => ({
              ...prev,
              effectsVolume,
            }));
          }}
        />
      </label>
      <label>
        Commentary narration volume ({audioPrefs.commentaryVolume}%)
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          aria-label="Career commentary narration volume"
          value={audioPrefs.commentaryVolume}
          onChange={(event) => {
            const commentaryVolume = Number(event.currentTarget.value);
            setAudioPrefs((prev) => ({
              ...prev,
              commentaryVolume,
            }));
          }}
        />
      </label>
      <label>
        Interface volume ({audioPrefs.interfaceVolume}%)
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          aria-label="Career interface volume"
          value={audioPrefs.interfaceVolume}
          onChange={(event) => {
            const interfaceVolume = Number(event.currentTarget.value);
            setAudioPrefs((prev) => ({
              ...prev,
              interfaceVolume,
            }));
          }}
        />
      </label>
      <label>
        Commentators&apos; voices
        <select aria-label="Commentators' voices" value={voices ? "on" : "off"} onChange={(event) => setVoicesWanted(event.currentTarget.value === "on")}>
          <option value="on">Dot and Barney speak</option>
          <option value="off">Read only</option>
        </select>
      </label>
      <label className="check-label">
        <input type="checkbox" checked={adult} onChange={(event) => setAdultHumour(event.currentTarget.checked)} />{" "}
        Adult humour
      </label>
      <label>
        Spoken narration
        <select
          aria-label="Spoken narration"
          value={audioPrefs.narrationEnabled ? "on" : "off"}
          onChange={(event) => {
            const narrationEnabled = event.currentTarget.value === "on";
            setAudioPrefs((prev) => ({
              ...prev,
              narrationEnabled,
            }));
          }}
        >
          <option value="off">Off</option>
          <option value="on">On, when Dot and Barney are off</option>
        </select>
      </label>
      <label>
        Audio captions
        <select
          aria-label="Audio captions"
          value={audioPrefs.captionsEnabled ? "shown" : "hidden"}
          onChange={(event) => {
            const captionsEnabled = event.currentTarget.value === "shown";
            setAudioPrefs((prev) => ({
              ...prev,
              captionsEnabled,
            }));
          }}
        >
          <option value="shown">Shown</option>
          <option value="hidden">Hidden</option>
        </select>
      </label>
    </div>
  );

  if (busy && !state && savedCareers.length === 0) {
    return <CareerBootStatus phase={bootPhase} />;
  }

  // CP12 (CD-046): Settings from the title screen when no career is loaded. The same controls as the career's Settings
  // screen, writing the same values already kept in this browser; nothing new is stored.
  if (!state && openSettings) {
    return (
      <main
        className={`career-shell text-scale-root density-${density} ${reducedMotionClass(reducedMotion)}`}
        style={{ fontSize: `${Number(scale) / 100}rem`, ["--text-scale" as string]: Number(scale) / 100 }}
        data-testid="settings-screen"
      >
        <ModeMasthead title="Settings" back={{ label: "Title screen", href: "#title" }} />
        {activeError && <ErrorBanner rawError={activeError} />}
        <section aria-labelledby="settings-heading">
          <h2 id="settings-heading">Display, matches and sound</h2>
          <p>
            Kept in this browser, not in a save. Text scale and layout density apply to the career screens. Reduced
            motion applies to the career screens, the title screen, Scenarios, Tournaments and Rain and player reviews;
            a match has its own text size, layout and Highlight motion under Match settings. The match and sound settings
            apply everywhere. Career file actions appear here once a career is loaded.
          </p>
          {settingsGrid}
          <p>
            <a className="button-link" href="#career">
              Start or continue a career
            </a>
          </p>
        </section>
      </main>
    );
  }

  if (!state) {
    return (
      <main
        className={`career-shell club-selection text-scale-root density-${density} ${reducedMotionClass(reducedMotion)}`}
        style={{ fontSize: `${Number(scale) / 100}rem`, ["--text-scale" as string]: Number(scale) / 100 }}
      >
        {inspectionOnly && (
          <p role="status">
            Career inspection only. Return to the active match before changing the career.
          </p>
        )}
        <header className="career-masthead">
          <div>
            <p className="eyebrow">{GAME_NAME}</p>
            <h1 tabIndex={-1}>
              Start a <span>Career</span>
            </h1>
          </div>
          <a
            className="button-link"
            href="#exhibition"
            onClick={() => {
              if (!inspectionOnly) sessionStorage.removeItem(LAUNCH_KEY);
            }}
          >
            {inspectionOnly ? "Return to match" : "Exhibition matches"}
          </a>
          {!inspectionOnly && (
            <a className="button-link" href="#scenarios">
              Scenario challenges
            </a>
          )}
          {!inspectionOnly && (
            <a className="button-link" href="#tournaments">
              Tournaments
            </a>
          )}
          {!inspectionOnly && (
            <a className="button-link" href="#title">
              Title screen
            </a>
          )}
          {!inspectionOnly && (
            <a className="button-link" href="#rain">
              Rain-affected matches
            </a>
          )}
          <a className="button-link" href="#roster-career">
            Imported roster career
          </a>
        </header>

        {activeError && <ErrorBanner rawError={activeError} />}
        {checkpointInspectorSection}
        <Suspense fallback={null}>
          {abandonedNote && <AbandonedNote text={abandonedNote} />}
          <UnreadableCareers kinds={EIGHT_TEAM_KINDS} known={careersListed ? savedCareers.map((save) => save.saveId) : null} blocked={abandonBlocked} backup={backupOf} onGone={(message) => void careerAbandoned(message)} />
        </Suspense>
        {savedCareers.length > 0 && (
          <section className="career-panel">
            <h2>Continue career</h2>
            <div className="save-list">
              {savedCareers.map((save) => {
                const inspectBtnId = `inspect-checkpoints-${save.saveId}`;
                const modeLabel =
                  save.careerMode === "PERSISTENT_WORLD"
                    ? `Season ${save.currentSeasonNumber} (${save.currentCalendarYear}) · ${save.completedSeasonCount} closed`
                    : "Single season, from an early version";
                return (
                  <div
                    key={save.saveId}
                    className="save-slot-row"
                    role="group"
                    aria-label={save.title}
                  >
                    <button
                      className="save-continue-btn"
                      disabled={busy || inspectionOnly}
                      onClick={() =>
                        action(async () => {
                          try {
                            await service.loadCareer(save.saveId);
                            setCheckpointView(null);
                            setStatsScope("ACTIVE");
                            setHistorySeasonView(null);
                            setScreen("HOME");
                          } catch (err) {
                            try {
                              const inspection = await service.inspectCareerCheckpoints(save.saveId);
                              setCheckpointTriggerId(inspectBtnId);
                              setRecoveryTitle(`${inspection.title} (Recovered)`);
                              setCheckpointView(inspection);
                            } catch {
                              /* ignore secondary inspection error */
                            }
                            throw err;
                          }
                        })
                      }
                    >
                      {save.title} · {save.completedFixtures}/56 fixtures · {careerPhaseLabel(save.phase)}
                      <small>
                        {modeLabel} · {formatGameDate(save.currentDate)}
                      </small>
                    </button>
                    <button
                      id={inspectBtnId}
                      type="button"
                      className="save-inspect-btn"
                      disabled={busy || inspectionOnly}
                      onClick={() => void openCheckpointInspector(save.saveId, inspectBtnId)}
                    >
                      Checkpoints
                    </button>
                    <Suspense fallback={null}>
                      <AbandonCareer
                        row
                        saveId={save.saveId}
                        title={save.title}
                        club={listedClub(save)}
                        season={modeLabel}
                        blocked={abandonBlocked}
                        backup={() => backupOf(save.saveId)}
                        onGone={(message) => void careerAbandoned(message)}
                      />
                    </Suspense>
                  </div>
                );
              })}
            </div>
          </section>
        )}
        <section>
          <h2>New career</h2>
          <fieldset className="new-career-world" data-testid="new-career-world">
            <legend>World</legend>
            <label>
              <input type="radio" name="new-career-world" value="EIGHT" checked={newCareerWorld === "EIGHT"} disabled={busy || inspectionOnly} onChange={() => setNewCareerWorld("EIGHT")} />{" "}
              Eight-team league
            </label>{" "}
            <label>
              <input type="radio" name="new-career-world" value="TIERED" checked={newCareerWorld === "TIERED"} disabled={busy || inspectionOnly} onChange={() => setNewCareerWorld("TIERED")} />{" "}
              Three-tier world (24 clubs, promotion and relegation, internationals)
            </label>
          </fieldset>
          {newCareerWorld === "TIERED" ? (
            <div className="action-row">
              <a className="button-link" href="#tiered-career" data-testid="open-tiered-career">Choose a club in the three-tier world</a>
            </div>
          ) : (<>
          <p>
            Choose the team you will manage across consecutive 14-round, 56-match T20 seasons.
          </p>
          {editingWorld ? (
            <WorldEditor
              base={careerWorld}
              initial={stagedWorld}
              onClose={() => {
                setEditingWorld(false);
                setRestoreEditorFocus(true);
              }}
              onStage={(copy) => {
                setStagedWorld(copy);
                setEditingWorld(false);
                setRestoreEditorFocus(true);
              }}
            />
          ) : (
            <div className="action-row">
              <button
                ref={editWorldButton}
                type="button"
                onClick={() => setEditingWorld(true)}
              >
                Edit names and colours
              </button>
              {stagedWorld && (
                <button type="button" onClick={() => setStagedWorld(null)}>
                  Use original world
                </button>
              )}
            </div>
          )}
          {stagedWorld && (
            <p role="status">
              Edited world ready for a new career. Existing careers remain unchanged.
            </p>
          )}
          <div className="team-picker">
            {displayWorld.teams.map((candidate) => (
              <button
                key={candidate.teamId}
                className="team-card"
                disabled={busy || inspectionOnly || editingWorld}
                onClick={() => createCareer(candidate.teamId)}
              >
                <TeamCrest teamId={candidate.teamId} name={candidate.name} colours={candidate.colours} size={112} decorative ribbon={false} />
                <ClubKit teamId={candidate.teamId} name={candidate.name} colours={candidate.colours} view="shirt" height={112} />
                <strong>{candidate.name}</strong>
                <span>
                  {
                    displayWorld.grounds.find(
                      (ground) => ground.groundId === candidate.teamId.replace("team", "ground"),
                    )?.name
                  }
                </span>
                <span className="team-colours" aria-hidden="true">
                  {candidate.colours.map((colour, index) => (
                    <i key={index} style={{ backgroundColor: colour }} />
                  ))}
                </span>
              </button>
            ))}
          </div>
          </>)}
        </section>
        <section className="career-disclosure" aria-label="Product status">
          <strong>Playable alpha.</strong> Eight fictional clubs · multi-season T20 careers with youth
          development, domestic contracts and club wage budgets.
        </section>
        <section className="career-panel import-panel">
          <h2>Import a career file</h2>
          <label>
            Choose .lcxxvi archive
            <input
              type="file"
              accept=".lcxxvi,application/zip"
              disabled={inspectionOnly}
              onChange={(event) => void importCareer(event.currentTarget.files?.[0] ?? null)}
            />
          </label>
        </section>
      </main>
    );
  }

  const completedManaged = state.completedMatches.filter((completion) =>
    [completion.homeTeamId, completion.awayTeamId].includes(controlledTeam!),
  );
  const currentRound = nextFixture?.roundNumber ?? 14;
  const status = service.getStatus();
  const currentSaveId = service.getSaveId();
  const activeRevision = persistentWorld ? persistentWorld.revision : state.revision;
  const inspectedCompletedSeason =
    persistentWorld && historySeasonView !== null
      ? persistentWorld.completedSeasons.find((s) => s.seasonNumber === historySeasonView) ?? null
      : null;

  return (
    <main
      className={`career-shell text-scale-root density-${density} ${reducedMotionClass(reducedMotion)}`}
      style={{ fontSize: `${Number(scale) / 100}rem`, ["--text-scale" as string]: Number(scale) / 100 }}
    >
      {inspectionOnly && (
        <p role="status">
          Career inspection only. Return to the active match before changing the career.
        </p>
      )}
      <header className="career-masthead">
        <div>
          <p className="eyebrow">{GAME_NAME} · Management</p>
          <h1 tabIndex={-1}>{team && <TeamCrest teamId={team.teamId} name={team.name} colours={team.colours} size={48} decorative />}{team?.name ?? "Career"}</h1>
          {team && (
            <div className="team-colours" aria-hidden="true">
              {team.colours.map((colour, index) => (
                <i key={index} style={{ backgroundColor: colour }} />
              ))}
            </div>
          )}
          <p data-testid="career-masthead-subtitle">
            {persistentWorld
              ? `Season ${persistentWorld.currentSeasonNumber} (${persistentWorld.currentCalendarYear}) · `
              : "Single season · "}
            {state.phase === "COMPLETE"
              ? "Season complete"
              : `Round ${currentRound} · ${formatGameDate(state.careerState.currentDate)}`}
          </p>
        </div>
        {/* The save revision stays on the badge as data for support and tests; players see fixtures, not revisions (CD-031). */}
        <div className="save-badge" data-status={status.toLowerCase()} data-revision={activeRevision}>
          <strong>{status}</strong>
          <small>
            {state.completedMatches.length}/56 fixtures
          </small>
        </div>
      </header>

      {/* E8: five places in the club. A place with more than one screen shows its screens in a second row. */}
      <nav className="career-nav" aria-label="Career navigation">
        {CLUB_PLACES.filter((place) => place.id !== "OFFICE" || persistentWorld).map((place) => {
          const current = place.screens.includes(screen);
          return (
            <button
              key={place.id}
              aria-current={current ? (place.screens.length === 1 ? "page" : "true") : undefined}
              onClick={() => {
                setActiveReplay(null);
                if (!current) setScreen(place.screens[0]!);
              }}
            >
              {place.label}
            </button>
          );
        })}
      </nav>
      {CLUB_PLACES.filter((place) => place.screens.length > 1 && place.screens.includes(screen)).map((place) => (
        <nav key={place.id} className="career-nav career-nav-sections" aria-label={`${place.label} sections`} data-testid="career-nav-sections">
          {place.screens.map((item) => (
            <button
              key={item}
              aria-current={screen === item ? "page" : undefined}
              onClick={() => {
                setActiveReplay(null);
                setScreen(item);
              }}
            >
              {SECTION_LABEL[item] ?? item}
            </button>
          ))}
        </nav>
      ))}
      {/* E8: other game modes sit apart from the club's own screens, so the career reads as one place. */}
      <nav className="career-nav career-nav-modes" aria-label="Other ways to play" data-testid="career-nav-modes">
        <span className="career-nav-label" aria-hidden="true">Away from the club</span>
        <a
          href="#exhibition"
          onClick={() => {
            if (!inspectionOnly) sessionStorage.removeItem(LAUNCH_KEY);
          }}
        >
          {inspectionOnly ? "Return to match" : "Exhibition"}
        </a>
        {!inspectionOnly && <a href="#scenarios">Scenarios</a>}
        {!inspectionOnly && <a href="#tournaments">Tournaments</a>}
        {!inspectionOnly && <a href="#rain">Rain matches</a>}
        {/* CP12: a way back to the front door from inside a career (before, only Choose career, then its Title link). */}
        {!inspectionOnly && <a href="#title">Title screen</a>}
        <button
          disabled={busy || inspectionOnly}
          onClick={() =>
            void action(async () => {
              await service.leaveCareer();
              setActiveReplay(null);
              setCheckpointView(null);
              setScreen("HOME");
            })
          }
        >
          Choose career
        </button>
      </nav>


      {persistentWorld && !economyState && (
        <section className="career-panel" aria-label="Player lifecycle upgrade">
          <p>
            {lifecycleState ? (
              <>
                This career was started before contracts and wages were added. You can make a copy with
                contracts, wages and free agents in a new slot; this save stays as it is.
              </>
            ) : (
              <>
                This career was started before player ageing, youth players and contracts were added.
                You can make a copy with player development, or one with contracts and wages too, in a
                new slot; this save stays as it is.
              </>
            )}
          </p>
          <div className="action-row">
            {!lifecycleState && (
              <button
                type="button"
                data-testid="upgrade-v1-to-lifecycle-btn"
                disabled={busy || inspectionOnly || service.isReadOnly()}
                onClick={() =>
                  void action(async () => {
                    await refuseUpgradeWhileMatchPending();
                    await service.upgradeStage2V1ToStage3V2();
                    setActiveReplay(null);
                    setStatsScope("ACTIVE");
                  })
                }
              >
                Make a copy with player development
              </button>
            )}
            <button
              type="button"
              data-testid="upgrade-to-stage4-economy-btn"
              disabled={busy || inspectionOnly || service.isReadOnly()}
              onClick={() =>
                void action(async () => {
                  await refuseUpgradeWhileMatchPending();
                  await service.upgradeToStage4EconomyV3();
                  setActiveReplay(null);
                  setStatsScope("ACTIVE");
                })
              }
            >
              Make a copy with contracts and wages
            </button>
          </div>
        </section>
      )}
      {(persistentWorld?.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V3" ||
        persistentWorld?.worldStateVersion === "LC_PERSISTENT_WORLD_STATE_V4") && (
        <section className="career-panel" aria-label="Save format update">
          <p>
            This career uses an older save format. A copy in the current format saves faster as the
            career grows and plays exactly the same. The copy goes into a new slot; this save stays as it is.
          </p>
          <div className="action-row">
            <button
              type="button"
              data-testid="copy-forward-to-v5-btn"
              disabled={busy || inspectionOnly || service.isReadOnly()}
              onClick={() =>
                void action(async () => {
                  await refuseUpgradeWhileMatchPending();
                  await service.copyForwardToWorldStateV5();
                  setActiveReplay(null);
                  setStatsScope("ACTIVE");
                })
              }
            >
              Make a copy in the current format
            </button>
          </div>
        </section>
      )}
      {activeError && <ErrorBanner rawError={activeError} />}
      {service.isReadOnly() && (
        <p className="career-warning">
          This career is open in another tab, so it can only be read here.
        </p>
      )}
      {service.wasRecovered() && (
        <p className="career-warning">
          This is a new copy of the career, brought back from its last good save point. The damaged save
          was kept as it was.
        </p>
      )}

      {screen === "HOME" && (
        <HomeScreen
          service={service}
          state={state}
          persistentWorld={persistentWorld}
          busy={busy}
          inspectionOnly={inspectionOnly}
          action={action}
          nextFixture={nextFixture}
          pendingMatch={pendingMatch}
          playMatch={playMatch}
          simulateMatch={async () => {
            await service.simulateManagedFixture();
            await settleStandard();
            setPendingMatch(null);
          }}
          closeSeason={async () => {
            const closingId = state.seasonId;
            await service.closeSeasonAndAdvance(closingId);
            setActiveReplay(null);
            setStatsScope("ACTIVE");
          }}
          copyToPersistentWorld={async () => {
            await service.copySingleSeasonToPersistentWorld();
            setActiveReplay(null);
            setStatsScope("ACTIVE");
          }}
          displayWorld={displayWorld}
          showTacticalBriefings={showTacticalBriefings}
          controlledTeam={controlledTeam}
          tableRow={tableRow}
          completedManaged={completedManaged}
          openAnalysis={openAnalysisFromReport}
          openPlayer={(id) => openPlayer(id, "HOME")}
          openContracts={() => setScreen("CONTRACTS")}
        />
      )}

      {screen === "CAREER" && (
        <CareerScreen
          service={service}
          state={state}
          persistentWorld={persistentWorld}
          busy={busy}
          controlledTeam={controlledTeam}
          completionByFixture={completionByFixture}
          currentRound={currentRound}
          historySeasonView={historySeasonView}
          setHistorySeasonView={setHistorySeasonView}
          inspectedCompletedSeason={inspectedCompletedSeason}
          latestEconomyTransition={latestEconomyTransition}
          latestTransition={latestTransition}
          openReplay={openReplay}
          replayViewerSection={replayViewerSection}
          tableRow={tableRow}
          careerStories={careerStories}
        />
      )}

      {screen === "SQUAD" && (
        <SquadScreen
          service={service}
          state={state}
          persistentWorld={persistentWorld}
          busy={busy}
          inspectionOnly={inspectionOnly}
          action={action}
          controlledTeam={controlledTeam}
          displayWorld={displayWorld}
          economyState={economyState}
          lifecycleState={lifecycleState}
          openPlayer={openPlayer}
        />
      )}

      {screen === "FIXTURES" && (
        <FixturesScreen
          service={service}
          state={state}
          busy={busy}
          nextFixture={nextFixture}
          showTacticalBriefings={showTacticalBriefings}
          controlledTeam={controlledTeam}
          completionByFixture={completionByFixture}
          openReplay={openReplay}
          replayViewerSection={replayViewerSection}
        />
      )}

      {screen === "STATISTICS" && (
        <StatisticsScreen
          service={service}
          state={state}
          persistentWorld={persistentWorld}
          persistentWorldRef={persistentWorldRef}
          busy={busy}
          controlledTeam={controlledTeam}
          statsScope={statsScope}
          setStatsScope={setStatsScope}
          historicalOpponent={historicalOpponent}
          setHistoricalOpponent={setHistoricalOpponent}
          historicalVenue={historicalVenue}
          setHistoricalVenue={setHistoricalVenue}
          historicalBattingPosition={historicalBattingPosition}
          setHistoricalBattingPosition={setHistoricalBattingPosition}
          historicalPlayerStatus={historicalPlayerStatus}
          setHistoricalPlayerStatus={setHistoricalPlayerStatus}
          historicalLeaderboardMetric={historicalLeaderboardMetric}
          setHistoricalLeaderboardMetric={setHistoricalLeaderboardMetric}
          historicalProjection={historicalProjection}
          historicalSeasonScope={historicalSeasonScope}
          awardsSeasonFilter={awardsSeasonFilter}
          setAwardsSeasonFilter={setAwardsSeasonFilter}
          openPlayer={openPlayer}
          openReplay={openReplay}
          replayViewerSection={replayViewerSection}
        />
      )}

      {screen === "HALL" && (
        <CareerHall service={service} version={careerArchivesVersion} controlledTeam={controlledTeam} openPlayer={(id) => openPlayer(id, "HALL")} />
      )}

      {screen === "CONTRACTS" && (
        <ContractsScreen
          service={service}
          state={state}
          persistentWorld={persistentWorld}
          busy={busy}
          inspectionOnly={inspectionOnly}
          action={action}
          controlledTeam={controlledTeam}
          team={team}
          displayWorld={displayWorld}
          economyState={economyState}
          managedBudget={managedBudget}
          freeAgentRoleFilter={freeAgentRoleFilter}
          setFreeAgentRoleFilter={setFreeAgentRoleFilter}
          ledgerScope={ledgerScope}
          setLedgerScope={setLedgerScope}
          getOfferDraft={getOfferDraft}
          updateOfferDraft={updateOfferDraft}
          openPlayer={openPlayer}
        />
      )}

      {screen === "PLAYER" &&
        (() => {
          const freeAgentMatch =
            playerId && economyState
              ? economyState.freeAgents.find((fa) => fa.player.playerId === playerId) ?? null
              : null;
          const resolved = playerId
            ? service.findPlayerIncludingRetired(playerId) ??
              (freeAgentMatch ? { player: freeAgentMatch.player, retired: null } : null)
            : null;
          if (!resolved) return null;
          const { player, retired } = resolved;
          const activeContract = service.playerContract(player.playerId);
          const careerClubs =
            activeContract?.careerTeamIds.map((tid) => service.teamName(tid)) ??
            freeAgentMatch?.careerTeamIds.map((tid) => service.teamName(tid)) ??
            [];
          const careerStats =
            persistentWorld?.careerProjection.players.find(
              (candidate) => candidate.playerId === player.playerId,
            ) ?? null;
          const breakdown: PlayerSeasonBreakdownRow[] = persistentWorld
            ? [
                ...persistentWorld.completedSeasons
                  .map((season): PlayerSeasonBreakdownRow | null => {
                    const row = season.players.find((p) => p.playerId === player.playerId);
                    return row
                      ? {
                          seasonNumber: season.seasonNumber,
                          calendarYear: season.calendarYear,
                          phase: "COMPLETE",
                          stats: row,
                        }
                      : null;
                  })
                  .filter((row): row is PlayerSeasonBreakdownRow => row !== null),
                ...((): PlayerSeasonBreakdownRow[] => {
                  const activeRow = state.projection.players.find(
                    (p) => p.playerId === player.playerId,
                  );
                  if (activeRow) {
                    return [
                      {
                        seasonNumber: persistentWorld.currentSeasonNumber,
                        calendarYear: persistentWorld.currentCalendarYear,
                        phase: state.phase,
                        stats: activeRow,
                      },
                    ];
                  }
                  if (!retired) {
                    const activeTeamId: string =
                      displayWorld.teams.find((t) => t.squadIds.includes(player.playerId))?.teamId ??
                      persistentWorld.controlledTeamId ??
                      "team01";
                    return [
                      {
                        seasonNumber: persistentWorld.currentSeasonNumber,
                        calendarYear: persistentWorld.currentCalendarYear,
                        phase: state.phase,
                        stats: {
                          playerId: player.playerId,
                          teamId: activeTeamId,
                          matches: 0,
                          runs: 0,
                          dismissals: 0,
                          ballsFaced: 0,
                          fours: 0,
                          sixes: 0,
                          battingAverageX100: null,
                          strikeRateX100: null,
                          bowlingRunsConceded: 0,
                          bowlingLegalBalls: 0,
                          bowlingWickets: 0,
                          maidens: 0,
                          bowlingAverageX100: null,
                          economyX100: null,
                          bowlingStrikeRateX100: null,
                        },
                      },
                    ];
                  }
                  return [];
                })(),
              ]
            : [];
          const historicalRecord = service.historicalPlayerRecord(player.playerId);
          return (
            <>
              {replayViewerSection}
              <PlayerPage
                player={player}
                condition={retired ? null : service.playerCondition(player.playerId)}
                stats={
                  state.projection.players.find(
                    (candidate) => candidate.playerId === player.playerId,
                  ) ?? null
                }
                careerStats={careerStats}
                seasonBreakdown={breakdown}
                age={service.playerAge(player.birthDate)}
                retiredRecord={retired}
                skillLedgerEntry={service.playerLifecycleLedgerEntry(player.playerId)}
                lastTeamName={retired ? service.teamName(retired.lastTeamId) : null}
                activeContract={activeContract}
                contractTeamName={activeContract ? service.teamName(activeContract.teamId) : null}
                isFreeAgent={Boolean(freeAgentMatch)}
                careerClubNames={careerClubs}
                historicalRecord={historicalRecord}
                awardsSummary={service.getPlayerAwardsSummary(player.playerId)}
                stories={careerStories.filter((story) => story.subjectPlayerId === player.playerId)}
                teamName={(tid) => service.teamName(tid)}
                groundName={(gid) => service.groundName(gid)}
                onOpenReplay={(fixtureId, triggerId) => void openReplay(fixtureId, triggerId)}
                format={playerFormat}
                onFormat={changePlayerFormat}
                onBack={() => {
                  setActiveReplay(null);
                  setRestorePlayerFocus(player.playerId);
                  setScreen(playerOrigin);
                }}
                backLabel={
                  playerOrigin === "HOME"
                    ? "Back to Clubhouse"
                    : playerOrigin === "SQUAD"
                    ? "Back to squad"
                    : playerOrigin === "CONTRACTS"
                      ? "Back to contracts"
                      : playerOrigin === "CAREER"
                        ? "Back to career"
                        : playerOrigin === "FIXTURES"
                          ? "Back to fixtures"
                          : playerOrigin === "HALL"
                          ? "Back to the Hall of Fame"
                          : "Back to statistics"
                }
              />
            </>
          );
        })()}

      {screen === "SETTINGS" && (
        <section aria-labelledby="settings-heading">
          <h2 id="settings-heading">Settings</h2>
          <EngineNote testId="settings-match-engine" lead="Every match of this career, yours and the computer's, is played on" modelId={careerModelId} />
          {settingsGrid}
          <div className="career-panel settings-actions">
            <h3>Career file &amp; recovery</h3>
            <div className="action-row">
              <button disabled={busy || inspectionOnly} onClick={() => void exportCareer()}>
                Export .lcxxvi
              </button>
              {currentSaveId && (
                <button
                  id="settings-inspect-checkpoints"
                  type="button"
                  disabled={busy || inspectionOnly}
                  onClick={() =>
                    void openCheckpointInspector(currentSaveId, "settings-inspect-checkpoints")
                  }
                >
                  Inspect checkpoints
                </button>
              )}
            </div>
            <label className="file-import-label">
              Import validated .lcxxvi archive
              <input
                type="file"
                accept=".lcxxvi,application/zip"
                disabled={inspectionOnly}
                onChange={(event) => void importCareer(event.currentTarget.files?.[0] ?? null)}
              />
            </label>
          </div>
          {/* CD-041: the manual copy lives with the other career file actions, not at the foot of every screen. */}
          <section className="career-panel settings-actions" aria-label="Manual career copy">
            <h3>Career copy</h3>
            <p>Save a separate copy of this career under a new name. The current career carries on unchanged.</p>
            <div className="action-row">
              <label>
                Copy name{" "}
                <input
                  value={copyName}
                  maxLength={120}
                  onChange={(event) => setCopyName(event.currentTarget.value)}
                />
              </label>
              <button
                disabled={busy || service.isReadOnly() || !copyName.trim()}
                onClick={() =>
                  void action(async () => {
                    await service.createManualCopy(copyName);
                    setCopyName("");
                  })
                }
              >
                Save career copy
              </button>
            </div>
          </section>
          {currentSaveId && (
            <Suspense fallback={null}>
              <AbandonCareer
                saveId={currentSaveId}
                title={service.getTitle() ?? "This career"}
                club={state.controlledTeamId ? service.teamName(state.controlledTeamId) : null}
                season={persistentWorld ? `Season ${persistentWorld.currentSeasonNumber} (${persistentWorld.currentCalendarYear})` : null}
                blocked={abandonBlocked}
                isOpen
                backup={async () => ({ fileName: exportName(service), bytes: await service.exportCareer() })}
                leave={() => service.leaveCareer()}
              />
            </Suspense>
          )}
          {checkpointInspectorSection}
        </section>
      )}
      <section className="career-disclosure compact" aria-label="About this career">
        <EngineNote testId="career-match-engine" lead="Fictional players and clubs. Results are the game's own, not real cricket: this career is played on" modelId={careerModelId} />
      </section>
      <SupportNotes title="This career">
        <p data-testid="career-support-versions">
        {persistentWorld
          ? economyState && lifecycleState
            ? `Fictional data · ${careerEngineStatus} · persistent world V3 (${persistentWorld.completedSeasons.length} completed seasons) · fictional lifecycle (${lifecycleState.model.modelVersion}) · fictional domestic contracts & budgets (${economyState.model.modelVersion}, symmetrical AI caps) · DLS disabled · fixture autopilot is deterministic baseline completion, not tactical AI.`
            : lifecycleState
              ? `Fictional data · ${careerEngineStatus} · persistent world V2 (${persistentWorld.completedSeasons.length} completed seasons) · fictional player lifecycle (${lifecycleState.model.modelVersion}) · contracts and finances deferred in V2 · DLS disabled · fixture autopilot is deterministic baseline completion, not tactical AI.`
              : `Fictional data · ${careerEngineStatus} · Stage 2 V1 persistent world (${persistentWorld.completedSeasons.length} completed seasons) · permanent ageing and contracts deferred in V1 · DLS disabled · fixture autopilot is deterministic baseline completion, not tactical AI.`
          : `Fictional data · ${careerEngineStatus} · legacy V0.1 single-season career · DLS disabled · fixture autopilot is deterministic baseline completion, not tactical AI.`}
        </p>
        {persistentWorld && <p>World <code>{persistentWorld.worldIdentity.worldId}</code>, save format <code>{persistentWorld.worldStateVersion}</code>.</p>}
      </SupportNotes>
    </main>
  );
}
