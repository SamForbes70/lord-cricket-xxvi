# Plan step 7, stage 7F: the managed club's own renewals

Branch `step7/renewals`, from `main` at `29cc7f0`. Inputs: owner items 107 to 114 on the branch `decisions/stage7f-renewals` (draft pull request #304; that file is not changed here), with items 5, 50, 54, 59, 61, 78 and 92 in [OWNER_DECISIONS_2026-12-07.md](../../decisions/OWNER_DECISIONS_2026-12-07.md).

**Headline.** A three-tier career started from now on (world state V14) gives the user a renewal screen at each season end, after the season's development and before the auction room. For each of the club's expiring players the user keeps him for 1, 2 or 3 seasons at his asking wage, lets him go, or leaves him to the computer's usual rule. There is no negotiation. Only the 90% wage ceiling and the 22-player squad limit bind the user; a choice past either is refused with the reason. Each player kept has a flat, seeded 10% chance of refusing, and a refuser goes into the auction pool, as does a player let go. Computer clubs renew exactly as before. A world state V13 career keeps the computer's renewals bit for bit unless the user upgrades it at a season opening. The worker and the career page need a small raise of their budgets, and the new screen chunk needs a budget, in their own commit for the owner (section 6).

## 1. The rules (owner items 107 to 112)

- **Keep or let go (items 107 and 108).** Every expiring player of the managed club: keep for 1, 2 or 3 seasons, or let go. The wage of a renewal is the player's asking wage, `estimatePlayerMarketWageK` on the public market view after the season's development (the wage the computer clubs renew at and the auction asks), whatever the length. A kept player who signs gets a contract `ct-mren-s<season>-<n>` (origin `RENEWAL`), and the ledger line says "Manager renewed NAME (Ny at $Xk/yr)".
- **What the screen shows (item 109).** Name, role, age in the new season, the club's exact ratings of its own player as one line of text (item 61), current wage, asking wage, the term he would prefer (3, 2 or 1 seasons by age, the computer's rule), last season's matches, runs and wickets, and the computer's suggestion: what the computer clubs' rule would do had every expiring player been left to it.
- **When (item 110).** At the season end, before the auction room: the home screen's button reads "Review renewals" instead of "Open the auction room". The figures are after the season's development, because the screen's set-up comes from running the rollover up to the renewals and stopping there (nothing is saved by looking). A player left undecided is decided by the computer clubs' usual rule (its ranking, age 35, renewal cap and ceiling), after the user's decisions, with the wages of players leaving no longer counted. With every player left to the computer the rollover is exactly the computer clubs' rollover (a unit test compares them).
- **Limits (item 111).** Only two: next season's wages within the 90% ceiling (`RENEWAL_CEILING_PERCENT` of the club's wage budget for the new season), and at most 22 players under contract. The age-35 cut and the renewal cap do not apply to the user's own keeps. The page refuses a keep that breaks a limit with the reason ("You cannot keep NAME: next season's wages would be $Xk, over the 90% ceiling of $Yk. Let someone go or keep fewer." or the squad equivalent) and does not send it; the worker checks again, and so does the rollover (`RENEWAL_CEILING`, `RENEWAL_SQUAD`, `RENEWAL_PLAYER`).
- **How the ceiling is measured.** Next season's wages = the wages of contracts that run on into the new season, plus the wages kept back for the season's youth graduates, plus the asking wage of every player kept. This is independent of the order of the choices. See owner question 2.
- **Refusal (item 112).** Each kept player refuses with a flat 10% chance: the first 8 hex digits of SHA-256 over `["LC_TIERED_RENEWAL_REFUSAL_V1", baseSeed, seasonNumber, playerId]`, modulo 100, below 10. It is the same for the same career, season and player, so the same choices always give the same world, and reloading cannot change it. It is not shown until the user confirms (see owner question 3). A refuser's contract expires like a let-go player's ("Contract expired: NAME refused a renewal and entered domestic Free Agency"), and both are lots in the auction. Computer clubs are unchanged: no refusal, no new rule.
- **Saving the choices.** Each choice is saved at once in a settings row, `tieredRenewalProgress:<saveId>` (`LC_TIERED_RENEWAL_PROGRESS_V1`), bound to the save's hash and revision, so a reload keeps them. "Confirm renewals" makes them final and shows who refused; then "Open the auction room". The season is closed only by the auction room's last decision, as before, with the confirmed choices; both progress rows are then deleted. The row is a browser setting, like the auction's, and is not exported.
- **Never another club's true skills (stage 7B, item 54).** The set-up holds the managed club's own players only, and it stays in the worker; the page gets the renewal view, which has text and numbers only (no skills object, no birth date, no refusal flag before confirmation). A unit test checks the view's keys, and the browser test records every renewal screen and auction room the worker sends and checks that none carries a rating field and that every player is the club's own.
- **Item 113.** A world state V13 career at a season opening is offered "Add the renewal screen" (one-way, as item 78). Upgrading keeps every field, adds an empty renewals record, and is the same every time; the V13 state is never changed. A V13 career not upgraded renews by the computer clubs' rule exactly as before (a unit test pins the rollover's hashes measured on `main` at `29cc7f0`).
- **Item 114 and the counts.** The words on the screen say there is no negotiation (the corrected item 50). In a V14 career the managed club's own renewals are counted in the season transition's `humanRenewedCount` and described as the manager's; until now that count was always 0 and every renewal read "AI club ... renewed". Computer renewals keep their words, and V13 and older careers are unchanged.

