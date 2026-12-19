# Player Editor: edited abilities in exhibitions through the roster import path

Owner item 182 ([decisions record](../../decisions/OWNER_DECISIONS_2026-12-07.md)): "Edited abilities reach exhibition matches through the existing roster import path." This follow-up to stage E2a ([build note](STAGE_E2A_BUILD.md), pull request 331) builds it.

Branch `editor/e2a-roster-path`, based on `editor/e2a` at `6fb17fb`. It stacks on pull request 331 and is retargeted to `main` after 331 merges. Commits:

- `3e8cce0` converter, exhibition wiring, unit tests and a Chromium spec
- `f636f11` bundle budgets (only `docs/BUNDLE_BUDGETS.json`)
- this note

## What was built

- **Converter** (`packages/simulation/src/player-edit-roster.ts`, pure). `playerEditSetToRosterSource(set, base)` verifies the edit set (schema, seal, base world, mode limits) and turns its effective world into an `LC_ROSTER_IMPORT_V1` source: every player with every rating and exposure count supplied, so the roster import's declared prior of 50 is never used, and the world's own provenance dropped because the roster import stamps its own. `stagePlayerEditSetAsRoster(set, base)` passes that source, as canonical JSON, through the unchanged `createStagedRosterPack` with the same rules and variations as the exhibition screen's "Import roster". The result is an ordinary `LC_STAGED_ROSTER_PACK_V1`. Its `sourceId` is `edit-set-<editSetId>`.
- **No new format.** The edit set (`LC_PLAYER_EDIT_SET_V1`), the roster import, the staged roster pack, the match set-ups, saves and archives are all unchanged. A match from an edited set saves and exports as any imported-roster match does (a T20 match is `LC_T20_ROSTER_SETUP_V3` and exports as `LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL`).
- **User supplied.** The roster import marks every player of a roster `USER_SUPPLIED` with the roster's source id and hash, so every player of a converted set is marked that way, exactly as every player of an imported file is (see owner question 2).
- **Engines.** T20 uses the roster calibration (calibrated-t20-03, ADR 048), one-day calibrated-odi-01 (ADR 047), red-ball synthetic-alpha-01, as for any imported roster: `exhibitionModel` in `apps/web/src/main.tsx` already chooses these when a roster is staged.
- **Exhibition set-up** (`apps/web/src/world/player-edit-staging.ts`, `apps/web/src/editor/EditSetPicker.tsx`, `apps/web/src/main.tsx`). An empty set still starts the original world and a names-only set still becomes an `LC_NEW_GAME_WORLD_COPY_V1`, byte for byte as in E2a. A set with ability edits now stages as a roster when "Use player edits" is pressed, says it plays as an imported roster (players marked user supplied, T20 on the imported-roster engine), and keeps "Use its names only" beside it for anyone who wants only the names. The imported-file message ("Missing ratings use the declared prior of 50") is not shown for an edit set, because a converted set supplies every rating. The editor's help text no longer says ability edits cannot be played.

`setWorldCopy` in the match controllers changes only the world shown on screen; this path does not use it. The roster pack goes in the START request's `rosterPack`, which the T20, one-day and red-ball controllers already play from (`createRosterT20Session`, `createRosterODISession`, `createRosterRed5Session`).

## Checks

