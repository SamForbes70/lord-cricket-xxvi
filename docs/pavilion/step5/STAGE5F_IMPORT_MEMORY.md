# Plan step 5, stage 5F: importing a long career within 768 MiB

Branch `step5/import-memory`, from `main` at `a9537e3` (stage 5E, pull request #283). Input: owner item 44 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md) ("Import memory: reduce, do not raise the budget"), measured as item 37 asks (in the browser, at 20 seasons, against 768 MiB), with the import checks in a worker (item 30). Earlier numbers: [STAGE5D_PROOF_RERUN.md](STAGE5D_PROOF_RERUN.md) and [STAGE5E_SAVE_SIZE.md](STAGE5E_SAVE_SIZE.md).

**Headline.** Importing the season 21 export of the proof seed and club (20 seasons, `lcxxvi-step5-proof-v1`, `team-12`) in Chromium now peaks at **623 and 637 MiB process-tree PSS for export V11, and 625 MiB for export V10** (budget 768 MiB, unchanged). Before this change it peaked at **913 MiB** with the same script and file (stage 5E: 980 and 989 MiB). The import takes **71.0 to 71.8 s instead of 85.3 s**. Nothing persisted changed: no format, version, schema or constant is new or wider, and an import stores exactly the rows it stored before (checked row by row in a unit test, and by a digest of the whole store for the 20-season files). No game rule changed.

## 1. What caused the peak

Profiled with a copy of the measurement script that also splits PSS by Chromium process and reads the worker's heap over the DevTools protocol, and with a Node run of the same import into the disk store (scratch tools, not committed). At the 1,024 MiB peak of the profiling run on `a9537e3`, the renderer (page and worker together) held 780 MiB and the browser process 168 MiB.

1. **Copies of the file in the worker.** The page read the 69.5 MB file into an `ArrayBuffer` and posted it to the worker. `parseZip` then copied every entry out of it, `portableArchiveVersion` parsed a second copy of `game.json`, and each small entry was held as gzip bytes, raw text, parsed JSON and the checked copy at once. In Node the read phase alone reached 705 MB of heap and external memory.
2. **Every row held until one commit.** All 1,369 archive rows (61.4 MB of gzip held as base64 text), the 20 finished-season records, digest sets and 25 roster packs were kept in memory and handed to one commit, which serialised them again inside one transaction.
3. **Loading the career straight back.** After the commit the runtime loaded the save from the store to build its view: a second copy of the whole career (about 160 MiB) while the import's own garbage was not yet collected.
4. **IndexedDB in the browser process.** The browser process grew by about 110 to 115 MiB during the import and kept it. [Inference] The measurement opens a fresh Playwright context, which is an off-the-record profile, so IndexedDB lives in the browser process's memory: an experiment writing 100 MB of incompressible values grew it by about the bytes written, whatever the value and transaction sizes, and highly compressible values hardly grew it. A normal browser profile writes to disk, so a user's browser should grow less than this; this was not measured.
5. **Blobs made in the worker.** `gzipBytes` and `gunzipBytes` went through `new Blob([...]).stream()`. A Blob's bytes are held by the browser process, so every gzip and gunzip of a payload added a short-lived copy there.

## 2. What changed

All in `packages/persistence/src` and three files of `apps/web/src/tiered`; the import's checks, their order and their error codes are as before.

| Change | Where |
| --- | --- |
| The page posts the chosen `File` (a `Blob`) to the worker instead of reading it into an `ArrayBuffer`. | `TieredCareerApp.tsx`, `tiered-career.worker.ts`, `tiered-runtime.ts` |
| A zip index (`indexZip`, `zipSourceOf`) finds the stored entries in the file without copying them, with `parseZip`'s checks, order and codes. CRCs are checked by streaming. Entries are read from the file when they are needed, as views (bytes) or slices (Blob). | `archive.ts` |
| `match-events.ndjson.gz` is gunzipped as a stream from the file, in both passes (`gunzipStreamChunks`). `gunzipChunks` now uses it. | `streaming.ts`, `tiered-world.ts` |
| Each small entry is gunzipped, hashed and dropped; it is gunzipped again when it is parsed. Raw text and parsed copies are dropped as each entry is checked. | `tiered-world.ts` (`readPortable`) |
| **Rows are stored while the file is read.** Finished-season records, digest sets, roster packs and archive rows go to the store in transactions of about 8 MiB under the new save id, as each is checked. The final commit takes them as a prepared import (`PreparedTieredImport`, bound to the checked state like stage 5E's prepared archives) and writes the checkpoint and game record. | `tiered-world.ts` (`importPortableStreamed`, `commitOnce`) |
| `gzipBytes` and `gunzipBytes` write to the compression stream directly instead of through a Blob. Deflate does not depend on how input is chunked, so the bytes are the same (unit test). | `season.ts` |
| The runtime builds its view from the state the import checked and stored, without loading it back. | `tiered-runtime.ts` |

The public readers (`readPortableV9Prepared`, `readPortableV10Prepared`, `readPortableV11Prepared`) and the export code are unchanged in what they return and store.

**Staged rows and failures.** No save names the staged rows until the commit writes the game record, so a career is still either imported whole or not at all, as before. If any check or the commit fails, the import deletes the rows it staged (`sizeReport` of the save id is empty afterwards: unit test). Two things are new and are worth the owner knowing:

1. Each staging transaction first checks no game record exists at the save id, so an import can never overwrite or later delete another save's rows. Importing into an id already in use is now refused with `SAVE_ALREADY_EXISTS` before the archive checks (it was refused by the commit before; the app always imports under a new random id).
2. If the browser closes or crashes in the middle of an import, the rows staged so far stay in IndexedDB under an id no save names. They are invisible and harmless to play but use storage. A later sweep for rows that no save names would clear them; it is not part of this stage.

The archive ceiling check of the commit counts the file's archives (checked as the file is read); a newly imported save has no others.

## 3. Results

Measurement script unchanged: `scripts/step5/tiered-proof-browser-import.ts` (Chromium 141.0.7390.37, 200 ms samples, process-tree PSS from `smaps_rollup`). Machine: Linux 6.18.44, 4 cores (Xeon 2.10 GHz), 17 GB, Node v22.23.5. Build: `npm run build` at the revision named.

| Run | Revision | File | Peak PSS | Before import | After import | Peak RSS | Import time | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| before-1 | `a9537e3` | V11 | **913 MiB** | 357 MiB | 788 MiB | 1,123 MiB | 85,300 ms | FAIL |
| profiling copy | `a9537e3` | V11 | 1,024 MiB | | | | 87,353 ms | (diagnostic) |
| after-1 | `3be3126` | V11 | **623 MiB** | 358 MiB | 614 MiB | 849 MiB | 70,965 ms | PASS |
| after-2 | `3be3126` | V11 | **637 MiB** | 361 MiB | 618 MiB | 861 MiB | 71,188 ms | PASS |
| after-3 | `3be3126` | V10 | **625 MiB** | 358 MiB | 620 MiB | 859 MiB | 71,842 ms | PASS |

Every run ended on "Season 21 (2047), tier 2. The season starts on 2047-03-01." Stage 5E's two runs on the same kind of file were 980 and 989 MiB, stage 5D's 955 and 967 MiB. At the peak of a profiling run on the final code the renderer held about 390 MiB and the browser process 166 MiB; the browser process's share is the IndexedDB data described in section 1, item 4 [Inference].

**Same rows stored.** A Node import of each file into the disk store (scratch tool) gives the same SHA-256 over every stored row before and after the change: V11 `e59e9d1532f580abb51fce24191e3036e8306e8eae817ca4b44834c0e4ba51bc` (from bytes and from a Blob), V10 `0d9d21cb2eb041ce73a7870b62ac15a1fd50706125ae01ae08302581688fbfc0`. The loaded states have the same `stateSha256` as before (V11 `37d89c5f…`, V10 `242da583…`). In Node the import's peak heap plus external memory fell from 705 to 291 MB (V11) and from 698 to 289 MB (V10), and the import took 104.7 s instead of 108.5 s (V11), 101.9 s instead of 104.8 s (V10).

**The export used.** The 5E soak was not run again (about 3 h 11 min). The files measured are the season 21 exports kept by runs with the proof seed and club over 20 seasons (`lcxxvi-step5-proof-v1`, `team-12`, user seasons 3, 8, 14 and 20, mid day 10):

| File | From | Bytes | SHA-256 |
| --- | --- | --- | --- |
| V11 | stage 5E soak (`--world-state v10`, `--keep-export-season 20`), the file stage 5E measured | 69,483,979 | `dcec79da4fa0242251ea13fa3ca30708c9028740dca6e5a8194b5ebb4057ed13` |
| V10 | stage 5D proof run | 69,483,971 | `35fb1e0cf5932a33da94b3c5399da323f2647ffd115fc4bd61f234215219fece` |

The change does not touch the export or the simulation, so a new soak would write the same file [Inference: the export is deterministic for a seed, club and set of user matches, which the 5E report checks season by season]. The files are not committed.

## 4. Checks

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `3be3126` | PASS (exit 0) |
| Tools type check | `npx tsc -p tsconfig.tools.json --noEmit` | `3be3126` | PASS (exit 0) |
| Lint | `npm run lint` | `3be3126` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `3be3126` | PASS (567 schemas verified, none changed) |
| Build | `npm run build` | `3be3126` | PASS (exit 0) |
| Bundle budgets | `node scripts/bundle-budgets.mjs` (no `--update`) | `3be3126` | PASS (77 metrics). `TieredCareerApp.js` 31,597 raw and 7,965 gzip bytes; `tiered-career.worker.js` 534,701 raw and 158,347 gzip |
| Full unit suite | `npx vitest run --maxWorkers=3` | `3be3126` source without the two test changes below and with one unused import still in `tiered-world.ts` (removed for lint) | PASS (225 files, 2,108 tests, exit 0) |
| New zip index and gzip tests | `npx vitest run tests/unit/zip-index.test.ts` | `3be3126` | PASS (4 tests) |
| Stage 5E block with the new stage 5F test | `npx vitest run tests/unit/tiered-user-match.test.ts -t "stage 5E"` | `3be3126` | PASS (6 tests, exit 0) |
| Tiered UI specs, Chromium | `npx playwright test -c playwright.ui.config.ts --project=chromium tests/ui/tiered-career-stage4a.spec.ts tests/ui/tiered-career-stage4b.spec.ts tests/ui/tiered-career-stage4c.spec.ts tests/ui/tiered-career-stage5a-replay.spec.ts` | `3be3126` | PASS (5 tests; 4C imports an export in a fresh profile and plays on) |
| Browser import, V11, twice | `node --import tsx scripts/step5/tiered-proof-browser-import.ts --export <s21-v11.lcxxvi> --season 21 --output <result.json>` | `3be3126` | PASS (623 and 637 MiB) |
| Browser import, V10 | the same with `<s21-v10.lcxxvi>` | `3be3126` | PASS (625 MiB) |
| Browser import, before | the same, V11 | `a9537e3` | FAIL (913 MiB) |
| 20-season soak | `tiered-proof-soak.ts` as in stage 5E | | NOT RUN (export reused, section 3) |
| Full workflow and pull request gate | `gh workflow run verify.yml --ref step5/import-memory`; pr-gate on the pull request | final head | recorded on the pull request |

The new unit tests (`tests/unit/zip-index.test.ts`, and the stage 5F test in `tests/unit/tiered-user-match.test.ts`) check: the zip index finds what `parseZip` finds and refuses what it refuses, with the same code, from bytes and from a Blob; the new gzip gives the old bytes; an import from a Blob and from bytes stores every row, checkpoint and game record exactly as the stage 5E path (read the file, then one commit) does, and loads to the same state; a refused file (archives out of order) and a refused commit (lease held by another writer) leave nothing under the save id after staging writes; an import into an id in use is refused and leaves that save as it was. No existing test, expectation, timeout or budget changed.

## 5. Owner notes

1. **No question needs an answer to merge.** The staged writes (section 2) are a storage detail, not a game rule. A sweep for rows left by an interrupted import could be a later item if the owner wants one.
2. The measurement's browser process holds IndexedDB in memory because the fresh Playwright context is off the record [Inference]. That makes the number cautious for a real profile; the method was left as it is.
3. `TieredCareerApp.js` stays within the budget it had before owner item 57 (7,965 of 8,000 gzip bytes), so this stage does not use the raised budget.
