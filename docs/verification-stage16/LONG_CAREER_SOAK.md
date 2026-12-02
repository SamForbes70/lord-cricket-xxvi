# Stage 16 part 4: long-career soak, 2 December 2026

**Result: FAIL.** (Addendum, 2 December 2026: D1 is fixed on branch `fix/archive-limit-stored-bytes` under owner decision A1 and [ADR 042](../decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md); the re-run exported and imported every season from 1 to 15, then the soak process ran out of memory in season 16. See [the addendum](LONG_CAREER_SOAK_ADDENDUM_2026-12-02.md). This report is kept as written.) Two careers of 20 seasons each played, saved, reloaded and checked without a state, hash, replay, competition or player-lifecycle break, but from season 9 the career can no longer be exported, so the checklist's "export at season 20, then import" cannot be done. Cause: defect D1 below (the match-archive size ceiling is counted on raw bytes when reading but on compressed bytes when writing).

This is an agent's run in a Linux container, not the owner's. It does not change the Stage 16 record ([OWNER_DIRECTION_2026-11-18.md](OWNER_DIRECTION_2026-11-18.md)): Stage 16 stays passed by the owner's direction only, and parts 1 to 3 (owner-PC measurements, observed playtest, screen-reader walkthrough) remain NOT RUN and need the owner. Part 4 is now run once, by an agent, with the result above; the owner's own browser soak on their PC is still NOT RUN.

## What Stage 16 asked for

[STAGE16_OWNER_CHECKLIST.md](../STAGE16_OWNER_CHECKLIST.md), part 4: start a career, simulate seasons until at least season 20, export the career (`.lcxxvi`), import it again, and report the seasons reached, how long the last season took, the export size, whether the import worked and any errors. The roadmap ([ROADMAP_AND_AI_GUIDE.md](../ROADMAP_AND_AI_GUIDE.md), Stage 16) names "multi-decade (20+ seasons) IndexedDB storage and `.lcxxvi` export/import soak benchmarks"; the 16 November audit ([AUDIT_2026-11-16.md](../AUDIT_2026-11-16.md)) asked for a 20 to 50 season soak measuring snapshot size and commit time.

## What ran

| Item | Value |
| --- | --- |
| Revision | `063a4476a671a125d9fbabcac01dac1aaa85d85f` (branch `verify/stage16-long-career-soak`: `main` at `90156f2` plus the soak tooling only; no engine, model, generator or format change) |
| Started, finished (UTC) | 2 December 2026, 02:17 to 03:42 (both seeds in parallel, about 85 minutes each) |
| Environment | Linux container, 4 CPUs shared with two other agents, 16 GB; Node v22.23.4 with `--expose-gc --max-old-space-size=4096`, `MALLOC_ARENA_MAX=2` |
| Storage | The production repositories (`IndexedDbSeasonRepository`, `IndexedDbPersistentWorldRepository`) on fake-indexeddb 6.0.1, installed outside the repository; a fresh fake-indexeddb factory is a fresh browser profile |
| Career | New career with default options: world state `LC_PERSISTENT_WORLD_STATE_V7`, gameplay model `calibrated-t20-03` (hash `520d635a602fff7ba01eb43469d2dc6d14ef9e455bfde312277ba179bca56ca6`), as the new-career screen makes it |
| Seeds | `stage16-soak-a` (managed team `team-04`), `stage16-soak-b` (managed team `team-01`) |
| Seasons | 20 each, all 56 fixtures every season computer-run (the managed fixture with "simulate", as the Home screen does) |
| Tooling | [scripts/long-career-soak.ts](../../scripts/long-career-soak.ts), CLI [scripts/soak-long-career.ts](../../scripts/soak-long-career.ts), short run in [tests/unit/long-career-soak.test.ts](../../tests/unit/long-career-soak.test.ts) |
| Results | [LONG_CAREER_SOAK.json](LONG_CAREER_SOAK.json) (per season, both seeds) |

Command (seed `b` used `--seed=stage16-soak-b --team=0`):

```bash
MALLOC_ARENA_MAX=2 node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs \
  scripts/soak-long-career.ts --seed=stage16-soak-a --seasons=20 --team=3 --store=indexeddb \
  --fake-indexeddb=<fake-indexeddb 6.0.1>/build/esm/index.js --full-replay=1,10,20 --max-rss-mib=6500 \
  --out=<scratch>/stage16-soak-a.json
```

