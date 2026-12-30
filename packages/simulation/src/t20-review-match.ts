import { FROZEN_WORLD_PINS } from "@lcxxvi/data";
import {
  canonicalJson, T20_BALL_EVENT_TYPE, T20_EVENT_CHAIN_VERSION, T20_MATCH_V5_VERSION, T20CommandReceiptSchema, T20EventChainManifestSchema, T20MatchEventSchema,
  type DeliveryRecorded, type DeliveryResolution, type ScoringContext, type T20Command, type T20CommandReceipt, type T20MatchEvent,
} from "@lcxxvi/contracts";
import {
  APPEAL_EVENT_TYPE, REVIEW_EVENT_TYPE, REVIEWS_AN_INNINGS, T20_MATCH_V6_VERSION, T20_REVIEW_NOTE_VERSION, T20_REVIEW_POLICY_VERSION, T20_REVIEW_RECORD_VERSION, T20_SETUP_V6_VERSION,
  T20AppealEventSchema, T20CommandV6Schema, T20MatchExecutionManifestV6Schema, T20MatchSetupRequestV6Schema, T20ReviewEventSchema, T20ReviewNoteSchema, verdictOf,
  type MatchUmpire, type MatchUmpiresSetup, type T20AppealEvent, type T20CommandV6, type T20MatchExecutionManifestV6, type T20ReviewEvent, type T20ReviewEvidence, type T20ReviewNote, type T20ReviewState,
} from "@lcxxvi/contracts/t20-review";
import { matchUmpiresFor, T20_REVIEW_POLICY } from "@lcxxvi/data/umpires";
import { scoreDelivery } from "@lcxxvi/domain";
import { createStateHasher } from "./determinism.js";
import { generateDelivery } from "./generator.js";
import type { BowledT20Ball } from "./t20-bowling.js";
import { createT20Session, executeT20Command, reduceT20Event, t20BallLimit, t20GeneratorRequest, t20MomentDue, type T20Core, type T20Session } from "./t20-match.js";
import { decidedResolution, drawT20Appeal, type T20Appeal } from "./t20-review-appeal.js";
import { validateT20MatchSetup, type FrozenT20SetupV5 } from "./world-setup.js";

/**
 * LC_T20_MATCH_V6 (ADR 053): V5's match with umpires who can be wrong, and player reviews. A module of its own, on an entry of
 * its own (`@lcxxvi/simulation/t20-review`). Every rule but the umpire's is V5's: this file hands V5's engine the match as V5
 * would see it and writes what comes back in a chain of its own. The scoring kernel, the generator and its draws are untouched.
 */
const hasher = createStateHasher(), hash = (v: unknown) => hasher.hash(v);
export const T20_REVIEW_POLICY_HASH = hash(T20_REVIEW_POLICY);
function assert(v: unknown, code: string): asserts v { if (!v) throw new Error(`LC_T20_${code}`); }

export type FrozenT20SetupV6 = Omit<FrozenT20SetupV5, "setupVersion"> & Readonly<{ setupVersion: typeof T20_SETUP_V6_VERSION; umpires: Readonly<MatchUmpiresSetup> }>;
export type T20CoreV6 = T20Core & { reviews: T20ReviewState };
export type T20SessionV6 = Omit<T20Session, "setup" | "executionManifest" | "core" | "commands"> & { setup: FrozenT20SetupV6; executionManifest: T20MatchExecutionManifestV6; core: T20CoreV6; commands: T20CommandV6[] };
/** Every payload but a ball record repeats its event type, as in V5. */
type Payload = { type: string; [key: string]: unknown };

