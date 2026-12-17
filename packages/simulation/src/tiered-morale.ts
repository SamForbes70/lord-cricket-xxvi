import type { Player, T20TeamSelection } from "@lcxxvi/contracts";
import {
  TIERED_MORALE_MAX, TIERED_MORALE_MIN, TIERED_MORALE_NEUTRAL, TIERED_MORALE_RULES_VERSION, TIERED_MORALE_STATE_VERSION, TieredMoraleStateV1CoreSchema,
  TieredMoraleStateV1Schema, type TieredBond, type TieredClubCaptain, type TieredMoraleReason, type TieredMoraleStateV1,
} from "@lcxxvi/contracts/tiered";
import { rankedEleven } from "@lcxxvi/data";
import { canonicalStateBytes, sha256Hex } from "./determinism.js";
import { selectSeasonXIV2, seasonXIV2BattingScore, seasonXIV2BowlingScore, type SeasonXIV2Candidate } from "./fixture-policy-v2.js";
import { buildPublicMarketPlayerView, estimatePlayerMarketWageK } from "./squad-economy.js";

/** What the season end needs of a season's end: its champion, the tier winners and the clubs that moved. */
export type TieredMoraleSeasonEndFacts = Readonly<{
  championTeamId: string; tierWinners: readonly string[]; movements: readonly Readonly<{ teamId: string; direction: "PROMOTED" | "RELEGATED" }>[];
}>;

/**
 * Plan step 8, stage 8A (docs/pavilion/step8/STAGE8A_MORALE.md; owner items 119 to 137): morale in the three-tier
 * career. Pure and deterministic: every draw is a seeded, versioned hash (`LC_TIERED_BOND_V1`), never a random stream.
 *
 * Morale runs from 0 to 100, 50 neutral (item 128). It moves by the drivers of item 129 (results, selection, contracts,
 * international call-ups, a new club, promotion, relegation and titles), the captaincy (item 130) and named friends and
 * rivals (item 131, variant B2). After each club match it drifts back towards 50 by trunc((m - 50) / 16); each
 * off-season takes three quarters of the way back (m = 50 + trunc((m - 50) * 3 / 4)).
 *
 * The order of the steps, which is part of the rules (`LC_TIERED_MORALE_RULES_V1`):
 *
 * - A club match: every squad player of both clubs gets the result (+1 or -1) and, if he was available, the playing-time
 *   points; then the drift, from his morale before the match: m = clamp(m + points - trunc((m - 50) / 16)).
 * - An international: +1 to each player who played, no drift.
 * - The season end, before the renewals: promotion or relegation, then titles, then the season's friends and rivals.
 * - The renewals draw each refusal from the morale then (item 133).
 * - After the rollover: +4 for each renewal, then team-mates who left, then the off-season drift.
 * - The opening: new players start at 50; a player at a new club resets halfway to 50 and gets +3; seasons at the club;
 *   the regulars; the captains; the contract year; the underpaid; bonds that end or reunite; new bonds. The captaincy's
 *   effect is added last, from the stored captains, so naming a captain changes only the captain.
 *
 * Extension points for stages 8B (traits) and 8C (press), not used by rules V1: `TieredMoraleHooks.scaleTenths` scales
 * a player's drivers in tenths (10 as written), and extra events ([player id, points, reason]) can be applied on a match
 * day (`TieredMoraleTracker.events`) and at the rollover (`extraEvents` of `tieredMoraleSeasonEnd`).
 */

export const MORALE_RULES_V1 = {
  win: 1, loss: -1, regularDropped: -3, squadPicked: 2, squadNotPicked: -1, youngestNotPenalisedAge: 22, international: 1,
  matchDriftDivisor: 16, offSeasonKeepNumerator: 3, offSeasonKeepDenominator: 4,
  contractYear: -2, renewed: 4, underpaid: -3, underpaidPercent: 75, newClubBonus: 3,
  promoted: 8, relegated: -8, tier1Champion: 6, otherChampion: 2, madeCaptain: 5, strippedCaptain: -6,
  friendCap: 2, rivalCap: 1, friendMinTenure: 2, friendBase: 4, friendSameNation: 4, friendNearAge: 4, nearAgeYears: 3,
  rivalChance: 30, rivalMinAge: 23, together: 2, togetherCap: 4, togetherMinMatches: 7, rivalWon: 2, rivalLost: -2, rivalGap: 4,
  friendLeft: -3, friendLeftCap: -6, friendReunited: 3, rivalLeft: 1, apartEnds: 2,
} as const;
const R = MORALE_RULES_V1;
const BOND_DRAW_VERSION = "LC_TIERED_BOND_V1";

export type TieredMoraleBand = "Very unhappy" | "Unhappy" | "Settled" | "Happy" | "Delighted";
export type TieredMoraleEvent = readonly [playerId: string, points: number, reason: TieredMoraleReason];

/** Extension points for later stages (item 120); rules V1 passes none. */
export type TieredMoraleHooks = Readonly<{
  /** Stage 8B: a player's scale for a driver, in tenths (10 = as written). */
  scaleTenths?: (playerId: string, reason: TieredMoraleReason) => number;
}>;

const trunc = Math.trunc;
const clamp = (m: number) => Math.max(TIERED_MORALE_MIN, Math.min(TIERED_MORALE_MAX, m));
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const skillTotal = (p: Player) => { const s = p.skills.T20!; return s.timing + s.power + s.defence + s.rotation + s.control + s.movement + s.variation; };
const ageOf = (p: Player, calendarYear: number) => calendarYear - Number.parseInt(p.birthDate.slice(0, 4), 10);

