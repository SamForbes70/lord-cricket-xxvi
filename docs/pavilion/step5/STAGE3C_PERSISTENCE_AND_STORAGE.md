# Plan step 5, stage 3C: persistence of the 24-club world, export and import, archive storage, and measurements (headless)

Branch `step5/persistence`, from `main` at `56cdc90`. Inputs: the design (`docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md`, sections 7 and 8), ADR 050, the stage 3A, 3B and 3B part 2 reports in this folder, and the owner's decisions (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, including the fifth answer of 9 December, items 27 to 29, recorded on this branch).

The work is headless. Nothing is shown in the user interface, and `apps/web` is not touched. All new code is on the `./tiered` entries. Existing careers, the eight-team world, world state V7 and every earlier format are unchanged.

**Headline.** A 24-club career now saves, loads, recovers, exports and imports. A ten-season persisted run on the pinned seed (save each season, drop the state, load it back, play on) gave the same ten `careerSeasonSha256` values as the same run without persistence. After ten seasons the save holds 97.6 MB of rows, the export is 35.0 MB, a save takes about 4 s and a load under 2 s. The heap after each load grew from 88 MB to 106 MB over ten seasons, about 2 MB a season, so it does not grow without bound.

## What was built

| Area | Files |
| --- | --- |
| New persisted records | `packages/contracts/src/tiered-persistence.ts`: world state `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3`, its season archive index entry, and the match digest set `LC_TIERED_MATCH_DIGEST_SET_V1` (row scope `TIERED_MATCH_DIGEST_SET_V1`). Four generated JSON Schema files. |
| World state in the simulation | `packages/simulation/src/tiered-world-state.ts`: a new career's opening state, one season played from a state to the next opening state, the finished season's record, the kept archives and the digests. `packages/simulation/src/tiered-season.ts` gains an optional `onKeptMatch` callback (no change to the result or its hash). |
| Repository, export and import | `packages/persistence/src/tiered-world.ts` on the new entry `@lcxxvi/persistence/tiered`: validation, an in-memory store, an IndexedDB store, the repository (commit, load, recovery, lazy reads) and export V9 with import. `packages/persistence/src/archive.ts` now exports its zip helpers. |
| Boundaries | `scripts/check-boundaries.mjs`: persistence may import `@lcxxvi/contracts/tiered`. |
| Tests | `tests/unit/tiered-persistence.test.ts` (14 tests, new). Pinned schema counts in `tests/unit/contracts.test.ts` (538) and `tests/unit/scoring-fixtures.test.ts` (66 tiered names). |
| Persisted run | `scripts/step5/tiered-persisted-run.ts` |
| CI weights | `scripts/ci-unit-weights.json` (one entry, 191 s, measured locally) |
| Decisions | `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, "Fifth answer, 9 December" |

1. **World state.** The state holds the current season (at its opening), the season seed, the lifecycle (V3), the economy (V2, with club cash and its ledger), the nationality ledger, the career projection, the last rollover receipt and, for each finished season, a reference `{ seasonId, recordSha256 }` and an archive index entry. The state hash covers all of it.
2. **Commit.** As world state V7 does it: every payload is validated, hashed and compressed before one read-write transaction opens. Inside it the save's record type, the writer lease and the expected revision are checked. The checkpoint goes to the next slot of a ring of three. The rows and the game record follow. If anything fails, nothing lands.
3. **Load and recovery.** A load tries the newest checkpoint first. It must match its hash, validate, and every finished-season row and digest row it names must be present and whole. If not, the load falls back to the previous checkpoint and reports which generations were damaged. With none whole it stops with `SEASON_SAVE_CORRUPT_NO_VALID_CHECKPOINT`.
4. **Archive keep rule.** A full ball-by-ball archive is kept for every match of the user's tier and every international of a nation that called up a player of the user's club in that window. Every other match keeps its digest, written when the match is played. Archives are stored gzip-compressed (`CAREER_MATCH_EVENTS_GZIP_V1`), one row each, and read one at a time on demand. The archive ceiling of ADR 042 is checked on every commit.
5. **Export V9 and import.** `LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`, with the stage 2 manifest. The zip holds `manifest.json` and five gzip entries: `game.json.gz`, `completed-seasons.ndjson.gz`, `match-digests.ndjson.gz`, `lifecycle-roster-packs.ndjson.gz` and `match-events.ndjson.gz`. Import reads and checks the whole file before anything is written: the entry set, each file's size and hash, the state, each record against its reference, each digest set against the index and the keep rule, each archive against its match, and each roster pack. Any difference refuses the whole file.
6. **On-demand loading.** Finished seasons stay as rows. A loaded state holds only their references, so memory does not grow with each finished record. Records, digests and archives are read when a screen needs them (`loadCompletedSeason`, `loadDigestSet`, `loadMatchEventArchive`).

## New versions and why

| Version | Why new, not widened |
| --- | --- |
| `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3` | Stage 2's world state V8 names lifecycle V2, whose retired records keep at most 8 clubs. Stage 3B moved the 24-club career to lifecycle V3. The state also needs the season seed (the season state keeps only its hash) and the archive index. A schema is never widened, so this is a new version. Stage 2's world state V8 stays as it is; nothing writes it, and this reader refuses it. |
| `TieredSeasonArchiveIndexEntry` (inside the state) | Binds, for each finished season, the tier the user managed, which matches kept a full archive, and the hash of the digest set. The keep rule is then a fact the state hash covers. |
| `LC_TIERED_MATCH_DIGEST_SET_V1`, row scope `TIERED_MATCH_DIGEST_SET_V1` | One row a season holds the digests of the matches with no kept archive. The eight-team digest rows are one a match; 124 rows a season is avoided. |
| Game record type `PERSISTENT_TIERED_WORLD` | The eight-team repository reads only `PERSISTENT_WORLD` records, so it never lists or loads a 24-club career, and this repository refuses an eight-team record. |

Export V9 (`LC_PERSISTENT_WORLD_PORTABLE_V9_WORLD_V8`) and its manifest were defined in stage 2 and are used as they are. The save-schema label `LC_PERSISTENT_WORLD_SAVE_V8` is stage 2's.

## Measurements

Machine: Linux container (kernel 6.18), Intel Xeon at 2.30 GHz, 4 logical CPUs, 16 GB memory, Node v22.23.4, run with `--expose-gc`, other work on the machine at the same time (a type build and fixture audits during season 1). Command, at `1284753`:

`NODE_OPTIONS=--max-old-space-size=4096 node --expose-gc --import tsx scripts/step5/tiered-persisted-run.ts --seasons 10 --output <summary.json>`

Seed `lcxxvi-step5-stage3b-run-v1`, club `team-17`. Exit 0, no failure. The store is on disk, one file a row, so the heap is the game's working set and not the stored rows (as with IndexedDB in a browser). Bytes are the UTF-8 length of the stored payloads. The heap is `heapUsed` after two forced collections, measured after each load.

| Season | Play (ms) | Save (ms) | Load (ms) | State (bytes) | Record (bytes) | Kept archives | Digests | Stored, total (MB) | Stored, added (MB) | Heap after load (MB) | Export (MB) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 (new career) | | 306 | | 3,692,135 | | | | | | 51 (before play) | |
| 1 | 88,823 | 3,128 | 469 | 5,704,456 | 1,127,322 | 68 | 124 | 16.1 | 11.4 | 88 | 4.0 |
| 2 | 85,587 | 3,224 | 555 | 6,291,849 | 1,162,322 | 68 | 124 | 29.2 | 13.1 | 94 | |
| 3 | 95,504 | 3,494 | 779 | 6,795,438 | 1,176,927 | 65 | 127 | 38.9 | 9.7 | 94 | 10.8 |
| 4 | 87,719 | 3,731 | 790 | 7,289,095 | 1,197,167 | 71 | 121 | 47.5 | 8.6 | 98 | |
| 5 | 89,536 | 4,160 | 1,058 | 7,765,420 | 1,203,057 | 71 | 121 | 56.0 | 8.5 | 99 | 17.9 |
| 6 | 103,671 | 3,953 | 1,144 | 8,309,054 | 1,224,069 | 74 | 118 | 64.7 | 8.7 | 101 | |
| 7 | 86,858 | 3,354 | 1,101 | 8,773,406 | 1,237,540 | 65 | 127 | 72.9 | 8.2 | 101 | |
| 8 | 87,600 | 3,569 | 1,291 | 9,210,279 | 1,236,396 | 68 | 124 | 81.2 | 8.3 | 103 | |
| 9 | 92,516 | 4,080 | 1,514 | 9,723,958 | 1,248,882 | 65 | 127 | 89.3 | 8.1 | 104 | |
| 10 | 97,663 | 3,898 | 1,615 | 10,259,214 | 1,256,939 | 68 | 124 | 97.6 | 8.3 | 106 | 35.0 |

"State" is the canonical JSON of the opening state of the next season. MB here is 1,000,000 bytes.

Stored bytes after ten seasons, by kind:

| Kind | Rows | MB | A season, about |
| --- | ---: | ---: | ---: |
| Kept archives (`CAREER_MATCH_EVENTS_GZIP_V1`) | 683 | 41.4 | 4.1 MB (68 archives at 61 KB) |
| Checkpoints (three generations of the state) | 3 | 29.2 | grows with the state |
| Roster packs | 30 | 14.9 | 1.5 MB (3 packs) |
| Finished-season records | 10 | 12.1 | 1.2 MB |
| Digest sets | 10 | 0.08 | 8 KB |

Export V9:

| Season | Export (bytes) | Export (ms) | Read and validate (ms) |
| ---: | ---: | ---: | ---: |
| 1 | 4,046,468 | 3,521 | 3,232 |
| 3 | 10,772,554 | 10,115 | 9,395 |
| 5 | 17,886,088 | 19,436 | 18,663 |
| 10 | 34,999,861 | 33,642 | 31,799 |

Import of the season 10 export into an empty store took 61,796 ms (the full check, then the commit, which checks every archive again). Its export again was the same bytes except the summary's `kind` (`IMPORTED`). Importing that and exporting again gave the same bytes exactly.

**Heap.** 88 MB after season 1, 94 MB after season 3, 106 MB after season 10: about 2 MB a season, and linear, not runaway. Finished records, digests and archives are not held after a load, so the growth is the state itself, which gains about 0.5 MB of JSON a season (5.7 MB to 10.3 MB). The state carries the career's history inline (the career projection's player rows, retired players, the cash and economy ledgers and the nationality ledger); this run did not split the growth field by field. Projected linearly, a 20-season career holds about 15 MB of state and about 125 MB of heap in Node, well inside the 768 MiB application budget.

**Projection to 20 seasons, linear from seasons 2 to 10.** Kept archives about 83 MB (65% of the 128,000,000-byte ceiling of ADR 042; the design estimated 81.1 MB for its typical case). All stored rows about 180 MB. Export about 75 MB, inside the 160 MB file cap; export and import time grow with it (about 70 s and 2 minutes). These are projections, not measurements.

**Play time.** Every season played in under 104 s against the 150,000 ms budget. Persistence adds about 4 s to save and up to 1.6 s to load at a season boundary.

## Invariant evidence

| Invariant | Evidence |
| --- | --- |
| A persisted career plays the same seasons | The ten-season persisted run and the same run without persistence (`tieredCareerRunSteps`, in the same script) gave the same ten `careerSeasonSha256` values: `c3e4f917…`, `cd3c1dd6…`, `0f62d024…`, `d57cb8b7…`, `15d87f43…`, `8408d5b9…`, `b0c0a4c8…`, `74f079c7…`, `6f81357d…`, `7c072e4e…`. The first five are stage 3B part 2's. The unit test pins season 1's in full (`c3e4f91795aba7f3…20aff`). |
| Stage 3B part 2's five seasons are unchanged | As above; `onKeptMatch` only reports kept matches and is not in any result. |
| Stage 3A's pinned season is unchanged | `tests/unit/tiered-season-run.test.ts` passes in the full suite, with the pinned `resultSha256` `326409e6…`. |
| The eight-team world is byte-identical | `npm run season:fixtures`, `npm run career:fixtures` and `npm run schemas:check` pass, with a clean tree afterwards. No earlier schema file changed; four new ones were added. |
| A new eight-team career's first save is unchanged | A throwaway test (not committed) created a new eight-team career through the web app's career service on `main` at `56cdc90` and on this branch, with the same seed, ids and date. Both gave world state V7, revision 0, `stateSha256` `0738dd2c…eabf`, the same canonical state hash `88048cff…0396`, and a 229,216-byte export. The export bytes themselves differ from run to run on `main` too, because the export carries its creation time. |
| The economy constant, packs and money figures are unchanged | `packages/data` is unchanged. Stage 3B's tests (canonical hash `8c3dda70…fb94b`) pass. |
| Tiered code is off the web bundle | `npm run build` then `node scripts/bundle-budgets.mjs`: PASS, 71 metrics, without `--update`. Neither new version string appears in `apps/web/dist`. No file under `apps/web` changed. |
| Determinism | The same input gives the same opening state (unit test), the same export bytes for the same `exportedAt` (unit test), and the same seasons (above). |

## Checks

Revisions: the code at `1284753`; the report commit adds only this file.

| Check | Command | Result |
| --- | --- | --- |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS, exit 0 (also on `main` at `56cdc90` after pulling) |
| Typecheck | `npm run typecheck` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | PASS, exit 0 |
| New tests alone | `npx vitest run tests/unit/tiered-persistence.test.ts` | PASS, 14 tests, 191 s |
| Pinned schema counts | `npx vitest run tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` | PASS, 114 tests |
| Full unit suite | `npx vitest run --maxWorkers=2` | PASS, exit 0: 221 files, 2,072 tests, 1,416 s |
| Vectors | `npm run vectors:check` | PASS, exit 0 |
| Schemas | `npm run schemas:check` | PASS, exit 0 |
| World | `npm run world:check` | PASS, exit 0 |
| Tiered world | `npm run world:check:tiers` | PASS, exit 0 |
| Season fixtures | `npm run season:fixtures` | PASS, exit 0, tree clean afterwards |
| Career fixtures | `npm run career:fixtures` | PASS, exit 0, tree clean afterwards |
| Bundle budgets | `npm run build && node scripts/bundle-budgets.mjs` | PASS, 71 metrics within budget, without `--update` |
| T20 inventory | `npm run t20:inventory` | FAIL, as on `main`: a file-by-file check finds the same 10 drifted files on both; none added |
| Persisted run | the command under "Measurements" | PASS, exit 0, 10 seasons |
| Eight-team first save | throwaway test, `main` and branch | PASS, same state hashes (see above) |
| Hosted `pr-gate` | on the head that adds this report | recorded in the pull request description (#272), so the report does not change the head it reports on |
| Hosted full suite | `gh workflow run verify.yml --ref step5/persistence` | recorded in the pull request description (#272) |

## Deviations

1. **A new world state version.** The design (section 7.1) named stage 2's world state V8 for the 24-club career. That version carries lifecycle V2, which stage 3B replaced, so the career persists as `LC_PERSISTENT_WORLD_STATE_V8_LIFECYCLE_V3`. It keeps the world state V8 and export V9 numbering. Stage 2's world state V8 is never written.
2. **Saves only at a season's opening.** A state is accepted only at the start of a season (`MID_SEASON_STATE_NOT_SUPPORTED`). The simulation plays a whole season as one step, and the stage 4 game path will decide where mid-season saves fall. Mid-season saving is left to stage 4; it will need its own tests.
3. **Finished seasons by reference in memory too.** The design (section 8.4) allowed this if memory needed it. It is the on-demand loading: a loaded state never holds finished records. The state hash is unchanged by this choice, since world states V5 to V8 already hash by reference.
4. **The export holds the records once.** `game.json` holds the state with references, and the records are in `completed-seasons.ndjson`, so nothing is stored twice. A `match-digests.ndjson` entry was added for the digest sets.
5. **The export is not streamed.** The design (section 7.4) carries over ADR 044's streaming. This export builds the whole zip in memory, and import reads it whole. At 35 MB after ten seasons this works headless; stage 4 should stream it, and move import's checks off the page's main thread (61.8 s at season 10).
6. **The IndexedDB store is not tested in Node.** It opens the same database and object stores as world state V7. The repository logic it runs is the same code the unit tests run on the in-memory store. Stage 4 must test it in the browser.
7. **Projection rules copied into the simulation.** The simulation may not import the projections package, so the season statistics, leaders and career projection rules are copied. Unit tests check them against the projections package: the eight-team fixture's season projection, and each tier's career projection club by club and player by player.
8. **The club finance figure in a finished record.** `cashBalanceK` is the balance before the season plus the title bonus and the assisting fee. Budgets come from the economy during the season.
9. **History scope.** The career projection counts club matches only. The roll of honour's leaders are over all clubs in all tiers.
10. **No damaged-row recovery for archives at load.** A load checks the records and digest sets every checkpoint names. Archives are checked when one is read; a damaged archive refuses that read and nothing else.

## Owner questions

1. **Stage 4 export and import.** Should stage 4 stream export V9 and run the import checks in a worker, as ADR 044 does for the eight-team career? At ten seasons the export is 35 MB and its full check takes about 32 s headless; at twenty, about twice that. (Recommended: yes.)
2. **Mid-season saves.** Should stage 4 save the 24-club career at each match day, as the eight-team career does? That needs the current season's completions saved by round, as the design's section 7.3 allows. (Recommended: yes, a day at a time, with the same atomic commit.)
3. **State growth.** The state gains about 0.5 MB a season, about 15 MB by season 20, rewritten on each save. Should finished-season history in the state (retired players and old ledger entries) move into the finished-season rows? (Recommended: measure in the stage 5 twenty-season soak, then decide.)
