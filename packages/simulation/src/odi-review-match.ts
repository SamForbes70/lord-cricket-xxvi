import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import {
  canonicalJson, ODI_EVENT_CHAIN_VERSION, ODI_MATCH_V2_VERSION, ODICommandReceiptSchema, ODIEventChainManifestSchema, ODIMatchEventSchema,
  type DeliveryRecorded, type DeliveryResolution, type ODICommand, type ODICommandReceipt, type ODIMatchEvent, type ScoringContext,
} from "@lcxxvi/contracts";
import { APPEAL_EVENT_TYPE, REVIEW_EVENT_TYPE, REVIEWS_AN_INNINGS, verdictOf, type MatchUmpire, type MatchUmpiresSetup, type T20ReviewEvidence } from "@lcxxvi/contracts/t20-review";
import {
  ODI_MATCH_V3_VERSION, ODI_REVIEW_NOTE_VERSION, ODI_REVIEW_POLICY_VERSION, ODI_REVIEW_RECORD_VERSION, ODI_SETUP_V4_VERSION, ODIAppealEventSchema, ODICommandV3Schema, ODIMatchExecutionManifestV3Schema,
  ODIMatchSetupRequestV4Schema, ODIReviewEventSchema, ODIReviewNoteSchema, type ODIAppealEvent, type ODICommandV3, type ODIMatchExecutionManifestV3, type ODIReviewEvent, type ODIReviewNote, type ODIReviewState,
} from "@lcxxvi/contracts/odi-review";
import { ODI_REVIEW_POLICY } from "@lcxxvi/data/odi-umpires";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import { scoreDelivery } from "@lcxxvi/domain";
import { odiGeneratorRequest } from "./delivery-inspector.js";
import { createStateHasher } from "./determinism.js";
import { generateDelivery } from "./generator.js";
import { createODISession, executeODICommand, odiBallLimit, odiMomentDue, reduceODIEvent, type ODICore, type ODISession } from "./odi-match.js";
import { drawODIAppeal } from "./odi-review-appeal.js";
import { decidedResolution, type T20Appeal } from "./t20-review-appeal.js";
import { validateODIMatchSetup, type FrozenODISetupV3 } from "./world-setup.js";

/**
 * LC_ODI_MATCH_V3 (ADR 053): V2's one-day match with umpires who can be wrong, and player reviews. LC_T20_MATCH_V6 in one-day
 * clothes, on an entry of its own (`@lcxxvi/simulation/odi-review`). Every rule but the umpire's is V2's: this file hands V2's
 * engine the match as V2 would see it and writes what comes back in a chain of its own. The scoring kernel, the generator and its
 * draws are untouched.
 */
const hasher = createStateHasher(), hash = (v: unknown) => hasher.hash(v);
export const ODI_REVIEW_POLICY_HASH = hash(ODI_REVIEW_POLICY);
function assert(v: unknown, code: string): asserts v { if (!v) throw new Error(`LC_ODI_${code}`); }

export type FrozenODISetupV4 = Omit<FrozenODISetupV3, "setupVersion"> & Readonly<{ setupVersion: typeof ODI_SETUP_V4_VERSION; umpires: Readonly<MatchUmpiresSetup> }>;
export type ODICoreV3 = ODICore & { reviews: ODIReviewState };
export type ODISessionV3 = Omit<ODISession, "setup" | "executionManifest" | "core" | "commands"> & { setup: FrozenODISetupV4; executionManifest: ODIMatchExecutionManifestV3; core: ODICoreV3; commands: ODICommandV3[] };
/** Every payload repeats its event type, as in V2. */
type Payload = { type: string; [key: string]: unknown };

