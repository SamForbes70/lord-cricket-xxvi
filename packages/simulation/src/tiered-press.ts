import {
  TIERED_PRESS_DRAW_VERSION, TIERED_PRESS_OFFICER_VERSION, TIERED_PRESS_RECORD_VERSION, TieredPressRecordV1CoreSchema, TieredPressRecordV1Schema, tierFixturePlayed,
  type InternationalCallUpEntry, type AnyInternationalT20Calendar, type T20TierMatchCompletion, type TieredSeasonCompletion, type TierSeasonSchedule,
  type TieredBond, type TieredClubCaptain, type TieredMoraleReasonV3, type TieredPressConference, type TieredPressRecordV1, type TieredPressTopic,
} from "@lcxxvi/contracts/tiered";
import type { ManualUnavailability } from "@lcxxvi/contracts";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import { unavailablePlayerIds } from "./tiered-call-ups.js";
import { tierTable } from "./tiered-tables.js";
import { TIERED_MIDDLE_TRAITS, TRAIT_AMBITION, TRAIT_LEADERSHIP, TRAIT_LOYALTY, TRAIT_SOCIABILITY, TRAIT_TEMPERAMENT, traitLevel } from "./tiered-traits.js";

/**
 * Plan step 8, stage 8C (docs/pavilion/step8/STAGE8C_PRESS_DESIGN.md; owner items 125, 172, 173 and 177 to 181): press
 * conferences in the three-tier career, played by `LC_TIERED_MORALE_RULES_V3`. Pure and deterministic: every draw is a
 * seeded, versioned hash (`LC_TIERED_PRESS_V1`), never a random stream.
 *
 * After each tier match every club holds a conference: one or two questions with three answers (A, B, C). The topics
 * come from public facts only (the fixture, the table after the day, the club's results and the public scorecards).
 * Computer clubs answer by `LC_TIERED_PRESS_OFFICER_V1` (the rule lives in `packages/ai` and is passed in, since the
 * simulation does not import that package); the managed club's answers come from the season's press record, or from
 * the same rule as its assistant. An answer acts only through morale, as events on the match day (design section 3).
 *
 * The order on a match day (design 3.3): (1) every club match with its result, playing time and drift; (2) the managed
 * club's promise from its previous conference, judged by the eleven just played; (3) each club's conference events, by
 * team id, question by question. Press events take no drift of their own.
 */

/** The numbers of design sections 3.2 and 3.3 (item 173, Q3 and Q4), in one place. */
export const TIERED_PRESS_RULES_V1 = {
  praised: 3, criticised: -3, backed: 2, wordBroken: -4, chance: 1, rivalPraised: -1, modestAmbitious: -2, modestContent: 1,
  teamPraised: 1, teamCriticised: -1, targetSet: 1, captainDoubted: -1, targetMissed: -2,
  /** Season caps: a player's Player-group total within -6 and +6, the Squad group's within -3 and +3. */
  playerCap: 6, squadCap: 3,
  /** Trait scales in tenths at level 0, 1, 2. */
  ambitionTenths: [5, 10, 15], temperamentTenths: [15, 10, 5], loyaltyTenths: [5, 10, 15],
  /** Topic conditions (design 3.1). */
  formSpan: 3, slumpMaxForm: 15, slumpMinPicked: 2, formMinForm: 90, starMinForm: 40, misfireMaxRuns: 2, misfireMinConceded: 36,
  captainMinLosses: 2, targetWithinPoints: 4, runInFirstRound: 9, runInLastRound: 13, lastRound: 14, wicketForm: 20,
} as const;
const P = TIERED_PRESS_RULES_V1;

/** The answer a computer club or the assistant gives (`packages/ai` `adviseTieredPressV1`). */
export type TieredPressOfficerAnswer = "A" | "B" | "C";
/** Structurally the `TieredPressPublicViewV1` of `packages/ai`: public facts only. */
export type TieredPressPublicView = Readonly<{
  topic: TieredPressTopic; roundNumber: number; tierNumber: 1 | 2 | 3; clubPlace: number; lastResults: readonly ("W" | "L" | "N")[];
  matchResult: "W" | "L" | "N"; inTargetPlaces: boolean | null; draw: number;
}>;
export type TieredPressOfficer = (view: TieredPressPublicView) => TieredPressOfficerAnswer;