Exit code 1 for both (status `FAIL`, `seasonsCompleted: 20`, `invariantBreakCount: 24`, `aborted: null`). The CLI runs under vite-node (installed with vitest) because the career service imports the world file with Vite's `?raw` suffix.

After every season the soak:

1. plays the season (`advanceDay` and `simulateManagedFixture`, every commit validated by the repository);
2. closes it (`closeSeasonAndAdvance`) and checks the finished-season record is bound to the final season state;
3. exports the career with `exportCareer` and imports it with `importCareer` into a fresh profile, and checks the imported world state is identical (hash and canonical JSON);
4. "closes the tab" (`releaseWriter`) and boots a new service on that profile, which must load the same career writable; revalidates the state with `validateAnyPersistentWorldState`; inspects the checkpoints; counts archives and stored roster packs;
5. replays archived fixtures through `replayFixtureArchive` (all 56 in seasons 1, 10 and 20; otherwise the first, 28th and last fixture of the season and one fixture of season 1, which needs the oldest stored roster pack);
6. checks the finished season's table against its 56 results (played 14 each, points, wins equal losses, champion and runner-up are ranks 1 and 2) and the players after the rollover (no duplicate or missing player, every squad player contracted to his club, no retired or free-agent player in a squad, squads of 18 to 22, at least one keeper and six bowling-capable players, ages and ratings in range);
7. records wall times, export size and hash, world-state size, IndexedDB rows and bytes per store, and process memory after a forced garbage collection.

The next season is played on the reloaded copy. When the export is refused (season 9 onwards) the season reloads on the same profile instead, so the career goes on.

## Summary

| Check | Seed a | Seed b |
| --- | --- | --- |
| Seasons completed | 20 | 20 |
| Export and import identical, seasons 1 to 8 | PASS (8 of 8) | PASS (8 of 8) |
| Export, seasons 9 to 20 | FAIL (12 of 12 refused: `LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED`) | FAIL (12 of 12, same) |
| Career archive list, seasons 9 to 20 | FAIL (empty list every season) | FAIL (same) |
| Reload identical and writable | PASS (20 of 20) | PASS (20 of 20) |
| Checkpoints corrupted | 0 | 0 |
| Archived replays | PASS (238 of 238 READY) | PASS (238 of 238 READY) |
| Competition integrity | PASS (20 of 20 seasons) | PASS (20 of 20) |
| Player lifecycle and squads | PASS (no break) | PASS (no break) |
| Gameplay model and world state version unchanged | PASS | PASS |
| Invariant breaks | 24 (12 export, 12 archive list; all D1) | 24 (same) |
| Last season's play time | 191 s | 195 s |
| Last successful export | season 8, 21.1 MB | season 8, 21.4 MB |

Determinism: the world-state hash after every rollover in seasons 1 to 8 is identical to an earlier run at `ff597a6` (same seeds, before the tooling changes), and to a run interrupted by a container restart.

## Defects

### D1. From season 9 a career cannot be exported, and its archive list reads as empty (FAIL)

**What happens.** After the eighth season closes, the career's stored match archives total about 121 to 123 MB of raw JSON (14.5 to 15.4 MB a season, 56 archives). In season 9 the raw total passes 128,000,000 bytes, `MAX_PERSISTENT_WORLD_EVENT_ARCHIVES_TOTAL_BYTES`. From then on:

- **Export .lcxxvi fails** with `LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED`, thrown by `IndexedDbPersistentWorldRepository.loadMatchEventArchives` (`packages/persistence/src/persistent-world.ts`, the `validatedBytes` check) when `CareerApplicationService.exportCareer` reads every archive. The player cannot back up or move the career.
- **`CareerApplicationService.loadCareerEventArchives` returns an empty list** (it catches the same error), so anything built on the whole archive list sees no matches. The bulk path of `loadCareerMatchDigests` (more than 8 missing digests, for example the first open of an older or imported save) fails silently the same way, and recovering a damaged save into a new slot (`loadCareer`, which copies every archive) would throw.
- An export made from such a career could not be imported either: `validatePersistentWorldMatchEventArchiveSet` (import) counts the same raw bytes against the same limit.

