# Stage 16 part 4: long-career soak, addendum after the D1 fix (2 December 2026)

**Result: D1 fixed, PASS through season 15; the 20-season run did not finish (soak process out of memory in season 16).** On the fix branch a career exported and imported every season from 1 to 15, with an identical world state after every import and reload, including seasons 9 to 15, where the first run ([LONG_CAREER_SOAK.md](LONG_CAREER_SOAK.md)) was refused. In season 16 the soak's Node process stopped with a V8 heap out-of-memory error at its 4 GiB limit, so the checklist's "season 20, export, import" is still not shown.

This is an agent's run in a Linux container, not the owner's. Stage 16 stays as recorded ([OWNER_DIRECTION_2026-11-18.md](OWNER_DIRECTION_2026-11-18.md)): passed by the owner's direction only, with parts 1 to 3 NOT RUN and needing the owner, and the owner's own browser soak NOT RUN.

## The fix

Owner decision A1 ([record](../decisions/OWNER_DECISIONS_2026-12-02.md)), implemented as [ADR 042](../decisions/ADR-042-ARCHIVE-LIMIT-STORED-BYTES.md): the 128 MB archive ceiling counts stored (compressed) bytes on every path, and a failed archive-list read raises `LC_CAREER_ARCHIVE_LIST_UNAVAILABLE` instead of returning an empty list.

## What ran