export type TieredPressTarget = "TITLE" | "PROMOTION" | "SURVIVAL";
/** A question as the topic step gives it. */
export type TieredPressQuestion = Readonly<{
  slot: 1 | 2; topic: TieredPressTopic; subjectId: string | null; target: TieredPressTarget | null; wording: 0 | 1; view: TieredPressPublicView;
}>;
/** A conference before it is answered: the club, the fixture and its questions. */
export type TieredPressConferenceQuestions = Readonly<{
  fixtureId: string; date: string; teamId: string; opponentId: string; tierNumber: 1 | 2 | 3; roundNumber: number; result: "W" | "L" | "N";
  questions: readonly TieredPressQuestion[];
}>;
/** One morale line a conference produced: the player (or null for the squad line), the code and the points. */
export type TieredPressLine = Readonly<{ playerId: string | null; reason: TieredMoraleReasonV3; points: number }>;
/** An answered conference as the season log keeps it. */
export type TieredPressLogEntry = TieredPressConferenceQuestions & Readonly<{
  answers: readonly number[]; source: "USER" | "ASSISTANT" | "COMPUTER"; lines: readonly TieredPressLine[];
}>;
/** The managed club's answers to a conference, with who gave them, or null while it is open. */
export type TieredPressManagedAnswers = Readonly<{ answers: readonly number[]; source: "USER" | "ASSISTANT" }> | null;

/** What a season needs to hold its conferences. Created afresh for each pass over a season (play or replay). */
export type TieredPressSeasonSetup = Readonly<{
  baseSeed: string;
  seasonNumber: number;
  managedTeamId: string | null;
  officer: TieredPressOfficer;
  /** The managed club's answers to a conference: the record's, the assistant's, or null to leave it open. */
  managedAnswers: (conference: TieredPressConferenceQuestions) => TieredPressManagedAnswers;
  /** Called once a resumed season has been replayed to its saved point (the record's checks). */
  afterResume?: () => void;
  /** Given the season's press once it is created (the caller reads its log, open conference and counts). */
  attach?: (season: TieredPressSeason) => void;
}>;

/** Promise counts and other season figures, for the soak and the page. */
export type TieredPressSeasonCounts = { promisesMade: number; promisesKept: number; promisesExcused: number; promisesBroken: number; targetsSet: number; targetsMissed: number; oneQuestion: number };

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const trunc = Math.trunc;

/** The press draw (design section 5): the first 8 hex digits of SHA-256 over the canonical parts. */
export function tieredPressDraw(baseSeed: string, seasonNumber: number, fixtureId: string, teamId: string, slot: number, kind: "TOPIC" | "WORDING" | "ANSWER"): number {
  return Number.parseInt(sha256Hex(canonicalStateBytes([TIERED_PRESS_DRAW_VERSION, baseSeed, seasonNumber, fixtureId, teamId, slot, kind])).slice(0, 8), 16);
}

/** A club's result in a tier match: W, L or N (a no result, a tie or, from stage 9B, a wash-out). */
export function tieredPressResultOf(completion: TieredSeasonCompletion, teamId: string): "W" | "L" | "N" {
  if (!tierFixturePlayed(completion)) return "N";
  const r = completion.scorecard.result;
  return r.kind === "WIN" ? (r.winnerTeamId === teamId ? "W" : "L") : "N";
}

const clubIn = (c: TieredSeasonCompletion, teamId: string) => c.homeTeamId === teamId || c.awayTeamId === teamId;

/** Each player's form score (runs + 20 per wicket) and matches picked over the club's given tier matches. */
function formOf(matches: readonly T20TierMatchCompletion[], teamId: string): Map<string, { form: number; picked: number; runs: number; conceded: number; wickets: number; out: boolean }> {
  const out = new Map<string, { form: number; picked: number; runs: number; conceded: number; wickets: number; out: boolean }>();
  const of = (id: string) => { let s = out.get(id); if (!s) out.set(id, (s = { form: 0, picked: 0, runs: 0, conceded: 0, wickets: 0, out: false })); return s; };
  for (const m of matches) {
    const sel = m.selectedTeams.find((t) => t.teamId === teamId);
    for (const id of sel?.playerIds ?? []) of(id).picked += 1;
    for (const inn of m.scorecard.innings) {
      if (inn.battingTeamId === teamId) for (const [id, line] of Object.entries(inn.batting)) { const s = of(id); s.form += line.runs; s.runs += line.runs; if (line.dismissed) s.out = true; }
      if (inn.bowlingTeamId === teamId) for (const [id, line] of Object.entries(inn.bowling)) { const s = of(id); s.form += P.wicketForm * line.wickets; s.conceded += line.runsConceded; s.wickets += line.wickets; }
    }
  }
  return out;
}

