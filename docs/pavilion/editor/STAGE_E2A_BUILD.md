# Player Editor stage E2a: build note

Stage E2a adds the Player Editor for exhibitions: Name Correction, Realism and Unrestricted edit sets, stored as overrides beside the untouched shipped world. Careers, development rules, import and export are not touched (E2b and E3).

Branch `editor/e2a`, based on `main` at `7758177`; merged as pull request #331 (`4dc34a6`, 19 December 2026). First commits:

- `38fb0b3` contract, edit logic, store and unit tests
- `046aad8` editor screen, exhibition picker, pencil links, Playwright spec
- `331d947` first bundle budgets (only `docs/BUNDLE_BUDGETS.json`), later replaced; see below
- this note

## What was built

- **Contract `LC_PLAYER_EDIT_SET_V1`** (`packages/contracts/src/player-edit-set.ts`): a sealed edit set (Zod schema plus generated AJV 2020-12 JSON Schemas `PlayerEditModeSchema`, `PlayerEditSetV1CoreSchema`, `PlayerEditSetV1Schema`). It holds the base world pack and its canonical SHA-256, the mode, per-player overrides, created players, stored identity text (first name, surname, nickname, height, weight, shirt number), a reserved 8B traits field, and an edit history. The seal is `sha256(canonicalJson(core))`. No existing persisted format was widened.
- **Edit logic** (`packages/simulation/src/player-edit-set.ts`): apply (pure, code-point id order), check with per-mode rules, set and restore fields, restore one player or everything, clone a player into a squad (replacing a chosen squad player), never-reused created ids `ed-` plus 12 hex of `hash(["LC_PLAYER_EDIT_ID_V1", editSetId, ordinal])`, derived numbers (role rating and the selection batting and bowling sums), and the proportional Unrestricted slider.
- **Rules.** Realism: ratings 10 to 95 (owner choice), format spread at most 37, T20 total at most 810, keeper T20 keeping at least 55, ages 17 to 39, shot sectors 200 to 1000, squad rules from the world validator. A rating above 86 (the shipped ceiling) gives a warning, not an error. Unrestricted: 0 to 100, sectors 0 to 1000, hand variety only warns, and the set is marked Unrestricted everywhere it is shown. Name Correction: identity only.
- **Store** (`packages/persistence/src/player-edit-sets.ts`): IndexedDB, with five backups kept per set and damaged rows listed separately rather than dropped.
- **Editor screen** (`apps/web/src/editor/`, lazy chunk, route `#player-editor`): reachable from the main menu (sixth mode) and from a pencil icon beside each player in the exhibition squad list. Searchable list with team, role and age filters and an "Edited only" filter; tabs for identity, batting, bowling, fielding, and roles and style; number inputs with sliders for the 14 ratings in each format; help text; a radar chart of original against edited; both derived numbers shown read-only and labelled; a changes table of original against edited with per-field restore; modified markers; undo and redo; save, cancel, reset all players, delete set; the active mode is always shown in a banner. Checked at phone width (390 px, no horizontal scroll).
- **Exhibition picker** (`EditSetPicker.tsx`, lazy): choose a saved edit set on the exhibition screen. An empty set plays the original world. A set that changes names only plays through the existing `LC_NEW_GAME_WORLD_COPY_V1` path. A set with ability edits is held back (see open question 1) and offers "Use its names only".

## Deviations from the E1 design

1. Ability edits do not reach exhibition matches in E2a. See open question 1.
2. Edit sets live as rows in the existing `settings` object store (keys `player-edit-set:v1:<id>` and `player-edit-set-backup:v1:<id>:<sha>`), following the `binding.ts` precedent, instead of a new object store. The database version stays at 1, so no upgrade path is needed. [Inference] This is lower risk than a version bump; the design asked for a new store.
3. Added `createdOrdinal` and `created[].ordinal` to the contract so created ids are never reused after a delete.
4. No `LC_NEW_GAME_WORLD_COPY_V2` contract was added (it would not make edits affect matches; see open question 1).
5. The Realism age check uses reference year 2027 and applies only to edited birth dates, because the shipped world includes a player born in 1987 (40 in 2027). [Inference] Birth date is in the core but not exposed in the E2a screen.
6. Transfers (`teamId` override) work in the core and tests but have no control in the screen yet.
7. The 8B traits field is reserved and refused for the eight-team base world.

