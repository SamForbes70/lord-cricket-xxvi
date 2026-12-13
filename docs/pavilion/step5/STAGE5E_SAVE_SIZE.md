# Plan step 5, stage 5E: a smaller save for the three-tier career

Branch `step5/save-size`, from `main` at `9598ba0`. Input: owner item 43 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md) (recorded in pull request #281), measured against stage 5D's run ([STAGE5D_PROOF_RERUN.md](STAGE5D_PROOF_RERUN.md), items 32 and 36).

**Headline.** A new three-tier career now starts on **world state V10**, which plays exactly as V9 and is stored smaller (owner item 43). On stage 5D's seed and club over 20 seasons, a match day now **writes 0.17 to 1.53 MB instead of 3.85 to 16.75 MB**; **mean save time is 316 to 973 ms instead of 804 to 3,380 ms** (season 1 to season 20); mean load time is 443 to 3,746 ms instead of 545 to 4,843 ms. The opening is stored once a season (10.37 MB at season 21 instead of a 15.75 MB state in every checkpoint), with finished seasons' retired players and economy ledger entries in one history row per season (5.38 MB over 20 seasons). **The game is the same:** all 20 seasons match stage 5D's `careerSeasonSha256`, records, digest sets, winners and cash, and seven seeds played as V9 in memory and as V10 through a store for 3 seasons each (one season with 14 user matches) are equal at every match day and season end. Old saves (world states V8 and V9, exports V9 and V10) load and play as before; existing careers stay on their version (owner question 1). Item 37, for information only: the season 21 import peaked at 980 and 989 MiB (stage 5D 955 and 967; budget 768), so item 44 is still needed.

## 1. Design

**What the save holds is unchanged; how it is stored changes.** The simulation reads the history it keeps: retired player ids keep new ids unique, the skill ledger and the economy ledger's length set sequence numbers, and contract renewals are counted over the whole ledger. Taking retired players or old ledger entries out of the state the simulation runs on would change those rules, so it would change the game. Stage 5E therefore keeps the whole state in memory, exactly as world state V9 holds it, and changes only what is written to the store. A new career is **world state V10**: the V9 state with a new version id. The simulation treats V10 as V9 everywhere (user matches, record V2, season progress V2). Because `careerSeasonSha256` and the record hashes do not include the world state's version id, a V10 career gives the same hashes as a V9 career on the same seed.

**Storage of a V10 career** (`packages/persistence/src/tiered-world.ts`):

1. **A match day stores only that day's progress.** Its checkpoint is `PersistentWorldStateV10MatchDayStored`: the season progress, the revision, the opening's `stateSha256`, and a hash over those. It does not hold the opening. The in-memory match-day state (`PersistentWorldStateV10MatchDay`) adds the opening back, outside the hash.
2. **The opening is stored once a season**, as a row (`TIERED_STORED_OPENING_V1`, keyed by the opening's `stateSha256`): the opening without the retired players, and with only the economy ledger entries of the season under way. A season-opening checkpoint is a small reference to that row (`TieredOpeningCheckpoint`).
3. **Finished seasons' history moves to one row a finished season** (`TIERED_SEASON_HISTORY_V1`, keyed by the finished season's id): the players who retired after season k and the economy ledger entries of season k. These rows are written once and never change; a later commit checks a stored row has the same hash before it relies on it.
4. **A load joins the rows again** (retired players merged in player-id order, ledger entries in season order, then the live entries), checks every row by its hash and its place in the opening's history index, validates the joined opening as a whole (every check of V9) and checks its `stateSha256` against the checkpoint's reference. A wrong, missing or damaged row makes that checkpoint unusable, so the load falls back to an older one, as before.
5. **Splitting is checked when the rows are made**: joining the rows must give the opening's own arrays back, entry by entry, or the commit is refused (`SEASON_HISTORY_ORDER`). The rows are a pure function of the state, so the state's own hash binds them.
6. **Commits do not rework the opening every match day.** Once an opening is stored for a save, the repository remembers it (per store, per save, per opening object); a match-day commit then only checks the row is there with the hash it was stored with. If the row has gone, the commit stores it again once.
7. **Clean-up**: when a checkpoint leaves the three-generation ring and no remaining checkpoint names its opening, that opening's row is deleted in the same transaction. At most two opening rows exist at a time (this season's and, until the ring moves on, last season's).
8. **Export V11** (`LC_PERSISTENT_WORLD_PORTABLE_V11_WORLD_V10`) is export V10's layout for world state V10, with the whole state in `game.json` (a match-day save with its whole opening), so the file does not depend on how the save was stored. Export V10 refuses a V10 state and export V11 refuses anything else, by name. Import reads V9, V10 or V11 by the manifest's archive version.

Finished-season records, digests, archives, roster packs, the writer lease, revision checks and the archive ceiling check are unchanged.

## 2. Versions

New, beside the old ones (`packages/contracts/src/tiered-season-history.ts`; 10 new schema files, every earlier schema file byte-identical):

| Name | What it is |
| --- | --- |
| `LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY` | World state V10 at a season opening: V9's fields and rules (`PersistentWorldStateV10CoreSchema`, `PersistentWorldStateV10Schema`) |
| `LC_PERSISTENT_WORLD_STATE_V10_SEASON_HISTORY_MATCH_DAY` | V10 after a match day: progress, revision and opening hash (`PersistentWorldStateV10MatchDayCoreSchema`, `…StoredSchema`), and the in-memory form with the opening (`PersistentWorldStateV10MatchDaySchema`) |
| `LC_TIERED_STORED_OPENING_V1` (row scope `TIERED_STORED_OPENING_V1`) | The stored opening and its history index (`TieredStoredOpeningSchema`, `TieredSeasonHistoryIndexEntrySchema`) |
| `LC_TIERED_SEASON_HISTORY_V1` (row scope `TIERED_SEASON_HISTORY_V1`) | One finished season's retired players and economy ledger entries (`TieredSeasonHistorySchema`) |
| `LC_TIERED_OPENING_CHECKPOINT_V1` | A season-opening checkpoint that names its opening by hash (`TieredOpeningCheckpointSchema`) |
| `LC_PERSISTENT_WORLD_PORTABLE_V11_WORLD_V10` | Export V11 manifest (`PersistentWorldPortableV11ManifestSchema`) |

Nothing existing was widened: world states V8 and V9, their match-day saves, records V1 and V2, export V9 and V10, the game record (`LC_PERSISTENT_WORLD_SAVE_V8`) and every constant are as they were. The `TieredOpeningState` and `TieredMatchDayState` type unions gained the V10 members (types only; no schema changed).

**Existing careers stay on their version.** A V8 or V9 career loads, plays, saves and exports exactly as before (V9 checkpoints still hold the whole state; export V10). Only new careers start on V10 (`apps/web/src/tiered/tiered-runtime.ts`). Whether an existing career should move to V10 is a player-facing choice, so it is not made here: see owner question 1.

## 3. What was run

Machine: Linux container (kernel 6.18), Intel Xeon at 2.10 GHz, 4 logical CPUs, 17 GB, Node v22.23.5, the same container type as stage 5D. During the soak's first 75 minutes (seasons 1 to 10) two determinism runs at a time, then unit and browser test files, ran beside it on the other CPUs; after that the soak ran with only light work beside it. Times are indicative, as in stage 5D.

| Step | Command | Revision | Result |
| --- | --- | --- | --- |
| Install | `npm ci` | `9598ba0` | PASS, exit 0 |
| Build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `c5a9bef` | PASS, exit 0 |
| Lint | `npm run lint` | `c5a9bef` | PASS, exit 0 |
| Tools typecheck | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -p tsconfig.tools.json --noEmit` | `c5a9bef` | PASS, exit 0 |
| Schemas | `npm run schemas` then `npm run schemas:check` | `c5a9bef` | PASS, exit 0: 567 schema files (557 before), no earlier file changed |
| Web build | `npm run build` | `c5a9bef` | PASS, exit 0 |
| Bundle budgets | `node scripts/bundle-budgets.mjs` (no `--update`) | `c5a9bef` | PASS, exit 0: 77 metrics within budget |
| Unit, stage 5E and its neighbours | `npx vitest run tests/unit/tiered-user-match.test.ts` | `c5a9bef` | PASS, exit 0: 15 tests, 357 s locally |
| Unit, the other tiered files | `npx vitest run` on `tiered-persistence`, `tiered-season-run` (21 tests), `tiered-match-day` (11), `tiered-screens` (6), `tiered-depth`, `tiered-callup-joint`, `tiered-economy`, `tiered-season-components`, `tiered-world-names`, `tiered-world-pack` (72), `contracts`, `scoring-fixtures`, `tiered-world-contracts` (329) | `c5a9bef` | PASS, exit 0 each |
| Browser, three-tier screens | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4b.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts` | `c5a9bef` | PASS, exit 0: 5 tests (a new career is now V10: start, save, reload, screens, a user match, export V11 mid-season and import into a fresh profile, replay) |
| 20-season soak on V10 | `NODE_OPTIONS=--max-old-space-size=6144 node --expose-gc --import tsx scripts/step5/tiered-proof-soak.ts --work-dir <dir> --seasons 20 --seed lcxxvi-step5-proof-v1 --managed team-12 --user-seasons 3,8,14,20 --mid-day 10 --keep-export-season 20 --world-state v10` | `c5a9bef` | **PASS**, exit 0, 0 failures. 02:15:09 to 05:25:42 UTC, 13 December 2026: 11,435 s (3 h 11 min) |
| Determinism, 7 seeds | `node --import tsx scripts/step5/tiered-save-size-determinism.ts --seed <seed> --managed <club> --seasons 3 --out <file>` | `c5a9bef` | **PASS**, exit 0 for all 7 (section 5) |
| Item 37, browser import (information) | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <season-21-opening.lcxxvi> --season 21 --output <result.json>`, run twice | `c5a9bef` | exit 1 both times (over 768 MiB): 980 and 989 MiB |
| Report tables | `node --import tsx scripts/step5/tiered-proof-report.ts --work-dir <dir> --browser <result.json> --summary <out.json>` | this branch's head (one column label changed after the soak, see section 7) | exit 0 |
| Hosted `pr-gate` and `verify.yml` | on the final head | | recorded in the pull request description, so this report does not change the head it reports on. An earlier `pr-gate` run on `ff1a50d` (the code of `c5a9bef` plus the unit weight) passed: run 49063325612 |

New career opening `stateSha256` `f75ec6cdff1c…` (V10; the V9 opening of stage 5D was `5073c515cfc3…`, the same state with another version id). The compact summary is [stage5e-save-size-summary.json](stage5e-save-size-summary.json). Raw outputs (the store, the exports, the JSONL files, logs, browser results) stay in this session's scratch area.

## 4. Results: items 36 and 32, before and after

### Item 36: match-day saves (stage 5D on V9, this run on V10, same seed, club and seasons)

"Written" is the checkpoint a match day writes: stage 5D wrote the whole state; stage 5E writes the progress (with the opening's hash). Save and load times are Node times on the on-disk store (`scripts/step5/disk-tiered-store.ts`), as in stage 5D, not IndexedDB.

| Season | Match-day checkpoint written, 5D (MB) | Stage 5E (MB) | Save mean, 5D (ms) | 5E (ms) | Save most, 5D | 5E | Load mean, 5D (ms) | 5E (ms) | Load most, 5D | 5E | Opening save, 5D (ms) | 5E (ms) | Saving, whole season, 5D (s) | 5E (s) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3.85 to 4.97 | 0.17 to 1.28 | 804 | 316 | 946 | 476 | 545 | 443 | 633 | 588 | 661 | 861 | 16.1 | 6.3 |
| 2 | 5.88 to 7.04 | 0.17 to 1.33 | 1,099 | 363 | 1,247 | 527 | 903 | 722 | 991 | 860 | 796 | 743 | 22.0 | 7.3 |
| 3 | 6.43 to 7.63 | 0.17 to 1.37 | 1,161 | 354 | 1,382 | 474 | 1,046 | 868 | 1,159 | 993 | 767 | 828 | 23.2 | 7.1 |
| 4 | 6.97 to 8.18 | 0.18 to 1.38 | 1,282 | 421 | 1,498 | 558 | 1,281 | 1,084 | 1,543 | 1,284 | 1,031 | 1,034 | 25.6 | 8.4 |
| 5 | 7.48 to 8.69 | 0.18 to 1.39 | 1,485 | 459 | 1,906 | 637 | 1,535 | 1,206 | 1,893 | 1,329 | 1,064 | 1,042 | 29.7 | 9.2 |
| 6 | 7.96 to 9.17 | 0.18 to 1.39 | 1,575 | 552 | 1,840 | 964 | 1,666 | 1,615 | 1,878 | 2,166 | 1,083 | 1,500 | 31.5 | 11.0 |
| 7 | 8.50 to 9.74 | 0.18 to 1.42 | 1,743 | 506 | 1,910 | 731 | 1,930 | 1,690 | 2,141 | 2,209 | 1,170 | 1,494 | 34.8 | 10.1 |
| 8 | 9.00 to 10.25 | 0.18 to 1.43 | 1,771 | 535 | 2,088 | 657 | 2,079 | 1,819 | 2,262 | 2,344 | 1,162 | 1,209 | 35.4 | 10.7 |
| 9 | 9.49 to 10.75 | 0.18 to 1.44 | 1,833 | 592 | 2,018 | 816 | 2,265 | 1,943 | 2,616 | 2,186 | 1,312 | 1,283 | 36.7 | 11.8 |
| 10 | 9.99 to 11.25 | 0.18 to 1.44 | 2,059 | 618 | 2,437 | 740 | 2,501 | 2,031 | 2,944 | 2,233 | 1,404 | 1,354 | 41.2 | 12.4 |
| 11 | 10.51 to 11.78 | 0.19 to 1.45 | 2,150 | 644 | 2,468 | 784 | 2,778 | 2,104 | 3,195 | 2,232 | 1,762 | 1,463 | 43.0 | 12.9 |
| 12 | 11.03 to 12.31 | 0.19 to 1.47 | 2,219 | 702 | 2,788 | 809 | 2,891 | 2,355 | 3,187 | 2,533 | 1,601 | 1,597 | 44.4 | 14.0 |
| 13 | 11.54 to 12.83 | 0.19 to 1.48 | 2,507 | 679 | 3,016 | 786 | 3,271 | 2,477 | 4,099 | 2,630 | 1,733 | 1,617 | 50.1 | 13.6 |
| 14 | 12.05 to 13.36 | 0.19 to 1.50 | 2,565 | 682 | 3,362 | 860 | 3,436 | 2,585 | 4,404 | 2,766 | 1,837 | 1,700 | 51.3 | 13.6 |
| 15 | 12.61 to 13.93 | 0.19 to 1.51 | 2,611 | 750 | 2,980 | 913 | 3,889 | 2,762 | 4,962 | 2,882 | 1,775 | 1,778 | 52.2 | 15.0 |
| 16 | 13.11 to 14.43 | 0.19 to 1.51 | 2,742 | 795 | 3,558 | 909 | 3,973 | 2,971 | 5,172 | 3,192 | 1,901 | 1,924 | 54.8 | 15.9 |
| 17 | 13.69 to 15.02 | 0.19 to 1.53 | 2,880 | 828 | 3,600 | 920 | 4,317 | 3,124 | 4,812 | 3,357 | 2,233 | 1,913 | 57.6 | 16.6 |
| 18 | 14.28 to 15.59 | 0.19 to 1.51 | 3,061 | 885 | 3,740 | 1,072 | 4,262 | 3,294 | 4,671 | 3,608 | 2,157 | 2,061 | 61.2 | 17.7 |
| 19 | 14.88 to 16.21 | 0.19 to 1.52 | 3,043 | 933 | 3,259 | 1,022 | 4,621 | 3,469 | 5,140 | 3,669 | 2,204 | 2,302 | 60.9 | 18.7 |
| 20 | 15.43 to 16.75 | 0.20 to 1.51 | 3,380 | 973 | 3,909 | 1,173 | 4,843 | 3,746 | 5,244 | 4,211 | 2,627 | 2,470 | 67.6 | 19.4 |

### Item 32: the season opening, in memory and as stored

The state in memory is the same size as stage 5D's (3 bytes more: the longer version id). What is stored once a season is the opening row, with finished seasons' history in its own rows. The "state rows stored" column is everything the save keeps for the state (three checkpoints, the opening rows the ring names, every history row); stage 5D kept three whole checkpoints of up to 16.75 MB each instead.

| Opening of season | Whole state, 5D (MB) | Whole state, 5E in memory (MB) | Stored opening row, 5E (MB) | History rows, all seasons (rows, MB) | Opening checkpoint, 5E (bytes) | State rows stored, 5E: checkpoints, opening rows and history rows (MB) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 5.71 | 5.71 | 5.24 | 1, 0.47 | 193 | 11.89 |
| 3 | 6.26 | 6.26 | 5.45 | 2, 0.81 | 193 | 14.10 |
| 4 | 6.80 | 6.80 | 5.80 | 3, 1.00 | 193 | 14.91 |
| 5 | 7.30 | 7.30 | 6.03 | 4, 1.27 | 193 | 15.79 |
| 6 | 7.78 | 7.78 | 6.28 | 5, 1.51 | 194 | 16.52 |
| 7 | 8.32 | 8.32 | 6.60 | 6, 1.72 | 194 | 17.30 |
| 8 | 8.82 | 8.82 | 6.82 | 7, 2.00 | 194 | 18.18 |
| 9 | 9.30 | 9.30 | 7.08 | 8, 2.22 | 194 | 18.90 |
| 10 | 9.81 | 9.81 | 7.37 | 9, 2.44 | 194 | 19.70 |
| 11 | 10.33 | 10.33 | 7.60 | 10, 2.73 | 194 | 20.51 |
| 12 | 10.84 | 10.84 | 7.88 | 11, 2.97 | 194 | 21.28 |
| 13 | 11.35 | 11.35 | 8.16 | 12, 3.19 | 194 | 22.08 |
| 14 | 11.86 | 11.86 | 8.39 | 13, 3.47 | 194 | 22.90 |
| 15 | 12.42 | 12.42 | 8.72 | 14, 3.70 | 194 | 23.74 |
| 16 | 12.91 | 12.91 | 8.94 | 15, 3.98 | 194 | 24.57 |
| 17 | 13.50 | 13.50 | 9.26 | 16, 4.24 | 194 | 25.38 |
| 18 | 14.09 | 14.09 | 9.56 | 17, 4.53 | 194 | 26.32 |
| 19 | 14.69 | 14.69 | 9.86 | 18, 4.83 | 194 | 27.19 |
| 20 | 15.23 | 15.23 | 10.13 | 19, 5.12 | 194 | 28.06 |
| 21 | 15.75 | 15.75 | 10.37 | 20, 5.38 | 194 | 28.82 |

### Export, import and stored size

Export V11 is 1 to 12 bytes longer than stage 5D's export V10 (version ids); import times are the same within noise. The store holds 20.4 MB less by season 21 (166.4 MB against 186.8 MB).

| Opening of season | Export, 5D (bytes) | 5E (bytes) | Import, 5D (s) | 5E (s) | Import peak heap, 5D (MB) | 5E (MB) | Stored rows, 5D (MB) | 5E (MB) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 3,911,706 | 3,911,714 | 5.2 | 5.1 | 249 | 279 | 22.1 | 18.4 |
| 3 | 7,348,528 | 7,348,537 | 9.9 | 9.4 | 275 | 275 | 33.6 | 27.4 |
| 4 | 10,518,775 | 10,518,784 | 14.5 | 14.4 | 306 | 301 | 41.7 | 34.6 |
| 5 | 13,953,340 | 13,953,346 | 19.2 | 18.7 | 304 | 305 | 50.2 | 42.4 |
| 6 | 17,640,905 | 17,640,912 | 26.5 | 23.1 | 314 | 330 | 58.8 | 50.3 |
| 7 | 21,462,778 | 21,462,785 | 31.1 | 27.3 | 348 | 387 | 67.7 | 58.4 |
| 8 | 25,017,563 | 25,017,564 | 38.2 | 37.1 | 389 | 409 | 76.4 | 66.3 |
| 9 | 28,224,192 | 28,224,200 | 37.5 | 37.8 | 400 | 412 | 84.5 | 73.6 |
| 10 | 31,360,259 | 31,360,271 | 46.1 | 40.3 | 448 | 449 | 92.4 | 80.9 |
| 11 | 34,893,749 | 34,893,756 | 51.8 | 49.2 | 455 | 457 | 101.0 | 88.8 |
| 12 | 38,492,652 | 38,492,660 | 54.8 | 53.6 | 468 | 469 | 109.7 | 96.6 |
| 13 | 41,940,842 | 41,940,850 | 66.3 | 63.3 | 458 | 495 | 118.2 | 104.4 |
| 14 | 45,060,052 | 45,060,057 | 69.9 | 64.8 | 501 | 512 | 126.2 | 111.7 |
| 15 | 47,926,484 | 47,926,491 | 70.9 | 70.9 | 527 | 530 | 133.6 | 118.3 |
| 16 | 51,194,111 | 51,194,120 | 78.9 | 75.4 | 547 | 547 | 142.0 | 125.9 |
| 17 | 54,619,526 | 54,619,533 | 84.4 | 81.5 | 566 | 566 | 150.5 | 133.6 |
| 18 | 58,029,273 | 58,029,281 | 87.2 | 84.6 | 601 | 587 | 159.2 | 141.5 |
| 19 | 61,848,809 | 61,848,818 | 94.9 | 90.5 | 668 | 617 | 168.4 | 149.8 |
| 20 | 65,828,642 | 65,828,648 | 98.8 | 101.7 | 636 | 643 | 177.9 | 158.4 |
| 21 | 69,483,971 | 69,483,979 | 106.7 | 104.9 | 726 | 683 | 186.8 | 166.4 |

### The report script's stage 5E table

| Season | Match-day checkpoint stored, first to last | Opening checkpoint stored (bytes) | Stored opening rows (rows, MB) | History rows (rows, MB) | Snapshots (MB) | Finished-season records (MB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.17 to 1.28 | 193 | 2, 8.93 | 1, 0.47 | 2.49 | 1.12 |
| 2 | 0.17 to 1.33 | 193 | 2, 10.69 | 2, 0.81 | 2.59 | 2.28 |
| 3 | 0.17 to 1.37 | 193 | 2, 11.24 | 3, 1.00 | 2.66 | 3.46 |
| 4 | 0.18 to 1.38 | 193 | 2, 11.83 | 4, 1.27 | 2.69 | 4.66 |
| 5 | 0.18 to 1.39 | 194 | 2, 12.30 | 5, 1.51 | 2.71 | 5.87 |
| 6 | 0.18 to 1.39 | 194 | 2, 12.87 | 6, 1.72 | 2.71 | 7.08 |
| 7 | 0.18 to 1.42 | 194 | 2, 13.42 | 7, 2.00 | 2.76 | 8.32 |
| 8 | 0.18 to 1.43 | 194 | 2, 13.91 | 8, 2.22 | 2.77 | 9.55 |
| 9 | 0.18 to 1.44 | 194 | 2, 14.45 | 9, 2.44 | 2.81 | 10.81 |
| 10 | 0.18 to 1.44 | 194 | 2, 14.97 | 10, 2.73 | 2.81 | 12.06 |
| 11 | 0.19 to 1.45 | 194 | 2, 15.48 | 11, 2.97 | 2.83 | 13.33 |
| 12 | 0.19 to 1.47 | 194 | 2, 16.04 | 12, 3.19 | 2.85 | 14.60 |
| 13 | 0.19 to 1.48 | 194 | 2, 16.56 | 13, 3.47 | 2.88 | 15.88 |
| 14 | 0.19 to 1.50 | 194 | 2, 17.12 | 14, 3.70 | 2.92 | 17.17 |
| 15 | 0.19 to 1.51 | 194 | 2, 17.66 | 15, 3.98 | 2.93 | 18.47 |
| 16 | 0.19 to 1.51 | 194 | 2, 18.20 | 16, 4.24 | 2.94 | 19.79 |
| 17 | 0.19 to 1.53 | 194 | 2, 18.82 | 17, 4.53 | 2.97 | 21.10 |
| 18 | 0.19 to 1.51 | 194 | 2, 19.42 | 18, 4.83 | 2.93 | 22.42 |
| 19 | 0.19 to 1.52 | 194 | 2, 19.99 | 19, 5.12 | 2.95 | 23.73 |
| 20 | 0.20 to 1.51 | 194 | 2, 20.50 | 20, 5.38 | 2.94 | 25.05 |

### Seasons with user matches (owner item 42, again)

| Season | User matches | Changed elevens | Record version | Mid-season export at day | Mid-season export (bytes) | Import (s) | Resumed season = uninterrupted | Persisted = uninterrupted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 8,983,168 | 10.8 | PASS | PASS |
| 8 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 26,668,240 | 37.3 | PASS | PASS |
| 14 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 46,538,144 | 68.0 | PASS | PASS |
| 20 | 14 | 7 | `LC_COMPLETED_TIERED_SEASON_RECORD_V2` | 10 | 67,702,139 | 100.9 | PASS | PASS |

### Headline per season (the report script's table)

Every check passed in every season, as in stage 5D. "Match-day checkpoint, last" here is the size of the in-memory state, as stage 5D measured it; what is written is in the item 36 table above.

| Season | User matches | Managed tier, finish | `careerSeasonSha256` | Persisted = unpersisted | Protection | Legal squads | Tier sizes | Economy and cash | Stage 3B checks | Champion | Match-day checkpoint, last (MB) | Export (MB) | Import (s) | Stored (MB) | Wall (min) |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | tier-2, 6 | `78565400e7dd` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 4.97 | 3.9 | 5.1 | 18.4 | 4.9 |
| 2 | 0 | tier-2, 5 | `b598740e0e5e` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 7.04 | 7.3 | 9.4 | 27.4 | 5.5 |
| 3 | 14 | tier-2, 7 | `70ed1d31db5d` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 7.63 | 10.5 | 14.4 | 34.6 | 8.2 |
| 4 | 0 | tier-3, 5 | `00e42c07678e` | PASS | PASS | PASS | PASS | PASS | PASS | team-05 | 8.18 | 14.0 | 18.7 | 42.4 | 6.4 |
| 5 | 0 | tier-3, 4 | `0562bec5f543` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 8.69 | 17.6 | 23.1 | 50.3 | 6.6 |
| 6 | 0 | tier-3, 2 | `f2018f8a7df2` | PASS | PASS | PASS | PASS | PASS | PASS | team-05 | 9.17 | 21.5 | 27.3 | 58.4 | 7.4 |
| 7 | 0 | tier-2, 3 | `51ec01dc9c0d` | PASS | PASS | PASS | PASS | PASS | PASS | team-02 | 9.74 | 25.0 | 37.1 | 66.3 | 7.9 |
| 8 | 14 | tier-2, 8 | `0f27e8751fee` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 10.25 | 28.2 | 37.8 | 73.6 | 11.6 |
| 9 | 0 | tier-3, 8 | `b4451f8b6e59` | PASS | PASS | PASS | PASS | PASS | PASS | team-02 | 10.75 | 31.4 | 40.3 | 80.9 | 8.1 |
| 10 | 0 | tier-3, 3 | `f81e501fa967` | PASS | PASS | PASS | PASS | PASS | PASS | team-14 | 11.25 | 34.9 | 49.2 | 88.8 | 8.4 |
| 11 | 0 | tier-3, 3 | `fa8add5a2b35` | PASS | PASS | PASS | PASS | PASS | PASS | team-05 | 11.78 | 38.5 | 53.6 | 96.6 | 8.6 |
| 12 | 0 | tier-3, 5 | `f36937d3096e` | PASS | PASS | PASS | PASS | PASS | PASS | team-24 | 12.31 | 41.9 | 63.3 | 104.4 | 9.2 |
| 13 | 0 | tier-3, 8 | `c5c815af60f6` | PASS | PASS | PASS | PASS | PASS | PASS | team-01 | 12.83 | 45.1 | 64.8 | 111.7 | 9.4 |
| 14 | 14 | tier-3, 8 | `25d87a50119e` | PASS | PASS | PASS | PASS | PASS | PASS | team-03 | 13.36 | 47.9 | 70.9 | 118.3 | 14.5 |
| 15 | 0 | tier-3, 6 | `5c53d543a4d4` | PASS | PASS | PASS | PASS | PASS | PASS | team-15 | 13.93 | 51.2 | 75.4 | 125.9 | 10.1 |
| 16 | 0 | tier-3, 2 | `520a275795ed` | PASS | PASS | PASS | PASS | PASS | PASS | team-10 | 14.43 | 54.6 | 81.5 | 133.6 | 10.6 |
| 17 | 0 | tier-2, 5 | `2df359de69ce` | PASS | PASS | PASS | PASS | PASS | PASS | team-06 | 15.02 | 58.0 | 84.6 | 141.5 | 10.9 |
| 18 | 0 | tier-2, 7 | `b502b12b841b` | PASS | PASS | PASS | PASS | PASS | PASS | team-06 | 15.59 | 61.8 | 90.5 | 149.8 | 11.3 |
| 19 | 0 | tier-3, 1 | `a019e3c0c5d6` | PASS | PASS | PASS | PASS | PASS | PASS | team-11 | 16.21 | 65.8 | 101.7 | 158.4 | 12.0 |
| 20 | 14 | tier-2, 6 | `4f0b43dee04d` | PASS | PASS | PASS | PASS | PASS | PASS | team-11 | 16.75 | 69.5 | 104.9 | 166.4 | 18.6 |

### Item 37, browser import (information only; item 44 follows)

| Measure | Stage 5D | Stage 5E, run 1 | Stage 5E, run 2 |
| --- | ---: | ---: | ---: |
| Export imported (bytes) | 69,483,971 (V10) | 69,483,979 (V11) | 69,483,979 (V11) |
| Import time (s) | 89.8 / 91.8 | 86.6 | 84.9 |
| Process-tree PSS before import (MiB) | 355 | 360 | 359 |
| Peak process-tree PSS (MiB) | 955 / 967 | 980 | 989 |
| Peak process-tree RSS (MiB) | 1,161 | 1,202 | 1,211 |
| PSS 5 s after import (MiB) | 613 | 618 | 772 |
| Peak page main-thread JS heap (MiB) | 17 | 17 | 17 |
| Budget 8 (MiB) | 768 | 768 | 768 |

Chromium 141.0.7390.37 headless (Playwright), the same build of the browser as stage 5D. The peak is 13 to 34 MiB higher than stage 5D's two runs. [Inference] Part of that is run-to-run spread (stage 5D's two runs differed by 12 MiB); part may be the import's commit now also building the stored opening and the history rows (about 16 MB of extra strings at season 21) before it writes them. Item 37 stays over budget; reducing the import's memory is item 44's stage.

## 5. Determinism: a V10 career is the same game

**What was compared.** For each seed, `scripts/step5/tiered-save-size-determinism.ts` plays a world state V9 career in memory and a world state V10 career through a store (load, play, commit every match day; close, commit and reload every season, as the app does), from the same seed and club, for 3 seasons. Season 2 plays all 14 of the club's tier fixtures as user matches (the policy's eleven, played to the end by the fixture autopilot), seasons 1 and 3 are on auto. Compared:

- every match day (60 a seed): the user fixture offered, the season progress (SHA-256 of its canonical JSON) and the kept archives (fixture ids and SHA-256 of each archive);
- every season: `careerSeasonSha256`, the record's `recordSha256` and the SHA-256 of its canonical JSON, the digest set's SHA-256, the next opening without its version id and state hash (SHA-256 of canonical JSON), and its lifecycle, economy and career projection hashes;
- at the start: the two new careers without version id and hash;
- after every season: the V10 opening reloaded from the store is the committed one.

| Seed | Club | Season 1 | Season 2 (14 user matches) | Season 3 | Differences | Result |
| --- | --- | --- | --- | --- | ---: | --- |
| `lcxxvi-step5-proof-v1` | team-12 | `78565400e7dd…` | `cb244e646c68…` | `a564ee47ebee…` | 0 | PASS, 879 s |
| `lcxxvi-step5-proof-v2` | team-12 | `2f017803f6ee…` | `a6250d048625…` | `0ab0d27a336d…` | 0 | PASS, 880 s |
| `lcxxvi-step5-proof-v3` | team-12 | `f1a04b67488d…` | `63ee5505ce86…` | `0e4a0a852a68…` | 0 | PASS, 924 s |
| `lcxxvi-step5-proof-v4` | team-12 | `e88935b27de6…` | `e28a78e12080…` | `284b22d3adc5…` | 0 | PASS, 887 s |
| `lcxxvi-step5-proof-v5` | team-12 | `e7e26f965943…` | `fb0f378fae7e…` | `50c8703144bb…` | 0 | PASS, 951 s |
| `lcxxvi-step5-stage3b-run-v1` | team-17 | `c3e4f91795ab…` | `86f5d059621d…` | `eb9d44e34b14…` | 0 | PASS, 967 s |
| `lcxxvi-step5-stage3b-run-v2` | team-17 | `4de6516e8379…` | `c2abd509e4c6…` | `ffe0f2dcc5e7…` | 0 | PASS, 910 s |

Seed `lcxxvi-step5-stage3b-run-v1` with team-17 ends season 1 on the stage 3B pin `c3e4f917…` (full `c3e4f91795aba7f3ccf5d6336a669cb0a2042ec02faadba945a4bc19f3220aff`) on V10.

**Against stage 5D, 20 seasons.** The V10 soak's persisted path was compared with stage 5D's V9 summary (`stage5d-proof-summary.json`) season by season: `careerSeasonSha256`, `recordSha256`, the record's canonical JSON hash, the digest set hash, the tier winners, the cash after the rollover by tier and the user matches in the record are equal in all 20 seasons. Within the soak, the persisted V10 path equals its in-memory V10 twin at every one of the 400 match days and 20 season ends, and the four mid-season imports resumed to the same season ends. The next-opening `stateSha256` differs from stage 5D's, as it must: it hashes the version id. The in-memory opening is 3 bytes longer, for the same reason.

**Pins.** The economy constant `8c3dda70…fb94b` (the model hash checked by the soak), season 1 `c3e4f917…` (unit test and the determinism run above), and the stage 3A, 3B2, 3C, 4C and 5C pins (in the unit files listed in section 3, all passing) hold. No existing schema file, record version, constant or season hash on an existing version changed; V8 and V9 saves and exports V9 and V10 load and play as before (the stage 4A and 4C tests, unchanged, pass).

## 6. Code and tests

| File | Change |
| --- | --- |
| `packages/contracts/src/tiered-season-history.ts` | new: the versions in section 2 |
| `packages/contracts/src/tiered-persistence.ts`, `tiered-match-day.ts`, `tiered.ts` | the V10 members in the two state unions; the barrel exports the new file |
| `packages/simulation/src/tiered-world-state.ts` | V10 sealed and played as V9; `createNewTieredWorldState` takes a `worldStateVersion`; `sealTieredMatchDayStateV10` |
| `packages/persistence/src/tiered-world.ts` | V10 validation, the stored opening and history rows, commit and load for V10, the opening row's clean-up, export V11 and its import, `exportPortableCurrentStreamed` |
| `apps/web/src/tiered/tiered-runtime.ts` | a new career is V10; the export is V11 for V10, V10 otherwise |
| `tests/unit/tiered-user-match.test.ts` | section 6 of the file: V10 equals V9 (pinned season 1, record, next opening), match days from the store, the season 2 opening and its history row, the opening row's clean-up, export V11 round trip and refusals, recovery from a damaged checkpoint, damaged opening and history rows |
| `tests/unit/contracts.test.ts`, `tests/unit/scoring-fixtures.test.ts` | the schema counts (557 to 567, 85 to 95 tiered names), with the reason |
| `scripts/step5/tiered-proof-soak.ts`, `tiered-proof-report.ts` | `--world-state v9|v10` (default v9, so stage 5D's command is unchanged), the stored checkpoint size, the export by state version, the stage 5E table |
| `scripts/step5/tiered-save-size-determinism.ts` | new: the comparison in section 5 |
| `scripts/ci-unit-weights.json` | `tiered-user-match.test.ts` 212 to 247 s (pr-gate run 49063325612) |

**Unit time.** The stage 5E tests reuse the file's own V9 season (its match days and their archives) instead of playing a second season, so they add about 81 s locally (357 s for the file) and 35 s on the hosted runner (212 to 247 s). The `verify.yml` unit timeout (2,400,000 ms) is unchanged. [Inference] The whole suite took 994 to 1,481 s on hosted runners before this change, so it stays well inside the timeout.

**Bundles** (built here, `main` at `97c89b6` and this branch, same container):

| File | `main` raw | Branch raw | Budget raw | `main` gzip | Branch gzip | Budget gzip |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `assets/tiered-career.worker.js` | 523,865 | 531,525 | 540,000 | 155,759 | 157,919 | 160,000 |
| `assets/TieredCareerApp.js` | 31,682 | 31,682 | 32,000 | 7,987 | 7,992 | 8,000 |

The worker grew 7,660 bytes raw and 2,160 gzip (the new schemas and storage code); 2,081 gzip bytes remain. `TieredCareerApp.js` is unchanged in source; its gzip size moves by 5 bytes because it names the worker by its new hashed file name. Every other file moved by at most 7 gzip bytes, for the same reason. No budget was raised.

## 7. Deviations

1. **History rows, not history inside the finished-season records.** Item 43 says retired players and older ledger entries move "into finished-season records". They move into one row per finished season (`TIERED_SEASON_HISTORY_V1`) beside the record instead, for two reasons: a season's record hash is fixed when the season closes, before the rollover that writes the season's last ledger entries and retirements exists, so the record cannot hold them without changing what its hash covers; and putting them in the record would widen record V2 or need a record V3 for no gain. The effect the owner asked for is the same: they leave the live, rewritten state.
2. **The state in memory is not smaller.** The simulation reads retired players and the whole economy ledger (section 1), so the game keeps them in memory; only storage is smaller. [Inference] Making the working set smaller would change game rules (or need the rules to read history from rows) and is not part of item 43.
3. **The match-day write is the progress plus the opening's hash, not a delta.** It is "only that day's progress" in the owner's sense (about 1.5 MB at the end of a season, as forecast); the progress itself still holds the season so far, so it grows through the season (0.17 MB on day 1 to 1.53 MB on day 20).
4. **Load time fell less than save time.** A load still validates the whole opening (every check of V9) and every finished-season record. This was left as it was on purpose: it is the save's integrity check. See owner question 2.
5. **The unit tests for V10 sit in `tests/unit/tiered-user-match.test.ts`**, not a new file, so they reuse that file's season instead of playing another one (about 81 s added locally instead of about 200 s).
6. **One column label of the report script changed after the soak** (the opening checkpoint's size is shown in bytes, not MB); the tables here were made by the script at this branch's head from the soak's unchanged outputs. After the runs, one code comment in `tiered-world.ts` was also corrected (no code changed).
7. **The soak's peak RSS was not sampled** this time (stage 5D sampled it with a wrapper); the Node heap figures are in the export table.
8. **Some work ran beside the soak** for its first 75 minutes (section 3), so the early seasons' times are, if anything, slower than an idle machine would give.

## 8. Not verified

- Save and load times in IndexedDB in a browser: item 36's times are Node on the disk store, as in stage 5D. The browser tests show a V10 career saves, reloads, exports and imports in Chromium; they do not time it.
- Firefox and Windows: the three-tier browser tests were run here in Chromium only; the hosted `verify.yml` runs the browser matrix.
- Moving an existing V9 career to V10: not built (owner question 1).
- A V10 career over 20 seasons on any seed but `lcxxvi-step5-proof-v1`: the other six seeds were compared for 3 seasons each.
- The opening row's clean-up when a checkpoint in the ring is damaged so badly that its opening hash cannot be read: that row is then kept, not deleted (at most one extra row a damaged checkpoint). Exercised by reasoning, not by a test.
- Item 37 in any browser but headless Chromium 141 on Linux.
- Owner gates: none is marked passed here.

## 9. Owner questions

1. **Existing careers (world state V8 and V9).** They stay on their version and keep saving the whole state each match day. Moving one to V10 would be quick and lossless (V10 is V9 with another version id), but it changes the save's hashes and means an older copy of the game could no longer open it.
   - **A (recommended): offer a one-way "move to the smaller save" for a V9 career, at a season opening, started by the player, in a later stage**, with a note that older copies of the game cannot open it afterwards. V8 careers (which cannot play their own matches) stay as they are.
   - B: move every V9 career automatically at its next season opening.
   - C: leave existing careers on their version for good.
2. **Load time.** Loads now take 3.7 s on average at season 20 (4.8 s before), because each load still checks the whole opening and every finished-season record by hash (about 40% of a load of stage 5D's season 21 save is the record checks, from a profile made in this session). **Recommended: a later stage that checks each finished-season record once, when it is written or imported, and then trusts it by its row hash at load**, which keeps every check but does not repeat it. B: leave it.
3. **The rest of the opening still grows.** At season 21 the stored opening is 10.4 MB, of which lifecycle transitions are 3.33 MB and the cash and nationality ledgers 0.66 MB, growing about 0.2 MB a season. **Recommended: leave them for now** and revisit with item 44, since moving them out needs the same care as here (whether the rules read them). B: move them in the next save stage.
4. **Import memory (item 37, for item 44).** The season 21 import peaked at 980 to 989 MiB here (955 to 967 MiB in stage 5D). **Recommended: carry on with item 44 as decided**, measured on this run's season 21 export; the import's commit now also builds the stored opening and history rows, which item 44 should measure as part of the peak.
