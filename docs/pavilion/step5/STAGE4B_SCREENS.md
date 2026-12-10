# Plan step 5, stage 4B: the three-tier career's screens

Branch `step5/interface-b`, from `main` at `61dd132`. Inputs: the design (`docs/design/MULTI_TIER_WORLD_AND_INTERNATIONALS.md`, sections 5, 6.4, 8.2, 10 and 13), the stage 4A report (`STAGE4A_PLAY_AND_SAVING.md`), the eight-team career screens, and the owner's decisions (`docs/decisions/OWNER_DECISIONS_2026-12-07.md`, now including the seventh answer, items 34 to 37).

**Headline.** The three-tier career now has eight screens: Home, Tables, Results, Internationals, Squad, Contracts, History and a player page. They only display data the save already holds. Nothing persisted, simulated or pinned changed. The user's club is still played automatically and the XI is still picked by the computer (stage 4C, item 34). The eight-team screens are unchanged: after a build, every eight-team file is byte for byte the same as `main` once hashed file names are normalised.

**Bundle budget: FAIL, owner decision needed.** `assets/TieredCareerApp.js` measures 29,127 bytes raw against its 6,900 budget, and 7,307 bytes gzip against 2,500. Every other metric passes. Per the brief, `docs/BUNDLE_BUDGETS.json` is not changed. See "Bundle budgets" and owner question 1.

## What was built

| Area | Files |
| --- | --- |
| View data, built in the worker | `apps/web/src/tiered/tiered-views.ts` (new). Read-only functions from a save to plain text and numbers: tier tables with movement places, results with keep status, the international calendar, squads and nations table, club players with duty, money, contracts, every club's budget, last champions, player profiles and history rows. |
| Runtime and worker | `apps/web/src/tiered/tiered-runtime.ts`: the view gains `tiers`, `results`, `internationals`, `players`, `money`, `contracts`, `clubBudgets` and `lastChampions`; new `player(playerId)` and `history()` read finished-season records on demand. `apps/web/src/tiered/tiered-career.worker.ts`: new `PLAYER` and `HISTORY` requests. The 4A fields are unchanged. |
| Screens | `apps/web/src/tiered/TieredCareerApp.tsx`: masthead, navigation and the eight screens. Still only on the lazy route `#tiered-career`, in the lazily loaded `TieredCareerApp.js` chunk. |
| Tests | `tests/ui/tiered-career-stage4b.spec.ts` (new, Chromium and Firefox); `tests/unit/tiered-screens.test.ts` (new, 6 tests, the finished-season screens on the pinned stage 3B season). |
| CI weights | `scripts/ci-unit-weights.json`: `tests/unit/tiered-screens.test.ts`, 152 s, measured locally. |
| Decisions | `docs/decisions/OWNER_DECISIONS_2026-12-07.md`, "Seventh answer, 10 December", items 34 to 37. |

Not changed: `ContractsScreen.tsx`, `HomeScreen.tsx` and every other eight-team file; every contract, persistence, simulation and data package; every schema, pin and hash; `docs/BUNDLE_BUDGETS.json`.

### The screens

1. **Tables.** All three tier tables, the user's tier first. Each has a caption naming its movement places ("Tier 2 table. Places 1 and 2 go up to tier 1. Places 7 and 8 go down to tier 3."), a Place column with the words "Promotion place", "Relegation place" or "Champions", and a coloured left edge on those rows. The user's club has a "Your club" badge and a highlighted row. At season end each tier's champion is marked. At a season opening the last season's three champions are shown.
2. **Internationals.** Both windows: when squads are named, which club rounds the players miss and the round they are back. Each window has a table of its 12 matches (four 3-match series), with the date, ground, result and ball-by-ball status, and a series score under it. Named squads are listed per nation and window in disclosure widgets, marking 13-player squads, short squads ("12 players (short squad)"), keeper and bowling cover, and the user's players. A nations table follows, marked "For display only".
3. **International duty.** "On international duty (Nation), back for round N" shows as a badge in the selection room (Home), the Squad screen and the player page. It uses the existing `badge` class.
4. **Player page.** Role, batting and bowling style, age, club, nationality and international caps. The club statistics table and the international statistics table are separate, each with "This season" and "Career" rows. Finished seasons' international statistics are read from their records when the page opens.
5. **Money.** Home shows the tier wage budget, committed wages, club cash and the wage top-up limit. Contracts shows the tier figure, the relegation cushion where there is one, cash added and cash charged where they apply, "Budget held at wages owed" where that rule applies, committed wages, dead cap, club cash, the top-up limit (25% of the tier figure, for example $625k in tier 1), the user's top-up setting, the title bonus and assisting fee amounts, every cash entry, the contracts and every club's budget. The tiered screen has no 2500 fallback: the budget is read from the save.
6. **Ball-by-ball.** Results and international matches say "Kept in this save" or "Ball-by-ball not kept for this match".
7. **History.** One row per finished season: year, tier, final position, movement ("Promoted to tier 1", "Relegated to tier 3" or "Stayed in tier 2") and the three champions. Records are loaded when the screen opens.

### Screens described in text (no screenshots committed)

The screens were captured locally in both browsers at 1366 px wide, after 6 match days with Aster Harbour in tier 1:

- **Home.** Dark masthead with a gold eyebrow line, "ASTER HARBOUR" and "Season 1 (2027) · Tier 1". A pill navigation row with Home highlighted. A season panel with the date, matches played and the gold "Play to the next match day" button. A "Next fixture" panel ("Round 6 on 2027-03-16: away to Northlight Ridge") with the last three results. A "Wage budget" panel with a large gold "$2,500k". The selection room lists 20 players: 5 have a rounded badge, for example "On international duty (Aldmoor), back for round 7". The tier 1 table has the user's row edged in gold and two "Relegation place" rows edged in red-orange.
- **Tables.** Three panels. Tier 2 has two blue-edged "Promotion place" rows and two red-orange-edged "Relegation place" rows. Tier 3 has promotion places only.
- **Internationals.** A window 1 table with four played matches. Three say "Kept in this save" and one says "Ball-by-ball not kept for this match". The series lines read like "Series 1: Aldmoor 1, Quellan 0, after 1 of 3". Eight closed squad summaries, one "Quellan, window 1: 12 players (short squad)". The nations table caption reads "4 of 24 internationals played".
- **Contracts.** "$835k available", a list of the money lines, a "Club cash $0k" panel with the $625k limit, the cash entries ("No cash entries yet") and the 20 contracts. An "Every club's budget" table shows 24 clubs: $2,500k in tier 1, $2,100k in tier 2 and $1,750k in tier 3.

## Accessibility checks done

- **Every screen, both browsers (`tests/ui/tiered-career-stage4b.spec.ts`).** No button, link, input or summary without an accessible name. Every table has a caption, and every column header has `scope="col"`.
- **Movement places.** The Place column carries words, so colour is not needed. The data attributes are checked against the words.
- **Keyboard.** The navigation is reached and used by keyboard, and the current screen has `aria-current="page"`. Opening a screen moves focus to its heading. A squad disclosure opens with Enter. A player page opens by keyboard, and Back returns focus to the link that opened it.
- **Headings.** One `h1` (the club), an `h2` per screen and an `h3` per panel.
- **Owner gate.** Not done, and not marked done: the owner's screen-reader walkthrough stays with the owner.

## Proof the eight-team screens are unchanged

- **No source change.** `git diff origin/main --stat` lists no file outside `apps/web/src/tiered/`, the new tests, the CI weights, the decisions record and this report.
- **Same built files.** `main` (`61dd132`) and this branch were built with `npm run build` and the `assets/` folders compared, with hashed file names normalised. The 27 eight-team files are identical, including `main.js`, `CareerApp.js`, `RosterCareerApp.js`, `RainApp.js` and `managed-match.js`. Only `TieredCareerApp.js` and `tiered-career.worker.js` differ.
- **Browser tests.** The eight-team specs below pass unchanged, including 4A's "the eight-team career starts as before and loads nothing of the three-tier world".

## Checks

Local, Linux container, at the branch head. Exit codes were checked for each.

| Check | Command | Result |
| --- | --- | --- |
| Type build | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | PASS |
| Typecheck | `npm run typecheck` | PASS |
| Lint | `npm run lint` | PASS |
| Schemas | `npm run schemas:check` | PASS |
| Build | `npm run build` | PASS |
| Bundle budgets | `node scripts/bundle-budgets.mjs` | **FAIL**: `TieredCareerApp.js` 29,127 raw against 6,900; 7,307 gzip against 2,500. The other metrics pass, with the worker at 499,831 raw against 540,000. |
| New unit test | `npx vitest run tests/unit/tiered-screens.test.ts` | PASS, 6 of 6, 149 to 152 s |
| Browser specs | `npx playwright test -c playwright.ui.config.ts` with the 4B and 4A tiered specs and the eight-team specs career-copy, accessibility-release-audit, first-load-budget, offline-assets, squad-economy-stage4, persistent-world-stage2, roster-career, clubhouse-navigation and display-text-scan | PASS, 36 of 36 (18 in each browser), none skipped, 22.1 minutes. 4B took 1.8 minutes in Firefox. |
| Full unit suite | `npx vitest run` | NOT RUN locally (the tiered files alone take about 15 minutes); left to pr-gate |
| `npm run t20:inventory` | | NOT RUN: it already fails on `main` with 10 drifted schema files; nothing added to it |

Hosted runs are listed in the pull request.

## Deviations

1. The tiered money wording lives in the tiered screen. `ContractsScreen.tsx` and `HomeScreen.tsx` are eight-team files and were not touched. The 2500 fallback is removed for tiered careers because the tiered screen reads the budget from the save, with no fallback.
2. No new CSS file, because a new file would need a new budget. The screens use existing classes from `main.css` and a few inline styles built from the design tokens.
3. Results show all three tiers, chosen with buttons. A kept match says "Kept in this save". There is no replay viewer for tiered matches yet.
4. Duty in the selection room covers the next club fixture. In the Squad screen and on the player page it covers today or the next fixture, so a player away during a window shows as away.
5. History and international career statistics read each finished-season record once a session and keep only the derived rows, not the records, so memory does not grow with the career.
6. An "Every club's budget" table was added to Contracts (design section 13.7).
7. The top-up setting is shown but cannot be changed. Changing it would be a new action, not a display.
8. Money is written as "$2,500k", in thousands as the save stores it.
9. The browser test starts a career with a random seed, as 4A's does. It checks shapes (8 rows a tier, 12 matches a window, 8 squads), not values. The finished-season screens are checked by the unit test on the pinned season, because a browser season takes too long.
10. In the unit test, the most-capped player in season 1 had retired by season 2, so the profile test uses the most-capped player still at a club.

## Owner questions

1. **Bundle budget for `TieredCareerApp.js`.** It measures 29,127 bytes raw (budget 6,900, 322.1% over) and 7,307 bytes gzip (budget 2,500, 192.3% over). The chunk is lazily loaded only on `#tiered-career`, so the first load is unchanged. The options are to raise the two budgets for this file (to, say, 32,000 raw and 8,000 gzip, leaving room for 4C), or to have the screens split or trimmed first. The branch does not change `docs/BUNDLE_BUDGETS.json`.
