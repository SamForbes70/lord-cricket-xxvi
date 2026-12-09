import type { ManualUnavailability, Player, WorldPack } from "@lcxxvi/contracts";
import {
  INTERNATIONAL_CALL_UPS_VERSION, InternationalCallUpsCoreSchema, InternationalCallUpsSchema,
  type InternationalCallUpEntry, type InternationalCallUps, type InternationalT20Calendar, type InternationalWindow,
  type NationId, type NationPack, type TieredCareerDayState,
} from "@lcxxvi/contracts/tiered";
import { isBowlingCapable } from "@lcxxvi/data";
import { T20_TIERED_LEAGUE_COMPETITION } from "@lcxxvi/data/tiered";
import { createStateHasher } from "./determinism.js";
import {
  seasonXIV2BattingScore, seasonXIV2BowlingScore, selectSeasonXIV2, type SeasonXIV2Candidate,
} from "./fixture-policy-v2.js";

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
   * bytes.
   */
  fullerSearch?: Readonly<{ elevensTried: number }>;
}>;

/** Owner decision 25, layer 2: the most elevens the fuller search tries for one nation before it stops with an error. */
export const FULLER_SEARCH_ELEVEN_LIMIT = 20_000;

export type WindowCallUpResult = Readonly<{
  windowIndex: 1 | 2;
  squads: readonly NationalSquad[];
  entries: readonly InternationalCallUpEntry[];
  protectionHits: readonly ProtectionHit[];
}>;

/** Inputs for naming one window's squads, at the end of the naming day. */
export type NameWindowInput = Readonly<{
  world: Pick<WorldPack, "teams" | "players">;
  nationPack: NationPack;
  calendar: InternationalT20Calendar;
  windowIndex: 1 | 2;
  careerState: Pick<TieredCareerDayState, "currentDate" | "playerConditions" | "playerReadiness">;
  manualEntries?: readonly ManualUnavailability[];
  /**
   * Stage 3 part B: the nationalities of players created during the career (the nationality ledger), read where the
   * nation pack has no entry. Absent, only the pack is read (part A).
   */
  ledgerNationality?: Readonly<Record<string, string>>;
}>;