function assertMorale(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`TIERED_MORALE_${code}`);
}

/** Item 136: the band word for a morale. */
export function tieredMoraleBand(m: number): TieredMoraleBand {
  return m < 20 ? "Very unhappy" : m < 40 ? "Unhappy" : m < 60 ? "Settled" : m < 80 ? "Happy" : "Delighted";
}

/** Item 133 (curve P2, every club): a kept player's chance of refusing a renewal, per cent. */
export function tieredRefusalPercent(m: number): number {
  return m >= TIERED_MORALE_NEUTRAL ? Math.max(2, 10 - trunc(((m - TIERED_MORALE_NEUTRAL) * 8) / 35)) : Math.min(35, 10 + trunc(((TIERED_MORALE_NEUTRAL - m) * 25) / 35));
}

/** Item 134: the points morale adds to each selection skill: trunc((m - 50) / 20), at most 2 either way. */
export function tieredSelectionPoints(m: number): number {
  // `+ 0` turns -0 (trunc of a small negative) into 0.
  return Math.max(-2, Math.min(2, trunc((m - TIERED_MORALE_NEUTRAL) / 20))) + 0;
}

/** The seeded bond draw (item 131): the first 8 hex digits of SHA-256 over the canonical parts, mod 100. */
export function tieredBondDraw(baseSeed: string, seasonNumber: number, kind: "FRIEND" | "RIVAL", idA: string, idB: string): number {
  return Number.parseInt(sha256Hex(canonicalStateBytes([BOND_DRAW_VERSION, baseSeed, seasonNumber, kind, idA, idB])).slice(0, 8), 16) % 100;
}

/** Morale for selection (item 134): the points per selection skill of each player, and the club's captain. */
export type TieredSelectionMorale = Readonly<{ points: (playerId: string) => number; captainOf: (teamId: string) => string | null }>;

/**
 * `LC_SEASON_XI_MORALE_V3` (item 134): the eleven is chosen by policy V2's rule with morale's points added to each
 * selection skill (batting score + 4e, bowling score + 3e); the batting order, the keeper and the bowling are then policy
 * V2's on exactly those eleven, so morale never orders the batting and never reaches the match engine. The club's
 * captain (item 130, design C2) captains the eleven when picked; otherwise the keeper does, as in V2.
 */
export function selectSeasonXIV3(teamId: string, squad: readonly SeasonXIV2Candidate[], morale: TieredSelectionMorale): T20TeamSelection {
  const available = squad.filter((c) => c.condition.availability === "AVAILABLE");
  if (available.length < 11) throw new Error(`LC_SEASON_XI_V3_INSUFFICIENT_AVAILABLE_PLAYERS:${teamId}`);
  const byId = new Map(available.map((c) => [c.player.playerId, c]));
  const of = (p: Readonly<Player>) => byId.get(p.playerId)!;
  const tieBreak = (a: Readonly<Player>, b: Readonly<Player>) => of(a).condition.fatigueBp - of(b).condition.fatigueBp || compare(a.playerId, b.playerId);
  let chosen: { playerIds: string[] };
  try {
    chosen = rankedEleven(available.map((c) => c.player), (p) => seasonXIV2BattingScore(of(p)) + 4 * morale.points(p.playerId),
      (p) => seasonXIV2BowlingScore(of(p)) + 3 * morale.points(p.playerId), tieBreak);
  } catch {
    throw new Error(`LC_SEASON_XI_V2_NO_AVAILABLE_KEEPER:${teamId}`);
  }
  const picked = new Set(chosen.playerIds);
  const v2 = selectSeasonXIV2(teamId, squad.map((c) => (picked.has(c.player.playerId) ? c : { ...c, condition: { ...c.condition, availability: "UNAVAILABLE" as const } })));
  const captain = morale.captainOf(teamId);
  return { ...v2, captainId: captain !== null && v2.playerIds.includes(captain) ? captain : v2.keeperId };
}

/** The regulars of a club (item 129): policy V2's eleven from the whole squad, fully fit and ready. */
export function tieredRegulars(teamId: string, squad: readonly Player[]): string[] {
  const fit = squad.map((player) => ({ player, condition: { fatigueBp: 0, availability: "AVAILABLE" as const, battingReadiness: 0, bowlingReadiness: 0 } }));
  return selectSeasonXIV2(teamId, fit).playerIds;
}

type Team = Readonly<{ teamId: string; squadIds: readonly string[] }>;
type Sums = Map<TieredMoraleReason, { points: number; other: string | null }>;
type Bond = { a: string; b: string; kind: "FRIEND" | "RIVAL"; since: number; apart: number };

/** A player's reason line (item 136): the driver that moved him most, with the player it names. */
export type TieredMoraleReasonLine = Readonly<{ reason: TieredMoraleReason; points: number; otherPlayerId: string | null }>;

function topReason(sums: Sums | undefined): TieredMoraleReasonLine {
  let best: TieredMoraleReasonLine = { reason: "NEUTRAL", points: 0, otherPlayerId: null };
  for (const [reason, v] of sums ?? []) if (Math.abs(v.points) > Math.abs(best.points)) best = { reason, points: v.points, otherPlayerId: v.other };
  return best;
}