/** The target lines of a tier (design 3.1): tier 1 top place and sixth; tiers 2 and 3 second place; tier 2 sixth. */
function aimsOf(tierNumber: 1 | 2 | 3): readonly (readonly [TieredPressTarget, number])[] {
  return tierNumber === 1 ? [["TITLE", 1], ["SURVIVAL", 6]] : tierNumber === 2 ? [["PROMOTION", 2], ["SURVIVAL", 6]] : [["PROMOTION", 2]];
}

/**
 * The run-in target (item 181): the nearest target line within 4 points of the club in the table after the match, the
 * higher aim on a tie. The distance is the points between the club and the first club on the other side of the line.
 */
export function tieredPressRunInTarget(table: readonly Readonly<{ teamId: string; points: number }>[], teamId: string, tierNumber: 1 | 2 | 3): Readonly<{ target: TieredPressTarget; inside: boolean }> | null {
  const place = table.findIndex((r) => r.teamId === teamId);
  const pts = table[place]!.points;
  let best: { target: TieredPressTarget; inside: boolean; distance: number } | null = null;
  for (const [target, k] of aimsOf(tierNumber)) {
    const inside = place < k;
    const distance = inside ? pts - table[k]!.points : table[k - 1]!.points - pts;
    if (distance <= P.targetWithinPoints && (best === null || distance < best.distance)) best = { target, inside, distance };
  }
  return best ? { target: best.target, inside: best.inside } : null;
}

/** Whether a club met a target at the season's end (design 3.3). */
export function tieredPressTargetMet(target: TieredPressTarget, teamId: string, end: Readonly<{ championTeamId: string; movements: readonly Readonly<{ teamId: string; direction: string }>[] }>): boolean {
  if (target === "TITLE") return end.championTeamId === teamId;
  if (target === "PROMOTION") return end.movements.some((m) => m.teamId === teamId && m.direction === "PROMOTED");
  return !end.movements.some((m) => m.teamId === teamId && m.direction === "RELEGATED");
}

/** What the topic step reads of one club's tier match. */
export type TieredPressFacts = Readonly<{
  baseSeed: string; seasonNumber: number; tierNumber: 1 | 2 | 3; tierTeamIds: readonly string[];
  /** The tier's completions so far in play order, this day's included. */
  tierCompletions: readonly TieredSeasonCompletion[];
  completion: TieredSeasonCompletion;
  teamId: string;
  captainId: string | null;
  /** The club's players unavailable for its next tier match as known after the day (SLUMP only). */
  unavailableNext: ReadonlySet<string>;
}>;

/**
 * The topic step (design 3.1, items 177 to 179): the conference's questions from public facts. Slot 1 is the result
 * (none after a no result or a tie); slot 2 is TARGET in round 1, otherwise drawn with equal weights from the eligible
 * topics in the order TARGET (run-in), CAPTAIN, SLUMP, FORM, STAR, MISFIRE. No question at all gives null.
 *
 * Stage 9B (item 206, Q6): a wash-out is a no result. It shows as N in the last results, but it is left out of the form
 * span and neither breaks nor extends a losing streak, because no cricket was played.
 */
