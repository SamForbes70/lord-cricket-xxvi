import worldText from "../../../../packages/data/worlds/fictional-eight-01.json?raw";
import manifest from "../../../../packages/data/worlds/fictional-eight-01.manifest.json" with { type: "json" };
import { appendDirectiveEntry, canonicalJson, directiveJournalNeedsExport, directiveJournalTakesOrders, directiveSheetForTeam, emptyDirectiveJournal, emptyDirectiveJournalV5, type DelegationJournal, type DirectiveJournal, type NewGameWorldCopy, type StagedRosterPack } from "@lcxxvi/contracts";
import { createMatchAnalyticsAccumulator } from "@lcxxvi/projections";
import { inspectDelivery, DELIVERY_INSPECTOR_VERSION } from "@lcxxvi/simulation/inspector";
import {
  nextSafeBoundaryWeatherInterruption,
  type T20Session,
  type ODISession,
  type Red5Session,
  type RosterT20Session,
  type RosterODISession,
  type RosterRed5Session,
} from "@lcxxvi/simulation";
import {
  IndexedDbSaveRepository,
  sha256Text,
  createManagedMatchBindings,
  createPortableArchive,
  readPortableArchive,
  type ManagedBinding,
} from "@lcxxvi/persistence";
import { createMatchController } from "./controller.js";
import { slimMatchReplyJson } from "./saved-reply.js";
import { createDiagnostic, type DiagnosticFailure, type DiagnosticPreview } from "./diagnostic-export.js";
import { computerSideOf, EXPLANATION_HELD_BACK, explanationHeldBack, isBallChoiceMatch, shownDirectiveEntries } from "./side-view.js";
import { advanceWithCaptains, captainSeats, proposeCaptainCommand, type EngineCommand } from "./advance-with-captains.js";
import { directiveProvenance, directivesForDelivery, journalWithDirectiveSheet, newMatchJournal, newMatchPlace, type NewMatchPlace } from "./directive-runtime.js";
import { directiveFifthBowler, rankDirectiveBowlers } from "@lcxxvi/ai";
import { createODIMatchController } from "./controller-odi.js";
import { createRed5MatchController } from "./controller-red5.js";
import {
  ARCHIVE_PINS,
  GAMEPLAY_ARCHIVE_PINS,
  T20_MOMENT_ARCHIVE_PINS,
  T20_REVIEW_ARCHIVE_PINS,
  t20ArchivePinsFor,
  ODI_ARCHIVE_PINS,
  ODI_GAMEPLAY_ARCHIVE_PINS,
  ODI_MOMENT_ARCHIVE_PINS,
  ODI_REVIEW_ARCHIVE_PINS,
  odiArchivePinsFor,
  RED5_ARCHIVE_PINS,
  RED5_MOMENT_ARCHIVE_PINS,
  CAREER_LAUNCH_V8_TIERED_REVIEWS,
  CareerFixtureLaunchSchema,
  careerLaunchGameplayModel,
  careerLaunchRosterPack,
  careerLaunchWorldCopy,
  RequestSchema,
  UI_VERSION,
  PINS,
  type CareerFixtureLaunch,
  type ManagedStatus,
  type Request,
  type Response,
  type ScenarioStatus,
  type TournamentBinding,
} from "./protocol.js";
import { competitionById, scenarioById, scenarioDefinitions } from "@lcxxvi/data";
import { emptyScenarioLedger, evaluateScenarioResult, recordScenarioFinish, recordScenarioStart, scenarioAttemptFor } from "@lcxxvi/projections";
import type { ScenarioRecordLedger } from "@lcxxvi/contracts";
import { scenarioResultOf, startScenarioOnController } from "./scenario-runtime.js";
import { applySuperOverAction, loadSuperOverState, superOverEligible, superOverView, type SuperOverStore } from "./super-over-runtime.js";
import { fixtureSeed, sessionOnTournamentModel, tournamentMatchIdentity, type TournamentModel } from "../tournament/runner.js";
import { checkedTournamentModel } from "../tournament/simulate-next.js";
import { findTournamentBinding } from "../tournament/tournament-binding.js";
import { tourCompetition } from "../tournament/generated-roster.js";
import { EXHIBITION_T20_MODEL_ID, MODEL_REGISTRY, verifySuperOverRecord } from "@lcxxvi/simulation";
import type { SuperOverView } from "./protocol.js";
import { createLeaseRenewalGate } from "./lease-renewal-gate.js";
import { scoutMatchReply } from "./scouted-match-view.js";
import { checkedFullLaunch, fullLaunch, isTieredLaunch, isTieredPageLaunch, pageLaunch, type PageLaunch } from "./tiered-launch.js";
import { regenerateManagedResult } from "./managed-result.js";
import { createRequestQueue, requestIdOf } from "./request-queue.js";
import { isReviewMatch, isRosterReviewMatch, playedMatch, waitingAppeal, type ReviewSession, type SharedReviewEngine } from "./review-match.js";
import type { RosterReviewEngine } from "./roster-review-runtime.js";

const worldBytes = new TextEncoder().encode(worldText);
const repository = new IndexedDbSaveRepository();
const bindings = createManagedMatchBindings(() => new Date().toISOString());
let recoverSerial = 900_000_000;
const ownerId = self.name || `tab-${randomHex(16)}`;
let activeSaveId: string | null = null;
let activeWorldCopy: NewGameWorldCopy | null = null;
let activeRosterPack: StagedRosterPack | null = null;
let readOnly = false;
/** Keeps a background lease renewal from marking read only a state that a request changed while it was in flight. */
const leaseRenewal = createLeaseRenewalGate();
/**
 * True while the open match is the one this worker recovered from an older checkpoint into a new slot. It stays true
 * as that match is played on, and is cleared only when another match is opened, started, imported or deleted.
 */
let recovered = false;
let recoveredFromGeneration: number | null = null;
const emptyDelegation = (): DelegationJournal => ({ version: "LC_DELEGATION_JOURNAL_V1", changes: [] });
let delegation = emptyDelegation();
/**
 * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md): the open match's directive journal, or null. A standalone T20
 * exhibition started by this build has one (and so plays the computer captain V9, or V7 with an imported roster, and takes
 * standing orders), and so has a standalone one-day exhibition (batting orders; docs/design/ONE_DAY_STANDING_ORDERS.md;
 * same one-day captain). A career match started by this build on calibrated-t20-03 has one that only names captain V8
 * (docs/pavilion/step12/OPPONENT_CHASE_V8.md): no orders, and nothing of it on screen. On calibrated-t20-06 it names V9 in a
 * V5 journal, which has no way to say "no orders", so `ordersJournal` says it (ADR 054). Every other match, including every
 * match saved by an older build, has none and plays exactly as before.
 */
let directiveJournal: DirectiveJournal | null = null;
/** The open match's journal where the player may give orders, or null: what the screens show. */
const ordersJournal = () => (directiveJournal && directiveJournalTakesOrders(directiveJournal) && !isRosterReviewMatch(controller.peek()) ? directiveJournal : null);
/** The journal with an APPLIED entry for a committed command the directive compiler produced, or the journal unchanged. */
function journalAfter(proposed: object | undefined, commandId: string, committedRevision: number): DirectiveJournal | null {
  const provenance = proposed ? directiveProvenance.get(proposed) : undefined;
  if (!directiveJournal || !provenance || provenance.sources.length === 0) return directiveJournal;
  return appendDirectiveEntry(directiveJournal, {
    kind: "APPLIED", matchRevision: committedRevision, commandId, teamId: provenance.teamId, by: provenance.by,
    plan: provenance.plan, sources: [...provenance.sources],
  });
}
function directivesView() {
  const session = playedSession();
  const journal = ordersJournal();
  if (!journal || !session) return null;
  const format = journal.version === "LC_DIRECTIVE_JOURNAL_V3" ? "ODI" : "T20";
  const { entries } = shownJournal(session, journal);
  const recent = entries.filter((entry) => entry.kind === "APPLIED").slice(-8);
  return {
    format,
    captain: journal.captain,
    sheets: Object.fromEntries(session.setup.teams.map((team) => [team.teamId, directiveSheetForTeam(journal, team.teamId)])),
    recent: recent as Extract<DirectiveJournal["entries"][number], { kind: "APPLIED" }>[],
    entries: entries.length,
    bowlers: Object.fromEntries(session.setup.teams.map((team) => {
      const xi = team.xi.map((p) => ({ playerId: p.playerId, bowlingStyle: p.bowlingStyle ?? null, control: p.skills[format].control,
        movement: p.skills[format].movement, variation: p.skills[format].variation, stamina: p.skills[format].stamina }));
      const ranked = rankDirectiveBowlers(xi, team.keeperId);
      return [team.teamId, { ids: team.playerIds.filter((id) => ranked.includes(id)), fifthId: directiveFifthBowler(ranked), strongestId: ranked.at(-1) ?? null }];
    })),
    bowlingOrders: session.setup.versions.model === EXHIBITION_T20_MODEL_ID || journal.version === "LC_DIRECTIVE_JOURNAL_V5",
  } as const;
}
type AnySession = T20Session | ODISession | Red5Session;
/** ADR 053: the engines of matches with umpires who can be wrong. A file of its own, fetched before the first one starts or opens. */
let reviewEngines: typeof import("./review-runtime.js") | null = null;
async function loadReviewEngines(): Promise<void> {
  reviewEngines ??= await import("./review-runtime.js");
}
/** ADR 054: the same for a three-tier career's matches, in a file of its own. */
let rosterReviewEngine: RosterReviewEngine | null = null;
async function loadRosterReviewEngine(): Promise<RosterReviewEngine> {
  return (rosterReviewEngine ??= (await import("./roster-review-runtime.js")).ROSTER_REVIEW_ENGINE);
}
/** What reads the match given: a match with umpires is never open before its engine has been fetched. */
const reviewEngineFor = (session: Readonly<AnySession>): Omit<SharedReviewEngine, "inspect"> | null =>
  isRosterReviewMatch(session) ? rosterReviewEngine : reviewEngines && reviewEngines.REVIEW_ENGINES[session.setup.format as "T20" | "ODI"];
/** The open match for whatever reads one: without its appeals and reviews when it has them. Saving uses the match itself. */
function playedSession(): Readonly<AnySession> | null {
  const session = controller.peek() as AnySession | null;
  return session && playedMatch(session, reviewEngineFor(session));
}
/** The open match's finished appeals as everybody may see them, or null for a match that has none. */
function openAppeals() {
  const live = controller.peek() as AnySession | null;
  return isReviewMatch(live) ? reviewEngineFor(live as unknown as AnySession)!.seen(live) : null;
}
type MatchController =
  | ReturnType<typeof createMatchController>
  | ReturnType<typeof createODIMatchController>
  | ReturnType<typeof createRed5MatchController>;
/** A three-tier match's player names as the screens show them, by id: sent by the page before its first request, never saved. */
let shownNames: { matchGameId: string; shownNames: Readonly<Record<string, string>> } | null = null;
const shownNamesOf = (gameId: string) => (shownNames?.matchGameId === gameId ? shownNames.shownNames : null);
let controller: MatchController = makeController();
let initialised = false;
/** Why the last attempt to re-associate a restored match with its career failed, if it did. */
let bindNote: string | null = null;
let activeAnalyticsRebuild: { requestId: string; revision: number; cancelled: boolean } | null = null;
let lastFailure: DiagnosticFailure | null = null;
let diagnostic: { preview: DiagnosticPreview; bytes: Uint8Array; gameId: string | null; eventHash: string | null } | null = null;