/** The morale book: morale, reasons and the scale hook, with every change clamped. */
export class TieredMoraleBook {
  readonly m = new Map<string, number>();
  readonly sums = new Map<string, Sums>();
  constructor(readonly hooks: TieredMoraleHooks = {}) {}
  /** The same morale with no reasons: the rollover and the opening start their reasons afresh. */
  fork(): TieredMoraleBook {
    const b = new TieredMoraleBook(this.hooks);
    for (const [id, m] of this.m) b.m.set(id, m);
    return b;
  }
  get(id: string): number { return this.m.get(id) ?? TIERED_MORALE_NEUTRAL; }
  scaled(id: string, reason: TieredMoraleReason, points: number): number {
    const tenths = this.hooks.scaleTenths?.(id, reason) ?? 10;
    return tenths === 10 ? points : trunc((points * tenths) / 10);
  }
  note(id: string, reason: TieredMoraleReason, points: number, other: string | null = null): void {
    if (points === 0) return;
    let s = this.sums.get(id);
    if (!s) this.sums.set(id, (s = new Map()));
    const cur = s.get(reason);
    s.set(reason, { points: (cur?.points ?? 0) + points, other: other ?? cur?.other ?? null });
  }
  add(id: string, points: number, reason: TieredMoraleReason, other: string | null = null): void {
    const p = this.scaled(id, reason, points);
    this.note(id, reason, p, other);
    this.m.set(id, clamp(this.get(id) + p));
  }
}

function captainEffects(captains: readonly TieredClubCaptain[], teams: readonly Team[]): Map<string, [number, TieredMoraleReason]> {
  const out = new Map<string, [number, TieredMoraleReason]>();
  const squadOf = new Map(teams.map((t) => [t.teamId, t.squadIds]));
  for (const [teamId, captainId, previous] of captains) {
    if (previous === null || previous === captainId) continue;
    out.set(captainId, [R.madeCaptain, "MADE_CAPTAIN"]);
    if (squadOf.get(teamId)?.includes(previous)) out.set(previous, [R.strippedCaptain, "LOST_CAPTAINCY"]);
  }
  return out;
}

/**
 * Each live player's morale at the opening, with the captaincy's effect (item 130): a captain made by a change is +5,
 * the captain he replaced (if still at the club) -6. The stored morale leaves it out.
 */
export function tieredOpeningMorale(morale: TieredMoraleStateV1, teams: readonly Team[]): Map<string, number> {
  const fx = captainEffects(morale.captains, teams);
  return new Map(morale.players.map(([id, m]) => [id, clamp(m + (fx.get(id)?.[0] ?? 0))]));
}

/** A morale state's hash seal. */
export function sealTieredMoraleState(core: Omit<TieredMoraleStateV1, "moraleSha256">): TieredMoraleStateV1 {
  const parsed = TieredMoraleStateV1CoreSchema.parse(core);
  return TieredMoraleStateV1Schema.parse({ ...parsed, moraleSha256: sha256Hex(canonicalStateBytes(parsed)) });
}

/** Item 130: the managed club's captain named by the user at a season's opening. Only the captain changes. */
export function nameTieredClubCaptain(morale: TieredMoraleStateV1, team: Team, playerId: string): TieredMoraleStateV1 {
  assertMorale(team.squadIds.includes(playerId), `CAPTAIN_NOT_IN_SQUAD:${playerId}`);
  const entry = morale.captains.find((c) => c[0] === team.teamId);
  assertMorale(entry, `NO_CAPTAIN:${team.teamId}`);
  const { moraleSha256: _seal, ...core } = morale;
  void _seal;
  return sealTieredMoraleState({ ...core, captains: morale.captains.map((c) => (c[0] === team.teamId ? [c[0], playerId, c[2]] as TieredClubCaptain : c)) });
}

/** What a club match gives morale: its selected sides and its result. */
export type TieredMoraleClubMatch = Readonly<{ matchDayDate: string; selectedTeams: readonly T20TeamSelection[]; scorecard: { result: { kind: string; winnerTeamId?: string | null } | null } }>;

/** A season under way: morale after each match, from the opening (item 128). */
export type TieredMoraleTracker = Readonly<{
  moraleOf: (playerId: string) => number;
  reasonOf: (playerId: string) => TieredMoraleReasonLine;
  regulars: ReadonlySet<string>;
  selection: TieredSelectionMorale;
  /** A club match: result, playing time and the drift. `unavailable` is the day's unavailable players. */
  club: (match: TieredMoraleClubMatch, unavailable: ReadonlySet<string>) => void;
  /** An international: +1 to each player who played. */
  international: (match: Readonly<{ selectedTeams: readonly T20TeamSelection[] }>) => void;
  /** Stage 8C: extra events of a match day (none in rules V1). */
  events: (events: readonly TieredMoraleEvent[]) => void;
  /** Tier matches each player played, and each friendship's matches together. */
  played: ReadonlyMap<string, number>;
  together: ReadonlyMap<string, number>;
  /** For the season end. */
  book: TieredMoraleBook;
}>;

export type TieredMoraleSeasonWorld = Readonly<{ teams: readonly Team[]; players: readonly Player[]; calendarYear: number }>;