export function tieredPressConference(f: TieredPressFacts): TieredPressConferenceQuestions | null {
  const c = f.completion;
  const teamId = f.teamId;
  const round = c.roundNumber;
  const mine = f.tierCompletions.filter((x) => clubIn(x, teamId));
  const played = mine.filter(tierFixturePlayed);
  const results = mine.map((x) => tieredPressResultOf(x, teamId));
  const result = tieredPressResultOf(c, teamId);
  const table = tierTable(f.tierTeamIds, f.tierCompletions);
  const place = table.findIndex((r) => r.teamId === teamId) + 1;
  const lastResults = results.slice(-5);
  const view = (topic: TieredPressTopic, slot: number, inTargetPlaces: boolean | null): TieredPressPublicView => ({
    topic, roundNumber: round, tierNumber: f.tierNumber, clubPlace: place, lastResults, matchResult: result, inTargetPlaces,
    draw: tieredPressDraw(f.baseSeed, f.seasonNumber, c.fixtureId, teamId, slot, "ANSWER") % 100,
  });
  const wording = (slot: number) => (tieredPressDraw(f.baseSeed, f.seasonNumber, c.fixtureId, teamId, slot, "WORDING") % 2) as 0 | 1;
  const questions: TieredPressQuestion[] = [];
  if (result !== "N") questions.push({ slot: 1, topic: result === "W" ? "WIN" : "LOSS", subjectId: null, target: null, wording: wording(1), view: view(result === "W" ? "WIN" : "LOSS", 1, null) });
  type Pick = { topic: TieredPressTopic; subjectId: string | null; target: TieredPressTarget | null; inside: boolean | null };
  const eligible: Pick[] = [];
  if (round === 1) {
    const [target, k] = aimsOf(f.tierNumber)[0]!;
    eligible.push({ topic: "TARGET", subjectId: null, target, inside: place <= k });
  } else {
    if (round >= P.runInFirstRound && round <= P.runInLastRound) {
      const t = tieredPressRunInTarget(table, teamId, f.tierNumber);
      if (t) eligible.push({ topic: "TARGET", subjectId: null, target: t.target, inside: t.inside });
    }
    let losses = 0;
    for (let i = played.length - 1; i >= 0 && tieredPressResultOf(played[i]!, teamId) === "L"; i -= 1) losses += 1;
    if (losses >= P.captainMinLosses && f.captainId !== null) eligible.push({ topic: "CAPTAIN", subjectId: f.captainId, target: null, inside: null });
    const span = formOf(played.slice(-P.formSpan), teamId);
    if (round < P.lastRound) {
      const slump = [...span].filter(([id, s]) => s.picked >= P.slumpMinPicked && s.form <= P.slumpMaxForm && !f.unavailableNext.has(id))
        .sort((a, b) => a[1].form - b[1].form || b[1].picked - a[1].picked || compare(a[0], b[0]))[0];
      if (slump) eligible.push({ topic: "SLUMP", subjectId: slump[0], target: null, inside: null });
    }
    const form = [...span].filter(([, s]) => s.form >= P.formMinForm).sort((a, b) => b[1].form - a[1].form || compare(a[0], b[0]))[0];
    if (form) eligible.push({ topic: "FORM", subjectId: form[0], target: null, inside: null });
  }
  if (round !== 1 && tierFixturePlayed(c)) {
    const match = formOf([c], teamId);
    const star = [...match].filter(([, s]) => s.form >= P.starMinForm).sort((a, b) => b[1].form - a[1].form || compare(a[0], b[0]))[0];
    if (star) eligible.push({ topic: "STAR", subjectId: star[0], target: null, inside: null });
    if (result === "L") {
      const misfire = [...match].filter(([, s]) => (s.out && s.runs <= P.misfireMaxRuns) || (s.conceded >= P.misfireMinConceded && s.wickets === 0))
        .sort((a, b) => b[1].conceded - a[1].conceded || a[1].runs - b[1].runs || compare(a[0], b[0]))[0];
      if (misfire) eligible.push({ topic: "MISFIRE", subjectId: misfire[0], target: null, inside: null });
    }
  }
  if (eligible.length > 0) {
    const pick = eligible.length === 1 ? eligible[0]! : eligible[tieredPressDraw(f.baseSeed, f.seasonNumber, c.fixtureId, teamId, 2, "TOPIC") % eligible.length]!;
    questions.push({ slot: 2, topic: pick.topic, subjectId: pick.subjectId, target: pick.target, wording: wording(2), view: view(pick.topic, 2, pick.inside) });
  }
  if (questions.length === 0) return null;
  const opponentId = c.homeTeamId === teamId ? c.awayTeamId : c.homeTeamId;
  return { fixtureId: c.fixtureId, date: c.matchDayDate, teamId, opponentId, tierNumber: f.tierNumber, roundNumber: round, result, questions };
}