Play, saving, reloading and single-fixture replay keep working; no data is lost or corrupted.

**Why.** The write path counts the compressed stored payloads (`totalArchiveBytes` over the `CAREER_MATCH_EVENTS_GZIP_V1` rows in `commit`), while the read and import paths count uncompressed canonical JSON (`careerMatchEventArchiveByteLength`). [MATCH_ARCHIVE_STORAGE_V2.md](../design/MATCH_ARCHIVE_STORAGE_V2.md) says "The ceiling counts stored bytes" and "about 38 seasons at 128 MB"; the read side was not changed to match, so the real limit for export, import and the archive list is 8 seasons.

**Reproduce.** On this branch, with fake-indexeddb 6.0.1 installed outside the repository:

```bash
node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs scripts/soak-long-career.ts \
  --seed=stage16-soak-a --seasons=9 --team=3 --store=indexeddb --fake-indexeddb=<path>/build/esm/index.js --out=<file>
```

Season 9's row records `EXPORT_FAILED:LC_PERSISTENT_WORLD_MATCH_EVENT_ARCHIVE_TOTAL_SIZE_EXCEEDED` and `ARCHIVE_LIST_COUNT:0/504` (about 40 minutes). `--store=memory` does not reproduce it: the in-memory test repositories do not apply the limit. In the game: play a career past season 8, then Settings, **Export .lcxxvi**.

**Not fixed here.** The fix decides which bytes the ceiling limits on read and import (stored or raw, and whether a raw-size guard for memory is still wanted), which changes which saves and archives the game accepts. That is a persistence policy decision for a separate, reviewed pull request, not a measurement branch. Nothing in this branch changes it.

## Observations (not counted as breaks)

- **Time grows with the career.** Playing a season took 90 s in season 1 and 191 to 195 s in season 20 (53 commits a season, each rewriting and revalidating a world state that grows from 2.1 MB to 12.5 MB). Export took 4.7 s at season 1 and 46 s at season 8; import 5 s and 52 s. The rollover itself stays under 4 s.
- **Storage.** IndexedDB JSON grows by about 5 MB a season: 9 MB after season 1, 107 MB after season 20. At season 20 the `projections` store (compressed match archives, finished-season records and other rows) holds 84 MB, the three world-state checkpoints 17 MB and the stored roster packs 5 MB. Commits never reached the stored-bytes ceiling.
- **Memory.** Heap after a forced collection rose about 60 MiB a season (169 MiB to 591 MiB by season 8), stepped up once at season 9 to about 1.25 GiB, then rose about 10 MiB a season to 1.36 to 1.37 GiB at season 20; process RSS reached 4.1 to 4.3 GiB. These figures include fake-indexeddb, which keeps the whole profile, and every transaction with its written values, on the JavaScript heap. They are not a browser measurement and say nothing about Budget 8 (768 MiB), which needs the owner's PC.
- **The managed club, left unattended, sinks.** Neither managed club signed or renewed anyone (the soak makes no manager decisions). Both finished last in every season from 9 to 20 and kept squads of 18 to 19 with one keeper (13 of 20 seasons) and six bowling-capable players (20 of 20), the rollover's guaranteed minimums, below the lifecycle's targets of two and seven. AI clubs always met the targets. This is the game working as designed for an absent manager, not a defect.
- **Youth academy keeps growing.** Unpromoted prospects accumulate by about 11 a season: 277 and 287 at season 20 (the schema allows 10,000). The economy ledger grows about 130 entries a season (2,596 at season 20, limit 50,000).
- **Ages and ratings stay in range.** Active players were aged 16 to 37 in every season; T20 ratings 18 to 86 with season means of 49.9 to 52.7; 137 and 140 players retired over 20 seasons; 150 active players and 18 to 19 per squad throughout.

## Tooling notes

- fake-indexeddb keeps every transaction of a database, with the values it wrote, for the life of its factory (about 400 MB a season of world-state checkpoints). Importing into a fresh factory each season avoids this; when the export is refused, the soak copies the stored rows into a fresh factory before the reload, as copying a browser profile would. Without that, the heap grew 400 MB a season.
- Two earlier attempts at revision `c3fae21` treated the lifecycle's targets (two keepers, seven bowlers) as hard limits; the checks now break only below what the rollover guarantees and record the targets as soft-target misses. A run at `ff597a6` stopped at season 9 on D1, before the soak learned to carry on after a refused export; its seasons 1 to 8 match this run exactly. A run at this revision was cut short by a container restart and repeated in full.
- The two-season memory-store run in `tests/unit/long-career-soak.test.ts` is part of the normal suite; the 20-season run is a manual or nightly command.

