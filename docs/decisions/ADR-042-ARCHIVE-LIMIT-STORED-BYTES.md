# ADR 042: The world archive ceiling counts stored bytes on every path

## Status

Adopted 2 December 2026 under the owner's decision A1 of that day ([record](OWNER_DECISIONS_2026-12-02.md)), quoted there: "A1: Recommended: compressed bytes everywhere. This matches the design note and lasts about 38 seasons. Any save that works today keeps working. The catch is that an older build would refuse long-career exports made by the new build." Implemented on branch `fix/archive-limit-stored-bytes`. No engine, model, generator, random stream, probability table, contract schema or export layout changes.

## Context

The Stage 16 long-career soak ([report](../verification-stage16/LONG_CAREER_SOAK.md), defect D1) found that from season 9 a career cannot be exported and its archive list reads as empty. `MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES` (128,000,000) was applied to two different quantities in `packages/persistence/src/persistent-world.ts` (line numbers on `main` at `e8b7404`):

| Path | Counted before this change |
| --- | --- |
| `IndexedDbPersistentWorldRepository.commit` (about line 1907) | stored bytes: the UTF-8 length of every archive row's payload, base64 of gzip for `CAREER_MATCH_EVENTS_GZIP_V1` |
| `validatePersistentWorldMatchEventArchiveSet` (about line 1319), used by export (`buildPersistentWorldV3Contents`) and by every import reader | raw bytes: `careerMatchEventArchiveByteLength`, the canonical JSON |
| `IndexedDbPersistentWorldRepository.loadMatchEventArchives` (about line 2330), used by export, the archive list, the digest backfill and save recovery | raw bytes, after decompressing |

[MATCH_ARCHIVE_STORAGE_V2.md](../design/MATCH_ARCHIVE_STORAGE_V2.md) says "The ceiling counts stored bytes" and "about 38 seasons at 128 MB". Raw archives are about 15 MB a season and stored archives about 3.3 MB, so commits kept working while export, import and the archive list stopped after 8 seasons. `CareerApplicationService.loadCareerEventArchives` and `loadCareerMatchDigests` caught the error and returned an empty list or map, so the statistics, awards and soak saw a career with no matches.

## What a `.lcxxvi` export holds

Every world export from V4 to V8 (`createPersistentWorldPortableArchiveV4` to `V8` in `packages/persistence/src/archive.ts`) carries `match-events.ndjson.gz`: one gzip stream of the archives' raw canonical JSON, one per line. It does not carry the per-archive stored payloads. V1 to V3 exports carry the same NDJSON uncompressed. So an export or import has no stored bytes to read and has to define them.

## Decision

1. **One quantity.** The ceiling limits the bytes the archives take in storage. A stored row counts the UTF-8 length of its payload, whichever scope holds it (base64 of gzip for the compressed scope, canonical JSON for rows written before compressed storage). An archive that is not yet stored, as in an export or an import file, counts the payload this build would store for it: `gzipToBase64(canonicalJson(archive))`, the same function `commit` uses (`storedCareerMatchEventArchivePayload`).
2. **Every path uses it.** `commit` and `loadMatchEventArchives` share `assertStoredArchiveRowsWithinLimit`; the load now checks before it decompresses anything. `validatePersistentWorldMatchEventArchiveSet` (export and every import reader) sums `storedArchivePayloadBytes` of each archive's stored payload, returns it as `storedBytes` and limits it; it still returns the raw total as `totalBytes`, unlimited. The error code is unchanged: `LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED`.
3. **Per-archive guards stay.** Each archive's raw size stays capped at `MAX_CAREER_MATCH_EVENT_ARCHIVE_BYTES` (1,000,000) by the archive validators, and decompressing a stored row is capped at the same value (`archiveRowText`). An export stays capped at 160 MB on disk and 1 GiB expanded (`MAX_PERSISTENT_ARCHIVE_BYTES`, `MAX_PERSISTENT_V4_EXPANDED_BYTES`), unchanged.
4. **Compress once.** The stored payload is cached per validated archive object, so an import that validates the file and then commits compresses each archive once, and `commit` stores exactly the payload that was counted.
5. **No silent failure.** `loadCareerEventArchives` and `loadCareerMatchDigests` throw `CareerArchiveListError` (`apps/web/src/career/service.ts`), whose message starts with the stable code `LC_CAREER_ARCHIVE_LIST_UNAVAILABLE` and then the repository's error; `causeCode` holds the repository's code. The service keeps the last such message (`getArchiveListError()`, cleared by the next good read), and the career screens show it in the error banner, Settings included, with wording from `describeSeasonPersistenceError`. Awards keep their existing "not available" answer (`syncAwardsLedger` returns `null`) and the banner shows why.