/** The V2 match under each validated V3 set-up. A set-up that is not here was not validated by this program. */
const UNDER = new WeakMap<FrozenODISetupV4, ODISession>();
const freeze = <T>(v: T): T => { if (v && typeof v === "object") { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

/** V2's validation, and the umpires worked out again from the match's own name. */
export function validateODIReviewMatchSetup(input: unknown, worldBytes: Readonly<Uint8Array>, manifestInput: unknown): FrozenODISetupV4 {
  const { umpires, ...request } = ODIMatchSetupRequestV4Schema.parse(input);
  const v2 = validateODIMatchSetup({ ...request, setupVersion: "LC_ODI_SETUP_V3" }, worldBytes, manifestInput) as FrozenODISetupV3, expected = matchUmpiresFor(v2.matchId);
  assert(canonicalJson(umpires) === canonicalJson(expected), "UMPIRES_ARE_NOT_THIS_MATCHS");
  const setup: FrozenODISetupV4 = Object.freeze({ ...v2, setupVersion: ODI_SETUP_V4_VERSION, umpires: freeze(expected) });
  UNDER.set(setup, createODISession(v2));
  return setup;
}
/** This match as V2's engine sees it. It shares the state and the events, so what V2's reducer changes, changes here. */
function under(s: ODISessionV3): ODISession {
  const v2 = UNDER.get(s.setup);
  assert(v2, "INVALID_FROZEN_SETUP");
  return { ...(s as unknown as ODISession), setup: v2.setup, executionManifest: v2.executionManifest };
}
/**
 * This match for what reads a V2 session: the tactical captain, the score and the bowler on now. The appeals and reviews are left
 * out, so a captain of tactics cannot read an answer in them. It is not a V2 match: it cannot be saved or replayed as one.
 */
export function odiReviewMatchAsV2(s: ODISessionV3): Readonly<ODISession> {
  return { ...under(s), events: s.events.filter((e) => e.type !== APPEAL_EVENT_TYPE && e.type !== REVIEW_EVENT_TYPE) };
}
export function createODIReviewSession(setup: FrozenODISetupV4): ODISessionV3 {
  const v2 = UNDER.get(setup);
  assert(v2, "INVALID_FROZEN_SETUP");
  assert(v2.executionManifest.engine === ODI_MATCH_V2_VERSION, "INVALID_FROZEN_SETUP");
  const setupHash = hash(setup);
  const executionManifest = ODIMatchExecutionManifestV3Schema.parse({ ...v2.executionManifest, engine: ODI_MATCH_V3_VERSION, setupHash, reviewPolicy: ODI_REVIEW_POLICY_VERSION, reviewPolicyHash: ODI_REVIEW_POLICY_HASH });
  const genesisHash = hash([ODI_EVENT_CHAIN_VERSION, setupHash, hash(executionManifest)]);
  const reviewsLeft = Object.fromEntries(setup.teams.map((t) => [t.teamId, REVIEWS_AN_INNINGS]));
  return { setup, executionManifest, core: { ...structuredClone(v2.core), setupHash, reviews: { reviewsLeft, pending: null } }, revision: 0, events: [], receipts: {}, commands: [], genesisHash, lastEventHash: genesisHash };
}
const inningsOf = (s: ODISessionV3) => { const l = s.core.innings[s.core.activeInningsIndex]; assert(l, "NO_ACTIVE_INNINGS"); return l; };
/** The umpire behind the bowler's stumps now: they keep their ends, so they take turns by overs. */
export const odiUmpireNow = (s: ODISessionV3): MatchUmpire => s.setup.umpires.ends[(Math.floor(inningsOf(s).innings.legalBalls / 6) % 2) as 0 | 1];

/** Runs do not count from a ball that died when the finger went up, and what was decided is what is written. */
function deliveryFits(review: ODIReviewEvent, d: DeliveryRecorded, kind: ODIAppealEvent["kind"]): boolean {
  if (d.legality !== "LEGAL") return false;
  if (review.final === "OUT") return d.dismissal?.kind === (kind === "LBW" ? "LBW" : "CAUGHT");
  if (d.dismissal && (d.dismissal.kind !== "RUN_OUT" || review.onField === "OUT")) return false;
  return review.onField === "NOT_OUT" || d.batRuns + d.extras.byes + d.extras.legByes === 0;
}
/** Replay uses this and never the generator or a random number, as V2's does. */
function reduceEvent(s: ODISessionV3, kind: string, payload: Payload): void {
  const c = s.core, last = s.events.at(-1), waiting = c.reviews.pending;
  assert((waiting !== null) === (kind === REVIEW_EVENT_TYPE), "REVIEW_ORDER");
  assert(last?.type !== REVIEW_EVENT_TYPE || kind === "DELIVERY_RECORDED", "REVIEW_ORDER");
  if (kind === APPEAL_EVENT_TYPE) {
    const a = ODIAppealEventSchema.parse(payload), l = inningsOf(s), i = l.innings, striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
    assert(c.phase === "READY" && a.attemptOrdinal === c.globalAttemptOrdinal && a.inningsIndex === i.index && a.legalBallsBefore === i.legalBalls && !i.freeHitPending &&
      a.strikerId === striker && a.bowlerId === i.bowlerId && a.umpire === odiUmpireNow(s).id && a.reviewTeamId === (a.onField === "OUT" ? i.battingTeamId : i.bowlingTeamId) &&
      a.reviewsLeft === c.reviews.reviewsLeft[a.reviewTeamId], "APPEAL_MISMATCH");
    c.reviews = { ...c.reviews, pending: a };
    return;
  }
  if (kind === REVIEW_EVENT_TYPE) {
    const r = ODIReviewEventSchema.parse(payload), a = waiting!;
    assert(r.attemptOrdinal === a.attemptOrdinal && r.inningsIndex === a.inningsIndex && r.onField === a.onField && r.evidence.kind === a.kind && (r.outcome === "NO_REVIEWS_LEFT") === (a.reviewsLeft === 0) &&
      r.reviewsLeft === a.reviewsLeft - Number(r.outcome === "STRUCK_DOWN"), "REVIEW_MISMATCH");
    c.reviews = { reviewsLeft: { ...c.reviews.reviewsLeft, [a.reviewTeamId]: r.reviewsLeft }, pending: null };
    return;
  }
  if (last?.type === REVIEW_EVENT_TYPE) assert(deliveryFits(last.payload as unknown as ODIReviewEvent, payload.event as DeliveryRecorded, (s.events.at(-2)!.payload as unknown as ODIAppealEvent).kind), "DELIVERY_IS_NOT_THE_DECISION");
  reduceODIEvent(under(s), kind, payload);
  if (kind === "INNINGS_STARTED") c.reviews = { reviewsLeft: Object.fromEntries(s.setup.teams.map((t) => [t.teamId, REVIEWS_AN_INNINGS])), pending: null };
}
function emit(s: ODISessionV3, commandId: string, payload: Payload, type: string = payload.type): void {
  reduceEvent(s, type, payload);
  const sequence = s.events.length + 1, previousHash = s.lastEventHash, stateHash = hash(s.core), eventHash = hash([ODI_EVENT_CHAIN_VERSION, sequence, commandId, type, payload, previousHash, stateHash]);
  s.events.push(ODIMatchEventSchema.parse({ version: ODI_EVENT_CHAIN_VERSION, sequence, commandId, type, payload, previousHash, stateHash, eventHash }));
  s.lastEventHash = eventHash;
}

type Bowled = Readonly<{ context: ScoringContext; resolution: DeliveryResolution; traceHash: string; appeal: T20Appeal | null }>;
/** Bowls the next ball from the seed and the state. The same state always gives the same ball, the same decision and the same answer, so nothing has to be kept while a match waits. */
function bowl(s: ODISessionV3): Bowled {
  const req = odiGeneratorRequest(under(s)), context = req.context;
  const { resolution, trace } = generateDelivery(req), contact = trace.find((t) => t.stageName === "contact")?.selectedCategoryId ?? null;
  const appeal = drawODIAppeal({ seed: s.setup.seed, matchId: s.setup.matchId, attemptOrdinal: s.core.globalAttemptOrdinal, context, resolution, contact, length: resolution.executedLength!, umpire: odiUmpireNow(s) });
  return { context, resolution, traceHash: hash(trace), appeal };
}
function writeAppeal(s: ODISessionV3, commandId: string, { onField, kind, feeling }: T20Appeal, c: ScoringContext): ODIAppealEvent {
  const reviewTeamId = onField === "OUT" ? c.battingTeamId : c.bowlingTeamId;
  const appeal: ODIAppealEvent = { type: APPEAL_EVENT_TYPE, version: ODI_REVIEW_RECORD_VERSION, attemptOrdinal: s.core.globalAttemptOrdinal, inningsIndex: s.core.activeInningsIndex as 0 | 1, legalBallsBefore: c.legalBalls,
    kind, strikerId: c.strikerId, bowlerId: c.bowlerId, umpire: odiUmpireNow(s).id, onField, reviewTeamId, reviewsLeft: s.core.reviews.reviewsLeft[reviewTeamId]!, feeling };
  emit(s, commandId, appeal);
  return appeal;
}
/** The answer, which nobody sees until this event is written. */
function reviewEvent(a: ODIAppealEvent, evidence: T20ReviewEvidence, review: boolean): ODIReviewEvent {
  const verdict = verdictOf(evidence), outcome = a.reviewsLeft === 0 ? "NO_REVIEWS_LEFT" : !review ? "NOT_REVIEWED" : verdict === "UMPIRES_CALL" ? "UMPIRES_CALL" : verdict === a.onField ? "STRUCK_DOWN" : "OVERTURNED";
  return { type: REVIEW_EVENT_TYPE, version: ODI_REVIEW_RECORD_VERSION, attemptOrdinal: a.attemptOrdinal, inningsIndex: a.inningsIndex, onField: a.onField, outcome, evidence,
    final: outcome === "OVERTURNED" ? (a.onField === "OUT" ? "NOT_OUT" : "OUT") : a.onField, reviewsLeft: a.reviewsLeft - Number(outcome === "STRUCK_DOWN") };
}
/** V2's own order after a ball: the delivery, the end of the over, the moment, the end of the innings and of the match. */
function writeBall(s: ODISessionV3, commandId: string, b: Bowled, resolution: DeliveryResolution): void {
  const event = scoreDelivery(b.context, resolution);
  emit(s, commandId, { type: "DELIVERY_RECORDED", event, attemptOrdinal: s.core.globalAttemptOrdinal, traceHash: b.traceHash });
  const l = inningsOf(s);
  if (event.legalBall && l.innings.legalBalls % 6 === 0) {
    emit(s, commandId, { type: "OVER_COMPLETED", bowlerId: event.bowlerId });
    const moment = odiMomentDue(under(s));
    if (moment) emit(s, commandId, moment);
  }
  if (!l.innings.complete) return;
  emit(s, commandId, { type: "INNINGS_COMPLETED", inningsIndex: s.core.activeInningsIndex });
  if (s.core.activeInningsIndex === 1) emit(s, commandId, { type: "MATCH_COMPLETED", result: s.core.result });
  else emit(s, commandId, { type: "INNINGS_STARTED", inningsIndex: 1, battingTeamId: l.innings.bowlingTeamId });
}
function decide(s: ODISessionV3, commandId: string, b: Bowled, a: ODIAppealEvent, review: boolean): void {
  const decided = reviewEvent(a, b.appeal!.evidence, review);
  emit(s, commandId, decided);
  writeBall(s, commandId, b, decidedResolution(b.resolution, b.context, a.kind, a.onField, decided.final));
}
function advance(s: ODISessionV3, commandId: string, scope: "DELIVERY" | "OVER"): void {
  assert(s.core.phase === "READY", "WRONG_PHASE");
  const over = Math.floor(inningsOf(s).innings.legalBalls / 6);
  for (let steps = 0; s.core.phase === "READY"; steps += 1) {
    assert(steps < 60, "ADVANCE_ATTEMPT_LIMIT");
    const b = bowl(s);
    if (b.appeal) {
      const a = writeAppeal(s, commandId, b.appeal, b.context);
      // The match waits here, even in the middle of an over, unless the side has no review to use.
      if (a.reviewsLeft > 0) return;
      decide(s, commandId, b, a, false);
    } else writeBall(s, commandId, b, b.resolution);
    if (scope === "DELIVERY" || Math.floor(inningsOf(s).innings.legalBalls / 6) !== over) return;
  }
}
/** Everything is prepared in a copy, so a refused command changes nothing. */
export function executeODIReviewCommand(input: ODISessionV3, raw: unknown): { session: ODISessionV3; receipt: ODICommandReceipt } {
  const command = ODICommandV3Schema.parse(raw), id = command.commandId, existing = input.receipts[id];
  if (existing) return { session: input, receipt: existing };
  assert(command.expectedRevision === input.revision, "STALE_REVISION");
  const waiting = input.core.reviews.pending;
  assert(waiting === null || command.kind === "REVIEW_DECISION", "REVIEW_PENDING");
  const s: ODISessionV3 = { ...input, core: structuredClone(input.core), events: [...input.events], receipts: { ...input.receipts }, commands: [...input.commands] };
  if (command.kind === "REVIEW_DECISION") {
    const { teamId, review } = command.payload;
    assert(waiting, "NO_REVIEW_PENDING");
    assert(teamId === waiting.reviewTeamId, "WRONG_TEAM_OR_PHASE");
    // The program may answer for a side that is not being asked (several overs at once), and then only "no".
    assert(command.actorId === `USER:${teamId}` || command.actorId === `AI:${teamId}` || (command.actorId === "SYSTEM" && !review), "ACTOR_UNAUTHORISED");
    const b = bowl(s), a = b.appeal;
    assert(a && a.kind === waiting.kind && a.onField === waiting.onField && a.feeling === waiting.feeling, "REVIEW_MISMATCH");
    decide(s, id, b, waiting, review);
  } else if (command.kind === "ADVANCE") {
    assert(command.actorId === "SYSTEM", "ACTOR_UNAUTHORISED");
    advance(s, id, command.payload.scope);
  } else {
    // Every other command is V2's, with V2's own checks.
    const played = executeODICommand(under(input), command satisfies ODICommand).session;
    for (const e of played.events.slice(input.events.length)) emit(s, id, e.payload as Payload, e.type);
  }
  s.revision = input.revision + 1;
  const receipt = ODICommandReceiptSchema.parse({ commandId: id, committedRevision: s.revision, fromSequence: input.events.length + 1, toSequence: s.events.length, lastEventHash: s.lastEventHash });
  s.receipts[id] = receipt;
  s.commands.push(command);
  return { session: s, receipt };
}

export function odiReviewEventChainManifest(s: ODISessionV3) {
  return ODIEventChainManifestSchema.parse({ version: ODI_EVENT_CHAIN_VERSION, genesisHash: s.genesisHash, finalEventHash: s.lastEventHash, finalStateHash: hash(s.core), eventCount: s.events.length, executionManifestHash: hash(s.executionManifest) });
}
/** Checks every event and every rule without a random number. */
export function replayODIReviewEvents(setup: FrozenODISetupV4, events: readonly ODIMatchEvent[], manifest?: unknown): ODISessionV3 {
  const s = createODIReviewSession(setup);
  for (const [index, raw] of events.entries()) {
    const e = ODIMatchEventSchema.parse(raw), payload = e.payload as Payload;
    assert(e.sequence === index + 1 && e.previousHash === s.lastEventHash, "REPLAY_CHAIN_GAP");
    assert(e.eventHash === hash([ODI_EVENT_CHAIN_VERSION, e.sequence, e.commandId, e.type, e.payload, e.previousHash, e.stateHash]), "REPLAY_EVENT_HASH");
    reduceEvent(s, e.type, payload);
    assert(e.stateHash === hash(s.core), "REPLAY_STATE_HASH");
    s.events.push(e); s.lastEventHash = e.eventHash;
  }
  if (manifest) assert(canonicalJson(ODIEventChainManifestSchema.parse(manifest)) === canonicalJson(odiReviewEventChainManifest(s)), "REPLAY_MANIFEST_MISMATCH");
  return s;
}
/** Opens a saved match, one that waits for an answer among them: its commands are played again and must give every stored byte. */
export function rehydrateODIReviewSession(raw: unknown, worldBytes: Readonly<Uint8Array>, manifestInput: unknown): ODISessionV3 {
  const stored = raw as Partial<ODISessionV3> | null, had = stored?.setup;
  assert(stored && typeof stored === "object" && !Array.isArray(stored) && had && had.setupVersion === ODI_SETUP_V4_VERSION, "SAVE_SETUP");
  assert(Array.isArray(had.teams) && had.teams.length === 2, "SAVE_TEAMS");
  assert(Array.isArray(stored.commands), "SAVE_COMMANDS");
  const { versions: v } = had;
  const setup = validateODIReviewMatchSetup({
    setupVersion: ODI_SETUP_V4_VERSION, moment: had.moment, umpires: had.umpires,
    setup: { schemaVersion: "1.0.0", gameId: had.gameId, matchId: had.matchId, format: "ODI", worldPackId: FROZEN_WORLD_PINS.worldPackId, rulesId: v.rules, modelId: v.model, randomId: v.random, seed: had.seed,
      teamIds: had.teams.map((t) => t.teamId), groundId: had.ground.groundId, capabilities: { limitedOversRain: false, superOver: false, injuries: false, prediction: false } },
    worldFileSha256: FROZEN_WORLD_PINS.worldFileSha256, worldCanonicalSha256: v.worldHash, rulesHash: v.rulesHash, modelHash: v.modelHash, stagePackHash: had.stagePackHash,
    selectedTeams: had.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds], captainId: t.captainId, keeperId: t.keeperId })),
  }, worldBytes, manifestInput);
  let s = createODIReviewSession(setup);
  for (const command of stored.commands) s = executeODIReviewCommand(s, command).session;
  for (const key of ["setup", "executionManifest", "revision", "events", "core", "receipts", "genesisHash", "lastEventHash"] as const) assert(stored[key] !== undefined && hash(s[key]) === hash(stored[key]), `SAVE_${key.toUpperCase()}`);
  return s;
}

