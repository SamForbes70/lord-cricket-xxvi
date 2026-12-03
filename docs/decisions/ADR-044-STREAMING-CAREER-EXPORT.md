# ADR 044: Career export and import stream archive by archive

## Status

Adopted 3 December 2026 under the owner's decision 5 of that day ([record](OWNER_DECISIONS_2026-12-03.md), section 5): "Career export and import become streaming, so a whole career's match archives are not held in memory at once", with the rule that "the export file format stays byte-identical unless the change needs a new version" and "any new version must keep the old one readable". Implemented on branch `fix/streaming-career-export`. Draft pull request; no owner gate is marked passed.

**No new export or archive version.** The streaming writer produces the same bytes as the in-memory writers for the same career (tests and measurements below), so the owner's rule needs none. No engine, model, generator, random stream, probability table, contract schema, world state, save format or outcome changes.

## Context

The long-career soak re-run after ADR 042 ([addendum](../verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md)) exported and imported every season to 15, then its Node process ran out of a 4 GiB heap in season 16. Season 15 held 228.7 MB of raw archives (49.7 MB stored); its export file was 39.1 MB.

Where the memory went, from the code on `main` at `8b292c1`, for a career with R bytes of raw archive JSON and S bytes stored:

| Step | Held at once |
| --- | --- |
| Export: `loadMatchEventArchives` | every stored row (S), then every archive decompressed and parsed into objects |
| Export: `validatePersistentWorldMatchEventArchiveSet` (inside every `createPersistentWorldPortableArchiveV4` to `V8`) | a second parsed copy of every archive (all validated at once with `Promise.all`), and each archive's stored payload (S again) |
| Export: `match-events.ndjson` | every canonical line as a string, the joined text (R), its UTF-8 bytes (R) and the copy `gzipBytes` makes (R) |
| Import: `gunzipPersistentWorldArchive` and `readPersistentWorldV3Files` | the decompressed payload (R), its text (R), every line (R), every archive parsed, then a validated copy of each |
| Import: `commit` | the set validated a third time, every archive's canonical JSON (R) and stored payload (S) |

Parsed archive objects take several times their JSON size in a JavaScript heap. The measurements below show the cost of each step growing in step with R: by season 8 an export added about 470 to 580 MiB and an import about 850 MiB to the heap of the soak process.

## Decision