/** The computer clubs' (and the assistant's) answers to a conference, as answer indexes (0 A, 1 B, 2 C). */
export function tieredPressOfficerAnswers(officer: TieredPressOfficer, conference: TieredPressConferenceQuestions): number[] {
  return conference.questions.map((q) => "ABC".indexOf(officer(q.view)));
}

type Group = "PLAYER" | "SQUAD" | "NONE";
type RawEvent = readonly [playerId: string, points: number, reason: TieredMoraleReasonV3, group: Group];

/** Who an answer's events reach (design 3.2). */
export type TieredPressClub = Readonly<{
  squadIds: readonly string[]; elevenIds: ReadonlySet<string>; captainId: string | null; roleOf: (playerId: string) => string; rivalOf: (playerId: string) => string | null;
  traitsOf: (playerId: string) => string;
}>;

/** A player's points for an event after the trait scale (design 3.3). */
export function tieredPressScaled(traits: string, reason: TieredMoraleReasonV3, points: number): number {
  const tenths = reason === "PRESS_PRAISED" || reason === "PRESS_TARGET_MISSED" ? P.ambitionTenths[traitLevel(traits, TRAIT_AMBITION)]!
    : reason === "PRESS_CRITICISED" || reason === "PRESS_WORD_BROKEN" ? P.temperamentTenths[traitLevel(traits, TRAIT_TEMPERAMENT)]!
      : reason === "PRESS_BACKED" ? P.loyaltyTenths[traitLevel(traits, TRAIT_LOYALTY)]! : 10;
  return tenths === 10 ? points : trunc((points * tenths) / 10);
}

/** The events one answer gives (design 3.2), before the scales and caps, in player id order within each part. */
export function tieredPressAnswerEvents(q: Readonly<{ topic: TieredPressTopic; subjectId: string | null }>, answer: number, club: TieredPressClub): RawEvent[] {
  const out: RawEvent[] = [];
  const squad = [...club.squadIds].sort(compare);
  const team = (points: number, reason: TieredMoraleReasonV3) => { for (const id of squad) out.push([id, points, reason, "SQUAD"]); };
  const bench = () => { for (const id of squad) if (!club.elevenIds.has(id)) out.push([id, P.chance, "PRESS_CHANCE", "PLAYER"]); };
  const sameRoleBench = (subject: string) => {
    const role = club.roleOf(subject);
    for (const id of squad) if (id !== subject && !club.elevenIds.has(id) && club.roleOf(id) === role) out.push([id, P.chance, "PRESS_CHANCE", "PLAYER"]);
  };
  const s = q.subjectId;
  switch (q.topic) {
    case "WIN":
      if (answer === 0) team(P.teamPraised, "PRESS_TEAM_PRAISED");
      else if (answer === 2) bench();
      break;
    case "LOSS":
      if (answer === 0) team(P.teamPraised, "PRESS_TEAM_PRAISED");
      else if (answer === 1) {
        for (const id of squad) if (club.elevenIds.has(id)) out.push([id, P.teamCriticised, "PRESS_TEAM_CRITICISED", "SQUAD"]);
        bench();
      }
      break;
    case "TARGET":
      if (answer === 0) team(P.targetSet, "PRESS_TARGET_SET");
      else if (answer === 2) {
        for (const id of squad) {
          const a = traitLevel(club.traitsOf(id), TRAIT_AMBITION);
          if (a !== 1) out.push([id, a === 2 ? P.modestAmbitious : P.modestContent, "PRESS_MODEST_AIMS", "PLAYER"]);
        }
      }
      break;
    case "CAPTAIN":
      if (s === null) break;
      if (answer === 0) out.push([s, P.backed, "PRESS_BACKED", "PLAYER"]);
      else if (answer === 1) {
        out.push([s, P.criticised, "PRESS_CRITICISED", "PLAYER"]);
        if (traitLevel(club.traitsOf(s), TRAIT_LEADERSHIP) === 2) for (const id of squad) if (id !== s) out.push([id, P.captainDoubted, "PRESS_CAPTAIN_DOUBTED", "SQUAD"]);
        for (const id of squad) if (id !== s && traitLevel(club.traitsOf(id), TRAIT_LEADERSHIP) === 2) out.push([id, P.chance, "PRESS_CHANCE", "PLAYER"]);
      }
      break;
    case "SLUMP": case "MISFIRE":
      if (s === null) break;
      if (answer === 0) out.push([s, P.backed, "PRESS_BACKED", "PLAYER"]);
      else if (answer === 1) { out.push([s, P.criticised, "PRESS_CRITICISED", "PLAYER"]); sameRoleBench(s); }
      break;
    case "FORM": case "STAR":
      if (s === null) break;
      if (answer === 0) {
        out.push([s, P.praised, "PRESS_PRAISED", "PLAYER"]);
        const rival = club.rivalOf(s);
        if (rival !== null && club.squadIds.includes(rival)) out.push([rival, P.rivalPraised, "PRESS_RIVAL_PRAISED", "PLAYER"]);
      } else if (answer === 1) team(P.teamPraised, "PRESS_TEAM_PRAISED");
      break;
  }
  return out;
}

