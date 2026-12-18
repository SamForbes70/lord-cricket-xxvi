# Stage 11A: save safety. Build note

Branch `step11/save-safety`, from `main` at `7758177`. Design: [STEP11_DESKTOP_WRAPPER_OPTIONS.md](STEP11_DESKTOP_WRAPPER_OPTIONS.md) section 3 way (b) and section 4, stage 11A. Owner decision: item 169 of 7 December 2026 (record on the decisions branch of pull request #327), "Accept all": Q2 careers move by "Back up all saves" then "Restore", one save at a time; Q7 stage 11A ships on its own first. Budget raises follow item 92: measured, in their own commit touching only `docs/BUNDLE_BUDGETS.json`, for the owner to approve.

Nothing here is accepted or passed by the owner. The owner's PC check belongs to stage 11D.

## What was built

Settings (`#settings`) gains a "Save safety" section above "Reset game data", loaded as its own lazy chunk (`SaveSafety.js`) only when Settings opens.

1. **Where your saves are.** The address the game runs at (`location.origin`), with a note that `http://127.0.0.1:4180` and `http://localhost:4180` keep separate saves (design section 1.3, item 2).
2. **Keep saves when the browser tidies up.** On opening, `navigator.storage.persisted()` and `navigator.storage.estimate()` are read (no prompt) and shown. `navigator.storage.persist()` is asked from a button, with the answer shown, and also on each back up and restore, which are user actions [Inference: Firefox may show its own permission prompt then; Chrome and Edge decide without one].
3. **Back up all saves.** One file, `lord-cricket-saves-<UTC time>.lcxxvi-saves`, in the new format `LC_SAVE_BUNDLE_V1`.
4. **Restore from a backup.** The file's manifest is read and checked; each unit is shown with its status (not here yet, already here unchanged, or a different version here). "Restore" restores one unit; "Restore everything not here yet" restores the new ones one after another. A different version here is never overwritten unless the player presses "Replace the one here…" and then "Replace it".

### The format, `LC_SAVE_BUNDLE_V1`

- Contract: `packages/contracts/src/save-bundle.ts`, on its own entry `@lcxxvi/contracts/save-bundle` so the first-load bundle does not carry it. Five Zod schemas with generated JSON Schemas (AJV 2020-12): `SaveBundleManifestV1`, `SaveBundleUnit`, `SaveBundleUnitKind`, `SaveBundleRowV1`, `SaveBundleStoreName`. Schema files 661 to 666; every earlier schema file is unchanged.
- File: the line `LCXXVI-SAVE-BUNDLE`, a line with the manifest as JSON, then each unit as one gzip member. The manifest gives each unit's offset, length, SHA-256 of its stored bytes, and SHA-256, length and row count of its rows before compression.
- Units: **SAVE**, every stored row of one save id (game record, snapshots, events, commands, projections, and settings rows named after it such as `directives:<saveId>`); **RECORD**, one projections row whose owner has no game record (a tournament run, a rain match, a super-over record, the scenario ledger); **PACKS**, the content-addressed world, model and rule packs, only ever added; **SETTINGS**, other settings rows (for example the active save pointers and match bindings) and the game's `lcxxvi-` local storage keys. Writer leases (`lease:<saveId>`) and the keys `lcxxvi-writer-owner`, `lcxxvi-career-writer-owner`, `lcxxvi-roster-career-owner` and `lcxxvi-reset-pending` are never copied.
- Rows are copied exactly as stored, as tagged JSON (`undefined`, bigints, non-finite numbers and -0, maps, sets and byte arrays tagged; a plain object with a `$` key wrapped). A date, a `Blob` or a class instance is refused with "BACKUP_VALUE_UNSUPPORTED" rather than copied wrongly: the persistence package may not construct dates (`scripts/check-boundaries.mjs`, "Ambient clock"), and no store was found to hold one [Inference from a search of `packages/persistence/src`].
- No existing save, career or export format is read differently, widened or migrated. The database stays at version 1.

### The restore, one unit at a time

`packages/persistence/src/save-bundle.ts`, entry `@lcxxvi/persistence/save-bundle`:

- Opening reads only the first line and the manifest, checks them with Zod, refuses a newer `LC_SAVE_BUNDLE_` version by name, and checks the unit ids, kinds, contiguous offsets and total size.
- Restoring one unit reads only that unit's bytes (and the packs unit, the first time): SHA-256 of the stored bytes is checked before anything is written; rows are decompressed and parsed one line at a time (never more than the manifest's declared length), each checked to belong to its unit (a row of another save id is refused with "BUNDLE_ROW_OUTSIDE_UNIT"), and written in transactions of at most 256 rows or about 8 MB. The save's game record is written last, after the row count and content hash have matched, so a half-written save never shows in a list; a save that fails part-way is removed again.
- Memory: one page of 64 rows when backing up, one line and one batch when restoring [Inference: well under the 768 MiB import budget of item 44, not measured here].