function randomHex(bytesCount: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(bytesCount));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function nowMs(): number {
  return Date.now();
}
function nowIso(): string {
  return new Date().toISOString();
}
function privateSeed(): string {
  return randomHex(32);
}
function privateIdentity() {
  const token = randomHex(12);
  return { gameId: `game-${token}`, matchId: `match-${token}` };
}
/** A scenario uses its fixed seed and match id; only the game id (the save's identity) is fresh per attempt. */
function makeScenarioController(format: "T20" | "ODI" | "RED_BALL", seed: string, matchId: string): MatchController {
  const fixed = () => seed;
  const identity = () => ({ gameId: privateIdentity().gameId, matchId });
  if (format === "ODI") return createODIMatchController(worldBytes, manifest, fixed, identity);
  if (format === "RED_BALL") return createRed5MatchController(worldBytes, manifest, fixed, identity);
  return createMatchController(worldBytes, manifest, fixed, identity);
}
/** ADR 051: the side the page last said the computer captains (null: neither), for this match, or undefined before it has said. */
let toldComputerSide: Readonly<{ gameId: string; teamId: string | null }> | undefined;
const toldFor = (session: AnySession): string | null | undefined => (toldComputerSide?.gameId === String(session.setup.gameId) ? toldComputerSide.teamId : undefined);
/** The other club of a career's own match. The computer always captains it, whatever the page has said so far. */
function managedOpponentOf(session: AnySession): string | null {
  const fixture = boundFixture() ?? tieredGuard.fixture;
  return fixture?.managedTeamId && fixture.matchGameId === String(session.setup.gameId) ? session.setup.teams.find((t) => t.teamId !== fixture.managedTeamId)?.teamId ?? null : null;
}
/** A declaration, not a constant: the first controller is made above, before a constant here would exist. */
function computerSide(session: T20Session): string | null {
  return managedOpponentOf(session) ?? computerSideOf(session, delegation, toldFor(session));
}
const hiddenSide = (session: AnySession): string | null => session.setup.format === "T20" ? computerSide(session as T20Session) : null;
const shownJournal = <J extends DirectiveJournal | null>(session: AnySession, journal: J): J =>
  (journal && session.setup.format === "T20" ? { ...journal, entries: shownDirectiveEntries(session as T20Session, journal, hiddenSide(session)) } : journal);
function makeController(format: "T20" | "ODI" | "RED_BALL" = "T20"): MatchController {
  if (format === "ODI") return createODIMatchController(worldBytes, manifest, privateSeed, privateIdentity, { reviews: () => reviewEngines?.REVIEW_ENGINES.ODI ?? null, startWithReviews: true });
  if (format === "RED_BALL") return createRed5MatchController(worldBytes, manifest, privateSeed, privateIdentity, { moments: true });
  return createMatchController(worldBytes, manifest, privateSeed, privateIdentity, { reviews: () => reviewEngines?.REVIEW_ENGINES.T20 ?? null, rosterReviews: () => rosterReviewEngine, shownNames: shownNamesOf, computerTeamId: computerSide });
}
function sessionFormat(raw: unknown): "T20" | "ODI" | "RED_BALL" {
  const value = raw as { setup?: { format?: unknown } };
  return value?.setup?.format === "ODI" ? "ODI" : value?.setup?.format === "RED_BALL" ? "RED_BALL" : "T20";
}
function resumableSaveFor(saves: Awaited<ReturnType<typeof repository.list>>, matchGameId: string): string | null {
  const recoveredSave = saves.find(
    (save) => save.saveId.startsWith("recovered-") && save.matchGameId === matchGameId,
  );
  if (recoveredSave) return recoveredSave.saveId;
  const direct = `auto:${matchGameId}`;
  return saves.some((save) => save.saveId === direct) ? direct : null;
}
function metadata(session: AnySession, copy: NewGameWorldCopy | null = null) {
  const display = copy?.world;
  return {
    matchGameId: String(session.setup.gameId),
    matchId: String(session.setup.matchId),
    teams: [
      display?.teams.find(team => team.teamId === session.setup.teams[0].teamId)?.name ?? String(session.setup.teams[0].name),
      display?.teams.find(team => team.teamId === session.setup.teams[1].teamId)?.name ?? String(session.setup.teams[1].name),
    ] as [string, string],
    ground: display?.grounds.find(ground => ground.groundId === session.setup.ground.groundId)?.name ?? String(session.setup.ground.name),
    phase: String(session.core.phase),
    completed: session.core.phase === "COMPLETE",
  };
}
function defaultTitle(session: AnySession, copy: NewGameWorldCopy | null): string {
  const names = metadata(session, copy).teams;
  return `${names[0]} v ${names[1]}`;
}
/** Persistence keeps one world type per save: a roster pack is the world, so its name overrides are not stored. */
function persistedWorldCopy(): NewGameWorldCopy | null {
  return activeRosterPack ? null : activeWorldCopy;
}
function applyWorldCopy(target: MatchController, copy: NewGameWorldCopy | null) {
  target.setWorldCopy(copy);
}

async function restoreController(target: MatchController, raw: unknown, roster: StagedRosterPack | null) {
  if (isRosterReviewMatch(raw)) await loadRosterReviewEngine();
  else if (isReviewMatch(raw)) await loadReviewEngines();
  if (roster && sessionFormat(raw) === "ODI") (target as ReturnType<typeof createODIMatchController>).restore(raw, roster);
  else if (roster && sessionFormat(raw) === "T20") (target as ReturnType<typeof createMatchController>).restore(raw, roster);
  else if (roster && sessionFormat(raw) === "RED_BALL") (target as ReturnType<typeof createRed5MatchController>).restore(raw, roster);
  else if (roster) throw new Error("Imported roster match format is unsupported.");
  else target.restore(raw);
}
function rosterPins(session: RosterT20Session | RosterODISession | RosterRed5Session) {
  return { engine: session.executionManifest.engine, eventChain: session.executionManifest.eventChain,
    random: session.setup.versions.random, model: session.setup.versions.model, modelHash: session.setup.versions.modelHash,
    rules: session.setup.versions.rules, rulesHash: session.setup.versions.rulesHash, worldHash: session.setup.versions.worldHash };
}
const ROSTER_ARCHIVE_POLICY = { engine: "LC_T20_MATCH_ROSTER_V2", eventChain: ARCHIVE_PINS.eventChain, random: ARCHIVE_PINS.random, model: ARCHIVE_PINS.model, modelHash: ARCHIVE_PINS.modelHash, rules: ARCHIVE_PINS.rules, rulesHash: ARCHIVE_PINS.rulesHash };
/** Rollout step 3 (ADR 037): a gameplay-model career fixture's roster match (set-up V3) exports with its model's pins. */
const ROSTER_GAMEPLAY_ARCHIVE_POLICIES = GAMEPLAY_ARCHIVE_PINS.map((pins) => ({ ...ROSTER_ARCHIVE_POLICY, engine: "LC_T20_MATCH_ROSTER_V3", model: pins.model, modelHash: pins.modelHash }));
/** ADR 054: a three-tier career's match with umpires and reviews (set-up V4), archive V22. */
const ROSTER_REVIEW_ARCHIVE_POLICY = { ...ROSTER_ARCHIVE_POLICY, engine: "LC_T20_MATCH_ROSTER_V4", model: MODEL_REGISTRY["calibrated-t20-06"].modelId, modelHash: MODEL_REGISTRY["calibrated-t20-06"].modelHash };
const ROSTER_RED5_ARCHIVE_POLICY = { engine: "LC_RED5_MATCH_ROSTER_V2", eventChain: RED5_ARCHIVE_PINS.eventChain, random: RED5_ARCHIVE_PINS.random, model: RED5_ARCHIVE_PINS.model, modelHash: RED5_ARCHIVE_PINS.modelHash, rules: RED5_ARCHIVE_PINS.rules, rulesHash: RED5_ARCHIVE_PINS.rulesHash };
const ROSTER_ODI_ARCHIVE_POLICY = { engine: "LC_ODI_MATCH_ROSTER_V2", eventChain: ODI_ARCHIVE_PINS.eventChain, random: ODI_ARCHIVE_PINS.random, model: ODI_ARCHIVE_PINS.model, modelHash: ODI_ARCHIVE_PINS.modelHash, rules: ODI_ARCHIVE_PINS.rules, rulesHash: ODI_ARCHIVE_PINS.rulesHash };
/** ADR 046: a one-day tour's or auction's roster match on the one-day gameplay model (set-up V3) imports with its model's pins. */
const ROSTER_ODI_GAMEPLAY_ARCHIVE_POLICIES = ODI_GAMEPLAY_ARCHIVE_PINS.map((pins) => ({ ...ROSTER_ODI_ARCHIVE_POLICY, engine: "LC_ODI_MATCH_ROSTER_V3", model: pins.model, modelHash: pins.modelHash }));

function durableHistoryFromSession(session: AnySession) {
  return session.commands.map((command) => {
    const request =
      command.kind === "CONFIRM_TEAMS"
        ? {
            version: UI_VERSION,
            requestId: command.commandId,
            expectedRevision: command.expectedRevision,
            type: "START" as const,
            format: session.setup.format,
            selections: session.setup.teams.map((team) => ({
              teamId: team.teamId,
              playerIds: [...team.playerIds],
              captainId: team.captainId,
              keeperId: team.keeperId,
            })),
            groundId: session.setup.ground.groundId,
            // Rollout step 2: a match on a gameplay model was started with that model named.
            ...(session.setup.versions.model !== ARCHIVE_PINS.model ? { model: session.setup.versions.model } : {}),
          }
        : {
            version: UI_VERSION,
            requestId: command.commandId,
            expectedRevision: command.expectedRevision,
            type: "COMMAND" as const,
            origin: command.actorId.startsWith("AI:") ? "AI" as const : "HUMAN" as const,
            command,
          };
    return {
      commandId: command.commandId,
      requestCanonical: canonicalJson(request),
      responseJson: "",
      committedRevision:
        session.receipts[command.commandId]?.committedRevision ??
        command.expectedRevision + 1,
    };
  });
}
async function persistenceState() {
  const saves = await repository.list();
  const current = activeSaveId
    ? (saves.find((s) => s.saveId === activeSaveId) ?? null)
    : null;
  return {
    saveId: activeSaveId,
    durableRevision: current?.revision ?? null,
    savedAt: current?.updatedAt ?? null,
    readOnly,
    recovered,
    recoveredFromGeneration,
    saves,
  };
}
function boundFixture(): CareerFixtureLaunch | null {
  const bound = (controller as { boundFixture?: () => CareerFixtureLaunch | null }).boundFixture;
  return bound ? bound() : null;
}
async function managedStatusFor(gameId: string): Promise<ManagedStatus | null> {
  try {
    return (await bindings.get(gameId))?.status ?? null;
  } catch {
    return null;
  }
}
async function loadScenarioLedger(): Promise<ScenarioRecordLedger> {
  try {
    return (await repository.loadScenarioLedger()) ?? emptyScenarioLedger();
  } catch {
    // A damaged ledger row only loses personal bests; scenario matches themselves are ordinary saves.
    return emptyScenarioLedger();
  }
}
/**
 * Rollout step 2: the exact challenge an attempt was started against, found by its recorded hash among the current and
 * retired definitions of its id, so a synthetic-alpha-01 attempt started before the calibrated pack still shows its own
 * briefing. Falls back to the current definition, as before, when no definition matches.
 */
async function challengeForAttempt(attempt: { scenarioId: string; challengeSha256: string }) {
  const candidates = scenarioDefinitions(attempt.scenarioId);
  for (const candidate of candidates)
    if ((await sha256Text(canonicalJson(candidate))) === attempt.challengeSha256) return candidate;
  return candidates[0] ?? null;
}
/** The active match's scenario, scoring it once when its managed lineage has just completed. */
async function scenarioStatusFor(gameId: string | null, phase: string | null): Promise<ScenarioStatus | null> {
  if (!gameId) return null;
  let ledger = await loadScenarioLedger();
  let attempt = scenarioAttemptFor(ledger, gameId);
  if (!attempt) return null;
  const challenge = await challengeForAttempt(attempt);
  if (!challenge) return null;
  if (attempt.outcome === null && phase === "COMPLETE" && bindableSave(gameId) && !readOnly) {
    const session = controller.snapshot();
    const result = session && String(session.setup.gameId) === gameId ? scenarioResultOf(session) : null;
    if (result) {
      try {
        ledger = await repository.saveScenarioLedger(recordScenarioFinish(ledger, gameId, evaluateScenarioResult(attempt, result)));
        attempt = scenarioAttemptFor(ledger, gameId) ?? attempt;
      } catch {
        /* the result stays unscored; the next response retries */
      }
    }
  }
  return {
    scenarioId: challenge.scenarioId,
    title: challenge.title,
    format: challenge.format,
    difficulty: challenge.difficulty,
    objectiveSummary: challenge.objectiveSummary,
    briefing: challenge.briefing,
    playerTeamId: attempt.playerTeamId,
    opponentTeamId: challenge.teamIds.find((teamId) => teamId !== attempt!.playerTeamId) ?? challenge.teamIds[1],
    outcome: attempt.outcome,
    resultText: attempt.resultText,
  };
}
const superOverStore: SuperOverStore = {
  load: (gameId) => repository.loadSuperOverRecord(gameId),
  save: (record, expected) => repository.saveSuperOverRecord(record, expected),
};
/** The last tournament lookup, for one match lineage: the stored run and fixture never change under an open match. */
let tournamentLookup: { key: string; binding: TournamentBinding | null } | null = null;
/**
 * The stored tournament run and fixture the active match belongs to, or null. Found from stored data only (the run,
 * its competition, a user tournament or tour, and the run's auction), so the page learns it again after a reload.
 * Only the tournament's own save lineage counts, as for a career binding; a manual copy or import is an exhibition.
 */