/** The book press events are added to (a morale tracker's book). */
export type TieredPressBook = Readonly<{ has: (playerId: string) => boolean; add: (playerId: string, points: number, reason: TieredMoraleReasonV3) => void }>;

/** What a season's press reads of the season: its schedules, calendar, squads, the opening's captains and bonds, traits. */
export type TieredPressSeasonWorld = Readonly<{
  schedules: readonly TierSeasonSchedule[];
  calendar: AnyInternationalT20Calendar;
  teams: readonly Readonly<{ teamId: string; squadIds: readonly string[] }>[];
  roleOf: (playerId: string) => string;
  captains: readonly TieredClubCaptain[];
  bonds: readonly TieredBond[];
  traits: ReadonlyMap<string, string>;
  manual: readonly ManualUnavailability[];
}>;

/** A season's press: caps, targets and the open promise, applied day by day to a morale book. */
export class TieredPressSeason {
  readonly log: TieredPressLogEntry[] = [];
  readonly counts: TieredPressSeasonCounts = { promisesMade: 0, promisesKept: 0, promisesExcused: 0, promisesBroken: 0, targetsSet: 0, targetsMissed: 0, oneQuestion: 0 };
  /** The managed club's conference left open (only the latest played one may be). */
  open: TieredPressConferenceQuestions | null = null;
  private readonly playerTotal = new Map<string, number>();
  private readonly squadTotal = new Map<string, number>();
  private readonly targets = new Map<string, TieredPressTarget>();
  private promise: { subjectId: string; fixtureId: string } | null = null;
  private readonly squadOf: Map<string, readonly string[]>;
  private readonly captainOf: Map<string, string>;
  private readonly rivalOf: Map<string, string>;
  constructor(readonly setup: TieredPressSeasonSetup, readonly world: TieredPressSeasonWorld) {
    this.squadOf = new Map(world.teams.map((t) => [t.teamId, t.squadIds]));
    this.captainOf = new Map(world.captains.map((c) => [c[0], c[1]]));
    this.rivalOf = new Map();
    for (const [a, b, kind] of world.bonds) if (kind === "RIVAL") { this.rivalOf.set(a, b); this.rivalOf.set(b, a); }
    setup.attach?.(this);
  }

  private traitsOf = (id: string) => this.world.traits.get(id) ?? TIERED_MIDDLE_TRAITS;

  /** Applies one event with its scale, the Private exemption and the season caps; returns the points given. */
  private apply(book: TieredPressBook, [id, points, reason, group]: RawEvent): number {
    if (!book.has(id)) return 0;
    const traits = this.traitsOf(id);
    if (group === "SQUAD" && traitLevel(traits, TRAIT_SOCIABILITY) === 0) return 0;
    let p = tieredPressScaled(traits, reason, points);
    if (group !== "NONE") {
      const totals = group === "PLAYER" ? this.playerTotal : this.squadTotal;
      const cap = group === "PLAYER" ? P.playerCap : P.squadCap;
      const t = totals.get(id) ?? 0;
      p = Math.max(-cap, Math.min(cap, t + p)) - t;
      totals.set(id, t + p);
    }
    if (p !== 0) book.add(id, p, reason);
    return p;
  }

