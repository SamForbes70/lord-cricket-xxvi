# Stage 16 part 4: long-career soak, second seed after streaming export and import (4 December 2026)

**Result: PASS, 20 of 20 seasons on seed `stage16-soak-b`, with export, import into a fresh profile, reload and every check after every season.** No invariant break. The world state hash after every one of the 20 rollovers is the same as in the first run on 2 December (no outcome change), and the export file is the same size, byte count for byte count, for seasons 1 to 8, the only seasons that run could export. The heap an import added stayed between 61 and 265 MiB in every season, and an export added 116 to 345 MiB.

This is an agent's run in a Linux container, not the owner's. Stage 16 stays as recorded ([OWNER_DIRECTION_2026-11-18.md](OWNER_DIRECTION_2026-11-18.md)): passed by the owner's direction only, with parts 1 to 3 NOT RUN and needing the owner, and the owner's own browser soak NOT RUN. Together with the first seed ([3 December addendum](LONG_CAREER_SOAK_ADDENDUM_2026-12-03.md)) both seeds of the agent's soak have now passed 20 seasons with export and import every season; nothing here marks an owner gate passed.

## What ran

| Item | Value |
| --- | --- |
| Revision | `88cc4184afc8ccad9174e668de709050163ae9df` (`main` after #247; includes streaming career export and import, [ADR 044](../decisions/ADR-044-STREAMING-CAREER-EXPORT.md), merged as #236), worktree on branch `verify/stage16-soak-seed-b`. No code was changed for this run. |
| Date (UTC) | 4 December 2026, the reported run (attempt 2) 00:32:04 to 02:04:17 (`totalWallMs` 5,524,603, about 92 minutes) |
| Environment | Linux container, 4 CPUs shared with three other agents' work (load average about 5 to 7), 15 GB; Node v22.23.4, linux-x64 |
| Storage | The production repositories on fake-indexeddb 6.0.1, installed outside the repository, as in the earlier runs |
| Career, seed | New career with default options (world state V7, `calibrated-t20-03`, model hash `520d635a…a56ca6`), seed `stage16-soak-b`, managed team `team-01` |
| Heap limit | 4 GiB, as in the earlier runs (not raised) |

Command (the wrapper script runs exactly this from the worktree, with stdout and stderr to a log, then appends the exit code and the finish time):

```bash
MALLOC_ARENA_MAX=2 node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs \
  scripts/soak-long-career.ts --seed=stage16-soak-b --seasons=20 --team=0 --store=indexeddb \
  --fake-indexeddb=<fake-indexeddb 6.0.1>/build/esm/index.js --full-replay=1,10,20 --max-rss-mib=6500 \
  --keep-exports=<scratch>/exports --out=<scratch>/soak-b-20.json
```

Exit code 0. Final line:

```json
{"status":"PASS","seed":"stage16-soak-b","store":"indexeddb","seasonsCompleted":20,"invariantBreakCount":0,"aborted":null}
```

**Restart, attempt 1.** The same command first started at 2026-12-03T23:49:17Z on the same revision. It completed seasons 1 to 11 with no break, then the container restarted at about 00:30 and the process ended with it (its log stops after season 11 with no final line and no exit code). fake-indexeddb is in memory, so the career could not be resumed; the run was started again from season 1 at 00:32:04 (attempt 2). Attempt 2 is the run reported here. Attempt 1's per-season output and exports were kept outside the repository and are compared with attempt 2 below.

The soak's checks every season are those of the first report ([LONG_CAREER_SOAK.md](LONG_CAREER_SOAK.md), "What ran"), with the export memory sampling added on 3 December. The raw output, log and exports are not committed (about 540 MB of exports).

## Summary

| Check | Result |
| --- | --- |
| Seasons completed | 20 of 20 |
| Export and import, identical world state (hash and canonical JSON) | PASS, 20 of 20 |
| Reload identical and writable | PASS, 20 of 20 |
| Career archive list (count equals 56 per season, the same in the import) | PASS, 20 of 20 (1,120 at season 20) |
| Roster packs, source and import | PASS, 20 of 20 (21 at season 20) |
| Checkpoints corrupted | 0 |
| Archived replays | PASS, 238 of 238 READY (all 56 in season 1, 57 in seasons 10 and 20, 4 in every other season) |
| Competition checks | PASS, 20 of 20 seasons (56 fixtures, wins equal losses, 112 points; ties in seasons 4, 5, 7, 14, 16, 17 and 20, no no-results) |
| Player-lifecycle and squad checks | PASS, no break (149 to 151 active players, squads of 18 to 19) |
| Invariant breaks | 0 |
| Soft-target misses | 33, all `team-01`: squad bowlers below target (6) in all 20 seasons, squad keepers below target (1) in 13; the same misses, season by season, as the first run on 2 December |
| World state hash after every rollover | identical to the 2 December run, seasons 1 to 20 |
| Export file size | identical to the 2 December run, seasons 1 to 8 (seasons 9 to 20 were refused then); identical to attempt 1, seasons 1 to 11 |
| Season 20 | archives 309.9 MB raw, 66.8 MB stored (52.2% of the 128 MB ceiling); export file 52.5 MB; IndexedDB 95.8 MB of JSON (projections 1,163 rows and 84.0 MB, snapshots 2 rows and 11.4 MB) |

## Per season: export and import memory

"Before" is the heap or RSS just before the step, after a forced collection; "peak" is the highest value sampled every 20 ms during the step (a lower bound: a long synchronous stretch is sampled only at its ends). "Added" is peak heap minus heap before. "After season" is after a forced collection at the end of the season, on the reloaded copy. The "before" heap is high and grows about 110 MiB a season mostly because fake-indexeddb keeps every value written to the playing profile, overwritten ones included, on the JavaScript heap (a test-double artefact noted in the soak code); a browser keeps IndexedDB outside the page's heap. Sizes in MB are 10^6 bytes; memory in MiB.

| Season | Play (s) | Export (s) | Import (s) | Export (MB) | Raw (MB) | Stored (MB) | Export heap before / peak | Export heap added | Export RSS before / peak | Import heap before / peak | Import heap added | Import RSS before / peak | Heap after season | RSS after season | Round trip | Replays | Breaks |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | ---: | --- | ---: | ---: | --- | ---: | ---: |
| 1 | 65.2 | 4.0 | 4.1 | 2.94 | 15.1 | 3.4 | 283 / 414 | 131 | 662 / 754 | 283 / 344 | 61 | 692 / 729 | 150 | 573 | PASS | 56/56 | 0 |
| 2 | 69.9 | 6.4 | 6.2 | 5.59 | 30.3 | 6.8 | 428 / 600 | 173 | 899 / 1,021 | 428 / 513 | 85 | 942 / 991 | 187 | 774 | PASS | 4/4 | 0 |
| 3 | 71.5 | 10.0 | 9.4 | 8.21 | 45.5 | 10.1 | 541 / 746 | 205 | 1,323 / 1,428 | 540 / 617 | 77 | 1,350 / 1,388 | 222 | 1,169 | PASS | 4/4 | 0 |
| 4 | 76.6 | 13.7 | 12.4 | 10.87 | 61.1 | 13.5 | 653 / 940 | 287 | 1,513 / 1,676 | 653 / 742 | 89 | 1,553 / 1,605 | 258 | 1,358 | PASS | 4/4 | 0 |
| 5 | 76.6 | 17.8 | 15.9 | 13.54 | 76.8 | 17.0 | 766 / 910 | 144 | 1,887 / 1,946 | 766 / 866 | 100 | 1,899 / 1,986 | 294 | 1,704 | PASS | 4/4 | 0 |
| 6 | 79.0 | 21.6 | 19.7 | 16.20 | 92.5 | 20.4 | 878 / 994 | 116 | 1,987 / 2,050 | 878 / 1,023 | 146 | 2,021 / 2,102 | 330 | 1,822 | PASS | 4/4 | 0 |
| 7 | 85.2 | 26.6 | 24.6 | 18.80 | 107.9 | 23.7 | 989 / 1,157 | 167 | 2,134 / 2,204 | 989 / 1,123 | 133 | 2,153 / 2,246 | 364 | 1,942 | PASS | 4/4 | 0 |
| 8 | 93.9 | 31.7 | 26.5 | 21.40 | 123.3 | 27.0 | 1,099 / 1,242 | 143 | 2,233 / 2,288 | 1,099 / 1,256 | 158 | 2,236 / 2,349 | 400 | 2,025 | PASS | 4/4 | 0 |
| 9 | 92.4 | 35.6 | 27.9 | 23.96 | 138.5 | 30.3 | 1,207 / 1,369 | 163 | 2,254 / 2,359 | 1,206 / 1,377 | 170 | 2,305 / 2,407 | 435 | 2,089 | PASS | 4/4 | 0 |
| 10 | 83.0 | 36.9 | 33.5 | 26.54 | 153.8 | 33.6 | 1,316 / 1,499 | 184 | 2,474 / 2,590 | 1,316 / 1,478 | 162 | 2,544 / 2,633 | 470 | 2,238 | PASS | 57/57 | 0 |
| 11 | 95.1 | 42.5 | 38.2 | 29.19 | 169.6 | 37.0 | 1,425 / 1,634 | 208 | 2,559 / 2,693 | 1,425 / 1,623 | 198 | 2,570 / 2,777 | 506 | 2,335 | PASS | 4/4 | 0 |
| 12 | 96.5 | 44.1 | 42.6 | 31.74 | 184.8 | 40.2 | 1,536 / 1,779 | 243 | 2,718 / 2,843 | 1,536 / 1,754 | 218 | 2,772 / 2,935 | 542 | 2,513 | PASS | 4/4 | 0 |
| 13 | 102.4 | 49.8 | 44.5 | 34.28 | 200.0 | 43.5 | 1,644 / 1,930 | 286 | 2,842 / 2,974 | 1,644 / 1,834 | 190 | 2,919 / 3,072 | 576 | 2,644 | PASS | 4/4 | 0 |
| 14 | 127.6 | 62.1 | 60.2 | 36.96 | 216.1 | 46.9 | 1,755 / 2,033 | 279 | 2,989 / 3,086 | 1,754 / 1,969 | 215 | 3,008 / 3,148 | 614 | 2,664 | PASS | 4/4 | 0 |
| 15 | 119.9 | 66.3 | 61.0 | 39.58 | 231.9 | 50.3 | 1,868 / 2,140 | 271 | 3,072 / 3,193 | 1,868 / 2,094 | 225 | 3,146 / 3,280 | 650 | 2,801 | PASS | 4/4 | 0 |
| 16 | 135.2 | 78.3 | 76.7 | 42.18 | 247.6 | 53.6 | 1,980 / 2,242 | 262 | 3,270 / 3,379 | 1,980 / 2,218 | 238 | 3,338 / 3,496 | 686 | 2,943 | PASS | 4/4 | 0 |
| 17 | 157.4 | 81.6 | 87.5 | 44.75 | 263.0 | 56.9 | 2,091 / 2,376 | 285 | 3,420 / 3,565 | 2,091 / 2,336 | 245 | 3,556 / 3,692 | 722 | 3,107 | PASS | 4/4 | 0 |
| 18 | 151.1 | 78.2 | 79.3 | 47.33 | 278.5 | 60.2 | 2,204 / 2,499 | 295 | 3,587 / 3,763 | 2,204 / 2,469 | 265 | 3,662 / 3,895 | 758 | 3,296 | PASS | 4/4 | 0 |
| 19 | 169.2 | 98.1 | 79.4 | 49.91 | 294.0 | 63.5 | 2,314 / 2,616 | 302 | 3,812 / 3,944 | 2,314 / 2,579 | 264 | 3,923 / 4,115 | 794 | 3,446 | PASS | 4/4 | 0 |
| 20 | 147.3 | 108.1 | 105.5 | 52.54 | 309.9 | 66.8 | 2,427 / 2,771 | 345 | 3,524 / 3,752 | 2,426 / 2,684 | 257 | 3,737 / 3,943 | 830 | 3,510 | PASS | 57/57 | 0 |

Highest values in the run: export peak heap 2,771 MiB (season 20, 68% of the 4 GiB limit), export peak RSS 3,945 MiB (season 19); import peak heap 2,684 MiB (season 20), import peak RSS 4,115 MiB (season 19), under the soak's 6,500 MiB RSS guard. The heap an import added (61 to 265 MiB) and an export added (116 to 345 MiB) grew slowly with the career but stayed well below the 2 December figures on `main` before streaming (for seed `a`, 196 MiB at season 1 rising to 845 MiB at season 8 for an import), and in line with seed `a` on the streaming build (67 to 277 MiB for an import, 130 to 352 MiB for an export). The first seed-`b` run on 2 December did not sample step memory, so there is no seed-`b` "before streaming" figure to set beside these.

## Comparison with the earlier seed-b run and with attempt 1

The first run on 2 December ([LONG_CAREER_SOAK.md](LONG_CAREER_SOAK.md), [LONG_CAREER_SOAK.json](LONG_CAREER_SOAK.json), revision `063a447`) is the only earlier seed-`b` record; the 2 December re-run after the D1 fix and the 3 December run were seed `a` only. Hash is the full SHA-256 of the canonical world state after the rollover (first 16 hex digits shown).

| Season | World state hash after rollover | Same as 2 December | Same in attempt 1 | Export bytes | Export bytes, 2 December | Export bytes, attempt 1 |
| ---: | --- | --- | --- | ---: | ---: | ---: |
| 1 | `bb99fcf6e3649205` | yes | yes | 2,943,631 | 2,943,631 | 2,943,631 |
| 2 | `4a5f353294433d9e` | yes | yes | 5,590,631 | 5,590,631 | 5,590,631 |
| 3 | `fc85c24bbacfdf8a` | yes | yes | 8,209,744 | 8,209,744 | 8,209,744 |
| 4 | `21d164dbb31588f9` | yes | yes | 10,873,174 | 10,873,174 | 10,873,174 |
| 5 | `00cb1e488b516d89` | yes | yes | 13,540,375 | 13,540,375 | 13,540,375 |
| 6 | `5b2036e2f31a20aa` | yes | yes | 16,197,819 | 16,197,819 | 16,197,819 |
| 7 | `57d89d9826eecf68` | yes | yes | 18,797,042 | 18,797,042 | 18,797,042 |
| 8 | `f9b70095d88df1f4` | yes | yes | 21,399,837 | 21,399,837 | 21,399,837 |
| 9 | `9d08263cfd913f58` | yes | yes | 23,964,861 | none (refused) | 23,964,861 |
| 10 | `c608bd1255f51cac` | yes | yes | 26,535,134 | none (refused) | 26,535,134 |
| 11 | `df3c5c38ec2f0668` | yes | yes | 29,187,241 | none (refused) | 29,187,241 |
| 12 | `fc2603d3e9330070` | yes | not reached | 31,740,767 | none (refused) | not reached |
| 13 | `f2f59e100d199f86` | yes | not reached | 34,282,402 | none (refused) | not reached |
| 14 | `0775ee979c4486ed` | yes | not reached | 36,961,813 | none (refused) | not reached |
| 15 | `82091d9dbe610a47` | yes | not reached | 39,577,868 | none (refused) | not reached |
| 16 | `00da54b113ee0e57` | yes | not reached | 42,183,281 | none (refused) | not reached |
| 17 | `2e65359c6c94b956` | yes | not reached | 44,749,855 | none (refused) | not reached |
| 18 | `6bcc90f2145c026a` | yes | not reached | 47,334,893 | none (refused) | not reached |
| 19 | `ffebb736e6d2d1b5` | yes | not reached | 49,910,680 | none (refused) | not reached |
| 20 | `f95bd22997802c94` | yes | not reached | 52,542,899 | none (refused) | not reached |

- **Against 2 December.** Every rollover hash matches, seasons 1 to 20, and so do the world state JSON size, the champion, the managed team's rank, the lifecycle figures and the soft-target misses of every season. The export file sizes match for seasons 1 to 8, and the raw archive bytes too. Seasons 9 to 20 have no earlier export to compare (refused by D1 then). The export SHA-256 recorded by the soak is not comparable between runs, because the file carries the wall-clock `exportedAt` (see below).
- **Attempt 1 against attempt 2, seasons 1 to 11.** The world state hash after every rollover, the final season state hash, the export byte count, the archive raw and stored bytes, the round trip, replays, competition, lifecycle and soft-target misses are identical in all 11 seasons. The export files are not byte-identical, and so their SHA-256 differ: unpacking each pair of files shows that 7 of the 8 entries in the archive are byte-identical (same CRC and compressed size) and the only difference is in `manifest.json`, in three fields set at run time: `exportedAt`, the save's `updatedAt` and, from season 2 (when the career lives in an imported profile), the imported save's random id (`import-<32 hex>`). With those three masked, every entry is identical in all 11 seasons. This is expected and is why the 3 December addendum fixed the clock and the id for its identity check.

## Export and import memory, one career file per process

`scripts/measure-career-export-memory.ts` (at `88cc418`, the soak's revision) imports one export into a fresh profile and exports it again, with the clock fixed at 2026-12-03T00:00:00.000Z and the imported save's id fixed, in a fresh Node process (4 GiB heap) for each file, as in the 3 December addendum. It ran on attempt 2's exports for seasons 1, 10 and 20, and on attempt 1's exports for seasons 1 and 10, on 4 December 2026 from about 02:06 to 02:11:54 UTC, one process after another, each with exit code 0:

```bash
node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs scripts/measure-career-export-memory.ts \
  --file=<scratch>/exports/season-NN.lcxxvi --fake-indexeddb=<fake-indexeddb 6.0.1>/build/esm/index.js
```

The export runs after the import in the same process, so its RSS includes what the import left. The re-export is 15 to 27 bytes longer than the soak's file because the fixed id and clock have a different length from the run-time ones.

| Season file | File (MB) | Import heap before / peak (MiB) | Import RSS before / peak (MiB) | Export heap before / peak (MiB) | Export RSS before / peak (MiB) | Re-export SHA-256 | Attempt 1's file, same season |
| ---: | ---: | --- | --- | --- | --- | --- | --- |
| 1 | 2.94 | 95 / 222 | 256 / 427 | 106 / 216 | 367 / 422 | `96cc5013a78d3f0adb7d0e2633d0fb26001fff5f7682ea5e88e45d846c7e9cca` | same SHA-256 |
| 10 | 26.54 | 95 / 205 | 320 / 542 | 152 / 487 | 454 / 741 | `bffca0cba15b3318cf3c764ba2d9f1384c34126e0d5af2d386f9aa9d8712fd10` | same SHA-256 |
| 20 | 52.54 | 94 / 333 | 314 / 736 | 206 / 595 | 611 / 890 | `624730fb55f93f0ceff47b53936bd474e09b84f2f11d650dd9cf9c260dfca204` | attempt 1 has no season 20 |

With the clock and the id fixed, attempt 1's and attempt 2's season 1 and season 10 files re-export to the same bytes, which agrees with the finding above that the two attempts' exports differ only in the run-time fields. In a fresh process the season 20 import peaked at 333 MiB of heap and 736 MiB RSS, and the export at 595 MiB of heap and 890 MiB RSS, close to seed `a`'s season 20 on the streaming build (296 and 657 MiB for the import, 588 and 858 MiB for the export).


## Failures and misses

- No FAIL and no invariant break in the reported run.
- Soft-target misses (reported, not breaks): 33, listed in the summary; the same as on 2 December, and of the same kind as seed `a`.
- Attempt 1 did not finish: the container restarted during season 12. It is not a failure of the game; it is recorded so the reported run's start time is understood.
- Wall times depend on the shared load (play took 65 to 169 s a season here, 91 to 195 s on 2 December); they are not a benchmark.

## Not done

- The owner's own browser soak on their PC (checklist part 4), and Stage 16 parts 1 to 3: NOT RUN, they need the owner.
- A browser measurement of export and import memory: these figures are Node with fake-indexeddb.
- Seasons beyond 20 on either seed: NOT RUN.