/** The V5 match under each validated V6 set-up. A set-up that is not here was not validated by this program. */
const UNDER = new WeakMap<FrozenT20SetupV6, T20Session>();
const freeze = <T>(v: T): T => { if (v && typeof v === "object") { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

/** V5's validation, and the umpires worked out again from the match's own name. */
export function validateT20ReviewMatchSetup(input: unknown, worldBytes: Readonly<Uint8Array>, manifestInput: unknown): FrozenT20SetupV6 {
  const { umpires, ...request } = T20MatchSetupRequestV6Schema.parse(input);
  const v5 = validateT20MatchSetup({ ...request, setupVersion: "LC_T20_SETUP_V5" }, worldBytes, manifestInput) as FrozenT20SetupV5, expected = matchUmpiresFor(v5.matchId);
  assert(canonicalJson(umpires) === canonicalJson(expected), "UMPIRES_ARE_NOT_THIS_MATCHS");
  const setup: FrozenT20SetupV6 = Object.freeze({ ...v5, setupVersion: T20_SETUP_V6_VERSION, umpires: freeze(expected) });
  UNDER.set(setup, createT20Session(v5));
  return setup;
}
/** This match as V5's engine sees it. It shares the state and the events, so what V5's reducer changes, changes here. */
function under(s: T20SessionV6): T20Session {
  const v5 = UNDER.get(s.setup);
  assert(v5, "INVALID_FROZEN_SETUP");
  return { ...(s as unknown as T20Session), setup: v5.setup, executionManifest: v5.executionManifest };
}
/**
 * This match for what reads a V5 session: the tactical captain, the score and the bowler on now. The appeals and reviews are left
 * out, so a captain of tactics cannot read an answer in them. It is not a V5 match: it cannot be saved or replayed as one.
 */
export function t20ReviewMatchAsV5(s: T20SessionV6): Readonly<T20Session> {
  return { ...under(s), events: s.events.filter((e) => e.type !== APPEAL_EVENT_TYPE && e.type !== REVIEW_EVENT_TYPE) };
}
export function createT20ReviewSession(setup: FrozenT20SetupV6): T20SessionV6 {
  const v5 = UNDER.get(setup);
  assert(v5, "INVALID_FROZEN_SETUP");
  assert(v5.executionManifest.engine === T20_MATCH_V5_VERSION, "INVALID_FROZEN_SETUP");
  const setupHash = hash(setup);
  const executionManifest = T20MatchExecutionManifestV6Schema.parse({ ...v5.executionManifest, engine: T20_MATCH_V6_VERSION, setupHash, reviewPolicy: T20_REVIEW_POLICY_VERSION, reviewPolicyHash: T20_REVIEW_POLICY_HASH });
  const genesisHash = hash([T20_EVENT_CHAIN_VERSION, setupHash, hash(executionManifest)]);
  const reviewsLeft = Object.fromEntries(setup.teams.map((t) => [t.teamId, REVIEWS_AN_INNINGS]));
  return { setup, executionManifest, core: { ...structuredClone(v5.core), setupHash, reviews: { reviewsLeft, pending: null } }, revision: 0, events: [], receipts: {}, commands: [], genesisHash, lastEventHash: genesisHash };
}
const inningsOf = (s: T20SessionV6) => { const l = s.core.innings[s.core.activeInningsIndex]; assert(l, "NO_ACTIVE_INNINGS"); return l; };
/** The umpire behind the bowler's stumps now: they keep their ends, so they take turns by overs. */
export const t20UmpireNow = (s: T20SessionV6): MatchUmpire => s.setup.umpires.ends[(Math.floor(inningsOf(s).innings.legalBalls / 6) % 2) as 0 | 1];

/** Runs do not count from a ball that died when the finger went up, and what was decided is what is written. */
function deliveryFits(review: T20ReviewEvent, d: DeliveryRecorded, kind: T20AppealEvent["kind"]): boolean {
  if (d.legality !== "LEGAL") return false;
  if (review.final === "OUT") return d.dismissal?.kind === (kind === "LBW" ? "LBW" : "CAUGHT");
  if (d.dismissal && (d.dismissal.kind !== "RUN_OUT" || review.onField === "OUT")) return false;
  return review.onField === "NOT_OUT" || d.batRuns + d.extras.byes + d.extras.legByes === 0;
}
/** Replay uses this and never the generator or a random number, as V5's does. */
function reduceEvent(s: T20SessionV6, kind: string, payload: Payload): void {
  const c = s.core, last = s.events.at(-1), waiting = c.reviews.pending;
  assert((waiting !== null) === (kind === REVIEW_EVENT_TYPE), "REVIEW_ORDER");
  assert(last?.type !== REVIEW_EVENT_TYPE || kind === "DELIVERY_RECORDED", "REVIEW_ORDER");
  if (kind === APPEAL_EVENT_TYPE) {
    const a = T20AppealEventSchema.parse(payload), l = inningsOf(s), i = l.innings, striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
    assert(c.phase === "READY" && last?.type !== "DELIVERY_RECORDED" && a.attemptOrdinal === c.globalAttemptOrdinal && a.inningsIndex === i.index && a.legalBallsBefore === i.legalBalls && !i.freeHitPending &&
      a.strikerId === striker && a.bowlerId === i.bowlerId && a.umpire === t20UmpireNow(s).id && a.reviewTeamId === (a.onField === "OUT" ? i.battingTeamId : i.bowlingTeamId) &&
      a.reviewsLeft === c.reviews.reviewsLeft[a.reviewTeamId], "APPEAL_MISMATCH");
    c.reviews = { ...c.reviews, pending: a };
    return;
  }
  if (kind === REVIEW_EVENT_TYPE) {
    const r = T20ReviewEventSchema.parse(payload), a = waiting!;
    assert(r.attemptOrdinal === a.attemptOrdinal && r.inningsIndex === a.inningsIndex && r.onField === a.onField && r.evidence.kind === a.kind && (r.outcome === "NO_REVIEWS_LEFT") === (a.reviewsLeft === 0) &&
      r.reviewsLeft === a.reviewsLeft - Number(r.outcome === "STRUCK_DOWN"), "REVIEW_MISMATCH");
    c.reviews = { reviewsLeft: { ...c.reviews.reviewsLeft, [a.reviewTeamId]: r.reviewsLeft }, pending: null };
    return;
  }
  if (last?.type === REVIEW_EVENT_TYPE) assert(deliveryFits(last.payload as unknown as T20ReviewEvent, payload.event as DeliveryRecorded, (s.events.at(-2)!.payload as unknown as T20AppealEvent).kind), "DELIVERY_IS_NOT_THE_DECISION");
  reduceT20Event(under(s), kind, payload);
  if (kind === "INNINGS_STARTED") c.reviews = { reviewsLeft: Object.fromEntries(s.setup.teams.map((t) => [t.teamId, REVIEWS_AN_INNINGS])), pending: null };
}
function emit(s: T20SessionV6, commandId: string, payload: Payload, type: string = payload.type): void {
  reduceEvent(s, type, payload);
  const sequence = s.events.length + 1, previousHash = s.lastEventHash, stateHash = hash(s.core), eventHash = hash([T20_EVENT_CHAIN_VERSION, sequence, commandId, type, payload, previousHash, stateHash]);
  s.events.push(T20MatchEventSchema.parse({ version: T20_EVENT_CHAIN_VERSION, sequence, commandId, type, payload, previousHash, stateHash, eventHash }));
  s.lastEventHash = eventHash;
}

type Bowled = Readonly<{ context: ScoringContext; resolution: DeliveryResolution; traceHash: string; ball: BowledT20Ball; appeal: T20Appeal | null }>;
/** Bowls the next ball from the seed and the state. The same state always gives the same ball, the same decision and the same answer, so nothing has to be kept while a match waits. */
function bowl(s: T20SessionV6): Bowled {
  const v5 = under(s), { req, context, ball } = t20GeneratorRequest(v5);
  assert(ball, "UNSUPPORTED_PINNED_SETUP");
  const { resolution, trace } = generateDelivery(req), contact = trace.find((t) => t.stageName === "contact")?.selectedCategoryId ?? null;
  const appeal = drawT20Appeal({ seed: s.setup.seed, matchId: s.setup.matchId, attemptOrdinal: s.core.globalAttemptOrdinal, context, resolution, contact, bowled: ball.record(scoreDelivery(context, resolution)).bowled, umpire: t20UmpireNow(s) });
  return { context, resolution, traceHash: hash(trace), ball, appeal };
}
function writeAppeal(s: T20SessionV6, commandId: string, { onField, kind, feeling }: T20Appeal, c: ScoringContext): T20AppealEvent {
  const reviewTeamId = onField === "OUT" ? c.battingTeamId : c.bowlingTeamId;
  const appeal: T20AppealEvent = { type: APPEAL_EVENT_TYPE, version: T20_REVIEW_RECORD_VERSION, attemptOrdinal: s.core.globalAttemptOrdinal, inningsIndex: s.core.activeInningsIndex as 0 | 1, legalBallsBefore: c.legalBalls,
    kind, strikerId: c.strikerId, bowlerId: c.bowlerId, umpire: t20UmpireNow(s).id, onField, reviewTeamId, reviewsLeft: s.core.reviews.reviewsLeft[reviewTeamId]!, feeling };
  emit(s, commandId, appeal);
  return appeal;
}
/** The answer, which nobody sees until this event is written. */
function reviewEvent(a: T20AppealEvent, evidence: T20ReviewEvidence, review: boolean): T20ReviewEvent {
  const verdict = verdictOf(evidence), outcome = a.reviewsLeft === 0 ? "NO_REVIEWS_LEFT" : !review ? "NOT_REVIEWED" : verdict === "UMPIRES_CALL" ? "UMPIRES_CALL" : verdict === a.onField ? "STRUCK_DOWN" : "OVERTURNED";
  return { type: REVIEW_EVENT_TYPE, version: T20_REVIEW_RECORD_VERSION, attemptOrdinal: a.attemptOrdinal, inningsIndex: a.inningsIndex, onField: a.onField, outcome, evidence,
    final: outcome === "OVERTURNED" ? (a.onField === "OUT" ? "NOT_OUT" : "OUT") : a.onField, reviewsLeft: a.reviewsLeft - Number(outcome === "STRUCK_DOWN") };
}
/** V5's own order after a ball: the delivery, its record, the end of the over, the moment, the end of the innings and of the match. */
function writeBall(s: T20SessionV6, commandId: string, b: Bowled, resolution: DeliveryResolution): void {
  const event = scoreDelivery(b.context, resolution);
  emit(s, commandId, { type: "DELIVERY_RECORDED", event, attemptOrdinal: s.core.globalAttemptOrdinal, traceHash: b.traceHash });
  emit(s, commandId, b.ball.record(event) as unknown as Payload, T20_BALL_EVENT_TYPE);
  const l = inningsOf(s);
  if (event.legalBall && l.innings.legalBalls % 6 === 0) {
    emit(s, commandId, { type: "OVER_COMPLETED", bowlerId: event.bowlerId });
    const moment = t20MomentDue(under(s));
    if (moment) emit(s, commandId, moment);
  }
  if (!l.innings.complete) return;
  emit(s, commandId, { type: "INNINGS_COMPLETED", inningsIndex: s.core.activeInningsIndex });
  if (s.core.activeInningsIndex === 1) emit(s, commandId, { type: "MATCH_COMPLETED", result: s.core.result });
  else emit(s, commandId, { type: "INNINGS_STARTED", inningsIndex: 1, battingTeamId: l.innings.bowlingTeamId });
}
function decide(s: T20SessionV6, commandId: string, b: Bowled, a: T20AppealEvent, review: boolean): void {
  const decided = reviewEvent(a, b.appeal!.evidence, review);
  emit(s, commandId, decided);
  writeBall(s, commandId, b, decidedResolution(b.resolution, b.context, a.kind, a.onField, decided.final));
}
function advance(s: T20SessionV6, commandId: string, scope: "DELIVERY" | "OVER"): void {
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
export function executeT20ReviewCommand(input: T20SessionV6, raw: unknown): { session: T20SessionV6; receipt: T20CommandReceipt } {
  const command = T20CommandV6Schema.parse(raw), id = command.commandId, existing = input.receipts[id];
  if (existing) return { session: input, receipt: existing };
  assert(command.expectedRevision === input.revision, "STALE_REVISION");
  const waiting = input.core.reviews.pending;
  assert(waiting === null || command.kind === "REVIEW_DECISION", "REVIEW_PENDING");
  const s: T20SessionV6 = { ...input, core: structuredClone(input.core), events: [...input.events], receipts: { ...input.receipts }, commands: [...input.commands] };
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
    // Every other command is V5's, with V5's own checks.
    const played = executeT20Command(under(input), command satisfies T20Command).session;
    for (const e of played.events.slice(input.events.length)) emit(s, id, e.payload as Payload, e.type);
  }
  s.revision = input.revision + 1;
  const receipt = T20CommandReceiptSchema.parse({ commandId: id, committedRevision: s.revision, fromSequence: input.events.length + 1, toSequence: s.events.length, lastEventHash: s.lastEventHash });
  s.receipts[id] = receipt;
  s.commands.push(command);
  return { session: s, receipt };
}

export function t20ReviewEventChainManifest(s: T20SessionV6) {
  return T20EventChainManifestSchema.parse({ version: T20_EVENT_CHAIN_VERSION, genesisHash: s.genesisHash, finalEventHash: s.lastEventHash, finalStateHash: hash(s.core), eventCount: s.events.length, executionManifestHash: hash(s.executionManifest) });
}
/** Checks every event and every rule without a random number. */
export function replayT20ReviewEvents(setup: FrozenT20SetupV6, events: readonly T20MatchEvent[], manifest?: unknown): T20SessionV6 {
  const s = createT20ReviewSession(setup);
  for (const [index, raw] of events.entries()) {
    const e = T20MatchEventSchema.parse(raw), payload = e.payload as Payload;
    assert(e.sequence === index + 1 && e.previousHash === s.lastEventHash, "REPLAY_CHAIN_GAP");
    assert(e.eventHash === hash([T20_EVENT_CHAIN_VERSION, e.sequence, e.commandId, e.type, e.payload, e.previousHash, e.stateHash]), "REPLAY_EVENT_HASH");
    reduceEvent(s, e.type, payload);
    assert(e.stateHash === hash(s.core), "REPLAY_STATE_HASH");
    s.events.push(e); s.lastEventHash = e.eventHash;
  }
  if (manifest) assert(canonicalJson(T20EventChainManifestSchema.parse(manifest)) === canonicalJson(t20ReviewEventChainManifest(s)), "REPLAY_MANIFEST_MISMATCH");
  return s;
}
/** Opens a saved match, one that waits for an answer among them: its commands are played again and must give every stored byte. */
export function rehydrateT20ReviewSession(raw: unknown, worldBytes: Readonly<Uint8Array>, manifestInput: unknown): T20SessionV6 {
  const stored = raw as Partial<T20SessionV6> | null, had = stored?.setup;
  assert(stored && typeof stored === "object" && !Array.isArray(stored) && had && had.setupVersion === T20_SETUP_V6_VERSION, "SAVE_SETUP");
  assert(Array.isArray(had.teams) && had.teams.length === 2, "SAVE_TEAMS");
  assert(Array.isArray(stored.commands), "SAVE_COMMANDS");
  const { versions: v } = had;
  const setup = validateT20ReviewMatchSetup({
    setupVersion: T20_SETUP_V6_VERSION, moment: had.moment, umpires: had.umpires,
    setup: { schemaVersion: "1.0.0", gameId: had.gameId, matchId: had.matchId, format: "T20", worldPackId: FROZEN_WORLD_PINS.worldPackId, rulesId: v.rules, modelId: v.model, randomId: v.random, seed: had.seed,
      teamIds: had.teams.map((t) => t.teamId), groundId: had.ground.groundId, capabilities: { limitedOversRain: false, superOver: false, injuries: false, prediction: false } },
    worldFileSha256: FROZEN_WORLD_PINS.worldFileSha256, worldCanonicalSha256: v.worldHash, rulesHash: v.rulesHash, modelHash: v.modelHash, stagePackHash: had.stagePackHash,
    selectedTeams: had.teams.map((t) => ({ teamId: t.teamId, playerIds: [...t.playerIds], captainId: t.captainId, keeperId: t.keeperId })),
  }, worldBytes, manifestInput);
  let s = createT20ReviewSession(setup);
  for (const command of stored.commands) s = executeT20ReviewCommand(s, command).session;
  for (const key of ["setup", "executionManifest", "revision", "events", "core", "receipts", "genesisHash", "lastEventHash"] as const) assert(stored[key] !== undefined && hash(s[key]) === hash(stored[key]), `SAVE_${key.toUpperCase()}`);
  return s;
}

/** What a computer club is told when it has to choose: public facts, and no name to look anything up by. Null when nobody is being asked. */
export function t20ReviewNoteFor(s: T20SessionV6): T20ReviewNote | null {
  const a = s.core.reviews.pending;
  if (!a) return null;
  const i = inningsOf(s).innings;
  let came = 0, place = 0;
  for (const e of s.events) {
    if (e.type === "INNINGS_STARTED") came = 0;
    else if (e.type === "BATTER_SELECTED") { came += 1; if ((e.payload as { playerId: string }).playerId === a.strikerId) place = came; }
  }
  return T20ReviewNoteSchema.parse({
    version: T20_REVIEW_NOTE_VERSION, kind: a.kind, onField: a.onField, feeling: a.feeling, reviewsLeft: a.reviewsLeft, side: a.onField === "OUT" ? "BATTING" : "BOWLING", battingPlace: place,
    inningsIndex: a.inningsIndex, runs: i.runs, wickets: i.wickets, ballsLeft: t20BallLimit(s, i.index) - i.legalBalls, target: i.targetToWin, umpireForm: t20UmpireNow(s).form,
  });
}

/** One finished appeal as a page may have it. The evidence is there when somebody reviewed it, or when the decision was a clear mistake and the TV shows it. */
export type T20AppealSeen = Readonly<{ appeal: T20AppealEvent; review: Omit<T20ReviewEvent, "evidence"> & Readonly<{ evidence: T20ReviewEvidence | null }> }>;
/**
 * For the worker's side only: every finished appeal, cut down to what the page is told (ADR 053). A right decision, or an umpire's
 * call, that nobody reviewed comes without its evidence, so the page never holds it.
 */
export function t20AppealsSeen(s: Pick<T20SessionV6, "events">): T20AppealSeen[] {
  return s.events.flatMap((e, index) => {
    if (e.type !== REVIEW_EVENT_TYPE) return [];
    const review = e.payload as unknown as T20ReviewEvent, verdict = verdictOf(review.evidence), reviewed = review.outcome !== "NOT_REVIEWED" && review.outcome !== "NO_REVIEWS_LEFT";
    const told = reviewed || (verdict !== "UMPIRES_CALL" && verdict !== review.onField);
    return [{ appeal: s.events[index - 1]!.payload as unknown as T20AppealEvent, review: { ...review, evidence: told ? review.evidence : null } }];
  });
}