  /** The managed club's players unavailable for its next tier match after `date`, as known before the day's naming. */
  private unavailableNext(teamId: string, date: string, knownEntries: readonly InternationalCallUpEntry[]): Set<string> {
    let next: string | null = null;
    for (const s of this.world.schedules) for (const f of s.fixtures) if ((f.homeTeamId === teamId || f.awayTeamId === teamId) && f.matchDayDate > date && (next === null || f.matchDayDate < next)) next = f.matchDayDate;
    return next === null ? new Set() : unavailablePlayerIds(next, this.world.manual, knownEntries);
  }

  /**
   * A day's press after its club matches: the managed club's promise, then each club's conference by team id. `tier`
   * is each tier's completions so far (this day's included); `entries` the call-ups named so far.
   */
  day(book: TieredPressBook, date: string, tier: readonly (readonly TieredSeasonCompletion[])[], entries: readonly InternationalCallUpEntry[]): void {
    const named = new Set(this.world.calendar.windows.filter((w) => w.namingDate < date).map((w) => w.windowIndex));
    const known = entries.filter((e) => named.has(e.windowIndex));
    const today: { teamId: string; tierIndex: number; completion: TieredSeasonCompletion }[] = [];
    tier.forEach((list, i) => { for (const c of list) if (c.matchDayDate === date) for (const teamId of [c.homeTeamId, c.awayTeamId]) today.push({ teamId, tierIndex: i, completion: c }); });
    if (today.length === 0) return;
    const managed = this.setup.managedTeamId;
    // (2) The promise: judged by the managed club's eleven in its next tier match; excused when that is washed out (9B).
    const mine = today.find((t) => t.teamId === managed);
    if (this.promise && mine) {
      const { subjectId } = this.promise;
      this.promise = null;
      const eleven = new Set(tierFixturePlayed(mine.completion) ? mine.completion.selectedTeams.find((s) => s.teamId === managed)!.playerIds : []);
      if (!tierFixturePlayed(mine.completion)) this.counts.promisesExcused += 1;
      else if (eleven.has(subjectId)) this.counts.promisesKept += 1;
      else if (unavailablePlayerIds(date, this.world.manual, entries).has(subjectId)) this.counts.promisesExcused += 1;
      else {
        this.counts.promisesBroken += 1;
        this.apply(book, [subjectId, P.wordBroken, "PRESS_WORD_BROKEN", "NONE"]);
      }
    }
    // (3) Each club's conference, by team id.
    for (const t of today.sort((a, b) => compare(a.teamId, b.teamId))) {
      const schedule = this.world.schedules[t.tierIndex]!;
      const conference = tieredPressConference({
        baseSeed: this.setup.baseSeed, seasonNumber: this.setup.seasonNumber, tierNumber: (t.tierIndex + 1) as 1 | 2 | 3, tierTeamIds: schedule.teamIds,
        tierCompletions: tier[t.tierIndex]!, completion: t.completion, teamId: t.teamId, captainId: this.captainOf.get(t.teamId) ?? null,
        unavailableNext: this.unavailableNext(t.teamId, date, known),
      });
      if (conference === null) continue;
      let answers: readonly number[];
      let source: TieredPressLogEntry["source"];
      if (t.teamId === managed) {
        if (this.open !== null) throw new Error("LC_TIERED_PRESS_ORDER");
        const given = this.setup.managedAnswers(conference);
        if (given === null) { this.open = conference; continue; }
        if (given.answers.length !== conference.questions.length || given.answers.some((a) => !Number.isInteger(a) || a < 0 || a > 2)) throw new Error("LC_TIERED_PRESS_ANSWER");
        answers = given.answers;
        source = given.source;
      } else {
        answers = tieredPressOfficerAnswers(this.setup.officer, conference);
        source = "COMPUTER";
      }
      // Stage 9B: after a wash-out the bench is still the one of the club's last match played.
      const last = tier[t.tierIndex]!.filter(tierFixturePlayed).filter((c) => clubIn(c, t.teamId)).at(-1);
      const eleven = last?.selectedTeams.find((sel) => sel.teamId === t.teamId)!.playerIds ?? [];
      this.log.push({ ...conference, answers, source, lines: this.answer(book, conference, answers, new Set(eleven)) });
    }
  }