## 2. Versions (nothing existing is widened)

| New version | Why |
| --- | --- |
| Renewal record V1 (`LC_TIERED_RENEWAL_RECORD_V1`, core and sealed) | Every expiring player of the managed club and his outcome (`RENEWED`, `REFUSED`, `RELEASED`, `COMPUTER_RENEWED`, `COMPUTER_RELEASED`), term and asking wage, with the ceiling, squad and refusal numbers used |
| Renewal progress V1 (`LC_TIERED_RENEWAL_PROGRESS_V1`) | The settings row of the user's choices before the season closes; not exported |
| World state V14 (`LC_PERSISTENT_WORLD_STATE_V14_RENEWALS`, opening, and its match-day save: core, stored, in memory) | V13 plus `lastRenewals`, the sealed record of the last rollover (null in season 1 and after an upgrade) |
| Stored opening V5 | The opening row of a V14 save |
| Export V15 (`LC_PERSISTENT_WORLD_PORTABLE_V15_WORLD_V14`) | Carries a V14 save |

13 new JSON schemas (633 in all; the pins in `tests/unit/contracts.test.ts` and `tests/unit/scoring-fixtures.test.ts` are updated with their comments). Every earlier schema file is byte-identical. On every load and import of a V14 save the record is checked against the save: its hash; its season and club; its players in id order; the season's `CONTRACT_RENEWED` ledger lines of the managed club against its renewed players; and each manager renewal (`ct-mren-`) against a `RENEWED` entry with the same term and wage. A V14 save with manager renewals but no record is refused (`RENEWAL_RECORD_MISSING`). Earlier versions load and validate as before.

## 3. What the user sees

The home screen at a V14 season end: "Review renewals". The renewal screen (its own page chunk, `TieredRenewals.js`, heading level 2 "Renewals, season N (year)", focused on opening) has the rules in words, a live line "Next season's wages with the players you keep: $Xk of $Yk (90% of the wage budget of $Zk). Squad under contract: N of 22.", and a table with a caption: one row per expiring player with the item 109 columns and a select "Your choice for NAME" (Leave to the computer, Let go, Keep 1 season, Keep 2 seasons, Keep 3 seasons). A refused choice shows the reason in an alert and the select stays as it was. After "Confirm renewals" the last column shows each outcome ("Kept for N seasons at $Xk", "Refused your offer: into the auction", "Let go: into the auction", "Left to the computer's usual rule"), a status line names who refused, and "Open the auction room" opens the step 6 room. A V13 career at an opening gets the upgrade offer on the home screen. Australian spelling, no new colours.

## 4. Determinism