## Checks

All run on this machine in `/home/user/lcxxvi-e2a`. Revision is the commit the working tree matched, or the working tree on top of it where stated.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check (baseline) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `7758177` | PASS (exit 0) |
| Type check | same | `046aad8` | PASS (exit 0) |
| Lint and boundaries | `npm run lint` | `046aad8` tree | PASS (exit 0, "All seven package dependency and ambient API boundaries passed") |
| Schemas | `npm run schemas` | `38fb0b3` tree | PASS (664 generated; pins updated 661 to 664 and 468 to 471 with comments) |
| Edit set unit tests | `npx vitest run tests/unit/player-edit-set.test.ts --maxWorkers=1` | `046aad8` | PASS (109) |
| Exhibition determinism | `npx vitest run tests/unit/player-edit-exhibition.test.ts --maxWorkers=1` | `046aad8` | PASS (3): an empty set gives the original world and an identical seeded match; a names-only set gives the same last event hash and result |
| Contract pins | `npx vitest run tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts --maxWorkers=1` | `38fb0b3` tree | PASS (114) |
| Browser spec | `npx playwright test tests/ui/player-editor-e2a.spec.ts --config playwright.ui.config.ts --project=chromium --reporter=list` | `046aad8` tree | PASS (1) after three earlier failing runs fixed in the same tree (argument order, a Realism spread refusal in the spec, phone-width table overflow) |
| Build | `npm run build` | `046aad8` | PASS (exit 0) |
| Budgets | `npm run budgets:check` | `046aad8` | FAIL (18 problems) |
| Budgets after the first raise (since replaced) | `npm run budgets:check` | `331d947` | PASS (99 metrics) |
| Full unit suite, other browser specs, soak | | | NOT RUN locally (machine shared with a soak); left to CI `verify.yml` |

## Bundle budgets

Current limits, read from [BUNDLE_BUDGETS.json](../../BUNDLE_BUDGETS.json) on `main` at `10896e9` (22 December 2026). They replace the figures first written here, which were about ten per cent above the first build's sizes and were not used: the owner approved measured sizes rounded up to the next 100 (item 183), then raises per merge (item 201). "First build" is the size measured on `046aad8`. The shared entries also carry later stages (8B, 8C, 9A, 11A and the roster path), so their limits are not E2a's size alone.

| Metric | First build | Limit on `main` |
| --- | --- | --- |
| `assets/PlayerEditorApp.js` raw / gzip | 24328 / 7913 | 24400 / 8000 |
| `assets/EditSetPicker.js` raw / gzip | 2652 / 1317 | 3400 / 1600 |
| `assets/player-editor.js` raw / gzip | 3877 / 1458 | 3900 / 1500 |
| `assets/player-editor.css` raw / gzip | 7005 / 1537 | 7100 / 1600 |
| `assets/tiered-career.worker.js` raw / gzip | 601225 / 181091 | 640900 / 194100 |
| `offline-manifest.json` raw / gzip | 2161 / 815 | 2300 / 900 |
| `sw.js` raw / gzip | 4171 / 1715 | 4300 / 1800 |
| `total:script` gzip | 593631 | 612500 |
| `total:script` files | 18 | 21 |
| `total:other` gzip | 85039 | 85100 |
| `total:precache` files | 44 | 47 |

The tiered career worker grew in E2a because the contracts index it imports carries the edit set schema (the built worker contained `LC_PLAYER_EDIT_SET_V1`). The main chunk stayed within budget.

## Open questions for the owner

1. **How should ability edits reach exhibition matches?** Answered by owner item 182 (option A); built in [the roster path note](STAGE_E2A_ROSTER_PATH.md). Exhibitions with the world's clubs simulate from the pinned world file; `LC_NEW_GAME_WORLD_COPY_V1` only changes names and colours on screen, and a V2 copy would not change that. Options: (A) convert the edited world to the existing roster import format, so no new format is needed, but T20 then uses the roster calibration and the players are marked user supplied; (B) a V2 world copy plus new match setup versions for each format and save and archive handling. E2a holds ability edits back until this is decided.
2. Accept edit sets as rows in the existing `settings` store rather than a new object store?
3. Accept reference year 2027 for the Realism age check, applied to edited birth dates only?
4. The career name layer (`LC_PLAYER_NAME_LAYER_V1`) is left to E2b.