## Per season

#### Seed `stage16-soak-a`, managed team `team-04`: timing, size, memory and round trip

| Season | Play (s) | Rollover (ms) | Export (s) | Import (s) | Reload (ms) | Export (MB) | Archives, raw (MB) | World state (MB) | Stored (MB) | RSS (MiB) | Heap used (MiB) | Export and import | Reload | Replays | Managed rank | Breaks |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| 1 | 89.5 | 1279 | 4.7 | 5.1 | 294 | 2.85 | 14.5 | 2.12 | 9.1 | 710 | 169 | PASS | PASS | 56/56 | 6 | 0 |
| 2 | 95.2 | 1508 | 10.1 | 11.2 | 390 | 5.48 | 29.6 | 2.62 | 13.6 | 1057 | 230 | PASS | PASS | 4/4 | 4 | 0 |
| 3 | 98.9 | 1534 | 14.1 | 16.0 | 495 | 8.11 | 44.8 | 3.16 | 18.2 | 1401 | 290 | PASS | PASS | 4/4 | 3 | 0 |
| 4 | 103.2 | 1630 | 19.8 | 21.6 | 595 | 10.76 | 60.3 | 3.68 | 22.8 | 1780 | 351 | PASS | PASS | 4/4 | 5 | 0 |
| 5 | 108.9 | 1785 | 27.5 | 28.4 | 584 | 13.34 | 75.5 | 4.19 | 27.2 | 2086 | 411 | PASS | PASS | 4/4 | 5 | 0 |
| 6 | 115.7 | 2143 | 31.7 | 33.2 | 781 | 15.93 | 90.7 | 4.71 | 31.7 | 2148 | 471 | PASS | PASS | 4/4 | 8 | 0 |
| 7 | 119.5 | 2010 | 38.1 | 42.3 | 890 | 18.50 | 105.9 | 5.22 | 36.2 | 2434 | 531 | PASS | PASS | 4/4 | 7 | 0 |
| 8 | 133.3 | 2179 | 46.1 | 52.1 | 953 | 21.10 | 121.2 | 5.75 | 40.7 | 2642 | 591 | PASS | PASS | 4/4 | 8 | 0 |
| 9 | 141.3 | 2369 | 33.4 | none | 1108 | none | list empty | 6.27 | 49.4 | 2973 | 1254 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 10 | 158.4 | 2695 | 35.4 | none | 1176 | none | list empty | 6.81 | 54.5 | 3304 | 1263 | FAIL (export refused) | PASS | 57/57 | 8 | 2 |
| 11 | 140.0 | 2588 | 34.3 | none | 1314 | none | list empty | 7.36 | 59.6 | 3407 | 1272 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 12 | 150.2 | 2799 | 36.3 | none | 1370 | none | list empty | 7.90 | 64.8 | 3471 | 1282 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 13 | 157.9 | 3113 | 35.4 | none | 1558 | none | list empty | 8.47 | 70.0 | 3609 | 1291 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 14 | 156.6 | 3362 | 37.9 | none | 1732 | none | list empty | 9.04 | 75.2 | 3699 | 1300 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 15 | 161.0 | 3529 | 38.2 | none | 1854 | none | list empty | 9.63 | 80.5 | 3725 | 1309 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 16 | 188.4 | 3460 | 37.6 | none | 2111 | none | list empty | 10.21 | 85.8 | 3814 | 1319 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 17 | 164.1 | 3506 | 39.8 | none | 2056 | none | list empty | 10.79 | 91.1 | 3924 | 1328 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 18 | 170.7 | 3579 | 39.2 | none | 2115 | none | list empty | 11.39 | 96.3 | 4028 | 1337 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 19 | 183.3 | 3898 | 36.1 | none | 2348 | none | list empty | 11.97 | 101.7 | 4136 | 1347 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 20 | 191.2 | 5055 | 38.2 | none | 2404 | none | list empty | 12.55 | 106.9 | 4051 | 1356 | FAIL (export refused) | PASS | 57/57 | 8 | 2 |