`tests/unit/tiered-renewals.test.ts` runs one synthetic rollover (the season end of `tests/unit/tiered-targeting.test.ts`) of a new V14 career, `team-17`, seed `lcxxvi-stage7f-renewals-unit-v5` (on which p336 refuses), with three keeps of 1, 2 and 3 seasons, one let go and the refuser kept, the user dropping out of every auction lot. The same choices in another order give the same economy, lifecycle and record. The V13 rollover of seed `lcxxvi-stage7f-renewals-unit-v1` is pinned: auction set-up `e8e8ceb5...` and economy with lifecycle `5313d655...`, measured with the same code on a copy of `main` at `29cc7f0` built in this container, and the same on this branch.

## 5. Import memory (items 44, 68 and 83; the 768 MiB budget is not raised)

NOT RUN. The export side gained one row in the format table (V14 state to export V15) and the import side checks the renewal record, a few hundred bytes. The measurement needs stage 7C's 21-season export (64 MB), which is not in this container, and making a new one plays 21 seasons (over 30 minutes) before the browser run. Stage 7D measured 629 MiB with the same import code path for V13. See owner question 5.

## 6. Bundle budgets (owner item 92): a measured raise for the owner

`npm run build`, then `node scripts/bundle-budgets.mjs --measure`; `npm run budgets:check` against the budget file on `main`:

| Metric | `main` `29cc7f0` | Branch `f47d2a0` | Budget on `main` | Proposed (`0f7dcea`) |
| --- | --- | --- | --- | --- |
| tiered-career.worker.js raw | 550,398 | 560,779 | 550,500 | 560,800 |
| tiered-career.worker.js gzip | 164,380 | 167,371 | 164,400 | 167,400 |
| TieredCareerApp.js raw | 36,814 | 37,626 | 36,900 | 37,700 |
| TieredCareerApp.js gzip | 9,260 | 9,457 | 9,300 | 9,500 |
| TieredRenewals.js raw (new) | none | 5,544 | none | 5,600 |
| TieredRenewals.js gzip (new) | none | 2,038 | none | 2,100 |
| tiered-portable.js raw | 17,646 | 17,795 | 18,000 | unchanged |
| tiered-portable.js gzip | 7,293 | 7,354 | 7,300 | 7,400 |
| total:script files | 13 | 14 | 13 | 14 |
| total:precache files | 37 | 38 | 37 | 38 |
| total:script raw | 2,181,468 | 2,188,010 | 2,250,000 | unchanged |
| total:script gzip | 569,700 | 572,010 | 580,000 | unchanged |