Run on this machine in `/home/user/lcxxvi-e2a-roster`.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check (baseline) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `6fb17fb` | PASS (exit 0) |
| Type check | same | `3e8cce0` tree | PASS (exit 0) |
| Lint and boundaries | `npm run lint` | `3e8cce0` tree | PASS (exit 0) after removing two unused destructured names |
| Converter and engine tests | `npx vitest run tests/unit/player-edit-roster.test.ts --maxWorkers=1` | `3e8cce0` tree | PASS (7) |
| Related unit tests | `npx vitest run tests/unit/player-edit-roster.test.ts tests/unit/player-edit-exhibition.test.ts tests/unit/player-edit-set.test.ts tests/unit/roster-import.test.ts tests/unit/roster-controller.test.ts --maxWorkers=1` | `3e8cce0` tree | PASS (127) |
| Browser specs | `npx playwright test tests/ui/player-editor-roster-path.spec.ts tests/ui/player-editor-e2a.spec.ts --config playwright.ui.config.ts --project=chromium --reporter=list --trace off` | `3e8cce0` tree | PASS (2) |
| Build | `npm run build` | `3e8cce0` tree | PASS (exit 0) |
| Budgets | `npm run budgets:check` | `3e8cce0` tree | FAIL (3 problems, below) |
| Budgets after raise | `npm run budgets:check` | `f636f11` | PASS (99 metrics) |
| Full unit suite, other browser specs, Windows and Firefox | `gh workflow run verify.yml --ref editor/e2a-roster-path` | final head | see the pull request |

What the tests show:

- **Round trip.** The staged pack's players (less provenance), teams, grounds and rules equal the edit set's effective world; no rating falls back to a prior; the pack rebuilds byte for byte from its own source text and re-validates after a JSON round trip; the same set always gives the same bytes. A created player takes the place of the player it replaced.
- **Invalid edits refused.** A tampered seal and a resealed out-of-mode value are refused before conversion. The existing roster validation refuses a converted world with no keeper in a squad, a rating above 100, a player in two squads, or a name with surrounding spaces, and a pack changed after staging fails `validateStagedRosterPack`.
- **Today's paths unchanged.** An empty set stages `ORIGINAL`; a names-only set's world copy is byte-identical to the E2a copy; full seeded T20 exhibitions from an empty set and from a names-only set give the same events (canonical JSON), last event hash and result as an exhibition with no set.
- **Edited abilities reach the engine.** A T20 exhibition from an Unrestricted set that makes three batters perfect is an `LC_T20_ROSTER_SETUP_V3` match on calibrated-t20-03; the engine's frozen set-up holds the edited ratings (not the shipped ones); its world hash differs from the unedited roster's; with the same seed and selections the full match ends on a different event hash; and it replays to the same end. One-day and red-ball exhibitions take the same pack and hold the edited ratings.
- **Browser (Chromium).** Edit a rating and a name, save, choose the set on the exhibition screen, see the roster engine named, start a T20 exhibition, and export it: the archive is `LC_ARCHIVE_V7_ROSTER_GAMEPLAY_MODEL` on calibrated-t20-03, and its roster pack holds the edited rating and name with the player marked user supplied.

## Bundle budgets (owner approval needed)

Raised to the measured size rounded up to the next 100, in a commit that touches only `docs/BUNDLE_BUDGETS.json`; `--update` was not used. Measured on `3e8cce0` against `6fb17fb`:

| Metric | Before (6fb17fb) | Measured | Old budget | New budget |
| --- | --- | --- | --- | --- |
| `assets/EditSetPicker.js` raw | 2652 | 3369 | 2700 | 3400 |
| `assets/EditSetPicker.js` gzip | 1317 | 1594 | 1400 | 1600 |
| `total:script` gzip | 593631 | 593961 | 593700 | 594000 |

The main chunk grew 117 bytes raw and 57 gzip, within its budget. No file or precache count changed. The picker grows because it now carries the converter and its roster message.

## Owner questions

1. **Wording on the exhibition screen.** "Use player edits" now stages an ability-edited set as a roster at once, and "Use its names only" stays beside it. The other choice is to make the player pick between two buttons ("Play its edits" and "Use its names only") before anything is staged. Recommendation: keep it as built.
2. **Every player is marked user supplied, not only the edited ones.** The roster import stamps every player of a roster; marking only edited players would need a change to the roster format, which item 182 rules out. Recommendation: accept, as for imported rosters.
3. **Bundle sizes**: approve the three raised budgets above.
4. While a converted set is staged, the pencil beside each player is hidden, as it is for any imported roster. Recommendation: keep it; the player can choose "Use original roster" and edit again.