#### Seed `stage16-soak-a`: players and squads after each rollover

| Season | Active players | Squad sizes | Ages | T20 ratings (mean) | Retired (total) | Youth promoted | Academy | Free agents | Ledger entries | Soft-target misses |
| ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 151 | 18 to 19 | 17 to 37 | 18 to 85 (50.63) | 27 (27) | 22 | 46 | 28 | 285 | team-04 6 bowlers |
| 2 | 151 | 18 to 19 | 17 to 34 | 18 to 85 (51.07) | 5 (44) | 13 | 59 | 34 | 376 | team-04 1 keepers, team-04 6 bowlers |
| 3 | 151 | 18 to 19 | 17 to 34 | 18 to 86 (50.94) | 4 (54) | 13 | 72 | 40 | 494 | team-04 1 keepers, team-04 6 bowlers |
| 4 | 151 | 18 to 19 | 17 to 34 | 18 to 86 (50.79) | 2 (62) | 11 | 83 | 40 | 599 | team-04 6 bowlers |
| 5 | 151 | 18 to 19 | 17 to 33 | 18 to 86 (51.37) | 3 (67) | 11 | 94 | 40 | 695 | team-04 1 keepers, team-04 6 bowlers |
| 6 | 151 | 18 to 19 | 17 to 33 | 18 to 86 (51.61) | 1 (69) | 10 | 104 | 40 | 808 | team-04 1 keepers, team-04 6 bowlers |
| 7 | 150 | 18 to 19 | 17 to 34 | 18 to 86 (51.55) | 1 (72) | 10 | 114 | 40 | 910 | team-04 6 bowlers |
| 8 | 151 | 18 to 19 | 17 to 33 | 18 to 86 (51.63) | 2 (74) | 11 | 125 | 40 | 1019 | team-04 1 keepers, team-04 6 bowlers |
| 9 | 150 | 18 to 19 | 17 to 33 | 18 to 86 (52.28) | 0 (74) | 9 | 134 | 40 | 1136 | team-04 1 keepers, team-04 6 bowlers |
| 10 | 149 | 18 to 19 | 17 to 33 | 18 to 86 (51.9) | 2 (77) | 12 | 146 | 40 | 1264 | team-04 6 bowlers |
| 11 | 150 | 18 to 19 | 17 to 33 | 18 to 86 (51.46) | 1 (82) | 11 | 157 | 40 | 1367 | team-04 1 keepers, team-04 6 bowlers |
| 12 | 148 | 18 to 19 | 17 to 34 | 18 to 86 (51.81) | 0 (83) | 10 | 167 | 40 | 1509 | team-04 1 keepers, team-04 6 bowlers |
| 13 | 149 | 18 to 19 | 17 to 33 | 18 to 85 (51.72) | 0 (83) | 12 | 179 | 40 | 1642 | team-04 6 bowlers |
| 14 | 149 | 18 to 19 | 17 to 34 | 18 to 85 (52.33) | 1 (86) | 11 | 190 | 40 | 1781 | team-04 1 keepers, team-04 6 bowlers |
| 15 | 149 | 18 to 19 | 17 to 33 | 18 to 85 (51.94) | 8 (98) | 17 | 207 | 40 | 1918 | team-04 1 keepers, team-04 6 bowlers |
| 16 | 149 | 18 to 19 | 17 to 34 | 18 to 85 (52.05) | 1 (104) | 12 | 219 | 40 | 2058 | team-04 6 bowlers |
| 17 | 149 | 18 to 19 | 17 to 34 | 18 to 85 (51.8) | 4 (112) | 14 | 233 | 40 | 2198 | team-04 1 keepers, team-04 6 bowlers |
| 18 | 150 | 18 to 19 | 17 to 35 | 18 to 85 (51.32) | 6 (121) | 17 | 249 | 40 | 2332 | team-04 1 keepers, team-04 6 bowlers |
| 19 | 150 | 18 to 19 | 17 to 34 | 18 to 85 (51.45) | 5 (128) | 15 | 264 | 40 | 2471 | team-04 6 bowlers |
| 20 | 150 | 18 to 19 | 17 to 35 | 18 to 84 (51.44) | 5 (137) | 13 | 277 | 40 | 2596 | team-04 1 keepers, team-04 6 bowlers |