async function tournamentStatus(): Promise<TournamentBinding | null> {
  const session = controller.peek() as Readonly<AnySession> | null;
  if (!session) return null;
  const setup = session.setup as unknown as {
    format: string; gameId: unknown; matchId: unknown; seed: unknown; teams: readonly { teamId: string }[]; ground: { groundId: string };
    versions?: { model?: string; modelHash?: string };
  };
  const gameId = String(setup.gameId);
  if (!bindableSave(gameId)) return null;
  const key = `${activeSaveId}|${gameId}|${String(setup.seed)}`;
  if (tournamentLookup?.key === key) return tournamentLookup.binding;
  try {
    const { runs } = await repository.listTournamentRuns();
    let binding: TournamentBinding | null = null;
    if (runs.length > 0) {
      const { competitions } = await repository.listUserCompetitions();
      const { tours } = await repository.listUserTours();
      const { auctions } = await repository.listTournamentAuctions();
      binding = findTournamentBinding(
        {
          format: setup.format,
          gameId,
          matchId: String(setup.matchId),
          seed: String(setup.seed),
          teamIds: setup.teams.map((team) => team.teamId),
          groundId: setup.ground.groundId,
          ...(setup.versions?.model !== undefined ? { modelId: setup.versions.model, modelHash: setup.versions.modelHash ?? "" } : {}),
        },
        runs,
        (competitionId) => {
          const tour = tours.find((t) => t.tourId === competitionId);
          return competitionById(competitionId) ?? competitions.find((c) => c.competitionId === competitionId) ?? (tour ? tourCompetition(tour) : null);
        },
        (runId) => auctions.find((a) => a.runId === runId)?.playerTeamId ?? null,
      );
    }
    tournamentLookup = { key, binding };
    return binding;
  } catch {
    // Unreadable records: report nothing this time and look again on the next response.
    return null;
  }
}
/** Stage 14: the super-over view for a completed tied T20 or one-day exhibition, or null. */
async function superOverStatus(phase: string | null): Promise<SuperOverView | null> {
  if (phase !== "COMPLETE") return null;
  const session = playedSession();
  if (!superOverEligible(session, boundFixture() !== null)) return null;
  try {
    return superOverView(session, (await loadSuperOverState(session, superOverStore)).state);
  } catch {
    return null;
  }
}
async function decorate(
  base: Response,
  archive: Uint8Array | null = null,
): Promise<Response> {
  const fixture = boundFixture();
  const persistence = await persistenceState();
  const current = persistence.saves.find((save) => save.saveId === persistence.saveId) ?? null;
  const scenario = await scenarioStatusFor(current?.matchGameId ?? null, base.view?.phase ?? null);
  const superOver = await superOverStatus(base.view?.phase ?? null);
  const tournament = await tournamentStatus();
  return {
    ...base,
    scenario,
    tournament,
    superOver,
    persistence,
    archive,
    delegation,
    directives: directivesView(),
    ...(fixture ? { managedStatus: await managedStatusFor(fixture.matchGameId) } : {}),
  };
}
/** The binding applies only to the managed match lineage, never to manual copies or imports. */
function bindableSave(gameId: string): boolean {
  return activeSaveId === `auto:${gameId}` || (activeSaveId?.startsWith("recovered-") ?? false);
}
/** A pending binding for the restored match, or null. A damaged record is reported, not used. */
async function pendingBindingFor(gameId: string): Promise<{ binding: ManagedBinding | null; problem: string | null }> {
  try {
    const binding = await bindings.get(gameId);
    return { binding: binding && binding.status === "PENDING" ? binding : null, problem: null };
  } catch (error) {
    return { binding: null, problem: error instanceof Error ? error.message : "The career binding could not be read." };
  }
}
/**
 * Re-associates the restored match with its career fixture using the durable binding.
 * It validates identity, then reuses the controller's own BOOT binding check; it never resets state.
 */
async function rebindManaged(): Promise<string | null> {
  const session = controller.snapshot();
  if (!session || boundFixture() || !("boundFixture" in controller)) return null;
  const gameId = String(session.setup.gameId);
  if (!bindableSave(gameId)) return null;
  const { binding, problem } = await pendingBindingFor(gameId);
  if (problem) return problem;
  if (!binding) return null;
  const parsed = CareerFixtureLaunchSchema.safeParse(binding.launch);
  if (!parsed.success) return "The saved career binding is not a valid launch and was preserved.";
  // Stage 7B: a three-tier binding holds the page's copy; the roster pack is the match's own, checked by its hash.
  const launch = isTieredPageLaunch(parsed.data) ? await fullLaunch(parsed.data, activeRosterPack, session.setup) : parsed.data;
  if (!launch) return "The saved match belongs to a different roster.";
  if (
    launch.matchGameId !== binding.matchGameId || launch.matchId !== binding.matchId || launch.fixtureId !== binding.fixtureId ||
    launch.saveId !== binding.careerSaveId || launch.seasonId !== binding.seasonId ||
    launch.scheduleSha256 !== binding.scheduleSha256 || launch.careerStateSha256 !== binding.careerStateSha256
  ) return "The saved career binding does not match its launch and was preserved.";
  if (launch.matchGameId !== gameId || launch.matchId !== String(session.setup.matchId)) return "The saved match does not belong to the career fixture.";
  const requestedCopy = careerLaunchWorldCopy(launch);
  const requestedRoster = careerLaunchRosterPack(launch);
  // A match never changes model: a gameplay-model launch (V5) binds only a match on that model, and every other launch
  // only a synthetic-alpha-01 match (docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md).
  const launchModel = careerLaunchGameplayModel(launch);
  const sessionVersions = (session.setup as { versions?: { model?: unknown; modelHash?: unknown } }).versions;
  if ((launchModel?.modelId ?? "synthetic-alpha-01") !== sessionVersions?.model ||
    (launchModel && launchModel.modelHash !== sessionVersions?.modelHash)) return "The saved match was played on a different match engine.";
  if (canonicalJson(requestedRoster) !== canonicalJson(activeRosterPack)) return "The saved match belongs to a different roster.";
  if (requestedRoster) {
    // A roster-pack match stores no world copy (persistence keeps one world type per save).
    // Its display names come from the hash-checked launch bound to this match.
    if (activeWorldCopy !== null) return "The saved match belongs to a different world copy.";
    activeWorldCopy = requestedCopy;
  } else if (canonicalJson(requestedCopy) !== canonicalJson(activeWorldCopy)) {
    return "The saved match belongs to a different world copy.";
  }
  const result = (controller as ReturnType<typeof createMatchController>).handle({
    version: UI_VERSION,
    type: "BOOT",
    requestId: `ui-${++recoverSerial}`,
    expectedRevision: 0,
    careerFixture: launch,
  });
  return result.error;
}
/** The highest ui-N id already committed, so a reloaded page never reuses one whatever it consumed before. */
function commandIdFloor(): number {
  // Read only: the live session, not a copy. Every reply asks for this, and a copy is the whole match
  // (docs/pavilion/RED_BALL_FINISH_OVER_FIREFOX.md).
  const session = controller.peek();
  if (!session) return 0;
  let floor = 0;
  for (const command of session.commands) {
    const n = Number(/^ui-(\d+)$/.exec(command.commandId)?.[1] ?? 0);
    if (n < 800_000_000 && n > floor) floor = n;
  }
  return floor;
}
async function withLaunch(response: Response): Promise<Response> {
  const fixture = boundFixture();
  const withFloor = { ...response, commandIdFloor: commandIdFloor() };
  // Stage 7B: a three-tier launch goes back to the page as the page's copy, without the roster pack.
  if (fixture) return { ...withFloor, careerFixture: await pageLaunch(fixture) };
  return { ...withFloor, careerFixture: null, error: response.error ?? bindNote };
}
async function restoreSave(saveId: string): Promise<void> {
  const loaded = await repository.load(saveId);
  if (!loaded) throw new Error("Save not found.");
  controller = makeController(sessionFormat(loaded.session));
  await restoreController(controller, loaded.session, loaded.rosterPack ?? null);
  applyWorldCopy(controller, loaded.worldCopy ?? null);
  activeWorldCopy = loaded.worldCopy ?? null;
  activeRosterPack = loaded.rosterPack ?? null;
  recovered = loaded.recovered;
  recoveredFromGeneration = loaded.recoveredFromGeneration;
  delegation = loaded.delegationJournal ?? emptyDelegation();
  directiveJournal = loaded.directiveJournal ?? null;
  let targetId = saveId;
  if (loaded.recovered) {
    // Preserve the damaged source untouched. Continuing occurs in a fresh recovered slot.
    const session = controller.snapshot()!;
    targetId = `recovered-${randomHex(10)}`;
    if (!(await repository.acquireLease(targetId, ownerId, nowMs())))
      throw new Error("Recovered save could not acquire a writer lease.");
    await repository.commit({
      saveId: targetId,
      kind: "MANUAL",
      title: `${loaded.summary.title} (Recovered)`,
      expectedRevision: null,
      session,
      revision: session.revision,
      events: session.events,
      command: null,
      historyCommands: await repository.historyCommands(
        saveId,
        session.revision,
      ),
      ...(loaded.delegationJournal ? { delegationJournal: loaded.delegationJournal } : {}),
      // The directive journal travels with the match into the recovered slot, as of the recovered checkpoint's
      // revision (repository.load truncates it). Without it the slot had no journal row while this worker still held
      // one, so the next command's save was refused (DIRECTIVE_JOURNAL_NOT_ON_SAVE) and the match could not go on.
      ...(loaded.directiveJournal ? { directiveJournal: loaded.directiveJournal } : {}),
      metadata: metadata(session, activeWorldCopy),
      worldCopy: persistedWorldCopy(),
      rosterPack: activeRosterPack,
      ownerId,
      now: nowMs(),
      updatedAt: nowIso(),
    });
  }
  if (targetId === saveId)
    readOnly = !(await repository.acquireLease(targetId, ownerId, nowMs()));
  else readOnly = false;
  activeSaveId = targetId;
  await repository.setActiveSaveId(targetId);
  bindNote = await rebindManaged();
}
async function initialise(): Promise<void> {
  if (initialised) return;
  initialised = true;
  const saveId = await repository.activeSaveId();
  if (!saveId) return;
  try {
    await restoreSave(saveId);
  } catch (error) {
    const code = error instanceof Error && /^[A-Z][A-Z0-9_]{2,80}$/.test(error.message) ? error.message : null;
    lastFailure = { requestType: "RECOVERY", sequence: null, invariantCode: code, command: null };
    diagnostic = null;
    // Keep the catalogue usable when the active pointer is stale/corrupt beyond recovery.
    activeSaveId = null;
    activeWorldCopy = null;
    activeRosterPack = null;
    delegation = emptyDelegation();
      directiveJournal = null;
    readOnly = false;
    recovered = false;
    recoveredFromGeneration = null;
    controller = makeController();
    await repository.setActiveSaveId(null);
  }
}
async function rollback(error: unknown, requestId: string): Promise<Response> {
  const message =
    error instanceof Error ? error.message : "Durable save failed.";
  if (activeSaveId) {
    try {
      const loaded = await repository.load(activeSaveId);
      if (loaded) {
        controller = makeController(sessionFormat(loaded.session));
        await restoreController(controller, loaded.session, loaded.rosterPack ?? null);
        applyWorldCopy(controller, loaded.worldCopy ?? null);
        activeWorldCopy = loaded.worldCopy ?? null;
        activeRosterPack = loaded.rosterPack ?? null;
        delegation = loaded.delegationJournal ?? emptyDelegation();
  directiveJournal = loaded.directiveJournal ?? null;
      }
    } catch {
      /* leave current controller only if durable recovery itself is unavailable */
    }
  }
  return decorate(
    controller.currentResponse(requestId, `Save failed. ${message}`),
  );
}
async function commitCandidate(
  request: Extract<Request, { type: "START" | "COMMAND" }>,
  response: Response,
  options: { place?: NewMatchPlace; proposed?: EngineCommand } = {},
): Promise<Response> {
  const session = controller.snapshot();
  if (!session || response.error) return decorate(response);
  if (request.type === "START") {
    const candidateId = `auto:${session.setup.gameId}`;
    // Never replace an existing save by starting a new match over it. The controller already holds
    // the rejected session, so it is discarded; the previous active save and its pointer are untouched.
    if ((await repository.list()).some((save) => save.saveId === candidateId)) {
      controller = makeController(request.format);
      if (activeSaveId) {
        try {
          const kept = await repository.load(activeSaveId);
          if (kept) {
            controller = makeController(sessionFormat(kept.session));
            await restoreController(controller, kept.session, kept.rosterPack ?? null);
            applyWorldCopy(controller, kept.worldCopy ?? null);
            bindNote = await rebindManaged();
          }
        } catch { /* keep the empty controller */ }
      }
      return decorate(controller.currentResponse(request.requestId, "SAVE_ALREADY_EXISTS: a saved match already exists for this game. Resume it instead of starting it again."));
    }
    activeWorldCopy = request.careerFixture ? careerLaunchWorldCopy(request.careerFixture) : (request.worldCopy ?? null);
    activeRosterPack = request.rosterPack ?? null;
    activeSaveId = candidateId;
    readOnly = !(await repository.acquireLease(activeSaveId, ownerId, nowMs()));
    if (readOnly)
      return rollback(
        new Error("A writer lease could not be acquired for the new game."),
        request.requestId,
      );
  } else {
    if (!activeSaveId)
      return rollback(
        new Error("No active durable save exists."),
        request.requestId,
      );
    if (
      readOnly ||
      !(await repository.renewLease(activeSaveId, ownerId, nowMs()))
    ) {
      readOnly = true;
      return rollback(
        new Error("This save is open read-only in this tab."),
        request.requestId,
      );
    }
  }
  const saveId = activeSaveId!;
  // A new standalone T20 exhibition starts a directive journal (captain V8), and a new career match one that only names
  // the captain; a command the directive compiler produced
  // adds its APPLIED entry in the same durable write. So does a new standalone one-day exhibition on the one-day
  // gameplay model (the only one its export, LC_ARCHIVE_V13_ODI_DIRECTIVES or V17, holds); its computer captain is unchanged.
  const journal = request.type === "START"
    ? newMatchJournal(session.setup.format, session.setup.versions.model, options.place ?? "OTHER")
    : journalAfter(options.proposed, request.command.commandId, session.revision);
  try {
    const summary = await repository.commit({
      saveId,
      kind: "AUTO",
      title: defaultTitle(session, activeWorldCopy),
      ...(journal ? { directiveJournal: journal } : {}),
      expectedRevision:
        request.type === "START" ? null : request.expectedRevision,
      session,
      revision: session.revision,
      events: session.events,
      command: {
        commandId:
          request.type === "COMMAND"
            ? request.command.commandId
            : request.requestId,
        requestCanonical: canonicalJson(request),
        // Owner decision 198: the record keeps the reply without the match view and catalogue.
        responseJson: slimMatchReplyJson(response),
        committedRevision: session.revision,
      },
      metadata: metadata(session, activeWorldCopy),
      worldCopy: persistedWorldCopy(),
      rosterPack: activeRosterPack,
      ownerId,
      now: nowMs(),
      updatedAt: nowIso(),
    });
    await repository.setActiveSaveId(saveId);
    // A new match has no recovery to report. A command in the recovered slot keeps the notice: the first command
    // after a recovery can be the tactical captain's own, committed as the page opens, before the player has seen it.
    directiveJournal = journal;
    if (request.type === "START") {
      delegation = emptyDelegation();
      recovered = false;
      recoveredFromGeneration = null;
    }
    return {
      ...response,
      persistence: {
        saveId,
        durableRevision: summary.revision,
        savedAt: summary.updatedAt,
        readOnly,
        recovered,
        recoveredFromGeneration,
        saves: await repository.list(),
      },
      archive: null,
      delegation,
      directives: directivesView(),
      scenario: await scenarioStatusFor(String(session.setup.gameId), response.view?.phase ?? null),
      tournament: await tournamentStatus(),
      superOver: await superOverStatus(response.view?.phase ?? null),
      ...(session.receipts[request.requestId] ? { acknowledgement: session.receipts[request.requestId] } : {}),
    };
  } catch (error) {
    const alreadyExisted = error instanceof Error && error.message.startsWith("SAVE_ALREADY_EXISTS");
    if (request.type === "START" && !alreadyExisted) {
      const failedSaveId = activeSaveId;
      if (failedSaveId) {
        try {
          await repository.releaseLease(failedSaveId, ownerId);
        } catch {
          /* best effort */
        }
        try {
          await repository.delete(failedSaveId);
        } catch {
          /* no durable row may exist */
        }
      }
      activeSaveId = null;
      activeWorldCopy = null;
      activeRosterPack = null;
      delegation = emptyDelegation();
      directiveJournal = null;
      readOnly = false;
      controller = makeController();
      await repository.setActiveSaveId(null);
      const message =
        error instanceof Error ? error.message : "Durable save failed.";
      return decorate(
        controller.currentResponse(
          request.requestId,
          `Save failed. ${message}`,
        ),
      );
    }
    return rollback(error, request.requestId);
  }
}
/** The advance the player has asked to stop, if any (STOP_ADVANCE arrives outside the request queue). */
let stopAdvanceFor: string | null = null;
/**
 * Directive 03: plays the balls of an advance inside the worker, asking the computer seats before every ball and after
 * the last (advance-with-captains.ts). Every engine command goes through the controller and is durably committed on
 * its own before the next is chosen, with the same request, response and command records a COMMAND or AI_STEP writes.
 */