Why "as this build would store it" rather than the raw size or the size of the export's own gzip stream: it is the quantity `commit` limits, so whatever an import accepts, the commit that follows also accepts, and every career this build can store it can export. The NDJSON stream's gzip size is a different number (one stream compresses better than separate archives) and would let an import accept a file whose commit then fails. The cost is one gzip of each archive on export and on import.

`CompressionStream` output is deterministic for a given zlib, but browsers may use different zlib builds, so the stored size of the same archives can differ by a few bytes between browsers. Within one browser, export validation, import validation and commit compute the same number. Only a career within a few bytes of 128 MB (about season 38) could export from one browser and be refused by another; the refusal is the explicit size code, and nothing is lost.

## Versioning: no new export or archive version

AGENTS.md forbids widening a persisted format without a new version identifier. This change widens which V4 to V8 exports a build accepts (those over 128 MB raw and under 128 MB stored), and an older build refuses such an export with `LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED`. By the test the 16 November audit used for finding H3 ("An export from this build fails to import into `f7ee054`"), that is a widening. It is still not given a new version, for these reasons:

- **The owner decided this consequence.** A1 names it: "an older build would refuse long-career exports made by the new build."
- **Nothing new is written.** The file layout, manifest, file names, schemas and archive versions are unchanged, and the writer is unchanged: for any career an older build could export, this build writes the same bytes. Only careers the older build could not export at all (it refused them) now produce a file. H3 was different: it added a new file, `awards-ledger.json`, to existing versions, so ordinary exports changed.
- **Older builds fail closed.** An older build refuses the long export with an explicit size code; it never misreads or partly imports it.
- **The limit was already documented as stored bytes** for the compressed formats ([MATCH_ARCHIVE_STORAGE_V2.md](../design/MATCH_ARCHIVE_STORAGE_V2.md), items 4 and 5, the V4 design). The raw count on the read side was a defect against that design, not the format's contract.
- **A new version would make compatibility worse.** Writing a new version for every world export would make an older build refuse even a one-season career. Writing it only above 128 MB raw would need a second variant of each of the five versions V4 to V8 (one per world state version) for no reader that could use it: an older build refuses both.

IndexedDB saves need no version either: `commit` has always enforced the stored ceiling, so every save that loads today has a stored total within it, and the load now counts the same rows (it accepts every save it accepted before).

## `season.ts` (single-season careers): not changed

`IndexedDbSeasonRepository` stores only uncompressed rows (`CAREER_MATCH_EVENTS_V1`) under `MAX_SEASON_EVENT_ARCHIVES_TOTAL_BYTES` (16,000,000). Its commit counts each row's canonical JSON, and its load and `validateSeasonMatchEventArchiveSet` count each archive's `byteLength` (the same JSON without its `archiveSha256`, slightly smaller). Every path counts raw bytes and the read side is the more lenient one, so nothing that saves can fail to load or export. It does not have this defect and is left as it is.

## Consequences

- A career exports and imports until its stored archives reach 128 MB, about 38 seasons by the design's measurement, instead of 8.
- Export and import compress every archive once more than before, about 47 ms per raw MB measured in a loaded container; not visible above the load in the soak re-run.
- Export still holds every archive in memory at once. The soak re-run's Node process (with fake-indexeddb) ran out of a 4 GiB heap in season 16; streaming export and import is a possible follow-up, not part of this decision.
- An older build refuses a long export made by this build (owner-accepted, A1).
- A failed archive read shows `LC_CAREER_ARCHIVE_LIST_UNAVAILABLE` on the career screens instead of empty statistics.

## Tests and evidence

- `tests/unit/archive-limit-stored-bytes.test.ts`: the ceiling at exactly 128,000,000 and one byte over; stored rows of both scopes at the boundary, counting UTF-8 bytes; 130 synthetic archives of 1,000,000 raw bytes each (130 MB raw) that store in under 128 MB pass, while counting them raw fails; a real career's archives report a stored size equal to the payloads `commit` stores, which decompress back to the canonical JSON; a failed archive-list read throws `CareerArchiveListError` from both the list and the digests, is reported by the service and cleared by the next good read; the V5 and V6 career exports in `tests/fixtures/rollout-careers` still read.
- `tests/unit/archive-limit-stored-bytes-export.test.ts`: with the ceiling lowered for that file to a short career's stored size (below its raw size), the career exports, imports into a fresh profile with an identical world state and exports again; one stored byte lower, export, the V8 reader and import all refuse with the size code.
- The long-career soak, re-run on this branch (revision `e24a17b`): export and import identical every season from 1 to 15, where seasons 9 to 15 were refused before; the process then ran out of memory in season 16 ([addendum](../verification-stage16/LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md)).
