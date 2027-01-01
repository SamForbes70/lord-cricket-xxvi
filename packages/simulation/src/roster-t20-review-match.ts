import {
  canonicalJson, RANDOM_VERSION, SCORING_ENGINE_VERSION, PROBABILITY_VERSION, T20_BALL_EVENT_TYPE, T20_CONDITIONS_V2_VERSION, T20_EVENT_CHAIN_VERSION, T20_MATCH_V5_VERSION,
  T20CommandReceiptSchema, T20EventChainManifestSchema, T20MatchEventSchema, T20MatchExecutionManifestV5Schema,
  type DeliveryRecorded, type DeliveryResolution, type MatchMomentSetup, type ScoringContext, type StagedRosterPack, type StartingTiredness, type T20Command, type T20CommandReceipt, type T20MatchEvent,
} from "@lcxxvi/contracts";
import { ROSTER_T20_MATCH_V4_VERSION, ROSTER_T20_SETUP_V4_VERSION, RosterT20ExecutionManifestV4Schema, RosterT20MatchRequestV4Schema, type RosterT20ExecutionManifestV4, type RosterT20MatchRequestV4 } from "@lcxxvi/contracts/roster-t20-review";
import {
  APPEAL_EVENT_TYPE, REVIEW_EVENT_TYPE, REVIEWS_AN_INNINGS, T20_REVIEW_POLICY_VERSION, T20_REVIEW_RECORD_VERSION, T20AppealEventSchema, T20CommandV6Schema, T20ReviewEventSchema, verdictOf,
  type MatchUmpiresSetup, type T20AppealEvent, type T20ReviewEvent, type T20ReviewEvidence, type T20ReviewNote,
} from "@lcxxvi/contracts/t20-review";
import { consequenceOf } from "@lcxxvi/data/moments";
import { matchUmpiresFor } from "@lcxxvi/data/umpires";
import { scoreDelivery } from "@lcxxvi/domain";
import { createStateHasher } from "./determinism.js";
import { generateDelivery } from "./generator.js";
import { MODEL_REGISTRY } from "./model-registry.js";
import { prepareRosterMatch } from "./roster-import.js";
import type { RosterT20Setup } from "./roster-t20-match.js";
import type { BowledT20Ball } from "./t20-bowling.js";
import { executeT20Command, reduceT20Event, t20ConditionsV2Hash, t20GeneratorRequest, t20MomentDue, type T20Session } from "./t20-match.js";
import { decidedResolution, drawT20Appeal, type T20Appeal } from "./t20-review-appeal.js";
import { T20_REVIEW_POLICY_HASH, t20AppealsSeen, t20ReviewNoteFor, t20UmpireNow, type T20AppealSeen, type T20CoreV6, type T20SessionV6 } from "./t20-review-match.js";
import type { FrozenT20SetupV5 } from "./world-setup.js";

/**
 * LC_T20_MATCH_ROSTER_V4 (ADR 054): LC_T20_MATCH_V6's match for a roster pack, which is what careers play. On an entry of its
 * own (`@lcxxvi/simulation/roster-t20-review`). No other file of this package changed for it.
 *
 * Every rule but the umpire's is V5's: this file hands V5's reducer the match as V5 would see it, as V6 does. V6 keeps its own
 * review steps private and is a released engine, so the steps are written out again here and not shared by editing V6.
 * `tests/unit/roster-t20-review.test.ts` plays the same matches on both and compares every event, so the two cannot drift apart.
 */
const hasher = createStateHasher(), hash = (v: unknown) => hasher.hash(v);
function assert(v: unknown, code: string): asserts v { if (!v) throw new Error(`LC_ROSTER_T20_${code}`); }
/** Both have the same numbers. Each has the named speeds of one world, and the career says which, because a roster pack does not name the world it came from. */
const modelFor = (modelId: RosterT20MatchRequestV4["modelId"]) => MODEL_REGISTRY[modelId];

export type RosterT20SetupV4 = Omit<RosterT20Setup, "setupVersion"> & Readonly<{ setupVersion: typeof ROSTER_T20_SETUP_V4_VERSION; moment: Readonly<MatchMomentSetup>; startingTiredness: StartingTiredness; umpires: Readonly<MatchUmpiresSetup> }>;
export type RosterT20SessionV4 = Omit<T20SessionV6, "setup" | "executionManifest"> & { setup: RosterT20SetupV4; executionManifest: RosterT20ExecutionManifestV4 };
type Payload = { type: string; [key: string]: unknown };