/** Names every nation's squad for one window, in nation id order, under club protection. */
export function nameWindowSquads(input: NameWindowInput): WindowCallUpResult {
  const intlWindow: InternationalWindow = input.calendar.windows[input.windowIndex - 1]!;
  assertCallUps(intlWindow.windowIndex === input.windowIndex, "WINDOW_INDEX");
  assertCallUps(input.careerState.currentDate === intlWindow.namingDate, "SQUADS_NAMED_ON_NAMING_DAY_ONLY");
  const manual = input.manualEntries ?? [];
  const byId = new Map(input.world.players.map((p) => [p.playerId, p]));
  const clubOf = new Map<string, string>();
  for (const team of input.world.teams) for (const id of team.squadIds) clubOf.set(id, team.teamId);
  const condition = new Map(input.careerState.playerConditions.map((c) => [c.playerId, c.fatigueBp]));
  const readiness = new Map(input.careerState.playerReadiness.map((r) => [r.playerId, r]));
  const candidate = (id: string): SeasonXIV2Candidate => ({
    player: byId.get(id)!,
    condition: { fatigueBp: condition.get(id) ?? 0, availability: "AVAILABLE", battingReadiness: readiness.get(id)?.batting ?? 0, bowlingReadiness: readiness.get(id)?.bowling ?? 0 },
  });
  const unavailableOnNaming = unavailablePlayerIds(intlWindow.namingDate, manual);
  const unavailableInWindow = unavailableDuring(intlWindow.unavailableFromDate, intlWindow.unavailableToDate, manual);
  // Each club's players available for the window, before any call-up; call-ups are removed as they are made.
  const clubAvailable = new Map<string, Set<string>>();
  for (const team of input.world.teams) clubAvailable.set(team.teamId, new Set(team.squadIds.filter((id) => !unavailableInWindow.has(id))));
  const protectionFailure = (playerId: string): ProtectionReason | null => {
    const club = clubAvailable.get(clubOf.get(playerId)!)!;
    const left = [...club].filter((id) => id !== playerId).map((id) => byId.get(id)!);
    if (left.length < RULES.clubProtection.minAvailablePlayers) return "MIN_AVAILABLE_PLAYERS";
    if (left.filter((p) => p.role === "KEEPER").length < RULES.clubProtection.minAvailableKeepers) return "NO_AVAILABLE_KEEPER";
    if (left.filter(isBowlingCapable).length < RULES.clubProtection.minBowlingCapable) return "MIN_BOWLING_CAPABLE";
    return null;
  };
  const squads: NationalSquad[] = [];
  const entries: InternationalCallUpEntry[] = [];
  const hits: ProtectionHit[] = [];
  const nationName = new Map(input.nationPack.nations.map((n) => [n.nationId, n.name]));
  for (const nationId of NATION_IDS) {
    const pool = [...clubOf.keys()]
      .filter((id) => (input.nationPack.nationality[id] ?? input.ledgerNationality?.[id]) === nationId && !unavailableOnNaming.has(id))
      .sort(codePointOrder);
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
        clubAvailable.get(clubOf.get(id)!)!.delete(id);
        taken.push(id);
      }
      // Undo the tentative removals; they are made for good only once the whole XI passes.
      for (const id of taken) clubAvailable.get(clubOf.get(id)!)!.add(id);
      if (!bad) return null;
      const club = clubOf.get(bad.id);
      return { ...bad, conflict: [...taken.filter((id) => clubOf.get(id) === club), bad.id] };
    };
    const hit = (playerId: string, reason: ProtectionReason): ProtectionHit =>
      ({ windowIndex: input.windowIndex, nationId, playerId, clubTeamId: clubOf.get(playerId)!, reason, stage: "ELEVEN" });

    // The pass-over rule (stage 3A): leave out the first violator and pick the eleven again.
    let excluded = new Set<string>();
    let elevenHits: ProtectionHit[] = [];
    let eleven: string[] | null = null;
    for (let attempt = 0; attempt <= pool.length; attempt += 1) {
      const xi = selectEleven(excluded);
      if (xi === null) break;
      const firstBad = firstViolation(xi);
      if (!firstBad) { eleven = xi; break; }
      excluded.add(firstBad.id);
      elevenHits.push(hit(firstBad.id, firstBad.reason));
    }
    let fullerSearch: NationalSquad["fullerSearch"];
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
        tried += 1;
        if (tried > FULLER_SEARCH_ELEVEN_LIMIT) {
          throw new Error(`INTERNATIONAL_SQUAD_SEARCH_LIMIT:${nationId}:window-${input.windowIndex}: no legal eleven within ${FULLER_SEARCH_ELEVEN_LIMIT} elevens tried`);
        }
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
        // Owner decision 25, layer 4 ends at 11: below a legal eleven there is no squad, and no forfeit rule exists.
        throw new Error(`INTERNATIONAL_SQUAD_BELOW_MINIMUM:${nationId}:window-${input.windowIndex}: no legal eleven under club protection (fuller search tried ${tried} elevens)`);
      }
    }
    hits.push(...elevenHits);
    for (const id of eleven) clubAvailable.get(clubOf.get(id)!)!.delete(id);
    const chosen = new Set(eleven);
    const tie = (a: string, b: string) => (condition.get(a) ?? 0) - (condition.get(b) ?? 0) || codePointOrder(a, b);
    const cover = (filter: (p: Readonly<Player>) => boolean, score: (c: SeasonXIV2Candidate) => number, stage: ProtectionHit["stage"]): string | null => {
      const ordered = pool.filter((id) => !chosen.has(id) && !excluded.has(id) && filter(byId.get(id)!))
        .sort((a, b) => score(candidate(b)) - score(candidate(a)) || tie(a, b));
      for (const id of ordered) {
        const reason = protectionFailure(id);
        if (reason === null) { chosen.add(id); clubAvailable.get(clubOf.get(id)!)!.delete(id); return id; }
        excluded.add(id);
        hits.push({ windowIndex: input.windowIndex, nationId, playerId: id, clubTeamId: clubOf.get(id)!, reason, stage });
      }
      return null;
    };
    const keeperCoverId = cover((p) => p.role === "KEEPER", seasonXIV2BattingScore, "KEEPER_COVER");
    const bowlerCoverId = cover(isBowlingCapable, seasonXIV2BowlingScore, "BOWLER_COVER");
    const playerIds = [...eleven, ...(keeperCoverId ? [keeperCoverId] : []), ...(bowlerCoverId ? [bowlerCoverId] : [])];
    const squadPlayers = playerIds.map((id) => byId.get(id)!);
    assertCallUps(squadPlayers.length >= RULES.nationMinimum.players && squadPlayers.some((p) => p.role === "KEEPER") &&
      squadPlayers.filter(isBowlingCapable).length >= RULES.nationMinimum.bowlingCapable, `NATION_MINIMUM:${nationId}`);
    squads.push({ nationId, windowIndex: input.windowIndex, playerIds, keeperCoverId, bowlerCoverId, ...(fullerSearch ? { fullerSearch } : {}) });
    for (const playerId of playerIds) {
      entries.push({
        playerId, startDate: intlWindow.unavailableFromDate, endDate: intlWindow.unavailableToDate,
        reason: `On international duty (${nationName.get(nationId)}), back for round ${intlWindow.returnRound}`,
        source: "INTERNATIONAL_CALL_UP", nationId, clubTeamId: clubOf.get(playerId)!, windowIndex: input.windowIndex,
      });
    }
  }
  return { windowIndex: input.windowIndex, squads, entries, protectionHits: hits };
}