/** The tracker of a season from its opening morale state. */
export function createTieredMoraleTracker(morale: TieredMoraleStateV1, world: TieredMoraleSeasonWorld, hooks: TieredMoraleHooks = {}): TieredMoraleTracker {
  const book = new TieredMoraleBook(hooks);
  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  const opening = tieredOpeningMorale(morale, world.teams);
  const fx = captainEffects(morale.captains, world.teams);
  for (const [id, , , reason, points, other] of morale.players) {
    book.m.set(id, opening.get(id)!);
    book.note(id, reason, points, other);
    const c = fx.get(id);
    if (c) book.note(id, c[1], c[0]);
  }
  const regulars = new Set<string>();
  for (const t of world.teams) for (const id of tieredRegulars(t.teamId, t.squadIds.map((x) => byId.get(x)!))) regulars.add(id);
  const squadOf = new Map(world.teams.map((t) => [t.teamId, t.squadIds]));
  const captains = new Map(morale.captains.map((c) => [c[0], c[1]]));
  const friendsOf = new Map<string, string[]>();
  for (const [a, b, kind] of morale.bonds) if (kind === "FRIEND") { friendsOf.set(a, [...(friendsOf.get(a) ?? []), b]); friendsOf.set(b, [...(friendsOf.get(b) ?? []), a]); }
  const played = new Map<string, number>();
  const together = new Map<string, number>();
  const age = (id: string) => ageOf(byId.get(id)!, world.calendarYear);
  return {
    book, regulars, played, together,
    moraleOf: (id) => book.get(id),
    reasonOf: (id) => topReason(book.sums.get(id)),
    selection: { points: (id) => tieredSelectionPoints(book.get(id)), captainOf: (teamId) => captains.get(teamId) ?? null },
    club: (match, unavailable) => {
      const r = match.scorecard.result;
      for (const sel of match.selectedTeams) {
        const picked = new Set(sel.playerIds);
        const result = r && r.kind === "WIN" ? (r.winnerTeamId === sel.teamId ? R.win : R.loss) : 0;
        for (const id of squadOf.get(sel.teamId) ?? []) {
          const before = book.get(id);
          let d = book.scaled(id, result > 0 ? "CLUB_WINNING" : "CLUB_LOSING", result);
          book.note(id, result > 0 ? "CLUB_WINNING" : "CLUB_LOSING", d);
          if (!unavailable.has(id)) {
            const [p, reason]: [number, TieredMoraleReason] = regulars.has(id) ? [picked.has(id) ? 0 : R.regularDropped, "DROPPED"]
              : picked.has(id) ? [R.squadPicked, "GETTING_GAMES"] : [age(id) <= R.youngestNotPenalisedAge ? 0 : R.squadNotPicked, "NOT_PICKED"];
            const s = book.scaled(id, reason, p);
            book.note(id, reason, s);
            d += s;
          }
          if (picked.has(id)) {
            played.set(id, (played.get(id) ?? 0) + 1);
            for (const f of friendsOf.get(id) ?? []) if (id < f && picked.has(f)) together.set(pairKey(id, f), (together.get(pairKey(id, f)) ?? 0) + 1);
          }
          book.m.set(id, clamp(before + d - trunc((before - TIERED_MORALE_NEUTRAL) / R.matchDriftDivisor)));
        }
      }
    },
    international: (match) => { for (const sel of match.selectedTeams) for (const id of sel.playerIds) if (book.m.has(id)) book.add(id, R.international, "INTERNATIONAL"); },
    events: (events) => { for (const [id, p, reason] of events) if (book.m.has(id)) book.add(id, p, reason); },
  };
}

/** Morale between the season's end and the next opening: the book, seasons at the club, the bonds and the season's clubs. */
export type TieredMoraleCarry = {
  seasonNumber: number;
  book: TieredMoraleBook;
  tenure: Map<string, number>;
  bonds: Map<string, Bond>;
  /** Each club's captain in the season just played. */
  captains: Map<string, string>;
  /** Each player's club in the season just played (null for a free agent). */
  clubOf: Map<string, string | null>;
};

function bondsOf(bonds: Map<string, Bond>, id: string): Bond[] {
  return [...bonds.values()].filter((x) => x.a === id || x.b === id);
}

/**
 * The season end, before the renewals (item 129 and 131): promotion or relegation and titles for every squad player of
 * the club, then friends who played together in at least 7 tier matches (+2 each, at most +4) and rivals a place apart
 * by at least 4 matches (+2 and -2). The result's morale is what the refusals are drawn from (item 133).
 */
export function tieredMoraleSeasonEnd(input: Readonly<{
  morale: TieredMoraleStateV1; tracker: TieredMoraleTracker; teams: readonly Team[]; freeAgentIds: readonly string[]; end: TieredMoraleSeasonEndFacts;
  extraEvents?: readonly TieredMoraleEvent[];
}>): TieredMoraleCarry {
  const fresh = input.tracker.book.fork();
  const carry: TieredMoraleCarry = {
    seasonNumber: input.morale.seasonNumber, book: fresh, tenure: new Map(input.morale.players.map(([id, , t]) => [id, t])),
    bonds: new Map(input.morale.bonds.map(([a, b, kind, since, apart]) => [pairKey(a, b), { a, b, kind, since, apart }])),
    captains: new Map(input.morale.captains.map((c) => [c[0], c[1]])), clubOf: new Map(),
  };
  for (const t of input.teams) for (const id of t.squadIds) carry.clubOf.set(id, t.teamId);
  for (const id of input.freeAgentIds) carry.clubOf.set(id, null);
  const moves = new Map(input.end.movements.map((mv) => [mv.teamId, mv.direction]));
  for (const t of input.teams) {
    const move = moves.get(t.teamId);
    const title = t.teamId === input.end.championTeamId ? R.tier1Champion : input.end.tierWinners.slice(1).includes(t.teamId) ? R.otherChampion : 0;
    for (const id of t.squadIds) {
      if (move === "PROMOTED") fresh.add(id, R.promoted, "PROMOTED");
      if (move === "RELEGATED") fresh.add(id, R.relegated, "RELEGATED");
      if (title) fresh.add(id, title, "CHAMPIONS");
    }
  }
  const gain = new Map<string, [number, string]>();
  for (const x of [...carry.bonds.values()].sort((p, q) => compare(pairKey(p.a, p.b), pairKey(q.a, q.b)))) {
    if (x.kind === "FRIEND" && (input.tracker.together.get(pairKey(x.a, x.b)) ?? 0) >= R.togetherMinMatches) {
      gain.set(x.a, [Math.min(R.togetherCap, (gain.get(x.a)?.[0] ?? 0) + R.together), x.b]);
      gain.set(x.b, [Math.min(R.togetherCap, (gain.get(x.b)?.[0] ?? 0) + R.together), x.a]);
    }
    if (x.kind === "RIVAL") {
      const pa = input.tracker.played.get(x.a) ?? 0, pb = input.tracker.played.get(x.b) ?? 0;
      if (Math.abs(pa - pb) >= R.rivalGap) {
        const [w, l] = pa > pb ? [x.a, x.b] : [x.b, x.a];
        fresh.add(w, R.rivalWon, "WON_RIVALRY", l);
        fresh.add(l, R.rivalLost, "LOST_RIVALRY", w);
      }
    }
  }
  for (const [id, [g, other]] of [...gain].sort((p, q) => compare(p[0], q[0]))) fresh.add(id, g, "PLAYED_WITH_FRIEND", other);
  for (const [id, p, reason] of input.extraEvents ?? []) if (fresh.m.has(id)) fresh.add(id, p, reason);
  return carry;
}

