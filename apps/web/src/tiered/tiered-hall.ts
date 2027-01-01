/**
 * The three-tier career's Hall of Fame, worked out in the career worker (docs/pavilion/step13/HALL_OF_FAME_DESIGN.md,
 * phase 2). It stores nothing: everything comes from what the career already keeps, so it opens any save the game opens.
 *
 * A finished season is read once, added to running sums and let go, so memory does not grow with the career. The user's
 * own tier keeps whole matches and no digests, so its catches are counted by opening those matches one at a time. The
 * sums are held for the session; a new match day adds only itself. Ratings read public scorecards, never a skill.
 */
import type { CareerMatchDigest } from "@lcxxvi/contracts";
import {
  tierFixturePlayed, type CompletedTieredSeasonRecord, type NationPack, type T20InternationalMatchCompletion, type T20TierMatchCompletion, type TieredOpeningState, type TieredSeasonCompletion,
} from "@lcxxvi/contracts/tiered";
import { isTieredMatchDaySave, tieredSaveOpening, type TieredCareerSaveState, type TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import {
  PAVILION_DISCIPLINES, PAVILION_INTERNATIONAL_NEEDED, createPavilionBuilder, deriveCareerMatchDigest, pavilionTierFactors,
  type PavilionBoard, type PavilionBuilder, type PavilionHall, type PavilionMatch, type PavilionPlayer, type PavilionSeason,
} from "@lcxxvi/projections";

export type HallPersonView = {
  name: string; role: string;
  /** Where the player is now, in a few words for the card. */
  now: string;
  /** Out of the game: retired, or cut from the free agents. */
  gone: "RETIRED" | "LEFT" | null;
  /** Whether the career's player page can show them: only players at a club have one. */
  hasPage: boolean;
  /** At the user's club today. */
  own: boolean;
};
export type HallTeamView = { teamId: string; name: string; colours: readonly string[] };
export type TieredHallView = { club: PavilionHall; international: PavilionHall; people: Record<string, HallPersonView>; teams: Record<string, HallTeamView> };

/** A match the hall reads. Every version of a played match has these fields. */
type Played = T20TierMatchCompletion | T20InternationalMatchCompletion;
type SeasonSource = {
  seasonNumber: number; calendarYear: number; complete: boolean;
  tiers: readonly (readonly TieredSeasonCompletion[])[]; internationals: readonly T20InternationalMatchCompletion[];
  digests: readonly CareerMatchDigest[]; kept: readonly string[];
};
const idOf = (c: Played) => ("internationalFixtureId" in c ? c.internationalFixtureId : c.fixtureId);
const matchOf = (c: Played, level: string): PavilionMatch => ({
  fixtureId: idOf(c), fixtureOrdinal: "internationalFixtureId" in c ? c.ordinal : c.fixtureOrdinal, matchDayDate: "internationalFixtureId" in c ? c.matchDate : c.matchDayDate,
  selectedTeams: c.selectedTeams as PavilionMatch["selectedTeams"], scorecard: c.scorecard, level,
});

/** What is remembered of the open career: the sums of its finished seasons, and the catches of the season under way. */
type Kept = {
  saveId: string; folded: string[]; club: PavilionBuilder; international: PavilionBuilder;
  /** This season's opened matches, by the hash of the result they belong to; null for one that could not be read. */
  opened: Map<string, CareerMatchDigest | null>;
  /** The roster pack of each finished season, which still names players the career has since dropped. */
  packs: Map<number, string>;
};

export function createTieredHall(repo: TieredWorldRepository, nationPack: NationPack, turn: () => Promise<void>) {
  let kept: Kept | null = null;

  async function openMatches(k: Kept, source: SeasonSource, step: () => void): Promise<Map<string, CareerMatchDigest>> {
    const digests = new Map(source.digests.map((d) => [d.fixtureId, d])), keep = new Set(source.kept);
    const matches: Played[] = [...source.tiers.flat().filter(tierFixturePlayed), ...source.internationals].filter((c) => keep.has(idOf(c)));
    for (const completion of matches) {
      const key = completion.sourceCompletionSha256;
      let digest = k.opened.get(key);
      if (digest === undefined) {
        const archive = await repo.loadMatchEventsToCount(k.saveId, idOf(completion), completion).catch(() => null);
        digest = archive && deriveCareerMatchDigest(archive as never, { ...completion, fixtureId: idOf(completion) } as never);
        if (archive && !("internationalFixtureId" in completion)) k.packs.set(source.seasonNumber, archive.rosterPackSha256);
        k.opened.set(key, digest);
        step();
        await turn();
      }
      if (digest) digests.set(digest.fixtureId, digest);
    }
    return digests;
  }
  async function add(k: Kept, source: SeasonSource, to: Pick<Kept, "club" | "international">, step: () => void): Promise<void> {
    const digests = await openMatches(k, source, step), { seasonNumber, calendarYear, complete } = source;
    const season = (matches: PavilionMatch[]): PavilionSeason => ({ seasonNumber, calendarYear, complete, matches });
    to.club.addSeason(season(source.tiers.flatMap((list, i) => list.filter(tierFixturePlayed).map((c) => matchOf(c, `tier-${i + 1}`)))), digests);
    to.international.addSeason(season(source.internationals.map((c) => matchOf(c, "international"))), digests);
  }

  /** Both halls of a save. `names` gives the names the career shows, by player id, before those in the save itself. */
  async function read(saveId: string, saved: TieredCareerSaveState, shown: TieredOpeningState, names: ReadonlyMap<string, string>, onProgress: (done: number, total: number) => void): Promise<TieredHallView> {
    const opening = tieredSaveOpening(saved), refs = opening.completedSeasons;
    const progress = isTieredMatchDaySave(saved) ? saved.progress : null;
    if (kept?.saveId !== saveId || kept.folded.some((sha, i) => refs[i]?.recordSha256 !== sha)) {
      const levels = pavilionTierFactors(opening.worldStateVersion);
      kept = {
        saveId, folded: [], club: createPavilionBuilder({ levels: levels.club }),
        international: createPavilionBuilder({ levels: levels.international, needed: PAVILION_INTERNATIONAL_NEEDED }), opened: new Map(), packs: new Map(),
      };
    }
    const k = kept, index = new Map(opening.seasonArchiveIndex.map((e) => [e.seasonId, e]));
    const current = progress?.keepRecords.filter((r) => r.keepsArchive).map((r) => r.fixtureId) ?? [];
    const total = refs.slice(k.folded.length).reduce((n, ref) => n + index.get(ref.seasonId)!.keptFixtureIds.length, 0) + current.length - k.opened.size;
    let done = 0;
    const step = () => { done += 1; if (done % 5 === 0) onProgress(Math.min(done, total), total); };
    if (total > 0) onProgress(0, total);
    for (const ref of refs.slice(k.folded.length)) {
      const record: CompletedTieredSeasonRecord = await repo.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256), entry = index.get(ref.seasonId)!;
      await add(k, {
        seasonNumber: record.seasonNumber, calendarYear: record.calendarYear, complete: true, tiers: record.tiers.map((t) => t.completedMatches as readonly TieredSeasonCompletion[]),
        internationals: record.internationalCompletions, digests: (await repo.loadDigestSet(saveId, entry)).digests, kept: entry.keptFixtureIds,
      }, k, step);
      k.folded.push(ref.recordSha256);
      k.opened.clear();
    }
    const now = { club: k.club.copy(), international: k.international.copy() };
    if (progress) {
      const due = opening.currentSeason.tiers.reduce((n, t) => n + t.schedule.fixtures.length, 0) + opening.currentSeason.calendar.fixtures.length;
      await add(k, {
        seasonNumber: opening.currentSeasonNumber, calendarYear: opening.currentCalendarYear, complete: progress.keepRecords.length === due,
        tiers: progress.tierCompletions as readonly (readonly TieredSeasonCompletion[])[], internationals: progress.internationalCompletions, digests: progress.digests, kept: current,
      }, now, step);
    }

    const world = shown.lifecycle.activeWorld, clubOf = new Map(world.teams.flatMap((t) => t.squadIds.map((id) => [id, t] as const)));
    const playing = new Map(world.players.map((p) => [p.playerId, p])), free = new Map(shown.economy.freeAgents.map((f) => [f.playerId, f]));
    const retired = new Map(opening.lifecycle.retiredPlayers.map((r) => [r.playerId, r]));
    const gone = { has: (id: string) => !playing.has(id) && !free.has(id) } as ReadonlySet<string>;
    const club = shorten(now.club.hall(gone)), international = shorten(now.international.hall(gone));
    const people: Record<string, HallPersonView> = {}, lost = new Map<string, number>();
    for (const p of [club, international].flatMap((hall) => PAVILION_DISCIPLINES.flatMap((d) => playersOf(hall.boards[d])))) {
      const id = p.playerId, at = clubOf.get(id), r = retired.get(id), player = playing.get(id) ?? free.get(id)?.player ?? r?.player;
      if (!player) lost.set(id, Math.max(lost.get(id) ?? 0, p.lastSeasonNumber));
      people[id] = {
        name: names.get(id) ?? player?.name ?? "Former player", role: player?.role ?? "BATTER",
        now: at ? `Plays for ${at.name}.` : r ? `Retired after the ${r.retiredCalendarYear} season, aged ${r.ageAtRetirement}.` : free.has(id) ? "Without a club." : "No longer in the game.",
        gone: r ? "RETIRED" : gone.has(id) ? "LEFT" : null, hasPage: at !== undefined, own: at !== undefined && at.teamId === opening.controlledTeamId,
      };
    }
    // A player cut from the free agents is in no list of the save; the squads of their last season still name them.
    for (const [season, sha] of k.packs) {
      const ids = [...lost].filter(([, last]) => last === season).map(([id]) => id);
      if (ids.length === 0) continue;
      const pack = await repo.loadRosterPack(saveId, sha).catch(() => null), found = new Map(pack?.world.players.map((p) => [p.playerId, p]));
      for (const id of ids) if (found.has(id)) Object.assign(people[id]!, { name: names.get(id) ?? found.get(id)!.name, role: found.get(id)!.role });
    }
    const teams = Object.fromEntries([
      ...world.teams.map((t): [string, HallTeamView] => [t.teamId, { teamId: t.teamId, name: t.name, colours: t.colours }]),
      ...nationPack.nations.map((n): [string, HallTeamView] => [n.nationId, { teamId: n.nationId, name: n.name, colours: n.colours }]),
    ]);
    return { club, international, people, teams };
  }
  return { read };
}
export type TieredHallReader = ReturnType<typeof createTieredHall>;

const playersOf = (board: PavilionBoard): readonly PavilionPlayer[] => [...board.greatestEver, ...board.greatestNow, ...board.provisional, ...(board.others ?? [])];

/** The page shows 50 names a list, and five who are close; everyone else stays in the worker. */
function shorten(hall: PavilionHall): PavilionHall {
  const boards = { ...hall.boards };
  for (const discipline of PAVILION_DISCIPLINES) {
    const board = hall.boards[discipline], done = (p: PavilionPlayer) => (discipline === "BOWLING" ? p.figures.ballsBowled : p.appearances);
    const lists = {
      greatestEver: board.greatestEver.slice(0, 50), greatestNow: board.greatestNow.slice(0, 50),
      provisional: board.greatestEver.length > 0 ? [] : [...board.provisional].sort((a, b) => done(b) - done(a) || b.rating - a.rating).slice(0, 5),
    };
    const listed = new Set(Object.values(lists).flat().map((p) => p.playerId)), named = new Set([...board.records, ...board.seasonLeaders.flatMap((s) => s.top)].map((p) => p.playerId));
    boards[discipline] = { ...board, ...lists, others: board.greatestEver.filter((p) => named.has(p.playerId) && !listed.has(p.playerId)) };
  }
  return { ...hall, boards };
}