async function advanceRequest(request: Extract<Request, { type: "ADVANCE_WITH_CAPTAINS" }>): Promise<Response> {
  // The loop only reads the session, so it uses the live one rather than a copy per ball.
  const start = controller.peek();
  if (!start) return decorate(controller.currentResponse(request.requestId, "Start a match first."));
  if (request.expectedRevision !== start.revision)
    return decorate(controller.currentResponse(request.requestId, "Stale revision. Review the current decision and try again."));
  if (readOnly || !activeSaveId)
    return decorate(controller.currentResponse(request.requestId, "This save is read-only because another tab owns the writer lease."));
  const saveId = activeSaveId;
  // A repeated request id never plays again: the first command an advance commits takes the request's own id.
  if (await repository.command(saveId, request.requestId)) return decorate(controller.currentResponse(request.requestId));
  if (!(await repository.renewLease(saveId, ownerId, nowMs()))) {
    readOnly = true;
    return rollback(new Error("This save is open read-only in this tab."), request.requestId);
  }
  let leaseRenewedAt = nowMs();
  // Command ids stay in the ui-N form every saved match already uses. The first is the request's own id, which the
  // page has never used for a committed command; the rest follow it. The reply's commandIdFloor moves the page's next
  // id past them, as it does after a reload.
  let nextCommandNumber = Math.max(Number(request.requestId.slice(3)), commandIdFloor() + 1);
  let failure: unknown = null;
  const firstSequence = start.events.length + 1;
  const flags = { matchAware: request.matchAware, clubStyle: request.clubStyle };
  const seats = captainSeats(playedSession()!, request.aiTeamId, delegation, directiveJournal);
  const initialView = controller.currentResponse(request.requestId).view;
  let refused: string | null = null;
  let revision = start.revision;
  const report = await advanceWithCaptains({
    session: () => controller.peek()! as AnySession,
    review: (session) => (waitingAppeal(session) ? reviewEngineFor(session)!.answer(session as unknown as ReviewSession, request.aiTeamId, request.several === true) ?? "ASK" : null),
    propose: (session, seat) => proposeCaptainCommand(playedMatch(session, reviewEngineFor(session)), seat, flags, delegation, directiveJournal),
    stopRequested: () => stopAdvanceFor === request.requestId,
    async commit(origin, unplaced, proposed) {
      const commandId = `ui-${nextCommandNumber++}`;
      const engineRequest = {
        version: UI_VERSION, type: "COMMAND", origin, requestId: commandId, expectedRevision: revision,
        command: { ...unplaced, commandId, expectedRevision: revision },
      } as Extract<Request, { type: "COMMAND" }>;
      const response = controller.handle(engineRequest);
      if (response.error) {
        refused = response.error;
        // Nothing was applied or saved; advance-with-captains.ts skips a refused computer command.
        return { error: response.error, blocked: false, refused: true };
      }
      const session = controller.peek()!;
      let journal: DirectiveJournal | null;
      try {
        // A directive command's APPLIED entry goes in the same durable write, and is in the journal before the next
        // proposal, so the compiler never mistakes its own command for one set by hand.
        journal = journalAfter(proposed, commandId, session.revision);
        // The writer lease lasts 12 s; the timer below renews it every 4 s, and each commit checks it atomically.
        if (nowMs() - leaseRenewedAt > 4_000) {
          if (!(await repository.renewLease(saveId, ownerId, nowMs()))) throw new Error("This save is open read-only in this tab.");
          leaseRenewedAt = nowMs();
        }
        await repository.commit({
          saveId,
          kind: "AUTO",
          title: defaultTitle(session, activeWorldCopy),
          expectedRevision: revision,
          session,
          revision: session.revision,
          events: session.events,
          command: { commandId, requestCanonical: canonicalJson(engineRequest), responseJson: slimMatchReplyJson(response), committedRevision: session.revision },
          ...(journal ? { directiveJournal: journal } : {}),
          metadata: metadata(session, activeWorldCopy),
          worldCopy: persistedWorldCopy(),
          rosterPack: activeRosterPack,
          ownerId,
          now: nowMs(),
          updatedAt: nowIso(),
        });
      } catch (error) {
        failure = error;
        return { error: error instanceof Error ? error.message : "Durable save failed.", blocked: false };
      }
      directiveJournal = journal;
      revision = session.revision;
      const view = response.view;
      return { error: null, blocked: Boolean(view && view.phase === "READY" && view.advanceReason) };
    },
  }, request.scope, seats, Boolean(initialView && initialView.phase === "READY" && initialView.advanceReason));
  if (stopAdvanceFor === request.requestId) stopAdvanceFor = null;
  if (failure) {
    if (failure instanceof Error && failure.message.startsWith("SAVE_READ_ONLY")) readOnly = true;
    return { ...(await rollback(failure, request.requestId)), commandIdFloor: commandIdFloor(), advance: report };
  }
  if (report.commands > 0) await repository.setActiveSaveId(saveId);
  const session = controller.peek()!;
  const reply = await decorate(controller.currentResponse(request.requestId,
    report.stop === "LIMIT" ? "Simulation stopped at its command limit." : report.stop === "ERROR" ? (refused ?? "The advance stopped: a command was refused.") : null));
  const committed = session.events.length >= firstSequence && session.revision > start.revision;
  return {
    ...reply,
    commandIdFloor: commandIdFloor(),
    advance: report,
    ...(committed ? { acknowledgement: { commandId: request.requestId, committedRevision: session.revision, fromSequence: firstSequence, toSequence: session.events.length, lastEventHash: session.lastEventHash } } : {}),
  };
}
async function handlePersistence(request: Request): Promise<Response | null> {
  if (request.type === "LIST_SAVES")
    return decorate(controller.currentResponse(request.requestId));
  if (request.type === "MANUAL_SAVE") {
    if (!activeSaveId || !controller.snapshot())
      return decorate(
        controller.currentResponse(
          request.requestId,
          "Start or load a match before creating a manual save.",
        ),
      );
    const target = `manual-${randomHex(10)}`;
    try {
      await repository.cloneSave(
        activeSaveId,
        target,
        "MANUAL",
        request.title.trim(),
        ownerId,
        nowMs(),
        nowIso(),
      );
      await repository.releaseLease(target, ownerId);
      await repository.setActiveSaveId(activeSaveId);
      return decorate(controller.currentResponse(request.requestId));
    } catch (e) {
      return decorate(
        controller.currentResponse(
          request.requestId,
          e instanceof Error ? e.message : "Manual save failed.",
        ),
      );
    }
  }
  if (request.type === "LOAD_SAVE") {
    if (activeSaveId && !readOnly)
      await repository.releaseLease(activeSaveId, ownerId);
    try {
      await restoreSave(request.saveId);
      return decorate(controller.currentResponse(request.requestId));
    } catch (e) {
      return decorate(
        controller.currentResponse(
          request.requestId,
          e instanceof Error ? e.message : "Load failed.",
        ),
      );
    }
  }
  if (request.type === "DELETE_SAVE") {
    try {
      const deleted = (await repository.list()).find((save) => save.saveId === request.saveId);
      if (request.saveId === activeSaveId) {
        if (!readOnly) await repository.releaseLease(request.saveId, ownerId);
        await repository.delete(request.saveId);
        activeSaveId = null;
        activeWorldCopy = null;
        activeRosterPack = null;
        delegation = emptyDelegation();
      directiveJournal = null;
        readOnly = false;
        recovered = false;
        recoveredFromGeneration = null;
        controller = makeController();
      } else await repository.delete(request.saveId);
      if (deleted?.matchGameId && resumableSaveFor(await repository.list(), deleted.matchGameId) === null) {
        try {
          const binding = await bindings.get(deleted.matchGameId);
          if (binding?.status === "PENDING") await bindings.resolve(deleted.matchGameId, "ABANDONED", "MATCH_SAVE_DELETED");
        } catch { /* damaged or missing binding */ }
      }
      return decorate(controller.currentResponse(request.requestId));
    } catch (e) {
      return decorate(
        controller.currentResponse(
          request.requestId,
          e instanceof Error ? e.message : "Delete failed.",
        ),
      );
    }
  }
  if (request.type === "EXPORT_SAVE") {
    const saveId = request.saveId ?? activeSaveId;
    if (!saveId)
      return decorate(
        controller.currentResponse(
          request.requestId,
          "Choose a save to export.",
        ),
      );
    try {
      const loaded = await repository.load(saveId);
      if (!loaded) throw new Error("Save not found.");
      // Stage 7B (item 65, place 4): a three-tier career match holds every player's true skills; it travels only inside
      // its career's own export.
      if (await tieredLaunchOf(String((loaded.session as AnySession).setup.gameId)))
        throw new Error("A three-tier career match is kept in its career's export, not exported on its own.");
      const fmt = sessionFormat(loaded.session);
      const delegation = loaded.delegationJournal;
      // A standalone T20 match's pins name the model its own setup records (rollout step 2: archive V6 for a gameplay model);
      // so do a standalone one-day match's (ADR 045: archive V9 for the one-day gameplay model).
      const archivePins = loaded.rosterPack ? rosterPins(loaded.session as RosterT20Session | RosterODISession | RosterRed5Session) : fmt === "ODI" ? odiArchivePinsFor((loaded.session as ODISession).setup.versions, (loaded.session as ODISession).setup.setupVersion) : fmt === "RED_BALL" ? ((loaded.session as Red5Session).setup.setupVersion === "LC_RED5_SETUP_V2" ? RED5_MOMENT_ARCHIVE_PINS : RED5_ARCHIVE_PINS) : t20ArchivePinsFor((loaded.session as T20Session).setup.versions, (loaded.session as T20Session).setup.setupVersion);
      // Stage 14: a tied exhibition's super overs travel with it (archive V5).
      const superOverRecord = loaded.rosterPack ? null : await repository.loadSuperOverRecord(String((loaded.session as AnySession).setup.gameId));
      const archive = await createPortableArchive(
        loaded.session,
        loaded.summary,
        archivePins,
        nowIso(),
        loaded.worldCopy ?? null,
        loaded.rosterPack ?? null,
        delegation?.changes.length ? delegation : null,
        superOverRecord,
        // P1 item 3 (ADR 043): only a journal with the player's standing orders makes the export LC_ARCHIVE_V8_DIRECTIVES;
        // any other match exports exactly as before (createPortableArchive applies the same rule).
        // ADR 051: a calibrated-t20-05 match always travels with one, so a damaged journal is replaced by an empty one.
        directiveJournalNeedsExport(loaded.directiveJournal) ? loaded.directiveJournal!
          : fmt === "T20" && (!loaded.rosterPack || isRosterReviewMatch(loaded.session)) && isBallChoiceMatch(loaded.session as T20Session) ? emptyDirectiveJournalV5() : null,
      );
      return decorate(controller.currentResponse(request.requestId), archive);
    } catch (e) {
      return decorate(
        controller.currentResponse(
          request.requestId,
          e instanceof Error ? e.message : "Export failed.",
        ),
      );
    }
  }
  if (request.type === "IMPORT_SAVE") {
    try {
      const imported = await readPortableArchive(request.archive, [
        ARCHIVE_PINS,
        ...GAMEPLAY_ARCHIVE_PINS,
        ...T20_MOMENT_ARCHIVE_PINS,
        ...T20_REVIEW_ARCHIVE_PINS,
        ROSTER_ARCHIVE_POLICY,
        ...ROSTER_GAMEPLAY_ARCHIVE_POLICIES,
        ROSTER_REVIEW_ARCHIVE_POLICY,
        ROSTER_ODI_ARCHIVE_POLICY,
        ...ROSTER_ODI_GAMEPLAY_ARCHIVE_POLICIES,
        ROSTER_RED5_ARCHIVE_POLICY,
        ODI_ARCHIVE_PINS,
        ...ODI_GAMEPLAY_ARCHIVE_PINS,
        ...ODI_MOMENT_ARCHIVE_PINS,
        ...ODI_REVIEW_ARCHIVE_PINS,
  RED5_ARCHIVE_PINS,
  RED5_MOMENT_ARCHIVE_PINS,
      ]);
      const validationController = makeController(
        sessionFormat(imported.session),
      );
      await restoreController(validationController, imported.session, imported.rosterPack);
      applyWorldCopy(validationController, imported.worldCopy);
      const session = validationController.snapshot()!;
      // Stage 14: replay an imported super-over record on the engine before anything is stored.
      if (imported.superOverRecord) {
        const read = validationController.peek()! as AnySession, played = playedMatch(read, reviewEngineFor(read));
        if (!superOverEligible(played, false)) throw new Error("ARCHIVE_SUPER_OVER_NOT_ELIGIBLE");
        verifySuperOverRecord(played, imported.superOverRecord);
        const existing = await repository.loadSuperOverRecord(String(session.setup.gameId));
        if (existing && canonicalJson(existing) !== canonicalJson(imported.superOverRecord))
          throw new Error("A different super-over record already exists for this game in this browser.");
      }
      // P1 item 3 (ADR 043): a V8 archive brings its journal. Any other standalone T20 archive starts an empty journal
      // naming captain V6: the computer side keeps the captain every pre-V8 export plays with (a new match exported
      // before any order was set is indistinguishable from one), and the player may give standing orders from here on.
      // A one-day archive without a journal (V9) gains none: orders are for matches started with them.
      const importedJournal = imported.directiveJournal ??
        (session.setup.format === "T20" && !imported.rosterPack ? emptyDirectiveJournal("LC_T20_TACTICAL_CAPTAIN_V6") : null);
      const target = `import-${randomHex(10)}`;
      if (!(await repository.acquireLease(target, ownerId, nowMs())))
        throw new Error("Imported save slot is locked.");
      await repository.commit({
        saveId: target,
        kind: "IMPORTED",
        title: `${imported.summary.title} (Imported)`,
        expectedRevision: null,
        session,
        revision: session.revision,
        events: session.events,
        command: null,
        historyCommands: durableHistoryFromSession(session),
        ...(imported.delegationJournal ? { delegationJournal: imported.delegationJournal } : {}),
        ...(importedJournal ? { directiveJournal: importedJournal } : {}),
        metadata: metadata(session, imported.worldCopy),
        worldCopy: imported.worldCopy,
        rosterPack: imported.rosterPack,
        ownerId,
        now: nowMs(),
        updatedAt: nowIso(),
      });
      if (activeSaveId && !readOnly)
        await repository.releaseLease(activeSaveId, ownerId);
      activeSaveId = target;
      delegation = imported.delegationJournal ?? emptyDelegation();
      directiveJournal = importedJournal;
      activeWorldCopy = imported.worldCopy;
      activeRosterPack = imported.rosterPack;
      readOnly = false;
      recovered = false;
      recoveredFromGeneration = null;
      controller = validationController;
      await repository.setActiveSaveId(target);
      if (imported.superOverRecord && !(await repository.loadSuperOverRecord(String(session.setup.gameId))))
        await repository.saveSuperOverRecord(imported.superOverRecord, 0);
      return decorate(controller.currentResponse(request.requestId));
    } catch (e) {
      return decorate(
        controller.currentResponse(
          request.requestId,
          e instanceof Error ? e.message : "Import rejected.",
        ),
      );
    }
  }
  return null;
}