1. **Export.** `IndexedDbPersistentWorldRepository.openMatchEventArchiveStream(saveId, worldState)` reads the stored rows in one transaction (the ceiling of ADR 042 is checked on them, before anything is decompressed, as the load does) and returns `streamStoredMatchEventArchiveRows`: an async generator that decompresses, checks and validates one row at a time and releases it once handed on. The export order (season, fixture ordinal, fixture id) is known from the world state's completions before anything is decompressed, because the archive validators bind every accepted archive to its completion on exactly those fields. Damaged rows are left out exactly as the load leaves them out, and rows with the same key keep their read order, so the first good one wins a duplicate as before.
2. **Writer.** `createPersistentWorldPortableArchiveStreamed(version, ...)` (`packages/persistence/src/archive.ts`) writes V4 to V8. It builds the small payloads as before; for `match-events.ndjson` it validates each archive with `createPersistentWorldMatchEventArchiveValidator` (the set validator's checks one archive at a time, including the stored-byte running total of ADR 042), appends its canonical line to a `CompressionStream` and to an incremental SHA-256 (`createIncrementalSha256` in `packages/persistence/src/streaming.ts`, a plain FIPS 180-4 implementation checked against WebCrypto, because WebCrypto has no incremental digest and the package boundary check, `scripts/check-boundaries.mjs`, allows the persistence package no third-party dependency), and drops it. The manifest is written once the stream has ended, then the zip is assembled from the compressed parts. An archive out of export order is refused (`PERSISTENT_WORLD_ARCHIVE_MATCH_EVENT_ORDER_INVALID`) rather than written in a different order. `signal` (an `AbortSignal`, passed through `CareerApplicationService.exportCareer(signal)`) stops it between archives.
3. **Import.** `readPersistentWorldPortableArchivePrepared(bytes, version)` runs every check of the V4 to V8 readers on the same data, in the same order. `match-events.ndjson.gz` is decompressed chunk by chunk three times and never held whole: once while the zip is expanded (length, SHA-256 and line count, under the shared 1 GiB expansion budget, in entry order), once where the in-memory reader decoded and parsed every line (so a broken line gives the same code with the same precedence), and once to validate each archive against the world state. Each archive is reduced to its stored payload, row hash and sort key (`PreparedCareerMatchEventArchives`), and the parsed object is dropped. `commit({ preparedMatchEventArchives })` writes those rows; it accepts only a set this package prepared (a module-private `WeakSet`) for the very state being committed (its `stateSha256`), rechecks every fixture against the state, and still applies the ceiling to the merged rows inside the transaction. An import therefore holds at most the stored bytes the ceiling allows (128 MB), never the raw archives.
4. **Service.** `exportCareer` streams for world states V3 to V7 when the repository offers `openMatchEventArchiveStream`; `importCareer` streams V4 to V8 exports when the repository sets `acceptsPreparedMatchEventArchives`. The IndexedDB repository does both. Repositories without them (the unit tests' in-memory repository unless a test opts in) keep the in-memory paths, which are unchanged, so both paths stay tested. V1 to V3 exports, world states V1 and V2 and single-season careers are unchanged.
5. **Kept as they were.** The in-memory writers `createPersistentWorldPortableArchiveV4` to `V8`, the readers `readPersistentWorldPortableArchiveV3` to `V8` and `validatePersistentWorldMatchEventArchiveSet` are unchanged (one internal refactor: `makeZip` now writes from parts, byte for byte as before).

### Why the bytes are the same

The zip is stored (not deflated) and its entries are gzip streams. Deflate's output depends only on the input bytes and the settings, not on how the input is split into writes, as long as nothing is flushed; the platform `CompressionStream` writes with no flush. The manifest records each payload's uncompressed length and SHA-256, which the incremental hash gives exactly. `canonicalJson` sorts keys, so the manifest is the same text. A unit test checks the gzip stream against `gzipBytes` for several split sizes; the export tests below check whole files.

### Error codes

Every file the in-memory readers accept, the streaming reader accepts with the same state and archives; every file they refuse, it refuses. For a file with a single fault the code is the same (unit tests: wrong count, wrong match-event hash, truncated zip, corrupt gzip, short gzip, a line that is not JSON, the ceiling). For a crafted file with several faults in different archives, the first code reported can differ, because the in-memory reader validated every archive at once (`Promise.all`) before the set-level checks and the streaming reader checks one archive fully before the next.

## Consequences

- Export and import memory no longer grows with the raw archives; it is bounded by the stored rows (at most 128 MB under ADR 042), the export file and one archive at a time. Measured figures are in the [addendum](../verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-03.md).
- An import decompresses the match-event payload three times and an export validates each archive twice (as before: once when read, once when written). The extra decompression is small next to validation.
- The browser still holds the finished export file and, while a career's statistics screens are open, the archive list those screens read (`loadCareerEventArchives` caches it). That cache is outside this change.
- No new dependency: the persistence package carries its own incremental SHA-256.

## Tests and evidence

- `tests/unit/streaming-career-export.test.ts`: the gzip stream equals `gzipBytes` for several split sizes and the incremental SHA-256 equals WebCrypto's; a career's streamed export has the same SHA-256 as `createPersistentWorldPortableArchiveV8`, and the service's streaming export equals its in-memory export; a streamed export imports through the streaming path with an identical state and archives and re-exports to the same bytes; the streaming reader agrees with `readPersistentWorldPortableArchiveV8` (state, manifest, packs, stored payloads, row hashes, stored and raw totals); damaged files are refused with the same codes; an out-of-order or duplicate stream is refused; at a ceiling of exactly the stored size export and import pass and one byte lower both refuse with `LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED`; stored rows stream in export order with damaged, unknown and duplicate rows left out; a cancelled or failed export rejects, releases its source and the next export is byte-identical; in the service a cancelled export changes nothing, a damaged import is refused with no new save and the loaded career still plays, saves and exports; the four rollout career fixtures (exports V6 and V7 written by an earlier `main`) read the same through both readers, import the same through both paths, and are rewritten by the streaming writer byte for byte.
- Byte identity on real careers and the 20-season soak: [LONG_CAREER_SOAK_ADDENDUM_2026-12-03.md](../verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-03.md).