Without the raise `budgets:check` fails on 9 metrics. The worker grows by the V14 load and validation paths, the renewal step and the renewal view; the page by the Home button, the offer and the lazy import; the export chunk by its V15 row. Commit `0f7dcea` touches only `docs/BUNDLE_BUDGETS.json` (the smallest round raise that passes, and the new chunk's baseline); it is an owner question and can be dropped.

## 7. Checks

Code at `f47d2a0`; the budget raise at `0f7dcea`. The worktree's `node_modules` was a local folder of links to the main checkout's, with `@lcxxvi/*` linked to this branch's packages; it was removed before each commit and is not committed.

| Check | Command | Revision | Result |
| --- | --- | --- | --- |
| Type check (build) | `NODE_OPTIONS=--max-old-space-size=4096 npx tsc -b` | `f47d2a0` | PASS (exit 0) |
| Type check with tools and tests | `npm run typecheck` | `0f7dcea` | PASS (exit 0) |
| Lint and package boundaries | `npm run lint` | `0f7dcea` | PASS (exit 0) |
| Schemas | `npm run schemas:check` | `0f7dcea` | PASS (exit 0, 633 files) |
| Build | `npm run build` | `f47d2a0` | PASS (exit 0) |
| Bundle budgets, without the raise | `npm run budgets:check` | `f47d2a0` | FAIL (exit 1, 9 metrics, section 6) |
| Bundle budgets, with the proposed raise | `npm run budgets:check` | `0f7dcea` | PASS (exit 0, 87 metrics) |
| New and earlier tiered unit tests, with the schema pins | `npx vitest run tests/unit/tiered-*.test.ts tests/unit/contracts.test.ts tests/unit/scoring-fixtures.test.ts` (17 tiered files listed by name) | working tree before `f47d2a0` (the only later source change was a type-only overload of `buyTieredUserScoutingTargets`) | PASS (exit 0, 19 files, 533 tests, 439 s) |
| Full unit suite | `npm test` | | NOT RUN locally (left to the verify workflow) |
| Browser, Chromium | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage7f-renewals.spec.ts tests/ui/tiered-career-step6-auction.spec.ts tests/ui/tiered-career-stage7e-dropout.spec.ts --project chromium` | `0f7dcea` | PASS (exit 0, 3 tests, 8.6 min) |
| Browser, Firefox | the same with `--project firefox` | `0f7dcea` | PASS (exit 0, 3 tests, 9.3 min) |
| Browser, stage 7D spec (changed) | `npx playwright test --config playwright.ui.config.ts tests/ui/tiered-career-stage7d-targets.spec.ts --project chromium` | `0f7dcea` | PASS (exit 0, 1 test, 3.1 min) |
| Other browser specs | `npm run test:ui` | | NOT RUN locally (left to the verify workflow) |
| Import memory | section 5 | | NOT RUN (section 5) |

The step 6 auction, stage 7D and stage 7E browser specs play a new career, which is now a V14 career, so they now pass through the renewal screen (every player left to the computer, the rule they had before) on the way to the auction room. Nothing else in them changed.

`tests/unit/tiered-renewals.test.ts` (about 30 s) covers: the V13 rollover pinned bit for bit; the set-up (the club's expiring players by id, but for those retiring, its limits, the seeded refusals, the computer's suggestion); the flat 10% (10,000 draws between 9% and 11%, each the same twice); keeps of 1, 2 and 3 seasons at the asking wage; a let-go player and a refuser leaving the club and appearing as auction lots; the sealed record, with the undecided players following the computer rule; every player left to the computer giving exactly the computer clubs' rollover; the same world for the same choices in any order; the two limits at their edges (and no age limit or cap for the user), with the rollover refusing a choice past them; the screen's view (the club's own players only, text ratings, no rating fields, refusals only once confirmed); the V13 to V14 upgrade and its refusal mid-season; and an export V15 that imports byte-stable. It has no entry in `scripts/ci-unit-weights.json`, so it counts at the default weight; that file is unchanged.

The page's refusal of a keep past the ceiling is in the browser test, but runs only when the club's asks can exceed the ceiling; in the test's career they cannot (all six expiring players together come to $1,169k of a $1,575k ceiling), so that branch was not exercised in the browser. The worker's and the rollover's refusals are covered by the unit test.

## 8. Owner questions

1. **The budget raise (item 92).** A. Approve commit `0f7dcea` as measured (Recommended: the growth is the new versions, checks and screen the rules need). B. Approve a rounder raise (worker 562,000 and 168,000; page 38,000 and 9,600; screen 6,000 and 2,300) to leave room for the next small change. C. Decline; the stage then moves code out of the worker first (for example the older load paths into an on-demand chunk).
2. **How the 90% ceiling is measured for the user.** The user's keeps are measured against next season's wages: contracts that run on, the youth reserve and each keep at its asking wage. The computer clubs' rule counts an expiring player at his old wage until he is renewed, one by one in its ranked order. A. Keep the measure as built (Recommended: it is the wage bill the club will actually carry, and it does not depend on the order of the choices). B. Use the computer clubs' running measure for the user too (the order of keeps would then matter).
3. **When the refusal is drawn and shown.** It is drawn per player and season from the career's seed, so it is fixed before the screen opens and a reload cannot change it, and it is shown only when the user confirms, before the auction room (where a refuser can be bid for like any lot). A. Keep (Recommended: the user decides without knowing, as item 112 reads, and cannot reload to dodge it). B. Show each refusal as soon as a player is kept, so the user can adjust the other choices at once. C. Show a warning beside each keep that he may refuse, and keep the reveal at confirmation.
4. **Players left undecided.** They follow the computer clubs' usual rule, including its age-35 cut and renewal cap, after the user's keeps. A. Keep (Recommended: item 110 as written). B. Treat undecided as let go.
5. **Import memory.** The import path gained only a small record check, so the run was not repeated (section 5). A. Accept NOT RUN for this stage (Recommended). B. Ask for the 21-season browser import to be measured before merging.