/** Stage 15: starts or resumes the player's tournament fixture as an auto save with the fixture's fixed seed and ids. */
async function startTournamentMatch(request: Extract<Request, { type: "TOURNAMENT_START" }>): Promise<Response> {
  const active = controller.snapshot();
  if (active) {
    const { binding } = await pendingBindingFor(String(active.setup.gameId));
    if (binding) return decorate(controller.currentResponse(request.requestId, "This match is linked to a career fixture. Finish it, or abandon the career match first."));
  }
  if ((request.rosterPack === undefined) !== (request.selections === undefined))
    return decorate(controller.currentResponse(request.requestId, "A generated-squad tournament match needs both its roster and its teams."));
  const roster = request.rosterPack ?? null;
  const sameRoster = () => canonicalJson(activeRosterPack) === canonicalJson(roster);
  // Rollout step 5 (ADR 038): a run on a gameplay model plays its fixture on it; a saved match on another model is refused.
  // ADR 046: the same for a one-day run on the one-day gameplay model (a V3 run).
  let model: TournamentModel;
  try {
    model = checkedTournamentModel(request.model, request.format);
  } catch {
    return decorate(controller.currentResponse(request.requestId, "This tournament's match engine is not available in this build."));
  }
  const sameModel = () => {
    const resumed = controller.snapshot() as Readonly<AnySession> | null;
    return resumed !== null && sessionOnTournamentModel(resumed as unknown as { setup: { versions: { model: string; modelHash: string } } }, model);
  };
  const identity = tournamentMatchIdentity(request.runId, request.fixture.matchNumber);
  const saveId = `auto:${identity.gameId}`;
  if (activeSaveId === saveId && active) {
    if (!sameRoster()) return decorate(controller.currentResponse(request.requestId, "The saved match belongs to a different roster."));
    if (!sameModel()) return decorate(controller.currentResponse(request.requestId, "The saved match is on a different match engine."));
    return decorate(controller.currentResponse(request.requestId));
  }
  if ((await repository.list()).some((save) => save.saveId === saveId)) {
    if (activeSaveId && !readOnly) {
      try { await repository.releaseLease(activeSaveId, ownerId); } catch { /* best effort */ }
    }
    try {
      await restoreSave(saveId);
    } catch (error) {
      return decorate(controller.currentResponse(request.requestId, error instanceof Error ? error.message : "The tournament match could not be resumed."));
    }
    if (!sameRoster()) return decorate(controller.currentResponse(request.requestId, "The saved match belongs to a different roster."));
    if (!sameModel()) return decorate(controller.currentResponse(request.requestId, "The saved match is on a different match engine."));
    return decorate(controller.currentResponse(request.requestId));
  }
  const seed = fixtureSeed(request.runSeed, request.fixture.fixtureId);
  const fixed = () => seed;
  const ids = () => identity;
  const candidate: MatchController =
    request.format === "ODI" ? createODIMatchController(worldBytes, manifest, fixed, ids, model ? { tournamentModel: model } : {}) : createMatchController(worldBytes, manifest, fixed, ids, model ? { tournamentModel: model } : {});
  let selections: Extract<Request, { type: "START" }>["selections"];
  if (request.selections) {
    selections = request.selections;
    if (selections[0].teamId !== request.fixture.homeTeamId || selections[1].teamId !== request.fixture.awayTeamId)
      return decorate(controller.currentResponse(request.requestId, "The teams do not match the tournament fixture."));
  } else {
    const catalog = candidate.currentResponse(request.requestId).catalog;
    const pick = (teamId: string) => catalog?.teams.find((t) => t.id === teamId)?.suggested;
    const home = pick(request.fixture.homeTeamId);
    const away = pick(request.fixture.awayTeamId);
    if (!home || !away) return decorate(controller.currentResponse(request.requestId, "Unknown tournament team."));
    selections = [home, away];
  }
  const startRequest: Extract<Request, { type: "START" }> = {
    version: UI_VERSION,
    requestId: request.requestId,
    expectedRevision: 0,
    type: "START",
    format: request.format,
    selections,
    groundId: request.fixture.groundId,
    ...(roster ? { rosterPack: roster } : {}),
  };
  const started = candidate.handle(startRequest);
  if (started.error) return decorate(controller.currentResponse(request.requestId, started.error));
  if (activeSaveId && !readOnly) {
    try { await repository.releaseLease(activeSaveId, ownerId); } catch { /* best effort */ }
  }
  controller = candidate;
  activeSaveId = null;
  activeWorldCopy = null;
  activeRosterPack = roster;
  delegation = emptyDelegation();
      directiveJournal = null;
  readOnly = false;
  recovered = false;
  recoveredFromGeneration = null;
  bindNote = null;
  return commitCandidate(startRequest, started);
}
/** Stage 12: plays the challenge to its checkpoint in memory, then commits it once as a new auto save. */
async function startScenario(request: Extract<Request, { type: "SCENARIO_START" }>): Promise<Response> {
  const challenge = scenarioById(request.scenarioId);
  if (!challenge) return decorate(controller.currentResponse(request.requestId, "Unknown scenario."));
  const active = controller.snapshot();
  if (active) {
    const { binding } = await pendingBindingFor(String(active.setup.gameId));
    if (binding) return decorate(controller.currentResponse(request.requestId, "This match is linked to a career fixture. Finish it, or abandon the career match first."));
  }
  const candidate = makeScenarioController(challenge.format, challenge.seed, challenge.matchId);
  let session: AnySession;
  let response: Response;
  try {
    response = startScenarioOnController(candidate as never, challenge, request.requestId);
    session = candidate.snapshot()!;
  } catch (error) {
    return decorate(controller.currentResponse(request.requestId, `The scenario could not be prepared. ${error instanceof Error ? error.message : ""}`.trim()));
  }
  const saveId = `auto:${session.setup.gameId}`;
  if (!(await repository.acquireLease(saveId, ownerId, nowMs())))
    return decorate(controller.currentResponse(request.requestId, "A writer lease could not be acquired for the scenario."));
  try {
    await repository.commit({
      saveId,
      kind: "AUTO",
      title: `Scenario: ${challenge.title}`,
      expectedRevision: null,
      session,
      revision: session.revision,
      events: session.events,
      command: null,
      historyCommands: durableHistoryFromSession(session),
      metadata: metadata(session, null),
      worldCopy: null,
      rosterPack: null,
      ownerId,
      now: nowMs(),
      updatedAt: nowIso(),
    });
  } catch (error) {
    try { await repository.releaseLease(saveId, ownerId); } catch { /* best effort */ }
    return decorate(controller.currentResponse(request.requestId, `Save failed. ${error instanceof Error ? error.message : ""}`.trim()));
  }
  if (activeSaveId && activeSaveId !== saveId && !readOnly) {
    try { await repository.releaseLease(activeSaveId, ownerId); } catch { /* best effort */ }
  }
  controller = candidate;
  activeSaveId = saveId;
  activeWorldCopy = null;
  activeRosterPack = null;
  delegation = emptyDelegation();
      directiveJournal = null;
  readOnly = false;
  recovered = false;
  recoveredFromGeneration = null;
  bindNote = null;
  await repository.setActiveSaveId(saveId);
  try {
    const ledger = await loadScenarioLedger();
    await repository.saveScenarioLedger(
      recordScenarioStart(ledger, {
        gameId: String(session.setup.gameId),
        scenarioId: challenge.scenarioId,
        challengeSha256: await sha256Text(canonicalJson(challenge)),
        playerTeamId: challenge.playerTeamId,
        objective: challenge.objective,
      }),
    );
  } catch {
    /* the match is saved; only its personal-best record is missing */
  }
  return decorate(response);
}
async function handleInner(raw: unknown): Promise<Response> {
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) {
    await initialise();
    return decorate(controller.handle(raw));
  }
  let request = parsed.data;
  if (request.type === "TIERED_SETTLE") return settleTiered(request);
  await initialise();
  const open = controller.peek();
  if (open && (request.type === "ADVANCE_WITH_CAPTAINS" || request.type === "COMPUTER_SIDE")) toldComputerSide = { gameId: String(open.setup.gameId), teamId: request.aiTeamId };
  else if (open && request.type === "AI_STEP" && !request.delegated) toldComputerSide = { gameId: String(open.setup.gameId), teamId: request.teamId };
  // Stage 7B: a three-tier fixture arrives as the page's copy; the match worker binds and starts it on the full launch.
  if ((request.type === "BOOT" || request.type === "START") && isTieredPageLaunch(request.careerFixture)) {
    const full = await resolveTieredLaunch(request.careerFixture);
    if (!full) return decorate(controller.currentResponse(request.requestId, "This career match could not be set up here. Go back to your club and choose Play match again."));
    request = request.type === "START" ? { ...request, careerFixture: full, rosterPack: careerLaunchRosterPack(full) } : { ...request, careerFixture: full };
  }
  if (request.type === "RECOVER_MANAGED") {
    if (!controller.snapshot()) {
      // No active match. Resume a pending career match only when there is exactly one to resume.
      const { bindings: pending } = await bindings.list();
      const saves = await repository.list();
      const resumable = pending
        .filter((b) => b.status === "PENDING")
        .map((b) => ({ binding: b, saveId: resumableSaveFor(saves, b.matchGameId) }))
        .filter((item): item is { binding: ManagedBinding; saveId: string } => item.saveId !== null);
      if (resumable.length === 1) {
        try { await restoreSave(resumable[0]!.saveId); }
        catch (error) { return decorate(controller.currentResponse(request.requestId, `The saved career match could not be resumed. ${error instanceof Error ? error.message : ""}`.trim())); }
      } else if (resumable.length > 1) {
        return decorate(controller.currentResponse(request.requestId, "More than one career match is in progress. Resume the one you want from the career screen."));
      }
    } else {
      bindNote = (await rebindManaged()) ?? bindNote;
    }
    return decorate(controller.currentResponse(request.requestId, boundFixture() ? null : bindNote));
  }
  if (request.type === "ABANDON_MANAGED") {
    const session = controller.snapshot();
    if (!session) return decorate(controller.currentResponse(request.requestId, "There is no active match."));
    try {
      const gameId = String(session.setup.gameId);
      const binding = await bindings.get(gameId);
      if (binding && binding.status === "PENDING") await bindings.resolve(gameId, "ABANDONED", "ABANDONED_BY_PLAYER");
    } catch (error) {
      return decorate(controller.currentResponse(request.requestId, error instanceof Error ? error.message : "The career match could not be abandoned."));
    }
    return decorate(controller.currentResponse(request.requestId));
  }
  if (request.type === "RETRY_WRITER") {
    // With no open save there is no lease to be read only about; clear any leftover flag so a new match can start.
    if (!activeSaveId) readOnly = false;
    if (!activeSaveId || !readOnly) return decorate(controller.currentResponse(request.requestId));
    try {
      // restoreSave takes the lease only when it is free or already ours, so a live lease held by
      // another tab is never taken over; it then reloads the latest durable checkpoint.
      await restoreSave(activeSaveId);
    } catch (error) {
      return decorate(controller.currentResponse(request.requestId, error instanceof Error ? error.message : "The writer lease could not be retaken."));
    }
    return decorate(controller.currentResponse(request.requestId, readOnly ? "Another tab still holds this match. Close it, then try again." : null));
  }
  if (request.type === "RELEASE_WRITER") {
    if (activeSaveId && !readOnly) {
      try { await repository.releaseLease(activeSaveId, ownerId); } catch { /* best effort */ }
      readOnly = true;
    }
    return decorate(controller.currentResponse(request.requestId));
  }
  if (request.type === "CANCEL_ANALYTICS") return decorate(controller.currentResponse(request.requestId));
  if (request.type === "REBUILD_ANALYTICS") {
    const session = controller.snapshot();
    if (!session || session.core.phase !== "COMPLETE") return decorate(controller.currentResponse(request.requestId, "Complete the match before rebuilding analytics."));
    if (request.expectedRevision !== session.revision) return decorate(controller.currentResponse(request.requestId, "Stale match revision."));
    const task = { requestId: request.requestId, revision: session.revision, cancelled: false };
    activeAnalyticsRebuild = task;
    const accumulator = createMatchAnalyticsAccumulator(session.setup.format === "RED_BALL" ? 4 : 2);
    try {
      // Yield to the event loop by time budget rather than a fixed delay per batch, so a long red-ball match
      // rebuilds as fast as the machine allows while a cancel message is still seen within one slice.
      let sliceStart = performance.now();
      for (let offset = 0; offset < session.events.length; offset += 32) {
        for (const event of session.events.slice(offset, offset + 32)) accumulator.append(event);
        if (performance.now() - sliceStart < 12 && offset + 32 < session.events.length) continue;
        self.postMessage({ type: "ANALYTICS_PROGRESS", version: UI_VERSION, pins: PINS, requestId: request.requestId, applied: accumulator.appliedSequence, total: session.events.length });
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        sliceStart = performance.now();
        if (task.cancelled) return { ...await decorate(controller.currentResponse(request.requestId)), analyticsRebuild: { state: "CANCELLED", applied: accumulator.appliedSequence, total: session.events.length } };
      }
      const response = await decorate(controller.currentResponse(request.requestId));
      if (!response.view?.scorecard || !response.view.analytics || canonicalJson(accumulator.snapshot(response.view.scorecard)) !== canonicalJson(response.view.analytics)) throw new Error("Analytics rebuild does not match the incremental result.");
      return { ...response, analyticsRebuild: { state: "COMPLETE", applied: accumulator.appliedSequence, total: session.events.length } };
    } finally { if (activeAnalyticsRebuild === task) activeAnalyticsRebuild = null; }
  }
  if (request.type === "INSPECT_DELIVERY") {
    // P1 item 2: read only. Explains a recorded ball of the open match; commits nothing and touches no save.
    const live = controller.peek(), session = playedSession();
    if (!live || !session) return decorate(controller.currentResponse(request.requestId, "There is no active match."));
    // ADR 053: a ball with an appeal is explained by its own engine, which holds back what the TV would not show.
    const umpired = isReviewMatch(live) ? live : null;
    // What the generator had bowled (`without`) stays here: the page is told what was decided.
    const explained = () => umpired ? (isRosterReviewMatch(umpired) ? rosterReviewEngine!.inspect(umpired, activeRosterPack!, request.sequence) : (reviewEngines!.REVIEW_ENGINES[session.setup.format as "T20" | "ODI"] as SharedReviewEngine).inspect(umpired, request.sequence)).ball : inspectDelivery(session as T20Session | ODISession, request.sequence);
    const deliveryInspection = session.setup.format === "RED_BALL"
      ? { version: DELIVERY_INSPECTOR_VERSION, status: "UNAVAILABLE" as const, sequence: request.sequence, reason: "The inspector covers T20 and one-day matches only." }
      : session.setup.format === "T20"
        && explanationHeldBack(session as T20Session, request.sequence, hiddenSide(session))
        ? { version: DELIVERY_INSPECTOR_VERSION, status: "UNAVAILABLE" as const, sequence: request.sequence, reason: EXPLANATION_HELD_BACK }
        : explained();
    // P1 item 3: the standing orders behind the ball's plans, from the directive journal (read only).
    const deliveryDirectives = directivesForDelivery(session, shownJournal(session, ordersJournal()), request.sequence);
    return { ...await decorate(controller.currentResponse(request.requestId)), deliveryInspection, deliveryDirectives };
  }
  if (request.type === "PREVIEW_DIAGNOSTIC") {
    const session = controller.snapshot();
    const result = await createDiagnostic(session, lastFailure, request.includeSeed ?? false, openAppeals(), session ? hiddenSide(session as AnySession) : null);
    diagnostic = { ...result, gameId: session?.setup.gameId ?? null, eventHash: session?.lastEventHash ?? null };
    return { ...await decorate(controller.currentResponse(request.requestId)), diagnosticPreview: result.preview };
  }
  if (request.type === "EXPORT_DIAGNOSTIC") {
    const session = controller.snapshot();
    if (!diagnostic || request.sha256 !== diagnostic.preview.sha256 || diagnostic.gameId !== (session?.setup.gameId ?? null) || diagnostic.eventHash !== (session?.lastEventHash ?? null) || diagnostic.preview.revision !== (session?.revision ?? null)) return decorate(controller.currentResponse(request.requestId, "Preview the diagnostic again before downloading."));
    return { ...await decorate(controller.currentResponse(request.requestId)), diagnosticBytes: diagnostic.bytes };
  }
  if (request.type === "BOOT" && request.careerFixture) {
    const current = controller.snapshot();
    const matchesCareerFixture =
      current?.setup.gameId === request.careerFixture.matchGameId &&
      current?.setup.matchId === request.careerFixture.matchId;
    const requestedCopy = careerLaunchWorldCopy(request.careerFixture);
    const requestedRoster = careerLaunchRosterPack(request.careerFixture);
    if (matchesCareerFixture && canonicalJson(requestedCopy) !== canonicalJson(activeWorldCopy)) {
      return decorate(controller.currentResponse(request.requestId, "The saved match belongs to a different world copy."));
    }
    if (matchesCareerFixture && canonicalJson(requestedRoster) !== canonicalJson(activeRosterPack)) {
      return decorate(controller.currentResponse(request.requestId, "The saved match belongs to a different roster."));
    }
    if (!matchesCareerFixture) {
      const existingId = resumableSaveFor(await repository.list(), request.careerFixture.matchGameId);
      const activePending = current ? (await pendingBindingFor(String(current.setup.gameId))).binding : null;
      if (activePending && !existingId) {
        return decorate(controller.currentResponse(request.requestId, "Another career match is still in progress. Return to it or abandon it first."));
      }
      if (activeSaveId && !readOnly) {
        try { await repository.releaseLease(activeSaveId, ownerId); } catch { /* best effort */ }
      }
      if (existingId) {
        // The fixture already has a durable match (its autosave or recovered slot). Resume it; never start it again over the top.
        try {
          await restoreSave(existingId);
        } catch (error) {
          activeSaveId = null;
          activeWorldCopy = null;
          activeRosterPack = null;
          recovered = false;
          recoveredFromGeneration = null;
          controller = makeController("T20");
          return decorate(controller.currentResponse(request.requestId, `The saved match for this fixture could not be resumed. ${error instanceof Error ? error.message : ""}`.trim()));
        }
      } else {
        activeSaveId = null;
        activeWorldCopy = null;
        activeRosterPack = null;
        delegation = emptyDelegation();
      directiveJournal = null;
        readOnly = false;
        recovered = false;
        recoveredFromGeneration = null;
        controller = makeController("T20");
        await repository.setActiveSaveId(null);
      }
    }
  } else if (request.type === "BOOT" && request.fresh) {
    const active = controller.snapshot();
    if (active) {
      const { binding } = await pendingBindingFor(String(active.setup.gameId));
      if (binding) {
        return decorate(controller.currentResponse(request.requestId, "This match is linked to a career fixture. Finish it, or abandon the career match first."));
      }
    }
    if (activeSaveId && !readOnly) {
      try { await repository.releaseLease(activeSaveId, ownerId); } catch { /* best effort */ }
    }
    activeSaveId = null;
    activeWorldCopy = null;
    activeRosterPack = null;
    delegation = emptyDelegation();
      directiveJournal = null;
    readOnly = false;
    recovered = false;
    recoveredFromGeneration = null;
    controller = makeController();
    await repository.setActiveSaveId(null);
  }
  if (request.type === "SCENARIO_START") return startScenario(request);
  if (request.type === "TOURNAMENT_START") return startTournamentMatch(request);
  if (request.type === "SUPER_OVER") {
    const session = playedSession();
    if (!superOverEligible(session, boundFixture() !== null))
      return decorate(controller.currentResponse(request.requestId, "Super overs are for tied T20 and one-day exhibition matches."));
    if (readOnly || !activeSaveId || !(await repository.renewLease(activeSaveId, ownerId, nowMs())))
      return decorate(controller.currentResponse(request.requestId, "Super overs need a writable save."));
    try {
      await applySuperOverAction(session, superOverStore, request.action);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The super over could not continue.";
      return decorate(controller.currentResponse(request.requestId, message === "SUPER_OVER_STALE" ? "Another tab changed this super over. Reload to continue." : message));
    }
    return decorate(controller.currentResponse(request.requestId));
  }
  const persistenceResponse = await handlePersistence(request);
  if (persistenceResponse) return persistenceResponse;
  if (request.type === "SET_DIRECTIVES") {
    const session = controller.snapshot();
    if (!session) return decorate(controller.currentResponse(request.requestId, "Standing orders require an active match."));
    if (!directiveJournal || !ordersJournal())
      return decorate(controller.currentResponse(request.requestId, "Standing orders are available in T20 and one-day exhibitions started from this version."));
    if (!session.setup.teams.some(team => team.teamId === request.teamId)) return decorate(controller.currentResponse(request.requestId, "Unknown team for standing orders."));
    if (request.expectedRevision !== session.revision) return decorate(controller.currentResponse(request.requestId, "Stale match revision."));
    if (session.core.phase === "COMPLETE") return decorate(controller.currentResponse(request.requestId, "The match is over."));
    if (readOnly || !activeSaveId || !(await repository.renewLease(activeSaveId, ownerId, nowMs()))) return decorate(controller.currentResponse(request.requestId, "Standing orders require a writable durable save."));
    const xi = new Set(session.setup.teams.find(team => team.teamId === request.teamId)!.playerIds);
    const opposition = new Set(session.setup.teams.find(team => team.teamId !== request.teamId)!.playerIds);
    const sheet = request.sheet;
    if (Object.keys(sheet.batters).some(id => !xi.has(id)) || Object.keys(sheet.bowlers).some(id => !xi.has(id)) ||
      (sheet.target?.playerId !== undefined && !opposition.has(sheet.target.playerId)) || (sheet.seeOff?.playerId !== undefined && !opposition.has(sheet.seeOff.playerId)))
      return decorate(controller.currentResponse(request.requestId, "Standing orders name a player who is not in this match."));
    // ADR 049: a bowling-line or death-yorker order needs calibrated-t20-04, and makes the journal V2.
    const next = journalWithDirectiveSheet(directiveJournal, session.setup.versions.model, session.revision, request.teamId, sheet);
    if ("error" in next) return decorate(controller.currentResponse(request.requestId, next.error));
    directiveJournal = await repository.saveDirectiveJournal(activeSaveId, ownerId, nowMs(), next.journal);
    return decorate(controller.currentResponse(request.requestId));
  }
  if (request.type === "COMPUTER_SIDE") return decorate(controller.currentResponse(request.requestId));
  if (request.type === "SET_DELEGATION") {
    const session = controller.snapshot();
    if (!session) return decorate(controller.currentResponse(request.requestId, "Delegation requires an active match."));
    if (!session.setup.teams.some(team => team.teamId === request.teamId)) return decorate(controller.currentResponse(request.requestId, "Unknown delegation team."));
    if (request.expectedRevision !== session.revision) return decorate(controller.currentResponse(request.requestId, "Stale match revision."));
    if (readOnly || !activeSaveId || !(await repository.renewLease(activeSaveId, ownerId, nowMs()))) return decorate(controller.currentResponse(request.requestId, "Delegation requires a writable durable save."));
    delegation = await repository.appendDelegation(activeSaveId, ownerId, nowMs(), {
      commandId: request.requestId,
      expectedRevision: request.expectedDelegationRevision,
      matchRevision: session.revision,
      teamId: request.teamId,
      categories: request.categories,
      ...(request.redBallProfile ? { redBallProfile: request.redBallProfile } : {}),
    });
    return decorate(controller.currentResponse(request.requestId));
  }
  if (request.type === "AI_STEP") {
    const session = controller.snapshot();
    if (!session)
      return decorate(controller.currentResponse(request.requestId, "AI decisions require an active match."));
    if (request.expectedRevision !== session.revision)
      return decorate(controller.currentResponse(request.requestId, "Stale AI decision revision."));
    if (readOnly || !activeSaveId)
      return decorate(controller.currentResponse(request.requestId, "AI decision requires a writable durable save."));
    // ADR 053: while a match waits for a review, the computer captain answers for its own side and nobody decides anything else.
    const live = controller.peek()! as AnySession;
    const command = waitingAppeal(live) ? (request.delegated ? null : reviewEngineFor(live)!.answer(live as unknown as ReviewSession, request.teamId, false)?.command) : proposeCaptainCommand(playedMatch(live, reviewEngineFor(live)), { teamId: request.teamId, delegated: Boolean(request.delegated) },
      { matchAware: request.matchAware, clubStyle: request.clubStyle, redBallProfile: request.redBallProfile }, delegation, directiveJournal);
    if (!command) return decorate(controller.currentResponse(request.requestId));
    // AI chooses a legal *engine* command through a public view. It receives no seed/future draws.
    // Every AI command is individually committed through the same atomic path as a human command.
    const aiRequest: Extract<Request, { type: "COMMAND" }> = {
      version: UI_VERSION, type: "COMMAND", origin: "AI", requestId: request.requestId,
      expectedRevision: request.expectedRevision,
      command: { ...command, commandId: request.requestId, expectedRevision: request.expectedRevision },
    };
    const prior = await repository.command(activeSaveId, request.requestId);
    if (prior) return decorate(controller.currentResponse(request.requestId));
    const response = controller.handle(aiRequest);
    return commitCandidate(aiRequest, response, { proposed: command as EngineCommand });
  }
  if (request.type === "ADVANCE_WITH_CAPTAINS") return advanceRequest(request);
  if (request.type === "CHECK_SEEDED_WEATHER") {
    const session = controller.snapshot();
    if (!session)
      return decorate(controller.currentResponse(request.requestId, "Start an active match before checking weather."));
    if (session.setup.format !== "RED_BALL")
      return decorate(controller.currentResponse(request.requestId, "The weather check is for five-day red-ball matches only. This match is played without rain; rain-shortened T20 and one-day matches are played from Rain and reviews."));
    if (request.expectedRevision !== session.revision)
      return decorate(controller.currentResponse(request.requestId, "Stale weather check revision."));
    if (readOnly || !activeSaveId)
      return decorate(controller.currentResponse(request.requestId, "Weather checks require a writable durable save."));
    const appliedSegmentKeys = new Set<string>();
    for (const ev of session.events) {
      const m = /^weather-(d[1-5]-s\d+)-r\d+$/.exec(ev.commandId);
      if (m?.[1]) appliedSegmentKeys.add(m[1]);
    }
    const interruption = nextSafeBoundaryWeatherInterruption({
      session: session as Red5Session,
      appliedSegmentKeys,
    });
    if (!interruption) return decorate(controller.currentResponse(request.requestId));
    const prior = await repository.command(activeSaveId, interruption.command.commandId);
    if (prior) return decorate(controller.currentResponse(request.requestId));
    const weatherRequest: Extract<Request, { type: "COMMAND" }> = {
      version: UI_VERSION,
      type: "COMMAND",
      origin: "HUMAN",
      requestId: request.requestId,
      expectedRevision: request.expectedRevision,
      command: { ...interruption.command, expectedRevision: request.expectedRevision },
    };
    const response = controller.handle(weatherRequest);
    return commitCandidate(weatherRequest, response);
  }
  // UI-originated COMMANDs cannot masquerade as the AI decision authority.
  if (request.type === "COMMAND" && request.origin !== "HUMAN")
    return decorate(controller.currentResponse(request.requestId, "AI commands must be generated inside the worker."));
  if (request.type === "BOOT") return decorate(controller.handle(request));
  if (request.type === "START" && request.format !== "RED_BALL") await (request.careerFixture?.launchVersion === CAREER_LAUNCH_V8_TIERED_REVIEWS ? loadRosterReviewEngine() : loadReviewEngines());
  if (request.type === "START" && !controller.snapshot())
    controller = makeController(request.format);
  if (request.type === "COMMAND" && activeSaveId) {
    const prior = await repository.command(
      activeSaveId,
      request.command.commandId,
    );
    if (prior) {
      if (prior.requestCanonical !== canonicalJson(request))
        return decorate(
          controller.currentResponse(
            request.requestId,
            "Request ID already used with different content.",
          ),
        );
      const response = await decorate(controller.currentResponse(request.requestId));
      const acknowledgement = controller.snapshot()?.receipts[request.command.commandId];
      if (!acknowledgement) return decorate(controller.currentResponse(request.requestId, "The saved command receipt is unavailable."));
      return { ...response, acknowledgement };
    }
  }
  if ((request.type === "START" || request.type === "COMMAND") && readOnly)
    return decorate(
      controller.currentResponse(
        request.requestId,
        "This save is read-only because another tab owns the writer lease.",
      ),
    );
  const response = controller.handle(request);
  // P1 item 3: a standalone T20 exhibition started from the page (quick, guided or custom; not a career fixture, an
  // imported roster, a scenario or a tournament, which start elsewhere) gets a directive journal and captain V8 (V7 off
  // calibrated-t20-04 or with edited players). A one-day exhibition started the same way gets a one-day journal, and an
  // eight-team or three-tier career match on calibrated-t20-03 captain V8 without orders.
  if (request.type === "START")
    return commitCandidate(request, response, { place: newMatchPlace(request) });
  if (request.type === "COMMAND")
    return commitCandidate(request, response);
  return decorate(response);
}

