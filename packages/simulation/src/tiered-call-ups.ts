import type { ManualUnavailability, Player, WorldPack } from "@lcxxvi/contracts";
import {
  INTERNATIONAL_CALL_UPS_V2_VERSION, INTERNATIONAL_CALL_UPS_VERSION, INTERNATIONAL_T20_CALENDAR_V2_VERSION, InternationalCallUpsCoreSchema, InternationalCallUpsSchema,
  InternationalCallUpsV2CoreSchema, InternationalCallUpsV2Schema, type AnyInternationalCallUps, type AnyInternationalT20Calendar, type AnyNationPack, type InternationalCallUpEntry, type InternationalWindow,
  type NationId, type TieredCareerDayState,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { REAL_SELECTION_RULE, T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import {
  seasonXIV2BattingScore, seasonXIV2BowlingScore, selectSeasonXIV2, type SeasonXIV2Candidate,
} from "./fixture-policy-v2.js";
import { isNationalJunior, type NationalForm } from "./tiered-real-nations.js";

/**
 * Plan step 5, stage 3 part A: national squads, the club-protection rule and club availability during windows
 * (docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md, sections 6.3 and 6.4).
 *
 * The squad of 13: career fixture policy V2's eleven (`selectSeasonXIV2`, the same skills, condition and ties), then the
 * best remaining keeper (batting value, as policy V2 picks its keeper), then the best remaining bowling-capable player
 * (bowling value). Club protection: a player is passed over, and the next in the rule's order taken, if calling them up
 * would leave their club, for the window, with fewer than 14 available players, no available keeper or fewer than six
 * bowling-capable players. Nations are named in nation id order. No randomness.
 *
 * Stage 3 part B2 (owner decision 25 of 9 December 2026, layers 2 and 4): where the pass-over rule cannot name a legal
 * eleven, a fuller search finds one if any exists (breadth first over the players left out, fewest first). Where the
 * pass-over rule succeeds its squad is kept, byte for byte. The covers stay optional, so a squad can be short, down to
 * 11; a nation with no legal eleven stops the season with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`.
 *
 * Stage 5C (docs/pavilion/step5/STAGE5C_CALLUP_FIX.md): naming finishes whenever a legal naming of the window exists.
 * Everything above runs first, unchanged, so every window it names keeps its bytes. Only where it would stop:
 * - if the nation still has a legal eleven given the nations named before it (an exact check over the clubs' room,
 *   `legalElevensExist`), a guided search finds one in a bounded number of steps (`guidedEleven`);
 * - if it has none, the whole window is named again, in nation id order, with each nation's eleven and covers chosen
 *   so that every later nation can still name a legal eleven (the joint naming);
 * - if no legal naming of the window exists at all, it stops with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`, as before.
 *
 * The availability pack `LC_T20_AVAILABILITY_PACK_V1` is not touched: selection reads one combined list, the manual
 * entries (shape `ManualUnavailability`) and the call-up entries, by `unavailablePlayerIds`.
 */
const hasher = createStateHasher();
const RULES = T20_TIERED_LEAGUE_COMPETITION.internationals;
const NATION_IDS: readonly NationId[] = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"];
const codePointOrder = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function assertCallUps(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`INVALID_INTERNATIONAL_CALL_UPS: ${code}`);
}

/** An entry of the combined availability list: a manual entry or a call-up (both carry player and inclusive dates). */
export type AvailabilityEntry = Pick<ManualUnavailability, "playerId" | "startDate" | "endDate">;

/** Players unavailable on `date` under the combined list (inclusive dates, as the eight-team availability check). */
export function unavailablePlayerIds(date: string, ...lists: readonly (readonly AvailabilityEntry[])[]): Set<string> {
  const out = new Set<string>();
  for (const list of lists) for (const entry of list) if (entry.startDate <= date && date <= entry.endDate) out.add(entry.playerId);
  return out;
}

/** Players unavailable on any day of [from, to] under the combined list. */
export function unavailableDuring(from: string, to: string, ...lists: readonly (readonly AvailabilityEntry[])[]): Set<string> {
  const out = new Set<string>();
  for (const list of lists) for (const entry of list) if (entry.startDate <= to && from <= entry.endDate) out.add(entry.playerId);
  return out;
}

export type ProtectionReason = "MIN_AVAILABLE_PLAYERS" | "NO_AVAILABLE_KEEPER" | "MIN_BOWLING_CAPABLE";

/** A player the protection rule passed over. */
export type ProtectionHit = Readonly<{ windowIndex: 1 | 2; nationId: NationId; playerId: string; clubTeamId: string; reason: ProtectionReason; stage: "ELEVEN" | "KEEPER_COVER" | "BOWLER_COVER" }>;

export type NationalSquad = Readonly<{
  nationId: NationId; windowIndex: 1 | 2; playerIds: readonly string[]; keeperCoverId: string | null; bowlerCoverId: string | null;
  /**
   * Present only when the pass-over rule could not name a legal eleven and the fuller search did (owner decision 25,
   * layer 2): how many elevens the search tried. Absent otherwise, so a season the pass-over rule names alone keeps its
   * bytes. Stage 5C: where the fuller search reached its limit, the elevens it tried plus those of the guided search;
   * in a window named jointly, present on every squad, with the elevens the guided search tried for that nation.
   */
  fullerSearch?: Readonly<{ elevensTried: number }>;
  /** World state V28 only: the player aged 18 to 21 in the fourteenth place, or null. */
  juniorId?: string | null;
}>;

/** Owner decision 25, layer 2: the most elevens the fuller search tries for one nation before it stops with an error. */
export const FULLER_SEARCH_ELEVEN_LIMIT = 20_000;

export type WindowCallUpResult = Readonly<{
  windowIndex: 1 | 2;
  squads: readonly NationalSquad[];
  entries: readonly InternationalCallUpEntry[];
  protectionHits: readonly ProtectionHit[];
}>;

/** World state V28 (owner decision 275): what the real nations' naming adds to the rules above. Absent, every rule is as it was. */
export type RealNationNaming = Readonly<{
  /** The nations in the order they name: fewest club players first. */
  order: readonly NationId[];
  nationOf: (playerId: string) => NationId | null;
  /** The home-based players of the nations that have them. No club misses one, so club protection never passes one over. */
  home: ReadonlyMap<NationId, readonly Player[]>;
  form: ReadonlyMap<string, NationalForm>;
}>;

/** Inputs for naming one window's squads, at the end of the naming day. */
export type NameWindowInput = Readonly<{
  world: Pick<WorldPack, "teams" | "players">;
  nationPack: AnyNationPack;
  calendar: AnyInternationalT20Calendar;
  windowIndex: 1 | 2;
  careerState: Pick<TieredCareerDayState, "currentDate" | "playerConditions" | "playerReadiness">;
  manualEntries?: readonly ManualUnavailability[];
  /**
   * Stage 3 part B: the nationalities of players created during the career (the nationality ledger), read where the
   * nation pack has no entry. Absent, only the pack is read (part A).
   */
  ledgerNationality?: Readonly<Record<string, string>>;
  real?: RealNationNaming;
  /** Tests only: a lower limit for the fuller search, to reach the stage 5C guided search cheaply. The game never sets it. */
  fullerSearchElevenLimit?: number;
}>;

/** Stage 5C: a nation has no legal eleven given the nations named before it; the window is named jointly instead. */
class NoLegalElevenAfterEarlierNations extends Error {}

/**
 * Names every nation's squad for one window, in nation id order, under club protection.
 *
 * Stage 5C: the stage 3 naming runs first. Only if one nation has no legal eleven left after the nations before it is
 * the window named again jointly (each choice keeping every later nation able to name a legal eleven); and only if no
 * joint naming exists does it stop, with `INTERNATIONAL_SQUAD_BELOW_MINIMUM`.
 */
export function nameWindowSquads(input: NameWindowInput): WindowCallUpResult {
  try {
    return nameWindow(input, false);
  } catch (error) {
    if (!(error instanceof NoLegalElevenAfterEarlierNations)) throw error;
    return nameWindow(input, true);
  }
}

/** Stage 5C: how a player counts towards the protection floors and a nation's minimum (the kinds are disjoint). */
export type RoomKind = 0 | 1 | 2;
const KIND_KEEPER: RoomKind = 0;
const KIND_BOWLER: RoomKind = 1;
const KIND_OTHER: RoomKind = 2;
export const roomKind = (p: Readonly<Pick<Player, "role" | "bowlingStyle">>): RoomKind => (p.role === "KEEPER" ? KIND_KEEPER : isBowlingCapable(p) ? KIND_BOWLER : KIND_OTHER);

/** Stage 5C: a club's players available for the window, by kind (after the call-ups made so far). */
export type ClubRoom = Readonly<{ teamId: string; available: number; keepers: number; bowlingCapable: number }>;
/** Stage 5C: one nation's candidates: the club each is at (null if already unavailable to it for the window) and kind. */
export type NationCandidates = readonly Readonly<{ clubTeamId: string | null; kind: RoomKind }>[];

/**
 * Stage 5C: whether every listed nation can name a legal eleven at once (11 players, a keeper and five bowling-capable
 * players), every club keeping its protection floors. Exact: the floors and the eleven's needs depend only on how many
 * players of each kind leave each club, so this is a flow problem (each nation sends 11 units: one through its
 * keepers, five through its bowling-capable players, five through any; each club passes at most its spare players,
 * spare keepers and spare bowling-capable players). It is integral, so the maximum flow reaches 11 a nation exactly
 * when such elevens exist. A candidate who is already unavailable to the club for the window uses none of its room.
 * Edmonds-Karp over a fixed node order: deterministic, at most 11 augmenting paths a nation.
 */
export function legalElevensExist(clubs: readonly ClubRoom[], nations: readonly NationCandidates[]): boolean {
  const need = RULES.nationMinimum;
  const free = need.players - need.keepers - need.bowlingCapable;
  // Edges in pairs: edge e runs to head[e] with room left[e]; e ^ 1 is its reverse.
  const head: number[] = [];
  const left: number[] = [];
  const adjacency: number[][] = [];
  const node = () => { adjacency.push([]); return adjacency.length - 1; };
  const edge = (from: number, to: number, cap: number) => {
    if (cap <= 0) return;
    adjacency[from]!.push(head.length); head.push(to); left.push(cap);
    adjacency[to]!.push(head.length); head.push(from); left.push(0);
  };
  const UNBOUNDED = need.players * Math.max(1, nations.length);
  const source = node();
  const sink = node();
  const clubNode = new Map<string, { total: number; kinds: number[] }>();
  for (const club of clubs) {
    const total = node();
    const kinds = [node(), node(), node()];
    edge(kinds[KIND_KEEPER]!, total, club.keepers - RULES.clubProtection.minAvailableKeepers);
    edge(kinds[KIND_BOWLER]!, total, club.bowlingCapable - RULES.clubProtection.minBowlingCapable);
    edge(kinds[KIND_OTHER]!, total, UNBOUNDED);
    edge(total, sink, club.available - RULES.clubProtection.minAvailablePlayers);
    clubNode.set(club.teamId, { total, kinds });
  }
  for (const candidates of nations) {
    const demand = [node(), node(), node()];
    const any = node();
    edge(source, demand[KIND_KEEPER]!, need.keepers);
    edge(source, demand[KIND_BOWLER]!, need.bowlingCapable);
    edge(source, any, free);
    // Supply: count the candidates by (club, kind); unavailable ones go straight to the sink.
    const counts = new Map<string, number>();
    for (const c of candidates) {
      const key = `${c.clubTeamId ?? ""}\u0000${c.kind}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const key of [...counts.keys()].sort(codePointOrder)) {
      const [clubTeamId, kindText] = key.split("\u0000") as [string, string];
      const kind = Number(kindText) as RoomKind;
      const supply = node();
      const club = clubTeamId === "" ? undefined : clubNode.get(clubTeamId);
      if (clubTeamId !== "" && !club) continue;
      edge(supply, club ? club.kinds[kind]! : sink, counts.get(key)!);
      if (kind !== KIND_OTHER) edge(demand[kind]!, supply, UNBOUNDED);
      edge(any, supply, UNBOUNDED);
    }
  }
  const target = need.players * nations.length;
  let flow = 0;
  while (flow < target) {
    const via = new Array<number>(adjacency.length).fill(-1);
    const seen = new Array<boolean>(adjacency.length).fill(false);
    seen[source] = true;
    const queue = [source];
    for (let q = 0; q < queue.length && !seen[sink]; q += 1) {
      const at = queue[q]!;
      for (const e of adjacency[at]!) {
        const to = head[e]!;
        if (left[e]! > 0 && !seen[to]) { seen[to] = true; via[to] = e; queue.push(to); }
      }
    }
    if (!seen[sink]) break;
    let push = Number.MAX_SAFE_INTEGER;
    for (let at = sink; at !== source; at = head[via[at]! ^ 1]!) push = Math.min(push, left[via[at]!]!);
    for (let at = sink; at !== source; at = head[via[at]! ^ 1]!) { left[via[at]!] = left[via[at]!]! - push; left[via[at]! ^ 1] = left[via[at]! ^ 1]! + push; }
    flow += push;
  }
  return flow >= target;
}

/** Stage 5C: the most steps the guided search can take for one nation (one more player left out each step). */
export const GUIDED_SEARCH_STEP_LIMIT = 500;

function nameWindow(input: NameWindowInput, joint: boolean): WindowCallUpResult {
  const intlWindow: InternationalWindow = input.calendar.windows[input.windowIndex - 1]!;
  assertCallUps(intlWindow.windowIndex === input.windowIndex, "WINDOW_INDEX");
  assertCallUps(input.careerState.currentDate === intlWindow.namingDate, "SQUADS_NAMED_ON_NAMING_DAY_ONLY");
  const manual = input.manualEntries ?? [];
  const { real } = input;
  const order = real?.order ?? NATION_IDS;
  const byId = new Map([...input.world.players, ...(real ? [...real.home.values()].flat() : [])].map((p) => [p.playerId, p]));
  const clubOf = new Map<string, string>();
  for (const team of input.world.teams) for (const id of team.squadIds) clubOf.set(id, team.teamId);
  const condition = new Map(input.careerState.playerConditions.map((c) => [c.playerId, c.fatigueBp]));
  const readiness = new Map(input.careerState.playerReadiness.map((r) => [r.playerId, r]));
  // Real nations: a club player's form and a club player's preference join readiness, which the policy already adds to each rating.
  const club = (id: string) => (real && clubOf.has(id) ? REAL_SELECTION_RULE.clubPoints : 0);
  const candidate = (id: string): SeasonXIV2Candidate => ({
    player: byId.get(id)!,
    condition: {
      fatigueBp: condition.get(id) ?? 0, availability: "AVAILABLE", battingReadiness: (readiness.get(id)?.batting ?? 0) + (real?.form.get(id)?.batting ?? 0) + club(id),
      bowlingReadiness: (readiness.get(id)?.bowling ?? 0) + (real?.form.get(id)?.bowling ?? 0) + club(id),
    },
  });
  // A home-based player has no club to leave.
  const leave = (id: string): boolean => clubAvailable.get(clubOf.get(id) ?? "")?.delete(id) ?? false;
  const goBack = (id: string) => { clubAvailable.get(clubOf.get(id) ?? "")?.add(id); };
  const unavailableOnNaming = unavailablePlayerIds(intlWindow.namingDate, manual);
  const unavailableInWindow = unavailableDuring(intlWindow.unavailableFromDate, intlWindow.unavailableToDate, manual);
  // Each club's players available for the window, before any call-up; call-ups are removed as they are made.
  const clubAvailable = new Map<string, Set<string>>();
  for (const team of input.world.teams) clubAvailable.set(team.teamId, new Set(team.squadIds.filter((id) => !unavailableInWindow.has(id))));
  const protectionFailure = (playerId: string): ProtectionReason | null => {
    const room = clubAvailable.get(clubOf.get(playerId) ?? "");
    if (!room) return null;
    const left = [...room].filter((id) => id !== playerId).map((id) => byId.get(id)!);
    if (left.length < RULES.clubProtection.minAvailablePlayers) return "MIN_AVAILABLE_PLAYERS";
    if (left.filter((p) => p.role === "KEEPER").length < RULES.clubProtection.minAvailableKeepers) return "NO_AVAILABLE_KEEPER";
    if (left.filter(isBowlingCapable).length < RULES.clubProtection.minBowlingCapable) return "MIN_BOWLING_CAPABLE";
    return null;
  };
  const squads: NationalSquad[] = [];
  const entries: InternationalCallUpEntry[] = [];
  const hits: ProtectionHit[] = [];
  const nationName = new Map(input.nationPack.nations.map((n) => [n.nationId, n.name]));
  const pools = new Map<NationId, string[]>();
  const poolOf = (nationId: NationId) => {
    let pool = pools.get(nationId);
    if (!pool) {
      const nationOf = real?.nationOf ?? ((id: string) => input.nationPack.nationality[id] ?? input.ledgerNationality?.[id]);
      pool = [...[...clubOf.keys()].filter((id) => nationOf(id) === nationId && !unavailableOnNaming.has(id)), ...(real?.home.get(nationId) ?? []).map((p) => p.playerId)]
        .sort(codePointOrder);
      pools.set(nationId, pool);
    }
    return pool;
  };
  // Stage 5C: the exact check over the clubs' room as it stands (after the call-ups made so far).
  const clubRooms = (): ClubRoom[] => input.world.teams.map((team) => {
    const ids = [...clubAvailable.get(team.teamId)!].map((id) => byId.get(id)!);
    return { teamId: team.teamId, available: ids.length, keepers: ids.filter((p) => roomKind(p) === KIND_KEEPER).length, bowlingCapable: ids.filter((p) => roomKind(p) === KIND_BOWLER).length };
  });
  const candidatesOf = (ids: readonly string[]): NationCandidates => ids.map((id) => {
    const clubTeamId = clubOf.get(id) ?? null;
    return { clubTeamId: clubTeamId !== null && clubAvailable.get(clubTeamId)!.has(id) ? clubTeamId : null, kind: roomKind(byId.get(id)!) };
  });
  const legalNamingExists = (current: readonly string[] | null, later: readonly NationId[]) =>
    legalElevensExist(clubRooms(), [...(current ? [candidatesOf(current)] : []), ...later.map((n) => candidatesOf(poolOf(n)))]);
  /** Whether the later nations can still name legal elevens once `ids` are called up (they are put back after). */
  const laterStillLegal = (ids: readonly string[], later: readonly NationId[]) => {
    if (later.length === 0) return true;
    const taken = ids.filter(leave);
    const ok = legalNamingExists(null, later);
    for (const id of taken) goBack(id);
    return ok;
  };
  if (joint && !legalNamingExists(null, order)) {
    // No joint naming exists: name the first nation that cannot join the nations before it (owner decision 25 ends at 11).
    const first = order.find((_, i) => !legalNamingExists(null, order.slice(0, i + 1)))!;
    throw new Error(`INTERNATIONAL_SQUAD_BELOW_MINIMUM:${first}:window-${input.windowIndex}: no legal eleven under club protection (no joint naming of nations ${order[0]} to ${first} exists)`);
  }
  for (const nationId of order) {
    const pool = poolOf(nationId);
    const later = joint ? order.slice(order.indexOf(nationId) + 1) : [];
    const selectEleven = (left: ReadonlySet<string>): string[] | null => {
      try {
        return [...selectSeasonXIV2(nationId, pool.filter((id) => !left.has(id)).map(candidate)).playerIds];
      } catch {
        return null;
      }
    };
    /**
     * The first player of the XI whose call-up breaks their club's floor, judged with the earlier players of this XI
     * already taken from their clubs; and the conflict: that player with the earlier XI players of the same club. A
     * legal squad cannot hold the whole conflict, since the club cannot release all of it.
     */
    const firstViolation = (xi: readonly string[]) => {
      const taken: string[] = [];
      let bad: { id: string; reason: ProtectionReason } | null = null;
      for (const id of xi) {
        const reason = protectionFailure(id);
        if (reason !== null) { bad = { id, reason }; break; }
        leave(id);
        taken.push(id);
      }
      // Undo the tentative removals; they are made for good only once the whole XI passes.
      for (const id of taken) goBack(id);
      if (!bad) return null;
      const club = clubOf.get(bad.id);
      return { ...bad, conflict: [...taken.filter((id) => clubOf.get(id) === club), bad.id] };
    };
    const hit = (playerId: string, reason: ProtectionReason): ProtectionHit =>
      ({ windowIndex: input.windowIndex, nationId, playerId, clubTeamId: clubOf.get(playerId)!, reason, stage: "ELEVEN" });
    /**
     * Stage 5C, the guided search: policy V2's eleven of the players not left out; if it breaks a club's floor, one
     * member of the conflict is left out (the violator first, as the pass-over rule does, then the others in order);
     * if it is legal but would leave a later nation with no legal eleven (joint naming only), one of its players is
     * left out (last in its order first). Each step takes the first way out after which a legal naming still exists
     * (`legalNamingExists`). One always does: a legal eleven of the remaining players cannot hold the whole conflict,
     * nor be this very eleven, so it lacks one of them. Each step leaves out one more player, so the search ends within
     * `pool.length - 10` elevens, with no dead ends and no randomness. Called only where a legal naming exists.
     */
    const guidedEleven = (laterNations: readonly NationId[]) => {
      const left: string[] = [];
      const pathHits: ProtectionHit[] = [];
      for (let tried = 1; tried <= GUIDED_SEARCH_STEP_LIMIT; tried += 1) {
        const leftSet = new Set(left);
        const xi = selectEleven(leftSet);
        assertCallUps(xi !== null, `GUIDED_SEARCH_NO_ELEVEN:${nationId}`);
        const bad = firstViolation(xi);
        if (!bad && laterStillLegal(xi, laterNations)) return { eleven: xi, left, hits: pathHits, tried };
        const ways = bad
          ? [bad.id, ...bad.conflict.filter((id) => id !== bad.id)].map((id) => ({ id, hit: hit(id, bad.reason) as ProtectionHit | null }))
          : [...xi].reverse().map((id) => ({ id, hit: null }));
        const way = ways.find((w) => legalNamingExists(pool.filter((id) => !leftSet.has(id) && id !== w.id), laterNations));
        assertCallUps(way !== undefined, `GUIDED_SEARCH_DEAD_END:${nationId}`);
        left.push(way.id);
        if (way.hit) pathHits.push(way.hit);
      }
      throw new Error(`INVALID_INTERNATIONAL_CALL_UPS: GUIDED_SEARCH_STEP_LIMIT:${nationId}`);
    };

    // The pass-over rule (stage 3A): leave out the first violator and pick the eleven again.
    let excluded = new Set<string>();
    let elevenHits: ProtectionHit[] = [];
    let eleven: string[] | null = null;
    let fullerSearch: NationalSquad["fullerSearch"];
    if (joint) {
      // Stage 5C, joint naming: every nation by the guided search, keeping the later nations able to name an eleven.
      // Every squad of a jointly named window records the search, so such a window can be told from the saved squads.
      const found = guidedEleven(later);
      eleven = found.eleven;
      excluded = new Set(found.left);
      elevenHits = found.hits;
      fullerSearch = { elevensTried: found.tried };
    }
    for (let attempt = 0; !joint && attempt <= pool.length; attempt += 1) {
      const xi = selectEleven(excluded);
      if (xi === null) break;
      const firstBad = firstViolation(xi);
      if (!firstBad) { eleven = xi; break; }
      excluded.add(firstBad.id);
      elevenHits.push(hit(firstBad.id, firstBad.reason));
    }
    if (!eleven) {
      // Owner decision 25, layer 2: the fuller search, only where the pass-over rule fails. Breadth first over the sets
      // of players left out, fewest first: a set whose eleven breaks a floor branches on each member of the conflict.
      // It tries every way out of every conflict, so if any legal eleven exists it finds one, closest to policy V2's.
      type Node = { left: string[]; hits: ProtectionHit[] };
      const queue: Node[] = [{ left: [], hits: [] }];
      const seen = new Set<string>([""]);
      let tried = 0;
      while (queue.length > 0 && eleven === null) {
        const node = queue.shift()!;
        // Stage 5C: at the limit the search stops and the guided search below takes over (before, the season stopped
        // here with INTERNATIONAL_SQUAD_SEARCH_LIMIT).
        if (tried >= (input.fullerSearchElevenLimit ?? FULLER_SEARCH_ELEVEN_LIMIT)) break;
        tried += 1;
        const xi = selectEleven(new Set(node.left));
        if (xi === null) continue;
        const bad = firstViolation(xi);
        if (!bad) { eleven = xi; excluded = new Set(node.left); elevenHits = node.hits; fullerSearch = { elevensTried: tried }; break; }
        for (const id of bad.conflict) {
          const left = [...node.left, id];
          const key = [...left].sort(codePointOrder).join(",");
          if (seen.has(key)) continue;
          seen.add(key);
          queue.push({ left, hits: [...node.hits, hit(id, bad.reason)] });
        }
      }
      if (!eleven) {
        // Stage 5C: no legal eleven within the limit, or none at all. With none left after the earlier nations the
        // window is named jointly (owner decision 25, layer 4 still ends at 11: no forfeit rule exists); otherwise the
        // guided search finds one in a bounded number of steps.
        if (!legalNamingExists(pool, [])) throw new NoLegalElevenAfterEarlierNations(nationId);
        const found = guidedEleven([]);
        eleven = found.eleven;
        excluded = new Set(found.left);
        elevenHits = found.hits;
        fullerSearch = { elevensTried: tried + found.tried };
      }
    }
    hits.push(...elevenHits);
    for (const id of eleven) leave(id);
    const chosen = new Set(eleven);
    const tie = (a: string, b: string) => (condition.get(a) ?? 0) - (condition.get(b) ?? 0) || codePointOrder(a, b);
    const cover = (filter: (p: Readonly<Player>) => boolean, score: (c: SeasonXIV2Candidate) => number, stage: ProtectionHit["stage"] | null): string | null => {
      const ordered = pool.filter((id) => !chosen.has(id) && !excluded.has(id) && filter(byId.get(id)!))
        .sort((a, b) => score(candidate(b)) - score(candidate(a)) || tie(a, b));
      for (const id of ordered) {
        const reason = protectionFailure(id);
        // Stage 5C, joint naming: a cover that would leave a later nation with no legal eleven is not taken.
        if (reason === null && joint && !laterStillLegal([id], later)) continue;
        if (reason === null) { chosen.add(id); leave(id); return id; }
        excluded.add(id);
        if (stage) hits.push({ windowIndex: input.windowIndex, nationId, playerId: id, clubTeamId: clubOf.get(id)!, reason, stage });
      }
      return null;
    };
    const keeperCoverId = cover((p) => p.role === "KEEPER", seasonXIV2BattingScore, "KEEPER_COVER");
    const bowlerCoverId = cover(isBowlingCapable, seasonXIV2BowlingScore, "BOWLER_COVER");
    // Owner decision 275: a fourteenth place for the best player aged 18 to 21 not already picked, on what they do best.
    const juniorId = real
      ? cover((p) => isNationalJunior(p.birthDate, intlWindow.namingDate), (c) => Math.max(seasonXIV2BattingScore(c) * 3, isBowlingCapable(c.player) ? seasonXIV2BowlingScore(c) * 4 : 0), null)
      : null;
    const playerIds = [...eleven, ...(keeperCoverId ? [keeperCoverId] : []), ...(bowlerCoverId ? [bowlerCoverId] : []), ...(juniorId ? [juniorId] : [])];
    const squadPlayers = playerIds.map((id) => byId.get(id)!);
    assertCallUps(squadPlayers.length >= RULES.nationMinimum.players && squadPlayers.some((p) => p.role === "KEEPER") &&
      squadPlayers.filter(isBowlingCapable).length >= RULES.nationMinimum.bowlingCapable, `NATION_MINIMUM:${nationId}`);
    squads.push({ nationId, windowIndex: input.windowIndex, playerIds, keeperCoverId, bowlerCoverId, ...(fullerSearch ? { fullerSearch } : {}), ...(real ? { juniorId } : {}) });
    for (const playerId of playerIds) {
      if (!clubOf.has(playerId)) continue;
      entries.push({
        playerId, startDate: intlWindow.unavailableFromDate, endDate: intlWindow.unavailableToDate,
        reason: `On international duty (${nationName.get(nationId)}), back for round ${intlWindow.returnRound}`,
        source: "INTERNATIONAL_CALL_UP", nationId, clubTeamId: clubOf.get(playerId)!, windowIndex: input.windowIndex,
      });
    }
  }
  // The record keeps nation id order whatever order they named in. Without real nations the two are the same.
  const byNation = (a: { nationId: string }, b: { nationId: string }) => codePointOrder(a.nationId, b.nationId);
  return { windowIndex: input.windowIndex, squads: squads.sort(byNation), entries: entries.sort(byNation), protectionHits: hits };
}

/** The season's call-up record before any window is named. */
export function emptyInternationalCallUps(seasonId: string, calendar: AnyInternationalT20Calendar): AnyInternationalCallUps {
  const real = calendar.calendarVersion === INTERNATIONAL_T20_CALENDAR_V2_VERSION;
  return sealCallUps({ callUpsVersion: real ? INTERNATIONAL_CALL_UPS_V2_VERSION : INTERNATIONAL_CALL_UPS_VERSION, seasonId, calendarSha256: calendar.calendarSha256, windowsNamed: [], entries: [] });
}

/** A call-up record of either version, parsed and sealed. */
function sealCallUps(input: Readonly<{ callUpsVersion: string }> & Record<string, unknown>): AnyInternationalCallUps {
  if (input.callUpsVersion === INTERNATIONAL_CALL_UPS_V2_VERSION) {
    const core = InternationalCallUpsV2CoreSchema.parse(input);
    return InternationalCallUpsV2Schema.parse({ ...core, callUpsSha256: hasher.hash(core) });
  }
  const core = InternationalCallUpsCoreSchema.parse(input);
  return InternationalCallUpsSchema.parse({ ...core, callUpsSha256: hasher.hash(core) });
}

/** Appends one named window to the season's call-up record (windows in order, each once). */
export function withNamedWindow(callUps: AnyInternationalCallUps, named: WindowCallUpResult): AnyInternationalCallUps {
  assertCallUps(!callUps.windowsNamed.includes(named.windowIndex) && callUps.windowsNamed.length === named.windowIndex - 1, "WINDOW_ORDER");
  const { callUpsSha256, ...previous } = callUps;
  void callUpsSha256;
  return sealCallUps({ ...previous, windowsNamed: [...callUps.windowsNamed, named.windowIndex], entries: [...callUps.entries, ...named.entries] });
}

/** Checks a call-up record's hash and that no player is called up twice in a window. */
export function validateInternationalCallUps(input: unknown, calendar: AnyInternationalT20Calendar): AnyInternationalCallUps {
  const real = calendar.calendarVersion === INTERNATIONAL_T20_CALENDAR_V2_VERSION;
  const callUps = real ? InternationalCallUpsV2Schema.parse(input) : InternationalCallUpsSchema.parse(input);
  const { callUpsSha256, ...core } = callUps;
  assertCallUps(hasher.hash((real ? InternationalCallUpsV2CoreSchema : InternationalCallUpsCoreSchema).parse(core)) === callUpsSha256, "CALL_UPS_HASH_MISMATCH");
  assertCallUps(callUps.calendarSha256 === calendar.calendarSha256, "CALENDAR_MISMATCH");
  for (const windowIndex of callUps.windowsNamed) {
    const ids = callUps.entries.filter((e) => e.windowIndex === windowIndex).map((e) => e.playerId);
    assertCallUps(new Set(ids).size === ids.length, "PLAYER_CALLED_UP_TWICE");
    const intlWindow = calendar.windows[windowIndex - 1]!;
    assertCallUps(callUps.entries.filter((e) => e.windowIndex === windowIndex).every((e) => e.startDate === intlWindow.unavailableFromDate && e.endDate === intlWindow.unavailableToDate), "CALL_UP_DATES");
  }
  return callUps;
}