/** The season's call-up record before any window is named. */
export function emptyInternationalCallUps(seasonId: string, calendar: InternationalT20Calendar): InternationalCallUps {
  const core = InternationalCallUpsCoreSchema.parse({ callUpsVersion: INTERNATIONAL_CALL_UPS_VERSION, seasonId, calendarSha256: calendar.calendarSha256, windowsNamed: [], entries: [] });
  return InternationalCallUpsSchema.parse({ ...core, callUpsSha256: hasher.hash(core) });
}

/** Appends one named window to the season's call-up record (windows in order, each once). */
export function withNamedWindow(callUps: InternationalCallUps, named: WindowCallUpResult): InternationalCallUps {
  assertCallUps(!callUps.windowsNamed.includes(named.windowIndex) && callUps.windowsNamed.length === named.windowIndex - 1, "WINDOW_ORDER");
  const { callUpsSha256, ...previous } = callUps;
  void callUpsSha256;
  const core = InternationalCallUpsCoreSchema.parse({ ...previous, windowsNamed: [...callUps.windowsNamed, named.windowIndex], entries: [...callUps.entries, ...named.entries] });
  return InternationalCallUpsSchema.parse({ ...core, callUpsSha256: hasher.hash(core) });
}

/** Checks a call-up record's hash and that no player is called up twice in a window. */
export function validateInternationalCallUps(input: unknown, calendar: InternationalT20Calendar): InternationalCallUps {
  const callUps = InternationalCallUpsSchema.parse(input);
  const { callUpsSha256, ...core } = callUps;
  assertCallUps(hasher.hash(InternationalCallUpsCoreSchema.parse(core)) === callUpsSha256, "CALL_UPS_HASH_MISMATCH");
  assertCallUps(callUps.calendarSha256 === calendar.calendarSha256, "CALENDAR_MISMATCH");
  for (const windowIndex of callUps.windowsNamed) {
    const ids = callUps.entries.filter((e) => e.windowIndex === windowIndex).map((e) => e.playerId);
    assertCallUps(new Set(ids).size === ids.length, "PLAYER_CALLED_UP_TWICE");
    const intlWindow = calendar.windows[windowIndex - 1]!;
    assertCallUps(callUps.entries.filter((e) => e.windowIndex === windowIndex).every((e) => e.startDate === intlWindow.unavailableFromDate && e.endDate === intlWindow.unavailableToDate), "CALL_UP_DATES");
  }
  return callUps;
}