const LAUNCH_REPLY_TYPES = new Set(["BOOT", "RECOVER_MANAGED", "LOAD_SAVE", "RETRY_WRITER"]);
async function handle(raw: unknown): Promise<Response> {
  const response = await handleInner(raw);
  const type = raw && typeof raw === "object" ? (raw as { type?: unknown }).type : undefined;
  const reply = typeof type === "string" && LAUNCH_REPLY_TYPES.has(type) ? await withLaunch(response) : response;
  await refreshTieredGuard();
  return reply;
}

/**
 * Stage 7B (item 65, places 1 to 3 and 6): the three-tier launch a match belongs to, by its durable binding, whatever
 * the binding's status, so that a three-tier match open in this worker but not (or not yet, or no longer) bound to its
 * fixture is filtered as a bound one is: before RECOVER_MANAGED binds a restored match, and a finished match loaded
 * from Saved games. Looked up once for each match.
 */
let tieredGuard: { gameId: string | null; fixture: CareerFixtureLaunch | null } = { gameId: null, fixture: null };
async function tieredLaunchOf(gameId: string): Promise<CareerFixtureLaunch | null> {
  try {
    const parsed = CareerFixtureLaunchSchema.safeParse((await bindings.get(gameId))?.launch);
    return parsed.success && isTieredLaunch(parsed.data) ? parsed.data : null;
  } catch {
    return null;
  }
}
async function refreshTieredGuard(): Promise<void> {
  const session = controller.snapshot();
  const gameId = session ? String(session.setup.gameId) : null;
  if (gameId === tieredGuard.gameId) return;
  tieredGuard = { gameId, fixture: gameId ? await tieredLaunchOf(gameId) : null };
}