| Item | Value |
| --- | --- |
| Revision | `e24a17bf8f1cac8f085ff550b4272377275eeb1f` (branch `fix/archive-limit-stored-bytes`: `main` at `e8b7404` plus the fix and its tests) |
| Started, stopped (UTC) | 2 December 2026, about 12:20 to 14:23 |
| Environment | Linux container, 4 CPUs shared with other agents (load average 6 to 10 throughout, so every time below is about twice the first run's), 16 GB; Node v22.23.4 |
| Storage | The production repositories on fake-indexeddb 6.0.1, installed outside the repository, as in the first run |
| Career, seed | New career with default options (world state V7, `calibrated-t20-03`), seed `stage16-soak-a`, managed team `team-04` |
| Results | [LONG_CAREER_SOAK_ADDENDUM_2026-12-02.json](LONG_CAREER_SOAK_ADDENDUM_2026-12-02.json) (per season; written from the soak's per-season partial output, since the process did not reach its final write) |

Command, as in the first run (the same checks every season: play, rollover, export, import into a fresh profile, reload, revalidate, replays, competition and lifecycle checks):

```bash
MALLOC_ARENA_MAX=2 node --expose-gc --max-old-space-size=4096 node_modules/vite-node/vite-node.mjs \
  scripts/soak-long-career.ts --seed=stage16-soak-a --seasons=20 --team=3 --store=indexeddb \
  --fake-indexeddb=<fake-indexeddb 6.0.1>/build/esm/index.js --full-replay=1,10,20 --max-rss-mib=6500 \
  --out=<scratch>/stage16-soak-a.json
```

Exit code 134. The soak now also records, each season, the archives' stored size as this build stores them (`archiveStoredBytes`), and a failed archive-list read as an `ARCHIVE_LIST_ERROR` break.

## Summary

| Check | Result |
| --- | --- |
| Seasons completed | 15 of 20 requested |
| Export and import, identical world state (hash and canonical JSON) | PASS, 15 of 15 (seasons 9 to 15 were refused before the fix) |
| Career archive list (count equals 56 per season) | PASS, 15 of 15 |
| Reload identical and writable | PASS, 15 of 15 |
| Archived replays | PASS, 165 of 165 READY (all 56 in season 1, 57 in season 10) |
| Competition and player-lifecycle checks | PASS, no break |
| Invariant breaks | 0 |
| World state hash after every rollover | identical to the first run's, seasons 1 to 15 (no outcome change) |
| Export file size, seasons 1 to 8 | identical to the first run's, byte count for byte count (the export writer is unchanged) |
| Season 16 to 20 | NOT RUN: process ended in season 16, `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory` |

At season 15 the archives held 228.7 MB raw (well past the 128 MB that refused export from season 9 before) and 49.7 MB stored, 38.8% of the ceiling. Stored archives grew 3.3 MB a season, so the ceiling is reached at about season 38, as the design note says.

## Out of memory in season 16 (new observation, not fixed)

The process died about eight minutes after season 15's row was written, which by the timings below falls in season 16's export or import step; the log does not name the step. The heap after a forced collection had risen steadily, 172 MiB after season 1 to 1,065 MiB after season 15 (about 64 MiB a season), and RSS to 3.7 GiB. The first run never exported after season 8, so it never measured this.

During one season's check the process holds, at once, the career's IndexedDB profile in fake-indexeddb (which keeps every value it ever wrote on the JavaScript heap), every archive parsed into objects for the export (229 MB of raw JSON at season 15), the export's NDJSON text and compressed file, and a second, fresh profile receiving the import. Part of that is the test double, so this is not a browser measurement and says nothing about Budget 8 on the owner's PC. But the game itself also builds an export from every archive in memory at once, so a career of 16 or more seasons may need a lot of memory to export in a browser too. Recorded as a follow-up for the owner: export and import could stream archives instead of holding them all. Not changed here.

## Cost of counting stored bytes on export and import

Export and import now compress each archive once more (import compresses once and reuses the payload for the commit). Measured separately in this container, `gzipToBase64` with `canonicalJson` costs about 47 ms per raw MB, so about 0.7 s a season of archives per pass. Against the first run, export and import took 2.0 to 2.1 times as long at season 8 (96 s and 101 s against 46 s and 52 s), the same factor as playing the season under this run's load (272 s against 133 s), so the extra pass is not visible above the load.

## Per season

| Season | Play (s) | Export (s) | Import (s) | Export (MB) | Archives raw (MB) | Archives stored (MB) | Stored share of 128 MB | Export and import identical | Reload | Archive list | Replays | World state hash as first run | Breaks |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | --- | ---: |
| 1 | 123.4 | 6.9 | 6.8 | 2.85 | 14.5 | 3.3 | 2.5% | PASS | PASS | 56/56 | 56/56 | yes | 0 |
| 2 | 147.1 | 14.3 | 19.0 | 5.48 | 29.6 | 6.6 | 5.2% | PASS | PASS | 112/112 | 4/4 | yes | 0 |
| 3 | 167.4 | 23.8 | 28.0 | 8.11 | 44.8 | 10.0 | 7.8% | PASS | PASS | 168/168 | 4/4 | yes | 0 |
| 4 | 188.5 | 39.2 | 41.8 | 10.76 | 60.3 | 13.4 | 10.5% | PASS | PASS | 224/224 | 4/4 | yes | 0 |
| 5 | 210.1 | 47.7 | 58.8 | 13.34 | 75.5 | 16.7 | 13.0% | PASS | PASS | 280/280 | 4/4 | yes | 0 |
| 6 | 219.5 | 65.8 | 81.8 | 15.93 | 90.7 | 20.0 | 15.6% | PASS | PASS | 336/336 | 4/4 | yes | 0 |
| 7 | 249.4 | 94.3 | 85.7 | 18.50 | 105.9 | 23.3 | 18.2% | PASS | PASS | 392/392 | 4/4 | yes | 0 |
| 8 | 272.5 | 95.8 | 100.9 | 21.10 | 121.2 | 26.6 | 20.8% | PASS | PASS | 448/448 | 4/4 | yes | 0 |
| 9 | 213.6 | 75.3 | 86.9 | 23.64 | 136.3 | 29.9 | 23.4% | PASS | PASS | 504/504 | 4/4 | yes | 0 |
| 10 | 186.4 | 72.6 | 83.6 | 26.16 | 151.2 | 33.1 | 25.9% | PASS | PASS | 560/560 | 57/57 | yes | 0 |
| 11 | 172.2 | 87.8 | 104.7 | 28.72 | 166.4 | 36.4 | 28.4% | PASS | PASS | 616/616 | 4/4 | yes | 0 |
| 12 | 194.2 | 98.6 | 117.0 | 31.35 | 182.1 | 39.7 | 31.0% | PASS | PASS | 672/672 | 4/4 | yes | 0 |
| 13 | 184.7 | 109.0 | 128.7 | 33.93 | 197.6 | 43.0 | 33.6% | PASS | PASS | 728/728 | 4/4 | yes | 0 |
| 14 | 189.9 | 109.6 | 140.4 | 36.51 | 213.1 | 46.3 | 36.2% | PASS | PASS | 784/784 | 4/4 | yes | 0 |
| 15 | 207.4 | 125.8 | 154.3 | 39.12 | 228.7 | 49.7 | 38.8% | PASS | PASS | 840/840 | 4/4 | yes | 0 |

Memory after a forced collection (heap used, RSS), MiB: season 1 173 and 665; season 5 427 and 1,686; season 10 743 and 3,074; season 15 1,065 and 3,749.

## Not done

- Seasons 16 to 20, and the second seed `stage16-soak-b`. A re-run needs a larger heap limit (and about 8 GB free in the container) or a streaming export; either is for a later pass.
- The owner's own browser soak on their PC (checklist part 4) is still NOT RUN.