#### Seed `stage16-soak-b`, managed team `team-01`: timing, size, memory and round trip

| Season | Play (s) | Rollover (ms) | Export (s) | Import (s) | Reload (ms) | Export (MB) | Archives, raw (MB) | World state (MB) | Stored (MB) | RSS (MiB) | Heap used (MiB) | Export and import | Reload | Replays | Managed rank | Breaks |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| 1 | 91.0 | 1281 | 4.8 | 5.0 | 304 | 2.94 | 15.1 | 2.13 | 9.2 | 734 | 171 | PASS | PASS | 56/56 | 2 | 0 |
| 2 | 95.3 | 1705 | 10.6 | 11.1 | 418 | 5.59 | 30.3 | 2.65 | 13.8 | 1063 | 233 | PASS | PASS | 4/4 | 3 | 0 |
| 3 | 98.1 | 1589 | 14.9 | 15.8 | 567 | 8.21 | 45.5 | 3.17 | 18.4 | 1288 | 293 | PASS | PASS | 4/4 | 4 | 0 |
| 4 | 104.3 | 1564 | 21.2 | 22.1 | 622 | 10.87 | 61.1 | 3.68 | 22.9 | 1767 | 354 | PASS | PASS | 4/4 | 5 | 0 |
| 5 | 109.8 | 1872 | 28.6 | 28.9 | 654 | 13.54 | 76.8 | 4.19 | 27.5 | 2130 | 416 | PASS | PASS | 4/4 | 7 | 0 |
| 6 | 114.9 | 1992 | 32.3 | 33.3 | 713 | 16.20 | 92.5 | 4.72 | 32.1 | 2352 | 478 | PASS | PASS | 4/4 | 6 | 0 |
| 7 | 119.4 | 2000 | 39.1 | 41.1 | 884 | 18.80 | 107.9 | 5.24 | 36.6 | 2514 | 538 | PASS | PASS | 4/4 | 8 | 0 |
| 8 | 133.5 | 2329 | 46.6 | 52.8 | 955 | 21.40 | 123.3 | 5.76 | 41.1 | 2647 | 600 | PASS | PASS | 4/4 | 7 | 0 |
| 9 | 140.8 | 2526 | 33.1 | none | 1080 | none | list empty | 6.30 | 49.9 | 3055 | 1266 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 10 | 160.6 | 2713 | 34.1 | none | 1200 | none | list empty | 6.84 | 55.0 | 3478 | 1275 | FAIL (export refused) | PASS | 57/57 | 8 | 2 |
| 11 | 142.6 | 2653 | 34.4 | none | 1460 | none | list empty | 7.39 | 60.2 | 3550 | 1284 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 12 | 150.4 | 3010 | 36.6 | none | 1707 | none | list empty | 7.94 | 65.4 | 3615 | 1294 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 13 | 155.0 | 2855 | 35.7 | none | 1527 | none | list empty | 8.50 | 70.5 | 3755 | 1302 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 14 | 158.6 | 3180 | 37.3 | none | 1563 | none | list empty | 9.07 | 75.9 | 3880 | 1312 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 15 | 161.6 | 3400 | 39.3 | none | 2001 | none | list empty | 9.65 | 81.2 | 3859 | 1321 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 16 | 188.4 | 3419 | 36.4 | none | 1814 | none | list empty | 10.23 | 86.5 | 3958 | 1330 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 17 | 165.2 | 3832 | 39.1 | none | 1993 | none | list empty | 10.83 | 91.7 | 4078 | 1340 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 18 | 173.6 | 4043 | 39.9 | none | 2752 | none | list empty | 11.42 | 97.0 | 4169 | 1349 | FAIL (export refused) | PASS | 4/4 | 7 | 2 |
| 19 | 181.3 | 3636 | 35.8 | none | 1976 | none | list empty | 12.01 | 102.3 | 4272 | 1359 | FAIL (export refused) | PASS | 4/4 | 8 | 2 |
| 20 | 194.7 | 3741 | 38.7 | none | 2428 | none | list empty | 12.58 | 107.6 | 4175 | 1368 | FAIL (export refused) | PASS | 57/57 | 8 | 2 |