/** Each kept player's morale and chance of refusing at the renewals (item 133). */
export function tieredMoraleAtRenewals(carry: TieredMoraleCarry): Readonly<{
  moraleOf: (playerId: string) => number; percentOf: (playerId: string) => number; reasonOf: (playerId: string) => TieredMoraleReasonLine;
}> {
  return { moraleOf: (id) => carry.book.get(id), percentOf: (id) => tieredRefusalPercent(carry.book.get(id)), reasonOf: (id) => topReason(carry.book.sums.get(id)) };
}

/**
 * After the rollover (items 129 and 131): +4 for each renewal, then each player still at his club loses 3 for each
 * friend who left it (at most 6; a retirement counts) and gains 1 for a rival who left; friends at different clubs are
 * a season further apart; seasons at the club go up by one; and the off-season takes three quarters of the way back to
 * 50. Players who retired are dropped.
 */
export function tieredMoraleAfterRollover(carry: TieredMoraleCarry, input: Readonly<{
  renewedIds: readonly string[]; nextClubOf: ReadonlyMap<string, string | null>; bondLosses?: boolean;
}>): TieredMoraleCarry {
  const { book } = carry;
  for (const id of input.renewedIds) if (book.m.has(id)) book.add(id, R.renewed, "NEW_CONTRACT");
  const next = input.nextClubOf;
  if (input.bondLosses !== false) {
    for (const id of [...book.m.keys()].sort(compare)) {
      const club = carry.clubOf.get(id);
      if (!club || next.get(id) !== club) continue;
      let left = 0, lastFriend: string | null = null;
      for (const x of bondsOf(carry.bonds, id).sort((p, q) => compare(pairKey(p.a, p.b), pairKey(q.a, q.b)))) {
        const o = x.a === id ? x.b : x.a;
        if (carry.clubOf.get(o) !== club || next.get(o) === club) continue;
        if (x.kind === "FRIEND") { left += 1; lastFriend = o; } else book.add(id, R.rivalLeft, "RIVAL_LEFT", o);
      }
      if (left) book.add(id, Math.max(R.friendLeftCap, R.friendLeft * left), "FRIEND_LEFT", lastFriend);
    }
  }
  for (const x of carry.bonds.values()) if (x.kind === "FRIEND") { const ca = next.get(x.a), cb = next.get(x.b); if (!ca || ca !== cb) x.apart += 1; }
  for (const id of [...book.m.keys()]) {
    if (!next.has(id)) { book.m.delete(id); book.sums.delete(id); carry.tenure.delete(id); continue; }
    const club = carry.clubOf.get(id);
    if (club && next.get(id) === club) carry.tenure.set(id, (carry.tenure.get(id) ?? 0) + 1);
    const m = book.get(id);
    book.m.set(id, TIERED_MORALE_NEUTRAL + trunc(((m - TIERED_MORALE_NEUTRAL) * R.offSeasonKeepNumerator) / R.offSeasonKeepDenominator));
  }
  return carry;
}

/** The opening's world: clubs, every live player (squads and free agents), contracts and nations. */
export type TieredMoraleOpeningWorld = Readonly<{
  seasonNumber: number;
  calendarYear: number;
  baseSeed: string;
  teams: readonly Team[];
  /** Every live player: the squads' and the free agents'. */
  players: readonly Player[];
  freeAgentIds: readonly string[];
  contracts: readonly Readonly<{ playerId: string; teamId: string; annualWageK: number; expiresAfterSeasonNumber: number }>[];
  nationOf: (playerId: string) => string | null;
}>;

/**
 * A season's opening morale state (items 128 to 131). `carry` is null at a career's first opening. With `freshCaptains`
 * (the first opening of a career or of an upgraded one) no captain is made or stripped. With `skipUnderpaid` (the
 * replayed season of an upgrade) the underpaid driver is left out.
 */