/** The match as V5 sees it, under each set-up this program made. A set-up that is not here was not made by it. */
const UNDER = new WeakMap<RosterT20SetupV4, Pick<T20Session, "setup" | "executionManifest">>();
/** What each session was when this program made it, so that one changed by hand is not played on. V2 and V3 keep the same guard. */
const MADE = new WeakMap<RosterT20SessionV4, string>();
const freeze = <T>(v: T): T => { if (v && typeof v === "object") { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const digest = (s: RosterT20SessionV4): string => hash([hash(s.executionManifest), s.setup.setupVersion, s.setup.rosterPackHash, s.revision, s.genesisHash, s.lastEventHash, s.events.length, s.events[0]?.eventHash ?? null, s.events.at(-1)?.eventHash ?? null, s.commands.length, s.core]);
const made = (s: RosterT20SessionV4): RosterT20SessionV4 => { MADE.set(s, digest(s)); return s; };

/** The entry's own rules. Whether it is this career's moment for this match is the career's to check. */
function checkedMoment(given: MatchMomentSetup): MatchMomentSetup {
  const p = given.planned;
  assert(given.exempt !== "GUIDED_FIRST_MATCH" && (given.exempt === null || p === null), "MOMENT_EXEMPTION");
  assert(p === null || (p.innings < 2 && p.over < 20 && canonicalJson(p.consequence) === canonicalJson(consequenceOf(p.id, "T20"))), "MOMENT_NOT_IN_THE_TABLE");
  return given;
}
/** Owner item 407. Every player named is in one of the elevens. Whether it is what the career's results give is the career's to check. */
function checkedTiredness(given: StartingTiredness, teams: RosterT20SetupV4["teams"]): StartingTiredness {
  const playing = new Set(teams.flatMap((t) => t.playerIds));
  assert(Object.keys(given).every((id) => playing.has(id)), "TIRED_PLAYER_NOT_PLAYING");
  return Object.fromEntries(Object.entries(given).sort(([a], [b]) => (a < b ? -1 : 1)));
}
/**
 * A name without a birth date goes by the player's id alone (calibrated-t20-05). An imported or edited roster of that world can give
 * the id to a spin bowler, who would then bowl at 150 km/h, so such a match is refused.
 */
function checkedSpeeds(teams: RosterT20SetupV4["teams"], { bowlingPack }: ReturnType<typeof modelFor>): void {
  for (const { playerId } of bowlingPack!.speeds.named.filter((n) => n.birthDate === undefined)) {
    const style = teams.flatMap((t) => t.xi).find((p) => p.playerId === playerId)?.bowlingStyle;
    assert(style === undefined || style === null || style === "FAST", `NAMED_SPEED_IS_ANOTHER_PLAYERS:${playerId}`);
  }
}

export function createRosterT20ReviewSession(pack: StagedRosterPack, raw: unknown): RosterT20SessionV4 {
  const { setupVersion, modelId, moment, startingTiredness, ...request } = RosterT20MatchRequestV4Schema.parse(raw), prepared = prepareRosterMatch(pack, request);
  const { rulesId, rulesHash, worldHash, stagePackHash } = prepared, model = modelFor(modelId), { modelHash } = model;
  const shared = {
    gameId: prepared.gameId, matchId: prepared.matchId, seed: prepared.seed, format: "T20" as const, teams: prepared.teams as unknown as RosterT20SetupV4["teams"], ground: prepared.ground,
    versions: { schema: "1.0.0" as const, engine: setupVersion, random: RANDOM_VERSION, rules: rulesId, rulesHash, model: modelId, modelHash, worldHash },
    stagePackHash, modelStatus: "SYNTHETIC_ALPHA" as const, worldSeed: pack.sourceHash, fixtureOnly: true as const, moment: checkedMoment(moment),
  };
  checkedSpeeds(shared.teams, model);
  const setup = freeze<RosterT20SetupV4>({ setupVersion, ...shared, rosterPackHash: prepared.rosterPackHash, startingTiredness: checkedTiredness(startingTiredness, shared.teams), umpires: matchUmpiresFor(prepared.matchId) });
  const setupHash = hash(setup), manifest = {
    eventChain: T20_EVENT_CHAIN_VERSION, conditionPolicy: T20_CONDITIONS_V2_VERSION, conditionPolicyHash: t20ConditionsV2Hash(model.bowlingPack!), setupHash, worldHash, rulesHash, modelHash, stagePackHash,
    randomVersion: RANDOM_VERSION, scoringVersion: SCORING_ENGINE_VERSION, probabilityVersion: PROBABILITY_VERSION,
  };
  // Never saved, and never a V5 match: V5 refuses to make a session from it, because its players are not the published world's.
  UNDER.set(setup, { setup: freeze<FrozenT20SetupV5>({ setupVersion: "LC_T20_SETUP_V5", ...shared }), executionManifest: T20MatchExecutionManifestV5Schema.parse({ engine: T20_MATCH_V5_VERSION, ...manifest }) });
  const executionManifest = RosterT20ExecutionManifestV4Schema.parse({ engine: ROSTER_T20_MATCH_V4_VERSION, ...manifest, reviewPolicy: T20_REVIEW_POLICY_VERSION, reviewPolicyHash: T20_REVIEW_POLICY_HASH });
  const core: T20CoreV6 = {
    phase: "SETUP", setupHash, tossWinnerId: null, tossCallerId: null, battingFirstId: null, activeInningsIndex: 0, innings: [], globalAttemptOrdinal: 0, result: null, fieldSlots: [], bowlingPlan: null, battingPlans: {},
    pitch: structuredClone(setup.ground.pitchPrior), fatigueBp: Object.fromEntries(setup.teams.flatMap((t) => t.playerIds).map((id) => [id, setup.startingTiredness[id] ?? 0])), moment: null, reviews: { reviewsLeft: fullReviews(setup), pending: null },
  };
  const genesisHash = hash([T20_EVENT_CHAIN_VERSION, setupHash, hash(executionManifest)]);
  return made({ setup, executionManifest, core, revision: 0, events: [], receipts: {}, commands: [], genesisHash, lastEventHash: genesisHash });
}
const fullReviews = (setup: Pick<RosterT20SetupV4, "teams">) => Object.fromEntries(setup.teams.map((t) => [t.teamId, REVIEWS_AN_INNINGS]));

/** This match as V5's reducer sees it. It shares the state and the events. */
function under(s: RosterT20SessionV4): T20Session {
  const v5 = UNDER.get(s.setup);
  assert(v5, "SESSION_UNVERIFIED");
  return { ...(s as unknown as T20Session), ...v5 };
}
/** For what reads a V5 session: the tactical captain, the scorecard, the career's digest. Without the appeals and reviews, so no answer can be read in them. */
export const rosterT20ReviewMatchAsV5 = (s: RosterT20SessionV4): Readonly<T20Session> => ({ ...under(s), events: s.events.filter((e) => e.type !== APPEAL_EVENT_TYPE && e.type !== REVIEW_EVENT_TYPE) });
/** V6's readers use only the state, the events and the umpires, which are the same here. */
const asV6 = (s: RosterT20SessionV4) => s as unknown as T20SessionV6;
/** What a computer club is told when it has to choose, or null. V6's note. */
export const rosterT20ReviewNoteFor = (s: RosterT20SessionV4): T20ReviewNote | null => t20ReviewNoteFor(asV6(s));
/** For the worker's side only: the finished appeals as the page may have them. V6's rule. */
export const rosterT20AppealsSeen = (s: RosterT20SessionV4): T20AppealSeen[] => t20AppealsSeen(asV6(s));
const inningsOf = (s: RosterT20SessionV4) => { const l = s.core.innings[s.core.activeInningsIndex]; assert(l, "NO_ACTIVE_INNINGS"); return l; };

function deliveryFits(review: T20ReviewEvent, d: DeliveryRecorded, kind: T20AppealEvent["kind"]): boolean {
  if (d.legality !== "LEGAL") return false;
  if (review.final === "OUT") return d.dismissal?.kind === (kind === "LBW" ? "LBW" : "CAUGHT");
  if (d.dismissal && (d.dismissal.kind !== "RUN_OUT" || review.onField === "OUT")) return false;
  return review.onField === "NOT_OUT" || d.batRuns + d.extras.byes + d.extras.legByes === 0;
}
/** Replay uses this and never the generator or a random number. */
function reduceEvent(s: RosterT20SessionV4, kind: string, payload: Payload): void {
  const c = s.core, last = s.events.at(-1), waiting = c.reviews.pending;
  assert((waiting !== null) === (kind === REVIEW_EVENT_TYPE) && (last?.type !== REVIEW_EVENT_TYPE || kind === "DELIVERY_RECORDED"), "REVIEW_ORDER");
  if (kind === APPEAL_EVENT_TYPE) {
    const a = T20AppealEventSchema.parse(payload), i = inningsOf(s).innings, striker = i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId;
    assert(c.phase === "READY" && last?.type !== "DELIVERY_RECORDED" && a.attemptOrdinal === c.globalAttemptOrdinal && a.inningsIndex === i.index && a.legalBallsBefore === i.legalBalls && !i.freeHitPending &&
      a.strikerId === striker && a.bowlerId === i.bowlerId && a.umpire === t20UmpireNow(asV6(s)).id && a.reviewTeamId === (a.onField === "OUT" ? i.battingTeamId : i.bowlingTeamId) &&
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
  // Owner item 407: a rest gives back what this match took, never the work of the days before.
  for (const [id, tired] of Object.entries(s.setup.startingTiredness)) if (c.fatigueBp[id]! < tired) c.fatigueBp[id] = tired;
  if (kind === "INNINGS_STARTED") c.reviews = { reviewsLeft: fullReviews(s.setup), pending: null };
}
function emit(s: RosterT20SessionV4, commandId: string, payload: Payload, type: string = payload.type): void {
  reduceEvent(s, type, payload);
  const sequence = s.events.length + 1, previousHash = s.lastEventHash, stateHash = hash(s.core), eventHash = hash([T20_EVENT_CHAIN_VERSION, sequence, commandId, type, payload, previousHash, stateHash]);
  s.events.push(T20MatchEventSchema.parse({ version: T20_EVENT_CHAIN_VERSION, sequence, commandId, type, payload, previousHash, stateHash, eventHash }));
  s.lastEventHash = eventHash;
}

type Bowled = Readonly<{ context: ScoringContext; resolution: DeliveryResolution; traceHash: string; ball: BowledT20Ball; appeal: T20Appeal | null }>;
/** The same state always gives the same ball, decision and answer, so nothing has to be kept while a match waits. */
function bowl(s: RosterT20SessionV4): Bowled {
  const { req, context, ball } = t20GeneratorRequest(under(s));
  assert(ball, "MODEL_NOT_GAMEPLAY");
  const { resolution, trace } = generateDelivery(req), contact = trace.find((t) => t.stageName === "contact")?.selectedCategoryId ?? null;
  const appeal = drawT20Appeal({ seed: s.setup.seed, matchId: s.setup.matchId, attemptOrdinal: s.core.globalAttemptOrdinal, context, resolution, contact, bowled: ball.record(scoreDelivery(context, resolution)).bowled, umpire: t20UmpireNow(asV6(s)) });
  return { context, resolution, traceHash: hash(trace), ball, appeal };
}
function writeAppeal(s: RosterT20SessionV4, commandId: string, { onField, kind, feeling }: T20Appeal, c: ScoringContext): T20AppealEvent {
  const reviewTeamId = onField === "OUT" ? c.battingTeamId : c.bowlingTeamId;
  const appeal: T20AppealEvent = { type: APPEAL_EVENT_TYPE, version: T20_REVIEW_RECORD_VERSION, attemptOrdinal: s.core.globalAttemptOrdinal, inningsIndex: s.core.activeInningsIndex as 0 | 1, legalBallsBefore: c.legalBalls,
    kind, strikerId: c.strikerId, bowlerId: c.bowlerId, umpire: t20UmpireNow(asV6(s)).id, onField, reviewTeamId, reviewsLeft: s.core.reviews.reviewsLeft[reviewTeamId]!, feeling };
  emit(s, commandId, appeal);
  return appeal;
}
function reviewEvent(a: T20AppealEvent, evidence: T20ReviewEvidence, review: boolean): T20ReviewEvent {
  const verdict = verdictOf(evidence), outcome = a.reviewsLeft === 0 ? "NO_REVIEWS_LEFT" : !review ? "NOT_REVIEWED" : verdict === "UMPIRES_CALL" ? "UMPIRES_CALL" : verdict === a.onField ? "STRUCK_DOWN" : "OVERTURNED";
  return { type: REVIEW_EVENT_TYPE, version: T20_REVIEW_RECORD_VERSION, attemptOrdinal: a.attemptOrdinal, inningsIndex: a.inningsIndex, onField: a.onField, outcome, evidence,
    final: outcome === "OVERTURNED" ? (a.onField === "OUT" ? "NOT_OUT" : "OUT") : a.onField, reviewsLeft: a.reviewsLeft - Number(outcome === "STRUCK_DOWN") };
}
function writeBall(s: RosterT20SessionV4, commandId: string, b: Bowled, resolution: DeliveryResolution): void {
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
function decide(s: RosterT20SessionV4, commandId: string, b: Bowled, a: T20AppealEvent, review: boolean): void {
  const decided = reviewEvent(a, b.appeal!.evidence, review);
  emit(s, commandId, decided);
  writeBall(s, commandId, b, decidedResolution(b.resolution, b.context, a.kind, a.onField, decided.final));
}
function advance(s: RosterT20SessionV4, commandId: string, scope: "DELIVERY" | "OVER"): void {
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
export function executeRosterT20ReviewCommand(input: RosterT20SessionV4, raw: unknown): { session: RosterT20SessionV4; receipt: T20CommandReceipt } {
  assert(MADE.has(input), "SESSION_UNVERIFIED");
  assert(MADE.get(input) === digest(input), "SESSION_TAMPERED");
  const command = T20CommandV6Schema.parse(raw), id = command.commandId, existing = input.receipts[id];
  if (existing) return { session: input, receipt: existing };
  assert(command.expectedRevision === input.revision, "STALE_REVISION");
  const waiting = input.core.reviews.pending;
  assert(waiting === null || command.kind === "REVIEW_DECISION", "REVIEW_PENDING");
  const s: RosterT20SessionV4 = { ...input, core: structuredClone(input.core), events: [...input.events], receipts: { ...input.receipts }, commands: [...input.commands] };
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
  return { session: made(s), receipt };
}

export const rosterT20ReviewEventChainManifest = (s: RosterT20SessionV4) =>
  T20EventChainManifestSchema.parse({ version: T20_EVENT_CHAIN_VERSION, genesisHash: s.genesisHash, finalEventHash: s.lastEventHash, finalStateHash: hash(s.core), eventCount: s.events.length, executionManifestHash: hash(s.executionManifest) });

/** The request a stored set-up came from. Its umpires are worked out again, and the whole set-up is compared. */
function requestOf(raw: unknown): Record<string, unknown> {
  const setup = raw as Partial<RosterT20SetupV4> | null | undefined;
  assert(setup && typeof setup === "object" && setup.setupVersion === ROSTER_T20_SETUP_V4_VERSION && Array.isArray(setup.teams) && setup.teams.length === 2, "SAVE_SETUP");
  const { setupVersion, gameId, matchId, seed, moment, startingTiredness } = setup;
  return { setupVersion, modelId: setup.versions?.model, gameId, matchId, seed, format: "T20", moment, startingTiredness, selection: { groundId: setup.ground?.groundId, teams: setup.teams.map(({ teamId, playerIds, captainId, keeperId }) => ({ teamId, playerIds: [...playerIds], captainId, keeperId })) } };
}
function remade(setup: unknown, pack: StagedRosterPack): RosterT20SessionV4 {
  const s = createRosterT20ReviewSession(pack, requestOf(setup));
  assert(canonicalJson(s.setup) === canonicalJson(setup), "SAVE_SETUP_MISMATCH");
  return s;
}
/** Checks every event and every rule without a random number. */
export function replayRosterT20ReviewEvents(setup: RosterT20SetupV4, pack: StagedRosterPack, events: readonly T20MatchEvent[], manifest?: unknown): RosterT20SessionV4 {
  const s = remade(setup, pack);
  for (const [index, raw] of events.entries()) {
    const e = T20MatchEventSchema.parse(raw);
    assert(e.sequence === index + 1 && e.previousHash === s.lastEventHash, "REPLAY_CHAIN_GAP");
    assert(e.eventHash === hash([T20_EVENT_CHAIN_VERSION, e.sequence, e.commandId, e.type, e.payload, e.previousHash, e.stateHash]), "REPLAY_EVENT_HASH");
    reduceEvent(s, e.type, e.payload as Payload);
    assert(e.stateHash === hash(s.core), "REPLAY_STATE_HASH");
    s.events.push(e); s.lastEventHash = e.eventHash;
  }
  if (manifest) assert(canonicalJson(T20EventChainManifestSchema.parse(manifest)) === canonicalJson(rosterT20ReviewEventChainManifest(s)), "REPLAY_MANIFEST_MISMATCH");
  return s;
}
/** Opens a saved match, one that waits for an answer among them: its commands are played again and must give every stored byte. */
export function rehydrateRosterT20ReviewSession(raw: unknown, pack: StagedRosterPack): RosterT20SessionV4 {
  assert(raw && typeof raw === "object" && !Array.isArray(raw), "SAVE_SHAPE");
  const stored = raw as Partial<RosterT20SessionV4>;
  let s = remade(stored.setup, pack);
  assert(Array.isArray(stored.commands), "SAVE_COMMANDS");
  for (const command of stored.commands) s = executeRosterT20ReviewCommand(s, command).session;
  for (const key of ["executionManifest", "revision", "events", "core", "receipts", "genesisHash", "lastEventHash"] as const) assert(stored[key] !== undefined && hash(s[key]) === hash(stored[key]), `SAVE_${key.toUpperCase()}`);
  return s;
}
