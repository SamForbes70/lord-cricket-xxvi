/** Reads a stored career's finished seasons for the Hall of Fame's measuring scripts. */
import type { CareerMatchDigest } from "@lcxxvi/contracts";
import { tierFixturePlayed, type T20InternationalMatchCompletion, type T20TierMatchCompletion, type TieredSeasonCompletion } from "@lcxxvi/contracts/tiered";
import { TieredWorldRepository, tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import { deriveCareerMatchDigest, type PavilionMatch } from "@lcxxvi/projections";
import { DiskTieredWorldStore } from "../../step5/disk-tiered-store.js";

export type StoredSeason = { seasonNumber: number; calendarYear: number; clubs: PavilionMatch[]; internationals: PavilionMatch[]; digests: Map<string, CareerMatchDigest> };

/** `withKept` opens the matches kept whole too, for their catches; batting and bowling do not need it. */
export async function* storedSeasons(root: string, saveId: string, withKept: (seasonNumber: number) => boolean): AsyncGenerator<StoredSeason> {
  const repo = new TieredWorldRepository(new DiskTieredWorldStore(root)), loaded = await repo.load(saveId);
  if (!loaded) throw new Error(`no career in ${root}`);
  const opening = tieredSaveOpening(loaded.state);
  for (const ref of opening.completedSeasons) {
    const record = await repo.loadCompletedSeason(saveId, ref.seasonId, ref.recordSha256), entry = opening.seasonArchiveIndex.find((e) => e.seasonId === ref.seasonId)!;
    const digests = new Map((await repo.loadDigestSet(saveId, entry)).digests.map((d) => [d.fixtureId, d]));
    const played = record.tiers.map((t) => (t.completedMatches as readonly TieredSeasonCompletion[]).filter(tierFixturePlayed) as T20TierMatchCompletion[]);
    const nations = record.internationalCompletions as readonly T20InternationalMatchCompletion[];
    if (withKept(record.seasonNumber)) for (const c of [...played.flat(), ...nations]) {
      const id = "internationalFixtureId" in c ? c.internationalFixtureId : c.fixtureId;
      if (!entry.keptFixtureIds.includes(id)) continue;
      const archive = await repo.loadMatchEventsToCount(saveId, id, c);
      const digest = archive && deriveCareerMatchDigest(archive as never, { ...c, fixtureId: id } as never);
      if (!digest) throw new Error(`unreadable match ${id}`);
      digests.set(id, digest);
    }
    yield {
      seasonNumber: record.seasonNumber, calendarYear: record.calendarYear, digests,
      clubs: played.flatMap((list, i) => list.map((c) => ({ ...c, level: `tier-${i + 1}` }) as unknown as PavilionMatch)),
      internationals: nations.map((c) => ({ fixtureId: c.internationalFixtureId, fixtureOrdinal: c.ordinal, matchDayDate: c.matchDate, selectedTeams: c.selectedTeams, scorecard: c.scorecard, level: "international" }) as unknown as PavilionMatch),
    };
  }
}
