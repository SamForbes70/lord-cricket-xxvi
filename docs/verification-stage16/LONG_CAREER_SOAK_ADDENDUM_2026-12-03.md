# Stage 16 part 4: long-career soak, addendum after streaming export and import (3 December 2026)

**Result: PASS, 20 of 20 seasons on seed `stage16-soak-a`, with export, import into a fresh profile, reload and every check after every season.** The memory an export or an import adds no longer grows with the career: an import added 67 to 277 MiB of heap at every season from 1 to 20, where `main` added 196 MiB at season 1 rising to 845 MiB at season 8. The export file is byte-identical with `main` for the same career.

This is an agent's run in a Linux container, not the owner's. Stage 16 stays as recorded ([OWNER_DIRECTION_2026-11-18.md](OWNER_DIRECTION_2026-11-18.md)): passed by the owner's direction only, with parts 1 to 3 NOT RUN and needing the owner, and the owner's own browser soak NOT RUN. The second seed, `stage16-soak-b`, was not re-run.

## The change

Owner decision 5 of 3 December 2026 ([record](../decisions/OWNER_DECISIONS_2026-12-03.md)), implemented as [ADR 044](../decisions/ADR-044-STREAMING-CAREER-EXPORT.md): export hands on one archive at a time to a gzip stream; import decompresses the match events chunk by chunk, validates one archive at a time and keeps only its stored (compressed) form for the commit. No new export version, no engine, model, world state, save format or outcome change.

## What ran

| Item | Value |
| --- | --- |
| Revisions | Soak and the branch side of the seasons 12, 16 and 20 measurements: `6a7612b` (branch `fix/streaming-career-export`, `main` at `8b292c1` plus the streaming change). Final head `8974afa` differs only in the incremental SHA-256 (an in-package implementation instead of `@noble/hashes`, for the package boundary check); it was measured again on the season 1, 4 and 8 files and gave the same SHA-256 as `main`. "main": a copy of `8b292c1` built in scratch space (`git archive`). |
| Date (UTC) | 3 December 2026, soak 00:46 to 02:41 (6,897 s) |
| Environment | Linux container, 4 CPUs shared with two other agents' work, 16 GB; Node v22.23.4. The container restarted once at about 00:45; the soak was restarted from season 1 and is the run reported here. |
| Storage | The production repositories on fake-indexeddb 6.0.1, installed outside the repository, as in the earlier runs |
| Career, seed | New career with default options (world state V7, `calibrated-t20-03`), seed `stage16-soak-a`, managed team `team-04` |
| Heap limit | 4 GiB, as in the earlier runs (not raised) |

Soak command (from the copy of `6a7612b`):

```bash
MALLOC_ARENA_MAX=2 node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs \
  scripts/soak-long-career.ts --seed=stage16-soak-a --seasons=20 --team=3 --store=indexeddb \
  --fake-indexeddb=<fake-indexeddb 6.0.1>/build/esm/index.js --full-replay=1,10,20 --max-rss-mib=6500 \
  --keep-exports=<scratch>/exports-branch --out=<scratch>/soak-branch-20.json
```

Exit code 0, `{"status":"PASS","seasonsCompleted":20,"invariantBreakCount":0,"aborted":null}`. The same command with `--seasons=8` and `--full-replay=1` ran on the copy of `main` for the "before" figures (exit code 0, PASS, 8 seasons). The soak now records, for each export and import, the heap and RSS after a forced collection just before the step and the highest values sampled every 20 ms during it (`exportMemory`, `importMemory`); a long synchronous stretch is sampled only at its ends, so the peaks are lower bounds. Before the export it now lets go of the archive list it reads for its own checks and of the career's statistics cache, so the figures are the export's and the import's own.

## Summary

| Check | Result |
| --- | --- |
| Seasons completed | 20 of 20 |
| Export and import, identical world state (hash and canonical JSON) | PASS, 20 of 20 |
| Career archive list (count equals 56 per season) | PASS, 20 of 20 (1,120 at season 20) |
| Reload identical and writable | PASS, 20 of 20 |
| Archived replays | PASS, 238 of 238 READY (all 56 in season 1, 57 in seasons 10 and 20) |
| Competition and player-lifecycle checks | PASS, no break (soft targets missed as in earlier runs: squad keepers and bowlers below target) |
| Invariant breaks | 0 |
| World state hash after every rollover | identical to the 2 December runs, seasons 1 to 15 (no outcome change); seasons 16 to 20 had no earlier record |
| Export file size | identical to the 2 December addendum, byte count for byte count, seasons 1 to 15 |
| Season 20 | 306.9 MB raw archives, 66.2 MB stored (51.7% of the 128 MB ceiling), export file 52.1 MB |