export function tieredMoraleOpening(input: Readonly<{
  carry: TieredMoraleCarry | null; world: TieredMoraleOpeningWorld; freshCaptains?: boolean; skipUnderpaid?: boolean; formBonds?: boolean; hooks?: TieredMoraleHooks;
}>): { state: TieredMoraleStateV1; regulars: ReadonlySet<string>; carry: TieredMoraleCarry } {
  const { world } = input;
  const book = input.carry?.book ?? new TieredMoraleBook(input.hooks);
  const prev = input.carry;
  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  const clubOf = new Map<string, string | null>();
  for (const t of world.teams) for (const id of t.squadIds) clubOf.set(id, t.teamId);
  for (const id of world.freeAgentIds) clubOf.set(id, null);
  assertMorale(clubOf.size === byId.size && [...clubOf.keys()].every((id) => byId.has(id)), "LIVE_PLAYERS");
  const tenure = new Map<string, number>();
  for (const id of [...clubOf.keys()].sort(compare)) {
    const club = clubOf.get(id)!;
    const known = prev !== null && book.m.has(id) && prev.clubOf.has(id);
    if (!known) {
      book.m.set(id, TIERED_MORALE_NEUTRAL);
      book.sums.delete(id);
      tenure.set(id, club === null ? 0 : 1);
      continue;
    }
    const before = prev.clubOf.get(id) ?? null;
    if (club !== null && before !== club) {
      const m = book.get(id);
      const reset = clamp(TIERED_MORALE_NEUTRAL + trunc((m - TIERED_MORALE_NEUTRAL) / 2) + book.scaled(id, "NEW_CLUB", R.newClubBonus));
      book.note(id, "NEW_CLUB", reset - m);
      book.m.set(id, reset);
      tenure.set(id, 1);
    } else tenure.set(id, club === null ? 0 : prev.tenure.get(id) ?? 1);
  }
  for (const id of [...book.m.keys()]) if (!clubOf.has(id)) { book.m.delete(id); book.sums.delete(id); }
  const regulars = new Set<string>();
  const regularsOf = new Map<string, string[]>();
  for (const t of world.teams) {
    const r = tieredRegulars(t.teamId, t.squadIds.map((id) => byId.get(id)!));
    regularsOf.set(t.teamId, r);
    for (const id of r) regulars.add(id);
  }
  // Captains (item 130): keep the captain while he is a regular at the club; else the regular longest at the club,
  // then the highest skill total, then the lowest player id.
  const captains: TieredClubCaptain[] = [];
  for (const t of [...world.teams].sort((a, b) => compare(a.teamId, b.teamId))) {
    const incumbent = prev?.captains.get(t.teamId) ?? null;
    const regs = regularsOf.get(t.teamId)!;
    const keep = incumbent !== null && t.squadIds.includes(incumbent) && regs.includes(incumbent);
    const chosen = keep ? incumbent : [...regs].sort((a, b) => tenure.get(b)! - tenure.get(a)! || skillTotal(byId.get(b)!) - skillTotal(byId.get(a)!) || compare(a, b))[0]!;
    captains.push([t.teamId, chosen, input.freshCaptains || prev === null ? null : incumbent]);
  }
  const contractOf = new Map(world.contracts.map((c) => [c.playerId, c]));
  for (const id of [...clubOf.keys()].sort(compare)) {
    const club = clubOf.get(id);
    const c = contractOf.get(id);
    if (!club || !c || c.teamId !== club) continue;
    if (c.expiresAfterSeasonNumber === world.seasonNumber) book.add(id, R.contractYear, "CONTRACT_YEAR");
    if (!input.skipUnderpaid) {
      const ask = estimatePlayerMarketWageK(buildPublicMarketPlayerView(byId.get(id)!, world.calendarYear));
      if (c.annualWageK * 100 < ask * R.underpaidPercent) book.add(id, R.underpaid, "UNDERPAID");
    }
  }
  // Bonds (item 131, variant B2): endings and reunions, then new bonds.
  const bonds = prev?.bonds ?? new Map<string, Bond>();
  const same = (a: string, b: string) => clubOf.get(a) != null && clubOf.get(a) === clubOf.get(b);
  for (const [k, x] of [...bonds].sort((p, q) => compare(p[0], q[0]))) {
    if (!clubOf.has(x.a) || !clubOf.has(x.b)) { bonds.delete(k); continue; }
    if (x.kind === "RIVAL") { if (!same(x.a, x.b) || (regulars.has(x.a) && regulars.has(x.b))) bonds.delete(k); continue; }
    if (same(x.a, x.b) && x.apart > 0) { book.add(x.a, R.friendReunited, "FRIEND_REUNITED", x.b); book.add(x.b, R.friendReunited, "FRIEND_REUNITED", x.a); x.apart = 0; }
    else if (!same(x.a, x.b) && x.apart >= R.apartEnds) bonds.delete(k);
  }
  if (input.formBonds !== false) {
    const count = (id: string, kind: Bond["kind"]) => bondsOf(bonds, id).filter((x) => x.kind === kind).length;
    const nearAge = (a: string, b: string) => Math.abs(ageOf(byId.get(a)!, world.calendarYear) - ageOf(byId.get(b)!, world.calendarYear)) <= R.nearAgeYears;
    for (const t of [...world.teams].sort((a, b) => compare(a.teamId, b.teamId))) {
      const ids = [...t.squadIds].sort(compare);
      for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) {
        const a = ids[i]!, b = ids[j]!;
        if (tenure.get(a)! < R.friendMinTenure || tenure.get(b)! < R.friendMinTenure || bonds.has(pairKey(a, b))) continue;
        if (count(a, "FRIEND") >= R.friendCap || count(b, "FRIEND") >= R.friendCap) continue;
        const na = world.nationOf(a);
        const chance = R.friendBase + (na !== null && na === world.nationOf(b) ? R.friendSameNation : 0) + (nearAge(a, b) ? R.friendNearAge : 0);
        if (tieredBondDraw(world.baseSeed, world.seasonNumber, "FRIEND", a, b) < chance) bonds.set(pairKey(a, b), { a, b, kind: "FRIEND", since: world.seasonNumber, apart: 0 });
      }
      for (const c of ids) {
        if (regulars.has(c) || ageOf(byId.get(c)!, world.calendarYear) < R.rivalMinAge || count(c, "RIVAL") >= R.rivalCap) continue;
        const role = byId.get(c)!.role;
        const target = ids.filter((x) => regulars.has(x) && byId.get(x)!.role === role && count(x, "RIVAL") < R.rivalCap && !bonds.has(pairKey(c, x)))
          .sort((x, y) => skillTotal(byId.get(x)!) - skillTotal(byId.get(y)!) || compare(x, y))[0];
        if (target && tieredBondDraw(world.baseSeed, world.seasonNumber, "RIVAL", c, target) < R.rivalChance) {
          const [a, b] = c < target ? [c, target] : [target, c];
          bonds.set(pairKey(a, b), { a, b, kind: "RIVAL", since: world.seasonNumber, apart: 0 });
        }
      }
    }
  }
  const players = [...clubOf.keys()].sort(compare).map((id) => {
    const top = topReason(book.sums.get(id));
    return [id, book.get(id), Math.min(tenure.get(id)!, 100), top.reason, Math.max(-200, Math.min(200, top.points)), top.otherPlayerId] as const;
  });
  const state = sealTieredMoraleState({
    moraleVersion: TIERED_MORALE_STATE_VERSION, rulesVersion: TIERED_MORALE_RULES_VERSION, seasonNumber: world.seasonNumber,
    players: players.map((p) => [...p]) as TieredMoraleStateV1["players"], captains,
    bonds: [...bonds.values()].sort((p, q) => compare(pairKey(p.a, p.b), pairKey(q.a, q.b))).map((x) => [x.a, x.b, x.kind, x.since, x.apart] as TieredBond),
  });
  const carry: TieredMoraleCarry = { seasonNumber: world.seasonNumber, book, tenure, bonds, captains: new Map(captains.map((c) => [c[0], c[1]])), clubOf };
  return { state, regulars, carry };
}