#### Seed `stage16-soak-b`: players and squads after each rollover

| Season | Active players | Squad sizes | Ages | T20 ratings (mean) | Retired (total) | Youth promoted | Academy | Free agents | Ledger entries | Soft-target misses |
| ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 151 | 18 to 19 | 16 to 37 | 18 to 85 (51.11) | 32 (32) | 24 | 46 | 26 | 288 | team-01 6 bowlers |
| 2 | 151 | 18 to 19 | 17 to 34 | 18 to 84 (51.06) | 5 (47) | 13 | 59 | 36 | 382 | team-01 1 keepers, team-01 6 bowlers |
| 3 | 151 | 18 to 19 | 17 to 35 | 18 to 86 (51.52) | 3 (54) | 12 | 71 | 40 | 499 | team-01 1 keepers, team-01 6 bowlers |
| 4 | 151 | 18 to 19 | 17 to 34 | 18 to 86 (51.86) | 0 (62) | 9 | 80 | 40 | 600 | team-01 6 bowlers |
| 5 | 151 | 18 to 19 | 17 to 33 | 18 to 86 (52.08) | 2 (69) | 10 | 90 | 40 | 696 | team-01 1 keepers, team-01 6 bowlers |
| 6 | 151 | 18 to 19 | 17 to 33 | 18 to 86 (51.96) | 3 (74) | 12 | 102 | 40 | 806 | team-01 1 keepers, team-01 6 bowlers |
| 7 | 151 | 18 to 19 | 17 to 33 | 18 to 86 (52.65) | 2 (77) | 11 | 113 | 40 | 909 | team-01 6 bowlers |
| 8 | 150 | 18 to 19 | 17 to 32 | 18 to 86 (52.63) | 1 (78) | 9 | 122 | 40 | 1017 | team-01 1 keepers, team-01 6 bowlers |
| 9 | 150 | 18 to 19 | 17 to 33 | 18 to 86 (52.41) | 3 (82) | 13 | 135 | 40 | 1137 | team-01 1 keepers, team-01 6 bowlers |
| 10 | 149 | 18 to 19 | 17 to 34 | 18 to 86 (52.65) | 1 (83) | 11 | 146 | 40 | 1255 | team-01 6 bowlers |
| 11 | 150 | 18 to 19 | 17 to 33 | 18 to 86 (52.38) | 1 (84) | 11 | 157 | 40 | 1375 | team-01 1 keepers, team-01 6 bowlers |
| 12 | 149 | 18 to 19 | 17 to 33 | 18 to 86 (52.04) | 3 (87) | 13 | 170 | 40 | 1511 | team-01 1 keepers, team-01 6 bowlers |
| 13 | 149 | 18 to 19 | 17 to 33 | 18 to 85 (52.06) | 2 (90) | 13 | 183 | 40 | 1634 | team-01 6 bowlers |
| 14 | 149 | 18 to 19 | 17 to 34 | 18 to 85 (51.84) | 3 (93) | 13 | 196 | 40 | 1779 | team-01 1 keepers, team-01 6 bowlers |
| 15 | 149 | 18 to 19 | 17 to 34 | 18 to 83 (51.17) | 4 (98) | 15 | 211 | 40 | 1912 | team-01 1 keepers, team-01 6 bowlers |
| 16 | 150 | 18 to 19 | 17 to 34 | 18 to 84 (50.54) | 6 (105) | 17 | 227 | 40 | 2042 | team-01 6 bowlers |
| 17 | 150 | 18 to 19 | 17 to 35 | 18 to 85 (50.51) | 7 (113) | 16 | 243 | 40 | 2189 | team-01 1 keepers, team-01 6 bowlers |
| 18 | 149 | 18 to 19 | 17 to 35 | 18 to 85 (49.99) | 6 (125) | 16 | 259 | 40 | 2328 | team-01 1 keepers, team-01 6 bowlers |
| 19 | 149 | 18 to 19 | 17 to 35 | 18 to 85 (49.93) | 5 (134) | 16 | 274 | 40 | 2459 | team-01 6 bowlers |
| 20 | 150 | 18 to 19 | 17 to 36 | 18 to 85 (49.94) | 4 (140) | 13 | 287 | 40 | 2583 | team-01 1 keepers, team-01 6 bowlers |
