# Stage 10C: the world editor, for exhibitions

Build note, 24 December 2026. Branch `step10/world-editor-exhibitions` from `main` at `cf3dae8`. Scope: [format page](STAGE10A_WORLD_EDIT_FORMAT.md) sections 1 and 2, the 10C row of the [options page](STEP10_WORLD_PACK_EDITOR_OPTIONS.md), owner items 175, 182, 190 to 197, 211 and 224 to 226.

## What already existed

- **Player Editor E2b** built the format `LC_WORLD_EDIT_SET_V1` and its schemas, the seal, `applyWorldEditSet`, the refusals R1 to R17 with their warnings (`checkWorldEditSet`, `verifyWorldEditSet`), and new three-tier careers from a wrapped player edit set.
- **Items 182 and 193** built the path from an edit set to an imported roster.
- **Stage 10B** built the strength and age report.

This stage uses all of it unchanged. No contract, schema, match engine, model, world or pin changes.

## What was built

- **World editor** (`#world-editor`, a card on the title screen, its own lazy chunk). Over the 8-club or the 24-club world: club name and two colours, home ground name, four pitch values, the three modes, undo and redo, restore a club or ground, save, cancel and delete. Problems are listed in words with the club or ground named.
- **Same-nation tier swaps** (24-club world), one choice a nation. The page says "Swaps do nothing yet".
- **Player edits** made in the Player Editor can be added to a world. The set is carried byte for byte; the world keeps its own copy.
- **The strength and age report** of the edited world, swaps included (item 211: no warning at a career's start).
- **"Use world edits"** on the exhibition set-up, loaded only when a world has been saved.
- **Authoring functions** (`packages/simulation/src/world-edit-authoring.ts`) and the roster conversion (`world-edit-roster.ts`), all pure.
- **Storage** as section 1.11 of the format page says: `settings` rows under `world-edit-set:v1:` with five backups a set. The database stays at version 1. The player set store's code is now shared by both kinds of set. "Back up all saves" copies every settings row, so worlds should be in it [Inference: from the code; not tested with a saved world].

## What a saved world becomes in an exhibition

| World | Change | Plays as |
| --- | --- | --- |
| 8 clubs | Nothing a match uses | The original world |
| 8 clubs | Names and colours only | The existing world copy, on the usual match engine |
| 8 clubs | Any pitch value, or player edits beyond names | An imported roster |
| 24 clubs | Anything, or nothing | An imported roster |

An imported roster marks every player as user supplied and plays T20 on the roster calibration, as items 182 and 193 decided.

## Choices to know about

- **Exhibitions leave the tier swaps out.** Section 1.12 of the format page converts the world after its swaps; the options page says a swap is "used only in careers". This build follows the second. Swapping only exchanges ids in an exhibition, but the crest's shape comes from the club's id, so a swap would have been visible. A unit test checks that a swap leaves the roster unchanged. See Q1.
- **Bounce variability and moisture** are in the approved format, so they can be edited, but no match engine reads them. The page says so.
- **Pitch values** are shown out of 100, as the pitch panel shows them, and stored in basis points.
- **The set's log** joins changes to one field within 30 seconds, so typing a name is one entry. The oldest entries go first at 2,000 entries or 2,000,000 bytes.
- **Not offered yet:** a nation for a created player (they take the replaced player's), and the budget warning W6. Career wording (W5, W7) is not shown, because no career can start from a world set until stage 10D.

## Checks

Local, Linux, on the code of this branch's build commit.

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc -b`, `npm run typecheck` | PASS |
| Lint and boundaries | `npm run lint` | PASS |
| Schemas unchanged | `npm run schemas:check` | PASS |
| New unit tests (about 3 s) | `npx vitest run tests/unit/world-editor.test.ts` | PASS (10) |
| Affected unit tests | `npx vitest run` on `balance-report`, `player-edit-set`, `player-edit-roster`, `player-edit-exhibition`, `route-focus-cp13`, `world-edit-set`, `contracts`, `scoring-fixtures` | PASS (279) |
| Browser, Chromium | `npx playwright test <spec> --config playwright.ui.config.ts --project=chromium` on `player-editor-roster-path` (holds the new test), `player-editor-e2a`, `balance-report`, `edited-world`, `roster-import`, `accessibility-release-audit`, `offline-assets`, `player-editor-e2b-careers`, `save-safety`, `title-new-match-cp12b`, `title-front-door-cp12`, `title-guided` | PASS; the last two failed first, until their count of title cards went from 6 to 7 |
| Browser, Firefox | same, on `player-editor-roster-path`, `player-editor-e2a`, `balance-report`, `edited-world`, `title-front-door-cp12`, `title-guided` | PASS |
| Build | `npm run build` | PASS |
| Budgets | `npm run budgets:check` | FAIL (21 problems, below); needs the owner's approval |
| Full suite | `verify.yml` | See the pull request |
| Screen reader | Owner only | NOT RUN |

## Bundle budgets

`docs/BUNDLE_BUDGETS.json` is not changed. Proposed limits are the measured size rounded up to the next 100 (file counts as measured). Pull request 370 changes the totals too, so they need measuring again after it merges.

| Metric | Limit | Measured | Proposed |
| --- | --- | --- | --- |
| `assets/EditSetPicker.js` raw | 3,400 | 4,555 | 4,600 |
| `assets/EditSetPicker.js` gzip | 1,600 | 2,054 | 2,100 |
| `assets/WorldEditorApp.js` raw | none (new file) | 19,288 | 19,300 |
| `assets/WorldEditorApp.js` gzip | none (new file) | 7,120 | 7,200 |
| `assets/WorldSetPicker.js` raw | none (new file) | 2,718 | 2,800 |
| `assets/WorldSetPicker.js` gzip | none (new file) | 1,384 | 1,400 |
| `assets/index.js` raw | 4,800 | 5,086 | 5,100 |
| `assets/index.js` gzip | 2,000 | 2,098 | 2,100 |
| `assets/player-editor.js` raw | 3,900 | 4,170 | 4,200 |
| `assets/player-editor.js` gzip | 1,500 | 1,629 | 1,700 |
| `assets/tiered-base.js` raw | 62,600 | 63,392 | 63,400 |
| `assets/tiered-base.js` gzip | 19,900 | 20,251 | 20,300 |
| `offline-manifest.json` raw | 2,500 | 2,558 | 2,600 |
| `sw.js` raw | 4,500 | 4,518 | 4,600 |
| `total:script` raw | 2,402,600 | 2,427,772 | 2,427,800 |
| `total:script` gzip | 647,300 | 657,201 | 657,300 |
| `total:script` files | 25 | 27 | 27 |
| `total:other` raw | 1,084,300 | 1,084,368 | 1,084,400 |
| `total:precache` raw | 7,540,000 | 7,549,724 | 7,549,800 |
| `total:precache` gzip | 2,100,000 | 2,100,348 | 2,100,400 |
| `total:precache` files | 52 | 54 | 54 |

## Owner questions

**Q1. Should a tier swap reach exhibitions?**
- (a) No: exhibitions leave swaps out, as built. **(Recommended)** It matches "used only in careers", and exhibitions have no tiers.
- (b) Yes: convert the world after its swaps, as section 1.12 of the format page reads. Trade-off: it changes only which id a club has, so its place in the club list and its crest's shape change for no benefit.

**Q2. Approve the proposed bundle limits above, for this pull request only?**
- (a) Yes, set at the sizes measured after merging `main`. **(Recommended)** About 9.9 KB more compressed script in total, loaded only by the editors and the exhibition picker.
- (b) No: say what to cut.