/** Everything a page may show of a friend or rival at another club (item 137): his name, club and band only. */
export type TieredBondOfPlayer = Readonly<{ playerId: string; kind: "FRIEND" | "RIVAL"; sinceSeason: number }>;

/** A player's named friends and rivals. */
export function tieredBondsOf(morale: TieredMoraleStateV1, playerId: string): TieredBondOfPlayer[] {
  return morale.bonds.filter((b) => b[0] === playerId || b[1] === playerId).map((b) => ({ playerId: b[0] === playerId ? b[1] : b[0], kind: b[2], sinceSeason: b[3] }));
}

/** Whether a morale state keeps the caps of item 131: at most two friends and one rival a player. */
export function tieredBondCapsHold(morale: TieredMoraleStateV1): boolean {
  const f = new Map<string, number>(), r = new Map<string, number>();
  for (const [a, b, kind] of morale.bonds) for (const id of [a, b]) (kind === "FRIEND" ? f : r).set(id, ((kind === "FRIEND" ? f : r).get(id) ?? 0) + 1);
  return [...f.values()].every((n) => n <= R.friendCap) && [...r.values()].every((n) => n <= R.rivalCap);
}

/**
 * A season's matches applied to a tracker in play order: day by day, the club matches (each tier's in its list order)
 * and then the internationals. A club plays at most once a day and internationals fall only on days with no club match,
 * so this is the order the season applied them in. `unavailableOf` gives a club match's unavailable players.
 */
export function applyTieredSeasonMatches(
  tracker: TieredMoraleTracker,
  tierCompletions: readonly (readonly TieredMoraleClubMatch[])[],
  internationalCompletions: readonly Readonly<{ matchDate: string; selectedTeams: readonly T20TeamSelection[] }>[],
  unavailableOf: (match: TieredMoraleClubMatch) => ReadonlySet<string>,
): TieredMoraleTracker {
  type Item = { date: string; club: TieredMoraleClubMatch | null; intl: Readonly<{ selectedTeams: readonly T20TeamSelection[] }> | null };
  const items: Item[] = [
    ...tierCompletions.flat().map((c): Item => ({ date: c.matchDayDate, club: c, intl: null })),
    ...internationalCompletions.map((c): Item => ({ date: c.matchDate, club: null, intl: c })),
  ];
  items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.club ? 0 : 1) - (b.club ? 0 : 1)));
  for (const item of items) {
    if (item.club) tracker.club(item.club, unavailableOf(item.club));
    else tracker.international(item.intl!);
  }
  return tracker;
}

/** The economy ledger lines the upgrade reads (item 135). */
export type TieredMoraleLedgerLine = Readonly<{ type: string; seasonNumber: number; teamId: string; playerId: string }>;
const JOINING_LINES = new Set(["INITIAL_CONTRACT_REGISTERED", "FREE_AGENT_SIGNED", "YOUTH_ROOKIE_CONTRACT_SIGNED", "MINIMUM_SQUAD_TOPUP_SIGNED"]);
const NEW_CLUB_LINES = new Set(["FREE_AGENT_SIGNED", "MINIMUM_SQUAD_TOPUP_SIGNED"]);
const CONTRACT_END_LINES = new Set(["CONTRACT_RENEWED", "CONTRACT_EXPIRED_TO_FREE_AGENCY", "CONTRACT_ENDED_ON_RETIREMENT"]);

