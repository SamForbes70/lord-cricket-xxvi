# Plan step 5, stage 5A: the replay viewer on the three-tier Results screen

Branch `step5/replay-viewer`, from `main` at `323bfbd`. Input: the owner's item 41 (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, ninth answer, 12 December): "The three-tier Results screen opens the eight-team replay viewer for kept matches. It is built in stage 5 and needs no new persisted data." Stage 4B deviation 3 and stage 4C deviation 9 recorded that there was no viewer yet.

**Headline.** On the three-tier Results screen every kept match has a "View replay" button. It opens the match in a read-only replay viewer, replayed from the save by the eight-team career's own checked replay, with the eight-team delivery inspector for "Why?" on each ball. "Back to Results" returns to the Results screen with the focus on the button used. A match whose ball-by-ball was not kept says "Not kept" in the Replay column, beside the existing "Ball-by-ball not kept for this match". Nothing persisted, simulated or pinned changed, and no eight-team source file or built asset changed in content.

## What was built

| Area | Files |
| --- | --- |
| Worker | `apps/web/src/tiered/tiered-runtime.ts`: `replay(fixtureId)` reads a kept tier match of the current season. It loads the archive row with `TieredWorldRepository.loadMatchEventArchive` (which checks the row hash, the archive hash and event chain, the model and the binding to the completion), loads the roster pack the archive names, and replays it with `replayCompletedLifecycleMatchEventArchive`, the function the eight-team career's viewer uses for lifecycle archives V3. No lease is taken and nothing is written. `tiered-career.worker.ts`: a new `REPLAY` request. |
| View data | `apps/web/src/tiered/tiered-views.ts`: `replayView`, the replay as plain text for the page (title, result, who played it, the replay's event count and final event hash, and each innings ball by ball: ball, striker, bowler, runs, wicket), with the players' names and the verified session for the inspector. |
| Page | `apps/web/src/tiered/TieredCareerApp.tsx`: a Replay column on Results, the viewer page and the inspector. The inspector is the eight-team `DeliveryInspector` with `inspectDelivery`, both already in `main.js`, so the page imports them from there. |
| Budget room | To stay inside the `TieredCareerApp.js` gzip budget, the screens' fixed prose moves into the worker and comes with the view (`TIERED_WORDS` in `tiered-runtime.ts`, and a `note` per international window in `tiered-views.ts`), as stage 4C did with the match settings. The words on screen are unchanged. |
| Tests | `tests/ui/tiered-career-stage5a-replay.spec.ts` (new, Chromium and Firefox). `tests/ui/tiered-career-stage4c.spec.ts`: a user-played match opens in the viewer, before and after the export and import (6 lines). |
| Report | This file. |

No unit test was added (see deviation 6), so `scripts/ci-unit-weights.json` is unchanged.

### How it works

1. **Results.** The table gains a Replay column between Result and Ball-by-ball. A kept match has a "View replay" button whose accessible name includes the round and the result, so the four matches of a round are told apart. A match not kept says "Not kept", and its Ball-by-ball cell still says "Ball-by-ball not kept for this match". Only the user's tier is kept (the stage 3C keep rule), so the other tiers offer no replay.
2. **Opening.** The page asks the worker to replay the match. The worker reads and checks the archive and pack from the save and replays every event. If the replayed scorecard or final event does not match what the save recorded, the replay throws and the page shows the message; it never shows an unchecked match.
3. **The viewer.** A heading ("Match replay: round 1, Club A v Club B"), the date and result, "You played this match." or "The computer played this match.", the replay's event and delivery counts with the final event hash and "Viewing it changes nothing in the career.", then one table per innings, captioned with the innings score. Each ball has a "Why?" button.
4. **Why?** The eight-team inspector dialog opens first, then the ball is worked out from the verified session, as in the eight-team viewer. Closing it returns the focus to the "Why?" button.
5. **Back.** "Back to Results" returns to Results with the focus on the "View replay" button that opened the viewer. Any navigation button also leaves the viewer.

### What the eight-team viewer has that this one does not

- **Innings buttons.** The eight-team viewer shows one innings at a time behind two buttons. This one shows both innings as two captioned tables, which needs less page code.
- **Player of the Match panel.** It reads the eight-team career's awards ledger, which the three-tier career does not have.
- **Post-match analysis.** `ArchivedPostMatchAnalysisPanel` lives in the `CareerApp.js` chunk (about 307 KB raw). Importing it would load that chunk. Not built.
- **Event sequence column and archive version line.** Left out to save page bytes; the event count and final event hash are shown.

## Eight-team career unchanged

- **Source.** `git diff origin/main --stat` lists no eight-team file. The changed files are the four in `apps/web/src/tiered/`, the new spec, the 4C spec and this report.
- **Built files.** `main` (`323bfbd`) and this branch were built with `npm run build` and every file in `apps/web/dist` compared with hashed file names normalised in names and contents. Identical: `main.js`, `CareerApp.js`, `CareerApp.css`, `RosterCareerApp.js`, `RainApp.js`, `managed-match.js`, `reviews.js`, `engineering.js`, `main.css`, the match, rain and tournament workers, both HTML files, the world data, the fonts and the image. Different: `TieredCareerApp.js` and `tiered-career.worker.js` (the tiered files), and `offline-manifest.json` and `sw.js`, which list the hashed file names and a cache name made from them. The raw bytes of `main.js` are the same length; its gzip size moves by 5 bytes because it names the tiered chunk by its new hashed file name.
- **Browser.** The eight-team specs listed under "Checks" pass unchanged in Chromium and Firefox.

## Bundle budgets

`npm run build` then `node scripts/bundle-budgets.mjs` (without `--update`): **PASS, exit 0, 77 metrics.** `docs/BUNDLE_BUDGETS.json` is unchanged.

| File | Raw before | Raw after | Raw budget | Gzip before | Gzip after | Gzip budget |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `assets/TieredCareerApp.js` | 31,049 | 31,682 | 32,000 | 7,985 | 7,989 | 8,000 |
| `assets/tiered-career.worker.js` | 515,682 | 520,883 | 540,000 | 152,519 | 154,397 | 160,000 |
| `assets/main.js` | 1,355,010 | 1,355,010 | 1,440,000 | 329,475 | 329,480 | 350,000 |

"Before" is `main` at `323bfbd`, built in the same container. `TieredCareerApp.js` is 11 bytes under its gzip limit. No new chunk was added: the script file count stays at 9 of 9, and a new chunk would also need its own budget.

How it fits: a first version computed the inspector in the worker. That put the worker at 542,077 raw and 161,514 gzip, over both budgets, because the inspector code was copied into it. The inspector now runs on the page from `main.js`, where it already is. The viewer alone put the page chunk at 8,438 gzip; moving the screens' fixed prose into the worker brought it to 7,989.

## Checks

Commands run in `/home/user/lcxxvi-replay`, Linux container, Node 22. Code revision `f219fe5` (the code commit); the next commit adds only this report. Exit codes were checked for each.

| Check | Command | Result |
| --- | --- | --- |
| Type build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS, exit 0 (on `323bfbd` and on this branch) |
| Typecheck, tools and tests | `npm run typecheck` | PASS, exit 0 |
| Lint and boundaries | `npm run lint` | PASS, exit 0 |
| Schemas | `npm run schemas:check` | PASS, 557 schemas |
| Web build | `npm run build` | PASS, exit 0 |
| Bundle budgets | `node scripts/bundle-budgets.mjs` | PASS, 77 metrics |
| Built files against `main` | build both, compare `apps/web/dist` with hashed names normalised | PASS: only the tiered files, the offline manifest and `sw.js` differ |
| New spec | `npx playwright test -c playwright.ui.config.ts tests/ui/tiered-career-stage5a-replay.spec.ts` | PASS in Chromium (16.6 s) and Firefox (26.6 s) |
| 4C spec with the replay check | `npx playwright test -c playwright.ui.config.ts tests/ui/tiered-career-stage4c.spec.ts` | PASS in Chromium (1.7 min) and Firefox (2.6 min) |
| Tiered and eight-team specs | `npx playwright test -c playwright.ui.config.ts` with `tiered-career-stage4a`, `tiered-career-stage4b`, `career-copy`, `accessibility-release-audit`, `first-load-budget`, `offline-assets`, `display-text-scan`, `clubhouse-navigation`, `persistent-world-stage2`, `roster-career`, `squad-economy-stage4`, `managed-recovery` and `match-navigation` | PASS, 62 of 62 (31 in each browser), none skipped or flaky, 45.9 minutes |
| Tiered screens unit test | `npx vitest run tests/unit/tiered-screens.test.ts` | PASS, 6 of 6, 117 s |
| Full unit suite | `npx vitest run` | NOT RUN locally; left to `pass07a` in `verify.yml` |
| Hosted `pr-gate` and `verify.yml` | on the final head | see the pull request |

No browser test is skipped or quarantined.

## Deviations

1. **The viewer is a page of the three-tier screen, not the eight-team component.** The eight-team viewer is written inline in `CareerApp.tsx` against the eight-team career service (its archive rows, awards ledger and player pages). Moving it out would change `CareerApp.js`. The three-tier viewer reuses the eight-team parts that do the work: the checked replay function, the delivery inspector dialog and `inspectDelivery`, the archive validation, and the same table classes. No eight-team file changed.
2. **Both innings at once.** Two captioned tables instead of the eight-team innings buttons (see above).
3. **No Player of the Match or post-match analysis panel** (see above).
4. **Current season only.** The Results screen lists the current season's matches, as before; finished seasons have no Results list, so their kept matches are not offered here.
5. **Internationals not included.** Kept internationals (archive `LC_COMPLETED_CAREER_MATCH_EVENT_ARCHIVE_V4_INTERNATIONAL`) are on the Internationals screen and still say "Kept in this save" with no viewer. Item 41 names the Results screen. See owner question 2.
6. **No unit test.** A meaningful unit test needs a played tier match, which takes far longer than a few seconds, and the `pass07a` unit gate is close to its limit. The replay is covered in both browsers, for a computer-played match, a user-played match, and a user-played match after export and import.
7. **Fixed prose moved to the worker.** Nine sentences on the Tables, Results, Internationals, Contracts, Home and History screens, and each international window's line, now come from the worker with the view. The words shown are the same, except the Results note, which gains "A kept match of your tier can be opened in the replay viewer."
8. **The replayed session crosses from the worker to the page** (structured clone, about one match's events), so the inspector runs on the page as in the eight-team career.

## Owner questions

1. **Budget headroom.** `TieredCareerApp.js` is 11 bytes under its 8,000-byte gzip budget. The next change to the three-tier screens will need more text moved to the worker, a split of the screens into a second lazy chunk (which needs a new budget entry and one more script file), or a small raise. Which do you prefer? (Recommended: a raise to 9,000 gzip and 35,000 raw when the next screen change needs it.)
2. **Internationals in the viewer.** Should kept internationals also open in the viewer? It needs the international archive's replay (a different archive version) and no new persisted data. (Recommended: yes, with the next three-tier screen work.)