## Export and import memory, main against the branch, one career file per process

`scripts/measure-career-export-memory.ts` imports one export into a fresh profile and exports it again, with the clock and the imported save's id fixed, in a fresh Node process (4 GiB heap) for each file and build. Files for seasons 1, 4 and 8 are the `main` soak's exports; 12, 16 and 20 are the branch soak's. The export runs after the import in the same process, so its RSS includes what the import left; the heap figures are after a forced collection.

| Season file | File (MB) | Import peak heap, main / branch (MiB) | Import peak RSS, main / branch (MiB) | Export peak heap, main / branch (MiB) | Export peak RSS, main / branch (MiB) | Export SHA-256, main and branch |
| ---: | ---: | --- | --- | --- | --- | --- |
| 1 | 2.85 | 272 / 219 | 498 / 404 | 255 / 214 | 563 / 402 | `430c85394963849620075d1f842d4a33b85a57d1a8c0aa829a6deba5c0143a14` (identical) |
| 4 | 10.76 | 628 / 201 | 1185 / 409 | 453 / 424 | 1298 / 640 | `5ddda348ff2462d8803de20798b5be05be6592366981208adc0a3001e773a272` (identical) |
| 8 | 21.10 | 1057 / 245 | 2120 / 532 | 614 / 465 | 1951 / 761 | `da8e53c24ee4dfdd73417aad6a82f419e71f8016828e8079c425f0c6b3265ba2` (identical) |
| 12 | 31.35 | 1538 / 267 | 3010 / 624 | 1145 / 505 | 3039 / 856 | `5bf1eb461156515bfbb30eec82593c13f90d1a443da11c82fa98628341d1e113` (identical) |
| 16 | 41.69 | 2015 / 301 | 3926 / 645 | 1509 / 549 | 3942 / 801 | `3b39fd8bed6f31818feb80d5967b46a4fefdb2f10ff3d1e19d12bef259c50a41` (identical) |
| 20 | 52.07 | 2501 / 296 | 4882 / 657 | 1875 / 588 | 4912 / 858 | `84bf1632e4efa709e6b633384a0f44228b7ca43ab5bfd89b79bfb975a0818b7a` (identical) |

Every export has the same SHA-256 on both builds. Both builds ran on the same Linux machine: the guarantee is byte identity on one platform, because Node's zlib compresses differently on Windows, with `main`'s writer as with this one (ADR 044). On `main` the import's heap grows about 115 MiB and its RSS about 230 MiB per season of career, and at season 20 its RSS is 4.9 GB; on the branch the import stays between 201 and 301 MiB of heap and 404 and 657 MiB RSS from season 1 to 20. The branch export's heap still grows slowly (214 to 588 MiB): it holds the stored rows (66 MB at season 20, bounded by the ceiling), the world state, and the finished file, and here fake-indexeddb also keeps the imported profile on the JavaScript heap.

## Per season, in the soak

"Heap added" is the step's peak heap minus the heap just before it (MiB). "Heap after season" is after a forced collection at the end of the season: it grows about 35 MiB a season because fake-indexeddb keeps every stored value on the JavaScript heap and the process holds two profiles; a browser keeps IndexedDB outside the page's heap.