/** What a computer club is told when it has to choose: public facts, and no name to look anything up by. Null when nobody is being asked. */
export function odiReviewNoteFor(s: ODISessionV3): ODIReviewNote | null {
  const a = s.core.reviews.pending;
  if (!a) return null;
  const i = inningsOf(s).innings;
  let came = 0, place = 0;
  for (const e of s.events) {
    if (e.type === "INNINGS_STARTED") came = 0;
    else if (e.type === "BATTER_SELECTED") { came += 1; if ((e.payload as { playerId: string }).playerId === a.strikerId) place = came; }
  }
  return ODIReviewNoteSchema.parse({
    version: ODI_REVIEW_NOTE_VERSION, kind: a.kind, onField: a.onField, feeling: a.feeling, reviewsLeft: a.reviewsLeft, side: a.onField === "OUT" ? "BATTING" : "BOWLING", battingPlace: place,
    inningsIndex: a.inningsIndex, runs: i.runs, wickets: i.wickets, ballsLeft: odiBallLimit(s, i.index) - i.legalBalls, target: i.targetToWin, umpireForm: odiUmpireNow(s).form,
  });
}

/** One finished appeal as a page may have it. The evidence is there when somebody reviewed it, or when the decision was a clear mistake and the TV shows it. */
export type ODIAppealSeen = Readonly<{ appeal: ODIAppealEvent; review: Omit<ODIReviewEvent, "evidence"> & Readonly<{ evidence: T20ReviewEvidence | null }> }>;
/**
 * For the worker's side only: every finished appeal, cut down to what the page is told (ADR 053). A right decision, or an umpire's
 * call, that nobody reviewed comes without its evidence, so the page never holds it.
 */
export function odiAppealsSeen(s: Pick<ODISessionV3, "events">): ODIAppealSeen[] {
  return s.events.flatMap((e, index) => {
    if (e.type !== REVIEW_EVENT_TYPE) return [];
    const review = e.payload as unknown as ODIReviewEvent, verdict = verdictOf(review.evidence), reviewed = review.outcome !== "NOT_REVIEWED" && review.outcome !== "NO_REVIEWS_LEFT";
    const told = reviewed || (verdict !== "UMPIRES_CALL" && verdict !== review.onField);
    return [{ appeal: s.events[index - 1]!.payload as unknown as ODIAppealEvent, review: { ...review, evidence: told ? review.evidence : null } }];
  });
}