  /** Applies a conference's answers; returns the lines produced (a squad-wide event as one line). */
  private answer(book: TieredPressBook, conference: TieredPressConferenceQuestions, answers: readonly number[], elevenIds: ReadonlySet<string>): TieredPressLine[] {
    const teamId = conference.teamId;
    const lines: TieredPressLine[] = [];
    const club: TieredPressClub = {
      squadIds: this.squadOf.get(teamId) ?? [], elevenIds, captainId: this.captainOf.get(teamId) ?? null, roleOf: this.world.roleOf,
      rivalOf: (id) => this.rivalOf.get(id) ?? null, traitsOf: this.traitsOf,
    };
    if (conference.questions.length === 1 && teamId === this.setup.managedTeamId) this.counts.oneQuestion += 1;
    conference.questions.forEach((q, i) => {
      const a = answers[i]!;
      const squadLines = new Map<TieredMoraleReasonV3, number>();
      for (const e of tieredPressAnswerEvents(q, a, club)) {
        const p = this.apply(book, e);
        if (p === 0) continue;
        if (e[3] === "SQUAD") squadLines.set(e[2], e[1]);
        else lines.push({ playerId: e[0], reason: e[2], points: p });
      }
      for (const [reason, points] of squadLines) lines.push({ playerId: null, reason, points });
      if (q.topic === "TARGET" && a === 0 && q.target !== null) { this.targets.set(teamId, q.target); if (teamId === this.setup.managedTeamId) this.counts.targetsSet += 1; }
      if (q.topic === "SLUMP" && a === 0 && q.subjectId !== null && teamId === this.setup.managedTeamId) { this.promise = { subjectId: q.subjectId, fixtureId: conference.fixtureId }; this.counts.promisesMade += 1; }
    });
    return lines;
  }

  /** The season end (design 3.3): -2 a squad player (by ambition) for each club whose latest target was missed. */
  seasonEndEvents(end: Readonly<{ championTeamId: string; movements: readonly Readonly<{ teamId: string; direction: string }>[] }>, book: TieredPressBook): void {
    for (const [teamId, target] of [...this.targets].sort((a, b) => compare(a[0], b[0]))) {
      if (tieredPressTargetMet(target, teamId, end)) continue;
      if (teamId === this.setup.managedTeamId) this.counts.targetsMissed += 1;
      for (const id of [...(this.squadOf.get(teamId) ?? [])].sort(compare)) this.apply(book, [id, P.targetMissed, "PRESS_TARGET_MISSED", "NONE"]);
    }
  }

  /** Each player's Player-group and Squad-group totals this season (for the soak's cap checks). */
  totals(): Readonly<{ player: ReadonlyMap<string, number>; squad: ReadonlyMap<string, number> }> {
    return { player: this.playerTotal, squad: this.squadTotal };
  }

  /** The managed club's open promise for its next tier match: the player it names, or null. */
  openPromise(): string | null {
    return this.promise?.subjectId ?? null;
  }
}

// ----- The press record (`LC_TIERED_PRESS_RECORD_V1`) ----------------------------------------------------------------

/** Seals a press record. */
export function sealTieredPressRecord(core: Readonly<{ seasonNumber: number; managedTeamId: string; conferences: readonly TieredPressConference[] }>): TieredPressRecordV1 {
  const parsed = TieredPressRecordV1CoreSchema.parse({
    pressVersion: TIERED_PRESS_RECORD_VERSION, drawVersion: TIERED_PRESS_DRAW_VERSION, officerVersion: TIERED_PRESS_OFFICER_VERSION, ...core,
  });
  return TieredPressRecordV1Schema.parse({ ...parsed, pressSha256: sha256Hex(canonicalStateBytes(parsed)) });
}

/** Checks a press record's hash seal (`PRESS_HASH_MISMATCH`). */
export function checkTieredPressRecordSeal(record: TieredPressRecordV1): void {
  const { pressSha256, ...core } = record;
  if (sha256Hex(canonicalStateBytes(TieredPressRecordV1CoreSchema.parse(core))) !== pressSha256) throw new Error("LC_TIERED_PRESS_HASH_MISMATCH");
}

/** A conference as the record holds it. */
export function tieredPressRecordEntry(conference: TieredPressConferenceQuestions, answers: readonly number[], source: "USER" | "ASSISTANT"): TieredPressConference {
  return [conference.fixtureId, conference.questions.map((q, i) => [q.topic, q.subjectId, answers[i]!, source === "USER" ? 0 : 1] as const)] as TieredPressConference;
}