/** Stage 7B: the port the page passed on, unread, from the career worker, holding the full launch of a new match. */
let launchPort: MessagePort | null = null;
/** Full three-tier launches received through a port, by game id, for the START that follows the BOOT. */
const fullLaunches = new Map<string, CareerFixtureLaunch>();
function readPort(port: MessagePort): Promise<unknown> {
  return new Promise((resolve) => {
    port.onmessage = (event) => { port.close(); resolve(event.data); };
  });
}
/**
 * The full launch of the page's copy: the one the career worker sent through the port (checked against the copy), or,
 * for a match already saved, the copy with the match's own roster pack (checked by its hash). Null when neither holds.
 */
async function resolveTieredLaunch(launch: PageLaunch): Promise<CareerFixtureLaunch | null> {
  const port = launchPort;
  launchPort = null;
  if (port) {
    // A binding still pending from an earlier "Play match" wins, as it always has (the same match is resumed): its copy
    // may name another eleven than the launch just sent, on the same roster pack, which the hash then checks.
    const sent = await readPort(port);
    const full = (await checkedFullLaunch(sent, launch)) ?? (await fullLaunch(launch, (sent as { rosterPack?: unknown } | null)?.rosterPack, sent));
    if (full) fullLaunches.set(launch.matchGameId, full);
  }
  const sent = fullLaunches.get(launch.matchGameId);
  if (sent && canonicalJson(await pageLaunch(sent)) === canonicalJson(launch)) return sent;
  const open = controller.snapshot();
  let pack: unknown = open && String(open.setup.gameId) === launch.matchGameId ? activeRosterPack : null, kept: unknown = open?.setup;
  if (!pack) {
    const saveId = resumableSaveFor(await repository.list(), launch.matchGameId);
    const saved = saveId ? await repository.load(saveId) : null;
    pack = saved?.rosterPack ?? null;
    kept = (saved?.session as AnySession | undefined)?.setup;
  }
  return fullLaunch(launch, pack, kept);
}