/**
 * Item 135 (addendum C.2): the last completed season replayed for the one-way upgrade of a V14 career, from its saved
 * record, its roster pack and the economy ledger. Every player of the season's pack starts at 50, with his seasons at
 * his club from the ledger's latest joining line. At the season's opening: the contract year for each player whose
 * contract ended at the rollover after it, and the new-club bonus for each player who joined a club at that season's
 * rollover (a free-agent, auction or top-up signing; a career's first contracts and a youth graduate's are not a
 * move). The 14 rounds with the drift, and +1 for each international. Two things were not saved and count as neutral:
 * the call-up squads (a player of a nation not picked by his club between the first and last international of a window
 * gets no playing-time points that match) and pay at that opening (no underpaid driver). No captains and no bonds. Then
 * the rollover: titles and tier moves from the record, no refusal draw, +4 for each renewal, no team-mates lost, the
 * off-season drift. The result is the carry the upgraded opening starts from.
 */
export function replayTieredMoraleSeason(input: Readonly<{
  /** The replayed season (N - 1) and its calendar year. */
  seasonNumber: number;
  calendarYear: number;
  teams: readonly Team[];
  players: readonly Player[];
  tierCompletions: readonly (readonly TieredMoraleClubMatch[])[];
  internationalCompletions: readonly Readonly<{ matchDate: string; windowIndex: number; selectedTeams: readonly T20TeamSelection[] }>[];
  end: TieredMoraleSeasonEndFacts;
  ledger: readonly TieredMoraleLedgerLine[];
  nationOf: (playerId: string) => string | null;
  /** Each live player's club at the upgraded opening (null for a free agent). */
  nextClubOf: ReadonlyMap<string, string | null>;
}>): TieredMoraleCarry {
  const n = input.seasonNumber;
  const book = new TieredMoraleBook();
  const clubOf = new Map<string, string>();
  for (const t of input.teams) for (const id of t.squadIds) clubOf.set(id, t.teamId);
  const joined = new Map<string, number>();
  for (const line of input.ledger) {
    if (!JOINING_LINES.has(line.type) || line.seasonNumber > n || clubOf.get(line.playerId) !== line.teamId) continue;
    joined.set(line.playerId, Math.max(joined.get(line.playerId) ?? 0, line.seasonNumber));
  }
  const tenure = new Map<string, number>();
  for (const id of [...clubOf.keys()].sort(compare)) {
    book.m.set(id, TIERED_MORALE_NEUTRAL);
    tenure.set(id, Math.max(1, n - (joined.get(id) ?? 1) + 1));
  }
  for (const line of input.ledger) {
    if (!clubOf.has(line.playerId) || line.teamId !== clubOf.get(line.playerId)) continue;
    if (line.seasonNumber === n + 1 && CONTRACT_END_LINES.has(line.type)) book.add(line.playerId, R.contractYear, "CONTRACT_YEAR");
    if (line.seasonNumber === n && n > 1 && NEW_CLUB_LINES.has(line.type)) {
      const m = book.get(line.playerId);
      const reset = clamp(TIERED_MORALE_NEUTRAL + trunc((m - TIERED_MORALE_NEUTRAL) / 2) + R.newClubBonus);
      book.note(line.playerId, "NEW_CLUB", reset - m);
      book.m.set(line.playerId, reset);
    }
  }
  const players = [...clubOf.keys()].sort(compare).map((id): TieredMoraleStateV1["players"][number] => {
    const top = topReason(book.sums.get(id));
    return [id, book.get(id), Math.min(tenure.get(id)!, 100), top.reason, Math.max(-200, Math.min(200, top.points)), top.otherPlayerId];
  });
  const opening = sealTieredMoraleState({ moraleVersion: TIERED_MORALE_STATE_VERSION, rulesVersion: TIERED_MORALE_RULES_VERSION, seasonNumber: n, players, captains: [], bonds: [] });
  const tracker = createTieredMoraleTracker(opening, { teams: input.teams, players: input.players, calendarYear: input.calendarYear });
  const spans: [string, string][] = [];
  for (const w of [...new Set(input.internationalCompletions.map((c) => c.windowIndex))].sort()) {
    const dates = input.internationalCompletions.filter((c) => c.windowIndex === w).map((c) => c.matchDate).sort();
    spans.push([dates[0]!, dates.at(-1)!]);
  }
  const squadOf = new Map(input.teams.map((t) => [t.teamId, t.squadIds]));
  applyTieredSeasonMatches(tracker, input.tierCompletions, input.internationalCompletions, (match) => {
    if (!spans.some(([from, to]) => from <= match.matchDayDate && match.matchDayDate <= to)) return new Set<string>();
    const picked = new Set(match.selectedTeams.flatMap((t) => t.playerIds));
    const out = new Set<string>();
    for (const t of match.selectedTeams) for (const id of squadOf.get(t.teamId) ?? []) if (!picked.has(id) && input.nationOf(id) !== null) out.add(id);
    return out;
  });
  const carry = tieredMoraleSeasonEnd({ morale: opening, tracker, teams: input.teams, freeAgentIds: [], end: input.end });
  const renewedIds = input.ledger.filter((l) => l.type === "CONTRACT_RENEWED" && l.seasonNumber === n + 1).map((l) => l.playerId);
  return tieredMoraleAfterRollover(carry, { renewedIds, nextClubOf: input.nextClubOf, bondLosses: false });
}
