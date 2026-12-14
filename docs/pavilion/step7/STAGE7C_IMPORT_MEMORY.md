# Plan step 7, stage 7C: the three-tier import's peak memory (item 68)

Branch `step7/import-memory`, from `main` at `27dbf86` (stage 7B, pull request #295). Inputs: owner items 37, 43, 44, 68, 80, 83 and 86 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md): the 768 MiB import budget stays (item 44), the export V13 import peaked at 700 and 703 MiB of process-tree PSS (item 83, [STAGE6_CASH_RERUN.md](../step6/STAGE6_CASH_RERUN.md) section 5), and this work comes before any stage adds data to saves (items 68, 83 and 86). Earlier import memory work: [STAGE5F_IMPORT_MEMORY.md](../step5/STAGE5F_IMPORT_MEMORY.md) and [STAGE7A_SCOUTED_ESTIMATES.md](STAGE7A_SCOUTED_ESTIMATES.md) section 6. Aggregates: [stage7c-import-memory-summary.json](stage7c-import-memory-summary.json).

**Headline.** On the same export, the import's peak process-tree PSS in Chromium came down from 699, 622 and 658 MiB (three runs on `27dbf86`) to 625, 614 and 640 MiB (three runs on the branch head): the worst run is 59 MiB lower and the mean 33 MiB lower, leaving at least 128 MiB under the 768 MiB budget instead of 65 MiB at stage 6 (703 MiB) and 69 MiB here. Four changes in the import's reader (section 2) each remove a different peak; the largest share left is IndexedDB's own data, held in the browser process in this measurement (about 100 MiB), and the stored archive rows (owner questions 1 and 2). The Node import takes the same time (82.5 to 87.4 s before, 82.7 and 87.5 s after) and stores byte-identical rows.

Nothing persisted changed: no format, version, schema, constant or stored row is new or different. A Node import of the same file stores the same rows (one SHA-256 over every stored row, unchanged) and loads with the exported state's hash. No game rule, budget, unit gate or time limit changed.

## 1. Where the peak went

The file measured is run A's season 21 export from the cash rerun (export V13 of world state V12, 20 seasons, `lcxxvi-step5-proof-v1`, `team-12`): 64,273,705 bytes, SHA-256 `10f9eb9947c59a4f97393a32dfa383231c03455d2ee027b2ee0deed275b58b59`, the file behind the 700 and 703 MiB figures. Not committed. Its entries, decompressed: `game.json` 16.6 MB, `completed-seasons.ndjson` 25.1 MB (20 records), `match-digests.ndjson` 2.1 MB, `lifecycle-roster-packs.ndjson` 29.6 MB (25 packs), `match-events.ndjson` 347.5 MB (1,249 archives, 56.0 MB compressed).

To find the peak I used a copy of the measurement script (scratch, not committed) that also splits PSS by Chromium process (from each process's command line) and reads the career worker's JS heap every 100 ms over the DevTools protocol, plus temporary phase markers in a local build, and heap snapshots of the same import in Node. On `27dbf86`:

| Phase (time into the import) | What is held | Peak PSS | Renderer | Browser process | Worker heap (used, total) |
| --- | --- | ---: | ---: | ---: | ---: |
| Before the import | the page and an idle career worker | 358 | 222 | 56 | 16, 52 |
| Entry hashes (0 to 8 s) | each small entry whole, as decompressed bytes, its text and an encoded copy for the hash | 489 to 557 | 356 to 423 | 56 | 9 to 25, 47 to 51 |
| Line files (12 to 17 s) | the state, all 20 checked season records (about 56 MiB in Node), then the roster-pack file whole, as bytes, text and every pack parsed | 599 | 447 | 70 | 137, 185 |
| Archive pass (17 to 63 s) | the state, the kept archives' completions, one archive at a time; IndexedDB grows | 599 to 605 | 384 to 393 | 70 to 140 | about 80, 117 |
| Commit (last 0.5 s) | the opening's stored row built: its canonical JSON (about 16 MB) and hash, and the IndexedDB write | 671 to 675 | 437 to 447 | 152 to 157 | 105 to 143, 165 to 191 |

Two diagnostic runs on `27dbf86`; the official script's two runs on the same build peaked at 699 and 622 MiB, both at the commit (64 and 66 s). The stage 6 runs (700, 703 MiB) peaked at about 17 s, in the line files. [Inference] Which of the two is higher depends on when the garbage collector runs; both had to come down.

What each part is:

1. **The browser process** grows by about 100 MiB over the import and keeps it: the IndexedDB data. Stage 5F found that the measurement's fresh Playwright context is off the record, so IndexedDB is held in the browser process's memory [Inference, as there]. It is the stored bytes, so it can only shrink if less is stored (owner question 1).
2. **Off-heap copies in the worker.** In the hash pass the worker's JS heap held 9 to 25 MiB while the renderer grew by up to 200 MiB: `gunzipBytes` builds each entry from its chunks into one buffer, the fatal decoder makes its text, and `seasonSha256Text` encodes the text again for WebCrypto, which copies it once more.
3. **Whole files held.** `lines()` decoded each NDJSON entry whole and parsed every line before the first was checked, and the 20 checked season records (about 56 MiB of objects in Node, 92% of it match completions) were held through the digest and roster-pack checks, although after its digest set only the completions of a season's kept archives (about a third) are needed.
4. **The commit's opening row.** For a world state V10 to V12 save the commit builds the opening's stored row: `canonicalJson` of the whole opening (16 MB of text, built level by level) and its hash. It ran at the very end, when IndexedDB already held all the rows, so its short spike (about 300 ms) set the peak.

The commit's own state check costs nothing: `validateTieredWorldState` returns at once for a state it has verified (`VERIFIED_STATES`), so there was nothing to save there.

## 2. What changed

All in `packages/persistence/src` (`tiered-portable.ts`, the export and import chunk, and 12 lines of `tiered-world.ts` and `tiered-internal.ts`). The checks an import makes, their order and their refusal codes are as before, with the one exception in item C.

| | Change | Where |
| --- | --- | --- |
| A | Of each finished season, only the completions its kept archives are bound to are kept; without `keep` (the streamed import) each season's record is let go as soon as its digest set is checked, instead of after the roster packs. | `readPortable` |
| B | The three line files (season records, digest sets, roster packs) are read from the file as streams, twice. `checkLines` makes the checks the whole text had, with the same results in the same order (an empty text has no lines; otherwise it must end with a newline, then no line may be blank and every line must be JSON, the first failure reported); `parsedLines` then hands on one parsed line at a time. Neither an entry's bytes, its text nor all its parsed lines are held at once. Each line is decoded on its own with the same fatal decoder; only the first line drops a byte order mark, as only the start of the whole text did. | `readPortable` |
| C | The streamed import builds the opening's stored rows (`openingRowsFor`, new in `tiered-world.ts`, the commit's own `storedOpeningRowsOf` for a V10 to V12 opening) after the roster packs and before the archive pass, and stages them with its other rows. The prepared import names the opening row's hash; the commit, finding it there and bound to the checked state as the staged rows are, does not build or write the rows again. If building them fails, the import leaves them to the commit, which fails as it always did. | `readPortable`, `commitOnce`, `PreparedTieredImport` |
| D | Each small entry (`game.json` and the three line files) is hashed as it is decompressed (the incremental SHA-256 the match events already use) and checked as valid UTF-8 as it streams, so neither the entry, its text nor an encoded copy is held. For valid UTF-8 without a byte order mark those bytes are exactly what the text's hash covered; an entry that is not plain UTF-8, or starts with a byte order mark, is checked by the old code (decompressed whole, decoded and hashed), so the result and the refusal are the same. | `readPortable` |

The exception (C): staging now writes the opening rows before the archive pass, so the first staging transaction comes earlier. An import into a save id already in use is still refused with `SAVE_ALREADY_EXISTS` before any archive is read, but now before the season records are checked rather than after the first few. The app always imports under a new random id, so this cannot happen in play. If the import is refused or the commit fails, the staged opening rows are deleted with the others (stage 5F); the existing unit test of that passes unchanged.

Tried and dropped:

- **Keeping each line file's text and parsing lines when used.** It held more, not less: the validated season records must be kept until the digest sets anyway, and the suspended async function's registers kept the last line, a slice of the whole text, alive (Node heap snapshots: 174 against 154 MiB of JS heap at the same point). Replaced by B.
- **Staging in 2 MiB transactions instead of 8 MiB.** Peaks of 609 and 627 MiB against 612 and 630 MiB: no difference beyond the run-to-run spread. Reverted.
- **Building the opening rows straight after `game.json` is checked** (C at an earlier point): the heap still held the parse's garbage there, and that point became the peak (625 and 656 MiB at 13 s). Moved to before the archive pass.

## 3. Results

All runs: Chromium 141.0.7390.37, the committed script `scripts/step5/tiered-proof-browser-import.ts` (200 ms samples of PSS over the Chromium server's process tree, budget 805,306,368 bytes), `--export <run A season 21 export> --season 21`, a fresh build of the revision named (`npm run build`), the same machine and the same file. Every run passed: the career opened at "Season 21 (2047), tier 2. The season starts on 2047-03-01." with no page errors.

### 3.1 Before and after

| Run | Revision | Peak PSS (MiB) | At (s) | Before (MiB) | After (MiB) | Peak RSS (MiB) | Import (s) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before 1 | `27dbf86` | 699 | 64.1 | 358 | 582 | 906 | 66.1 |
| Before 2 | `27dbf86` | 622 | 66.5 | 358 | 618 | 858 | 66.3 |
| Before 3 | `27dbf86` | 658 | 59.5 | 359 | 594 | 882 | 61.0 |
| After 1 | `a8f9734` | 625 | 61.1 | 363 | 571 | 849 | 62.4 |
| After 2 | `a8f9734` | 614 | 58.5 | 362 | 559 | 839 | 63.2 |
| After 3 | `a8f9734` | 640 | 61.3 | 360 | 586 | 862 | 62.3 |

Before: highest 699, mean 660. After: highest 640, mean 626. The stage 6 runs of the same file (700 and 703 MiB, on an earlier build) are in [STAGE6_CASH_RERUN.md](../step6/STAGE6_CASH_RERUN.md). The run-to-run spread on one build is up to 77 MiB (before) and 26 MiB (after), so each change's saving is given from the phase it acts on, not from the whole-run peak.

### 3.2 What each change saved

From the diagnostic runs (section 1's method), the peak PSS within each phase, before and with the change; and the whole-run peaks of the official script at each step.

| Change | Phase it acts on | That phase before | With the change | Saved there | Whole-run peaks at this step |
| --- | --- | ---: | ---: | ---: | --- |
| A and B together | line files (12 to 17 s) | 599 | 551 | about 48 | 630, 683 |
| C | commit (end) | 671 to 675 | 581 to 611 (the opening is now built at about 17 s, 621 to 632, in a smaller heap) | about 60 to 90 at the end | 629, 635 |
| D | entry hashes (0 to 8 s) | 489 to 557 | up to 482 | 7 to 75 | 612, 630 (A to D, the code of the head) |

A and B were measured together, as B replaces the reader A works on. In Node the JS heap at staging transactions 3 to 6 (just after the line files) fell from 151.7, 152.1, 153.6 and 153.7 MiB to 103.3, 111.5, 121.3 and 130.1 MiB with A and B (heap snapshots, the same import from a `Blob` into the memory store). [Inference] With every change in, the highest phases are now the opening's build at about 17 s and the end of the archive pass at about 60 s, both in the low 600s, so no single phase dominates as the commit did.

### 3.3 Node import time and the stored rows

`node --expose-gc --import tsx <scratch profiler> <the export>`: the profiler (scratch, not committed) imports the file through `importPortableStreamed` from a `Blob` into the memory store, loads the save, and prints the import time, one SHA-256 over every stored row (in key order) and the loaded state's `stateSha256`.

| Run | Revision | Import (s) | Stored rows SHA-256 | Loaded state hash |
| --- | --- | ---: | --- | --- |
| Before 1 | `27dbf86` | 87.4 | `0aeec0d3446dd511eb56345973b6a5cdad148465d3db27c3299eb602bc81d41d` | equal to the export's |
| Before 2 | `27dbf86` | 82.5 | same | equal |
| Before 3 | `27dbf86` | 83.2 | same | equal |
| After 1 | `a8f9734` | 82.7 | same | equal |
| After 2 | `a8f9734` | 87.5 | same | equal |

The export's `stateSha256` is `2d52e9cd693a1a2acca451e96f1be6b2dae4fd6fdf1235ee4e25bcc14e1aa45e`. Every intermediate step (eight more Node runs, 78.6 to 93.9 s) stored the same rows. The time is within the spread: the second read of each line file and the per-chunk UTF-8 check cost little against the archive pass, which is most of the time.

Stored bytes by scope after the import (the memory store's size report, head): season records 25,129,754 bytes (20 rows), digest sets 182,680 (20), roster packs 29,547,992 (58), season history 5,340,379 (20), the stored opening 11,218,317 (1), match event archives 75,649,356 (1,249), the game and snapshot rows under 1 KB. The archive rows are 1.35 times the archives' 56.0 MB of gzip bytes, as they are stored as base64 text.

## 4. Budgets

`npm run budgets:check` (no `--update`), raw and gzip bytes of the built files (the `27dbf86` gzip figure of the worker was not recorded; the check prints only its verdict):

| Chunk | Budget | `27dbf86` | `a8f9734` | Left |
| --- | ---: | ---: | ---: | ---: |
| `tiered-career.worker.js` raw | 540,000 | 539,768 | 539,886 | 114 |
| `tiered-career.worker.js` gzip | 162,000 | not recorded | 161,191 | 809 |
| `tiered-portable.js` raw | 18,000 | 16,467 | 17,810 | 190 |
| `tiered-portable.js` gzip | 7,300 | 6,776 | 7,250 | 50 |

Both revisions pass all 85 metrics. The worker grew by 118 bytes (of the 232 it had left). The export and import chunk grew by 1,343 raw bytes and 474 gzip bytes, within its budget. No budget changed. The worker now has 114 raw bytes left, so the next change to it will need a measured budget proposal.

## 5. Checks

Revisions: `27dbf86` is `main`; `78bdd84` is the change; `a8f9734` adds one lint fix to the new test (a literal byte order mark written as an escape), so its code is that of `78bdd84`. Logs are local, not committed.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Project build of types | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `27dbf86` (new worktree, after `npm ci`) | PASS (exit 0) |
| Project build of types | the same | `78bdd84` | PASS (exit 0) |
| Typecheck | `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` | `78bdd84` | FAIL (exit 2), from an uncommitted scratch script in the worktree only |
| Typecheck | the same, scratch scripts moved out | `a8f9734` | PASS (exit 0) |
| Lint | `npm run lint` | `78bdd84` | FAIL: irregular whitespace (a literal byte order mark) in the new test |
| Lint | `npm run lint` | `a8f9734` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `78bdd84` | PASS (607 JSON Schemas) |
| Build | `npm run build` | `78bdd84`, `a8f9734` | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` | `27dbf86`, `78bdd84`, `a8f9734` | PASS (85 metrics) |
| New and stage 5 import tests | `npx vitest run tests/unit/tiered-user-match.test.ts -t "stage 5E\|stage 5F\|stage 7C" --maxWorkers=2` | code of `78bdd84` | PASS (7 tests, 17 filtered) |
| Import and persistence unit tests | `npx vitest run tests/unit/tiered-*.test.ts tests/unit/zip-index.test.ts tests/unit/streaming-career-export.test.ts tests/unit/archive-limit-stored-bytes.test.ts tests/unit/archive-limit-stored-bytes-export.test.ts tests/unit/persistence-m4.test.ts tests/unit/season-persistence.test.ts tests/unit/persistent-world-stage2.test.ts tests/unit/v01-career-event-archive-recovery.test.ts --maxWorkers=3` | `a8f9734` | PASS (23 files, 438 tests, 568 s) |
| Import, upgrade and recovery UI specs, Chromium | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-step6-upgrade.spec.ts tests/ui/career-replay-and-recovery.spec.ts tests/ui/managed-recovery.spec.ts tests/ui/recovery-notice.spec.ts` | `a8f9734` | PASS (16 tests, 13.0 min) |
| The same specs, Firefox | the same with `--project=firefox` | `a8f9734` | PASS (16 tests, 17.0 min) |
| Browser import memory | `npx tsx scripts/step5/tiered-proof-browser-import.ts --export <run A season 21> --season 21 --output <file>` | `27dbf86` (3 runs), `a8f9734` (3 runs) | PASS, all six (section 3.1) |
| Node import time and stored rows | scratch profiler (section 3.3) | `27dbf86` (3 runs), `a8f9734` (2 runs) | PASS: same rows, same state hash |
| Full unit suite and full verify workflow | `gh workflow run verify.yml --ref step7/import-memory` | branch head | NOT RUN locally; dispatched on the pull request (the merge gate) |

The new unit test (stage 7C, in `tests/unit/tiered-user-match.test.ts`) checks the streamed readers against a reference that reads each entry whole as the old code did: line files with no lines, a missing final newline, blank lines, invalid JSON, a byte order mark at the start of `game.json` and of `completed-seasons.ndjson` (accepted, with the same size report), invalid UTF-8 (refused with the decoder's message), and a wrong entry size (refused with `IMPORT_FILE_HASH`); every refused import leaves nothing stored.

## 6. Owner questions

None of these is chosen; each is for the owner.

**1. Archive rows stored as base64 text.** Match event archives are stored as base64 text in IndexedDB: 75.6 MB for 56.0 MB of gzip bytes on this save, about 19.6 MB more than the bytes themselves. In this measurement that is held in the browser process [Inference, from stage 5F's finding], so storing bytes would lower the import's peak by up to about 19 MiB [Inference, estimated, not measured] and every stored career's size by a quarter of its archives. It changes a stored row, so it needs a new row version and an upgrade path; it is not built here.
- A. Keep base64 text rows (recommended: the saving is modest against the new headroom, and a stored format change needs its own stage and proofs).
- B. A later stage adds a versioned binary archive row, with old rows still read and an upgrade proof.
- C. First measure IndexedDB's memory in a persistent browser profile (question 2) and decide with that number.

**2. How the gate measures IndexedDB.** The script's fresh Playwright context is off the record, so the browser process keeps IndexedDB's data in memory (about 100 MiB of the peak here) [Inference, as in stage 5F]. A player's browser writes it to disk. The 768 MiB gate may therefore be stricter than play by up to that much [Inference].
- A. Keep the gate as it is.
- B. Keep the gate and add an informational run in a persistent profile next to it, reported but not gating (recommended: the gate stays conservative and the owner sees the gap).
- C. Switch the gate to a persistent profile.

**3. The opening's canonical JSON.** Building the opening's stored row (`canonicalJson` of 16 MB of state and its hash) is now the highest moment early in the import (621 to 632 MiB at about 17 s). A leaner serialiser that writes the same bytes could lower it [Inference, not built or measured: perhaps tens of MiB], but `canonicalJson` is the determinism code every hash depends on.
- A. Leave it (recommended: the peak is no longer set there alone, and the risk to every stored hash is out of proportion).
- B. A later stage writes a streaming serialiser proved byte-identical against `canonicalJson` on every committed fixture and this export.

**4. The career worker's raw budget.** The worker has 114 of 540,000 raw bytes left after this change, so the next stage that adds to it (targeted scouting's save data, for one) will not fit.
- A. Raise the worker's raw budget when that stage brings a measured proposal (recommended: the budget's purpose is to catch unplanned growth, and planned growth can be measured then).
- B. Move code out of the worker first (for example, lazy-load the import path, as the export chunk already is).
- C. Keep the budget and require each stage to save what it adds.