/** The durable match for a binding: a completed or active recovered copy first, then the managed autosave. */
async function loadMatchFor(binding: ManagedBinding) {
  const direct = `auto:${binding.matchGameId}`;
  const saves = await repository.list();
  const candidates = [
    ...saves.filter((save) => save.saveId.startsWith("recovered-") && save.matchGameId === binding.matchGameId && save.completed),
    ...saves.filter((save) => save.saveId.startsWith("recovered-") && save.matchGameId === binding.matchGameId && !save.completed),
    ...saves.filter((save) => save.saveId === direct),
  ];
  for (const candidate of candidates) {
    try {
      const loaded = await repository.load(candidate.saveId);
      if (loaded) return loaded;
    } catch {
      /* a damaged candidate is skipped; the next candidate or the pending state stands */
    }
  }
  return null;
}

/**
 * Stage 7B (item 65, place 3): settles one pending three-tier binding in a worker the career started for the purpose.
 * The finished match is rebuilt here, as the page did before, and its completed session (every player's true skills)
 * goes through the port to the career worker. The reply says only whether the match is complete.
 */
async function settleTiered(request: Extract<Request, { type: "TIERED_SETTLE" }>): Promise<Response> {
  const port = launchPort;
  launchPort = null;
  const answer = (complete: boolean, error: string | null = null): Response => ({ ...controller.currentResponse(request.requestId, error), tieredSettle: { complete } });
  try {
    const binding = await bindings.get(request.matchGameId);
    if (!binding || binding.status !== "PENDING" || binding.careerSaveId !== request.careerSaveId) return answer(false, "The career match link was not found.");
    const parsed = CareerFixtureLaunchSchema.safeParse(binding.launch);
    if (!parsed.success || !isTieredLaunch(parsed.data)) return answer(false, `The career link for ${binding.fixtureId} is not a valid launch. It was kept and not used.`);
    const loaded = await loadMatchFor(binding);
    if (!loaded) return answer(false);
    const launch = isTieredPageLaunch(parsed.data) ? await fullLaunch(parsed.data, loaded.rosterPack, (loaded.session as AnySession).setup) : parsed.data;
    if (!launch) return answer(false, "The saved match belongs to a different roster.");
    const result = regenerateManagedResult(loaded, launch, worldBytes, manifest, isRosterReviewMatch(loaded.session) ? await loadRosterReviewEngine() : null);
    if (!result.complete) return answer(false);
    if (!port) return answer(false, "The finished match could not be added to the career.");
    // Not closed here: Firefox drops a message still queued from a port closed before the other end is started.
    port.postMessage(result.careerResult?.completedSession ?? null);
    return answer(true);
  } catch (error) {
    return answer(false, error instanceof Error ? error.message : `The match for ${request.matchGameId} could not be applied.`);
  }
}

/** Records the failure of a request for the diagnostic export, as every failed request always has. */
function noteFailure(raw: unknown, error: string | null, thrown: unknown) {
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success || ["PREVIEW_DIAGNOSTIC", "EXPORT_DIAGNOSTIC"].includes(parsed.data.type)) return;
  const session = controller.snapshot();
  const code = thrown instanceof Error ? thrown.message : error;
  lastFailure = { requestType: parsed.data.type, sequence: session ? session.events.length + 1 : null,
    invariantCode: code && /^[A-Z][A-Z0-9_]{2,80}$/.test(code) ? code : null,
    command: parsed.data.type === "COMMAND" ? parsed.data.command : null };
  diagnostic = null;
}
// Every request gets exactly one reply, even when building the reply fails (request-queue.ts). The queue once became
// a rejected promise when an error reply itself threw, and the worker then never answered the page again.
const requests = createRequestQueue<Response>({
  started: () => leaseRenewal.requestStarted(),
  finished: () => leaseRenewal.requestFinished(),
  async handle(raw) {
    const handled = await handle(raw);
    // Every reply moves the page's next command id past every id the open match has committed. Only launch replies did,
    // so after an import (or a match resumed by a career, scenario or tournament start) the page reused ids an older
    // build had committed: the worker took the request as already done and did nothing, without a word, and a computer
    // decision lost that way left the match waiting for good (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md).
    const response = { ...handled, commandIdFloor: Math.max(handled.commandIdFloor ?? 0, commandIdFloor()) };
    const parsed = RequestSchema.safeParse(raw);
    if (response.error) noteFailure(raw, response.error, null);
    else if (parsed.success && ["BOOT", "START", "LOAD_SAVE", "IMPORT_SAVE"].includes(parsed.data.type) && !(parsed.data.type === "BOOT" && lastFailure?.requestType === "RECOVERY")) { lastFailure = null; diagnostic = null; }
    return response;
  },
  async failed(raw, e) {
    noteFailure(raw, null, e);
    return decorate(controller.currentResponse(requestIdOf(raw), e instanceof Error ? e.message : "Unexpected persistence failure."));
  },
  lastResort(raw, e) {
    const message = `The match engine could not answer this request. ${e instanceof Error ? e.message : ""}`.trim();
    try {
      return { ...controller.currentResponse(requestIdOf(raw), message), archive: null };
    } catch {
      return { version: UI_VERSION, requestId: requestIdOf(raw), revision: 0, pins: PINS, catalog: null, view: null, error: message, verification: null };
    }
  },
  // Stage 7A (owner item 65): a three-tier fixture's replies carry no true rating of the other club's players.
  post: (reply) => self.postMessage(scoutMatchReply(reply, boundFixture() ?? tieredGuard.fixture)),
});
self.onmessage = (event: MessageEvent<unknown>) => {
  const raw = event.data;
  // Stage 7B: a port from the career worker, passed on by the page unread (it is never started there).
  if (event.ports[0]) {
    launchPort?.close();
    launchPort = event.ports[0];
  }
  if ((raw as { type?: unknown } | null)?.type === "SHOWN_NAMES") {
    shownNames = raw as NonNullable<typeof shownNames>;
    return;
  }
  const parsed = RequestSchema.safeParse(raw);
  if (parsed.success && parsed.data.type === "STOP_ADVANCE") {
    stopAdvanceFor = parsed.data.targetRequestId;
    return;
  }
  if (parsed.success && parsed.data.type === "CANCEL_ANALYTICS") {
    if (activeAnalyticsRebuild?.requestId === parsed.data.targetRequestId && activeAnalyticsRebuild.revision === parsed.data.expectedRevision) activeAnalyticsRebuild.cancelled = true;
    return;
  }
  void requests.push(raw);
};
setInterval(() => {
  if (!activeSaveId || readOnly) return;
  const ticket = leaseRenewal.begin(activeSaveId);
  const lost = () => {
    if (leaseRenewal.failureApplies(ticket, activeSaveId, readOnly)) readOnly = true;
  };
  void repository
    .renewLease(ticket.saveId, ownerId, nowMs())
    .then((ok) => {
      if (!ok) lost();
    })
    .catch(lost);
}, 4_000);
