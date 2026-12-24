# Remembering your batting order in the career save: stage 2

Branch `step5/tier-saved-order`, built on stage 1 ([TIER_BATTING_ORDER_STAGE1.md](TIER_BATTING_ORDER_STAGE1.md), pull request 370). Design: [TIER_SAVED_ORDER_DESIGN.md](TIER_SAVED_ORDER_DESIGN.md). Built to the owner's answers of 24 December 2026 (items 235 to 239), all as the design recommends.

## What the player gets

- When a match they played is over, or is rained off, the career remembers the order, the keeper and the stand-in captain they used. There is no save button.
- The next match starts with them. The computer still ticks who plays. A line under **Set batting order**, shown with the list closed too, says the order is filled in and names each newcomer and where they bat, a change of keeper, and who leads when the club captain is not picked.
- The club captain leads whenever they are picked. A stand-in is remembered only for the matches the club captain misses.
- **Pick for me** and the ticks refill the list from the remembered order. **Use the suggested order** goes back to the computer's; playing the match with it forgets the remembered order, and the page says so.
- A remembered order counts as set, so both openers go in on their own while routine picks are on. A chase tight from the first ball still asks (item 241).
- A V20 career is offered "Remember my batting order" at a season opening, one way. V18 and V19 careers add wash-outs first. Until then an order lasts one match, as in stage 1.

## Formats

| New | Contents |
|---|---|
| `LC_TIERED_USER_ORDER_V1` | `battingOrder` (1 to 22 ids, or null), `keeperId`, `standInCaptainId` |
| World state V21 and its match-day save | V20's fields and `userOrder`, the order or null |
| Stored opening V12 | A V21 opening as stored |
| Export V22 | Export V21's layout for a V21 save |

That is 8 new schema files (755 in all). No earlier schema file changed. The match-day save's order is the current one; the opening's is the order at the start of the season. Every save, load and import checks that no id repeats, that every id is in the managed club's squad, that the keeper is a specialist and that there is a managed club.

## How it works

- `packages/simulation/src/tiered-user-order.ts` holds the fill, update and rollover rules of the design's section 5 as pure functions.
- The match-day step updates the order from the finished match. For a wash-out it takes the eleven and order that "Play match" was pressed with, only when the fixture is washed out and after the checks a dry day makes. The view gains no weather field.
- A day left to the computer, a press answer, a scouting order and a recovered copy carry the order unchanged. The close drops players who have left the club.
- The view brings the order for the computer's pick, so the page asks the worker only when the ticks change. Asking each time read the whole save again, which showed as a higher memory peak just after a long import.
- No engine, generator, probability or other-club selection changed. No match, season result or season record reads or holds the order.

## "Is this V20?" replaced

Each of these asked for V20 by name and now covers V21, through `tieredSaveHasWashouts`, `hasUserOrder` or a named helper:

| File | Places |
|---|---|
| `tiered-world-state.ts` | `hasWashouts` (weather draws, forecasts, record V3, press, traits, morale, targets, edit sets), `createNewTieredWorldState`, `isTieredMatchDayState`, `sealTieredOpeningState`, `sealPressMatchDay`, `sealMatchDayFromCursor`, `besideOpening` |
| `tiered-world.ts` | `validateTieredWorldState` (with the archive count allowance for wash-outs), `validateRenewalBindings`, `validateMoraleBindings`, `isMatchDayVersion`, `storedAsV10`, `tieredRecordRowsOf`, `validateTieredMatchDayState`, the stored opening's write, read and load |
| `tiered-portable.ts` | The export format choice, the V10 guard, the world edit set in two export paths and the import (`carriesEditSet`), the wash-out check demanded and used (`holdsWashouts`) |
| `tiered-runtime.ts` | `create`, `setTargets`, `nameCaptain` |

## Bundle size

Measured with `npm run build && npm run budgets:check`. `docs/BUNDLE_BUDGETS.json` is not changed here: the limits are the owner's.

| Metric | Measured | Limit | Proposed |
|---|---:|---:|---:|
| `assets/TieredBattingOrder.js` raw | 3,680 | 3,300 | 3,700 |
| `assets/TieredBattingOrder.js` gzip | 1,570 | 1,500 | 1,600 |
| `assets/TieredCareerApp.js` raw | 58,230 | 58,000 | 58,300 |
| `assets/TieredPress.js` raw | 7,214 | 6,800 | 7,300 |
| `assets/TieredPress.js` gzip | 2,779 | 2,700 | 2,800 |
| `assets/tiered-base.js` raw | 63,429 | 62,600 | 63,500 |
| `assets/tiered-base.js` gzip | 19,978 | 19,900 | 20,000 |
| `assets/tiered-career.worker.js` raw | 695,932 | 688,900 | 696,000 |
| `assets/tiered-career.worker.js` gzip | 210,095 | 208,100 | 210,100 |
| `total:script` raw | 2,410,266 | 2,408,100 | 2,410,300 |
| `total:script` gzip | 650,025 | 649,600 | 650,100 |
| `total:precache` raw | 7,540,023 | 7,540,000 | 7,540,100 |

## Checks

Run in a shared Linux container on this branch's working tree before its first commit. Hosted runs are on the pull request.

| Check | Result |
|---|---|
| `npx tsc -b`, `npm run typecheck`, `npm run lint`, `npm run schemas:check` | PASS |
| `npx vitest run tests/unit/tiered-user-order.test.ts tests/unit/tiered-saved-order.test.ts` | PASS, 29 tests: the section 5 cases; the V20 twin's days, one with a wash-out; result, export, import, recovery, press answer and scouting order; refusals wet and dry; the upgrade |
| `npx vitest run tests/unit/stage9b-washouts.test.ts` | PASS: a whole season through the page's runtime with an order remembered in the rain, its close, export V22 and import |
| `npx vitest run` on the user match, edit set, both recovery, close-leak, name layer, saves, screens, contracts, scoring fixture, save bundle and routine pick files | PASS after one fix: the pinned setup hash caught a field added to the match setup, which was taken out again |
| `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage4c.spec.ts`, Chromium and Firefox | PASS. Firefox ran before the last small change to how the page gets the first order |
| `npx playwright test --config playwright.ui.config.ts tests/ui/stage9b-washouts.spec.ts --project=chromium` | PASS, 4 tests |
| `node --import tsx scripts/step5/tiered-saved-order-check.ts --seasons 3` | PASS: 60 match days and 3 closes equal, 31 wash-outs, 4 of them the club's own |
| 21-season import in Chromium, 768 MiB limit (`tiered-saved-order-check.ts --upgrade`, then `tiered-proof-browser-import.ts`) | PASS: 674 and 618 MiB on the final build (715, 662 and 667 before the change above). The same career as V20 took 579 and 572. The machine was shared and busy; why V21 is higher is not known |
| `npm run budgets:check` | FAIL, on the size limits in the table only |
| A real screen reader | NOT RUN (the owner's) |