| Season | Play (s) | Export (s) | Import (s) | Export (MB) | Raw (MB) | Stored (MB) | Export heap added, main | Export heap added, branch | Import heap added, main | Import heap added, branch | Export peak RSS, main / branch (MiB) | Import peak RSS, main / branch (MiB) | Heap after season (MiB) | Round trip | Replays | Hash as before | Breaks |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | --- | ---: | --- | ---: |
| 1 | 83.2 | 7.5 | 5.1 | 2.85 | 14.5 | 3.3 | 153 | 130 | 196 | 67 | 770 / 789 | 778 / 771 | 148 | PASS | 56/56 | yes | 0 |
| 2 | 99.4 | 11.1 | 9.9 | 5.48 | 29.6 | 6.6 | 204 | 163 | 283 | 94 | 1252 / 1149 | 1337 / 1119 | 185 | PASS | 4/4 | yes | 0 |
| 3 | 91.9 | 12.7 | 20.5 | 8.11 | 44.8 | 10.0 | 250 | 239 | 415 | 112 | 1446 / 1318 | 1449 / 1270 | 220 | PASS | 4/4 | yes | 0 |
| 4 | 102.3 | 18.8 | 23.1 | 10.76 | 60.3 | 13.4 | 336 | 196 | 452 | 126 | 1912 / 1319 | 1832 / 1306 | 255 | PASS | 4/4 | yes | 0 |
| 5 | 95.6 | 30.5 | 28.5 | 13.34 | 75.5 | 16.7 | 418 | 135 | 525 | 137 | 2272 / 1690 | 2304 / 1702 | 290 | PASS | 4/4 | yes | 0 |
| 6 | 110.9 | 34.1 | 25.4 | 15.93 | 90.7 | 20.0 | 503 | 192 | 664 | 139 | 2723 / 2103 | 2737 / 2124 | 325 | PASS | 4/4 | yes | 0 |
| 7 | 118.7 | 34.2 | 48.2 | 18.50 | 105.9 | 23.3 | 575 | 296 | 746 | 126 | 2912 / 2221 | 2950 / 2200 | 360 | PASS | 4/4 | yes | 0 |
| 8 | 114.7 | 41.8 | 37.1 | 21.10 | 121.2 | 26.6 | 466 | 205 | 845 | 153 | 3100 / 2182 | 3060 / 2217 | 395 | PASS | 4/4 | yes | 0 |
| 9 | 123.1 | 54.1 | 46.5 | 23.64 | 136.3 | 29.9 | n/a | 206 | n/a | 156 | n/a / 2476 | n/a / 2523 | 430 | PASS | 4/4 | yes | 0 |
| 10 | 128.0 | 51.6 | 46.7 | 26.16 | 151.2 | 33.1 | n/a | 201 | n/a | 161 | n/a / 2633 | n/a / 2731 | 464 | PASS | 57/57 | yes | 0 |
| 11 | 138.6 | 59.1 | 66.0 | 28.72 | 166.4 | 36.4 | n/a | 203 | n/a | 174 | n/a / 2722 | n/a / 2842 | 499 | PASS | 4/4 | yes | 0 |
| 12 | 154.5 | 80.0 | 78.7 | 31.35 | 182.1 | 39.7 | n/a | 316 | n/a | 180 | n/a / 2866 | n/a / 2898 | 535 | PASS | 4/4 | yes | 0 |
| 13 | 171.2 | 79.6 | 86.8 | 33.93 | 197.6 | 43.0 | n/a | 287 | n/a | 189 | n/a / 2879 | n/a / 3001 | 571 | PASS | 4/4 | yes | 0 |
| 14 | 166.3 | 93.9 | 88.4 | 36.51 | 213.1 | 46.3 | n/a | 276 | n/a | 242 | n/a / 3032 | n/a / 3083 | 606 | PASS | 4/4 | yes | 0 |
| 15 | 137.1 | 69.0 | 69.4 | 39.12 | 228.7 | 49.7 | n/a | 280 | n/a | 231 | n/a / 3248 | n/a / 3276 | 643 | PASS | 4/4 | yes | 0 |
| 16 | 154.9 | 76.3 | 82.0 | 41.69 | 244.2 | 53.0 | n/a | 336 | n/a | 239 | n/a / 3433 | n/a / 3475 | 679 | PASS | 4/4 | n/a | 0 |
| 17 | 149.0 | 81.3 | 79.4 | 44.32 | 260.1 | 56.3 | n/a | 326 | n/a | 253 | n/a / 3540 | n/a / 3660 | 715 | PASS | 4/4 | n/a | 0 |
| 18 | 167.8 | 85.2 | 84.2 | 46.85 | 275.4 | 59.5 | n/a | 298 | n/a | 274 | n/a / 3720 | n/a / 3856 | 751 | PASS | 4/4 | n/a | 0 |
| 19 | 157.8 | 90.4 | 94.4 | 49.50 | 291.3 | 62.9 | n/a | 299 | n/a | 277 | n/a / 3918 | n/a / 4052 | 788 | PASS | 4/4 | n/a | 0 |
| 20 | 169.0 | 101.7 | 98.0 | 52.07 | 306.9 | 66.2 | n/a | 352 | n/a | 263 | n/a / 3746 | n/a / 3898 | 824 | PASS | 57/57 | n/a | 0 |

## Where the memory went on main

From the code on `main` at `8b292c1` (detail in ADR 044): an export loaded every archive and parsed it, validated the whole set again at once (a second parsed copy and every stored payload), then built the whole match-event text, its bytes and a copy for gzip. An import held the whole decompressed text, every line, every parsed archive and a validated copy, and its commit validated the set a third time with every archive's canonical JSON. In the soak that added up to 6 to 8 times the raw archive bytes per step, on top of the soak's own profiles, which is why the 2 December run stopped in season 16.

## Not done

- The second seed, `stage16-soak-b`, with export and import every season.
- The owner's own browser soak on their PC (checklist part 4), and Stage 16 parts 1 to 3: NOT RUN, they need the owner.
- A browser measurement of export and import memory: these figures are Node with fake-indexeddb.