## Gaps against the design, for the owner

1. **Raw rows, not each save's existing export.** Design section 3 way (b) describes the bundle as holding "every save's existing export plus the localStorage keys". This build copies each save's stored rows instead, as the existing "Reset game data" backup (`LC_BROWSER_DATA_BACKUP_V1`) already does, because tournaments, scenario records, super-over records and rain matches have no per-save export, and the exports run in several workers with their own screens. The restore is therefore only into this game's database (any address, any browser), not through the `.lcxxvi` importers. If the owner wants the wrapped-export form instead, the screens, the persistent storage request and the address stay; the bundle body and restore change.
2. **Replace deletes first.** "Replace it" deletes the save here, then writes the backup's rows; if the write then fails the save here is gone and the backup still holds it. The screen asks the player to close the game's other windows first.
3. **A backup made by a newer build restored into an older one** writes rows the older build may not read; the same holds for a newer export today [Inference].
4. **Backup while another window writes.** Each save's game record is compared before and after it is read; on a change the save is read again, up to three times, then the backup stops with a message.

## Checks

Local runs in the worktree, Linux container, Node 22.23.5. Revisions are the commits whose content was tested.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Typecheck (build) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `5d2ffed`, `779bd34` | PASS (exit 0) |
| Typecheck (tools and tests) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -p tsconfig.tools.json --noEmit` | `5d2ffed` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `5d2ffed` | PASS (exit 0) |
| Schemas | `npm run schemas`, then `npm run schemas:check` | `5d2ffed` | PASS: 666 JSON Schemas verified |
| Unit tests (new file and the two schema pins) | `npx vitest run tests/unit/save-bundle.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts --maxWorkers=1` | `5d2ffed` | PASS: 3 files, 125 tests |
| Build | `npm run build` | `779bd34` | PASS (exit 0) |
| Bundle budgets | `npm run budgets:check` | `779bd34` | FAIL on the code alone (new chunk without a budget, script and precache counts, total script gzip, offline manifest); PASS with the budget-only commit |
| Browser spec, Chromium | `npx playwright test --config <scratch copy of playwright.ui.config.ts on port 4191> --project=chromium tests/ui/save-safety.spec.ts` | `779bd34` | PASS: 1 test (4.8 s). The port was moved off 4180 only because another worktree's preview server was using it |
| Full unit suite, other browser suites, Firefox, Windows | | | NOT RUN locally (machine shared with a long soak); left to hosted CI: `pr-gate` on the pull request and `verify.yml` dispatched on the branch |

The unit tests (`tests/unit/save-bundle.test.ts`, 11 tests) cover: the generated schemas compile under strict AJV 2020-12 and accept the backup's manifest and rows, and refuse wrong ones; the grouping into units and that leases are never copied; exact round trip of awkward values; a full round trip into an empty database giving back every row but leases, with a second backup byte-identical; refusal of a file that is not a bundle, a newer version, a damaged manifest, swapped units and a wrong size; refusal of a unit with a changed byte before anything is written; refusal of rows of another save even with every hash recomputed; one save written at a time with small transactions and its game record last; only the manifest and the chosen unit's bytes read from the file; a conflict writing nothing until Replace; a half-written save removed when its content hash fails.

The browser spec (`tests/ui/save-safety.spec.ts`) starts an exhibition, backs up from Settings, finds the match already here when restoring into the same browser, restores into a fresh browser context, compares every stored row of the save with the original, shows the fresh browser's own settings as a conflict until replaced, and then continues the restored match from the title screen at the toss.

## Bundle budget raise (owner approval needed; items 92 and 169)

In its own commit touching only `docs/BUNDLE_BUDGETS.json`. Budget, measured, proposed (bytes):

| Metric | Budget | Measured | Proposed |
| --- | --- | --- | --- |
| `SaveSafety.js` raw (new chunk) | none | 31,488 | 31,500 |
| `SaveSafety.js` gzip (new chunk) | none | 11,016 | 11,100 |
| `offline-manifest.json` raw | 2,000 | 2,032 | 2,100 |
| total script gzip | 580,000 | 586,138 | 586,200 |
| total script files | 15 | 16 | 16 |
| total precache files | 40 | 41 | 41 |

The main chunk and first-load budgets are unchanged and within budget. Stage 8B (pull request #318) also raises budgets; after it merges, `main` is merged into this branch (merge, not rebase) and the totals are measured again.

## Next

- Owner: approve or refuse the budget commit; say whether gap 1 (raw rows) is acceptable.
- 11B (WebView2 window) offers this Restore on its first run.
