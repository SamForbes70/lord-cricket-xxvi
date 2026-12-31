/**
 * Measures the Pavilion Rating's spread on a real exported eight-team career (docs/pavilion/step13/HALL_OF_FAME_SCALE.md).
 *   npx tsx scripts/measure-hall-of-fame.ts <career.lcxxvi> [...more]
 * Make the careers with scripts/soak-long-career.ts --store=memory --keep-exports=<dir>. Reads only; writes nothing.
 */
import { readFileSync } from "node:fs";
import { gunzipSync, inflateRawSync } from "node:zlib";
import type { CareerMatchDigest, T20SeasonMatchCompletion } from "@lcxxvi/contracts";
import { PAVILION_DISCIPLINES, PAVILION_FIRST_SEASON_PAR, buildPavilionHall, deriveCareerMatchDigest, type AnyCareerMatchEventArchive, type PavilionSeason } from "@lcxxvi/projections";

/** The entries of a zip whose sizes are in its central directory. */
function unzip(bytes: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>(), end = bytes.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  for (let at = bytes.readUInt32LE(end + 16), n = bytes.readUInt16LE(end + 10); n > 0; n -= 1) {
    const method = bytes.readUInt16LE(at + 10), size = bytes.readUInt32LE(at + 20), nameLength = bytes.readUInt16LE(at + 28), local = bytes.readUInt32LE(at + 42);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28), body = bytes.subarray(start, start + size);
    out.set(bytes.toString("utf8", at + 46, at + 46 + nameLength), method === 0 ? body : inflateRawSync(body));
    at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return out;
}
function* lines(bytes: Buffer): Generator<unknown> {
  for (let from = 0; from < bytes.length;) {
    let to = bytes.indexOf(10, from); if (to < 0) to = bytes.length;
    if (to > from) yield JSON.parse(bytes.toString("utf8", from, to));
    from = to + 1;
  }
}
const at = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;

for (const file of process.argv.slice(2)) {
  const zip = unzip(readFileSync(file)), part = (name: string) => gunzipSync(zip.get(name)!);
  type Season = { seasonNumber: number; calendarYear: number; completedMatches: T20SeasonMatchCompletion[] };
  const records = [...lines(part("completed-seasons.ndjson.gz"))] as Season[];
  const byFixture = new Map(records.flatMap((s) => s.completedMatches.map((m) => [m.fixtureId, m] as const))), digests = new Map<string, CareerMatchDigest>();
  for (const archive of lines(part("match-events.ndjson.gz")) as Generator<AnyCareerMatchEventArchive>) {
    const completion = byFixture.get(archive.fixtureId);
    if (completion) digests.set(archive.fixtureId, deriveCareerMatchDigest(archive, completion));
  }
  const seasons: PavilionSeason[] = records.map((s) => ({ seasonNumber: s.seasonNumber, calendarYear: s.calendarYear, complete: true, matches: s.completedMatches }));
  const started = performance.now(), hall = buildPavilionHall({ seasons, digests }), ms = Math.round(performance.now() - started);
  console.log(`\n${file}: ${seasons.length} seasons, ${byFixture.size} matches, ${digests.size} digests, worked out in ${ms} ms, ${hall.matchesWithoutFielding} without fielding`);
  for (const s of seasons) {
    const one = seasonPar(s, digests);
    console.log(`  season ${s.seasonNumber} par ${JSON.stringify(one)}`);
  }
  for (const discipline of PAVILION_DISCIPLINES) {
    const board = hall.boards[discipline], now = board.greatestNow.map((p) => p.rating).sort((a, b) => a - b), peaks = board.greatestEver.map((p) => p.peak!.rating);
    console.log(`  ${discipline}: ${now.length} ranked now, lowest ${now[0]}, quarter ${at(now, 0.25)}, middle ${at(now, 0.5)}, three quarters ${at(now, 0.75)}, best ${now.at(-1)}; peaks ${peaks.slice(0, 10).join(" ")}; middle peak ${at([...peaks].sort((a, b) => a - b), 0.5)}; ${board.provisional.length} provisional`);
    for (const p of board.greatestEver.slice(0, 3)) console.log(`    ${p.playerId} peak ${p.peak!.rating} in season ${p.peak!.seasonNumber}, now ${p.rating}, ${p.appearances} times, ${JSON.stringify(p.figures)}`);
    console.log(`    record: ${board.records.map((r) => `${r.rating} (${r.date})`).join(", ")}`);
    console.log(`    season leaders: ${board.seasonLeaders.map((r) => r.rating).join(" ")}`);
  }
}

/** One season's own par. Fielding and keeping are points a match for each fielder and each keeper, in thousandths. */
function seasonPar(season: PavilionSeason, digests: ReadonlyMap<string, CareerMatchDigest>) {
  return buildPavilionHall({ seasons: [season], digests, firstPar: PAVILION_FIRST_SEASON_PAR }).nextPars[""];
}
